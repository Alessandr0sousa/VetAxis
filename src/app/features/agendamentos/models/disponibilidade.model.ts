import { TipoAgendamento } from '@core/models';

/** Horário da escala no dia, para a duração pedida. */
export interface HorarioAgenda {
  /** HH:mm */
  horario: string;
  fim: string;
  livre: boolean;
  passou: boolean;
}

export interface HorariosDoDia {
  veterinarioId: number;
  dia: string;
  duracaoMinutos: number;
  /** Turnos do veterinário no dia (vazio = sem escala). */
  escala: { inicio: string; fim: string }[];
  horarios: HorarioAgenda[];
}

export interface ConsultaHorarios {
  veterinarioId: number;
  /** dd/MM/yyyy ou yyyy-MM-dd */
  dia: string;
  tipo: `${TipoAgendamento}`;
  /** null = duração padrão do serviço ou da clínica. */
  duracaoMinutos?: number | null;
  servicoId?: number | null;
  /** Agendamento em edição (não ocupa o próprio horário). */
  ignorarId?: number | null;
}

/** Duração padrão por tipo de agendamento, em minutos. */
export type DuracoesAgendamento = Record<`${TipoAgendamento}`, number>;

const DURACOES = [5, 10, 15, 20, 30, 40, 45, 50, 60, 75, 90, 120, 150, 180, 240, 300, 360, 480, 600, 720];

/** Opções de duração, incluindo a atual quando ela não está na lista. */
export function opcoesDuracao(atual?: number | null): number[] {
  return atual && !DURACOES.includes(atual) ? [...DURACOES, atual].sort((a, b) => a - b) : DURACOES;
}

/** 45 → "45 min"; 60 → "1 h"; 90 → "1 h 30" */
export function rotuloDuracao(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (!horas) return `${resto} min`;
  return resto ? `${horas} h ${String(resto).padStart(2, '0')}` : `${horas} h`;
}
