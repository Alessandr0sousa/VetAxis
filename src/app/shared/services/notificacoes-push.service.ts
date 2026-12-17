import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

/**
 * Situação das notificações push neste aparelho:
 * - indisponivel: navegador sem push, app em localhost (sem service worker) ou push desligado na API;
 * - instalar: iPhone/iPad fora do app instalado (lá o push só funciona pela Tela de Início);
 * - bloqueado: o usuário negou a permissão (só volta pelas configurações do navegador);
 * - desativado: pode ativar; ativado: este aparelho recebe.
 */
export type SituacaoPush = 'carregando' | 'indisponivel' | 'instalar' | 'bloqueado' | 'desativado' | 'ativado';

/**
 * Notificações push no celular do veterinário autônomo (lembretes 48h e 24h antes dos agendamentos e
 * aviso diário de vencimento do plano). A inscrição fica no aparelho mesmo depois de sair do sistema
 * (a sessão cai sozinha após 15 minutos sem uso); só "Desativar" desliga.
 */
@Injectable({ providedIn: 'root' })
export class NotificacoesPushService {
  private readonly http = inject(HttpClient);
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly url = `${environment.apiUrl}/push`;

  readonly situacao = signal<SituacaoPush>('carregando');
  private chave: string | null = null;

  /** Confere a situação e, se já ativado, reenvia a inscrição (ela passa para o usuário logado). */
  async carregar(): Promise<void> {
    if (!this.suportado()) return this.situacao.set(this.ios() && !this.instalado() ? 'instalar' : 'indisponivel');
    try {
      this.chave = (await firstValueFrom(this.http.get<{ chave: string | null }>(`${this.url}/chave`))).chave;
    } catch {
      this.chave = null;
    }
    const registro = await navigator.serviceWorker.getRegistration();
    if (!this.chave || !registro) return this.situacao.set('indisponivel');
    if (Notification.permission === 'denied') return this.situacao.set('bloqueado');

    const inscricao = await registro.pushManager.getSubscription();
    if (inscricao && Notification.permission === 'granted') {
      await this.enviar(inscricao).catch(() => undefined);
      return this.situacao.set('ativado');
    }
    this.situacao.set('desativado');
  }

  /** Pede a permissão e inscreve o aparelho. Devolve false se o usuário recusou. */
  async ativar(): Promise<boolean> {
    if (!this.chave) return false;
    const permissao = await Notification.requestPermission();
    if (permissao !== 'granted') {
      this.situacao.set(permissao === 'denied' ? 'bloqueado' : 'desativado');
      return false;
    }
    const registro = await navigator.serviceWorker.ready;
    const inscricao = (await registro.pushManager.getSubscription())
      ?? (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: NotificacoesPushService.bytes(this.chave) }));
    await this.enviar(inscricao);
    this.situacao.set('ativado');
    return true;
  }

  async desativar(): Promise<void> {
    const inscricao = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (inscricao) {
      await firstValueFrom(this.http.delete(`${this.url}/inscricao`, { body: { endpoint: inscricao.endpoint } })).catch(() => undefined);
      await inscricao.unsubscribe();
    }
    this.situacao.set('desativado');
  }

  private enviar(inscricao: PushSubscription): Promise<unknown> {
    return firstValueFrom(this.http.post(`${this.url}/inscricao`, inscricao.toJSON()));
  }

  private suportado(): boolean {
    return this.navegador && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }

  private instalado(): boolean {
    return window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  }

  private ios(): boolean {
    const ua = navigator.userAgent;
    return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  }

  /** Chave VAPID em base64url para os bytes que o navegador espera. */
  static bytes(base64url: string): Uint8Array<ArrayBuffer> {
    const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
    const texto = atob(base64);
    const bytes = new Uint8Array(new ArrayBuffer(texto.length));
    for (let i = 0; i < texto.length; i++) bytes[i] = texto.charCodeAt(i);
    return bytes;
  }
}
