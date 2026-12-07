import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AgendamentoCompleto, TipoAgendamento } from '@core/models';
import { AgendamentosService } from '@features/agendamentos';
import { UserProfileService } from '@infrastructure/storage';
import { classeStatus, normalizarAgendamentos, rotuloStatus } from '@shared/utils';

type Aba = { tipo: TipoAgendamento; label: string };

/** Resumo, por tipo, dos agendamentos de um dia (painel lateral do formulário de agendamento). */
@Component({
  selector: 'app-consultas-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './consultas-list.html',
  styleUrls: ['./consultas-list.scss'],
})
export class ConsultasList {
  private readonly agendamentoService = inject(AgendamentosService);
  private readonly destroyRef = inject(DestroyRef);

  /** Dia no formato dd/MM/yyyy. */
  readonly diaSelected = input<string>('');

  /** O veterinário autônomo não tem cirurgias. */
  private readonly autonomo = inject(UserProfileService).ehAutonomo();

  readonly abas: Aba[] = [
    { tipo: TipoAgendamento.CONSULTA, label: 'Consultas' },
    { tipo: TipoAgendamento.CIRURGIA, label: 'Cirurgias' },
    { tipo: TipoAgendamento.EXAME, label: 'Exames' },
    { tipo: TipoAgendamento.VACINA, label: 'Vacinas' },
    { tipo: TipoAgendamento.SERVICO, label: 'Serviços' },
  ].filter((a) => !(this.autonomo && a.tipo === TipoAgendamento.CIRURGIA));

  readonly abaAtiva = signal<TipoAgendamento>(TipoAgendamento.CONSULTA);
  readonly agendamentos = signal<AgendamentoCompleto[]>([]);
  readonly itensAba = computed(() => this.agendamentos().filter((a) => a.tipoAgendamento === this.abaAtiva()));

  readonly classeStatus = classeStatus;
  readonly rotuloStatus = rotuloStatus;

  constructor() {
    effect(() => this.carregar(this.diaSelected()));
  }

  total(tipo: TipoAgendamento): number {
    return this.agendamentos().filter((a) => a.tipoAgendamento === tipo).length;
  }

  private carregar(dia: string): void {
    if (!dia) {
      this.agendamentos.set([]);
      return;
    }

    this.agendamentoService
      .buscarPorCampo({
        campo: 'dia',
        valor: dia,
        page: 0,
        size: 200,
        sort: [
          { field: 'dia', direction: 'asc' },
          { field: 'horario', direction: 'asc' },
        ],
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => this.agendamentos.set(normalizarAgendamentos(data.content)),
        error: () => this.agendamentos.set([]),
      });
  }
}
