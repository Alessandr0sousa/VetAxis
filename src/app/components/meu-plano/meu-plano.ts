import { ChangeDetectionStrategy, Component, OnInit, inject, signal, DestroyRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AssinaturaConta, CodigoPlano, PlanoCatalogo } from '@features/planos';
import { PlanoService } from '@features/planos';
import { AlertService } from '@shared/services';

type PlanoComparado = AssinaturaConta['planos'][number];

/** Linha da comparação: rótulo e como mostrar o valor de cada plano. */
interface Linha {
  rotulo: string;
  icone: string;
  valor: (p: PlanoCatalogo) => string | boolean;
}

const sem = (n: number | null, texto: string): string => (n === null ? 'Sem limite' : `Até ${n} ${texto}`);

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
];

/**
 * Meu plano: compara o plano atual com os outros do tipo da conta e muda de plano pelo Asaas.
 * O plano escolhido só passa a valer quando o pagamento da fatura é confirmado.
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

  readonly linhas = LINHAS;
  readonly dados = signal<AssinaturaConta | null>(null);
  readonly carregando = signal(true);
  readonly enviando = signal<CodigoPlano | 'cancelar' | 'sincronizar' | null>(null);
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
    const ok = await this.alert.confirm(
      `Assinar o plano ${p.rotulo} por ${this.reais(p.valorMensal)}/mês? Você vai pagar a fatura no Asaas (PIX, boleto ou cartão) `
        + 'e o plano muda assim que o pagamento for confirmado.',
      'Mudar de plano',
    );
    if (!ok) return;
    this.enviando.set(p.codigo);
    this.service.assinar(p.codigo, this.cpfCnpj).subscribe({
      next: (novo) => {
        this.dados.set(novo);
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
