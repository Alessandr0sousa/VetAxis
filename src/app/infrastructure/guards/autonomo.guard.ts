import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { UserProfileService } from '../storage';

/**
 * Telas que o veterinário autônomo não usa (o backend responde 403 para ele):
 * cadastro de veterinários e funcionários, cirurgias e internações.
 */
export const ROTAS_BLOQUEADAS_AUTONOMO = ['/veterinarios', '/funcionarios', '/agenda/cirurgias', '/internacoes', '/internacao'];

export const rotaBloqueadaParaAutonomo = (url: string): boolean =>
  ROTAS_BLOQUEADAS_AUTONOMO.some((r) => url === r || url.startsWith(`${r}/`) || url.startsWith(`${r}?`));

/** Leva o autônomo para o dashboard quando ele tenta abrir uma tela bloqueada. */
export const autonomoGuard: CanActivateChildFn = (_route, state) => {
  if (!inject(UserProfileService).ehAutonomo() || !rotaBloqueadaParaAutonomo(state.url)) {
    return true;
  }
  return inject(Router).createUrlTree(['/dashboard']);
};
