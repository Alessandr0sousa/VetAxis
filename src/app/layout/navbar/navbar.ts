import { ChangeDetectionStrategy, Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, map } from 'rxjs';
import { AutenticacaoService } from '@core/services';
import { ClinicaService } from '@features/clinicas';
import { PerfilService } from '@features/perfil';
import { ROLE_USUARIO_LABELS, RoleUsuario } from '@features/usuarios';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService, InstalacaoAppService } from '@shared/services';
import { ClinicaAcesso } from '../../models/auth-response.model';
import { LayoutService } from '../layout.service';

@Component({
  selector: 'app-navbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './navbar.html',
  styleUrl: './navbar.scss',
  host: {
    '(document:click)': 'fecharMenuUsuario($event)',
  },
})
export class Navbar {
  private readonly userProfileService = inject(UserProfileService);
  private readonly authService = inject(AutenticacaoService);
  private readonly alertService = inject(AlertService);
  private readonly clinicaService = inject(ClinicaService);
  private readonly perfilService = inject(PerfilService);
  readonly layout = inject(LayoutService);
  readonly instalacao = inject(InstalacaoAppService);
  private readonly document = inject(DOCUMENT);

  readonly menuUsuarioAberto = signal(false);
  readonly trocandoClinica = signal(false);

  /** As outras clínicas em que o usuário também entra (um login, várias clínicas). */
  readonly outrasClinicas = computed(() => {
    const profile = this.userProfileService.getUserProfile();
    return (profile?.clinicas ?? [])
      .filter((c) => c.id !== profile?.clinicaId)
      .map((c) => ({
        ...c,
        rotulo: c.autonomo ? 'Minha conta de autônomo' : c.nome,
        perfil: ROLE_USUARIO_LABELS[c.role as RoleUsuario] ?? c.role,
      }));
  });

  // Foto do veterinário autônomo ou logo da clínica (ADMIN)
  readonly fotoAberta = signal(false);
  /** O modal edita a foto do autônomo ou a logo da clínica. */
  readonly modoImagem = signal<'foto' | 'logo'>('foto');
  readonly enviandoFoto = signal(false);

  readonly user = computed(() => {
    const profile = this.userProfileService.getUserProfile();
    const nome = profile?.nome || 'Usuário';
    return {
      nome,
      iniciais: nome
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase())
        .join(''),
      login: profile?.login || '',
      perfil: ROLE_USUARIO_LABELS[profile?.role as RoleUsuario] ?? profile?.role ?? '',
      clinica: profile?.autonomo ? 'Veterinário autônomo' : profile?.clinicaNome || 'Vetlume',
      logo: this.clinicaService.urlLogo(profile?.clinicaLogo) || '/assets/img/marca/icone.png',
      logoDaClinica: !!profile?.clinicaLogo,
      autonomo: !!profile?.autonomo,
      /** Entrou pelo Google: a senha não é usada. */
      google: !!profile?.google,
      /** No autônomo, o "logo da clínica" é a foto dele. */
      foto: profile?.autonomo ? this.clinicaService.urlLogo(profile?.clinicaLogo) : null,
      /** ADMIN de clínica: pode trocar a logo (vai no topo e nos PDFs). */
      adminClinica: !profile?.autonomo && profile?.role === 'ADMIN',
      logoClinica: profile?.clinicaLogo ? this.clinicaService.urlLogo(profile.clinicaLogo) : null,
    };
  });

  alternarMenuUsuario(event: Event): void {
    event.stopPropagation();
    this.menuUsuarioAberto.update((v) => !v);
  }

  fecharMenuUsuario(event: Event): void {
    if (this.menuUsuarioAberto() && !(event.target as HTMLElement)?.closest?.('.user-menu')) {
      this.menuUsuarioAberto.set(false);
    }
  }

  abrirFoto(modo: 'foto' | 'logo' = 'foto'): void {
    this.menuUsuarioAberto.set(false);
    this.modoImagem.set(modo);
    this.fotoAberta.set(true);
  }

  /** Imagem atual do modal (foto do autônomo ou logo da clínica). */
  imagemAtual(): string | null {
    return this.modoImagem() === 'logo' ? this.user().logoClinica : this.user().foto;
  }

  fecharFoto(): void {
    this.fotoAberta.set(false);
  }

  onFotoSelecionada(event: Event): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    input.value = '';
    if (!arquivo) return;
    if (!/^image\/(png|jpe?g|gif)$/.test(arquivo.type)) {
      this.alertService.warning('Use uma imagem PNG, JPG ou GIF.');
      return;
    }
    if (arquivo.size > 5 * 1024 * 1024) {
      this.alertService.warning('A imagem deve ter no máximo 5 MB.');
      return;
    }
    this.enviandoFoto.set(true);
    const logo = this.modoImagem() === 'logo';
    const envio: Observable<string | null> = logo
      ? this.perfilService.enviarLogoClinica(arquivo).pipe(map((r) => r?.logo ?? null))
      : this.perfilService.enviarFoto(arquivo).pipe(map((r) => r?.foto ?? null));
    envio.subscribe({
      next: (imagem) => {
        this.enviandoFoto.set(false);
        this.userProfileService.atualizarPerfil({ clinicaLogo: imagem });
        this.alertService.success(logo ? 'Logo da clínica atualizada.' : 'Foto atualizada.');
      },
      error: (err) => {
        this.enviandoFoto.set(false);
        this.alertService.error(err?.error?.message || 'Erro ao enviar a foto.');
      },
    });
  }

  async removerFoto(): Promise<void> {
    const logo = this.modoImagem() === 'logo';
    const pergunta = logo ? 'Remover a logo da clínica?' : 'Remover a sua foto?';
    if (!(await this.alertService.confirm(pergunta, logo ? 'Remover logo' : 'Remover foto'))) return;
    (logo ? this.perfilService.removerLogoClinica() : this.perfilService.removerFoto()).subscribe({
      next: () => {
        this.userProfileService.atualizarPerfil({ clinicaLogo: null });
        this.alertService.success(logo ? 'Logo removida.' : 'Foto removida.');
      },
      error: (err) => this.alertService.error(err?.error?.message || 'Erro ao remover a foto.'),
    });
  }

  /** Abre a sessão na outra clínica e recarrega o sistema nela (nada da clínica anterior fica na tela). */
  trocarClinica(clinica: ClinicaAcesso): void {
    if (this.trocandoClinica()) return;
    this.trocandoClinica.set(true);
    this.authService.trocarClinica(clinica.id).subscribe({
      next: (response) => {
        this.authService.iniciarSessao(response);
        this.document.location.assign('/dashboard');
      },
      error: (err) => {
        this.trocandoClinica.set(false);
        this.alertService.error(err?.error?.message || 'Não foi possível abrir esta clínica.');
      },
    });
  }

  async sair(): Promise<void> {
    this.menuUsuarioAberto.set(false);
    if (await this.alertService.confirm('Deseja realmente sair do sistema?', 'Sair')) {
      this.authService.logout();
    }
  }
}
