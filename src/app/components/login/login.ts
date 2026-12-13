import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, input, output, viewChild } from '@angular/core';
import { GoogleIdentityService, InstalacaoAppService } from '@shared/services';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-login',
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrls: ['./login.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  readonly instalacao = inject(InstalacaoAppService);
  readonly google = inject(GoogleIdentityService);

  form = input.required<FormGroup>();
  loading = input<boolean>(false);
  errorMessage = input<string | null>(null);

  submit = output<void>();
  /** Token de identidade do Google, a cada clique em "Continuar com o Google". */
  googleCredential = output<string>();

  private readonly botaoGoogle = viewChild<ElementRef<HTMLElement>>('botaoGoogle');

  constructor() {
    afterNextRender(() => {
      const elemento = this.botaoGoogle()?.nativeElement;
      if (elemento) {
        this.google.renderizarBotao(elemento, (credential) => this.googleCredential.emit(credential)).catch(() => {
          elemento.textContent = 'O login com o Google está indisponível no momento.';
        });
      }
    });
  }
}
