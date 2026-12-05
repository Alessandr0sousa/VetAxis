export interface EnderecoClinica {
  logradouro?: string | null;
  numero?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  cep?: string | null;
}

/** Admin criado junto com a clínica (só vem na resposta do POST; nos GETs é null). */
export interface AdminClinica {
  id: number;
  login: string;
  nome: string;
  role: string;
  ativo: boolean;
  clinicaId: number;
  clinicaNome: string;
}

export interface Clinica {
  id: number;
  nome: string;
  cnpj: string;
  telefone?: string | null;
  email?: string | null;
  logo?: string | null;
  endereco?: EnderecoClinica | null;
  ativo: boolean;
  admin?: AdminClinica | null;
}

/** POST /clinicas: cria a clínica e o ADMIN dela. */
export interface ClinicaCriacaoPayload {
  nome: string;
  cnpj: string;
  telefone?: string;
  email?: string;
  endereco?: EnderecoClinica;
  admin: { nome: string; login: string; password: string };
}

/** PUT /clinicas/{id}. */
export interface ClinicaAtualizacaoPayload {
  nome: string;
  cnpj: string;
  telefone?: string;
  email?: string;
  endereco?: EnderecoClinica;
  ativo: boolean;
}
