export interface Columns<T> {
  header: string;
  field?: keyof T | string | ((row: T) => any);
  actions?: ColumnAction<T>[];
}

export interface ColumnAction<T> {
  icon: string;
  title: string;
  callback: any;
  class: string;
  type?: 'edit' | 'consultar' | 'delete' | string; // opcional
  /** Perfis que podem ver a ação; ausente = todos. */
  roles?: string[];
  /** Condição extra para mostrar a ação (ex.: tela incluída no plano da conta). */
  visivel?: () => boolean;
  /** Texto da confirmação (ações 'delete'). */
  confirmacao?: (row: T) => string;
}

