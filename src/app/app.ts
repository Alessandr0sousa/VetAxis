import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthTokenService, NavigationStateService, UserProfileService } from '@infrastructure/storage';
import { LayoutService } from './layout/layout.service';
import { MenuPrincipal } from './layout/menu-principal/menu-principal';
import { Navbar } from './layout/navbar/navbar';
import { HistoricoModal } from './components/shared/historico-modal/historico-modal';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MenuPrincipal, Navbar, HistoricoModal],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly tokenService = inject(AuthTokenService);
  private readonly perfil = inject(UserProfileService);
  private readonly navState = inject(NavigationStateService);
  private readonly router = inject(Router);
  readonly layout = inject(LayoutService);

  /** Evita renderizar antes de o token/perfil serem lidos do sessionStorage (no navegador). */
  readonly ready = signal(false);
  /** Sem barra nem menu no login e enquanto a troca de senha estiver pendente. */
  readonly showLayout = computed(() => this.tokenService.isAuthenticated() && !this.perfil.getUserProfile()?.trocarSenha);

  constructor() {
    afterNextRender(() => {
      this.ready.set(true);
      if (this.tokenService.isAuthenticated() && this.router.url === '/login') {
        void this.router.navigateByUrl('/dashboard');
      }
    });

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((event) => this.navState.setLastRoute(event.urlAfterRedirects));
  }
}
