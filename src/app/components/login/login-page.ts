import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AutenticacaoService } from '@core/services';
import { AuthTokenService, UserProfileService } from '@infrastructure/storage';
import { AuthResponse } from '../../models/auth-response.model';
import { Login } from './login';

@Component({
  selector: 'app-login-page',
  imports: [Login],
  templateUrl: './login-page.html',
  styleUrls: ['./login-page.scss'],
})
export class LoginPage {
  private readonly authService = inject(AutenticacaoService);
  private readonly router = inject(Router);
  private readonly tokenService = inject(AuthTokenService);
  private readonly userProfileService = inject(UserProfileService);

  readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(5)]],
  });
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.errorMessage.set(null));
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.autenticar(email, password).subscribe({
      next: (response) => this.handleLoginSuccess(response),
      error: () => {
        this.loading.set(false);
        this.errorMessage.set('E-mail ou senha inválidos. Verifique suas credenciais.');
      },
    });
  }

  private handleLoginSuccess(response: AuthResponse): void {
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
    });

    this.loading.set(false);
    this.form.reset();
    void this.router.navigateByUrl('/dashboard');
  }
}
