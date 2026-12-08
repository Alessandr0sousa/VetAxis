/** Importação de NF-e (XML) para o estoque. */

export type AcaoProdutoNota = 'VINCULAR' | 'CRIAR' | 'IGNORAR';

export interface LoteNota {
  lote: string;
  quantidade: number | null;
  fabricacao: string | null;
  validade: string | null;
}

export interface ItemSugerido {
  id: number;
  nome: string;
  tipo: 'MEDICAMENTO' | 'PRODUTO';
  unidade: string;
  unidadeEmbalagem: string | null;
  conteudoEmbalagem: number | null;
  ativo: boolean;
}

export interface NovoItemNota {
  tipo: 'MEDICAMENTO' | 'PRODUTO';
  nome: string;
  unidade: string;
  categoria: string | null;
}

export interface SugestaoProdutoNota {
  acao: AcaoProdutoNota;
  itemId: number | null;
  item: ItemSugerido | null;
  /** Unidades de uso em 1 unidade da nota (ex.: 1 CX = 10 FR → 10). */
  fator: number;
  /** De onde veio a sugestão: vínculo de notas anteriores, código de barras ou nome. */
  origem: 'FORNECEDOR' | 'CODIGO_BARRAS' | 'NOME' | null;
  novoItem: NovoItemNota | null;
}

export interface ProdutoNota {
  indice: number;
  codigo: string;
  ean: string | null;
  descricao: string;
  ncm: string | null;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
  valorTotal: number;
  medicamento: boolean;
  lotes: LoteNota[];
  sugestao: SugestaoProdutoNota;
}

export interface ParcelaNota {
  numero: string | null;
  vencimento: string;
  valor: number;
}

export interface LeituraNotaFiscal {
  chave: string;
  numero: string;
  serie: string | null;
  dataEmissao: string;
  emitente: { nome: string; fantasia: string | null; documento: string | null };
  valorTotal: number;
  parcelas: ParcelaNota[];
  jaImportada: boolean;
  importadaEm: string | null;
  /** Nota já importada: despesas que ela gerou (vazio = importada sem despesa). */
  despesasGeradas: { id: number; descricao: string; categoria: string; valor: number; vencimento: string }[];
  financeiroDisponivel: boolean;
  categoriaDespesa: string;
  produtos: ProdutoNota[];
}

export interface DecisaoProdutoNota {
  indice: number;
  acao: AcaoProdutoNota;
  itemId?: number | null;
  fator?: number;
  novoItem?: NovoItemNota | null;
}

export interface ImportacaoNotaPayload {
  xml: string;
  itens: DecisaoProdutoNota[];
  gerarDespesa: boolean;
  categoriaDespesa?: string | null;
}

export interface ResultadoImportacaoNota {
  id: number;
  chave: string;
  numero: string;
  entradas: { produto: string; itemId: number; item: string; quantidade: number; unidade: string; saldo: number }[];
  despesas: { id: number; descricao: string; valor: number; vencimento: string }[];
}
