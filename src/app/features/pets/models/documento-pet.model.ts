/** Receituário ou solicitação (exames ou outros procedimentos) da ficha do paciente. */
export type TipoDocumentoPet = 'RECEITUARIO' | 'SOLICITACAO';

export interface DocumentoPet {
  id: number;
  petId: number;
  tipo: TipoDocumentoPet;
  tipoRotulo: string;
  titulo: string | null;
  conteudo: string;
  /** dd/mm/aaaa */
  data: string;
  veterinarioId: number | null;
  veterinarioNome: string | null;
}

export interface DocumentoPetPayload {
  tipo: TipoDocumentoPet;
  titulo?: string | null;
  conteudo: string;
  /** dd/mm/aaaa ou aaaa-mm-dd */
  data?: string | null;
  veterinarioId?: number | null;
}
