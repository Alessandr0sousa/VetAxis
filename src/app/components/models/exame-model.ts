export enum StatusExame {
  AGENDADO = 'AGENDADO',
  AGUARDANDO_LAUDO = 'AGUARDANDO_LAUDO',
  REALIZADO = 'REALIZADO',
  CANCELADO = 'CANCELADO',
}

export const StatusExameLabels: { [key in StatusExame]: string } = {
  [StatusExame.AGENDADO]: 'Agendado',
  [StatusExame.AGUARDANDO_LAUDO]: 'Aguardando laudo',
  [StatusExame.REALIZADO]: 'Realizado',
  [StatusExame.CANCELADO]: 'Cancelado',
};

export interface ExameModel {
  id?: number;
  tipo?: string;
  descricao?: string;
  materialColetado?: string;
  achados?: string;
  laudo?: string;
  statusExame?: string;
}
