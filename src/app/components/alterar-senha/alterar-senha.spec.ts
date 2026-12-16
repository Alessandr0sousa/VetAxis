import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthTokenService, UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { AlterarSenha } from './alterar-senha';

describe('AlterarSenha', () => {
  let fixture: ComponentFixture<AlterarSenha>;
  let tela: AlterarSenha;
  let http: HttpTestingController;
  let perfil: UserProfileService;
  const usuario = { id: 1, nome: 'Ana', login: 'ana@x.com', role: 'ATENDENTE', clinicaId: 1, clinicaNome: 'C', clinicaLogo: null };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AlterarSenha],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    perfil = TestBed.inject(UserProfileService);
    perfil.setUserProfile({ ...usuario, trocarSenha: true });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AlterarSenha);
    tela = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    perfil.clearUserProfile();
    TestBed.inject(AuthTokenService).clearToken();
  });

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('só envia quando a nova senha atende a todos os requisitos', () => {
    const faltando = (novaSenha: string) => {
      tela.form.patchValue({ senhaAtual: 'Atual@123', novaSenha, confirmacao: novaSenha });
      tela.salvar();
      return tela.requisitos().map((r, i) => (r.ok ? -1 : i)).filter((i) => i >= 0);
    };
    expect(faltando('Ab@1')).toEqual([0]);
    expect(faltando('minuscula@1')).toEqual([1]);
    expect(faltando('SemNumero@')).toEqual([2]);
    expect(faltando('SemSimbolo1')).toEqual([3]);
    expect(faltando('Atual@123')).toEqual([4]);
    http.expectNone(() => true);

    tela.form.patchValue({ novaSenha: 'Nova@Senha1', confirmacao: 'Nova@Senha2' });
    tela.salvar();
    expect(tela.confirmacaoDiferente()).toBeTrue();
    http.expectNone(() => true);
  });

  it('troca a senha, guarda a nova sessão e vai para o dashboard', () => {
    const ir = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    spyOn(TestBed.inject(AlertService), 'success');
    tela.form.setValue({ senhaAtual: 'antiga', novaSenha: 'Nova@Senha1', confirmacao: 'Nova@Senha1' });
    tela.salvar();
    const req = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/auth/senha'));
    expect(req.request.body).toEqual({ senhaAtual: 'antiga', novaSenha: 'Nova@Senha1', confirmacao: 'Nova@Senha1' });
    req.flush({ ...usuario, token: 'novo', trocarSenha: false, google: false });
    expect(perfil.getUserProfile()?.trocarSenha).toBeFalse();
    expect(TestBed.inject(AuthTokenService).getToken()).toBe('novo');
    expect(ir).toHaveBeenCalledWith('/dashboard');
  });

  it('mostra o erro da API e deixa tentar de novo', () => {
    tela.form.setValue({ senhaAtual: 'errada', novaSenha: 'Nova@Senha1', confirmacao: 'Nova@Senha1' });
    tela.salvar();
    http.expectOne(() => true).flush({ message: 'A senha atual está incorreta' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(texto()).toContain('A senha atual está incorreta');
    expect(tela.salvando()).toBeFalse();
  });

  it('oferece Sair na troca obrigatória e Cancelar na voluntária', () => {
    expect(texto()).toContain('Sair');
    expect(texto()).not.toContain('Cancelar');
    perfil.atualizarPerfil({ trocarSenha: false });
    fixture.detectChanges();
    expect(texto()).toContain('Cancelar');
    expect(texto()).not.toContain('Sair');
  });
});
