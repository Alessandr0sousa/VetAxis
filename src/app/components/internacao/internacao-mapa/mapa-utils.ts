import { DoseMapa, SituacaoDose } from '@features/internacoes';

/** Datas da API vêm sem fuso ("2026-01-02T06:00:00") e são lidas como hora local. */
export const dataDaApi = (valor: string | null | undefined): Date | null => {
  if (!valor) return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
};

const dois = (n: number) => String(n).padStart(2, '0');

/** "06:05" */
export const hhmm = (valor: string | Date | null | undefined): string => {
  const d = typeof valor === 'string' || valor == null ? dataDaApi(valor as string | null) : valor;
  return d ? `${dois(d.getHours())}:${dois(d.getMinutes())}` : '';
};

/** "08/12" */
export const ddmm = (valor: string | Date | null | undefined): string => {
  const d = typeof valor === 'string' || valor == null ? dataDaApi(valor as string | null) : valor;
  return d ? `${dois(d.getDate())}/${dois(d.getMonth() + 1)}` : '';
};

/** Valor para input datetime-local: "2026-12-08T09:20". */
export const paraInputLocal = (d: Date): string =>
  `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}`;

/** "2026-12-08" */
export const diaIso = (d: Date): string => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

/** Iniciais de quem registrou ("Helena Prado" → "HP"). */
export const iniciais = (nome: string | null | undefined): string =>
  (nome ?? '')
    .split(/\s+/)
    .filter((p) => p.length > 2 || /^[A-ZÁ-Ú]/.test(p))
    .filter((p) => !/^(dr|dra|de|da|do|dos|das)\.?$/i.test(p))
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

export const CLASSE_DOSE: Record<SituacaoDose, string> = {
  REALIZADA: 'dose-realizada',
  PENDENTE: 'dose-pendente',
  ATRASADA: 'dose-atrasada',
  ADIADA: 'dose-adiada',
  NAO_REALIZADA: 'dose-nao-realizada',
};

export const ICONE_DOSE: Record<SituacaoDose, string> = {
  REALIZADA: 'fa-solid fa-check',
  PENDENTE: 'fa-regular fa-clock',
  ATRASADA: 'fa-solid fa-triangle-exclamation',
  ADIADA: 'fa-solid fa-hourglass-half',
  NAO_REALIZADA: 'fa-regular fa-circle-xmark',
};

export const ROTULO_SITUACAO: Record<SituacaoDose, string> = {
  REALIZADA: 'Realizada',
  PENDENTE: 'Prevista',
  ATRASADA: 'Atrasada',
  ADIADA: 'Adiada',
  NAO_REALIZADA: 'Não realizada',
};

/** Minutos de atraso em relação a um horário. */
export const minutosDeAtraso = (horario: string, agora: Date): number => {
  const h = dataDaApi(horario);
  return h ? Math.max(0, Math.round((agora.getTime() - h.getTime()) / 60_000)) : 0;
};

export const textoAtraso = (min: number): string =>
  min >= 60 ? `Atrasada ${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `Atrasada ${min} min`;

/** Dose com registro pode ser desfeita; pendente/atrasada ainda não tem registro. */
export const temRegistro = (d: DoseMapa): boolean => d.execucaoId !== null;
