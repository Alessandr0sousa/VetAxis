import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Router } from '@angular/router';
import { ApiService } from '../../api-services/api.service';
import { AuthTokenService, SessaoCompartilhadaService, UserProfileService } from '@infrastructure/storage';
import { AuthResponse, CadastroGooglePayload, GoogleLoginResponse } from '../../models/auth-response.model';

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

  /** Entra pelo Google; sem conta, a resposta traz cadastroNecessario com nome e e-mail. */
  entrarComGoogle(credential: string): Observable<GoogleLoginResponse> {
    return this.post<GoogleLoginResponse>('login/google', { credential });
  }

  /** Cria a clínica ou a conta do veterinário autônomo a partir da conta Google e já entra. */
  cadastrarComGoogle(dados: CadastroGooglePayload): Observable<AuthResponse> {
    return this.post<AuthResponse>('cadastro/google', dados);
  }

  /** Guarda o token e o perfil do usuário que acabou de entrar. */
  iniciarSessao(response: AuthResponse): void {
    // Recomeça a contagem de inatividade (compartilhada entre as abas).
    try {
      localStorage.setItem('vetlume-ultima-atividade', String(Date.now()));
    } catch {
      /* armazenamento indisponível */
    }
    this.tokenService.setToken(response.token);
    this.userProfileService.setUserProfile({
      id: response.id,
      nome: response.nome,
      login: response.login,
      role: response.role,
      clinicaId: response.clinicaId,
      clinicaNome: response.clinicaNome,
      clinicaLogo: response.clinicaLogo,
      autonomo: !!response.autonomo,
      veterinarioId: response.veterinarioId ?? null,
      clinicas: response.clinicas ?? [],
      google: !!response.google,
      trocarSenha: !!response.trocarSenha,
    });
  }

  /** Token novo na mesma clínica (a sessão continua enquanto o usuário está ativo). */
  renovarSessao(): Observable<AuthResponse> {
    return this.post<AuthResponse>('auth/renovar', {});
  }

  /** O usuário troca a própria senha; devolve uma sessão nova, sem a troca pendente. */
  alterarSenha(dados: { senhaAtual: string; novaSenha: string; confirmacao: string }): Observable<AuthResponse> {
    return this.put<AuthResponse>('auth/senha', dados);
  }

  /** Abre a sessão em outra clínica do usuário (a escolhida passa a abrir nos próximos logins). */
  trocarClinica(clinicaId: number): Observable<AuthResponse> {
    return this.post<AuthResponse>('auth/clinica', { clinicaId });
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
