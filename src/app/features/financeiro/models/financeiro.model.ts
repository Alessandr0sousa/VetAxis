/** Financeiro da clínica: tabela de preços, contas a receber, recebimentos, despesas e caixa. Datas em yyyy-MM-dd. */

export type TipoPreco = 'CONSULTA' | 'RETORNO' | 'EXAME' | 'VACINA' | 'CIRURGIA' | 'INTERNACAO';
export type FormaPagamento = 'DINHEIRO' | 'PIX' | 'DEBITO' | 'CREDITO' | 'BOLETO' | 'OUTRO';
export type StatusConta = 'ABERTA' | 'PARCIAL' | 'PAGA' | 'CANCELADA';
export type SituacaoDespesa = 'ABERTA' | 'VENCIDA' | 'PAGA';

/**
 * Tipos da tabela de preços. `rotuloPadrao`/`rotuloItem` trocam os textos "Preço padrão" e
 * "Preço por item" (na internação: diária padrão e planos de internação, valores por dia).
 */
export const TIPOS_PRECO: { valor: TipoPreco; rotulo: string; dicaItem: string; rotuloPadrao?: string; rotuloItem?: string; sufixo?: string }[] = [
  {
    valor: 'CONSULTA',
    rotulo: 'Consulta',
    dicaItem: 'Tipo de consulta (ex.: Domiciliar, Emergência)',
    rotuloItem: 'Tipo de consulta',
  },
  { valor: 'RETORNO', rotulo: 'Retorno', dicaItem: '' },
  { valor: 'EXAME', rotulo: 'Exame', dicaItem: 'Tipo do exame (ex.: Hemograma)' },
  { valor: 'VACINA', rotulo: 'Vacina', dicaItem: 'Nome da vacina (ex.: V10)' },
  { valor: 'CIRURGIA', rotulo: 'Cirurgia', dicaItem: 'Tipo da cirurgia (ex.: Castração)' },
  {
    valor: 'INTERNACAO',
    rotulo: 'Internação (diária)',
    dicaItem: 'Plano (ex.: Semi-intensiva, UTI)',
    rotuloPadrao: 'Diária padrão',
    rotuloItem: 'Plano de internação',
    sufixo: '/dia',
  },
];

export const FORMAS_PAGAMENTO: { valor: FormaPagamento; rotulo: string }[] = [
  { valor: 'PIX', rotulo: 'PIX' },
  { valor: 'DINHEIRO', rotulo: 'Dinheiro' },
  { valor: 'DEBITO', rotulo: 'Cartão de débito' },
  { valor: 'CREDITO', rotulo: 'Cartão de crédito' },
  { valor: 'BOLETO', rotulo: 'Boleto' },
  { valor: 'OUTRO', rotulo: 'Outro' },
];

/** Formas aceitas ao receber de um cliente (sem boleto; a despesa continua aceitando). */
export const FORMAS_RECEBIMENTO = FORMAS_PAGAMENTO.filter((f) => f.valor !== 'BOLETO');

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

/** Serviço do catálogo com o preço de venda, na tabela de preços. */
export interface PrecoServico {
  id: number;
  nome: string;
  categoria: string;
  preco: number;
  ativo: boolean;
}

/** Atendimento (ou internação com alta) ainda sem conta. */
export interface AtendimentoAFaturar {
  agendamentoId: number | null;
  /** Internação faturada por diárias (tipo INTERNACAO). */
  internacaoId?: number | null;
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
  /** Entra na base da comissão do veterinário (falso para medicamentos e produtos). */
  comissionavel?: boolean;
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
  internacaoId?: number | null;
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
  /** Entrou numa comissão fechada: não pode ser alterada nem cancelada. */
  comissaoFechada?: boolean;
  /** Última NFS-e emitida para a conta. */
  notaFiscal?: NotaFiscalResumo | null;
}

export interface Conta extends ContaResumo {
  observacoes: string | null;
  itens: ItemConta[];
  recebimentos: Recebimento[];
}

/** Prévia da conta de um atendimento (GET /financeiro/a-faturar/{id}). */
export interface PreviaConta {
  agendamentoId: number | null;
  internacaoId?: number | null;
  clienteId: number | null;
  petId: number | null;
  descricao: string;
  data: string;
  itens: ItemConta[];
  semPreco: boolean;
}

export interface ContaPayload {
  agendamentoId?: number | null;
  internacaoId?: number | null;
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

// ---- Comissões

export type TipoAtendimento = 'CONSULTA' | 'EXAME' | 'VACINA' | 'CIRURGIA' | 'SERVICO';

export const TIPOS_ATENDIMENTO: { valor: TipoAtendimento; rotulo: string }[] = [
  { valor: 'CONSULTA', rotulo: 'Consultas' },
  { valor: 'EXAME', rotulo: 'Exames' },
  { valor: 'VACINA', rotulo: 'Vacinas' },
  { valor: 'CIRURGIA', rotulo: 'Cirurgias' },
  { valor: 'SERVICO', rotulo: 'Serviços' },
];

/** Percentuais de um veterinário: padrão e, opcionalmente, por tipo de atendimento. */
export interface RegraComissao {
  veterinarioId: number;
  nome: string;
  padrao: number | null;
  porTipo: Partial<Record<TipoAtendimento, number>>;
}

export interface RegraComissaoPayload {
  veterinarioId: number;
  tipo?: TipoAtendimento | null;
  percentual: number;
}

export interface ComissaoVeterinario {
  veterinarioId: number;
  nome: string;
  atendimentos: number;
  base: number;
  valor: number;
}

export interface FechamentoComissao {
  id: number;
  veterinarioId: number;
  veterinario: string | null;
  de: string;
  ate: string;
  base: number;
  valor: number;
  atendimentos: number;
  despesaId: number | null;
  pago: boolean;
  dataPagamento: string | null;
  fechadoEm: string;
}

/** Comissões em aberto do período (por veterinário) e fechamentos já feitos. */
export interface ApuracaoComissoes {
  de: string;
  ate: string;
  veterinarios: ComissaoVeterinario[];
  total: number;
  fechamentos: FechamentoComissao[];
}

/** Um atendimento (conta) e a comissão que ele gera. */
export interface LinhaComissao {
  contaId: number;
  veterinarioId: number;
  /** Data do atendimento. */
  data: string;
  conta: string;
  pet: string | null;
  tipo: TipoAtendimento;
  /** Itens que entram na base. */
  itens: string[];
  totalConta: number;
  statusConta: StatusConta;
  base: number;
  percentual: number;
  comissao: number;
  fechamentoId: number | null;
}

// ---- NFS-e (Focus NFe)
export type StatusNotaFiscal = 'PROCESSANDO' | 'AUTORIZADA' | 'ERRO' | 'CANCELADA';
export type AmbienteFiscal = 'HOMOLOGACAO' | 'PRODUCAO';
export type PadraoNfse = 'NACIONAL' | 'MUNICIPAL';

export const ROTULO_STATUS_NOTA: Record<StatusNotaFiscal, string> = {
  PROCESSANDO: 'Processando', AUTORIZADA: 'Autorizada', ERRO: 'Com erro', CANCELADA: 'Cancelada',
};

export const REGIMES_TRIBUTARIOS: { valor: number; rotulo: string }[] = [
  { valor: 1, rotulo: 'Simples Nacional' },
  { valor: 2, rotulo: 'Simples Nacional (excesso de sublimite)' },
  { valor: 4, rotulo: 'MEI' },
  { valor: 3, rotulo: 'Regime normal (lucro presumido ou real)' },
];

export const REGIMES_ESPECIAIS: { valor: string; rotulo: string }[] = [
  { valor: '', rotulo: 'Nenhum' },
  { valor: '1', rotulo: 'Microempresa municipal' },
  { valor: '2', rotulo: 'Estimativa' },
  { valor: '3', rotulo: 'Sociedade de profissionais' },
  { valor: '4', rotulo: 'Cooperativa' },
  { valor: '5', rotulo: 'MEI – Simples Nacional' },
  { valor: '6', rotulo: 'ME/EPP – Simples Nacional' },
];

export interface NotaFiscalResumo {
  id: number;
  status: StatusNotaFiscal;
  statusRotulo: string;
  numero: string | null;
  urlPdf: string | null;
  ambiente: AmbienteFiscal;
}

export interface ErroNotaFiscal {
  codigo?: string;
  mensagem?: string;
  correcao?: string;
}

export interface NotaFiscal extends NotaFiscalResumo {
  contaId: number | null;
  contaDescricao: string | null;
  referencia: string;
  padrao: PadraoNfse;
  valor: number;
  discriminacao: string;
  tomadorNome: string | null;
  tomadorDocumento: string | null;
  tomadorEmail: string | null;
  codigoVerificacao: string | null;
  url: string | null;
  urlXml: string | null;
  erros: ErroNotaFiscal[];
  emitidaEm: string | null;
  canceladaEm: string | null;
  justificativaCancelamento: string | null;
  criadaEm: string;
}

/** POST /financeiro/notas-fiscais/{id}/whatsapp */
export interface MensagemWhatsappNota {
  telefone: string | null;
  mensagem: string;
  link: string;
  url: string;
}

/** GET /financeiro/contas/{id}/nota-fiscal */
export interface PreviaNotaFiscal {
  contaId: number;
  valor: number;
  discriminacao: string;
  tomadorNome: string | null;
  tomadorDocumento: string | null;
  tomadorEmail: string | null;
  ambiente: AmbienteFiscal;
  avisos: string[];
}

export interface ConfiguracaoFiscal {
  configurada?: boolean;
  ativo: boolean;
  ambiente: AmbienteFiscal;
  padrao: PadraoNfse;
  cnpj: string | null;
  razaoSocial: string | null;
  inscricaoMunicipal: string | null;
  codigoMunicipio: string | null;
  regimeTributario: number;
  regimeEspecialTributacao: string | null;
  itemListaServico: string | null;
  codigoTributarioMunicipio: string | null;
  codigoTributacaoNacional: string | null;
  codigoCnae: string | null;
  aliquotaIss: number;
  issRetido: boolean;
  discriminacaoPadrao: string | null;
  emissaoAutomatica: boolean;
  temTokenHomologacao?: boolean;
  temTokenProducao?: boolean;
  certificadoValidoAte?: string | null;
  /** Contato e endereço ficam no cadastro da clínica. */
  email: string | null;
  telefone: string | null;
  endereco: {
    cep: string | null;
    logradouro: string | null;
    numero: string | null;
    bairro: string | null;
    cidade: string | null;
    uf: string | null;
    completo: boolean;
  };
  avisos?: string[];
  /** Só no envio (conta própria na Focus); nunca volta da API. */
  tokenHomologacao?: string | null;
  tokenProducao?: string | null;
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

/** Primeiro e último dia do mês de uma data yyyy-MM-dd (deslocado em meses). */
export function mes(iso: string, deslocamento = 0): { de: string; ate: string } {
  const [a, m] = iso.split('-').map(Number);
  const inicio = new Date(a, m - 1 + deslocamento, 1);
  const fim = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0);
  const f = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { de: f(inicio), ate: f(fim) };
}
