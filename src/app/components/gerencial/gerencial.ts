import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  Conexoes,
  ContaCadastrada,
  GerencialService,
  ListaPagamentos,
  PaginaAcessos,
  ResumoGerencial,
} from '@features/gerencial';
import { PlanoCatalogo, PlanoService } from '@features/planos';
import { AlertService } from '@shared/services';

type Aba = 'geral' | 'acessos' | 'cadastros' | 'pagamentos';

const ROTULO_PERFIL: Record<string, string> = {
  ADMIN_SISTEMA: 'Admin do sistema',
  ADMIN: 'Administrador',
  VETERINARIO: 'Veterinário',
  ATENDENTE: 'Atendente',
};

/** yyyy-MM-dd de hoje menos $dias. */
function diasAtras(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Área gerencial do sistema (somente ADMIN_SISTEMA): visão geral com as conexões (Google Cloud
 * e Asaas), logins, contas cadastradas e cobranças das assinaturas.
 */
@Component({
  selector: 'app-gerencial',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './gerencial.html',
  styleUrls: ['../configuracoes/configuracoes.scss', './gerencial.scss'],
})
export class Gerencial implements OnInit {
  private readonly service = inject(GerencialService);
  private readonly alert = inject(AlertService);
  private readonly planos = inject(PlanoService);

  readonly aba = signal<Aba>('geral');

  readonly resumo = signal<ResumoGerencial | null>(null);
  readonly conexoes = signal<Conexoes | null>(null);
  readonly carregandoResumo = signal(false);
  readonly testandoConexoes = signal(false);

  readonly acessos = signal<PaginaAcessos | null>(null);
  readonly filtroAcessos = signal({ de: diasAtras(6), ate: '', situacao: '', busca: '', pagina: 1 });
  readonly carregandoAcessos = signal(false);

  readonly cadastros = signal<ContaCadastrada[]>([]);
  readonly filtroCadastros = signal({ de: '', ate: '', tipo: '', busca: '' });
  readonly carregandoCadastros = signal(false);
  private cadastrosCarregados = false;

  readonly pagamentos = signal<ListaPagamentos | null>(null);
  readonly filtroPagamentos = signal({ de: '', ate: '', status: '', busca: '' });
  readonly carregandoPagamentos = signal(false);
  readonly atualizandoAsaas = signal(false);

  /** Planos pagos do catálogo, para conceder. */
  readonly catalogo = signal<PlanoCatalogo[]>([]);
  /** Conta com o modal "Conceder plano" aberto. */
  readonly concessao = signal<{ conta: ContaCadastrada; plano: string; dias: number } | null>(null);
  readonly concedendo = signal(false);
  readonly diasRapidos = [7, 15, 30, 60, 90, 365];

  /** Maior valor dos últimos meses, para a altura das barras. */
  readonly maxCadastros = computed(() => Math.max(1, ...(this.resumo()?.meses ?? []).map((m) => m.cadastros)));
  readonly maxRecebido = computed(() => Math.max(1, ...(this.resumo()?.meses ?? []).map((m) => m.recebido)));
  readonly paginas = computed(() => {
    const a = this.acessos();
    return a ? Math.max(1, Math.ceil(a.total / a.porPagina)) : 1;
  });

  ngOnInit(): void {
    this.carregarResumo();
    this.testarConexoes();
  }

  trocarAba(aba: Aba): void {
    this.aba.set(aba);
    if (aba === 'acessos' && !this.acessos()) this.carregarAcessos();
    if (aba === 'cadastros' && !this.cadastrosCarregados) this.carregarCadastros();
    if (aba === 'pagamentos' && !this.pagamentos()) this.carregarPagamentos();
  }

  carregarResumo(): void {
    this.carregandoResumo.set(true);
    this.service.resumo().subscribe({
      next: (r) => {
        this.resumo.set(r);
        this.carregandoResumo.set(false);
      },
      error: () => {
        this.carregandoResumo.set(false);
        this.alert.error('Não foi possível carregar o resumo.');
      },
    });
  }

  testarConexoes(): void {
    this.testandoConexoes.set(true);
    this.service.conexoes().subscribe({
      next: (c) => {
        this.conexoes.set(c);
        this.testandoConexoes.set(false);
      },
      error: () => {
        this.testandoConexoes.set(false);
        this.alert.error('Não foi possível conferir as conexões.');
      },
    });
  }

  // ---- Acessos --------------------------------------------------------------
  filtrarAcessos(campo: 'de' | 'ate' | 'situacao' | 'busca', valor: string): void {
    this.filtroAcessos.update((f) => ({ ...f, [campo]: valor, pagina: 1 }));
    this.carregarAcessos();
  }

  irParaPagina(pagina: number): void {
    this.filtroAcessos.update((f) => ({ ...f, pagina }));
    this.carregarAcessos();
  }

  carregarAcessos(): void {
    this.carregandoAcessos.set(true);
    this.service.acessos(this.filtroAcessos()).subscribe({
      next: (a) => {
        this.acessos.set(a);
        this.carregandoAcessos.set(false);
      },
      error: (err) => {
        this.carregandoAcessos.set(false);
        this.alert.error(err?.error?.message || 'Não foi possível carregar os acessos.');
      },
    });
  }

  // ---- Cadastros ------------------------------------------------------------
  filtrarCadastros(campo: 'de' | 'ate' | 'tipo' | 'busca', valor: string): void {
    this.filtroCadastros.update((f) => ({ ...f, [campo]: valor }));
    this.carregarCadastros();
  }

  carregarCadastros(): void {
    this.carregandoCadastros.set(true);
    this.service.cadastros(this.filtroCadastros()).subscribe({
      next: (c) => {
        this.cadastros.set(c);
        this.cadastrosCarregados = true;
        this.carregandoCadastros.set(false);
      },
      error: (err) => {
        this.carregandoCadastros.set(false);
        this.alert.error(err?.error?.message || 'Não foi possível carregar os cadastros.');
      },
    });
  }

  // ---- Conceder plano --------------------------------------------------------
  planosPagos(conta: ContaCadastrada): PlanoCatalogo[] {
    return this.catalogo().filter((p) => p.tipo === conta.tipo && p.preco > 0);
  }

  abrirConceder(conta: ContaCadastrada): void {
    const abrir = () => {
      const pagos = this.planosPagos(conta);
      const plano = pagos.some((p) => p.codigo === conta.plano) ? conta.plano : (pagos[0]?.codigo ?? '');
      this.concessao.set({ conta, plano, dias: 30 });
    };
    if (this.catalogo().length) {
      abrir();
      return;
    }
    this.planos.catalogo().subscribe({
      next: (c) => {
        this.catalogo.set(c);
        abrir();
      },
      error: () => this.alert.error('Não foi possível carregar os planos.'),
    });
  }

  alterarConcessao(campo: 'plano' | 'dias', valor: string | number): void {
    this.concessao.update((c) => (c ? { ...c, [campo]: campo === 'dias' ? Number(valor) : String(valor) } : c));
  }

  /** Vencimento que a conta vai ter: soma ao atual se for o mesmo plano em dia, senão conta de hoje. */
  novoVencimento(): string {
    const c = this.concessao();
    if (!c || !(c.dias > 0)) return '';
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    let base = hoje;
    if (c.conta.plano === c.plano && c.conta.vencimento && !c.conta.vencido) {
      const [a, m, d] = c.conta.vencimento.split('-').map(Number);
      const atual = new Date(a, m - 1, d);
      if (atual >= hoje) base = atual;
    }
    const fim = new Date(base);
    fim.setDate(fim.getDate() + c.dias);
    return `${String(fim.getDate()).padStart(2, '0')}/${String(fim.getMonth() + 1).padStart(2, '0')}/${fim.getFullYear()}`;
  }

  confirmarConceder(): void {
    const c = this.concessao();
    if (!c || !c.plano || !(c.dias >= 1 && c.dias <= 730)) {
      this.alert.error('Escolha o plano e de 1 a 730 dias.');
      return;
    }
    this.concedendo.set(true);
    this.service.conceder(c.conta.clinicaId, c.plano, c.dias).subscribe({
      next: (atualizada) => {
        this.concedendo.set(false);
        this.concessao.set(null);
        this.cadastros.update((lista) => lista.map((x) => (x.clinicaId === atualizada.clinicaId ? atualizada : x)));
        this.alert.success(`${atualizada.nome}: ${atualizada.planoRotulo} até ${this.data(atualizada.vencimento)}.`);
        this.carregarResumo();
      },
      error: (err) => {
        this.concedendo.set(false);
        this.alert.error(err?.error?.message || 'Não foi possível conceder o plano.');
      },
    });
  }

  // ---- Pagamentos -----------------------------------------------------------
  filtrarPagamentos(campo: 'de' | 'ate' | 'status' | 'busca', valor: string): void {
    this.filtroPagamentos.update((f) => ({ ...f, [campo]: valor }));
    this.carregarPagamentos();
  }

  carregarPagamentos(): void {
    this.carregandoPagamentos.set(true);
    this.service.pagamentos(this.filtroPagamentos()).subscribe({
      next: (p) => {
        this.pagamentos.set(p);
        this.carregandoPagamentos.set(false);
      },
      error: (err) => {
        this.carregandoPagamentos.set(false);
        this.alert.error(err?.error?.message || 'Não foi possível carregar os pagamentos.');
      },
    });
  }

  atualizarDoAsaas(): void {
    this.atualizandoAsaas.set(true);
    this.service.atualizarPagamentos().subscribe({
      next: (r) => {
        this.atualizandoAsaas.set(false);
        const falhas = r.falhas ? ` ${r.falhas} conta(s) não responderam.` : '';
        this.alert.success(`${r.cobrancas} cobrança(s) de ${r.contas} conta(s) atualizadas do Asaas.${falhas}`);
        this.carregarPagamentos();
        this.carregarResumo();
      },
      error: (err) => {
        this.atualizandoAsaas.set(false);
        this.alert.error(err?.error?.message || 'Não foi possível atualizar pelo Asaas.');
      },
    });
  }

  // ---- Formatação -----------------------------------------------------------
  perfil(role: string | null): string {
    return role ? (ROTULO_PERFIL[role] ?? role) : '';
  }

  reais(valor: number): string {
    return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  /** dd/MM/yyyy (de yyyy-MM-dd ou yyyy-MM-ddTHH:mm:ss). */
  data(iso: string | null): string {
    if (!iso) return '';
    const [a, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${a}`;
  }

  /** dd/MM/yyyy HH:mm */
  dataHora(iso: string | null): string {
    if (!iso) return '';
    return `${this.data(iso)} ${iso.slice(11, 16)}`;
  }

  /** "jan/26" a partir de yyyy-MM. */
  mes(ym: string): string {
    const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    const [a, m] = ym.split('-');
    return `${nomes[Number(m) - 1]}/${a.slice(2)}`;
  }

  classeStatus(status: string): string {
    if (['CONFIRMED', 'RECEIVED', 'RECEIVED_IN_CASH'].includes(status)) return 'status-confirmado';
    if (status === 'PENDING') return 'status-agendado';
    return 'status-cancelada';
  }
}
