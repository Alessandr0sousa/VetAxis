import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { UserProfileService } from '../storage';
import { autonomoGuard } from './autonomo.guard';
import { PERFIS_ADMIN } from './perfis';

describe('autonomoGuard', () => {
  let perfil: UserProfileService;

  const executar = (url: string) =>
    TestBed.runInInjectionContext(() =>
      autonomoGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    );

  const definirPerfil = (extra: Record<string, unknown>) =>
    perfil.setUserProfile({ nome: 'X', login: 'x@x.com', role: 'VETERINARIO', clinicaId: 1, clinicaNome: 'C', clinicaLogo: null, ...extra });

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideRouter([])] });
    perfil = TestBed.inject(UserProfileService);
  });

  afterEach(() => perfil.clearUserProfile());

  it('libera tudo para quem não é autônomo', () => {
    definirPerfil({});
    expect(executar('/internacoes')).toBeTrue();
  });

  it('libera as telas da equipe para o autônomo', () => {
    definirPerfil({ autonomo: true });
    expect(executar('/dashboard')).toBeTrue();
    expect(executar('/agenda/exames')).toBeTrue();
    expect(executar('/estoque/produtos')).toBeTrue();
    expect(executar('/escala')).toBeTrue();
  });

  it('bloqueia veterinários, funcionários, cirurgias e internações para o autônomo', () => {
    definirPerfil({ autonomo: true });
    const router = TestBed.inject(Router);
    for (const url of ['/veterinarios', '/funcionarios', '/agenda/cirurgias', '/internacoes']) {
      expect(router.serializeUrl(executar(url) as UrlTree)).toBe('/dashboard');
    }
  });

  it('trata o autônomo como ADMIN e deixa só ADMINs/autônomo gerenciarem estoque', () => {
    definirPerfil({ autonomo: true });
    expect(perfil.possuiPerfil(PERFIS_ADMIN)).toBeTrue();
    expect(perfil.podeGerenciarEstoque()).toBeTrue();
    definirPerfil({ role: 'ATENDENTE' });
    expect(perfil.possuiPerfil(PERFIS_ADMIN)).toBeFalse();
    expect(perfil.podeGerenciarEstoque()).toBeFalse();
    definirPerfil({ role: 'ADMIN' });
    expect(perfil.podeGerenciarEstoque()).toBeTrue();
  });
});
