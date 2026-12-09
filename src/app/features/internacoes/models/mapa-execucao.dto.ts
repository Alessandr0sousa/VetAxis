import { StatusInternacao } from './internacao.dto';

/** Prescrição com horários e mapa de execução da internação (API /internacoes/mapa etc.). */
export type TipoPrescricao = 'MEDICACAO' | 'FLUIDOTERAPIA' | 'PARAMETROS' | 'ALIMENTACAO' | 'CUIDADO';
export type FrequenciaPrescricao = 'INTERVALO' | 'CONTINUA' | 'DOSE_UNICA';
export type TurnoInternacao = 'MADRUGADA' | 'MANHA' | 'TARDE' | 'NOITE' | 'DIA';
/** Registro feito num horário. */
export type SituacaoExecucao = 'REALIZADA' | 'ADIADA' | 'NAO_REALIZADA';
/** Situação mostrada no mapa (sem registro: pendente ou atrasada). */
export type SituacaoDose = SituacaoExecucao | 'PENDENTE' | 'ATRASADA';

export interface PrescricaoRequestDTO {
  tipo: TipoPrescricao;
  estoqueItemId?: number | null;
  descricao?: string | null;
  dose?: string | null;
  via?: string | null;
  frequencia: FrequenciaPrescricao;
  intervaloHoras?: number | null;
  inicio: string;
  fim?: string | null;
  duracaoDias?: number | null;
  observacoes?: string | null;
  veterinarioId?: number | null;
}

export interface PrescricaoResponseDTO {
  id: number;
  internacaoId: number;
  tipo: TipoPrescricao;
  estoqueItemId: number | null;
  estoqueItemNome: string | null;
  descricao: string;
  dose: string | null;
  via: string | null;
  frequencia: FrequenciaPrescricao;
  intervaloHoras: number | null;
  inicio: string;
  fim: string | null;
  observacoes: string | null;
  status: 'ATIVA' | 'SUSPENSA';
  suspensaEm: string | null;
  motivoSuspensao: string | null;
  veterinarioId: number | null;
  veterinarioNome: string | null;
  proximoHorario: string | null;
  createdAt: string | null;
}

export interface DoseMapa {
  horarioPrevisto: string;
  /** Novo horário quando adiada; senão o previsto. */
  horario: string;
  situacao: SituacaoDose;
  /** Adiada e ainda não aplicada depois do novo horário (ou sem registro e atrasada). */
  atrasada: boolean;
  execucaoId: number | null;
  realizadaEm: string | null;
  adiadaPara: string | null;
  motivo: string | null;
  observacao: string | null;
  registradoPor: string | null;
  registradoEm: string | null;
}

export interface PrescricaoMapa {
  id: number;
  tipo: TipoPrescricao;
  descricao: string;
  dose: string | null;
  via: string | null;
  frequencia: FrequenciaPrescricao;
  intervaloHoras: number | null;
  inicio: string;
  fim: string | null;
  status: 'ATIVA' | 'SUSPENSA';
  suspensaEm: string | null;
  observacoes: string | null;
  doses: DoseMapa[];
}

export interface PacienteMapa {
  internacaoId: number;
  petId: number;
  petNome: string | null;
  especie: string | null;
  raca: string | null;
  peso: number | null;
  statusInternacao: StatusInternacao;
  veterinarioResponsavelNome: string | null;
  prescricoes: PrescricaoMapa[];
}

export interface ResumoMapa {
  previstas: number;
  realizadas: number;
  pendentes: number;
  atrasadas: number;
  adiadas: number;
  naoRealizadas: number;
}

export interface MapaExecucaoDTO {
  data: string;
  turno: TurnoInternacao;
  inicio: string;
  fim: string;
  agora: string;
  toleranciaMinutos: number;
  resumo: ResumoMapa;
  pacientes: PacienteMapa[];
}

export interface ExecucaoRequestDTO {
  prescricaoId: number;
  horarioPrevisto: string;
  situacao: SituacaoExecucao;
  realizadaEm?: string | null;
  adiadaPara?: string | null;
  motivo?: string | null;
  observacao?: string | null;
}

export type ExecucaoResponseDTO = DoseMapa & { prescricaoId: number; internacaoId: number };

/** Item das pendências do plantão. */
export type PendenciaPlantao = DoseMapa & {
  internacaoId: number;
  petNome: string | null;
  prescricaoId: number;
  descricao: string;
  dose: string | null;
  via: string | null;
};

export interface PassagemPlantaoDTO {
  id: number;
  dataHora: string;
  passadoPor: string | null;
  recebidoPor: string;
  observacoes: string | null;
  pendencias?: PendenciasPlantao | null;
}

export interface PendenciasPlantao {
  agora: string;
  inicio: string;
  fim: string;
  atrasadas: PendenciaPlantao[];
  adiadas: PendenciaPlantao[];
  naoRealizadas: PendenciaPlantao[];
  proximas: PendenciaPlantao[];
}

export type PlantaoDTO = PendenciasPlantao & { ultimaPassagem: PassagemPlantaoDTO | null };

export const TIPOS_PRESCRICAO: { valor: TipoPrescricao; rotulo: string; icone: string }[] = [
  { valor: 'MEDICACAO', rotulo: 'Medicação', icone: 'fa-solid fa-syringe' },
  { valor: 'FLUIDOTERAPIA', rotulo: 'Fluido', icone: 'fa-solid fa-droplet' },
  { valor: 'PARAMETROS', rotulo: 'Parâmetros', icone: 'fa-solid fa-temperature-half' },
  { valor: 'ALIMENTACAO', rotulo: 'Alimentação', icone: 'fa-solid fa-bowl-food' },
  { valor: 'CUIDADO', rotulo: 'Cuidado', icone: 'fa-regular fa-heart' },
];

export const TURNOS: { valor: TurnoInternacao; rotulo: string; horas: [number, number] }[] = [
  { valor: 'MADRUGADA', rotulo: 'Madrugada 00–06', horas: [0, 6] },
  { valor: 'MANHA', rotulo: 'Manhã 06–12', horas: [6, 12] },
  { valor: 'TARDE', rotulo: 'Tarde 12–18', horas: [12, 18] },
  { valor: 'NOITE', rotulo: 'Noite 18–24', horas: [18, 24] },
  { valor: 'DIA', rotulo: '24 horas', horas: [0, 24] },
];

/** Turno que contém a hora informada. */
export function turnoDaHora(hora: number): TurnoInternacao {
  return TURNOS.find((t) => t.valor !== 'DIA' && hora >= t.horas[0] && hora < t.horas[1])?.valor ?? 'DIA';
}

/** Texto da frequência: "a cada 8 h", "contínua", "dose única". */
export function textoFrequencia(p: { frequencia: FrequenciaPrescricao; intervaloHoras: number | null }): string {
  if (p.frequencia === 'CONTINUA') return 'contínua';
  if (p.frequencia === 'DOSE_UNICA') return 'dose única';
  const h = p.intervaloHoras ?? 0;
  return h < 1 ? `a cada ${Math.round(h * 60)} min` : `a cada ${String(h).replace('.', ',')} h`;
}

/**
 * Horários de uma prescrição (mesma regra da API: início + n × intervalo, fim exclusivo).
 * Usado na prévia da nova prescrição.
 */
export function horariosDaPrescricao(
  inicio: Date,
  frequencia: FrequenciaPrescricao,
  intervaloHoras: number | null,
  fim: Date | null,
  limite = 500,
): Date[] {
  if (Number.isNaN(inicio.getTime())) return [];
  if (frequencia === 'CONTINUA') return [];
  if (frequencia === 'DOSE_UNICA' || !intervaloHoras || intervaloHoras <= 0) {
    return fim && inicio >= fim ? [] : [inicio];
  }
  const passo = Math.round(intervaloHoras * 60) * 60_000;
  const horarios: Date[] = [];
  for (let t = inicio.getTime(); (!fim || t < fim.getTime()) && horarios.length < limite; t += passo) {
    horarios.push(new Date(t));
  }
  return horarios;
}
