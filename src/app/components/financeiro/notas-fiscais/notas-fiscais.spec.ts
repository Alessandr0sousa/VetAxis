import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { FinanceiroNotasFiscais } from './notas-fiscais';

describe('FinanceiroNotasFiscais', () => {
  it('filtra as notas pelos botões de situação, com a contagem de cada uma', () => {
    TestBed.configureTestingModule({
      imports: [FinanceiroNotasFiscais],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    const totais: Record<string, number> = { '': 4, AUTORIZADA: 1, PROCESSANDO: 0, ERRO: 3, CANCELADA: 0 };
    const responder = (): string[] => http.match((r) => r.url.endsWith('/notas-fiscais')).map((req) => {
      const status = req.request.params.get('status') ?? '';
      req.flush({ content: [], number: 0, totalPages: 1, totalElements: totais[status] });
      return `${status}|${req.request.params.get('size')}`;
    });
    const fixture = TestBed.createComponent(FinanceiroNotasFiscais);
    fixture.detectChanges();
    responder();
    fixture.detectChanges();

    const botoes = (): HTMLButtonElement[] => [...fixture.nativeElement.querySelectorAll('.situacoes button')] as HTMLButtonElement[];
    expect(botoes().map((b) => b.textContent?.replace(/\s+/g, ' ').trim()))
      .toEqual(['4 Todas', '1 Autorizadas', '0 Processando', '3 Com erro', '0 Canceladas']);
    expect(botoes().map((b) => b.disabled)).toEqual([false, false, true, false, true]);

    botoes()[3].click();
    fixture.detectChanges();
    expect(botoes().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false', 'true', 'false']);
    expect(responder()).toContain('ERRO|20');
  });
});
