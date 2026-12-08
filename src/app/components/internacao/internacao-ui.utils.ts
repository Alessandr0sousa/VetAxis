import { InternacaoResponseDTO, StatusInternacao } from '@features/internacoes';

export const STATUS_LABELS: Record<StatusInternacao, string> = {
  PRE_INTERNACAO: 'Pré-internação',
  ADMITIDO: 'Admitido',
  EM_OBSERVACAO: 'Em observação',
  EM_TRATAMENTO: 'Em tratamento',
  POS_CIRURGICO: 'Pós-cirúrgico',
  AGUARDANDO_ALTA: 'Aguardando alta',
  ALTA_CONCLUIDA: 'Alta concluída',
  OBITO: 'Óbito',
};

export const STATUS_CLASSES: Record<StatusInternacao, string> = {
  PRE_INTERNACAO: 'status-badge status-pre',
  ADMITIDO: 'status-badge status-admitido',
  EM_OBSERVACAO: 'status-badge status-observacao',
  EM_TRATAMENTO: 'status-badge status-tratamento',
  POS_CIRURGICO: 'status-badge status-pos-cirurgico',
  AGUARDANDO_ALTA: 'status-badge status-aguardando',
  ALTA_CONCLUIDA: 'status-badge status-alta',
  OBITO: 'status-badge status-obito',
};

export function getStatusLabel(status: StatusInternacao): string {
  return STATUS_LABELS[status];
}

export function getStatusClass(status: StatusInternacao): string {
  return STATUS_CLASSES[status];
}

/** Diárias da internação: cada período de 24h iniciado conta uma (mínimo 1); sem alta, até agora. */
export function diariasInternacao(admissao: string | null | undefined, alta?: string | null, agora = new Date()): number {
  const inicio = admissao ? new Date(admissao).getTime() : NaN;
  const fim = alta ? new Date(alta).getTime() : agora.getTime();
  if (!Number.isFinite(inicio) || !Number.isFinite(fim)) return 1;
  return Math.max(1, Math.ceil((fim - inicio) / 86_400_000));
}

export function formatarData(date: string | null | undefined): string {
  if (!date) return '-';
  return new Date(date).toLocaleString('pt-BR');
}

export function filtrarInternacoes(
  internacoes: InternacaoResponseDTO[],
  textoBusca: string,
  filtroStatus: StatusInternacao | '',
): InternacaoResponseDTO[] {
  const texto = textoBusca.trim().toLowerCase();

  return internacoes.filter((item) => {
    const matchStatus = !filtroStatus || item.statusInternacao === filtroStatus;
    const matchBusca =
      !texto ||
      item.nome?.toLowerCase().includes(texto) ||
      item.petNome?.toLowerCase().includes(texto) ||
      item.veterinarioNome?.toLowerCase().includes(texto);

    return matchStatus && matchBusca;
  });
}

/** Turno da escala (dia/mês/ano + horário de início e fim, "HH:mm"). */
export interface TurnoEscala {
  veterinarioId: number;
  ano: number;
  mes: number;
  dia: number;
  horaInicio: string;
  horaFim: string;
}

/**
 * Veterinário de plantão em `agora` segundo a escala. Turnos que viram a noite (fim ≤ início)
 * terminam no dia seguinte. Se houver mais de um, prefere o `preferido` (o responsável pela
 * internação) e depois quem começou o turno primeiro.
 */
export function veterinarioDePlantao(
  turnos: TurnoEscala[],
  agora: Date,
  preferido?: number | null,
): number | null {
  const hora = (h: string) => (h ?? '').split(':').map((p) => Number(p));
  const emPlantao = turnos
    .map((t) => {
      const [hi, mi] = hora(t.horaInicio);
      const [hf, mf] = hora(t.horaFim);
      if (![hi, mi, hf, mf].every(Number.isFinite)) return null;
      const inicio = new Date(t.ano, t.mes - 1, t.dia, hi, mi);
      const fim = new Date(t.ano, t.mes - 1, t.dia, hf, mf);
      if (fim <= inicio) fim.setDate(fim.getDate() + 1);
      return inicio <= agora && agora < fim ? { id: Number(t.veterinarioId), inicio: inicio.getTime() } : null;
    })
    .filter((t): t is { id: number; inicio: number } => !!t && t.id > 0)
    .sort((a, b) => a.inicio - b.inicio);

  if (emPlantao.length === 0) return null;
  return emPlantao.find((t) => t.id === preferido)?.id ?? emPlantao[0].id;
}
