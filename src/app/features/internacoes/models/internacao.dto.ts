import { Page } from '../../../components/models/page';

export type OrigemTipo = 'CONSULTA' | 'CIRURGIA' | 'OUTRO';

export type StatusInternacao =
  | 'PRE_INTERNACAO'
  | 'ADMITIDO'
  | 'EM_OBSERVACAO'
  | 'EM_TRATAMENTO'
  | 'POS_CIRURGICO'
  | 'AGUARDANDO_ALTA'
  | 'ALTA_CONCLUIDA'
  | 'OBITO';

export interface InternacaoRequestDTO {
  nome?: string;
  petId: number;
  veterinarioId: number;
  origemTipo: OrigemTipo;
  origemId?: number | null;
  dataHoraAdmissao: string;
  motivoInternacao: string;
  internamento: true;
  pesoEntrada?: number | null;
  pesoAtual?: number | null;
  /** Plano de internação da tabela de preços (null = diária padrão). */
  planoInternacao?: string | null;
}

/** Diária padrão (nome null) ou plano de internação, com o valor por dia. */
export interface PlanoInternacao {
  nome: string | null;
  valor: number;
}

export interface InternacaoResponseDTO {
  id: number;
  nome: string;
  clinicaId: number;
  petId: number;
  petNome: string;
  veterinarioId: number;
  veterinarioNome: string;
  origemTipo: OrigemTipo;
  origemId?: number | null;
  dataHoraAdmissao: string;
  motivoInternacao: string;
  statusInternacao: StatusInternacao;
  internamento: boolean;
  pesoEntrada?: number | null;
  pesoAtual?: number | null;
  dataHoraAlta?: string | null;
  resumoAlta?: string | null;
  orientacoesAlta?: string | null;
  planoInternacao?: string | null;
}

export interface InternacaoStatusRequestDTO {
  novoStatus: StatusInternacao;
  justificativa?: string;
}

export interface InternacaoAltaRequestDTO {
  dataHoraAlta: string;
  condicaoAlta: string;
  resumoAlta: string;
  orientacoesTutor: string;
  retornoRecomendado: boolean;
  dataRetorno?: string | null;
}

/** Campos do relatório de internamento (códigos em FICHA, ficha-internacao.ts). */
export interface FichaInternacaoCampos {
  nomePaciente: string;
  especie: string;
  suspeitaClinica: string;
  tipoAlimentacao: string[];
  quantidadeGramas: number | null;
  forma: string;
  estadoGeral: string;
  solicitacaoExames: string;
  exames: string[];
  testesRapidos: string[];
  pcr: string | null;
  qualPcrRealizado: string | null;
  trCelsius: number | null;
  fcBpm: number | null;
  frMpm: number | null;
  paMmHg: string | null;
  mucosa: string;
  urina: string;
  aspectoUrina: string | null;
  fezes: string;
  aspectoFezes: string[];
  pesoAtual?: number | null;
  alimento?: string | null;
  urinaVezes?: number | null;
  fezesVezes?: number | null;
  vomito?: string | null;
  vomitoConteudo?: string | null;
  vomitoVezes?: number | null;
  vomitoAspecto?: string | null;
  houveVisita: boolean | null;
  conversaResponsavel: string | null;
  prognostico: string;
  indicacaoAlta: string;
}

export interface InternacaoEvolucaoRequestDTO extends FichaInternacaoCampos {
  veterinarioId: number;
  dataHora: string;
  conduta?: string;
  proximaReavaliacao?: string;
}

/**
 * Evolução gravada. Nos registros novos os campos da ficha vêm no nível raiz (listas de
 * múltipla escolha como texto "SECA, UMIDA"); nos antigos, tudo está no JSON de "descricao".
 */
export interface InternacaoEvolucaoResponseDTO {
  id: number;
  internacaoId: number;
  veterinarioId: number;
  veterinarioNome: string;
  dataHora: string;
  descricao: string | null;
  conduta?: string | null;
  proximaReavaliacao?: string | null;
  createdAt: string;
  [campo: string]: unknown;
}

export type InternacaoPageResponse = Page<InternacaoResponseDTO> & {
  pageable?: {
    pageNumber: number;
    pageSize: number;
  };
};

export type InternacaoEvolucaoPageResponse = Page<InternacaoEvolucaoResponseDTO> & {
  pageable?: {
    pageNumber: number;
    pageSize: number;
  };
};
