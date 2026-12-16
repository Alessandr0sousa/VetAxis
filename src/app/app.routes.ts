import { Routes } from '@angular/router';
import {
  PERFIS_EQUIPE,
  PERFIS_SISTEMA,
  authGuard,
  autonomoGuard,
  loginRedirectGuard,
  planoGuard,
  roleGuard,
  trocaSenhaGuard,
} from '@infrastructure/guards';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Login',
    canActivate: [loginRedirectGuard],
    loadComponent: () => import('./components/login/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'cadastro',
    title: 'Criar conta',
    canActivate: [loginRedirectGuard],
    loadComponent: () => import('./components/cadastro/cadastro-google').then((m) => m.CadastroGooglePage),
  },
  // Páginas públicas (sem login): links da tela de consentimento do Google.
  {
    path: 'privacidade',
    title: 'Política de Privacidade',
    loadComponent: () => import('./components/legal/privacidade').then((m) => m.PrivacidadePage),
  },
  {
    path: 'termos',
    title: 'Termos de Uso',
    loadComponent: () => import('./components/legal/termos').then((m) => m.TermosPage),
  },
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: '',
    // O autônomo só acessa o Estoque (autonomoGuard redireciona o resto).
    canActivateChild: [authGuard, trocaSenhaGuard, autonomoGuard],
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard',
        loadComponent: () => import('./components/dashboard/dashboard').then((m) => m.Dashboard),
      },
      // Minha conta: única tela aberta enquanto a troca de senha estiver pendente
      {
        path: 'alterar-senha',
        title: 'Alterar senha',
        loadComponent: () => import('./components/alterar-senha/alterar-senha').then((m) => m.AlterarSenha),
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
        path: 'clientes/:id/historico',
        title: 'Histórico do cliente',
        canActivate: [planoGuard('historicoPet')],
        loadComponent: () =>
          import('./components/clientes/cliente-historico/cliente-historico').then((m) => m.ClienteHistoricoPage),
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
        path: 'internacoes/mapa',
        title: 'Mapa de execução',
        canActivate: [planoGuard('internacaoLeitura')],
        loadComponent: () =>
          import('./components/internacao/internacao-mapa/internacao-mapa').then((m) => m.InternacaoMapa),
      },
      {
        path: 'internacoes',
        title: 'Internações',
        canActivate: [planoGuard('internacaoLeitura')],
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
        title: 'Escala da equipe',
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
      // Área gerencial do sistema: acessos, cadastros, pagamentos e conexões (Google e Asaas)
      {
        path: 'gerencial',
        title: 'Gerencial',
        canActivate: [roleGuard],
        data: { roles: PERFIS_SISTEMA },
        loadComponent: () => import('./components/gerencial/gerencial').then((m) => m.Gerencial),
      },

      // Orçamentos: toda a equipe, em todos os planos (no Freemium, até 5 por mês)
      {
        path: 'orcamentos',
        title: 'Orçamentos',
        canActivate: [roleGuard],
        data: { roles: ['ADMIN_SISTEMA', 'ADMIN', 'VETERINARIO', 'ATENDENTE'] },
        loadComponent: () => import('./components/orcamentos/orcamentos').then((m) => m.Orcamentos),
      },

      // Módulos planejados (Financeiro: só ADMIN_SISTEMA enquanto não tiver conteúdo)
      // Financeiro (fora do Freemium): ADMIN e autônomo; o atendente só usa o Faturamento (recebimentos)
      {
        path: 'financeiro/faturamento',
        title: 'Faturamento',
        canActivate: [roleGuard, planoGuard('financeiro')],
        data: { roles: ['ADMIN_SISTEMA', 'ADMIN', 'ATENDENTE'] },
        loadComponent: () => import('./components/financeiro/faturamento/faturamento').then((m) => m.FinanceiroFaturamento),
      },
      {
        path: 'financeiro/notas-fiscais',
        title: 'Notas fiscais',
        canActivate: [roleGuard, planoGuard('financeiro'), planoGuard('fiscal')],
        data: { roles: ['ADMIN_SISTEMA', 'ADMIN', 'ATENDENTE'] },
        loadComponent: () => import('./components/financeiro/notas-fiscais/notas-fiscais').then((m) => m.FinanceiroNotasFiscais),
      },
      {
        path: 'financeiro/despesas',
        title: 'Despesas',
        canActivate: [roleGuard, planoGuard('financeiro')],
        data: { roles: ['ADMIN_SISTEMA', 'ADMIN'] },
        loadComponent: () => import('./components/financeiro/despesas/despesas').then((m) => m.FinanceiroDespesas),
      },
      {
        path: 'financeiro/relatorios',
        title: 'Relatório de caixa',
        canActivate: [roleGuard, planoGuard('financeiro')],
        data: { roles: ['ADMIN_SISTEMA', 'ADMIN'] },
        loadComponent: () => import('./components/financeiro/relatorio/relatorio').then((m) => m.FinanceiroRelatorio),
      },
      {
        path: 'financeiro/precos',
        title: 'Tabela de preços',
        canActivate: [roleGuard, planoGuard('financeiro')],
        data: { roles: ['ADMIN_SISTEMA', 'ADMIN'] },
        loadComponent: () => import('./components/financeiro/precos/precos').then((m) => m.FinanceiroPrecos),
      },
      {
        path: 'financeiro/comissoes',
        title: 'Comissões',
        canActivate: [roleGuard, planoGuard('financeiro')],
        data: { roles: ['ADMIN_SISTEMA', 'ADMIN', 'VETERINARIO'] },
        loadComponent: () => import('./components/financeiro/comissoes/comissoes').then((m) => m.FinanceiroComissoes),
      },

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
