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
