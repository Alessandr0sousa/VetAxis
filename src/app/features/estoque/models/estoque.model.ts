/** Segmento da rota: /estoque/medicamentos ou /estoque/produtos. */
export type TipoEstoque = 'medicamentos' | 'produtos';

export type TipoMovimentacao = 'ENTRADA' | 'SAIDA' | 'AJUSTE';

export type MotivoTipo =
  | 'COMPRA'
  | 'DOACAO'
  | 'DEVOLUCAO'
  | 'USO'
  | 'VENDA'
  | 'DESCARTE'
  | 'PERDA'
  | 'VENCIMENTO'
  | 'INVENTARIO'
  | 'ESTOQUE_INICIAL'
  | 'OUTRO';

export const MOTIVO_LABELS: Record<MotivoTipo, string> = {
  COMPRA: 'Compra',
  DOACAO: 'Doação',
  DEVOLUCAO: 'Devolução',
  USO: 'Uso em paciente',
  VENDA: 'Venda',
  DESCARTE: 'Descarte',
  PERDA: 'Perda/quebra',
  VENCIMENTO: 'Vencimento',
  INVENTARIO: 'Inventário',
  ESTOQUE_INICIAL: 'Estoque inicial',
  OUTRO: 'Outro',
};

/** Motivos aceitos por tipo de movimentação (o primeiro é o padrão). */
export const MOTIVOS_POR_TIPO: Record<TipoMovimentacao, MotivoTipo[]> = {
  ENTRADA: ['COMPRA', 'DOACAO', 'DEVOLUCAO', 'OUTRO'],
  SAIDA: ['USO', 'VENDA', 'DESCARTE', 'PERDA', 'VENCIMENTO', 'OUTRO'],
  AJUSTE: ['INVENTARIO', 'OUTRO'],
};

/** Motivos de saída que representam perda de estoque (destacados no relatório). */
export const MOTIVOS_PERDA: MotivoTipo[] = ['DESCARTE', 'PERDA', 'VENCIMENTO'];

/** Sugestões para o campo unidade (texto livre, até 20 caracteres). */
export const UNIDADES_ESTOQUE = ['UN', 'CP', 'CX', 'FR', 'AMP', 'ML', 'L', 'MG', 'G', 'KG', 'PCT', 'DOSE', 'TUBO'];

export interface ItemEstoque {
  id: number;
  tipo: 'MEDICAMENTO' | 'PRODUTO';
  clinicaId: number | null;
  nome: string;
  codigo?: string | null;
  categoria?: string | null;
  fabricante?: string | null;
  descricao?: string | null;
  /** Unidade de uso: o saldo é contado nela (ML, CP, UN...). */
  unidade: string;
  /** Embalagem opcional (ex.: FR com 10 ML). Os dois campos andam juntos. */
  unidadeEmbalagem?: string | null;
  conteudoEmbalagem?: number | null;
  /** Saldo na unidade de uso. */
  quantidade: number;
  quantidadeMinima?: number | null;
  precoCusto?: number | null;
  precoVenda?: number | null;
  lote?: string | null;
  /** dd/MM/yyyy */
  validade?: string | null;
  ativo: boolean;
  atualizadoEm?: string | null;
  // Só medicamentos
  principioAtivo?: string | null;
  concentracao?: string | null;
  formaFarmaceutica?: string | null;
  viaAdministracao?: string | null;
  registroMapa?: string | null;
  controlado?: boolean | null;
  /** Protocolo da vacina (categoria Vacina): doses da série, dias entre elas e dias até o reforço. */
  vacinaDoses?: number | null;
  vacinaIntervaloDias?: number | null;
  vacinaReforcoDias?: number | null;
  // Flags calculadas
  estoqueBaixo?: boolean;
  vencido?: boolean;
  vencendo?: boolean;
  // Saldo decomposto (só com embalagem)
  embalagensCompletas?: number | null;
  restoUnidades?: number | null;
  /** Ex.: "4 FR + 7,5 ML (47,5 ML)" ou "30 UN". */
  saldoDescricao?: string | null;
}

/**
 * Corpo de POST/PUT. Só no POST: `quantidade` (na unidade de uso) OU `quantidadeEmbalagens`
 * (convertida pelo backend), nunca os dois.
 */
export type ItemEstoquePayload = Omit<
  ItemEstoque,
  | 'id'
  | 'tipo'
  | 'clinicaId'
  | 'atualizadoEm'
  | 'estoqueBaixo'
  | 'vencido'
  | 'vencendo'
  | 'quantidade'
  | 'embalagensCompletas'
  | 'restoUnidades'
  | 'saldoDescricao'
> & { quantidade?: number; quantidadeEmbalagens?: number };

export interface FiltroEstoque {
  q?: string;
  categoria?: string;
  ativo?: boolean | null;
  controlado?: boolean | null;
  estoqueBaixo?: boolean;
  vencidos?: boolean;
  vencendoEmDias?: number | null;
}

export interface Movimentacao {
  id: number;
  itemId: number;
  tipo: TipoMovimentacao;
  /** Sempre na unidade de uso. */
  quantidade: number;
  quantidadeAnterior: number;
  quantidadePosterior: number;
  motivo?: string | null;
  motivoTipo?: MotivoTipo | null;
  /** Texto pronto (ex.: "Uso em paciente"). */
  motivoDescricao?: string | null;
  /** Quando lançada em embalagens: ex. 2 e "FR". */
  quantidadeInformada?: number | null;
  unidadeInformada?: string | null;
  usuarioId?: number | null;
  usuarioNome?: string | null;
  /** ISO local: 2026-12-05T14:30:00 */
  dataHora: string;
}

export interface MovimentacaoPayload {
  tipo: TipoMovimentacao;
  /** ENTRADA/SAIDA: > 0. AJUSTE: novo saldo contado (>= 0). */
  quantidade: number;
  /** A quantidade está em embalagens (só para itens com embalagem). */
  emEmbalagens?: boolean;
  motivoTipo?: MotivoTipo;
  /** Observação livre. */
  motivo?: string;
}

export interface FiltroMovimentacoes {
  tipo?: TipoMovimentacao | '';
  motivoTipo?: MotivoTipo | '';
}

/** GET /estoque/saidas */
export interface RelatorioSaidas {
  de: string;
  ate: string;
  itens: {
    itemId: number;
    nome: string;
    tipoItem: 'MEDICAMENTO' | 'PRODUTO';
    unidade: string;
    motivoTipo: MotivoTipo;
    motivoDescricao: string;
    quantidade: number;
    movimentacoes: number;
  }[];
  totaisPorMotivo: { motivoTipo: MotivoTipo; motivoDescricao: string; itens: number; movimentacoes: number }[];
}

export interface MovimentacaoResposta {
  movimentacao: Movimentacao;
  item: ItemEstoque;
}

export interface ResumoTipo {
  total: number;
  estoqueBaixo: number;
  vencidos: number;
  vencendo: number;
}

export interface ResumoEstoque {
  medicamentos: ResumoTipo;
  produtos: ResumoTipo;
}
