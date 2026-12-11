import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { UserProfile } from '../../models/user-profile.model';
import { AuthTokenService } from './auth-token.service';
import { UserProfileService } from './user-profile.service';

type Mensagem =
  | { tipo: 'pedir' }
  | { tipo: 'sessao'; token: string; perfil: UserProfile }
  | { tipo: 'sair' };

/** Quanto a aba nova espera por uma resposta das outras abas antes de seguir sem sessão. */
const ESPERA_MS = 400;

/**
 * Compartilha o login entre as abas abertas do VetAxis (BroadcastChannel).
 *
 * A sessão fica no sessionStorage, que é de cada aba: sem isto, toda aba nova (link aberto em
 * outra aba, URL colada, nova janela) cai no login. Ao abrir, a aba sem sessão pede às outras;
 * uma aba logada responde com o token e o perfil. Ao sair, todas as abas saem juntas.
 * Fechadas todas as abas, a sessão acaba, como antes.
 */
@Injectable({ providedIn: 'root' })
export class SessaoCompartilhadaService {
  private readonly token = inject(AuthTokenService);
  private readonly perfil = inject(UserProfileService);
  private readonly router = inject(Router);
  private readonly canal: BroadcastChannel | null =
    isPlatformBrowser(inject(PLATFORM_ID)) && typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel('vetlume-sessao')
      : null;

  /** Roda antes da navegação inicial: busca a sessão nas outras abas, se esta não tiver. */
  iniciar(): Promise<void> {
    const canal = this.canal;
    if (!canal) return Promise.resolve();

    canal.addEventListener('message', (e: MessageEvent<Mensagem>) => this.responder(e.data));

    if (this.logada()) return Promise.resolve();

    return new Promise<void>((resolve) => {
      const fim = setTimeout(concluir, ESPERA_MS);
      function concluir(): void {
        clearTimeout(fim);
        canal!.removeEventListener('message', receber);
        resolve();
      }
      const receber = (e: MessageEvent<Mensagem>) => {
        if (e.data?.tipo !== 'sessao' || this.logada()) return;
        this.perfil.setUserProfile(e.data.perfil);
        this.token.setToken(e.data.token);
        concluir();
      };
      canal.addEventListener('message', receber);
      canal.postMessage({ tipo: 'pedir' } satisfies Mensagem);
    });
  }

  /** Avisa as outras abas que o usuário saiu. */
  sair(): void {
    this.canal?.postMessage({ tipo: 'sair' } satisfies Mensagem);
  }

  private responder(msg: Mensagem | undefined): void {
    if (msg?.tipo === 'pedir' && this.logada()) {
      this.canal?.postMessage({
        tipo: 'sessao',
        token: this.token.getToken()!,
        perfil: this.perfil.getUserProfile()!,
      } satisfies Mensagem);
    } else if (msg?.tipo === 'sair' && this.token.getToken()) {
      this.token.clearToken();
      this.perfil.clearUserProfile();
      void this.router.navigate(['/login'], { replaceUrl: true });
    }
  }

  private logada(): boolean {
    return this.token.isTokenValid() && this.perfil.isProfileValid();
  }
}
