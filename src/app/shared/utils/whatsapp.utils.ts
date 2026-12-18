import { Observable } from 'rxjs';

/** Tempo para o WhatsApp Desktop assumir o foco; sem isso, considera que ele não está instalado. */
const ESPERA_APP_MS = 1800;

/** Endereços do aplicativo (whatsapp://) e do WhatsApp Web para o link https://wa.me/<telefone>?text=... da API. */
export function linksWhatsapp(url: string): { app: string; web: string } | null {
  let link: URL;
  try {
    link = new URL(url);
  } catch {
    return null;
  }
  if (link.hostname !== 'wa.me' && link.hostname !== 'api.whatsapp.com') return null;
  const telefone = (link.hostname === 'wa.me' ? link.pathname.replace(/\D/g, '') : (link.searchParams.get('phone') ?? '').replace(/\D/g, ''));
  const params = new URLSearchParams();
  if (telefone) params.set('phone', telefone);
  const texto = link.searchParams.get('text');
  if (texto) params.set('text', texto);
  const query = params.toString().replace(/\+/g, '%20');
  return { app: `whatsapp://send?${query}`, web: `https://web.whatsapp.com/send?${query}` };
}

/** Navegação para o endereço do aplicativo (separada para os testes não saírem da página). */
export const navegacaoWhatsapp = { ir: (url: string): void => { window.location.href = url; } };

/** Celular ou tablet: lá o link wa.me já abre o aplicativo. */
export function ehCelular(userAgent = navigator.userAgent, toques = navigator.maxTouchPoints): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent) || (userAgent.includes('Macintosh') && toques > 1);
}

/**
 * Abre o WhatsApp com a mensagem montada pela API.
 * - Celular: abre o link wa.me (a aba é aberta já no clique, para o navegador não bloquear), como antes.
 * - Computador: abre direto o WhatsApp Desktop (whatsapp://). Se em ESPERA_APP_MS o Vetlume não perder o
 *   foco (aplicativo não instalado), abre o WhatsApp Web; com a nova aba bloqueada, chama semApp para o
 *   usuário abrir com um clique.
 */
export function abrirWhatsapp<T extends { url: string }>(
  resposta: Observable<T>,
  opcoes: {
    aoFalhar: (err: { error?: { message?: string } }) => void;
    semApp: (web: string) => void;
    aoAbrir?: (r: T) => void;
  },
): void {
  const celular = ehCelular();
  const janela = celular ? window.open('', '_blank') : null;
  resposta.subscribe({
    next: (r) => {
      opcoes.aoAbrir?.(r);
      const links = linksWhatsapp(r.url);
      if (celular || !links) {
        if (janela) janela.location.href = r.url;
        else if (!window.open(r.url, '_blank')) window.location.href = r.url;
        return;
      }
      tentarAplicativo(links, opcoes.semApp);
    },
    error: (err) => {
      janela?.close();
      opcoes.aoFalhar(err);
    },
  });
}

function tentarAplicativo(links: { app: string; web: string }, semApp: (web: string) => void): void {
  let abriu = false;
  const marcar = () => (abriu = true);
  const aoOcultar = () => document.visibilityState === 'hidden' && marcar();
  window.addEventListener('blur', marcar);
  document.addEventListener('visibilitychange', aoOcultar);

  navegacaoWhatsapp.ir(links.app);

  setTimeout(() => {
    window.removeEventListener('blur', marcar);
    document.removeEventListener('visibilitychange', aoOcultar);
    if (abriu) return;
    const web = window.open(links.web, '_blank');
    if (web) web.opener = null;
    else semApp(links.web);
  }, ESPERA_APP_MS);
}
