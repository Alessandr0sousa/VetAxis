import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ClienteHistorico, ClientesService, EventoClienteHistorico, SituacaoPagamento } from '@features/clientes';
import { dataBR, reais } from '@features/financeiro';
import { HistoricoModalService } from '../../shared/historico-modal/historico-modal.service';
import { classeStatus, formatarCPF, formatarTelefone, rotuloStatus } from '@shared/utils';

type FiltroPagamento = 'TODOS' | 'PAGO' | 'A_RECEBER' | 'NAO_FATURADO';

const TIPOS: Record<string, { rotulo: string; icone: string }> = {
  CONSULTA: { rotulo: 'Consultas', icone: 'fa-solid fa-stethoscope' },
  EXAME: { rotulo: 'Exames', icone: 'fa-solid fa-vials' },
  CIRURGIA: { rotulo: 'Cirurgias', icone: 'fa-solid fa-user-doctor' },
  VACINA: { rotulo: 'Vacinas', icone: 'fa-solid fa-syringe' },
  SERVICO: { rotulo: 'Serviços', icone: 'fa-solid fa-scissors' },
  INTERNACAO: { rotulo: 'Internações', icone: 'fa-solid fa-bed-pulse' },
  AVULSA: { rotulo: 'Avulsas', icone: 'fa-solid fa-receipt' },
};

const PAGAMENTO: Record<SituacaoPagamento, { rotulo: string; classe: string }> = {
  PAGO: { rotulo: 'Pago', classe: 'pago' },
  PARCIAL: { rotulo: 'Pago em parte', classe: 'parcial' },
  PENDENTE: { rotulo: 'Pendente', classe: 'pendente' },
  NAO_FATURADO: { rotulo: 'Não faturado', classe: 'nao-faturado' },
};

/** Histórico do cliente: atendimentos de todos os pets, com a situação de pagamento. */
@Component({
  selector: 'app-cliente-historico',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './cliente-historico.html',
  styleUrl: './cliente-historico.scss',
})
export class ClienteHistoricoPage implements OnInit {
  /** Cliente a mostrar (no modal); na rota clientes/:id/historico vem do parâmetro. */
  readonly clienteId = input<number | null>(null);
  /** Dentro do modal: sem o cabeçalho da página. */
  readonly embutido = input(false);
  private readonly rota = inject(ActivatedRoute);
  private get id(): number {
    return this.clienteId() ?? Number(this.rota.snapshot.paramMap.get('id'));
  }
  /** O histórico clínico de cada pet abre no modal (empilhado sobre o do cliente). */
  readonly historicoModal = inject(HistoricoModalService);
  private readonly service = inject(ClientesService);

  readonly historico = signal<ClienteHistorico | null>(null);
  readonly carregando = signal(true);
  readonly erro = signal(false);
  readonly filtroPet = signal<number | null>(null);
  readonly filtroTipo = signal<string | null>(null);
  readonly filtroPagamento = signal<FiltroPagamento>('TODOS');

  readonly tipos = TIPOS;
  readonly pagamento = PAGAMENTO;
  readonly reais = reais;
  readonly dataBR = dataBR;
  readonly classeStatus = classeStatus;
  readonly rotuloStatus = rotuloStatus;
  readonly formatarCPF = formatarCPF;
  readonly formatarTelefone = formatarTelefone;

  readonly financeiro = computed(() => this.historico()?.financeiro ?? null);

  /** Tipos presentes no histórico, na ordem de TIPOS. */
  readonly listaTipos = computed(() => {
    const resumo = this.historico()?.resumo ?? {};
    return Object.keys(TIPOS).filter((t) => (resumo[t] ?? 0) > 0);
  });

  /** Eventos filtrados por pet e tipo (antes do filtro de pagamento, para as contagens). */
  private readonly basePagamento = computed(() => {
    const pet = this.filtroPet();
    const tipo = this.filtroTipo();
    return (this.historico()?.eventos ?? []).filter(
      (e) => (pet === null || e.petId === pet) && (tipo === null || e.tipo === tipo),
    );
  });

  readonly contagemPagamento = computed(() => {
    const eventos = this.basePagamento();
    return {
      TODOS: eventos.length,
      PAGO: eventos.filter((e) => e.pagamento === 'PAGO').length,
      A_RECEBER: eventos.filter((e) => e.pagamento === 'PENDENTE' || e.pagamento === 'PARCIAL').length,
      NAO_FATURADO: eventos.filter((e) => e.pagamento === 'NAO_FATURADO').length,
    } satisfies Record<FiltroPagamento, number>;
  });

  readonly visiveis = computed(() => {
    const f = this.filtroPagamento();
    return this.basePagamento().filter((e) => {
      switch (f) {
        case 'PAGO': return e.pagamento === 'PAGO';
        case 'A_RECEBER': return e.pagamento === 'PENDENTE' || e.pagamento === 'PARCIAL';
        case 'NAO_FATURADO': return e.pagamento === 'NAO_FATURADO';
        default: return true;
      }
    });
  });

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.service.historico(this.id).subscribe({
      next: (h) => {
        this.historico.set(h);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  alternarTipo(tipo: string): void {
    this.filtroTipo.update((atual) => (atual === tipo ? null : tipo));
  }

  selecionarPet(valor: string): void {
    this.filtroPet.set(valor ? Number(valor) : null);
  }

  icone(e: EventoClienteHistorico): string {
    return TIPOS[e.tipo]?.icone ?? 'fa-solid fa-circle';
  }
}
