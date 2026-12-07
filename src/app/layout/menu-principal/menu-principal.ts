import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import menuData from '../../../assets/menu.json';
import { version } from '../../../../package.json';
import { MenuItem } from '../../components/models/menu-item';
import { UserProfileService } from '@infrastructure/storage';
import { RecursosDoPlanoService } from '@features/planos';
import { LayoutService } from '../layout.service';

@Component({
  selector: 'app-menu-principal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './menu-principal.html',
  styleUrls: ['./menu-principal.scss'],
  host: {
    '(window:resize)': 'onResize()',
    '(document:click)': 'clickOutside($event)',
  },
})
export class MenuPrincipal {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly router = inject(Router);
  readonly layout = inject(LayoutService);
  /** Versão do frontend (package.json), exibida no rodapé do menu. */
  readonly versao = version;

  private readonly perfil = inject(UserProfileService);
  private readonly autonomo = this.perfil.ehAutonomo();
  private readonly plano = inject(RecursosDoPlanoService);
  /** Itens do menu para o perfil e o plano da conta (o Freemium não tem exames e vacinas). */
  readonly itens = computed(() => this.filtrarPorPerfil((menuData as { items: MenuItem[] }).items));
  readonly expandidos = signal<Set<string>>(new Set());
  private readonly urlAtual = signal(this.router.url);

  constructor() {
    this.plano.carregar().pipe(takeUntilDestroyed()).subscribe();
    this.expandirGrupoAtivo(this.router.url);

    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((e) => {
        this.urlAtual.set(e.urlAfterRedirects);
        this.expandirGrupoAtivo(e.urlAfterRedirects);
        if (this.layout.isMobile()) {
          this.layout.collapseSidebar();
        }
      });
  }

  alternarGrupo(label: string): void {
    // Com o menu recolhido, clicar num grupo expande o menu e abre o grupo.
    if (this.layout.sidebarCollapsed()) {
      this.layout.toggleSidebar();
      this.expandidos.update((s) => new Set(s).add(label));
      return;
    }

    this.expandidos.update((s) => {
      const novo = new Set(s);
      novo.has(label) ? novo.delete(label) : novo.add(label);
      return novo;
    });
  }

  estaExpandido(label: string): boolean {
    return this.expandidos().has(label);
  }

  grupoAtivo(item: MenuItem): boolean {
    return !!item.children?.some((c) => c.routerLink && this.urlAtual().startsWith(c.routerLink.join('/')));
  }

  onResize(): void {
    if (this.layout.isMobile() && !this.layout.sidebarCollapsed()) {
      this.layout.collapseSidebar();
    }
  }

  clickOutside(event: Event): void {
    if (!this.layout.isMobile() || this.layout.sidebarCollapsed()) return;
    const alvo = event.target as HTMLElement | null;
    // Ignora cliques no próprio menu e no botão de alternância da navbar.
    if (!this.el.nativeElement.contains(alvo) && !alvo?.closest?.('.topbar-toggle')) {
      this.layout.collapseSidebar();
    }
  }

  /** Remove itens restritos a outros perfis, ocultos do autônomo ou fora do plano, e grupos que ficaram vazios. */
  private filtrarPorPerfil(itens: MenuItem[]): MenuItem[] {
    return itens
      .filter((i) => !(this.autonomo && i.ocultoAutonomo))
      .filter((i) => !i.recurso || this.plano.recursos()[i.recurso])
      .filter((i) => !i.roles?.length || this.perfil.possuiPerfil(i.roles))
      .map((i) => (i.children ? { ...i, children: this.filtrarPorPerfil(i.children) } : i))
      .filter((i) => !i.children || i.children.length > 0);
  }

  private expandirGrupoAtivo(url: string): void {
    const grupo = this.itens().find((i) => i.children?.some((c) => c.routerLink && url.startsWith(c.routerLink.join('/'))));
    if (grupo && !this.expandidos().has(grupo.label)) {
      this.expandidos.update((s) => new Set(s).add(grupo.label));
    }
  }
}
