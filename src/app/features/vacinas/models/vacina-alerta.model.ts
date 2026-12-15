/** Protocolo das vacinas e alertas de próxima dose. */

export type SituacaoAlertaVacina = 'ATRASADA' | 'HOJE' | 'PROXIMA';

/** Vacina aplicada com a próxima dose (da série ou reforço) vencendo ou atrasada. */
export interface AlertaVacina {
  vacinaId: number;
  agendamentoId: number;
  petId: number;
  pet: string | null;
  clienteId: number | null;
  cliente: string | null;
  telefone: string | null;
  veterinarioId: number | null;
  veterinario: string | null;
  vacina: string;
  estoqueItemId: number | null;
  /** yyyy-MM-dd */
  aplicadaEm: string;
  /** Ex.: "1ª dose de 3", "Reforço", "Dose única". */
  doseAplicada: string;
  /** Número da próxima dose da série (null = reforço). */
  proximaDoseNumero: number | null;
  proxima: string;
  /** yyyy-MM-dd */
  proximaDose: string;
  /** Dias até a próxima dose (negativo = atrasada). */
  dias: number;
  situacao: SituacaoAlertaVacina;
}

export interface AlertasVacina {
  /** Antecedência da clínica, em dias. */
  dias: number;
  alertas: AlertaVacina[];
}

/** Prévia do protocolo ao aplicar a vacina de um agendamento. */
export interface PrevisaoVacina {
  doseNumero: number | null;
  dosesTotal: number | null;
  intervaloDias: number | null;
  reforcoDias: number | null;
  /** Ex.: "2ª dose de 3". */
  dose: string;
  /** dd/MM/yyyy */
  proximaDose: string | null;
}

/** Agendamento da próxima dose a partir de um alerta. */
export interface AgendarProximaDose {
  petId: number;
  veterinarioId: number;
  /** dd/MM/yyyy */
  dia: string;
  horario: string;
  duracaoMinutos: number | null;
  confirmarEncaixe: boolean;
  estoqueItemId: number | null;
  nome: string;
  dose: string;
  doseNumero: number | null;
}
