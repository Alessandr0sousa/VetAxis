import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AlertService } from './alert.service';

/** Evento "beforeinstallprompt" (Chrome/Edge/Android), capturado no index.html. */
interface PedidoInstalacao extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type JanelaVetAxis = Window & { __vetaxisInstalar?: PedidoInstalacao | null };

/**
 * Instalação do VetAxis como aplicativo (PWA).
 * - Android/Chrome/Edge: usa o pedido de instalação do navegador.
 * - iPhone/iPad (Safari não tem esse pedido): mostra como adicionar à Tela de Início.
 * Some quando o app já está instalado (aberto em modo standalone).
 */
@Injectable({ providedIn: 'root' })
export class InstalacaoAppService {
  private readonly alert = inject(AlertService);
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));

  /** Há como instalar agora (botão "Instalar app" visível). */
  readonly disponivel = signal(false);

  constructor() {
    if (!this.navegador) return;
    const janela = window as JanelaVetAxis;
    const atualizar = () => this.disponivel.set(!this.instalado() && (!!janela.__vetaxisInstalar || this.ios()));
    atualizar();
    window.addEventListener('vetaxis:instalacao-disponivel', atualizar);
    window.addEventListener('appinstalled', () => {
      janela.__vetaxisInstalar = null;
      this.disponivel.set(false);
    });
  }

  async instalar(): Promise<void> {
    const janela = window as JanelaVetAxis;
    const pedido = janela.__vetaxisInstalar;
    if (pedido) {
      await pedido.prompt();
      const { outcome } = await pedido.userChoice;
      janela.__vetaxisInstalar = null;
      this.disponivel.set(false);
      if (outcome === 'accepted') this.alert.success('O VetAxis foi instalado no seu aparelho.');
      return;
    }
    if (this.ios()) {
      this.alert.info(
        'No Safari, toque no botão Compartilhar (quadrado com a seta para cima) e escolha "Adicionar à Tela de Início".',
        'Instalar o VetAxis',
      );
    }
  }

  private instalado(): boolean {
    return window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  }

  private ios(): boolean {
    const ua = navigator.userAgent;
    return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  }
}
