/** Receituário ou solicitação (exames ou outros procedimentos) da ficha do paciente. */
export type TipoDocumentoPet = 'RECEITUARIO' | 'SOLICITACAO';
/** Receituário comum ou de controle especial (sai em duas vias). */
export type ModeloReceita = 'COMUM' | 'CONTROLADA';

export interface DocumentoPet {
  id: number;
  petId: number;
  tipo: TipoDocumentoPet;
  tipoRotulo: string;
  modelo: ModeloReceita | null;
  /** Receita controlada: numeração do ano e registro no MAPA. */
  sequencia: number | null;
  ano: number | null;
  mapa: string | null;
  agendamentoId: number | null;
  titulo: string | null;
  conteudo: string;
  /** dd/mm/aaaa */
  data: string;
  veterinarioId: number | null;
  veterinarioNome: string | null;
}

export interface DocumentoPetPayload {
  tipo: TipoDocumentoPet;
  modelo?: ModeloReceita | null;
  mapa?: string | null;
  /** Atendimento de origem (consulta), quando feito nela. */
  agendamentoId?: number | null;
  titulo?: string | null;
  conteudo: string;
  /** dd/mm/aaaa ou aaaa-mm-dd */
  data?: string | null;
  veterinarioId?: number | null;
}

/** Próxima receita controlada da clínica. */
export interface ProximaControlada {
  sequencia: number;
  ano: number;
  mapa: string | null;
}
