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
  /** Tela que depende do plano da conta (some quando o plano não a inclui, ex.: Freemium). */
  recurso?: 'exames' | 'vacinas' | 'historicoPet' | 'financeiro';
}
