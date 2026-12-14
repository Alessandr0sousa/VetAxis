import { AbstractControl, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { FICHA, Opcao, OrigemTipo, StatusInternacao, codigoFicha } from '@features/internacoes';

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
  /** '' = diária padrão. */
  planoInternacao: FormControl<string>;
}>;

/** Relatório de internamento (evolução), no formato do formulário de monitoramento. */
export type EvolucaoForm = FormGroup<{
  veterinarioId: FormControl<number | null>;
  dataHora: FormControl<string>;
  nomePaciente: FormControl<string>;
  especie: FormControl<string>;
  suspeitaClinica: FormControl<string>;
  tipoAlimentacao: FormControl<string>;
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
  aspectoFezes: FormControl<string>;
  pesoAtual: FormControl<number | null>;
  alimento: FormControl<string>;
  urinaVezes: FormControl<number | null>;
  fezesVezes: FormControl<number | null>;
  vomito: FormControl<string>;
  vomitoConteudo: FormControl<string>;
  vomitoVezes: FormControl<number | null>;
  vomitoAspecto: FormControl<string>;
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
    planoInternacao: fb.nonNullable.control(''),
  });
}

/** Campo com lista de sugestões: vazio (o `required` cuida) ou uma das opções da ficha. */
const daLista = (opcoes: readonly Opcao[]) => (c: AbstractControl) =>
  !c.value || codigoFicha(opcoes, c.value) ? null : { opcao: true };

export function createEvolucaoForm(fb: FormBuilder, agora: string): EvolucaoForm {
  const obrig = Validators.required;
  return fb.group({
    veterinarioId: fb.control<number | null>(null, obrig),
    dataHora: fb.nonNullable.control(agora, obrig),
    nomePaciente: fb.nonNullable.control('', obrig),
    especie: fb.nonNullable.control('', obrig),
    suspeitaClinica: fb.nonNullable.control('', obrig),
    tipoAlimentacao: fb.nonNullable.control('', [obrig, daLista(FICHA.alimentacao)]),
    quantidadeGramas: fb.control<number | null>(null, [obrig, Validators.min(0)]),
    forma: fb.nonNullable.control('', [obrig, daLista(FICHA.formaAlimentacao)]),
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
    aspectoUrina: fb.nonNullable.control('', daLista(FICHA.aspectoUrina)),
    fezes: fb.nonNullable.control('', obrig),
    aspectoFezes: fb.nonNullable.control('', daLista(FICHA.aspectoFezes)),
    pesoAtual: fb.control<number | null>(null, [Validators.min(0), Validators.max(9999)]),
    alimento: fb.nonNullable.control('', Validators.maxLength(255)),
    urinaVezes: fb.control<number | null>(null, [Validators.min(0), Validators.max(999)]),
    fezesVezes: fb.control<number | null>(null, [Validators.min(0), Validators.max(999)]),
    vomito: fb.nonNullable.control(''),
    vomitoConteudo: fb.nonNullable.control('', Validators.maxLength(255)),
    vomitoVezes: fb.control<number | null>(null, [Validators.min(0), Validators.max(999)]),
    vomitoAspecto: fb.nonNullable.control('', Validators.maxLength(255)),
    houveVisita: fb.nonNullable.control('', obrig),
    conversaResponsavel: fb.nonNullable.control(''),
    prognostico: fb.nonNullable.control('', [obrig, daLista(FICHA.prognostico)]),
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
