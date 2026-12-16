import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { Orcamentos } from './orcamentos';

describe('Orcamentos', () => {
  it('filtra os orçamentos pelos botões de situação, com a contagem de cada uma', () => {
    TestBed.configureTestingModule({
      imports: [Orcamentos],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    const totais: Record<string, number> = { PENDENTE: 3, ABERTO: 1, ENVIADO: 2, APROVADO: 4, RECUSADO: 0, EXPIRADO: 0, '': 7 };
    const responder = (): string[] => http.match((r) => r.url.endsWith('/orcamentos')).map((req) => {
      const status = req.request.params.get('status') ?? '';
      req.flush({ content: [], number: 0, totalPages: 1, totalElements: totais[status] });
      return `${status}|${req.request.params.get('size')}`;
    });
    const fixture = TestBed.createComponent(Orcamentos);
    fixture.detectChanges();
    responder();
    fixture.detectChanges();

    const botoes = (): HTMLButtonElement[] => [...fixture.nativeElement.querySelectorAll('.situacoes button')] as HTMLButtonElement[];
    expect(botoes().map((b) => b.textContent?.replace(/\s+/g, ' ').trim()))
      .toEqual(['3 Aguardando resposta', '1 Abertos', '2 Enviados', '4 Aprovados', '0 Recusados', '0 Expirados', '7 Todos']);
    expect(botoes().map((b) => b.disabled)).toEqual([false, false, false, false, true, true, false]);

    botoes()[3].click();
    fixture.detectChanges();
    expect(botoes().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false', 'true', 'false', 'false', 'false']);
    expect(responder()).toContain('APROVADO|20');
  });
});
