/** Clínica que o usuário pode abrir (um login, várias clínicas). */
export interface ClinicaAcesso {
  id: number;
  nome: string;
  role: string;
  /** Conta pessoal de veterinário autônomo. */
  autonomo: boolean;
  logo: string | null;
}

export interface AuthResponse {
  token: string;
  /** Id do usuário (backends mais antigos não enviam). */
  id?: number;
  nome: string;
  login: string;
  role: string;
  /** No autônomo é a clínica pessoal dele. */
  clinicaId: number;
  clinicaNome: string | null;
  clinicaLogo: string | null;
  /** Veterinário autônomo (clínica pessoal). */
  autonomo?: boolean;
  /** Cadastro profissional do autônomo (null se ainda não tem CPF/CRMV). */
  veterinarioId?: number | null;
  /** Todas as clínicas que o usuário pode abrir (a atual inclusa). */
  clinicas?: ClinicaAcesso[];
  /** Entrou pelo Google (pode nem ter uma senha para trocar). */
  google?: boolean;
  /** Entrou com a senha dada por outra pessoa: só a tela Alterar senha fica disponível. */
  trocarSenha?: boolean;
}

/** POST /login/google: sessão aberta ou, sem conta, os dados para o cadastro. */
export type GoogleLoginResponse =
  | ({ cadastroNecessario: false } & AuthResponse)
  | { cadastroNecessario: true; nome: string; email: string };

/** POST /cadastro/google */
export interface CadastroGooglePayload {
  credential: string;
  tipo: 'CLINICA' | 'AUTONOMO';
  nome: string;
  nomeClinica?: string;
  cnpj?: string;
  telefone?: string;
  cpf?: string;
  crmv?: string;
  especialidade?: string;
}
