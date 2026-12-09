import { horariosDaPrescricao, textoFrequencia, turnoDaHora } from './mapa-execucao.dto';

describe('mapa de execução: horários da prescrição', () => {
  const hhmm = (d: Date) => `${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

  it('gera início + n × intervalo até o fim (exclusivo)', () => {
    const h = horariosDaPrescricao(new Date(2026, 0, 2, 6, 0), 'INTERVALO', 8, new Date(2026, 0, 3, 6, 0));
    expect(h.map(hhmm)).toEqual(['02 06:00', '02 14:00', '02 22:00']);
  });

  it('sem fim respeita o limite', () => {
    expect(horariosDaPrescricao(new Date(2026, 0, 2, 6, 0), 'INTERVALO', 0.5, null, 4).length).toBe(4);
  });

  it('dose única e contínua', () => {
    expect(horariosDaPrescricao(new Date(2026, 0, 2, 9, 30), 'DOSE_UNICA', null, null).map(hhmm)).toEqual(['02 09:30']);
    expect(horariosDaPrescricao(new Date(2026, 0, 2, 9, 30), 'CONTINUA', null, null)).toEqual([]);
    expect(horariosDaPrescricao(new Date('inválida'), 'INTERVALO', 8, null)).toEqual([]);
  });

  it('textos de frequência e turno da hora', () => {
    expect(textoFrequencia({ frequencia: 'INTERVALO', intervaloHoras: 8 })).toBe('a cada 8 h');
    expect(textoFrequencia({ frequencia: 'INTERVALO', intervaloHoras: 0.5 })).toBe('a cada 30 min');
    expect(textoFrequencia({ frequencia: 'CONTINUA', intervaloHoras: null })).toBe('contínua');
    expect(turnoDaHora(0)).toBe('MADRUGADA');
    expect(turnoDaHora(9)).toBe('MANHA');
    expect(turnoDaHora(12)).toBe('TARDE');
    expect(turnoDaHora(23)).toBe('NOITE');
  });
});
