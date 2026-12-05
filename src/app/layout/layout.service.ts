import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

/** Largura (px) abaixo da qual o menu lateral inicia recolhido e se comporta como overlay. */
export const BREAKPOINT_MOBILE = 800;

/** Estado compartilhado do layout (menu lateral). Fonte única de verdade para App, Navbar e Menu. */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  private readonly document = inject(DOCUMENT);

  readonly sidebarCollapsed = signal(this.isMobile());

  toggleSidebar(): void {
    this.sidebarCollapsed.update((v) => !v);
  }

  collapseSidebar(): void {
    this.sidebarCollapsed.set(true);
  }

  isMobile(): boolean {
    const largura = this.document?.defaultView?.innerWidth ?? 1024;
    return largura < BREAKPOINT_MOBILE;
  }
}
