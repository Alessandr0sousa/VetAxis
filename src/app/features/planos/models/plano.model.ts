export type CodigoPlano = 'FREEMIUM' | 'AUTONOMO' | 'CLINICA_ESSENCIAL' | 'CLINICA_PROFISSIONAL';

/** Telas que o plano inclui (o Freemium não tem agenda de exames e vacinas, histórico do pet nem financeiro). */
export interface RecursosPlano {
  exames: boolean;
  vacinas: boolean;
  historicoPet: boolean;
  financeiro: boolean;
}

/** Plano do catálogo (GET /planos). maxPets null = sem limite. */
export interface PlanoCatalogo {
  codigo: CodigoPlano;
  rotulo: string;
  tipo: 'CLINICA' | 'AUTONOMO';
  /** Usuários incluídos (no autônomo é o limite; na clínica, além disso é cobrado à parte). */
  maxUsuarios: number;
  maxPets: number | null;
  maxClientes: number | null;
  /** Serviços no catálogo (Cadastros › Serviços). */
  maxServicos: number | null;
  /** Medicamentos e produtos no estoque (limite de cada tipo). */
  maxItensEstoque: number | null;
  /** Agendamentos por mês, consultas e serviços somados. */
  maxAgendamentosMes: number | null;
  /** Orçamentos criados por mês. */
  maxOrcamentosMes: number | null;
  /** Escala só nos próximos N dias... */
  janelaEscalaDias: number | null;
  /** ...com no máximo N dias com escala. */
  maxDiasEscala: number | null;
  recursos: RecursosPlano;
  /** Mensalidade (R$). */
  preco: number;
  /** Valor mensal de cada usuário extra (R$); null = o plano não aceita usuário extra. */
  usuarioExtra: number | null;
}

/** Plano de uma conta, com uso e limites do plano que vale hoje (vencido volta para o Freemium). */
export interface PlanoConta {
  clinicaId: number;
  nome: string;
  tipo: 'CLINICA' | 'AUTONOMO';
  ativo: boolean;
  plano: CodigoPlano;
  planoRotulo: string;
  /** yyyy-MM-dd; null = sem vencimento. */
  vencimento: string | null;
  vencido: boolean;
  planoEfetivo: CodigoPlano;
  planoEfetivoRotulo: string;
  /** null = sem limite. */
  limites: {
    usuarios: number;
    pets: number | null;
    clientes: number | null;
    servicos: number | null;
    medicamentos: number | null;
    produtos: number | null;
    agendamentosMes: number | null;
    orcamentosMes: number | null;
    janelaEscalaDias: number | null;
    diasEscala: number | null;
  };
  /** agendamentosMes: consultas e serviços do mês atual; diasEscala só vem quando há janela de escala. */
  uso: {
    usuarios: number;
    pets: number;
    clientes: number;
    servicos: number;
    medicamentos: number;
    produtos: number;
    agendamentosMes: number;
    orcamentosMes: number;
    diasEscala?: number;
  };
  /** Telas incluídas no plano contratado. */
  recursos: RecursosPlano;
  /** Cobrança mensal do plano contratado (R$): mensalidade + usuários extras. */
  cobranca: { plano: number; usuariosExtras: number; valorUsuariosExtras: number; total: number };
}

/** Assinatura da conta logada, cobrada pelo Asaas (GET/POST/DELETE /assinatura). */
export interface AssinaturaConta {
  conta: PlanoConta;
  /** Planos do tipo da conta, para comparar; valorMensal já inclui os usuários extras da clínica. */
  planos: (PlanoCatalogo & { atual: boolean; valorMensal: number })[];
  assinatura: {
    ativa: boolean;
    /** Plano escolhido que aguarda o pagamento (só vira o plano da conta quando o Asaas confirma). */
    planoSolicitado: CodigoPlano | null;
    planoSolicitadoRotulo: string | null;
    /** Fatura do Asaas em aberto (PIX, boleto ou cartão). */
    faturaUrl: string | null;
  };
  /** A conta não tem CPF/CNPJ cadastrado: pedir para a cobrança. */
  precisaDocumento: boolean;
}
