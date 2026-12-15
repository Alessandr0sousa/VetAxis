import { ChangeDetectionStrategy, Component, OnInit, inject, signal, DestroyRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AssinaturaConta, CodigoModulo, CodigoPlano, ModuloConta, PlanoCatalogo } from '@features/planos';
import { PlanoService, RecursosDoPlanoService } from '@features/planos';
import { AlertService } from '@shared/services';

type PlanoComparado = AssinaturaConta['planos'][number];

/** Linha da comparação: rótulo e como mostrar o valor de cada plano. */
interface Linha {
  rotulo: string;
  icone: string;
  valor: (p: PlanoCatalogo) => string | boolean;
}

const sem = (n: number | null, texto: string): string => (n === null ? 'Sem limite' : `Até ${n} ${texto}`);

const reaisBR = (v: number): string => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Módulo no plano: incluído (check), contratável à parte (texto) ou indisponível (x). */
const modulo = (codigo: CodigoModulo) => (p: PlanoCatalogo): string | boolean => {
  const m = p.modulos?.find((x) => x.codigo === codigo);
  if (!m) return false;
  if (m.incluso) return true;
  return m.disponivel ? `Módulo +${reaisBR(m.preco)}/mês` : false;
};

const LINHAS: Linha[] = [
  { rotulo: 'Usuários', icone: 'fa-solid fa-users', valor: (p) => `${p.maxUsuarios}${p.usuarioExtra !== null ? ' incluídos' : ''}` },
  { rotulo: 'Pets', icone: 'fa-solid fa-paw', valor: (p) => sem(p.maxPets, 'pets') },
  { rotulo: 'Clientes', icone: 'fa-solid fa-user', valor: (p) => sem(p.maxClientes, 'clientes') },
  { rotulo: 'Serviços no catálogo', icone: 'fa-solid fa-briefcase-medical', valor: (p) => sem(p.maxServicos, 'serviços') },
  {
    rotulo: 'Estoque', icone: 'fa-solid fa-boxes-stacked',
    valor: (p) => (p.maxItensEstoque === null ? 'Sem limite' : `${p.maxItensEstoque} medicamentos e ${p.maxItensEstoque} produtos`),
  },
  {
    rotulo: 'Agendamentos (consultas e serviços)', icone: 'fa-solid fa-calendar-days',
    valor: (p) => (p.maxAgendamentosMes === null ? 'Sem limite' : `${p.maxAgendamentosMes} por mês`),
  },
  {
    rotulo: 'Orçamentos', icone: 'fa-solid fa-file-invoice',
    valor: (p) => (p.maxOrcamentosMes === null ? 'Sem limite' : `${p.maxOrcamentosMes} por mês`),
  },
  {
    rotulo: 'Escala', icone: 'fa-solid fa-calendar-check',
    valor: (p) => (p.janelaEscalaDias === null ? 'Sem limite'
      : `Próximos ${p.janelaEscalaDias} dias${p.maxDiasEscala !== null ? ` (até ${p.maxDiasEscala})` : ''}`),
  },
  { rotulo: 'Agenda de exames', icone: 'fa-solid fa-vials', valor: (p) => p.recursos.exames },
  { rotulo: 'Agenda de vacinas', icone: 'fa-solid fa-syringe', valor: (p) => p.recursos.vacinas },
  { rotulo: 'Histórico do pet', icone: 'fa-solid fa-clock-rotate-left', valor: (p) => p.recursos.historicoPet },
  { rotulo: 'Financeiro (faturamento, despesas e caixa)', icone: 'fa-solid fa-money-bill-wave', valor: (p) => p.recursos.financeiro },
  { rotulo: 'Internação', icone: 'fa-solid fa-procedures', valor: modulo('INTERNACAO') },
  { rotulo: 'Nota fiscal de serviço (NFS-e)', icone: 'fa-solid fa-receipt', valor: modulo('FISCAL') },
];

/**
 * Meu plano: compara o plano atual com os outros do tipo da conta e muda de plano pelo Asaas.
 * O plano escolhido só passa a valer quando o pagamento da fatura é confirmado.
 * Módulos (Internação e Fiscal): com a assinatura em dia, contrata/cancela à parte (libera na hora e
 * entra na próxima mensalidade); sem ela, os módulos marcados vão junto com o plano assinado.
 */
@Component({
  selector: 'app-meu-plano',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './meu-plano.html',
  styleUrl: './meu-plano.scss',
})
export class MeuPlano implements OnInit {
  private readonly service = inject(PlanoService);
  private readonly alert = inject(AlertService);
  private readonly recursos = inject(RecursosDoPlanoService);

  readonly linhas = LINHAS;
  readonly dados = signal<AssinaturaConta | null>(null);
  readonly carregando = signal(true);
  readonly enviando = signal<CodigoPlano | CodigoModulo | 'cancelar' | 'sincronizar' | null>(null);
  /** Módulos marcados para entrar na próxima assinatura (sem assinatura em dia). */
  readonly escolhidos = signal<ReadonlySet<CodigoModulo>>(new Set());
  readonly erro = signal(false);
  cpfCnpj = '';

  private readonly destroyRef = inject(DestroyRef);
  private conferencia?: ReturnType<typeof setInterval>;
  private conferenciaInicio = 0;
  private readonly aoVoltar = () => {
    if (document.visibilityState === 'visible') this.conferirSozinho();
  };

  ngOnInit(): void {
    this.carregar();
    if (typeof document === 'undefined') return; // SSR: sem conferência automática
    this.conferenciaInicio = Date.now();
    // Pagamento aguardando: confere sozinho no Asaas a cada 20 s (por até 15 min) e quando a
    // pessoa volta para esta aba (depois de pagar a fatura em outra).
    this.conferencia = setInterval(() => {
      if (Date.now() - this.conferenciaInicio < 15 * 60_000) this.conferirSozinho();
    }, 20_000);
    document.addEventListener('visibilitychange', this.aoVoltar);
    window.addEventListener('focus', this.aoVoltar);
    this.destroyRef.onDestroy(() => {
      clearInterval(this.conferencia);
      document.removeEventListener('visibilitychange', this.aoVoltar);
      window.removeEventListener('focus', this.aoVoltar);
    });
  }

  /** Conferência silenciosa: só avisa quando o pagamento é confirmado e o plano muda. */
  private conferirSozinho(): void {
    const d = this.dados();
    if (!d?.assinatura.planoSolicitado || this.enviando()) return;
    const solicitado = d.assinatura.planoSolicitadoRotulo;
    this.service.sincronizarAssinatura().subscribe({
      next: (novo) => {
        this.dados.set(novo);
        if (!novo.assinatura.planoSolicitado) {
          this.alert.success(`Pagamento confirmado: o plano ${solicitado ?? ''} já está ativo.`.replace('  ', ' '));
          this.recursos.recarregar();
        }
      },
      error: () => undefined,
    });
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.service.minhaAssinatura().subscribe({
      next: (d) => {
        this.dados.set(d);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  /** Confere o pagamento no Asaas (não depende do aviso automático chegar). */
  jaPaguei(): void {
    const solicitado = this.dados()?.assinatura.planoSolicitadoRotulo;
    this.enviando.set('sincronizar');
    this.service.sincronizarAssinatura().subscribe({
      next: (d) => {
        this.dados.set(d);
        this.enviando.set(null);
        if (d.assinatura.planoSolicitado) {
          this.alert.info('O Asaas ainda não confirmou o pagamento. Se você acabou de pagar, tente de novo em alguns minutos.');
        } else {
          this.alert.success(`Pagamento confirmado: o plano ${solicitado ?? ''} já está ativo.`.replace('  ', ' '));
          this.recursos.recarregar();
        }
      },
      error: (err) => {
        this.enviando.set(null);
        this.alert.error(err?.error?.message ?? 'Não foi possível conferir o pagamento agora.');
      },
    });
  }

  async assinar(p: PlanoComparado): Promise<void> {
    const d = this.dados();
    if (!d) return;
    if (d.precisaDocumento && this.cpfCnpj.replace(/\D/g, '').length < 11) {
      this.alert.warning('Informe o CPF ou o CNPJ para a cobrança.');
      return;
    }
    const extras = this.modulosExtras(p);
    const comModulos = extras.length ? ` com ${extras.map((m) => m.rotulo).join(' e ')}` : '';
    const perdeInternacao = this.perdeInternacao(p)
      ? ' Atenção: sem o módulo Internação, as internações ficam só para consulta, alta e óbito.'
      : '';
    const ok = await this.alert.confirm(
      `Assinar o plano ${p.rotulo}${comModulos} por ${this.reais(this.valorComModulos(p))}/mês? Você vai pagar a fatura no Asaas `
        + `(PIX, boleto ou cartão) e o plano muda assim que o pagamento for confirmado.${perdeInternacao}`,
      'Mudar de plano',
    );
    if (!ok) return;
    this.enviando.set(p.codigo);
    this.service.assinar(p.codigo, this.cpfCnpj, this.modulosDaAssinatura(p)).subscribe({
      next: (novo) => {
        this.dados.set(novo);
        this.escolhidos.set(new Set());
        this.enviando.set(null);
        this.conferenciaInicio = Date.now();
        this.abrirFatura(novo.assinatura.faturaUrl);
      },
      error: (err) => {
        this.enviando.set(null);
        this.alert.error(err?.error?.message ?? 'Não foi possível criar a assinatura.');
      },
    });
  }

  async cancelar(): Promise<void> {
    const conta = this.dados()?.conta;
    if (!conta) return;
    const ate = conta.vencimento ? ` até ${this.data(conta.vencimento)}` : '';
    const ok = await this.alert.confirm(
      `Cancelar a assinatura? O plano ${conta.planoRotulo} continua valendo${ate} e depois a conta volta aos limites do Freemium.`,
      'Cancelar assinatura',
    );
    if (!ok) return;
    this.enviando.set('cancelar');
    this.service.cancelarAssinatura().subscribe({
      next: (novo) => {
        this.dados.set(novo);
        this.enviando.set(null);
        this.alert.success('Assinatura cancelada.');
      },
      error: (err) => {
        this.enviando.set(null);
        this.alert.error(err?.error?.message ?? 'Não foi possível cancelar a assinatura.');
      },
    });
  }

  /** Módulos da conta que fazem sentido mostrar (a Internação não existe para o autônomo). */
  modulosVisiveis(d: AssinaturaConta): ModuloConta[] {
    return (d.conta.modulos ?? []).filter((m) => d.conta.tipo === 'CLINICA' || m.codigo !== 'INTERNACAO');
  }

  /** Assinatura paga e em dia: os módulos são contratados à parte, na hora. */
  assinaturaEmDia(d: AssinaturaConta): boolean {
    return d.assinatura.ativa && !d.assinatura.planoSolicitado && !d.conta.vencido;
  }

  /** Pago, em vigor e sem data de fim. */
  contratado(m: ModuloConta): boolean {
    return m.cobrado === true && m.situacao === 'ATIVO' && !m.vigenteAte;
  }

  /** Sem custo e sem data de fim (já usava ou cortesia). */
  semCusto(m: ModuloConta): boolean {
    return m.cobrado === false && m.situacao === 'ATIVO' && !m.vigenteAte;
  }

  /** Texto da situação do módulo na conta. */
  situacaoModulo(m: ModuloConta): string {
    if (m.incluso) return 'Incluído no seu plano';
    if (m.situacao === 'SOLICITADO') return 'Aguardando o pagamento do plano';
    if (this.contratado(m)) return `Contratado · ${this.reais(m.preco)}/mês`;
    if (this.semCusto(m)) return m.origem === 'LEGADO' ? 'Sem custo (sua clínica já usava a internação)' : 'Cortesia, sem custo';
    if (m.ativo && m.vigenteAte) {
      return m.origem === 'TESTE' ? `Liberado no teste grátis até ${this.data(m.vigenteAte)}` : `Cancelado: vale até ${this.data(m.vigenteAte)}`;
    }
    if (!m.disponivel) return m.codigo === 'INTERNACAO' ? 'Disponível só no Clínica Essencial' : 'Disponível nos planos pagos: mude de plano';
    return `${this.reais(m.preco)}/mês`;
  }

  /** Pode contratar (ou marcar para a próxima assinatura). */
  podeContratar(m: ModuloConta): boolean {
    return m.disponivel && !m.incluso && m.situacao !== 'SOLICITADO' && !this.contratado(m) && !this.semCusto(m);
  }

  alternarEscolha(codigo: CodigoModulo, marcado: boolean): void {
    const novo = new Set(this.escolhidos());
    if (marcado) {
      novo.add(codigo);
    } else {
      novo.delete(codigo);
    }
    this.escolhidos.set(novo);
  }

  /** Módulos marcados que o plano aceita e ainda não estão na mensalidade. */
  private modulosExtras(p: PlanoComparado): ModuloConta[] {
    const conta = this.dados()?.conta;
    return (conta?.modulos ?? []).filter((m) => {
      const noPlano = p.modulos?.find((x) => x.codigo === m.codigo);
      return this.escolhidos().has(m.codigo) && !!noPlano?.disponivel && !noPlano.incluso && !this.contratado(m);
    });
  }

  /** Valor da assinatura com os módulos marcados (valorMensal já traz os módulos que a conta paga). */
  valorComModulos(p: PlanoComparado): number {
    return p.valorMensal + this.modulosExtras(p).reduce((t, m) => t + m.preco, 0);
  }

  /** Módulos enviados com a assinatura: os pagos hoje + os marcados (nada marcado = a API leva os pagos). */
  private modulosDaAssinatura(p: PlanoComparado): CodigoModulo[] | undefined {
    const extras = this.modulosExtras(p);
    if (!extras.length) return undefined;
    const pagos = (this.dados()?.conta.modulos ?? [])
      .filter((m) => this.contratado(m) && p.modulos?.some((x) => x.codigo === m.codigo && x.disponivel && !x.incluso))
      .map((m) => m.codigo);
    return [...pagos, ...extras.map((m) => m.codigo)];
  }

  /** A troca deixa a clínica sem internação (vai para o Essencial sem o módulo). */
  private perdeInternacao(p: PlanoComparado): boolean {
    const m = this.dados()?.conta.modulos?.find((x) => x.codigo === 'INTERNACAO');
    const noPlano = p.modulos?.find((x) => x.codigo === 'INTERNACAO');
    if (!m?.ativo || !noPlano || noPlano.incluso) return false;
    return !this.semCusto(m) && !this.contratado(m) && !this.escolhidos().has('INTERNACAO');
  }

  async contratarModulo(m: ModuloConta): Promise<void> {
    const total = (this.dados()?.conta.cobranca.total ?? 0) + m.preco;
    const ok = await this.alert.confirm(
      `Contratar o módulo ${m.rotulo} por ${this.reais(m.preco)}/mês? Ele é liberado agora e entra na próxima mensalidade `
        + `(total ${this.reais(total)}/mês).`,
      'Contratar módulo',
    );
    if (!ok) return;
    this.enviando.set(m.codigo);
    this.service.contratarModulo(m.codigo).subscribe({
      next: (novo) => {
        this.dados.set(novo);
        this.enviando.set(null);
        this.recursos.recarregar();
        this.alert.success(`Módulo ${m.rotulo} contratado.`);
      },
      error: (err) => {
        this.enviando.set(null);
        this.alert.error(err?.error?.message ?? 'Não foi possível contratar o módulo.');
      },
    });
  }

  async cancelarModulo(m: ModuloConta): Promise<void> {
    const conta = this.dados()?.conta;
    const ate = conta?.vencimento ? ` até ${this.data(conta.vencimento)}` : '';
    const aviso = m.codigo === 'INTERNACAO' ? ' Depois disso, as internações ficam só para consulta, alta e óbito.' : '';
    const ok = await this.alert.confirm(
      `Cancelar o módulo ${m.rotulo}? Ele sai da próxima mensalidade e continua valendo${ate}.${aviso}`,
      'Cancelar módulo',
    );
    if (!ok) return;
    this.enviando.set(m.codigo);
    this.service.cancelarModulo(m.codigo).subscribe({
      next: (novo) => {
        this.dados.set(novo);
        this.enviando.set(null);
        this.recursos.recarregar();
        this.alert.success(`Módulo ${m.rotulo} cancelado.`);
      },
      error: (err) => {
        this.enviando.set(null);
        this.alert.error(err?.error?.message ?? 'Não foi possível cancelar o módulo.');
      },
    });
  }

  abrirFatura(url: string | null): void {
    this.conferenciaInicio = Date.now(); // pagando agora: volta a conferir sozinho
    if (url) window.open(url, '_blank', 'noopener');
  }

  /** Valor de uma linha da comparação para o plano. */
  valor(linha: Linha, p: PlanoCatalogo): string | boolean {
    return linha.valor(p);
  }

  ehTexto(v: string | boolean): v is string {
    return typeof v === 'string';
  }

  reais(valor: number): string {
    return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  /** dd/MM/yyyy */
  data(iso: string | null): string {
    if (!iso) return '';
    const [a, m, d] = iso.split('-');
    return `${d}/${m}/${a}`;
  }
}
