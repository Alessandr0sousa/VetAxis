import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { FinanceiroDespesas } from './despesas';

describe('FinanceiroDespesas', () => {
  it('filtra as despesas pelos botões de situação, com a contagem de cada uma', () => {
    TestBed.configureTestingModule({
      imports: [FinanceiroDespesas],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    const totais: Record<string, number> = { ABERTA: 3, VENCIDA: 0, PAGA: 2, '': 5 };
    const responder = (): string[] => http.match((r) => r.url.endsWith('/despesas')).map((req) => {
      const status = req.request.params.get('situacao') ?? '';
      req.flush({ content: [], number: 0, totalPages: 1, totalElements: totais[status] });
      return `${status}|${req.request.params.get('size')}`;
    });
    const fixture = TestBed.createComponent(FinanceiroDespesas);
    fixture.detectChanges();
    responder();
    fixture.detectChanges();

    const botoes = (): HTMLButtonElement[] => [...fixture.nativeElement.querySelectorAll('.situacoes button')] as HTMLButtonElement[];
    expect(botoes().map((b) => b.textContent?.replace(/\s+/g, ' ').trim()))
      .toEqual(['3 A pagar', '0 Vencidas', '2 Pagas', '5 Todas']);
    expect(botoes().map((b) => b.disabled)).toEqual([false, true, false, false]);

    botoes()[2].click();
    fixture.detectChanges();
    expect(botoes().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true', 'false']);
    expect(responder()).toContain('PAGA|20');
  });
});
