import type { AgendamentoCompleto } from '@core/models';
import { TipoAgendamento } from '@core/models';

/**
 * Campos aninhados onde o backend pode devolver o status do agendamento,
 * na ordem de prioridade em que devem ser lidos.
 */
const CAMPOS_STATUS_ANINHADOS: Array<[string, string]> = [
  ['consulta', 'statusConsulta'],
  ['consulta', 'status'],
  ['cirurgia', 'statusCirurgia'],
  ['cirurgia', 'status'],
  ['exame', 'statusExame'],
  ['exame', 'status'],
  ['vacina', 'statusVacina'],
  ['vacina', 'status'],
  ['servico', 'statusServico'],
  ['servico', 'status'],
];

/**
 * Retorna o status efetivo de um agendamento (em maiúsculas).
 * Usa `status` quando presente; caso contrário procura nos objetos aninhados por tipo.
 */
export function obterStatusAgendamento(item: AgendamentoCompleto): string {
  const direto = String(item.status ?? '').trim();
  if (direto) {
    return direto.toUpperCase();
  }

  const registro = item as unknown as Record<string, Record<string, unknown> | undefined>;
  for (const [grupo, campo] of CAMPOS_STATUS_ANINHADOS) {
    const valor = registro[grupo]?.[campo];
    if (valor) {
      return String(valor).trim().toUpperCase();
    }
  }

  return '';
}

/** Retorna uma cópia do agendamento com `status` preenchido a partir dos campos aninhados. */
export function normalizarAgendamento<T extends AgendamentoCompleto>(item: T): T {
  const status = obterStatusAgendamento(item);
  return status && status !== item.status ? { ...item, status } : item;
}

export function normalizarAgendamentos<T extends AgendamentoCompleto>(itens: T[] | undefined | null): T[] {
  return (itens ?? []).map((item) => normalizarAgendamento(item));
}

export function filtrarPorTipo<T extends AgendamentoCompleto>(itens: T[], tipo: TipoAgendamento): T[] {
  return itens.filter((item) => item.tipoAgendamento === tipo);
}

/** Formata uma data como dd/MM/yyyy (formato usado pela API no campo `dia`). */
export function formatarDataBR(data: Date): string {
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  return `${dia}/${mes}/${data.getFullYear()}`;
}

/** Converte dd/MM/yyyy em Date (meia-noite local). Retorna null se inválida. */
export function parseDataBR(valor: string | null | undefined): Date | null {
  const partes = (valor ?? '').split('/').map(Number);
  if (partes.length !== 3 || partes.some((p) => !Number.isFinite(p))) {
    return null;
  }
  const [dia, mes, ano] = partes;
  const data = new Date(ano, mes - 1, dia);
  return Number.isNaN(data.getTime()) ? null : data;
}

/** Status de atendimento concluído (o backend aceita os sinônimos de dados antigos, ex.: APLICADA). */
const STATUS_CONCLUIDOS = ['REALIZADO', 'REALIZADA', 'APLICADO', 'APLICADA', 'CONCLUIDO', 'CONCLUIDA', 'FINALIZADO', 'FINALIZADA', 'ATENDIDO', 'ATENDIDA'];

/** Atendimento concluído: não é mais iniciado, mas continua editável. */
export function atendimentoConcluido(status: string | null | undefined): boolean {
  return STATUS_CONCLUIDOS.includes(String(status ?? '').toUpperCase());
}

/** Status a partir dos quais o atendimento não pode mais ser iniciado. */
export function podeIniciarAtendimento(status: string | null | undefined): boolean {
  const s = String(status ?? '').toUpperCase();
  return s !== 'CANCELADO' && !atendimentoConcluido(s);
}

export const STATUS_LABELS: Record<string, string> = {
  AGENDADO: 'Agendado',
  CONFIRMADO: 'Confirmado',
  CANCELADO: 'Cancelado',
  INICIADO: 'Em atendimento',
  AGUARDANDO_LAUDO: 'Aguardando laudo',
  REALIZADO: 'Realizado',
};

/** Rótulo legível do status (padrão: Agendado). */
export function rotuloStatus(status: string | null | undefined): string {
  const s = String(status ?? '').toUpperCase();
  return STATUS_LABELS[s] ?? (s ? s : STATUS_LABELS['AGENDADO']);
}

/** Classe CSS global (`.status-chip.status-*`) para o status. */
export function classeStatus(status: string | null | undefined): string {
  const s = String(status ?? '').toUpperCase() || 'AGENDADO';
  return `status-${s.toLowerCase()}`;
}
