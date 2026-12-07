import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { RecursosDoPlanoService, RecursosPlano } from '@features/planos';

/** Leva para o dashboard quem abre uma tela que o plano da conta não inclui (ex.: Freemium). */
export const planoGuard = (recurso: keyof RecursosPlano): CanActivateFn => () => {
  const router = inject(Router);
  return inject(RecursosDoPlanoService)
    .carregar()
    .pipe(map((r) => (r[recurso] ? true : router.createUrlTree(['/dashboard']))));
};
