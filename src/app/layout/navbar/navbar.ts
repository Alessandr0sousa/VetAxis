import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AutenticacaoService } from '@core/services';
import { ClinicaService } from '@features/clinicas';
import { PerfilService } from '@features/perfil';
import { ROLE_USUARIO_LABELS, RoleUsuario } from '@features/usuarios';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService, InstalacaoAppService } from '@shared/services';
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

  readonly menuUsuarioAberto = signal(false);

  // Foto do veterinário autônomo
  readonly fotoAberta = signal(false);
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
      /** No autônomo, o "logo da clínica" é a foto dele. */
      foto: profile?.autonomo ? this.clinicaService.urlLogo(profile?.clinicaLogo) : null,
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

  abrirFoto(): void {
    this.menuUsuarioAberto.set(false);
    this.fotoAberta.set(true);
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
    this.perfilService.enviarFoto(arquivo).subscribe({
      next: (r) => {
        this.enviandoFoto.set(false);
        this.userProfileService.atualizarPerfil({ clinicaLogo: r?.foto ?? null });
        this.alertService.success('Foto atualizada.');
      },
      error: (err) => {
        this.enviandoFoto.set(false);
        this.alertService.error(err?.error?.message || 'Erro ao enviar a foto.');
      },
    });
  }

  async removerFoto(): Promise<void> {
    if (!(await this.alertService.confirm('Remover a sua foto?', 'Remover foto'))) return;
    this.perfilService.removerFoto().subscribe({
      next: () => {
        this.userProfileService.atualizarPerfil({ clinicaLogo: null });
        this.alertService.success('Foto removida.');
      },
      error: (err) => this.alertService.error(err?.error?.message || 'Erro ao remover a foto.'),
    });
  }

  async sair(): Promise<void> {
    this.menuUsuarioAberto.set(false);
    if (await this.alertService.confirm('Deseja realmente sair do sistema?', 'Sair')) {
      this.authService.logout();
    }
  }
}
