import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AutenticacaoService } from '@core/services';
import { CadastroGooglePayload } from '../../models/auth-response.model';

type TipoConta = 'CLINICA' | 'AUTONOMO';

/** Dados que a tela de login passa ao navegar para cá (history.state). */
interface EstadoCadastro {
  credential?: string;
  nome?: string;
  email?: string;
}

const digitos = (v: string | null | undefined) => (v ?? '').replace(/\D/g, '');

/**
 * Cadastro de conta nova a partir do Google: clínica (30 dias de Clínica Essencial, o usuário vira
 * administrador) ou veterinário autônomo (30 dias do plano Autônomo). O e-mail vem da conta Google.
 */
@Component({
  selector: 'app-cadastro-google',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './cadastro-google.html',
  styleUrls: ['../login/login.scss', './cadastro-google.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CadastroGooglePage {
  private readonly auth = inject(AutenticacaoService);
  private readonly router = inject(Router);

  private readonly estado: EstadoCadastro = (this.router.getCurrentNavigation()?.extras.state
    ?? (typeof history !== 'undefined' ? history.state : null) ?? {}) as EstadoCadastro;
  readonly email = this.estado.email ?? '';

  readonly salvando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly sessaoExpirada = signal(false);

  readonly form = inject(FormBuilder).nonNullable.group({
    tipo: ['CLINICA' as TipoConta, Validators.required],
    nome: [this.estado.nome ?? '', [Validators.required, Validators.maxLength(200)]],
    nomeClinica: ['', Validators.maxLength(200)],
    cnpj: [''],
    telefone: [''],
    cpf: [''],
    crmv: ['', Validators.maxLength(20)],
    especialidade: ['', Validators.maxLength(120)],
  });

  constructor() {
    if (!this.estado.credential) {
      // Chegou aqui sem passar pelo Google (ex.: recarregou a página)
      void this.router.navigateByUrl('/login', { replaceUrl: true });
    }
  }

  get tipo(): TipoConta {
    return this.form.controls.tipo.value;
  }

  escolher(tipo: TipoConta): void {
    this.form.controls.tipo.setValue(tipo);
    this.erro.set(null);
  }

  salvar(): void {
    const v = this.form.getRawValue();
    const faltando = this.validar(v);
    if (faltando) {
      this.erro.set(faltando);
      return;
    }
    const dados: CadastroGooglePayload = {
      credential: this.estado.credential!,
      tipo: v.tipo,
      nome: v.nome.trim(),
      telefone: digitos(v.telefone) || undefined,
      ...(v.tipo === 'CLINICA'
        ? { nomeClinica: v.nomeClinica.trim(), cnpj: digitos(v.cnpj) }
        : { cpf: digitos(v.cpf), crmv: v.crmv.trim(), especialidade: v.especialidade.trim() || undefined }),
    };

    this.salvando.set(true);
    this.erro.set(null);
    this.auth.cadastrarComGoogle(dados).subscribe({
      next: (r) => {
        this.auth.iniciarSessao(r);
        this.salvando.set(false);
        void this.router.navigateByUrl('/dashboard', { replaceUrl: true });
      },
      error: (err) => {
        this.salvando.set(false);
        if (err?.status === 401) {
          // O token do Google vale cerca de 1 hora
          this.sessaoExpirada.set(true);
          this.erro.set('O login do Google expirou. Volte e continue com o Google de novo.');
          return;
        }
        const erros = err?.error?.errors as Record<string, string[]> | undefined;
        this.erro.set((erros && Object.values(erros)[0]?.[0]) || err?.error?.message || 'Não foi possível criar a conta. Tente de novo.');
      },
    });
  }

  private validar(v: ReturnType<typeof this.form.getRawValue>): string | null {
    if (!v.nome.trim()) return 'Informe o seu nome.';
    const telefone = digitos(v.telefone);
    if (telefone && (telefone.length < 10 || telefone.length > 11)) return 'Telefone inválido: informe DDD e número.';
    if (v.tipo === 'CLINICA') {
      if (!v.nomeClinica.trim()) return 'Informe o nome da clínica.';
      if (digitos(v.cnpj).length !== 14) return 'Informe o CNPJ da clínica (14 dígitos).';
      return null;
    }
    if (digitos(v.cpf).length !== 11) return 'Informe o seu CPF (11 dígitos).';
    if (!v.crmv.trim()) return 'Informe o seu CRMV.';
    if (!telefone) return 'Informe o seu telefone com DDD.';
    return null;
  }
}
