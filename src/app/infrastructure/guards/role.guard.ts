import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AlertService } from '@shared/services';
import { UserProfileService } from '../storage';

/**
 * Restringe a rota aos perfis em `route.data.roles` (ex.: ['ADMIN']).
 * Usar junto com o authGuard; sem `roles` definidos, libera.
 */
export const roleGuard: CanActivateFn = (route) => {
  const roles = (route.data?.['roles'] as string[] | undefined) ?? [];
  if (roles.length === 0) {
    return true;
  }

  if (inject(UserProfileService).possuiPerfil(roles)) {
    return true;
  }

  inject(AlertService).warning('Você não tem permissão para acessar esta tela.', 'Acesso restrito');
  return inject(Router).createUrlTree(['/dashboard']);
};
