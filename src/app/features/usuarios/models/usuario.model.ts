export type RoleUsuario = 'ADMIN_SISTEMA' | 'ADMIN' | 'VETERINARIO' | 'ATENDENTE' | 'CLIENTE';

export const ROLE_USUARIO_LABELS: Record<RoleUsuario, string> = {
  ADMIN_SISTEMA: 'Administrador do sistema',
  ADMIN: 'Administrador',
  VETERINARIO: 'Veterinário',
  ATENDENTE: 'Atendente',
  CLIENTE: 'Cliente',
};

/** Usuário como devolvido pela API (a senha nunca é retornada). */
export interface Usuario {
  id: number;
  login: string;
  nome: string;
  role: RoleUsuario;
  ativo: boolean;
  /** No autônomo é a clínica pessoal dele. */
  clinicaId: number | null;
  clinicaNome?: string | null;
  /** Veterinário autônomo (tem clínica pessoal). */
  autonomo?: boolean;
  /** Dados profissionais do autônomo (null se ainda não preenchidos). */
  veterinario?: DadosProfissionais | null;
  /** Outras clínicas em que o usuário também entra (além da principal, clinicaId). */
  acessos?: AcessoClinicaUsuario[];
}

/** Acesso adicional do usuário a outra clínica, com o perfil e a situação daquela clínica. */
export interface AcessoClinicaUsuario {
  clinicaId: number;
  clinicaNome: string;
  role: RoleUsuario;
  ativo: boolean;
}

/** Dados profissionais do veterinário autônomo. */
export interface DadosProfissionais {
  id?: number;
  cpf: string;
  crmv: string;
  telefone?: string | null;
  email?: string | null;
  especialidade?: string | null;
}

/** Corpo de POST/PUT. `password` vazio/omitido no PUT mantém a senha atual. */
export interface UsuarioPayload {
  login: string;
  nome: string;
  password?: string;
  role: RoleUsuario;
  ativo: boolean;
  /**
   * Chave obrigatória no POST (null = novo veterinário autônomo).
   * No PUT, se vier, muda a clínica (não vale para autônomo nem para virar autônomo).
   */
  clinicaId?: number | null;
  /** Obrigatório ao criar autônomo; no PUT do autônomo atualiza os dados profissionais. */
  veterinario?: Omit<DadosProfissionais, 'id'>;
  /** Aceita o usuário além dos incluídos no plano da clínica (cobrado à parte). */
  confirmarCobrancaExtra?: boolean;
}

export interface FiltroUsuarios {
  /** Busca em nome OU login. */
  q?: string;
  role?: RoleUsuario | '';
  ativo?: boolean | null;
  clinicaId?: number | null;
}
