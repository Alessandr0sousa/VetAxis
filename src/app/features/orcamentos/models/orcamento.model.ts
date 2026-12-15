/** Orçamentos (datas em yyyy-MM-dd). */

export type StatusOrcamento = 'ABERTO' | 'ENVIADO' | 'APROVADO' | 'RECUSADO' | 'EXPIRADO';
export type TipoItemOrcamento = 'SERVICO' | 'ESTOQUE';
export type TipoAgendamentoOrcamento = 'CONSULTA' | 'SERVICO' | 'CIRURGIA' | 'EXAME';

export const ROTULO_STATUS_ORCAMENTO: Record<StatusOrcamento, string> = {
  ABERTO: 'Aberto', ENVIADO: 'Enviado', APROVADO: 'Aprovado', RECUSADO: 'Recusado', EXPIRADO: 'Expirado',
};

export const TIPOS_AGENDAMENTO_ORCAMENTO: { valor: TipoAgendamentoOrcamento; rotulo: string }[] = [
  { valor: 'SERVICO', rotulo: 'Serviço' },
  { valor: 'CONSULTA', rotulo: 'Consulta' },
  { valor: 'CIRURGIA', rotulo: 'Cirurgia' },
  { valor: 'EXAME', rotulo: 'Exame' },
];

export interface ItemOrcamento {
  id?: number;
  tipo: TipoItemOrcamento;
  servicoId: number | null;
  estoqueItemId: number | null;
  descricao: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal?: number;
}

export interface OrcamentoResumo {
  id: number;
  numero: number;
  numeroFormatado: string;
  data: string;
  validade: string;
  status: StatusOrcamento;
  statusRotulo: string;
  clienteId: number | null;
  clienteNome: string | null;
  clienteTelefone: string | null;
  clienteEmail: string | null;
  petId: number | null;
  petNome: string | null;
  veterinarioId: number | null;
  veterinarioNome: string | null;
  total: number;
  agendamentoId: number | null;
  contaReceberId: number | null;
  enviadoEm: string | null;
}

export interface Orcamento extends OrcamentoResumo {
  clienteCadastrado: boolean;
  subtotal: number;
  desconto: number;
  acrescimo: number;
  observacoes: string | null;
  decididoEm: string | null;
  agendamento: { id: number; tipoAgendamento: string; dia: string; horario: string } | null;
  itens: ItemOrcamento[];
}

export interface OrcamentoPayload {
  clienteId: number | null;
  petId: number | null;
  clienteNome: string | null;
  clienteTelefone: string | null;
  clienteEmail: string | null;
  petNome: string | null;
  veterinarioId: number | null;
  data: string;
  validade: string;
  observacoes: string | null;
  desconto: number;
  acrescimo: number;
  itens: { tipo: TipoItemOrcamento; servicoId: number | null; estoqueItemId: number | null; descricao: string; quantidade: number; valorUnitario: number }[];
}

export interface AprovacaoPayload {
  tipoAgendamento: TipoAgendamentoOrcamento;
  servicoId: number | null;
  petId: number | null;
  veterinarioId: number | null;
  /** yyyy-MM-dd */
  dia: string;
  /** HH:mm */
  horario: string;
  duracaoMinutos: number | null;
  confirmarEncaixe: boolean;
  descricao: string | null;
  observacoes: string | null;
  gerarConta: boolean;
}

export interface MensagemWhatsapp {
  telefone: string | null;
  mensagem: string;
  link: string;
  url: string;
}
