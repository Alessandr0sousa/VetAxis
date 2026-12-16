import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthTokenService, UserProfileService } from '../storage';
import { AlertService } from '@shared/services';

/**
 * Interceptor HTTP para autenticação
 *
 * Responsabilidades:
 * - Adiciona token JWT em todas as requisições (exceto /login)
 * - Verifica validade do token antes de enviar
 * - Trata erros 401 (Unauthorized) redirecionando para login
 * - Limpa dados de autenticação em caso de falha
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const tokenService = inject(AuthTokenService);
  const userProfileService = inject(UserProfileService);
  const alertService = inject(AlertService);

  const token = tokenService.getToken();
  const isLoginRequest = req.url.includes('/login');

  /**
   * Redireciona usuário para login e limpa autenticação
   */
  const redirectToLogin = () => {
    console.warn('🔒 Sessão inválida - Limpando autenticação');
    tokenService.clearToken();
    userProfileService.clearUserProfile();

    if (router.url !== '/login') {
      void router.navigate(['/login'], { replaceUrl: true });
    }
  };

  /**
   * Handler de erros HTTP
   */
  const onError = (error: any) => {
    if (error?.status === 401) {
      console.error('❌ HTTP 401 - Token inválido ou expirado');
      redirectToLogin();
    } else if (error?.status === 403 && error?.error?.detalhes?.codigo === 'TROCA_DE_SENHA') {
      userProfileService.atualizarPerfil({ trocarSenha: true });
      void router.navigateByUrl('/alterar-senha');
    } else if (error?.status === 403) {
      alertService.error(
        'Acesso negado para este usuário neste recurso. Verifique seu perfil/permissões.',
        'Sem permissão'
      );
    } else {
      console.error('❌ HTTP Error:', error.status, error.message);
    }

    return throwError(() => error);
  };

  // Skip token injection para requests de login ou quando token não existe
  if (isLoginRequest || !token) {
    return next(req).pipe(catchError(onError));
  }

  // Verifica validade do token antes de enviar
  if (!tokenService.isTokenValid()) {
    console.warn('⚠️ Token expirado - Redirecionando para login');
    redirectToLogin();
    return throwError(() => new Error('Token expirado ou inválido'));
  }

  // Clona request e adiciona header Authorization
  const clonedRequest = req.clone({
    headers: req.headers.set('Authorization', `Bearer ${token}`),
  });

  // Processa request e trata erros
  return next(clonedRequest).pipe(catchError(onError));
};
