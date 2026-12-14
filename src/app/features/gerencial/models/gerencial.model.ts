/** Área gerencial do sistema (somente ADMIN_SISTEMA). */

export interface ResumoGerencial {
  contas: { total: number; ativas: number; clinicas: number; autonomos: number; novas30: number; pagantes: number };
  porPlano: { plano: string; rotulo: string; contas: number }[];
  usuarios: { ativos: number; acessaram30: number };
  acessos: { hoje: number; semana: number; falhasSemana: number };
  pagamentos: { recebidoMes: number; aguardando: number; vencidos: number; valorVencido: number };
  meses: { mes: string; cadastros: number; recebido: number }[];
}

export interface RegistroAcesso {
  id: number;
  dataHora: string;
  login: string;
  usuario: string | null;
  perfil: string | null;
  clinica: string | null;
  metodo: 'SENHA' | 'GOOGLE';
  sucesso: boolean;
  ip: string | null;
  navegador: string | null;
}

export interface PaginaAcessos {
  itens: RegistroAcesso[];
  total: number;
  pagina: number;
  porPagina: number;
}

export interface ContaCadastrada {
  clinicaId: number;
  nome: string;
  tipo: 'CLINICA' | 'AUTONOMO';
  ativo: boolean;
  cadastradoEm: string | null;
  plano: string;
  planoRotulo: string;
  vencimento: string | null;
  vencido: boolean;
  /** Paga um plano pelo Asaas e está em dia: não recebe plano concedido. */
  assinante: boolean;
  responsavel: string | null;
  email: string | null;
  telefone: string | null;
  cidade: string | null;
  viaGoogle: boolean;
  usuarios: number;
  pets: number;
  ultimoAcesso: string | null;
}

export interface PagamentoAssinatura {
  id: number;
  clinicaId: number;
  conta: string | null;
  tipo: string | null;
  plano: string | null;
  valor: number;
  forma: string | null;
  formaRotulo: string | null;
  status: string;
  statusRotulo: string;
  pago: boolean;
  vencimento: string | null;
  pagoEm: string | null;
  faturaUrl: string | null;
}

export interface ListaPagamentos {
  itens: PagamentoAssinatura[];
  totais: { recebido: number; aguardando: number; vencido: number };
}

export interface ConexaoExterna {
  ok: boolean;
  mensagem: string;
  configurado: boolean;
}

export interface Conexoes {
  google: ConexaoExterna & { clientId: string | null; contasVinculadas: number; logins30: number; ultimoLogin: string | null };
  asaas: ConexaoExterna & { ambiente: string; webhookConfigurado: boolean; assinaturasAtivas: number; ultimaCobranca: string | null };
}

/** Filtros das listas (datas em yyyy-MM-dd). */
export interface FiltrosGerencial {
  de?: string;
  ate?: string;
  busca?: string;
  situacao?: string;
  tipo?: string;
  status?: string;
  pagina?: number;
}
