export type CodigoPlano = 'FREEMIUM' | 'AUTONOMO' | 'CLINICA_ESSENCIAL' | 'CLINICA_PROFISSIONAL';

/** Módulos contratados à parte: Internação (só no Clínica Essencial; inclusa no Profissional) e Fiscal (NFS-e, planos pagos). */
export type CodigoModulo = 'INTERNACAO' | 'FISCAL';

/** Telas que o plano inclui (o Freemium não tem agenda de exames e vacinas, histórico do pet nem financeiro). */
export interface RecursosPlano {
  exames: boolean;
  vacinas: boolean;
  historicoPet: boolean;
  financeiro: boolean;
  /** Internação completa (no Profissional ou com o módulo). */
  internacao: boolean;
  /** Abre as telas de internação: com o módulo ou, sem ele, só para consulta, alta e óbito. */
  internacaoLeitura: boolean;
  /** NFS-e (módulo Fiscal). */
  fiscal: boolean;
}

/** Módulo no catálogo de um plano. */
export interface ModuloCatalogo {
  codigo: CodigoModulo;
  rotulo: string;
  /** Mensalidade do módulo (R$). */
  preco: number;
  /** Já vem no plano, sem custo. */
  incluso: boolean;
  /** Pode ser contratado no plano. */
  disponivel: boolean;
}

/** Módulo da conta: situação no plano contratado. */
export interface ModuloConta extends ModuloCatalogo {
  /** Liberado hoje (incluso, contratado, sem custo ou até a data de fim). */
  ativo: boolean;
  /** ATIVO, ou SOLICITADO (aguarda o pagamento do plano); null = nunca teve. */
  situacao: 'ATIVO' | 'SOLICITADO' | null;
  cobrado: boolean | null;
  /** CONTRATADO, ADMIN (ADMIN_SISTEMA) ou LEGADO (já usava). */
  origem: 'CONTRATADO' | 'ADMIN' | 'LEGADO' | null;
  /** yyyy-MM-dd: cancelado, vale até esta data. */
  vigenteAte: string | null;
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
  modulos: ModuloCatalogo[];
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
  /** Plano pago com vencimento numa conta que nunca pagou: vencido, bloqueia telas. */
  emTeste?: boolean;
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
  /** Telas incluídas no plano contratado e nos módulos, menos as bloqueadas pelo teste vencido. */
  recursos: RecursosPlano;
  modulos: ModuloConta[];
  /** Cobrança mensal do plano contratado (R$): mensalidade + usuários extras + módulos cobrados. */
  cobranca: { plano: number; usuariosExtras: number; valorUsuariosExtras: number; valorModulos: number; total: number };
}

/** Assinatura da conta logada, cobrada pelo Asaas (GET/POST/DELETE /assinatura). */
export interface AssinaturaConta {
  conta: PlanoConta;
  /** Planos do tipo da conta, para comparar; valorMensal já inclui os usuários extras e os módulos que a conta paga. */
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
