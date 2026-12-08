import { FormBuilder } from '@angular/forms';
import {
  createAdmissaoForm,
  createAltaForm,
  createEvolucaoForm,
  createStatusForm,
} from './internacao-form.factory';

describe('Internacao Form Factory', () => {
  const fb = new FormBuilder();
  const agora = '2026-03-24T10:30';

  it('should create admissao form with defaults and validators', () => {
    const form = createAdmissaoForm(fb, agora);

    expect(form.get('origemTipo')?.value).toBe('OUTRO');
    expect(form.get('internamento')?.value).toBeTrue();
    expect(form.get('dataHoraAdmissao')?.value).toBe(agora);
    expect(form.valid).toBeFalse();

    form.patchValue({
      petId: 1,
      veterinarioId: 2,
      motivoInternacao: 'Monitoramento completo no pós-operatório',
    });

    expect(form.valid).toBeTrue();
  });

  it('should create evolucao form and validate required fields', () => {
    const form = createEvolucaoForm(fb, agora);

    expect(form.get('dataHora')?.value).toBe(agora);
    expect(form.valid).toBeFalse();

    form.patchValue({
      veterinarioId: 2,
      nomePaciente: 'Rex',
      especie: 'CANINO',
      suspeitaClinica: 'Gastroenterite',
      quantidadeGramas: 150,
      forma: 'Espontânea',
      estadoGeral: 'ATIVO',
      solicitacaoExames: 'NAO',
      trCelsius: 38.5,
      fcBpm: 110,
      frMpm: 28,
      mucosa: 'Normocorada',
      urina: 'PRESENTE',
      fezes: 'PRESENTE',
      houveVisita: 'NAO',
      prognostico: 'Bom',
      indicacaoAlta: 'NAO',
    });

    // Tipo de alimentação é obrigatório
    expect(form.valid).toBeFalse();
    form.patchValue({ tipoAlimentacao: 'Úmida' });
    expect(form.valid).toBeTrue();

    // Listas de sugestões só aceitam opções da ficha
    form.patchValue({ tipoAlimentacao: 'Ração caseira' });
    expect(form.get('tipoAlimentacao')?.hasError('opcao')).toBeTrue();
    form.patchValue({ tipoAlimentacao: 'umida' });
    expect(form.get('tipoAlimentacao')?.valid).toBeTrue();

    form.patchValue({ paMmHg: '120/80' });
    expect(form.valid).toBeTrue();
    form.patchValue({ paMmHg: '12x8' });
    expect(form.get('paMmHg')?.valid).toBeFalse();
  });

  it('should create status form requiring novoStatus', () => {
    const form = createStatusForm(fb);

    expect(form.valid).toBeFalse();
    form.patchValue({ novoStatus: 'EM_TRATAMENTO' });
    expect(form.valid).toBeTrue();
  });

  it('should create alta form with required fields', () => {
    const form = createAltaForm(fb, agora);

    expect(form.get('dataHoraAlta')?.value).toBe(agora);
    expect(form.valid).toBeFalse();

    form.patchValue({
      condicaoAlta: 'Estável',
      resumoAlta: 'Paciente respondeu bem à terapia instituída.',
      orientacoesTutor: 'Manter repouso e retorno em 7 dias.',
    });

    expect(form.valid).toBeTrue();
  });
});
