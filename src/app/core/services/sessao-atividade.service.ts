import { DOCUMENT, Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AuthTokenService, UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { AutenticacaoService } from './autenticacao.service';

/** Sem nenhuma atividade por este tempo, a sessão é encerrada. */
export const INATIVIDADE_MS = 15 * 60 * 1000;
/** Faltando menos que isto para o token vencer, ele é renovado (se o usuário estiver ativo). */
const RENOVAR_ANTES_MS = 10 * 60 * 1000;
const VERIFICAR_A_CADA_MS = 15 * 1000;
/** Gravar a atividade no máximo uma vez a cada... (mousemove dispara muito). */
const REGISTRAR_A_CADA_MS = 5 * 1000;
/** Compartilhado entre as abas: atividade em qualquer aba mantém todas abertas. */
const CHAVE_ATIVIDADE = 'vetlume-ultima-atividade';
const EVENTOS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove', 'scroll'] as const;

/**
 * Sessão por inatividade: enquanto o usuário usa o sistema, o token é renovado antes de vencer
 * (POST /auth/renovar); depois de 15 minutos sem nenhuma atividade (em nenhuma aba), a sessão
 * é encerrada e todas as abas voltam para o login.
 */
@Injectable({ providedIn: 'root' })
export class SessaoAtividadeService {
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly document = inject(DOCUMENT);
  private readonly token = inject(AuthTokenService);
  private readonly perfil = inject(UserProfileService);
  private readonly auth = inject(AutenticacaoService);
  private readonly alert = inject(AlertService);

  private ultimoRegistro = 0;
  private renovando = false;
  private iniciado = false;

  iniciar(): void {
    if (!this.navegador || this.iniciado) return;
    this.iniciado = true;

    const registrar = () => this.registrarAtividade();
    for (const evento of EVENTOS) {
      this.document.addEventListener(evento, registrar, { passive: true, capture: true });
    }
    this.document.addEventListener('visibilitychange', () => {
      if (!this.document.hidden) this.verificar();
    });
    setInterval(() => this.verificar(), VERIFICAR_A_CADA_MS);
    this.verificar();
  }

  private registrarAtividade(): void {
    const agora = Date.now();
    if (agora - this.ultimoRegistro < REGISTRAR_A_CADA_MS) return;
    this.ultimoRegistro = agora;
    try {
      localStorage.setItem(CHAVE_ATIVIDADE, String(agora));
    } catch {
      /* armazenamento indisponível: vale só a atividade desta aba */
    }
  }

  private ultimaAtividade(): number {
    let compartilhada = 0;
    try {
      compartilhada = Number(localStorage.getItem(CHAVE_ATIVIDADE)) || 0;
    } catch {
      /* ignora */
    }
    return Math.max(compartilhada, this.ultimoRegistro);
  }

  private verificar(): void {
    const token = this.token.getToken();
    if (!token || !this.perfil.getUserProfile()) return;

    const ultima = this.ultimaAtividade();
    if (ultima > 0 && Date.now() - ultima >= INATIVIDADE_MS) {
      this.auth.logout();
      this.alert.info('Sua sessão foi encerrada após 15 minutos sem atividade. Entre de novo para continuar.', 'Sessão encerrada');
      return;
    }

    const exp = this.expiraEm(token);
    if (exp !== null && exp - Date.now() < RENOVAR_ANTES_MS) this.renovar();
  }

  private renovar(): void {
    if (this.renovando) return;
    this.renovando = true;
    this.auth.renovarSessao().subscribe({
      next: (r) => {
        this.renovando = false;
        this.token.setToken(r.token);
        if (r.clinicas) this.perfil.atualizarPerfil({ clinicas: r.clinicas });
      },
      // 401 (usuário ou acesso desativado): o interceptor já leva ao login.
      error: () => (this.renovando = false),
    });
  }

  /** Vencimento do token em ms (null se não der para ler). */
  private expiraEm(token: string): number | null {
    try {
      const exp = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp;
      return typeof exp === 'number' ? exp * 1000 : null;
    } catch {
      return null;
    }
  }
}
