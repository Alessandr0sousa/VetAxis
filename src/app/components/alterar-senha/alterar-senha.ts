import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AutenticacaoService } from '@core/services';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';

/**
 * O usuário cria uma nova senha. Quem entrou com a senha dada por outra pessoa (trocarSenha)
 * chega aqui pelo trocaSenhaGuard e só sai depois de trocar: a API recusa o resto.
 */
@Component({
  selector: 'app-alterar-senha',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './alterar-senha.html',
  styleUrl: './alterar-senha.scss',
  host: { '[class.obrigatoria]': 'obrigatoria()' },
})
export class AlterarSenha {
  private readonly auth = inject(AutenticacaoService);
  private readonly perfil = inject(UserProfileService);
  private readonly alert = inject(AlertService);
  private readonly router = inject(Router);

  readonly obrigatoria = computed(() => !!this.perfil.getUserProfile()?.trocarSenha);
  readonly login = computed(() => this.perfil.getUserProfile()?.login ?? '');
  readonly salvando = signal(false);
  readonly mostrar = signal(false);
  readonly enviado = signal(false);
  readonly erro = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    senhaAtual: ['', Validators.required],
    novaSenha: ['', [Validators.required, Validators.maxLength(72)]],
    confirmacao: ['', Validators.required],
  });
  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  /** As mesmas regras da API (AlterarSenhaRequest), marcadas enquanto o usuário digita. */
  readonly requisitos = computed(() => {
    const { senhaAtual = '', novaSenha = '' } = this.valores();
    return [
      { texto: '8 caracteres ou mais', ok: [...novaSenha].length >= 8 },
      { texto: 'Letra maiúscula e letra minúscula', ok: /\p{Lu}/u.test(novaSenha) && /\p{Ll}/u.test(novaSenha) },
      { texto: 'Número', ok: /\p{N}/u.test(novaSenha) },
      { texto: 'Símbolo (ex.: @, #, !)', ok: /[\p{Z}\p{S}\p{P}]/u.test(novaSenha) },
      { texto: 'Diferente da senha atual', ok: !!novaSenha && novaSenha !== senhaAtual },
    ];
  });
  readonly senhaForte = computed(() => this.requisitos().every((r) => r.ok));
  readonly confirmacaoDiferente = computed(() => {
    const { novaSenha, confirmacao } = this.valores();
    return !!confirmacao && confirmacao !== novaSenha;
  });

  salvar(): void {
    this.enviado.set(true);
    if (this.salvando() || this.form.invalid || !this.senhaForte() || this.confirmacaoDiferente()) return;

    this.salvando.set(true);
    this.erro.set(null);
    this.auth.alterarSenha(this.form.getRawValue()).subscribe({
      next: (sessao) => {
        this.auth.iniciarSessao(sessao);
        this.alert.success('Use a nova senha no próximo acesso.', 'Senha alterada');
        void this.router.navigateByUrl('/dashboard');
      },
      error: (err) => {
        this.salvando.set(false);
        this.erro.set(err?.error?.message || 'Não foi possível alterar a senha. Tente de novo.');
      },
    });
  }

  voltar(): void {
    void this.router.navigateByUrl('/dashboard');
  }

  sair(): void {
    this.auth.logout();
  }
}
