import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ApuracaoComissoes, ComissaoVeterinario, FechamentoComissao, FinanceiroService, LinhaComissao, RegraComissaoPayload,
  ROTULO_STATUS_CONTA, StatusConta, TIPOS_ATENDIMENTO, TipoAtendimento, dataBR, hojeISO, mes, reais,
} from '@features/financeiro';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';

/** Linha editável dos percentuais: vazio = sem percentual (usa o padrão; padrão vazio = 0%). */
interface RegraEdicao {
  veterinarioId: number;
  nome: string;
  padrao: number | null;
  porTipo: Partial<Record<TipoAtendimento, number | null>>;
}

interface Fechando {
  vet: ComissaoVeterinario;
  vencimento: string;
}

/**
 * Comissões dos veterinários por atendimento: valor cheio dos itens do atendimento (sem medicamentos e produtos),
 * na data do atendimento.
 * O gestor define os percentuais e fecha o período (gera a despesa); o veterinário vê só as próprias.
 */
@Component({
  selector: 'app-financeiro-comissoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './comissoes.html',
  styleUrl: './comissoes.scss',
})
export class FinanceiroComissoes implements OnInit {
  private readonly service = inject(FinanceiroService);
  private readonly alert = inject(AlertService);

  readonly gestor = inject(UserProfileService).possuiPerfil(['ADMIN', 'ADMIN_SISTEMA']);
  readonly reais = reais;
  readonly dataBR = dataBR;
  readonly tipos = TIPOS_ATENDIMENTO;
  readonly rotuloStatus = (s: StatusConta) => ROTULO_STATUS_CONTA[s];
  readonly rotuloTipo = (t: string) => TIPOS_ATENDIMENTO.find((x) => x.valor === t)?.rotulo.replace(/s$/, '') ?? t;

  readonly de = signal(mes(hojeISO()).de);
  readonly ate = signal(mes(hojeISO()).ate);
  readonly apuracao = signal<ApuracaoComissoes | null>(null);
  readonly carregando = signal(false);
  readonly salvando = signal(false);

  /** Veterinário com o detalhe aberto e as linhas dele. */
  readonly detalheDe = signal<number | null>(null);
  readonly linhas = signal<LinhaComissao[]>([]);

  readonly regras = signal<RegraEdicao[] | null>(null);
  readonly fechando = signal<Fechando | null>(null);

  ngOnInit(): void {
    this.carregar();
  }

  periodo(deslocamento: number): void {
    const p = mes(this.de(), deslocamento);
    this.de.set(p.de);
    this.ate.set(p.ate);
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.service.comissoes(this.de(), this.ate()).subscribe({
      next: (a) => {
        this.apuracao.set(a);
        this.carregando.set(false);
        // Um veterinário só tem a própria linha: já mostra o detalhe.
        const unico = a.veterinarios.length === 1 ? a.veterinarios[0].veterinarioId : null;
        const aberto = this.detalheDe() ?? unico;
        this.detalheDe.set(null);
        if (aberto !== null) this.detalhar(aberto);
      },
      error: (err) => {
        this.carregando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível apurar as comissões.');
      },
    });
  }

  detalhar(veterinarioId: number): void {
    if (this.detalheDe() === veterinarioId) {
      this.detalheDe.set(null);
      return;
    }
    this.detalheDe.set(veterinarioId);
    this.linhas.set([]);
    this.service.comissoesDoVeterinario(veterinarioId, this.de(), this.ate()).subscribe({
      next: (l) => this.linhas.set(l),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível carregar o detalhe.'),
    });
  }

  // ---- Percentuais
  abrirRegras(): void {
    this.service.regrasComissao().subscribe({
      next: (rs) => this.regras.set(rs.map((r) => ({ veterinarioId: r.veterinarioId, nome: r.nome, padrao: r.padrao, porTipo: { ...r.porTipo } }))),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível carregar os percentuais.'),
    });
  }

  salvarRegras(): void {
    const linhas = this.regras();
    if (!linhas) return;
    const vazio = (v: number | null | undefined) => v === null || v === undefined || (v as unknown) === '';
    const payload: RegraComissaoPayload[] = [];
    for (const r of linhas) {
      if (!vazio(r.padrao)) payload.push({ veterinarioId: r.veterinarioId, percentual: Number(r.padrao) });
      for (const t of this.tipos) {
        const v = r.porTipo[t.valor];
        if (!vazio(v)) payload.push({ veterinarioId: r.veterinarioId, tipo: t.valor, percentual: Number(v) });
      }
    }
    if (payload.some((p) => !(p.percentual >= 0 && p.percentual <= 100))) {
      this.alert.warning('Os percentuais devem estar entre 0 e 100.');
      return;
    }
    this.salvando.set(true);
    this.service.salvarRegrasComissao(payload).subscribe({
      next: () => {
        this.salvando.set(false);
        this.regras.set(null);
        this.alert.success('Percentuais salvos.');
        this.carregar();
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível salvar os percentuais.');
      },
    });
  }

  // ---- Fechamento
  abrirFechamento(vet: ComissaoVeterinario): void {
    this.fechando.set({ vet, vencimento: hojeISO() });
  }

  confirmarFechamento(): void {
    const f = this.fechando();
    if (!f) return;
    this.salvando.set(true);
    this.service.fecharComissao(f.vet.veterinarioId, this.de(), this.ate(), f.vencimento).subscribe({
      next: (r) => {
        this.salvando.set(false);
        this.fechando.set(null);
        this.alert.success(`Comissão de ${f.vet.nome} fechada: ${reais(r.valor)} lançados em Despesas.`);
        this.carregar();
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível fechar a comissão.');
      },
    });
  }

  async desfazer(f: FechamentoComissao): Promise<void> {
    const ok = await this.alert.confirm(
      `Desfazer o fechamento de ${f.veterinario ?? 'veterinário'} (${reais(f.valor)})? A despesa será excluída e os recebimentos voltam para a apuração.`,
      'Desfazer fechamento',
    );
    if (!ok) return;
    this.service.desfazerFechamentoComissao(f.id).subscribe({
      next: () => {
        this.alert.success('Fechamento desfeito.');
        this.carregar();
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível desfazer o fechamento.'),
    });
  }
}
