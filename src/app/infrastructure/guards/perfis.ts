/** Grupos de perfis usados em rotas, menus e ações. */

/** Administra o sistema todo: clínicas e usuários de todas as clínicas. */
export const PERFIS_SISTEMA = ['ADMIN_SISTEMA'];

/** Pode tudo dentro da clínica (inclusive excluir registros). */
export const PERFIS_ADMIN = ['ADMIN', 'ADMIN_SISTEMA'];

/** Atende consultas, exames, cirurgias e vacinas: inicia, conclui e preenche os dados clínicos. */
export const PERFIS_ATENDIMENTO = ['ADMIN_SISTEMA', 'ADMIN', 'VETERINARIO'];

/** Equipe da clínica (todos menos CLIENTE). */
export const PERFIS_EQUIPE = ['ADMIN_SISTEMA', 'ADMIN', 'VETERINARIO', 'ATENDENTE'];
