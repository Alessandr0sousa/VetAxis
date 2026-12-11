/** Situação de pagamento de um item do histórico do cliente. */
export type SituacaoPagamento = 'PAGO' | 'PARCIAL' | 'PENDENTE' | 'NAO_FATURADO';

/** Conta a receber vinculada ao item (resumo). */
export interface ContaDoHistorico {
  id: number;
  status: string;
  total: number;
  recebido: number;
  restante: number;
}

/** Atendimento, internação ou conta avulsa de um pet do cliente. */
export interface EventoClienteHistorico {
  chave: string;
  /** CONSULTA, EXAME, CIRURGIA, VACINA, SERVICO, INTERNACAO ou AVULSA. */
  tipo: string;
  agendamentoId: number | null;
  internacaoId: number | null;
  /** yyyy-MM-dd */
  data: string;
  horario: string | null;
  titulo: string;
  petId: number | null;
  pet: string | null;
  veterinario: string | null;
  status: string | null;
  retorno: boolean;
  /** Só vem para quem vê o financeiro. */
  conta?: ContaDoHistorico | null;
  /** null: ainda não aconteceu ou foi cancelado. */
  pagamento?: SituacaoPagamento | null;
}

export interface TotaisFinanceirosCliente {
  faturado: number;
  recebido: number;
  pendente: number;
  contasPendentes: number;
  naoFaturados: number;
}

/** GET /clientes/{id}/historico */
export interface ClienteHistorico {
  cliente: { id: number; nome: string; cpf?: string | null; telefone?: string | null; email?: string | null };
  pets: { id: number; nome: string; especie?: string | null; raca?: string | null }[];
  resumo: Record<string, number>;
  /** null quando o perfil ou o plano não inclui o financeiro. */
  financeiro: TotaisFinanceirosCliente | null;
  eventos: EventoClienteHistorico[];
}
