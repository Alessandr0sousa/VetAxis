import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AutenticacaoService } from '@core/services';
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
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(this.mensagemDeErro(err?.status));
      },
    });
  }

  /** Login pelo Google: entra ou, sem conta, segue para o cadastro com o mesmo token. */
  onGoogle(credential: string): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.authService.entrarComGoogle(credential).subscribe({
      next: (r) => {
        if (r.cadastroNecessario) {
          this.loading.set(false);
          void this.router.navigate(['/cadastro'], { state: { credential, nome: r.nome, email: r.email } });
          return;
        }
        this.handleLoginSuccess(r);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message ?? 'Não foi possível entrar com o Google. Tente de novo.');
      },
    });
  }

  /** Só culpa a senha quando a API recusou o login (401). */
  private mensagemDeErro(status?: number): string {
    if (status === 401) return 'E-mail ou senha inválidos. Verifique suas credenciais.';
    if (status === 429) return 'Muitas tentativas. Aguarde um minuto e tente de novo.';
    if (!status) return 'Não foi possível conectar ao servidor. Verifique sua internet e tente de novo.';
    return 'Não foi possível entrar agora. Tente de novo em instantes.';
  }

  private handleLoginSuccess(response: AuthResponse): void {
    this.authService.iniciarSessao(response);
    this.loading.set(false);
    this.form.reset();
    void this.router.navigateByUrl('/dashboard');
  }
}
