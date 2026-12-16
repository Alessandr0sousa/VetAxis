import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  it('só culpa a senha quando a API recusa o login', () => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const pagina = TestBed.runInInjectionContext(() => new LoginPage());
    const http = TestBed.inject(HttpTestingController);
    const falhar = (status: number) => {
      pagina.form.setValue({ email: 'a@x.com', password: 'segredo' });
      pagina.onSubmit();
      const req = http.expectOne((r) => r.url.endsWith('/login'));
      if (status) req.flush({}, { status, statusText: 'Erro' });
      else req.error(new ProgressEvent('error'));
      return pagina.errorMessage();
    };

    expect(falhar(401)).toContain('E-mail ou senha inválidos');
    expect(falhar(0)).toContain('conectar ao servidor');
    expect(falhar(429)).toContain('Muitas tentativas');
    expect(falhar(500)).toContain('Tente de novo em instantes');
  });
});
