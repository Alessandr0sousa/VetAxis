import type { ClinicaAcesso } from './auth-response.model';

export interface UserProfile {
  /** Ausente em sessões salvas antes do backend enviar o id. */
  id?: number;
  nome: string;
  login: string;
  role: string;
  /** No autônomo é a clínica pessoal dele. */
  clinicaId: number;
  clinicaNome: string | null;
  /** Veterinário autônomo: ADMIN da clínica pessoal, sem veterinários/funcionários/cirurgias/internações. */
  autonomo?: boolean;
  /** Cadastro profissional do autônomo; só é atualizado no próximo login. */
  veterinarioId?: number | null;
  /** Data URL do logo da clínica (ou null). */
  clinicaLogo: string | null;
  /** Clínicas que o usuário pode abrir (troca pelo menu do usuário). */
  clinicas?: ClinicaAcesso[];
  /** Entrou pelo Google (pode nem ter uma senha para trocar). */
  google?: boolean;
  /** Entrou com a senha dada por outra pessoa: só a tela Alterar senha fica disponível. */
  trocarSenha?: boolean;
}
