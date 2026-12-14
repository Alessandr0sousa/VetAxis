import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterRenderEffect, inject, input, output, viewChild } from '@angular/core';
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

  private readonly destroyRef = inject(DestroyRef);
  private verificacao?: ReturnType<typeof setTimeout>;

  constructor() {
    // Desenha o botão sempre que o elemento (re)aparece. Na primeira carga com SSR, a hidratação
    // pode descartar o que o Google desenhou: por isso confere depois e desenha de novo se sumiu.
    afterRenderEffect(() => {
      const elemento = this.botaoGoogle()?.nativeElement;
      if (elemento) this.desenharGoogle(elemento, 3);
    });
    this.destroyRef.onDestroy(() => clearTimeout(this.verificacao));
  }

  private desenharGoogle(elemento: HTMLElement, tentativas: number): void {
    this.google
      .renderizarBotao(elemento, (credential) => this.googleCredential.emit(credential))
      .then(() => {
        clearTimeout(this.verificacao);
        this.verificacao = setTimeout(() => {
          const atual = this.botaoGoogle()?.nativeElement;
          if (atual && atual.childElementCount === 0 && tentativas > 1) this.desenharGoogle(atual, tentativas - 1);
        }, 1500);
      })
      .catch(() => {
        elemento.textContent = 'O login com o Google está indisponível no momento.';
      });
  }
}
