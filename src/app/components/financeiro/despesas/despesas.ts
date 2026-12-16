import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, forkJoin } from 'rxjs';
import {
  Despesa, FORMAS_PAGAMENTO, FinanceiroService, FormaPagamento, ROTULO_SITUACAO_DESPESA, SituacaoDespesa, dataBR, hojeISO, reais,
} from '@features/financeiro';
import { AlertService } from '@shared/services';
import { CampoMoedaDirective } from '@shared/directives';

/** Filtro de situação da lista, em botões com a contagem (como em Faturamento). "A pagar" inclui as vencidas. */
const SITUACOES: { status: '' | SituacaoDespesa; rotulo: string; icone: string; classe: string }[] = [
  { status: 'ABERTA', rotulo: 'A pagar', icone: 'fa-solid fa-hand-holding-dollar', classe: 'situacao-receber' },
  { status: 'VENCIDA', rotulo: 'Vencidas', icone: 'fa-solid fa-triangle-exclamation', classe: 'situacao-cancelada' },
  { status: 'PAGA', rotulo: 'Pagas', icone: 'fa-solid fa-circle-check', classe: 'situacao-paga' },
  { status: '', rotulo: 'Todas', icone: 'fa-solid fa-list', classe: 'situacao-todas' },
];

/** Despesas (contas a pagar) da clínica: cadastro, pagamento e filtros por situação e vencimento. */
@Component({
  selector: 'app-financeiro-despesas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, CampoMoedaDirective],
  templateUrl: './despesas.html',
  styleUrl: '../faturamento/faturamento.scss',
})
export class FinanceiroDespesas implements OnInit {
  private readonly service = inject(FinanceiroService);
  private readonly alert = inject(AlertService);

  readonly formas = FORMAS_PAGAMENTO;
  readonly reais = reais;
  readonly dataBR = dataBR;

  readonly situacoes = SITUACOES;
  readonly situacao = signal<'' | SituacaoDespesa>('ABERTA');
  /** Despesas por situação, com a busca e o período atuais (null enquanto não carrega). */
  readonly contagens = signal<Record<string, number> | null>(null);
  private contando?: Subscription;
  readonly busca = signal('');
  readonly de = signal('');
  readonly ate = signal('');
  readonly despesas = signal<Despesa[]>([]);
  readonly categorias = signal<string[]>([]);
  readonly pagina = signal(0);
  readonly totalPaginas = signal(0);
  readonly carregando = signal(false);

  readonly edicao = signal<(Despesa & { paga: boolean }) | null>(null);
  readonly pagando = signal<{ despesa: Despesa; forma: FormaPagamento; data: string } | null>(null);
  readonly salvando = signal(false);

  ngOnInit(): void {
    this.carregar();
    this.carregarCategorias();
  }

  rotulo(s?: SituacaoDespesa): string {
    return s ? ROTULO_SITUACAO_DESPESA[s] : '';
  }

  filtrarSituacao(situacao: '' | SituacaoDespesa): void {
    this.situacao.set(situacao);
    this.carregar();
  }

  /** Total de cada situação para os botões do filtro; se falhar, eles ficam sem o número. */
  private contarSituacoes(): void {
    const filtros = { busca: this.busca(), de: this.de(), ate: this.ate() };
    this.contando?.unsubscribe();
    this.contando = forkJoin(SITUACOES.map((s) => this.service.despesas({ ...filtros, situacao: s.status }, 0, 1))).subscribe({
      next: (paginas) => this.contagens.set(Object.fromEntries(SITUACOES.map((s, i) => [s.status, paginas[i].totalElements]))),
      error: () => this.contagens.set(null),
    });
  }

  carregar(pagina = 0): void {
    this.contarSituacoes();
    this.carregando.set(true);
    this.service.despesas({ situacao: this.situacao(), busca: this.busca(), de: this.de(), ate: this.ate() }, pagina).subscribe({
      next: (p) => {
        this.despesas.set(p.content);
        this.pagina.set(p.number);
        this.totalPaginas.set(p.totalPages);
        this.carregando.set(false);
      },
      error: (err) => {
        this.carregando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível carregar as despesas.');
      },
    });
  }

  nova(): void {
    this.edicao.set({
      descricao: '', categoria: '', fornecedor: null, valor: 0, vencimento: hojeISO(),
      dataPagamento: null, forma: null, observacoes: null, paga: false,
    });
  }

  editar(d: Despesa): void {
    this.edicao.set({ ...d, paga: !!d.dataPagamento });
  }

  salvar(): void {
    const e = this.edicao();
    if (!e) return;
    if (!e.descricao.trim() || !e.categoria.trim() || !(Number(e.valor) > 0) || !e.vencimento) {
      this.alert.warning('Preencha descrição, categoria, valor e vencimento.');
      return;
    }
    if (e.paga && (!e.dataPagamento || !e.forma)) {
      this.alert.warning('Informe a data e a forma do pagamento.');
      return;
    }
    const { paga, ...despesa } = e;
    this.salvando.set(true);
    this.service.salvarDespesa({
      ...despesa, valor: Number(despesa.valor),
      dataPagamento: paga ? despesa.dataPagamento : null, forma: paga ? despesa.forma : null,
    }).subscribe({
      next: () => {
        this.salvando.set(false);
        this.edicao.set(null);
        this.alert.success('Despesa salva.');
        this.carregar(this.pagina());
        this.carregarCategorias();
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível salvar a despesa.');
      },
    });
  }

  marcarPaga(e: Despesa & { paga: boolean }, paga: boolean): void {
    this.edicao.set({ ...e, paga, dataPagamento: paga ? e.dataPagamento ?? hojeISO() : null, forma: paga ? e.forma ?? 'PIX' : null });
  }

  abrirPagamento(d: Despesa): void {
    this.pagando.set({ despesa: d, forma: 'PIX', data: hojeISO() });
  }

  confirmarPagamento(): void {
    const p = this.pagando();
    if (!p?.despesa.id) return;
    this.salvando.set(true);
    this.service.pagarDespesa(p.despesa.id, p.forma, p.data).subscribe({
      next: () => {
        this.salvando.set(false);
        this.pagando.set(null);
        this.alert.success('Despesa paga.');
        this.carregar(this.pagina());
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível registrar o pagamento.');
      },
    });
  }

  async reabrir(d: Despesa): Promise<void> {
    if (!d.id || !(await this.alert.confirm(`Desfazer o pagamento de "${d.descricao}"?`, 'Desfazer pagamento'))) return;
    this.service.reabrirDespesa(d.id).subscribe({
      next: () => this.carregar(this.pagina()),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível desfazer o pagamento.'),
    });
  }

  async excluir(d: Despesa): Promise<void> {
    if (!d.id || !(await this.alert.confirm(`Excluir a despesa "${d.descricao}"?`, 'Excluir despesa'))) return;
    this.service.excluirDespesa(d.id).subscribe({
      next: () => {
        this.alert.success('Despesa excluída.');
        this.carregar(this.pagina());
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível excluir a despesa.'),
    });
  }

  private carregarCategorias(): void {
    this.service.categoriasDespesa().subscribe({ next: (c) => this.categorias.set(c), error: () => this.categorias.set([]) });
  }
}
