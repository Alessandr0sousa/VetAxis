import { Routes } from '@angular/router';
import {
  PERFIS_EQUIPE,
  PERFIS_SISTEMA,
  authGuard,
  autonomoGuard,
  loginRedirectGuard,
  planoGuard,
  roleGuard,
} from '@infrastructure/guards';

/** Rota "em breve" para módulos planejados; `roles` restringe o acesso (roleGuard). */
const emConstrucao = (path: string, titulo: string, icone: string, roles?: string[]) => ({
  path,
  title: titulo,
  data: { titulo, icone, ...(roles ? { roles } : {}) },
  ...(roles ? { canActivate: [roleGuard] } : {}),
  loadComponent: () =>
    import('./components/shared/em-construcao/em-construcao').then((m) => m.EmConstrucao),
});

export const routes: Routes = [
  {
    path: 'login',
    title: 'Login',
    canActivate: [loginRedirectGuard],
    loadComponent: () => import('./components/login/login-page').then((m) => m.LoginPage),
  },
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: '',
    // O autônomo só acessa o Estoque (autonomoGuard redireciona o resto).
    canActivateChild: [authGuard, autonomoGuard],
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard',
        loadComponent: () => import('./components/dashboard/dashboard').then((m) => m.Dashboard),
      },

      // Cadastros
      {
        path: 'clientes',
        title: 'Clientes',
        loadComponent: () => import('./components/clientes/clientes').then((m) => m.Clientes),
      },
      {
        path: 'pets',
        title: 'Pets',
        loadComponent: () => import('./components/pets/pets').then((m) => m.Pets),
      },
      {
        path: 'pets/:id/historico',
        title: 'Histórico do pet',
        canActivate: [planoGuard('historicoPet')],
        loadComponent: () =>
          import('./components/pets/pet-historico/pet-historico').then((m) => m.PetHistoricoPage),
      },
      {
        path: 'veterinarios',
        title: 'Veterinários',
        loadComponent: () =>
          import('./components/veterinarios/veterinarios').then((m) => m.Veterinarios),
      },
      {
        path: 'funcionarios',
        title: 'Funcionários',
        loadComponent: () =>
          import('./components/funcionarios/funcionarios').then((m) => m.Funcionarios),
      },
      {
        path: 'servicos',
        title: 'Serviços',
        loadComponent: () => import('./components/servicos/servicos').then((m) => m.Servicos),
      },

      // Agenda e atendimentos
      {
        path: 'agenda',
        title: 'Agenda',
        loadComponent: () => import('./components/agenda/agenda').then((m) => m.Agenda),
      },
      {
        path: 'consultas',
        title: 'Consultas',
        loadComponent: () => import('./components/consultas/consultas').then((m) => m.Consultas),
      },
      {
        path: 'agenda/cirurgias',
        title: 'Cirurgias',
        loadComponent: () =>
          import('./components/agenda/cirurgias/cirurgias').then((m) => m.Cirurgias),
      },
      {
        path: 'agenda/exames',
        title: 'Exames',
        canActivate: [planoGuard('exames')],
        loadComponent: () => import('./components/agenda/exames/exames').then((m) => m.Exames),
      },
      {
        path: 'agenda/vacinas',
        title: 'Vacinas',
        canActivate: [planoGuard('vacinas')],
        loadComponent: () => import('./components/agenda/vacinas/vacinas').then((m) => m.Vacinas),
      },
      {
        path: 'agenda/servicos',
        title: 'Serviços agendados',
        loadComponent: () =>
          import('./components/agenda/servicos/servicos').then((m) => m.AgendaServicos),
      },
      {
        path: 'internacoes',
        title: 'Internações',
        loadComponent: () => import('./components/internacao/internacao').then((m) => m.Internacao),
      },
      { path: 'internacao', redirectTo: 'internacoes', pathMatch: 'full' },

      // Meu plano: comparar e mudar de plano pelo Asaas (autônomo e ADMIN da clínica)
      {
        path: 'meu-plano',
        title: 'Meu plano',
        canActivate: [roleGuard],
        data: { roles: ['ADMIN'] },
        loadComponent: () => import('./components/meu-plano/meu-plano').then((m) => m.MeuPlano),
      },

      // Escala (menu principal)
      {
        path: 'escala',
        title: 'Escala de veterinários',
        canActivate: [roleGuard],
        data: { roles: PERFIS_EQUIPE },
        loadComponent: () =>
          import('./components/configuracoes/veterinarios-config/veterinarios-config').then(
            (m) => m.VeterinariosConfig,
          ),
      },
      { path: 'configuracoes/escala', redirectTo: 'escala', pathMatch: 'full' },
      { path: 'configuracoes/escala/veterinarios', redirectTo: 'escala', pathMatch: 'full' },

      // Configurações (somente administrador do sistema)
      {
        path: 'configuracoes/clinicas',
        title: 'Clínicas',
        canActivate: [roleGuard],
        data: { roles: PERFIS_SISTEMA },
        loadComponent: () =>
          import('./components/configuracoes/clinicas/clinicas').then((m) => m.Clinicas),
      },
      // Perfis de acesso: cadastro de usuários com perfil e clínica (ou autônomo)
      {
        path: 'configuracoes/perfis',
        title: 'Perfis de acesso',
        canActivate: [roleGuard],
        data: { roles: PERFIS_SISTEMA },
        loadComponent: () =>
          import('./components/configuracoes/usuarios/usuarios').then((m) => m.Usuarios),
      },
      {
        path: 'configuracoes/planos',
        title: 'Planos',
        canActivate: [roleGuard],
        data: { roles: PERFIS_SISTEMA },
        loadComponent: () =>
          import('./components/configuracoes/planos/planos').then((m) => m.Planos),
      },
      { path: 'configuracoes/usuarios', redirectTo: 'configuracoes/perfis', pathMatch: 'full' },

      // Módulos planejados (Financeiro: só ADMIN_SISTEMA enquanto não tiver conteúdo)
      emConstrucao('financeiro/faturamento', 'Faturamento', 'fa-solid fa-file-invoice-dollar', PERFIS_SISTEMA),
      emConstrucao('financeiro/despesas', 'Despesas', 'fa-solid fa-credit-card', PERFIS_SISTEMA),
      emConstrucao('financeiro/comissoes', 'Comissões', 'fa-solid fa-hand-holding-dollar', PERFIS_SISTEMA),
      emConstrucao('financeiro/relatorios', 'Relatórios', 'fa-solid fa-chart-pie', PERFIS_SISTEMA),

      // Estoque (equipe da clínica e veterinário autônomo)
      {
        path: 'estoque/medicamentos',
        title: 'Medicamentos',
        data: { tipo: 'medicamentos' },
        loadComponent: () => import('./components/estoque/estoque').then((m) => m.Estoque),
      },
      {
        path: 'estoque/produtos',
        title: 'Produtos',
        data: { tipo: 'produtos' },
        loadComponent: () => import('./components/estoque/estoque').then((m) => m.Estoque),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
