import { RenderMode, ServerRoute } from '@angular/ssr';

/**
 * Todas as telas dependem de autenticação guardada no sessionStorage do navegador,
 * portanto são renderizadas no cliente (prerender só geraria redirecionamentos para /login).
 */
export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Client,
  },
];
