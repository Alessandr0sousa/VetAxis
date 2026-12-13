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
import { Subject, debounceTime } from 'rxjs';
import { Clinica, ClinicaService } from '@features/clinicas';
import { EspecialidadeVeterinaria } from '../../models/veterinario-model';
import { AcessoClinicaUsuario, ROLE_USUARIO_LABELS, RoleUsuario, Usuario, UsuarioPayload, UsuarioService } from '@features/usuarios';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';

const SENHA_MIN = 8;

/** Valor do select de clínica que representa "nenhuma" (veterinário autônomo → clinicaId: null). */
export const SEM_CLINICA = 'AUTONOMO';

/** Só o VETERINARIO pode ficar sem clínica (autônomo). */
const autonomoSoVeterinario: ValidatorFn = (group: AbstractControl): ValidationErrors | null =>
  group.get('clinicaId')?.value === SEM_CLINICA && group.get('role')?.value !== 'VETERINARIO'
    ? { autonomoSoVeterinario: true }
    : null;

const cpfValido: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  !c.value || String(c.value).replace(/\D/g, '').length === 11 ? null : { cpf: true };

/** Telefone com 8 a 15 dígitos (mesma regra do cadastro de Veterinários). */
const telefoneValido: ValidatorFn = (c: AbstractControl): ValidationErrors | null => {
  const n = String(c.value ?? '').replace(/\D/g, '').length;
  return !c.value || (n >= 8 && n <= 15) ? null : { telefone: true };
};

/** Senha e confirmação devem coincidir. */
const senhasIguais: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const senha = group.get('password')?.value ?? '';
  const confirmacao = group.get('confirmacao')?.value ?? '';
  return senha === confirmacao ? null : { senhasDiferentes: true };
};

@Component({
  selector: 'app-usuarios',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './usuarios.html',
  // usuarios.scss continua existindo: o Estoque reaproveita os estilos de lista dele.
  styleUrl: '../configuracoes.scss',
})
export class Usuarios {
  private readonly service = inject(UsuarioService);
  private readonly clinicaService = inject(ClinicaService);
  private readonly alert = inject(AlertService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly perfil = inject(UserProfileService).getUserProfile();
  private readonly idLogado = this.perfil?.id ?? null;
  private readonly loginLogado = (this.perfil?.login ?? '').toLowerCase();

  readonly roles = Object.entries(ROLE_USUARIO_LABELS).map(([valor, label]) => ({
    valor: valor as RoleUsuario,
    label,
  }));
  readonly roleLabel = (role: string) => ROLE_USUARIO_LABELS[role as RoleUsuario] ?? role;
  /** Perfis que podem ser dados num acesso a outra clínica. */
  readonly nomesAcessos = (u: Usuario) => (u.acessos ?? []).map((a) => a.clinicaNome).join(', ');
  readonly perfisAcesso = this.roles.filter((r) => ['ADMIN', 'VETERINARIO', 'ATENDENTE'].includes(r.valor));
  readonly senhaMin = SENHA_MIN;
  readonly semClinica = SEM_CLINICA;
  readonly especialidades = Object.values(EspecialidadeVeterinaria);

  // Lista
  readonly usuarios = signal<Usuario[]>([]);
  readonly carregando = signal(false);
  readonly pagina = signal(0);
  readonly totalPaginas = signal(0);
  readonly totalElementos = signal(0);
  readonly tamanhoPagina = 10;

  // Filtros
  readonly termo = signal('');
  readonly filtroRole = signal<RoleUsuario | ''>('');
  readonly filtroAtivo = signal<'' | 'true' | 'false'>('');
  readonly filtroClinica = signal<number | null>(null);

  /** Clínicas para os selects de filtro e do formulário. */
  readonly clinicas = signal<Clinica[]>([]);
  private readonly busca$ = new Subject<void>();

  // Formulário
  readonly editando = signal<Usuario | null>(null);
  readonly formAberto = signal(false);
  readonly salvando = signal(false);
  readonly ehProprioUsuario = computed(() => this.ehUsuarioLogado(this.editando()));
  /** O formulário está tratando de um veterinário autônomo (novo ou existente). */
  readonly ehAutonomoNoForm = signal(false);

  readonly form = this.fb.nonNullable.group(
    {
      nome: ['', [Validators.required, Validators.maxLength(200)]],
      login: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
      clinicaId: [null as number | typeof SEM_CLINICA | null, Validators.required],
      role: ['ATENDENTE' as RoleUsuario, Validators.required],
      ativo: [true],
      password: [''],
      confirmacao: [''],
      /** Dados profissionais: só habilitado para o autônomo. */
      veterinario: this.fb.nonNullable.group({
        cpf: ['', [Validators.required, cpfValido]],
        crmv: ['', [Validators.required, Validators.maxLength(20)]],
        // O backend exige todos os dados profissionais do autônomo.
        telefone: ['', [Validators.required, telefoneValido]],
        email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
        especialidade: ['', Validators.required],
      }),
    },
    { validators: [senhasIguais, autonomoSoVeterinario] },
  );

  constructor() {
    this.busca$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(() => this.carregar(0));
    this.carregar(0);
    // Ao escolher "Nenhuma (veterinário autônomo)" num cadastro novo: perfil Veterinário e dados profissionais.
    this.form.controls.clinicaId.valueChanges.pipe(takeUntilDestroyed()).subscribe((v) => {
      if (this.editando()) return;
      this.definirModoAutonomo(v === SEM_CLINICA);
      if (v === SEM_CLINICA) this.form.controls.role.setValue('VETERINARIO');
    });
    this.clinicaService
      .listar(0, 200)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (page) => this.clinicas.set(page.content ?? []),
        error: () => this.alert.error('Erro ao carregar a lista de clínicas.'),
      });
  }

  // ---------------------------------------------------------------- lista

  carregar(pagina = this.pagina()): void {
    const ativo = this.filtroAtivo();

    this.carregando.set(true);
    this.service
      .filtrar(
        {
          q: this.termo(),
          role: this.filtroRole(),
          ativo: ativo === '' ? null : ativo === 'true',
          clinicaId: this.filtroClinica(),
        },
        pagina,
        this.tamanhoPagina,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.usuarios.set(page.content ?? []);
          this.pagina.set(page.number ?? pagina);
          this.totalPaginas.set(page.totalPages ?? 0);
          this.totalElementos.set(page.totalElements ?? 0);
          this.carregando.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.carregando.set(false);
          this.usuarios.set([]);
          if (err.status !== 403) {
            this.alert.error(this.mensagemErro(err, 'Erro ao carregar usuários.'));
          }
        },
      });
  }

  onBusca(valor: string): void {
    this.termo.set(valor);
    this.busca$.next();
  }

  onFiltroRole(valor: string): void {
    this.filtroRole.set(valor as RoleUsuario | '');
    this.carregar(0);
  }

  onFiltroClinica(valor: string): void {
    this.filtroClinica.set(valor ? Number(valor) : null);
    this.carregar(0);
  }

  onFiltroAtivo(valor: string): void {
    this.filtroAtivo.set(valor as '' | 'true' | 'false');
    this.carregar(0);
  }

  irParaPagina(p: number): void {
    if (p >= 0 && p < this.totalPaginas() && p !== this.pagina()) {
      this.carregar(p);
    }
  }

  ehUsuarioLogado(usuario: Usuario | null): boolean {
    if (!usuario) return false;
    // Compara pelo id; sessões antigas não têm id salvo, então cai no login.
    return this.idLogado != null ? usuario.id === this.idLogado : usuario.login.toLowerCase() === this.loginLogado;
  }

  async excluir(usuario: Usuario): Promise<void> {
    if (this.ehUsuarioLogado(usuario)) return;
    const ok = await this.alert.confirm(`Excluir o usuário "${usuario.nome}"? Esta ação não pode ser desfeita.`, 'Excluir usuário');
    if (!ok) return;

    this.service.excluir(usuario.id).subscribe({
      next: () => {
        this.alert.success('Usuário excluído.');
        // Volta uma página se a atual ficar vazia.
        const pagina = this.usuarios().length === 1 && this.pagina() > 0 ? this.pagina() - 1 : this.pagina();
        this.carregar(pagina);
      },
      error: (err: HttpErrorResponse) => this.alert.error(this.mensagemErro(err, 'Erro ao excluir usuário.')),
    });
  }

  // ---------------------------------------------------------- formulário

  novo(): void {
    this.editando.set(null);
    // Pré-seleciona a clínica filtrada, se houver.
    this.form.reset({
      nome: '',
      login: '',
      clinicaId: this.filtroClinica(),
      role: 'ATENDENTE',
      ativo: true,
      password: '',
      confirmacao: '',
    });
    this.configurarSenha(true);
    this.form.controls.clinicaId.enable();
    this.form.controls.role.enable();
    this.form.controls.ativo.enable();
    this.definirModoAutonomo(false);
    this.formAberto.set(true);
  }

  editar(usuario: Usuario): void {
    this.service.buscarPorId(usuario.id).subscribe({
      next: (u) => {
        this.editando.set(u);
        this.form.reset({
          nome: u.nome,
          login: u.login,
          // A clínica pessoal do autônomo não está no select: mostra "Nenhuma (veterinário autônomo)".
          clinicaId: u.autonomo ? SEM_CLINICA : u.clinicaId,
          role: u.role,
          ativo: u.ativo,
          password: '',
          confirmacao: '',
          veterinario: {
            cpf: u.veterinario?.cpf ?? '',
            crmv: u.veterinario?.crmv ?? '',
            telefone: u.veterinario?.telefone ?? '',
            email: u.veterinario?.email ?? '',
            especialidade: u.veterinario?.especialidade ?? '',
          },
        });
        this.configurarSenha(false);
        this.definirModoAutonomo(!!u.autonomo);
        // O backend não permite ao usuário logado mudar o próprio perfil, a própria clínica nem se desativar.
        const proprio = this.ehUsuarioLogado(u);
        for (const c of [this.form.controls.role, this.form.controls.ativo, this.form.controls.clinicaId]) {
          proprio ? c.disable() : c.enable();
        }
        // Autônomo: perfil fixo (VETERINARIO) e não muda de clínica.
        if (u.autonomo) {
          this.form.controls.role.disable();
          this.form.controls.clinicaId.disable();
        }
        this.formAberto.set(true);
      },
      error: (err: HttpErrorResponse) => this.alert.error(this.mensagemErro(err, 'Erro ao carregar usuário.')),
    });
  }

  fecharForm(): void {
    this.formAberto.set(false);
    this.editando.set(null);
  }

  // ------------------------------------------- acessos a outras clínicas (um login, várias clínicas)

  readonly novoAcessoClinica = signal<number | null>(null);
  readonly novoAcessoRole = signal<RoleUsuario>('VETERINARIO');
  readonly salvandoAcesso = signal(false);

  /** Clínicas que ainda podem receber acesso: nem a principal nem as que ele já tem. */
  readonly clinicasParaAcesso = computed(() => {
    const u = this.editando();
    if (!u) return [];
    return this.clinicas().filter((c) => c.id !== u.clinicaId && !(u.acessos ?? []).some((a) => a.clinicaId === c.id));
  });

  onNovoAcessoClinica(valor: string): void {
    this.novoAcessoClinica.set(valor ? Number(valor) : null);
  }

  onNovoAcessoRole(valor: string): void {
    this.novoAcessoRole.set(valor as RoleUsuario);
  }

  adicionarAcesso(): void {
    const clinicaId = this.novoAcessoClinica();
    if (!clinicaId) {
      this.alert.warning('Escolha a clínica.');
      return;
    }
    this.gravarAcesso(clinicaId, { role: this.novoAcessoRole(), ativo: true }, 'Acesso liberado.');
  }

  alterarPerfilAcesso(acesso: AcessoClinicaUsuario, role: string): void {
    this.gravarAcesso(acesso.clinicaId, { role: role as RoleUsuario, ativo: acesso.ativo }, 'Perfil alterado.');
  }

  alternarAcesso(acesso: AcessoClinicaUsuario): void {
    this.gravarAcesso(acesso.clinicaId, { role: acesso.role, ativo: !acesso.ativo }, acesso.ativo ? 'Acesso suspenso.' : 'Acesso reativado.');
  }

  async removerAcesso(acesso: AcessoClinicaUsuario): Promise<void> {
    const u = this.editando();
    if (!u || !(await this.alert.confirm(`Retirar o acesso de ${u.nome} à clínica ${acesso.clinicaNome}?`, 'Retirar acesso'))) return;
    this.salvandoAcesso.set(true);
    this.service.removerAcesso(u.id, acesso.clinicaId).subscribe({
      next: (atualizado) => this.aposAcesso(atualizado, 'Acesso retirado.'),
      error: (err: HttpErrorResponse) => {
        this.salvandoAcesso.set(false);
        this.alert.error(this.mensagemErro(err, 'Erro ao retirar o acesso.'));
      },
    });
  }

  /** Grava o acesso; passando dos usuários do plano da clínica, pede a confirmação da cobrança extra. */
  private gravarAcesso(
    clinicaId: number,
    dados: { role: RoleUsuario; ativo: boolean; confirmarCobrancaExtra?: boolean },
    sucesso: string,
  ): void {
    const u = this.editando();
    if (!u) return;
    this.salvandoAcesso.set(true);
    this.service.definirAcesso(u.id, clinicaId, dados).subscribe({
      next: (atualizado) => this.aposAcesso(atualizado, sucesso),
      error: async (err: HttpErrorResponse) => {
        this.salvandoAcesso.set(false);
        if (err.status === 409 && err.error?.detalhes?.codigo === 'COBRANCA_USUARIO_EXTRA') {
          if (await this.alert.confirm(`${err.error.message} Confirmar?`, 'Usuário extra')) {
            this.gravarAcesso(clinicaId, { ...dados, confirmarCobrancaExtra: true }, sucesso);
          }
          return;
        }
        this.alert.error(this.mensagemErro(err, 'Erro ao salvar o acesso.'));
      },
    });
  }

  private aposAcesso(atualizado: Usuario, mensagem: string): void {
    this.salvandoAcesso.set(false);
    this.editando.update((u) => (u ? { ...u, acessos: atualizado.acessos ?? [] } : u));
    this.novoAcessoClinica.set(null);
    this.alert.success(mensagem);
    this.carregar(this.pagina());
  }

  salvar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const valor = this.form.getRawValue();
    const usuario = this.editando();
    const autonomo = this.ehAutonomoNoForm();
    // Não envia clinicaId no PUT do próprio usuário nem do autônomo (manter = omitir).
    const enviaClinica = !usuario || (!this.ehUsuarioLogado(usuario) && !usuario.autonomo);
    const vet = valor.veterinario;
    const payload: UsuarioPayload = {
      nome: valor.nome.trim(),
      login: valor.login.trim().toLowerCase(),
      role: autonomo ? 'VETERINARIO' : valor.role,
      ativo: valor.ativo,
      // POST sempre envia clinicaId (null = novo autônomo).
      ...(enviaClinica ? { clinicaId: valor.clinicaId === SEM_CLINICA ? null : Number(valor.clinicaId) } : {}),
      ...(autonomo
        ? {
            veterinario: {
              cpf: vet.cpf.trim(),
              crmv: vet.crmv.trim().toUpperCase(),
              telefone: vet.telefone.replace(/\D/g, ''),
              email: vet.email.trim().toLowerCase(),
              especialidade: vet.especialidade.trim(),
            },
          }
        : {}),
      ...(valor.password ? { password: valor.password } : {}),
    };

    this.enviar(payload, usuario);
  }

  /**
   * Salva o usuário. Se ele passar dos incluídos no plano da clínica, a API pede a confirmação
   * da cobrança extra (409 COBRANCA_USUARIO_EXTRA): confirmado, reenvia aceitando a cobrança.
   */
  private enviar(payload: UsuarioPayload, usuario: Usuario | null | undefined): void {
    const request$ = usuario ? this.service.atualizar(usuario.id, payload) : this.service.criar(payload);

    this.salvando.set(true);
    request$.subscribe({
      next: () => {
        this.salvando.set(false);
        this.alert.success(usuario ? 'Usuário atualizado.' : 'Usuário cadastrado.');
        this.fecharForm();
        this.carregar(usuario ? this.pagina() : 0);
      },
      error: async (err: HttpErrorResponse) => {
        this.salvando.set(false);
        if (err.status === 409 && err.error?.detalhes?.codigo === 'COBRANCA_USUARIO_EXTRA') {
          const ok = await this.alert.confirm(`${err.error.message} Confirmar?`, 'Usuário extra');
          if (ok) this.enviar({ ...payload, confirmarCobrancaExtra: true }, usuario);
          return;
        }
        this.aplicarErrosValidacao(err);
        this.alert.error(this.mensagemErro(err, 'Erro ao salvar usuário.'));
      },
    });
  }

  erro(campo: string): string | null {
    const c = this.form.get(campo);
    if (!c || !c.touched || !c.errors) return null;
    const e = c.errors;
    if (e['servidor']) return e['servidor'];
    if (e['required']) return 'Campo obrigatório.';
    if (e['email']) return 'Informe um e-mail válido.';
    if (e['cpf']) return 'O CPF deve ter 11 dígitos.';
    if (e['telefone']) return 'O telefone deve ter de 8 a 15 dígitos.';
    if (e['maxlength']) return `Máximo de ${e['maxlength'].requiredLength} caracteres.`;
    if (e['minlength']) return `Mínimo de ${e['minlength'].requiredLength} caracteres.`;
    return 'Valor inválido.';
  }

  /** Liga/desliga a seção de dados profissionais (e a validação dela). */
  private definirModoAutonomo(ativo: boolean): void {
    this.ehAutonomoNoForm.set(ativo);
    const grupo = this.form.controls.veterinario;
    ativo ? grupo.enable() : grupo.disable();
  }

  /** Senha obrigatória ao criar; opcional ao editar (vazio mantém a atual). */
  private configurarSenha(obrigatoria: boolean): void {
    const senha = this.form.controls.password;
    senha.setValidators(
      obrigatoria ? [Validators.required, Validators.minLength(SENHA_MIN)] : [Validators.minLength(SENHA_MIN)],
    );
    senha.updateValueAndValidity({ emitEvent: false });
  }

  /** Mapeia `errors.{campo}` (422) para os controles do formulário. */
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
}
