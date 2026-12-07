/** Financeiro da clínica: tabela de preços, contas a receber, recebimentos, despesas e caixa. Datas em yyyy-MM-dd. */

export type TipoPreco = 'CONSULTA' | 'RETORNO' | 'EXAME' | 'VACINA' | 'CIRURGIA';
export type FormaPagamento = 'DINHEIRO' | 'PIX' | 'DEBITO' | 'CREDITO' | 'BOLETO' | 'OUTRO';
export type StatusConta = 'ABERTA' | 'PARCIAL' | 'PAGA' | 'CANCELADA';
export type SituacaoDespesa = 'ABERTA' | 'VENCIDA' | 'PAGA';

export const TIPOS_PRECO: { valor: TipoPreco; rotulo: string; dicaItem: string }[] = [
  { valor: 'CONSULTA', rotulo: 'Consulta', dicaItem: '' },
  { valor: 'RETORNO', rotulo: 'Retorno', dicaItem: '' },
  { valor: 'EXAME', rotulo: 'Exame', dicaItem: 'Tipo do exame (ex.: Hemograma)' },
  { valor: 'VACINA', rotulo: 'Vacina', dicaItem: 'Nome da vacina (ex.: V10)' },
  { valor: 'CIRURGIA', rotulo: 'Cirurgia', dicaItem: 'Tipo da cirurgia (ex.: Castração)' },
];

export const FORMAS_PAGAMENTO: { valor: FormaPagamento; rotulo: string }[] = [
  { valor: 'PIX', rotulo: 'PIX' },
  { valor: 'DINHEIRO', rotulo: 'Dinheiro' },
  { valor: 'DEBITO', rotulo: 'Cartão de débito' },
  { valor: 'CREDITO', rotulo: 'Cartão de crédito' },
  { valor: 'BOLETO', rotulo: 'Boleto' },
  { valor: 'OUTRO', rotulo: 'Outro' },
];

export const ROTULO_STATUS_CONTA: Record<StatusConta, string> = {
  ABERTA: 'Em aberto', PARCIAL: 'Parcial', PAGA: 'Paga', CANCELADA: 'Cancelada',
};

export const ROTULO_SITUACAO_DESPESA: Record<SituacaoDespesa, string> = {
  ABERTA: 'A pagar', VENCIDA: 'Vencida', PAGA: 'Paga',
};

/** Preço da tabela: nome vazio = padrão do tipo. */
export interface Preco {
  id?: number;
  tipo: TipoPreco;
  tipoRotulo?: string;
  nome: string | null;
  valor: number;
}

/** Atendimento ainda sem conta. */
export interface AtendimentoAFaturar {
  agendamentoId: number;
  dia: string;
  horario: string | null;
  tipo: string;
  nome: string | null;
  pet: string | null;
  cliente: string | null;
  veterinario: string | null;
  status: string | null;
  valorPrevisto: number;
  /** Algum item ficou sem preço na tabela (vale 0 até ajustar). */
  semPreco: boolean;
}

export interface ItemConta {
  id?: number;
  descricao: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal?: number;
}

export interface Recebimento {
  id: number;
  data: string;
  valor: number;
  forma: FormaPagamento;
  formaRotulo: string;
  parcelas: number;
  observacao: string | null;
  usuario: string | null;
}

export interface ContaResumo {
  id: number;
  agendamentoId: number | null;
  descricao: string;
  data: string;
  clienteId: number | null;
  cliente: string | null;
  petId: number | null;
  pet: string | null;
  subtotal: number;
  desconto: number;
  acrescimo: number;
  total: number;
  recebido: number;
  restante: number;
  status: StatusConta;
}

export interface Conta extends ContaResumo {
  observacoes: string | null;
  itens: ItemConta[];
  recebimentos: Recebimento[];
}

/** Prévia da conta de um atendimento (GET /financeiro/a-faturar/{id}). */
export interface PreviaConta {
  agendamentoId: number;
  clienteId: number | null;
  petId: number | null;
  descricao: string;
  data: string;
  itens: ItemConta[];
  semPreco: boolean;
}

export interface ContaPayload {
  agendamentoId?: number | null;
  clienteId?: number | null;
  petId?: number | null;
  descricao: string;
  data: string;
  observacoes?: string | null;
  desconto: number;
  acrescimo: number;
  itens: ItemConta[];
}

export interface RecebimentoPayload {
  valor: number;
  forma: FormaPagamento;
  data: string;
  parcelas?: number;
  observacao?: string | null;
}

export interface Despesa {
  id?: number;
  descricao: string;
  categoria: string;
  fornecedor: string | null;
  valor: number;
  vencimento: string;
  dataPagamento: string | null;
  forma: FormaPagamento | null;
  formaRotulo?: string | null;
  observacoes: string | null;
  situacao?: SituacaoDespesa;
}

export interface RelatorioCaixa {
  de: string;
  ate: string;
  entradas: number;
  saidas: number;
  saldo: number;
  faturado: number;
  descontos: number;
  contasFaturadas: number;
  entradasPorForma: { forma: FormaPagamento; rotulo: string; valor: number }[];
  saidasPorCategoria: { categoria: string; valor: number }[];
  porDia: { dia: string; entradas: number; saidas: number }[];
  aReceber: number;
  contasEmAberto: number;
  aPagar: number;
  aPagarVencido: number;
}

export interface Pagina<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

/** R$ 1.234,56 */
export function reais(valor: number | null | undefined): string {
  return (valor ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** yyyy-MM-dd → dd/MM/yyyy */
export function dataBR(iso: string | null | undefined): string {
  if (!iso) return '';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

/** Hoje em yyyy-MM-dd (horário local). */
export function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Desloca uma data yyyy-MM-dd em dias. */
export function somarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const data = new Date(a, m - 1, d + dias);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
}
