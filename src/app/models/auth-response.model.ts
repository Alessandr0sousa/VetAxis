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
