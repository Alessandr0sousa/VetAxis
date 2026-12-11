import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Router } from '@angular/router';
import { ApiService } from '../../api-services/api.service';
import { AuthTokenService, SessaoCompartilhadaService, UserProfileService } from '@infrastructure/storage';
import { AuthResponse } from '../../models/auth-response.model';

@Injectable({
  providedIn: 'root',
})
export class AutenticacaoService extends ApiService {
  private readonly endpoint = 'login';
  private readonly tokenService = inject(AuthTokenService);
  private readonly userProfileService = inject(UserProfileService);
  private readonly router = inject(Router);
  private readonly sessao = inject(SessaoCompartilhadaService);

  constructor(http: HttpClient) {
    super(http);
  }

  autenticar(email: string, senha: string): Observable<AuthResponse> {
    const payload = { login: email, password: senha };
    return this.post<AuthResponse>(this.endpoint, payload);
  }

  logout(): void {
    // Limpa apenas token e perfil do usuário
    this.tokenService.clearToken();
    this.userProfileService.clearUserProfile();
    // Sai também das outras abas abertas
    this.sessao.sair();

    // Redireciona para login
    this.router.navigate(['/login'], { replaceUrl: true });
  }
}
