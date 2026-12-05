import { AgendamentoCompleto, TipoAgendamento } from '@core/models';
import {
  classeStatus,
  filtrarPorTipo,
  formatarDataBR,
  normalizarAgendamento,
  obterStatusAgendamento,
  parseDataBR,
  podeIniciarAtendimento,
  rotuloStatus,
} from './agendamento.utils';
import { contemTexto, formatarCNPJ, formatarCPF, formatarTelefone } from './texto.utils';

const agendamento = (extra: Record<string, unknown>) => ({ id: 1, ...extra }) as unknown as AgendamentoCompleto;

describe('agendamento.utils', () => {
  it('usa o status direto quando presente', () => {
    expect(obterStatusAgendamento(agendamento({ status: 'confirmado' }))).toBe('CONFIRMADO');
  });

  it('busca o status nos objetos aninhados por tipo', () => {
    expect(obterStatusAgendamento(agendamento({ exame: { statusExame: 'REALIZADO' } }))).toBe('REALIZADO');
    expect(obterStatusAgendamento(agendamento({ vacina: { status: 'CANCELADO' } }))).toBe('CANCELADO');
    expect(obterStatusAgendamento(agendamento({}))).toBe('');
  });

  it('normaliza preenchendo status sem alterar o original', () => {
    const original = agendamento({ consulta: { statusConsulta: 'INICIADO' } });
    const normalizado = normalizarAgendamento(original);
    expect(normalizado.status).toBe('INICIADO');
    expect(original.status).toBeUndefined();
  });

  it('filtra por tipo', () => {
    const itens = [
      agendamento({ tipoAgendamento: TipoAgendamento.EXAME }),
      agendamento({ tipoAgendamento: TipoAgendamento.VACINA }),
    ];
    expect(filtrarPorTipo(itens, TipoAgendamento.VACINA).length).toBe(1);
  });

  it('formata e interpreta datas dd/MM/yyyy', () => {
    const data = new Date(2026, 0, 5);
    expect(formatarDataBR(data)).toBe('05/01/2026');
    expect(parseDataBR('05/01/2026')?.getTime()).toBe(data.getTime());
    expect(parseDataBR('invalida')).toBeNull();
    expect(parseDataBR(undefined)).toBeNull();
  });

  it('só permite iniciar atendimentos não cancelados nem realizados', () => {
    expect(podeIniciarAtendimento('AGENDADO')).toBeTrue();
    expect(podeIniciarAtendimento(undefined)).toBeTrue();
    expect(podeIniciarAtendimento('CANCELADO')).toBeFalse();
    expect(podeIniciarAtendimento('realizado')).toBeFalse();
  });

  it('gera rótulos e classes de status', () => {
    expect(rotuloStatus('INICIADO')).toBe('Em atendimento');
    expect(rotuloStatus(null)).toBe('Agendado');
    expect(classeStatus(undefined)).toBe('status-agendado');
    expect(classeStatus('CONFIRMADO')).toBe('status-confirmado');
  });
});

describe('texto.utils', () => {
  it('busca texto ignorando nulos e caixa', () => {
    expect(contemTexto('rex', null, undefined, 'REX')).toBeTrue();
    expect(contemTexto('mia', null, 'Bob')).toBeFalse();
  });

  it('formata CPF e telefone apenas quando o tamanho é válido', () => {
    expect(formatarCPF('12345678901')).toBe('123.456.789-01');
    expect(formatarCPF('123')).toBe('123');
    expect(formatarCNPJ('12345678000190')).toBe('12.345.678/0001-90');
    expect(formatarCNPJ('12.345')).toBe('12.345');
    expect(formatarTelefone('11987654321')).toBe('(11) 98765-4321');
    expect(formatarTelefone('1132654321')).toBe('(11) 3265-4321');
    expect(formatarTelefone(null)).toBe('');
  });
});
