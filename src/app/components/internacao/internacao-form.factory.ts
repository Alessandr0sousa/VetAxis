import { AbstractControl, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { OrigemTipo, StatusInternacao } from '@features/internacoes';

export type AdmissaoForm = FormGroup<{
  nome: FormControl<string>;
  petId: FormControl<number | null>;
  veterinarioId: FormControl<number | null>;
  origemTipo: FormControl<OrigemTipo>;
  dataHoraAdmissao: FormControl<string>;
  motivoInternacao: FormControl<string>;
  internamento: FormControl<boolean>;
  pesoEntrada: FormControl<number | null>;
  pesoAtual: FormControl<number | null>;
}>;

/** Relatório de internamento (evolução), no formato do formulário de monitoramento. */
export type EvolucaoForm = FormGroup<{
  veterinarioId: FormControl<number | null>;
  dataHora: FormControl<string>;
  nomePaciente: FormControl<string>;
  especie: FormControl<string>;
  suspeitaClinica: FormControl<string>;
  tipoAlimentacao: FormControl<string[]>;
  quantidadeGramas: FormControl<number | null>;
  forma: FormControl<string>;
  estadoGeral: FormControl<string>;
  solicitacaoExames: FormControl<string>;
  exames: FormControl<string[]>;
  testesRapidos: FormControl<string[]>;
  pcr: FormControl<string>;
  qualPcrRealizado: FormControl<string>;
  trCelsius: FormControl<number | null>;
  fcBpm: FormControl<number | null>;
  frMpm: FormControl<number | null>;
  paMmHg: FormControl<string>;
  mucosa: FormControl<string>;
  urina: FormControl<string>;
  aspectoUrina: FormControl<string>;
  fezes: FormControl<string>;
  aspectoFezes: FormControl<string[]>;
  houveVisita: FormControl<string>;
  conversaResponsavel: FormControl<string>;
  prognostico: FormControl<string>;
  indicacaoAlta: FormControl<string>;
  conduta: FormControl<string>;
  proximaReavaliacao: FormControl<string>;
}>;

export type StatusForm = FormGroup<{
  novoStatus: FormControl<StatusInternacao | null>;
  justificativa: FormControl<string>;
}>;

export type AltaForm = FormGroup<{
  dataHoraAlta: FormControl<string>;
  condicaoAlta: FormControl<string>;
  resumoAlta: FormControl<string>;
  orientacoesTutor: FormControl<string>;
  retornoRecomendado: FormControl<boolean>;
  dataRetorno: FormControl<string>;
}>;

export function createAdmissaoForm(fb: FormBuilder, agora: string): AdmissaoForm {
  return fb.group({
    nome: fb.nonNullable.control(''),
    petId: fb.control<number | null>(null, Validators.required),
    veterinarioId: fb.control<number | null>(null, Validators.required),
    origemTipo: fb.nonNullable.control<OrigemTipo>('OUTRO', Validators.required),
    dataHoraAdmissao: fb.nonNullable.control(agora, Validators.required),
    motivoInternacao: fb.nonNullable.control('', [Validators.required, Validators.minLength(10)]),
    internamento: fb.nonNullable.control(true, Validators.requiredTrue),
    pesoEntrada: fb.control<number | null>(null),
    pesoAtual: fb.control<number | null>(null),
  });
}

/** Lista de múltipla escolha com ao menos um item marcado. */
const algumMarcado = (c: AbstractControl) => (Array.isArray(c.value) && c.value.length > 0 ? null : { required: true });

export function createEvolucaoForm(fb: FormBuilder, agora: string): EvolucaoForm {
  const obrig = Validators.required;
  return fb.group({
    veterinarioId: fb.control<number | null>(null, obrig),
    dataHora: fb.nonNullable.control(agora, obrig),
    nomePaciente: fb.nonNullable.control('', obrig),
    especie: fb.nonNullable.control('', obrig),
    suspeitaClinica: fb.nonNullable.control('', obrig),
    tipoAlimentacao: fb.nonNullable.control<string[]>([], algumMarcado),
    quantidadeGramas: fb.control<number | null>(null, [obrig, Validators.min(0)]),
    forma: fb.nonNullable.control('', obrig),
    estadoGeral: fb.nonNullable.control('', obrig),
    solicitacaoExames: fb.nonNullable.control('', obrig),
    exames: fb.nonNullable.control<string[]>([]),
    testesRapidos: fb.nonNullable.control<string[]>([]),
    pcr: fb.nonNullable.control(''),
    qualPcrRealizado: fb.nonNullable.control(''),
    trCelsius: fb.control<number | null>(null, [obrig, Validators.min(20), Validators.max(50)]),
    fcBpm: fb.control<number | null>(null, [obrig, Validators.min(0), Validators.max(1000)]),
    frMpm: fb.control<number | null>(null, [obrig, Validators.min(0), Validators.max(500)]),
    paMmHg: fb.nonNullable.control('', Validators.pattern(/^\d{1,3}(\/\d{1,3})?$/)),
    mucosa: fb.nonNullable.control('', obrig),
    urina: fb.nonNullable.control('', obrig),
    aspectoUrina: fb.nonNullable.control(''),
    fezes: fb.nonNullable.control('', obrig),
    aspectoFezes: fb.nonNullable.control<string[]>([]),
    houveVisita: fb.nonNullable.control('', obrig),
    conversaResponsavel: fb.nonNullable.control(''),
    prognostico: fb.nonNullable.control('', obrig),
    indicacaoAlta: fb.nonNullable.control('', obrig),
    conduta: fb.nonNullable.control(''),
    proximaReavaliacao: fb.nonNullable.control(''),
  });
}

export function createStatusForm(fb: FormBuilder): StatusForm {
  return fb.group({
    novoStatus: fb.control<StatusInternacao | null>(null, Validators.required),
    justificativa: fb.nonNullable.control(''),
  });
}

export function createAltaForm(fb: FormBuilder, agora: string): AltaForm {
  return fb.group({
    dataHoraAlta: fb.nonNullable.control(agora, Validators.required),
    condicaoAlta: fb.nonNullable.control('', Validators.required),
    resumoAlta: fb.nonNullable.control('', Validators.required),
    orientacoesTutor: fb.nonNullable.control('', Validators.required),
    retornoRecomendado: fb.nonNullable.control(false, Validators.required),
    dataRetorno: fb.nonNullable.control(''),
  });
}
