import { BaseEntity } from './base.entity';
import { TipoAgendamento } from './enums';

/**
 * Interface simplificada para Veterinário
 */
export interface Veterinario extends BaseEntity {
  crmv?: string;
  especialidade?: string;
}

/**
 * Interface simplificada para Pet
 */
export interface Pet extends BaseEntity {
  sexo?: string;
  status?: boolean;
  esterilizacao?: boolean;
  especie?: string;
  raca?: string;
  pelagem?: string;
  temperamento?: string;
  microchip?: boolean;
  chip?: string;
  dataNascimento?: string;
  clienteId?: number;
  cliente?: {
    id?: number;
    nome?: string;
    cpf?: string;
    endereco?: {
      logradouro?: string;
      bairro?: string;
      numero?: string | number;
      cidade?: string;
      uf?: string;
    };
  };
}

/**
 * Interface simplificada para Clínica
 */
export interface Clinica extends BaseEntity {
  endereco?: string;
  telefone?: string;
}

/**
 * Interface para Anexo
 */
export interface Anexo {
  id: number;
  nome: string;
  tipo: string;
  url: string;
  tamanho?: number;
}

/**
 * Interface base para Agendamento
 */
export interface Agendamento extends BaseEntity {
  nomeAgendamento?: string;
  veterinario: Veterinario;
  clinica?: Clinica;
  clinicaId: number;
  dia: string;
  horario: string;
  /** Tempo reservado na agenda (no envio, null = padrão do serviço ou da clínica). */
  duracaoMinutos?: number | null;
  /** Marcado por cima de outro horário, com a confirmação de `encaixePor`. */
  encaixe?: boolean;
  encaixePor?: string | null;
  pet: Pet;
  tipoAgendamento?: TipoAgendamento;
  isRetorno?: boolean;
  peso: number;
  consultaOrigem?: Agendamento | null;
  anexos?: Anexo[];
  status?: string;
}

/**
 * Interface para dados específicos de Consulta
 */
export interface ConsultaData {
  id?: number;
  anamnese?: string;
  exameFisico?: string;
  tratamento?: string;
  prescricao?: string;
  diagnostico?: string;
  internamento?: boolean;
  status?: string;
  anexos?: Anexo[];
}

/**
 * Interface para dados específicos de Cirurgia
 */
export interface CirurgiaData {
  id?: number;
  tipo?: string;
  descricao?: string;
  anestesia?: string;
  anestesista?: string;
  protocoloAnestesia?: string;
  relaProcedimento?: string;
  internamento?: boolean;
  statusCirurgia?: string;
}

/**
 * Interface para dados específicos de Exame
 */
export interface ExameData {
  id?: number;
  tipo?: string;
  descricao?: string;
  materialColetado?: string;
  laudo?: string;
  statusExame?: string;
}

/**
 * Interface para dados específicos de Vacina
 */
export interface VacinaData {
  id?: number;
  tipo?: string;
  nome?: string;
  lote?: string;
  fabricante?: string;
  dataValidade?: string;
  dose?: string;
  statusVacina?: string;
  /** Item do estoque (medicamento de categoria Vacina): o backend preenche nome/fabricante/lote/validade. */
  estoqueItemId?: number | null;
  /** Quanto sai do estoque a cada aplicação, na unidade de uso do item (padrão 1). */
  doseQuantidade?: number | null;
  /** Insumos da aplicação além da vacina (seringa, diluente...), na unidade de uso de cada item. */
  itens?: { itemId: number; quantidade: number; nome?: string | null; unidade?: string | null }[];
}

/** Serviço do catálogo agendado (nome e preço copiados no momento do agendamento). */
export interface ServicoAgendadoData {
  id?: number;
  servicoId: number;
  nome?: string;
  preco?: number;
  categoria?: string | null;
  observacoes?: string | null;
  statusServico?: string | null;
}

/** Item do estoque consumido no atendimento (resposta de qualquer agendamento). */
export interface InsumoAgendamento {
  itemId: number;
  nome: string | null;
  /** Unidade de uso do item: `quantidade` está nela. */
  unidade: string | null;
  quantidade: number;
  origem: 'VACINA' | 'CONSULTA';
}

/**
 * Medicamento usado na consulta (PUT/POST /agendamentos/consultas, campo `medicamentos`).
 * A lista é o TOTAL usado: o backend lança só a diferença no estoque.
 */
export interface MedicamentoUsado {
  itemId: number;
  quantidade: number;
  /** true = quantidade em embalagens (ex.: 1 FR); false = unidade de uso (ex.: 2,5 ML). */
  emEmbalagens: boolean;
}

/**
 * Interface unificada para agendamentos (todos os tipos)
 */
export interface AgendamentoCompleto
  extends Agendamento,
    Omit<ConsultaData, 'status' | 'id'>,
    Omit<CirurgiaData, 'id'>,
    Omit<ExameData, 'id'>,
    Omit<VacinaData, 'nome' | 'id'> {
  status?: string;
  /** Dados da vacina como vêm da API (aninhados). */
  vacina?: VacinaData | null;
  /** Serviço agendado (tipo SERVICO), como vem da API. */
  servico?: ServicoAgendadoData | null;
  servicoId?: number | null;
  observacoes?: string | null;
  statusServico?: string | null;
  insumos?: InsumoAgendamento[];
  medicamentos?: MedicamentoUsado[];
}

/**
 * Interface para agendamentos agrupados por tipo
 */
export interface AgendamentosAgrupados {
  consultas: Agendamento[];
  cirurgias: Agendamento[];
  exames: Agendamento[];
  vacinas: Agendamento[];
  servicos?: Agendamento[];
  totalConsultas: number;
  totalCirurgias: number;
  totalExames: number;
  totalVacinas: number;
  totalServicos?: number;
  total: number;
}
