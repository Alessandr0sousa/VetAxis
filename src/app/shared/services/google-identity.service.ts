import { Injectable, NgZone, inject } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Parte da API do Google Identity Services usada aqui (https://developers.google.com/identity/gsi/web). */
interface GoogleAccountsId {
  initialize(config: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: 'popup'; locale?: string }): void;
  renderButton(elemento: HTMLElement, opcoes: Record<string, unknown>): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleAccountsId } };
  }
}

const SCRIPT = 'https://accounts.google.com/gsi/client';

/**
 * Botão "Continuar com o Google": carrega o script do Google uma vez e devolve o token de identidade
 * (credential) que a API confere em /login/google e /cadastro/google.
 */
@Injectable({ providedIn: 'root' })
export class GoogleIdentityService {
  private readonly zone = inject(NgZone);
  private carregando?: Promise<GoogleAccountsId>;

  readonly habilitado = !!environment.googleClientId;

  /** Desenha o botão no elemento; onCredential recebe o token a cada login. */
  async renderizarBotao(elemento: HTMLElement, onCredential: (credential: string) => void): Promise<void> {
    if (!this.habilitado) return;
    const id = await this.carregar();
    id.initialize({
      client_id: environment.googleClientId,
      ux_mode: 'popup',
      locale: 'pt-BR',
      callback: (r) => {
        if (r.credential) this.zone.run(() => onCredential(r.credential!));
      },
    });
    id.renderButton(elemento, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      logo_alignment: 'center',
      locale: 'pt-BR',
      width: Math.min(400, Math.max(200, elemento.clientWidth || 320)),
    });
  }

  private carregar(): Promise<GoogleAccountsId> {
    const pronto = window.google?.accounts?.id;
    if (pronto) return Promise.resolve(pronto);
    this.carregando ??= new Promise<GoogleAccountsId>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        const id = window.google?.accounts?.id;
        if (id) {
          resolve(id);
        } else {
          reject(new Error('Google Identity Services indisponível'));
        }
      };
      script.onerror = () => {
        this.carregando = undefined;
        reject(new Error('Não foi possível carregar o login do Google'));
      };
      document.head.appendChild(script);
    });
    return this.carregando;
  }
}
