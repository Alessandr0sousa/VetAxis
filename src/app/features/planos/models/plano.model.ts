export type CodigoPlano = 'FREEMIUM' | 'AUTONOMO' | 'CLINICA_ESSENCIAL' | 'CLINICA_PROFISSIONAL';

/** Plano do catálogo (GET /planos). maxPets null = sem limite. */
export interface PlanoCatalogo {
  codigo: CodigoPlano;
  rotulo: string;
  tipo: 'CLINICA' | 'AUTONOMO';
  /** Usuários incluídos (no autônomo é o limite; na clínica, além disso é cobrado à parte). */
  maxUsuarios: number;
  maxPets: number | null;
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
  limites: { usuarios: number; pets: number | null };
  uso: { usuarios: number; pets: number };
  /** Cobrança mensal do plano contratado (R$): mensalidade + usuários extras. */
  cobranca: { plano: number; usuariosExtras: number; valorUsuariosExtras: number; total: number };
}
