import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DisponibilidadeService } from '@features/agendamentos';
import { AlertaVacina, VacinaAlertasService } from '@features/vacinas';
import { VeterinarioService } from '@features/veterinarios';
import { RecursosDoPlanoService } from '@features/planos';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { EscolhaHorario } from '../../shared/escolha-horario/escolha-horario';

interface Agendando {
  alerta: AlertaVacina;
  dia: string;
  horario: string;
  /** null = duração padrão da clínica. */
  duracao: number | null;
  veterinarioId: number | null;
}

const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** yyyy-MM-dd → dd/MM/yyyy */
const dataBR = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/**
 * Card do Dashboard com as vacinas cuja próxima dose (da série ou reforço) está vencendo dentro
 * da antecedência da clínica ou atrasada. Permite agendar a próxima dose ou dispensar o alerta.
 */
@Component({
  selector: 'app-vacinas-a-vencer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, EscolhaHorario],
  templateUrl: './vacinas-a-vencer.html',
  styleUrl: './vacinas-a-vencer.scss',
})
export class VacinasAVencer implements OnInit {
  private readonly service = inject(VacinaAlertasService);
  private readonly veterinarioService = inject(VeterinarioService);
  private readonly alert = inject(AlertService);
  private readonly disponibilidade = inject(DisponibilidadeService);
  private readonly escolhaHorario = viewChild(EscolhaHorario);
  private readonly plano = inject(RecursosDoPlanoService);

  readonly gestor = inject(UserProfileService).possuiPerfil(['ADMIN', 'ADMIN_SISTEMA']);
  readonly dataBR = dataBR;

  /** Sem a agenda de vacinas no plano, o card não aparece. */
  readonly disponivel = computed(() => this.plano.recursos().vacinas);
  readonly alertas = signal<AlertaVacina[]>([]);
  readonly dias = signal(15);
  readonly carregando = signal(false);
  readonly atrasadas = computed(() => this.alertas().filter((a) => a.situacao === 'ATRASADA').length);

  readonly configurando = signal<number | null>(null);
  readonly agendando = signal<Agendando | null>(null);
  readonly veterinarios = signal<{ id: number; nome: string }[]>([]);
  readonly salvando = signal(false);

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.service.alertas().subscribe({
      next: (r) => {
        this.alertas.set(r.alertas);
        this.dias.set(r.dias);
        this.carregando.set(false);
      },
      error: () => this.carregando.set(false),
    });
  }

  /** "vence hoje", "vence em 3 dias", "atrasada há 2 dias" */
  prazo(a: AlertaVacina): string {
    if (a.dias === 0) return 'vence hoje';
    if (a.dias < 0) return `atrasada há ${-a.dias} dia${a.dias === -1 ? '' : 's'}`;
    return `vence em ${a.dias} dia${a.dias === 1 ? '' : 's'}`;
  }

  // ---- Antecedência (ADMIN)
  salvarAntecedencia(): void {
    const dias = Number(this.configurando());
    if (!(dias >= 1 && dias <= 180)) {
      this.alert.warning('Informe entre 1 e 180 dias.');
      return;
    }
    this.service.configurar(dias).subscribe({
      next: () => {
        this.configurando.set(null);
        this.carregar();
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível salvar a antecedência.'),
    });
  }

  // ---- Agendar a próxima dose
  abrirAgendamento(a: AlertaVacina): void {
    const hoje = hojeISO();
    this.agendando.set({ alerta: a, dia: a.proximaDose < hoje ? hoje : a.proximaDose, horario: '', duracao: null, veterinarioId: a.veterinarioId });
    if (!this.veterinarios().length) {
      this.veterinarioService.listar(0, 300).subscribe({
        next: (p) => this.veterinarios.set((p.content ?? []).map((v) => ({ id: Number(v.id), nome: String(v.nome ?? '') }))),
      });
    }
  }

  /** Outro dia ou veterinário: a lista de horários muda. */
  alterar(dados: Partial<Agendando>): void {
    this.agendando.update((ag) => (ag ? { ...ag, ...('dia' in dados || 'veterinarioId' in dados ? { horario: '' } : {}), ...dados } : ag));
  }

  confirmarAgendamento(confirmarEncaixe = false): void {
    const ag = this.agendando();
    if (!ag) return;
    if (!ag.dia || !ag.horario || !ag.veterinarioId) {
      this.alert.warning('Informe o dia, o horário e o veterinário.');
      return;
    }
    const a = ag.alerta;
    this.salvando.set(true);
    this.service
      .agendarProximaDose({
        petId: a.petId,
        veterinarioId: ag.veterinarioId,
        dia: dataBR(ag.dia),
        horario: ag.horario,
        duracaoMinutos: ag.duracao,
        confirmarEncaixe,
        estoqueItemId: a.estoqueItemId,
        nome: a.vacina,
        dose: a.proxima,
        doseNumero: a.proximaDoseNumero,
      })
      .subscribe({
        next: () => {
          this.salvando.set(false);
          this.agendando.set(null);
          this.alert.success(`${a.vacina} de ${a.pet} agendada para ${dataBR(ag.dia)} às ${ag.horario}.`);
          this.carregar();
        },
        error: async (err) => {
          this.salvando.set(false);
          if (this.disponibilidade.horarioOcupado(err)) {
            this.escolhaHorario()?.recarregar();
            if (err.error.detalhes.permiteEncaixe) {
              if (await this.disponibilidade.confirmarEncaixe(err)) this.confirmarAgendamento(true);
              return;
            }
          }
          this.alert.error(err?.error?.message ?? 'Não foi possível agendar a vacina.');
        },
      });
  }

  async dispensar(a: AlertaVacina): Promise<void> {
    const ok = await this.alert.confirm(
      `Dispensar o alerta de ${a.vacina} de ${a.pet}? Ele não aparece mais (use quando o tutor não vai continuar o protocolo).`,
      'Dispensar alerta',
    );
    if (!ok) return;
    this.service.dispensar(a.vacinaId).subscribe({
      next: () => this.alertas.update((l) => l.filter((x) => x.vacinaId !== a.vacinaId)),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível dispensar o alerta.'),
    });
  }
}
