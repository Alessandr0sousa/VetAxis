import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { CodigoPlano, ModuloConta, PlanoCatalogo, PlanoConta, PlanoService } from '@features/planos';
import { AlertService } from '@shared/services';
import { contemTexto } from '@shared/utils';

/** Edição em andamento de uma linha (plano e vencimento). */
interface Edicao {
  plano: CodigoPlano;
  vencimento: string;
}

/**
 * Planos das contas (somente ADMIN_SISTEMA): escolhe o plano de cada clínica/autônomo e
 * o vencimento. Plano pago vencido volta para os limites do Freemium. Liga e desliga os módulos
 * (Internação e Fiscal): por padrão como cortesia; "cobrar" põe o módulo na mensalidade (e no Asaas).
 */
@Component({
  selector: 'app-planos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './planos.html',
  styleUrls: ['../configuracoes.scss', './planos.scss'],
})
export class Planos implements OnInit {
  private readonly service = inject(PlanoService);
  private readonly alert = inject(AlertService);

  readonly catalogo = signal<PlanoCatalogo[]>([]);
  readonly contas = signal<PlanoConta[]>([]);
  readonly carregando = signal(true);
  readonly salvando = signal<number | null>(null);
  /** Módulo sendo ligado/desligado: "clinicaId:modulo". */
  readonly salvandoModulo = signal<string | null>(null);
  readonly termo = signal('');
  readonly edicoes = signal<Record<number, Edicao>>({});

  /** Total mensal a cobrar das contas ativas. */
  readonly totalGeral = computed(() =>
    this.contas().filter((c) => c.ativo).reduce((soma, c) => soma + c.cobranca.total, 0),
  );

  /** Contas com plano ou vencimento alterado e ainda não salvo. */
  readonly pendentes = computed(() => this.contas().filter((c) => this.alterado(c)).length);

  readonly visiveis = computed(() => {
    const termo = this.termo();
    return this.contas().filter((c) => !termo || contemTexto(termo, c.nome));
  });

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    forkJoin({ catalogo: this.service.catalogo(), contas: this.service.contas() }).subscribe({
      next: ({ catalogo, contas }) => {
        this.catalogo.set(catalogo);
        this.contas.set(contas);
        this.edicoes.set({});
        this.carregando.set(false);
      },
      error: () => {
        this.carregando.set(false);
        this.alert.error('Não foi possível carregar os planos.');
      },
    });
  }

  /** Planos que servem para o tipo da conta (autônomo ou clínica). */
  planosDoTipo(conta: PlanoConta): PlanoCatalogo[] {
    return this.catalogo().filter((p) => p.tipo === conta.tipo);
  }

  edicao(conta: PlanoConta): Edicao {
    return this.edicoes()[conta.clinicaId] ?? { plano: conta.plano, vencimento: conta.vencimento ?? '' };
  }

  alterar(conta: PlanoConta, campo: keyof Edicao, valor: string): void {
    const atual = { ...this.edicao(conta), [campo]: valor } as Edicao;
    if (atual.plano === 'FREEMIUM') atual.vencimento = '';
    this.edicoes.update((e) => ({ ...e, [conta.clinicaId]: atual }));
  }

  alterado(conta: PlanoConta): boolean {
    const e = this.edicoes()[conta.clinicaId];
    return !!e && (e.plano !== conta.plano || e.vencimento !== (conta.vencimento ?? ''));
  }

  salvar(conta: PlanoConta): void {
    const e = this.edicao(conta);
    this.salvando.set(conta.clinicaId);
    this.service.definir(conta.clinicaId, e.plano, e.vencimento || null).subscribe({
      next: (atualizada) => {
        this.contas.update((lista) => lista.map((c) => (c.clinicaId === atualizada.clinicaId ? atualizada : c)));
        this.edicoes.update((todas) => {
          const { [conta.clinicaId]: _, ...resto } = todas;
          return resto;
        });
        this.salvando.set(null);
        this.alert.success(`Plano de ${atualizada.nome}: ${atualizada.planoRotulo}.`);
      },
      error: (err) => {
        this.salvando.set(null);
        this.alert.error(err?.error?.message || 'Erro ao salvar o plano.');
      },
    });
  }

  /** Módulos que aparecem para a conta (a Internação não existe para o autônomo). */
  modulosDaConta(conta: PlanoConta): ModuloConta[] {
    return (conta.modulos ?? []).filter((m) => conta.tipo === 'CLINICA' || m.codigo !== 'INTERNACAO');
  }

  /** Ligado pelo ADMIN_SISTEMA, contratado, sem custo ou aguardando pagamento (a linha existe). */
  moduloLigado(m: ModuloConta): boolean {
    return m.ativo || m.situacao !== null;
  }

  rotuloOrigem(m: ModuloConta): string {
    if (m.situacao === 'SOLICITADO') return 'aguardando pagamento';
    if (m.vigenteAte) return `até ${this.data(m.vigenteAte)}`;
    switch (m.origem) {
      case 'LEGADO': return 'já usava, sem custo';
      case 'TESTE': return 'teste grátis';
      case 'CONTRATADO': return 'contratado';
      case 'ADMIN': return m.cobrado ? 'cobrado' : 'cortesia';
      default: return '';
    }
  }

  /** Liga/desliga o módulo ou muda a cobrança (padrão ao ligar: cortesia). */
  async definirModulo(conta: PlanoConta, m: ModuloConta, ativo: boolean, cobrado = false): Promise<void> {
    if (!ativo) {
      const ok = await this.alert.confirm(
        `Desligar o módulo ${m.rotulo} de ${conta.nome}? O acesso termina agora${m.cobrado ? ' e o valor sai da assinatura' : ''}.`,
        'Desligar módulo',
      );
      if (!ok) return;
    }
    this.salvandoModulo.set(`${conta.clinicaId}:${m.codigo}`);
    this.service.definirModulo(conta.clinicaId, m.codigo, ativo, cobrado).subscribe({
      next: (atualizada) => {
        this.contas.update((lista) => lista.map((c) => (c.clinicaId === atualizada.clinicaId ? atualizada : c)));
        this.salvandoModulo.set(null);
        this.alert.success(`${m.rotulo} de ${atualizada.nome}: ${ativo ? (cobrado ? 'ligado e cobrado' : 'ligado como cortesia') : 'desligado'}.`);
      },
      error: (err) => {
        this.salvandoModulo.set(null);
        this.alert.error(err?.error?.message || 'Erro ao alterar o módulo.');
      },
    });
  }

  descartar(conta: PlanoConta): void {
    this.edicoes.update((todas) => {
      const { [conta.clinicaId]: _, ...resto } = todas;
      return resto;
    });
  }

  /** Limites e telas que ficam de fora do plano (só o que é limitado aparece). */
  restricoes(p: PlanoCatalogo): string[] {
    const linhas: string[] = [];
    if (p.maxClientes !== null) linhas.push(`Até ${p.maxClientes} clientes`);
    if (p.maxServicos !== null) linhas.push(`Até ${p.maxServicos} serviços no catálogo`);
    if (p.maxItensEstoque !== null) linhas.push(`Até ${p.maxItensEstoque} medicamentos e ${p.maxItensEstoque} produtos`);
    if (p.maxAgendamentosMes !== null) linhas.push(`Até ${p.maxAgendamentosMes} agendamentos/mês (consultas e serviços)`);
    if (p.maxOrcamentosMes !== null) linhas.push(`Até ${p.maxOrcamentosMes} orçamentos/mês`);
    if (p.janelaEscalaDias !== null) {
      linhas.push(`Escala nos próximos ${p.janelaEscalaDias} dias${p.maxDiasEscala !== null ? ` (até ${p.maxDiasEscala} dias)` : ''}`);
    }
    const sem = [
      !p.recursos.exames && 'exames',
      !p.recursos.vacinas && 'vacinas',
      !p.recursos.historicoPet && 'histórico do pet',
      !p.recursos.financeiro && 'financeiro',
    ].filter(Boolean);
    if (sem.length) linhas.push(`Sem ${sem.join(', ').replace(/, ([^,]*)$/, ' e $1')}`);
    return linhas;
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

  /** Uso perto (>= 80%) ou acima do limite. */
  alerta(uso: number, limite: number | null): boolean {
    return limite !== null && uso >= limite * 0.8;
  }
}
