import type { AgendamentoCompleto, Pet } from '@core/models';

/** Evolução de uma internação (campos clínicos ficam na raiz). */
export interface EvolucaoHistorico {
  id: number;
  veterinarioNome?: string | null;
  dataHora?: string | null;
  descricao?: string | null;
  [campo: string]: unknown;
}

/** Internação no histórico do pet. */
export interface InternacaoHistorico {
  id: number;
  nome: string;
  veterinarioNome?: string | null;
  origemTipo: string;
  dataHoraAdmissao?: string | null;
  motivoInternacao: string;
  statusInternacao: string;
  pesoEntrada?: number | null;
  pesoAtual?: number | null;
  dataHoraAlta?: string | null;
  resumoAlta?: string | null;
  orientacoesAlta?: string | null;
  evolucoes: EvolucaoHistorico[];
}

/** GET /pets/{id}/historico: tudo o que foi registrado para o pet na clínica. */
export interface PetHistorico {
  pet: Pet;
  /** Totais por tipo: CONSULTA, EXAME, CIRURGIA, VACINA, SERVICO, INTERNACAO, ANEXOS. */
  resumo: Record<string, number>;
  agendamentos: AgendamentoCompleto[];
  internacoes: InternacaoHistorico[];
}
