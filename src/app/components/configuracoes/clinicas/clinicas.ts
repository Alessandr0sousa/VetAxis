import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Observable, Subject, debounceTime } from 'rxjs';
import { Clinica, ClinicaService, EnderecoClinica } from '@features/clinicas';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService, ViaCepService } from '@shared/services';
import { formatarCNPJ, formatarTelefone } from '@shared/utils';

const SENHA_MIN = 8;
const LOGO_MAX_BYTES = 5 * 1024 * 1024;
const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const apenasDigitos = (v: unknown) => String(v ?? '').replace(/\D/g, '');

/** CNPJ com 14 dígitos (a validação dos dígitos verificadores fica com o backend). */
const cnpjValido: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  !c.value || apenasDigitos(c.value).length === 14 ? null : { cnpj: true };

/** Senha e confirmação do admin devem coincidir. */
const senhasIguais: ValidatorFn = (g: AbstractControl): ValidationErrors | null =>
  (g.get('password')?.value ?? '') === (g.get('confirmacao')?.value ?? '') ? null : { senhasDiferentes: true };

/** Tela de clínicas (somente ADMIN_SISTEMA). Cadastrar uma clínica cria também o ADMIN dela. */
@Component({
  selector: 'app-clinicas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './clinicas.html',
  // Reaproveita os estilos de lista/tabela da tela de Usuários.
  styleUrls: ['../usuarios/usuarios.scss', './clinicas.scss'],
})
export class Clinicas {
  private readonly service = inject(ClinicaService);
  private readonly viaCep = inject(ViaCepService);
  private readonly alert = inject(AlertService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly perfil = inject(UserProfileService);
  private readonly clinicaDoUsuario = this.perfil.getUserProfile()?.clinicaId ?? null;

  readonly ufs = UFS;
  readonly senhaMin = SENHA_MIN;
  readonly cnpj = formatarCNPJ;
  readonly telefone = formatarTelefone;

  // Lista
  readonly clinicas = signal<Clinica[]>([]);
  readonly carregando = signal(false);
  readonly pagina = signal(0);
  readonly totalPaginas = signal(0);
  readonly totalElementos = signal(0);
  readonly tamanhoPagina = 10;
  readonly termo = signal('');
  private readonly busca$ = new Subject<void>();

  // Formulário
  readonly formAberto = signal(false);
  readonly editando = signal<Clinica | null>(null);
  readonly salvando = signal(false);
  readonly buscandoCep = signal(false);
  readonly enviandoLogo = signal(false);
  readonly ehPropria = computed(() => this.ehClinicaDoUsuario(this.editando()));
  readonly logoUrl = computed(() => this.service.urlLogo(this.editando()?.logo));

  readonly form = this.fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.maxLength(200)]],
    cnpj: ['', [Validators.required, cnpjValido]],
    telefone: [''],
    email: ['', [Validators.email, Validators.maxLength(150)]],
    ativo: [true],
    endereco: this.fb.nonNullable.group({
      cep: [''],
      logradouro: [''],
      numero: [''],
      bairro: [''],
      cidade: [''],
      uf: [''],
    }),
    admin: this.fb.nonNullable.group(
      {
        nome: ['', [Validators.required, Validators.maxLength(200)]],
        login: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
        password: ['', [Validators.required, Validators.minLength(SENHA_MIN)]],
        confirmacao: [''],
      },
      { validators: senhasIguais },
    ),
  });

  constructor() {
    this.busca$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(() => this.carregar(0));
    this.carregar(0);
  }

  // ---------------------------------------------------------------- lista

  carregar(pagina = this.pagina()): void {
    this.carregando.set(true);
    this.service
      .listar(pagina, this.tamanhoPagina, this.termo())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.clinicas.set(page.content ?? []);
          this.pagina.set(page.number ?? pagina);
          this.totalPaginas.set(page.totalPages ?? 0);
          this.totalElementos.set(page.totalElements ?? 0);
          this.carregando.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.carregando.set(false);
          this.clinicas.set([]);
          this.alert.error(this.mensagemErro(err, 'Erro ao carregar clínicas.'));
        },
      });
  }

  onBusca(valor: string): void {
    this.termo.set(valor);
    this.busca$.next();
  }

  irParaPagina(p: number): void {
    if (p >= 0 && p < this.totalPaginas() && p !== this.pagina()) this.carregar(p);
  }

  ehClinicaDoUsuario(c: Clinica | null): boolean {
    return !!c && c.id === this.clinicaDoUsuario;
  }

  async excluir(c: Clinica): Promise<void> {
    if (this.ehClinicaDoUsuario(c)) return;
    const ok = await this.alert.confirm(
      `Excluir a clínica "${c.nome}"? Os usuários dela também serão apagados. ` +
        'Só é possível excluir clínicas sem cadastros nem atendimentos.',
      'Excluir clínica',
    );
    if (!ok) return;

    this.service.excluir(c.id).subscribe({
      next: () => {
        this.alert.success('Clínica excluída.');
        const pagina = this.clinicas().length === 1 && this.pagina() > 0 ? this.pagina() - 1 : this.pagina();
        this.carregar(pagina);
      },
      error: async (err: HttpErrorResponse) => {
        // 409: a clínica tem dados. Oferece desativar no lugar.
        if (err.status === 409 && c.ativo) {
          const desativar = await this.alert.confirm(
            `${err.error?.message || 'A clínica possui dados e não pode ser excluída.'} ` +
              'Deseja desativá-la? Os usuários dela deixam de conseguir entrar.',
            'Desativar clínica',
          );
          if (desativar) this.alterarSituacao(c, false);
          return;
        }
        this.alert.error(this.mensagemErro(err, 'Erro ao excluir clínica.'));
      },
    });
  }

  /** Ativa/desativa reenviando os dados atuais da clínica. */
  alterarSituacao(c: Clinica, ativo: boolean): void {
    this.service
      .atualizar(c.id, {
        nome: c.nome,
        cnpj: c.cnpj,
        telefone: c.telefone ?? undefined,
        email: c.email ?? undefined,
        endereco: c.endereco ?? undefined,
        ativo,
      })
      .subscribe({
        next: () => {
          this.alert.success(ativo ? 'Clínica reativada.' : 'Clínica desativada.');
          this.carregar();
        },
        error: (err: HttpErrorResponse) => this.alert.error(this.mensagemErro(err, 'Erro ao alterar a situação.')),
      });
  }

  // ---------------------------------------------------------- formulário

  nova(): void {
    this.editando.set(null);
    this.form.reset();
    this.form.controls.admin.enable();
    this.form.controls.ativo.enable();
    this.formAberto.set(true);
  }

  editar(c: Clinica): void {
    this.service.buscarPorId(c.id).subscribe({
      next: (clinica) => {
        this.editando.set(clinica);
        this.form.reset({
          nome: clinica.nome,
          cnpj: formatarCNPJ(clinica.cnpj),
          telefone: formatarTelefone(clinica.telefone),
          email: clinica.email ?? '',
          ativo: clinica.ativo,
          endereco: this.enderecoParaForm(clinica.endereco),
        });
        // O admin só é informado na criação.
        this.form.controls.admin.disable();
        // O ADMIN_SISTEMA não pode desativar a própria clínica.
        this.ehClinicaDoUsuario(clinica) ? this.form.controls.ativo.disable() : this.form.controls.ativo.enable();
        this.formAberto.set(true);
      },
      error: (err: HttpErrorResponse) => this.alert.error(this.mensagemErro(err, 'Erro ao carregar a clínica.')),
    });
  }

  fecharForm(): void {
    this.formAberto.set(false);
    this.editando.set(null);
  }

  salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const dados = {
      nome: v.nome.trim(),
      cnpj: apenasDigitos(v.cnpj),
      telefone: apenasDigitos(v.telefone) || undefined,
      email: v.email.trim().toLowerCase() || undefined,
      endereco: this.enderecoParaPayload(v.endereco),
    };

    const clinica = this.editando();
    const request$: Observable<Clinica> = clinica
      ? this.service.atualizar(clinica.id, { ...dados, ativo: v.ativo })
      : this.service.criar({
          ...dados,
          admin: { nome: v.admin.nome.trim(), login: v.admin.login.trim().toLowerCase(), password: v.admin.password },
        });

    this.salvando.set(true);
    request$.subscribe({
      next: (salva) => {
        this.salvando.set(false);
        // Mantém a navbar em dia quando a clínica editada é a do usuário logado.
        if (clinica && this.ehClinicaDoUsuario(clinica)) {
          this.perfil.atualizarPerfil({ clinicaNome: salva?.nome ?? dados.nome });
        }
        this.alert.success(
          clinica
            ? 'Clínica atualizada.'
            : `Clínica cadastrada. O administrador ${salva.admin?.login ?? v.admin.login} já pode entrar no sistema.`,
        );
        this.fecharForm();
        this.carregar(clinica ? this.pagina() : 0);
      },
      error: (err: HttpErrorResponse) => {
        this.salvando.set(false);
        this.aplicarErrosValidacao(err);
        this.alert.error(this.mensagemErro(err, 'Erro ao salvar a clínica.'));
      },
    });
  }

  // --------------------------------------------------------------- logo

  onLogoSelecionado(event: Event): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    input.value = '';
    const clinica = this.editando();
    if (!arquivo || !clinica) return;

    if (!arquivo.type.startsWith('image/')) {
      this.alert.warning('Selecione um arquivo de imagem (PNG, JPG, WEBP...).');
      return;
    }
    if (arquivo.size > LOGO_MAX_BYTES) {
      this.alert.warning('A imagem deve ter no máximo 5 MB.');
      return;
    }

    this.enviandoLogo.set(true);
    this.service.enviarLogo(clinica.id, arquivo).subscribe({
      next: (resposta) => {
        this.enviandoLogo.set(false);
        const logo = resposta?.logo ?? clinica.logo ?? null;
        this.editando.set({ ...clinica, logo });
        if (this.ehClinicaDoUsuario(clinica)) this.perfil.atualizarPerfil({ clinicaLogo: logo });
        this.alert.success('Logo atualizado.');
      },
      error: (err: HttpErrorResponse) => {
        this.enviandoLogo.set(false);
        this.alert.error(this.mensagemErro(err, 'Erro ao enviar o logo.'));
      },
    });
  }

  async removerLogo(): Promise<void> {
    const clinica = this.editando();
    if (!clinica?.logo) return;
    if (!(await this.alert.confirm('Remover o logo desta clínica?', 'Remover logo'))) return;

    this.service.removerLogo(clinica.id).subscribe({
      next: () => {
        this.editando.set({ ...clinica, logo: null });
        if (this.ehClinicaDoUsuario(clinica)) this.perfil.atualizarPerfil({ clinicaLogo: null });
        this.alert.success('Logo removido.');
      },
      error: (err: HttpErrorResponse) => this.alert.error(this.mensagemErro(err, 'Erro ao remover o logo.')),
    });
  }

  // ----------------------------------------------------------- máscaras

  mascararCnpj(): void {
    const d = apenasDigitos(this.form.controls.cnpj.value).slice(0, 14);
    const m = d
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2');
    this.form.controls.cnpj.setValue(m, { emitEvent: false });
  }

  mascararTelefone(): void {
    const d = apenasDigitos(this.form.controls.telefone.value).slice(0, 11);
    const m =
      d.length > 10
        ? d.replace(/^(\d{2})(\d{5})(\d{0,4}).*/, '($1) $2-$3')
        : d.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, '($1) $2-$3').replace(/^(\d{2})(\d{0,4})$/, '($1) $2');
    this.form.controls.telefone.setValue(d.length < 3 ? d : m, { emitEvent: false });
  }

  mascararCep(): void {
    const d = apenasDigitos(this.form.controls.endereco.controls.cep.value).slice(0, 8);
    this.form.controls.endereco.controls.cep.setValue(d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d, {
      emitEvent: false,
    });
    if (d.length === 8) this.buscarCep(d);
  }

  private buscarCep(cep: string): void {
    this.buscandoCep.set(true);
    this.viaCep.buscarCep(cep).subscribe({
      next: (r) => {
        this.buscandoCep.set(false);
        if (r.erro) {
          this.alert.warning('CEP não encontrado.');
          return;
        }
        this.form.controls.endereco.patchValue({
          logradouro: r.logradouro,
          bairro: r.bairro,
          cidade: r.localidade,
          uf: r.uf,
        });
      },
      error: () => this.buscandoCep.set(false),
    });
  }

  // ------------------------------------------------------------ erros

  erro(caminho: string): string | null {
    const c = this.form.get(caminho);
    if (!c || !c.touched || !c.errors) return null;
    const e = c.errors;
    if (e['servidor']) return e['servidor'];
    if (e['required']) return 'Campo obrigatório.';
    if (e['email']) return 'Informe um e-mail válido.';
    if (e['cnpj']) return 'O CNPJ deve ter 14 dígitos.';
    if (e['maxlength']) return `Máximo de ${e['maxlength'].requiredLength} caracteres.`;
    if (e['minlength']) return `Mínimo de ${e['minlength'].requiredLength} caracteres.`;
    return 'Valor inválido.';
  }

  /** 422: `errors` usa chaves com ponto (ex.: "admin.login", "endereco.cep"), que batem com os caminhos do form. */
  private aplicarErrosValidacao(err: HttpErrorResponse): void {
    const erros = err.error?.errors as Record<string, string[] | string> | undefined;
    if (err.status !== 422 || !erros) return;
    for (const [campo, msgs] of Object.entries(erros)) {
      const control = this.form.get(campo);
      if (control) {
        control.setErrors({ servidor: Array.isArray(msgs) ? msgs[0] : msgs });
        control.markAsTouched();
      }
    }
  }

  private mensagemErro(err: HttpErrorResponse, padrao: string): string {
    if (err.status === 422) return 'Verifique os campos destacados.';
    return (err.error?.message as string) || padrao;
  }

  private enderecoParaForm(e?: EnderecoClinica | null) {
    return {
      cep: e?.cep ?? '',
      logradouro: e?.logradouro ?? '',
      numero: e?.numero ?? '',
      bairro: e?.bairro ?? '',
      cidade: e?.cidade ?? '',
      uf: e?.uf ?? '',
    };
  }

  /** Envia o endereço só se algum campo foi preenchido. */
  private enderecoParaPayload(e: Required<{ [K in keyof EnderecoClinica]: string }>): EnderecoClinica | undefined {
    const limpo: EnderecoClinica = {
      cep: apenasDigitos(e.cep) || null,
      logradouro: e.logradouro.trim() || null,
      numero: e.numero.trim() || null,
      bairro: e.bairro.trim() || null,
      cidade: e.cidade.trim() || null,
      uf: e.uf || null,
    };
    return Object.values(limpo).some(Boolean) ? limpo : undefined;
  }
}
