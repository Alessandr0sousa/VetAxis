import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { UserProfile } from '../../models/user-profile.model';

/**
 * Service responsible for managing user profile data in sessionStorage.
 * Handles SSR-compatible persistent storage of user information.
 */
@Injectable({
  providedIn: 'root',
})
export class UserProfileService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly userProfile = signal<UserProfile | null>(null);
  private readonly storageKey = 'userProfile';

  constructor() {
    // Leitura síncrona: o perfil precisa existir antes da navegação inicial (guard).
    this.loadUserProfile();
  }

  setUserProfile(profile: UserProfile): void {
    this.userProfile.set(profile);
    if (this.isBrowser()) {
      sessionStorage.setItem(this.storageKey, JSON.stringify(profile));
    }
  }

  /** Atualiza só alguns campos do perfil logado (ex.: logo/nome da clínica editados). */
  atualizarPerfil(parcial: Partial<UserProfile>): void {
    const atual = this.userProfile();
    if (atual) this.setUserProfile({ ...atual, ...parcial });
  }

  getUserProfile(): UserProfile | null {
    return this.userProfile();
  }

  isProfileValid(): boolean {
    const profile = this.userProfile();
    return !!(profile && profile.clinicaId && profile.clinicaId > 0);
  }

  ehAutonomo(): boolean {
    return !!this.userProfile()?.autonomo;
  }

  /**
   * O usuário tem algum dos perfis? O veterinário autônomo é o ADMIN da própria clínica,
   * então também conta como 'ADMIN'.
   */
  possuiPerfil(roles: readonly string[]): boolean {
    const p = this.userProfile();
    if (!p) return false;
    return roles.includes(p.role) || (!!p.autonomo && roles.includes('ADMIN'));
  }

  /** Cadastra/edita/exclui itens de estoque e faz AJUSTE: ADMINs da clínica e o autônomo. */
  podeGerenciarEstoque(): boolean {
    return this.possuiPerfil(['ADMIN', 'ADMIN_SISTEMA']);
  }

  getClinicaId(): number {
    const profile = this.userProfile();
    return profile?.clinicaId ?? 0;
  }

  clearUserProfile(): void {
    this.userProfile.set(null);
    if (this.isBrowser()) {
      sessionStorage.removeItem(this.storageKey);
    }
  }

  private loadUserProfile(): void {
    if (!this.isBrowser()) {
      return;
    }

    const profile = sessionStorage.getItem(this.storageKey);
    if (profile) {
      try {
        this.userProfile.set(JSON.parse(profile));
      } catch {
        console.error('Failed to parse user profile from storage');
        this.userProfile.set(null);
      }
    }
  }

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }
}
