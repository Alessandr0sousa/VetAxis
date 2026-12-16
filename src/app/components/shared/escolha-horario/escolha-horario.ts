import { ChangeDetectionStrategy, Component, computed, inject, input, model, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import {
  ConsultaHorarios,
  DisponibilidadeService,
  HorarioAgenda,
  HorariosDoDia,
  opcoesDuracao,
  rotuloDuracao,
} from '@features/agendamentos';

const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));

let proximoId = 0;

/**
 * Duração e horário do agendamento, a partir da escala e da agenda do veterinário.
 * Horário ocupado pode ser escolhido: ao salvar, a API pede a confirmação do encaixe.
 * "Outro horário" aceita qualquer hora, com aviso quando fica fora da escala.
 */
@Component({
  selector: 'app-escolha-horario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './escolha-horario.html',
  styleUrl: './escolha-horario.scss',
})
export class EscolhaHorario {
  private readonly service = inject(DisponibilidadeService);

  readonly tipo = input.required<ConsultaHorarios['tipo']>();
  readonly veterinarioId = input<number | null | undefined>(null);
  /** dd/MM/yyyy ou yyyy-MM-dd */
  readonly dia = input<string | null | undefined>('');
  readonly servicoId = input<number | null | undefined>(null);
  readonly ignorarId = input<number | null | undefined>(null);
  /** Horário já salvo do agendamento em edição, no dia dele (continua na lista depois de passar). */
  readonly horarioOriginal = input<string | null>(null);
  readonly horario = model('');
  /** null = duração padrão do serviço ou da clínica. */
  readonly duracao = model<number | null>(null);

  readonly rotuloDuracao = rotuloDuracao;
  readonly id = `horario-${proximoId++}`;
  readonly manual = signal(false);
  readonly carregando = signal(false);
  readonly erro = signal(false);
  readonly dados = signal<HorariosDoDia | null>(null);
  private readonly versao = signal(0);

  private readonly consulta = computed(() => {
    this.versao();
    const veterinarioId = this.veterinarioId();
    const dia = this.dia();
    if (!veterinarioId || !dia) return null;
    return {
      veterinarioId,
      dia,
      tipo: this.tipo(),
      duracaoMinutos: this.duracao(),
      servicoId: this.servicoId(),
      ignorarId: this.ignorarId(),
    } satisfies ConsultaHorarios;
  });

  readonly duracaoAtual = computed(() => this.duracao() ?? this.dados()?.duracaoMinutos ?? null);
  readonly opcoes = computed(() => opcoesDuracao(this.duracaoAtual()));

  readonly horarios = computed(() =>
    (this.dados()?.horarios ?? []).filter((h) => !h.passou || h.horario === this.horarioOriginal()),
  );

  readonly periodos = computed(() => {
    const entre = (de: number, ate: number) => this.horarios().filter((h) => minutos(h.horario) >= de && minutos(h.horario) < ate);
    return [
      { nome: 'Manhã', horarios: entre(0, 720) },
      { nome: 'Tarde', horarios: entre(720, 1080) },
      { nome: 'Noite', horarios: entre(1080, 1440) },
    ].filter((p) => p.horarios.length > 0);
  });

  readonly temOcupado = computed(() => this.horarios().some((h) => !h.livre));
  /** Todos os horários da escala do dia já passaram. */
  readonly semHorarios = computed(() => (this.dados()?.horarios.length ?? 0) > 0 && this.horarios().length === 0);
  private readonly escolhido = computed<HorarioAgenda | null>(
    () => this.horarios().find((h) => h.horario === this.horario()) ?? null,
  );
  readonly mostrarManual = computed(
    () => !!this.dados() && (this.manual() || this.horarios().length === 0 || (!!this.horario() && !this.escolhido())),
  );
  readonly ocupado = computed(() => this.escolhido()?.livre === false);
  readonly foraDaEscala = computed(() => {
    const dados = this.dados();
    const horario = this.horario();
    if (!dados || !horario) return false;
    const inicio = minutos(horario);
    const fim = inicio + dados.duracaoMinutos;
    return !dados.escala.some((t) => inicio >= minutos(t.inicio) && fim <= minutos(t.fim));
  });

  constructor() {
    toObservable(this.consulta)
      .pipe(
        switchMap((consulta) => {
          if (!consulta) return of({ dados: null, carregando: false, erro: false });
          return this.service.horarios(consulta).pipe(
            map((dados) => ({ dados, carregando: false, erro: false })),
            catchError(() => of({ dados: null, carregando: false, erro: true })),
            startWith({ dados: undefined, carregando: true, erro: false }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ dados, carregando, erro }) => {
        this.carregando.set(carregando);
        this.erro.set(erro);
        // undefined = carregando: mantém a lista anterior na tela
        if (dados !== undefined) this.dados.set(dados);
      });
  }

  /** Busca de novo (ex.: alguém ocupou o horário antes de salvar). */
  recarregar(): void {
    this.versao.update((v) => v + 1);
  }

  escolher(horario: string): void {
    this.manual.set(false);
    this.horario.set(horario);
  }

  alternarManual(): void {
    this.manual.set(!this.mostrarManual());
    if (!this.manual() && !this.escolhido()) this.horario.set('');
  }

  mudarDuracao(valor: string): void {
    this.duracao.set(Number(valor) || null);
  }
}
