import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { AgendamentoCompleto, StatusAgendamento, TipoAgendamento } from '@core/models';
import { AgendamentosService } from '@features/agendamentos';
import { RecursosDoPlanoService } from '@features/planos';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { classeStatus, formatarDataBR, normalizarAgendamentos, rotuloStatus } from '@shared/utils';
import { ConsultasFormAgendamentos } from '../consultas/consultas-form-agendamentos/consultas-form-agendamentos';
import type { Pet } from '../models/pet';

type SecaoAgenda = {
  tipo: TipoAgendamento;
  titulo: string;
  icone: string;
  cor: string;
};

const SECOES: SecaoAgenda[] = [
  { tipo: TipoAgendamento.CONSULTA, titulo: 'Consultas', icone: 'fa-solid fa-stethoscope', cor: 'teal' },
  { tipo: TipoAgendamento.CIRURGIA, titulo: 'Cirurgias', icone: 'fa-solid fa-scissors', cor: 'red' },
  { tipo: TipoAgendamento.EXAME, titulo: 'Exames', icone: 'fa-solid fa-vials', cor: 'blue' },
  { tipo: TipoAgendamento.VACINA, titulo: 'Vacinas', icone: 'fa-solid fa-syringe', cor: 'amber' },
  { tipo: TipoAgendamento.SERVICO, titulo: 'Serviços', icone: 'fa-solid fa-briefcase-medical', cor: 'purple' },
];

@Component({
  selector: 'app-agenda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConsultasFormAgendamentos],
  templateUrl: './agenda.html',
  styleUrls: ['./agenda.scss'],
})
export class Agenda {
  private readonly service = inject(AgendamentosService);
  private readonly swa = inject(AlertService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly autonomo = inject(UserProfileService).ehAutonomo();
  private readonly plano = inject(RecursosDoPlanoService);
  /** O veterinário autônomo não agenda cirurgias; o Freemium não tem exames e vacinas. */
  readonly secoes = computed(() => {
    const recursos = this.plano.recursos();
    return SECOES.filter((s) =>
      !(this.autonomo && s.tipo === TipoAgendamento.CIRURGIA)
      && !(s.tipo === TipoAgendamento.EXAME && !recursos.exames)
      && !(s.tipo === TipoAgendamento.VACINA && !recursos.vacinas));
  });
  readonly diaSelected = signal(this.hoje());
  /** "Terça-feira, 08 de dezembro de 2026". */
  readonly diaFormatado = computed(() => {
    const texto = this.diaSelected().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  });
  readonly ehHoje = computed(() => this.diaSelected().getTime() === this.hoje().getTime());

  readonly carregando = signal(false);
  readonly agendamentos = signal<AgendamentoCompleto[]>([]);
  readonly porTipo = computed(() => {
    const mapa = new Map<TipoAgendamento, AgendamentoCompleto[]>();
    SECOES.forEach((s) => mapa.set(s.tipo, []));
    for (const item of this.agendamentos()) {
      mapa.get(item.tipoAgendamento as TipoAgendamento)?.push(item);
    }
    return mapa;
  });

  /** Formulário aberto (tipo + agendamento em edição, se houver). */
  readonly formTipo = signal<TipoAgendamento | null>(null);
  readonly formDto = signal<AgendamentoCompleto | undefined>(undefined);
  readonly petInicial = signal<Pet | undefined>(undefined);

  readonly classeStatus = classeStatus;
  readonly rotuloStatus = rotuloStatus;

  constructor() {
    this.plano.carregar().pipe(takeUntilDestroyed()).subscribe();
    // Atalho vindo da lista de pets: abre o agendamento de consulta com o pet pré-selecionado.
    const pet = inject(Router).currentNavigation()?.extras.state?.['pet'] as Pet | undefined;
    if (pet) {
      this.petInicial.set(pet);
      this.formTipo.set(TipoAgendamento.CONSULTA);
    }

    effect(() => this.listarAgendamentos(this.diaSelected()));
  }

  novoAgendamento(tipo: TipoAgendamento): void {
    this.formDto.set(undefined);
    this.formTipo.set(tipo);
  }

  editarAgendamento(item: AgendamentoCompleto): void {
    this.formDto.set(item);
    this.formTipo.set((item.tipoAgendamento as TipoAgendamento) ?? TipoAgendamento.CONSULTA);
  }

  reagendar(item: AgendamentoCompleto): void {
    this.editarAgendamento({ ...item, status: StatusAgendamento.AGENDADO });
  }

  fecharFormulario(): void {
    this.formTipo.set(null);
    this.formDto.set(undefined);
    this.petInicial.set(undefined);
    this.listarAgendamentos(this.diaSelected());
  }

  mudarDia(delta: number): void {
    const data = new Date(this.diaSelected());
    data.setDate(data.getDate() + delta);
    this.diaSelected.set(data);
  }

  irParaHoje(): void {
    this.diaSelected.set(this.hoje());
  }

  confirmar(item: AgendamentoCompleto, confirmar: boolean): void {
    const status = confirmar ? StatusAgendamento.CONFIRMADO : StatusAgendamento.CANCELADO;
    const acao = async () => {
      if (!confirmar && !(await this.swa.confirm('Deseja realmente cancelar este agendamento?'))) {
        return;
      }
      this.atualizarStatus(item, status, confirmar ? 'Agendamento confirmado!' : 'Agendamento cancelado.', confirmar);
    };
    void acao();
  }

  private listarAgendamentos(dia: Date): void {
    this.carregando.set(true);
    this.service
      .buscarPorCampo({
        campo: 'dia',
        valor: formatarDataBR(dia),
        page: 0,
        size: 200,
        sort: [
          { field: 'dia', direction: 'asc' },
          { field: 'horario', direction: 'asc' },
        ],
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.agendamentos.set(normalizarAgendamentos(data.content));
          this.carregando.set(false);
        },
        error: () => {
          this.agendamentos.set([]);
          this.carregando.set(false);
          this.swa.error('Erro ao carregar os agendamentos do dia.');
        },
      });
  }

  private atualizarStatus(item: AgendamentoCompleto, status: StatusAgendamento, mensagem: string, sucesso: boolean): void {
    const extras: Record<string, unknown> = { statusAgendamento: status };
    switch (item.tipoAgendamento) {
      case TipoAgendamento.CONSULTA:
        Object.assign(extras, { statusConsulta: status, consulta: { ...(item as any).consulta, status } });
        break;
      case TipoAgendamento.CIRURGIA:
        Object.assign(extras, { statusCirurgia: status, cirurgia: { ...(item as any).cirurgia, status, statusCirurgia: status } });
        break;
      case TipoAgendamento.EXAME:
        Object.assign(extras, { statusExame: status, exame: { ...(item as any).exame, status, statusExame: status } });
        break;
      case TipoAgendamento.VACINA:
        Object.assign(extras, { statusVacina: status, vacina: { ...(item as any).vacina, status, statusVacina: status } });
        break;
      case TipoAgendamento.SERVICO:
        Object.assign(extras, { statusServico: status, servico: { ...(item as any).servico, statusServico: status } });
        break;
    }

    const dto = { ...item, status, ...extras } as AgendamentoCompleto;
    delete (dto as any).veterinarioNome;
    delete (dto as any).petNome;

    this.service.atualizarAgendamento(dto).subscribe({
      next: () => {
        sucesso ? this.swa.success(mensagem) : this.swa.warning(mensagem);
        this.listarAgendamentos(this.diaSelected());
      },
      error: () => this.swa.error('Erro ao atualizar o status do agendamento.'),
    });
  }

  private hoje(): Date {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }
}
