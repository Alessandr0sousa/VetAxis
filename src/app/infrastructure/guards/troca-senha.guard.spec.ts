import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { AlertService } from '@shared/services';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { UserProfileService } from '../storage';
import { trocaSenhaGuard } from './troca-senha.guard';

describe('trocaSenhaGuard', () => {
  let perfil: UserProfileService;

  const executar = (url: string) =>
    TestBed.runInInjectionContext(() => trocaSenhaGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot));
  const definirPerfil = (trocarSenha?: boolean) =>
    perfil.setUserProfile({ nome: 'X', login: 'x@x.com', role: 'ADMIN', clinicaId: 1, clinicaNome: 'C', clinicaLogo: null, trocarSenha });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    perfil = TestBed.inject(UserProfileService);
  });

  afterEach(() => perfil.clearUserProfile());

  it('libera quem não tem troca pendente (inclusive sessões antigas, sem o campo)', () => {
    definirPerfil();
    expect(executar('/dashboard')).toBeTrue();
    definirPerfil(false);
    expect(executar('/clientes')).toBeTrue();
  });

  it('com a troca pendente, só abre a tela Alterar senha', () => {
    definirPerfil(true);
    expect(executar('/alterar-senha')).toBeTrue();
    expect(TestBed.inject(Router).serializeUrl(executar('/clientes?x=1') as UrlTree)).toBe('/alterar-senha');
  });

  it('403 de troca de senha leva para a tela, sem o aviso de permissão', () => {
    definirPerfil(false);
    const ir = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const aviso = spyOn(TestBed.inject(AlertService), 'error');
    const http = TestBed.inject(HttpTestingController);
    const chamar = (corpo: object) => {
      TestBed.inject(HttpClient).get('/x').subscribe({ error: () => undefined });
      http.expectOne('/x').flush(corpo, { status: 403, statusText: 'Forbidden' });
    };

    chamar({ detalhes: { codigo: 'TROCA_DE_SENHA' } });
    expect(perfil.getUserProfile()?.trocarSenha).toBeTrue();
    expect(ir).toHaveBeenCalledWith('/alterar-senha');
    expect(aviso).not.toHaveBeenCalled();

    chamar({ message: 'Sem acesso' });
    expect(aviso).toHaveBeenCalledTimes(1);
  });
});
