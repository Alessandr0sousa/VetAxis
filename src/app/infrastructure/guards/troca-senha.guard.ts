import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { UserProfileService } from '../storage';

export const ROTA_ALTERAR_SENHA = '/alterar-senha';

/** Com a troca de senha pendente, a única tela disponível é a Alterar senha (a API recusa as outras). */
export const trocaSenhaGuard: CanActivateChildFn = (_route, state) => {
  if (!inject(UserProfileService).getUserProfile()?.trocarSenha || state.url.split(/[?#]/)[0] === ROTA_ALTERAR_SENHA) {
    return true;
  }
  return inject(Router).createUrlTree([ROTA_ALTERAR_SENHA]);
};
