import { RecursosPlano } from '@features/planos';

export interface MenuItem {
  label: string;
  icon: string;
  routerLink?: string[];
  children?: MenuItem[];
  /** Funcionalidade planejada, ainda não disponível. */
  emBreve?: boolean;
  /** Perfis que podem ver o item; ausente = todos. */
  roles?: string[];
  /** Esconde o item do veterinário autônomo. */
  ocultoAutonomo?: boolean;
  /** Tela que depende do plano ou dos módulos da conta (some quando não estão incluídos, ex.: Freemium). */
  recurso?: keyof RecursosPlano;
}
