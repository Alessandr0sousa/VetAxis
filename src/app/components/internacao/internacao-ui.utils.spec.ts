import { TurnoEscala, veterinarioDePlantao } from './internacao-ui.utils';

describe('veterinarioDePlantao', () => {
  const turno = (veterinarioId: number, dia: number, horaInicio: string, horaFim: string): TurnoEscala => ({
    veterinarioId,
    ano: 2026,
    mes: 12,
    dia,
    horaInicio,
    horaFim,
  });

  it('retorna quem está no turno do horário', () => {
    const turnos = [turno(1, 8, '08:00', '14:00'), turno(2, 8, '14:00', '20:00')];
    expect(veterinarioDePlantao(turnos, new Date(2026, 11, 8, 9, 30))).toBe(1);
    expect(veterinarioDePlantao(turnos, new Date(2026, 11, 8, 14, 0))).toBe(2);
  });

  it('retorna null fora da escala', () => {
    const turnos = [turno(1, 8, '08:00', '14:00')];
    expect(veterinarioDePlantao(turnos, new Date(2026, 11, 8, 22, 0))).toBeNull();
    expect(veterinarioDePlantao(turnos, new Date(2026, 11, 9, 9, 0))).toBeNull();
  });

  it('considera o plantão noturno que vira o dia', () => {
    const turnos = [turno(3, 7, '20:00', '08:00')];
    expect(veterinarioDePlantao(turnos, new Date(2026, 11, 8, 2, 0))).toBe(3);
    expect(veterinarioDePlantao(turnos, new Date(2026, 11, 8, 8, 0))).toBeNull();
  });

  it('prefere o responsável pela internação quando há mais de um de plantão', () => {
    const turnos = [turno(1, 8, '08:00', '18:00'), turno(2, 8, '10:00', '18:00')];
    const agora = new Date(2026, 11, 8, 11, 0);
    expect(veterinarioDePlantao(turnos, agora)).toBe(1);
    expect(veterinarioDePlantao(turnos, agora, 2)).toBe(2);
    expect(veterinarioDePlantao(turnos, agora, 9)).toBe(1);
  });
});

describe('codigoFicha', () => {
  it('converte o rótulo escolhido no código da ficha, sem diferenciar acento e caixa', async () => {
    const { codigoFicha, FICHA } = await import('@features/internacoes');
    expect(codigoFicha(FICHA.alimentacao, 'Úmida')).toBe('UMIDA');
    expect(codigoFicha(FICHA.formaAlimentacao, 'via sonda')).toBe('VIA_SONDA');
    expect(codigoFicha(FICHA.aspectoFezes, 'Com sangue')).toBe('COM_SANGUE');
    expect(codigoFicha(FICHA.prognostico, 'RESERVADO')).toBe('RESERVADO');
    expect(codigoFicha(FICHA.prognostico, 'ótimo')).toBeNull();
    expect(codigoFicha(FICHA.prognostico, '')).toBeNull();
  });
});

describe('diariasInternacao', () => {
  it('conta cada período de 24h iniciado, com mínimo de 1', async () => {
    const { diariasInternacao } = await import('./internacao-ui.utils');
    expect(diariasInternacao('2026-03-10T08:00:00', '2026-03-10T09:00:00')).toBe(1);
    expect(diariasInternacao('2026-03-10T08:00:00', '2026-03-11T08:00:00')).toBe(1);
    expect(diariasInternacao('2026-03-10T08:00:00', '2026-03-11T08:01:00')).toBe(2);
    expect(diariasInternacao('2026-03-10T08:00:00', '2026-03-12T09:00:00')).toBe(3);
    expect(diariasInternacao('2026-03-10T08:00:00', null, new Date('2026-03-10T20:00:00'))).toBe(1);
  });
});
