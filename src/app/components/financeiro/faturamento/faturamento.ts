import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, forkJoin } from 'rxjs';
import {
  AtendimentoAFaturar, Conta, ContaPayload, ContaResumo, FORMAS_RECEBIMENTO, FinanceiroService, FormaPagamento,
  ItemConta, PreviaNotaFiscal, ROTULO_STATUS_CONTA, StatusConta, dataBR, hojeISO, reais, somarDias,
} from '@features/financeiro';
import { RecursosDoPlanoService } from '@features/planos';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { CampoMoedaDirective } from '@shared/directives';
import { abrirWhatsapp, classeStatus, rotuloStatus } from '@shared/utils';

type Aba = 'aFaturar' | 'contas';

/** Conta em edição no diálogo (nova, de um atendimento, ou existente). */
interface Edicao {
  id: number | null;
  agendamentoId: number | null;
  internacaoId: number | null;
  clienteId: number | null;
  petId: number | null;
  descricao: string;
  data: string;
  observacoes: string;
  desconto: number;
  acrescimo: number;
  itens: ItemConta[];
  recebido: number;
  semPreco: boolean;
}

/** Emissão da NFS-e de uma conta (prévia ajustável). */
interface EmissaoNota {
  conta: Conta;
  previa: PreviaNotaFiscal;
  valor: number;
  discriminacao: string;
}

interface Recebendo {
  conta: ContaResumo;
  valor: number;
  forma: FormaPagamento;
  parcelas: number;
  data: string;
  observacao: string;
}

const ROTULO_TIPO: Record<string, string> = {
  CONSULTA: 'Consulta', EXAME: 'Exame', VACINA: 'Vacina', CIRURGIA: 'Cirurgia', SERVICO: 'Serviço',
  INTERNACAO: 'Internação',
};

/** Filtro de situação da aba Contas (status aceitos pela API; vazio = todas). */
const SITUACOES = [
  { status: 'ABERTA,PARCIAL', rotulo: 'A receber', icone: 'fa-solid fa-hand-holding-dollar', classe: 'situacao-receber' },
  { status: 'PAGA', rotulo: 'Pagas', icone: 'fa-solid fa-circle-check', classe: 'situacao-paga' },
  { status: 'CANCELADA', rotulo: 'Canceladas', icone: 'fa-solid fa-ban', classe: 'situacao-cancelada' },
  { status: '', rotulo: 'Todas', icone: 'fa-solid fa-list', classe: 'situacao-todas' },
];

/**
 * Faturamento: atendimentos a faturar (valor da tabela de preços, ajustável), contas a receber e
 * recebimentos (podem ser em partes). O atendente só vê as contas e registra recebimentos.
 */
@Component({
  selector: 'app-financeiro-faturamento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, CampoMoedaDirective],
  templateUrl: './faturamento.html',
  styleUrl: './faturamento.scss',
})
export class FinanceiroFaturamento implements OnInit {
  private readonly service = inject(FinanceiroService);
  private readonly alert = inject(AlertService);

  /** ADMIN da clínica e autônomo; o atendente só recebe. */
  readonly gestor = inject(UserProfileService).possuiPerfil(['ADMIN', 'ADMIN_SISTEMA']);
  private readonly plano = inject(RecursosDoPlanoService);
  /** Módulo Fiscal: sem ele, as notas já emitidas continuam visíveis, mas não há emissão nem ações. */
  readonly fiscal = computed(() => this.plano.recursos().fiscal);
  readonly formas = FORMAS_RECEBIMENTO;
  readonly reais = reais;
  readonly dataBR = dataBR;
  readonly rotuloStatusAtendimento = rotuloStatus;
  readonly classeStatus = classeStatus;

  readonly aba = signal<Aba>(this.gestor ? 'aFaturar' : 'contas');

  // ---- A faturar
  readonly afDe = signal(somarDias(hojeISO(), -30));
  readonly afAte = signal(hojeISO());
  readonly aFaturar = signal<AtendimentoAFaturar[]>([]);
  readonly carregandoAF = signal(false);
  readonly totalAFaturar = computed(() => this.aFaturar().reduce((s, a) => s + a.valorPrevisto, 0));

  // ---- Contas
  readonly situacoes = SITUACOES;
  readonly filtroStatus = signal('ABERTA,PARCIAL');
  /** Contas por situação, com a busca e o período atuais (null enquanto não carrega). */
  readonly contagens = signal<Record<string, number> | null>(null);
  private contando?: Subscription;
  readonly busca = signal('');
  readonly contasDe = signal('');
  readonly contasAte = signal('');
  readonly contas = signal<ContaResumo[]>([]);
  readonly pagina = signal(0);
  readonly totalPaginas = signal(0);
  readonly totalContas = signal(0);
  readonly carregandoContas = signal(false);

  // ---- Diálogos
  readonly edicao = signal<Edicao | null>(null);
  readonly recebendo = signal<Recebendo | null>(null);
  readonly detalhe = signal<Conta | null>(null);
  readonly emissao = signal<EmissaoNota | null>(null);
  readonly salvando = signal(false);

  readonly subtotalEdicao = computed(() => {
    const e = this.edicao();
    return e ? e.itens.reduce((s, i) => s + this.totalItem(i), 0) : 0;
  });

  ngOnInit(): void {
    if (this.gestor) this.carregarAFaturar();
    this.carregarContas();
  }

  rotuloTipo(tipo: string): string {
    return ROTULO_TIPO[tipo] ?? tipo;
  }

  rotuloStatus(s: StatusConta): string {
    return ROTULO_STATUS_CONTA[s];
  }

  // ======================= A faturar =======================
  carregarAFaturar(): void {
    this.carregandoAF.set(true);
    this.service.aFaturar(this.afDe(), this.afAte()).subscribe({
      next: (l) => {
        this.aFaturar.set(l);
        this.carregandoAF.set(false);
      },
      error: (err) => {
        this.carregandoAF.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível carregar os atendimentos a faturar.');
      },
    });
  }

  faturar(a: AtendimentoAFaturar): void {
    const previa = a.internacaoId
      ? this.service.previaInternacao(a.internacaoId)
      : this.service.previa(a.agendamentoId!);
    previa.subscribe({
      next: (p) => this.edicao.set({
        id: null, agendamentoId: p.agendamentoId ?? null, internacaoId: p.internacaoId ?? null, clienteId: p.clienteId, petId: p.petId,
        descricao: p.descricao, data: p.data, observacoes: '', desconto: 0, acrescimo: 0,
        itens: p.itens.map((i) => ({ ...i, comissionavel: i.comissionavel ?? true })), recebido: 0, semPreco: p.semPreco,
      }),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível montar a conta.'),
    });
  }

  // ======================= Contas =======================
  filtrarSituacao(status: string): void {
    this.filtroStatus.set(status);
    this.carregarContas();
  }

  /** Total de cada situação para os botões do filtro; se falhar, eles ficam sem o número. */
  private contarSituacoes(): void {
    const filtros = { busca: this.busca(), de: this.contasDe(), ate: this.contasAte() };
    this.contando?.unsubscribe();
    this.contando = forkJoin(SITUACOES.map((s) => this.service.contas({ ...filtros, status: s.status }, 0, 1))).subscribe({
      next: (paginas) => this.contagens.set(Object.fromEntries(SITUACOES.map((s, i) => [s.status, paginas[i].totalElements]))),
      error: () => this.contagens.set(null),
    });
  }

  carregarContas(pagina = 0): void {
    this.carregandoContas.set(true);
    this.service.contas({ status: this.filtroStatus(), busca: this.busca(), de: this.contasDe(), ate: this.contasAte() }, pagina).subscribe({
      next: (p) => {
        this.contas.set(p.content);
        this.pagina.set(p.number);
        this.totalPaginas.set(p.totalPages);
        this.totalContas.set(p.totalElements);
        this.carregandoContas.set(false);
      },
      error: (err) => {
        this.carregandoContas.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível carregar as contas.');
      },
    });
    this.contarSituacoes(); // depois da lista, para não atrasá-la
  }

  novaConta(): void {
    this.edicao.set({
      id: null, agendamentoId: null, internacaoId: null, clienteId: null, petId: null, descricao: '', data: hojeISO(), observacoes: '',
      desconto: 0, acrescimo: 0, itens: [{ descricao: '', quantidade: 1, valorUnitario: 0, comissionavel: true }], recebido: 0, semPreco: false,
    });
  }

  editar(c: ContaResumo): void {
    this.service.conta(c.id).subscribe({
      next: (conta) => {
        this.detalhe.set(null);
        this.edicao.set({
          id: conta.id, agendamentoId: conta.agendamentoId, internacaoId: conta.internacaoId ?? null, clienteId: conta.clienteId, petId: conta.petId,
          descricao: conta.descricao, data: conta.data, observacoes: conta.observacoes ?? '',
          desconto: conta.desconto, acrescimo: conta.acrescimo,
          itens: conta.itens.map((i) => ({ descricao: i.descricao, quantidade: i.quantidade, valorUnitario: i.valorUnitario, comissionavel: i.comissionavel ?? true })),
          recebido: conta.recebido, semPreco: false,
        });
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível abrir a conta.'),
    });
  }

  verDetalhe(c: ContaResumo): void {
    this.service.conta(c.id).subscribe({
      next: (conta) => this.detalhe.set(conta),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível abrir a conta.'),
    });
  }

  async cancelar(c: ContaResumo): Promise<void> {
    if (!(await this.alert.confirm(`Cancelar a conta "${c.descricao}" de ${reais(c.total)}?`, 'Cancelar conta'))) return;
    this.service.cancelarConta(c.id).subscribe({
      next: () => {
        this.detalhe.set(null);
        this.alert.success('Conta cancelada.');
        this.recarregar();
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível cancelar a conta.'),
    });
  }

  async estornar(conta: Conta, recebimentoId: number, valor: number): Promise<void> {
    if (!(await this.alert.confirm(`Estornar o recebimento de ${reais(valor)}?`, 'Estornar'))) return;
    this.service.estornar(recebimentoId).subscribe({
      next: (atualizada) => {
        this.detalhe.set(atualizada);
        this.recarregar();
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível estornar.'),
    });
  }

  // ======================= Nota fiscal (NFS-e) =======================
  abrirEmissao(conta: Conta): void {
    this.service.previaNotaFiscal(conta.id).subscribe({
      next: (previa) => this.emissao.set({ conta, previa, valor: previa.valor, discriminacao: previa.discriminacao }),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível preparar a nota fiscal.'),
    });
  }

  confirmarEmissao(): void {
    const e = this.emissao();
    if (!e) return;
    if (!(Number(e.valor) > 0) || !e.discriminacao.trim()) {
      this.alert.warning('Informe o valor e a discriminação do serviço.');
      return;
    }
    this.salvando.set(true);
    this.service.emitirNotaFiscal(e.conta.id, { valor: Number(e.valor), discriminacao: e.discriminacao.trim() }).subscribe({
      next: (nota) => {
        this.salvando.set(false);
        this.emissao.set(null);
        this.alert.success(nota.status === 'AUTORIZADA' ? 'Nota fiscal autorizada.' : 'Nota enviada para a prefeitura. A autorização pode levar alguns minutos.');
        this.reabrirDetalhe(e.conta.id);
      },
      error: (err) => {
        this.salvando.set(false);
        this.emissao.set(null);
        this.alert.error(err?.error?.message ?? 'Não foi possível emitir a nota fiscal.');
        this.reabrirDetalhe(e.conta.id);
      },
    });
  }

  atualizarNota(conta: Conta): void {
    const nota = conta.notaFiscal;
    if (!nota) return;
    this.service.atualizarNotaFiscal(nota.id).subscribe({
      next: (n) => {
        if (n.status === 'PROCESSANDO') this.alert.info('A prefeitura ainda está processando a nota.');
        this.reabrirDetalhe(conta.id);
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível consultar a nota.'),
    });
  }

  async cancelarNota(conta: Conta): Promise<void> {
    const nota = conta.notaFiscal;
    if (!nota) return;
    const justificativa = await this.alert.prompt('Motivo do cancelamento (mínimo de 15 caracteres)', `Cancelar a NFS-e nº ${nota.numero ?? ''}`);
    if (!justificativa) return;
    if (justificativa.trim().length < 15) {
      this.alert.warning('O motivo do cancelamento precisa ter pelo menos 15 caracteres.');
      return;
    }
    this.service.cancelarNotaFiscal(nota.id, justificativa.trim()).subscribe({
      next: () => {
        this.alert.success('Nota fiscal cancelada.');
        this.reabrirDetalhe(conta.id);
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível cancelar a nota.'),
    });
  }

  async enviarNota(conta: Conta): Promise<void> {
    const nota = conta.notaFiscal;
    if (!nota) return;
    const email = await this.alert.prompt('E-mail do cliente', 'Enviar a nota fiscal por e-mail');
    if (!email?.trim()) return;
    this.service.enviarNotaFiscal(nota.id, [email.trim()]).subscribe({
      next: () => this.alert.success('A nota será enviada por e-mail em instantes.'),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível enviar a nota.'),
    });
  }

  /** Abre o WhatsApp com a mensagem e o link do PDF (sem telefone, o WhatsApp pede o contato). */
  whatsappNota(conta: Conta): void {
    const nota = conta.notaFiscal;
    if (!nota) return;
    abrirWhatsapp(this.service.whatsappNotaFiscal(nota.id), {
      aoFalhar: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível montar a mensagem do WhatsApp.'),
      semApp: this.whatsappWeb,
    });
  }

  /** WhatsApp Desktop não abriu e o navegador bloqueou a aba do WhatsApp Web: abre com um clique. */
  private readonly whatsappWeb = (web: string): void => {
    void this.alert.confirm('O WhatsApp não abriu neste computador. Abrir pelo WhatsApp Web?', 'WhatsApp').then((ok) => {
      if (ok) window.open(web, '_blank');
    });
  };

  private reabrirDetalhe(contaId: number): void {
    this.service.conta(contaId).subscribe({ next: (c) => this.detalhe.set(c) });
    this.carregarContas(this.pagina());
  }

  // ======================= Edição da conta =======================
  totalItem(i: ItemConta): number {
    return Math.round((Number(i.quantidade) || 0) * (Number(i.valorUnitario) || 0) * 100) / 100;
  }

  totalEdicao(e: Edicao): number {
    return Math.round((this.subtotalEdicao() - (Number(e.desconto) || 0) + (Number(e.acrescimo) || 0)) * 100) / 100;
  }

  adicionarItem(): void {
    this.edicao.update((e) => (e ? { ...e, itens: [...e.itens, { descricao: '', quantidade: 1, valorUnitario: 0, comissionavel: true }] } : e));
  }

  removerItem(item: ItemConta): void {
    this.edicao.update((e) => (e ? { ...e, itens: e.itens.filter((i) => i !== item) } : e));
  }

  /** Recalcula os totais depois de editar um campo (os itens são editados no lugar). */
  atualizarEdicao(): void {
    this.edicao.update((e) => (e ? { ...e, itens: [...e.itens] } : e));
  }

  salvarConta(): void {
    const e = this.edicao();
    if (!e) return;
    if (!e.descricao.trim() || !e.data) {
      this.alert.warning('Informe a descrição e a data da conta.');
      return;
    }
    if (!e.itens.length || e.itens.some((i) => !i.descricao.trim() || !(Number(i.quantidade) > 0))) {
      this.alert.warning('Cada item precisa de descrição e quantidade.');
      return;
    }
    const payload: ContaPayload = {
      agendamentoId: e.agendamentoId, internacaoId: e.internacaoId, clienteId: e.clienteId, petId: e.petId,
      descricao: e.descricao.trim(), data: e.data, observacoes: e.observacoes || null,
      desconto: Number(e.desconto) || 0, acrescimo: Number(e.acrescimo) || 0,
      itens: e.itens.map((i) => ({ descricao: i.descricao.trim(), quantidade: Number(i.quantidade), valorUnitario: Number(i.valorUnitario) || 0, comissionavel: i.comissionavel !== false })),
    };
    this.salvando.set(true);
    const req = e.id ? this.service.atualizarConta(e.id, payload) : this.service.criarConta(payload);
    req.subscribe({
      next: (conta) => {
        this.salvando.set(false);
        this.edicao.set(null);
        this.alert.success(e.id ? 'Conta atualizada.' : 'Conta criada.');
        this.recarregar();
        if (!e.id && conta.restante > 0) this.abrirRecebimento(conta);
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível salvar a conta.');
      },
    });
  }

  // ======================= Recebimento =======================
  abrirRecebimento(c: ContaResumo): void {
    this.detalhe.set(null);
    this.recebendo.set({ conta: c, valor: c.restante, forma: 'PIX', parcelas: 1, data: hojeISO(), observacao: '' });
  }

  confirmarRecebimento(): void {
    const r = this.recebendo();
    if (!r) return;
    if (!(Number(r.valor) > 0)) {
      this.alert.warning('Informe o valor recebido.');
      return;
    }
    this.salvando.set(true);
    this.service.receber(r.conta.id, {
      valor: Number(r.valor), forma: r.forma, data: r.data,
      parcelas: r.forma === 'CREDITO' ? Number(r.parcelas) || 1 : 1, observacao: r.observacao || null,
    }).subscribe({
      next: (conta) => {
        this.salvando.set(false);
        this.recebendo.set(null);
        this.alert.success(conta.status === 'PAGA' ? 'Conta paga.' : `Recebido. Restam ${reais(conta.restante)}.`);
        this.recarregar();
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível registrar o recebimento.');
      },
    });
  }

  private recarregar(): void {
    this.carregarContas(this.pagina());
    if (this.gestor) this.carregarAFaturar();
  }
}
