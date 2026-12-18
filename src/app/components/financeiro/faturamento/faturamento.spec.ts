import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { Conta, PreviaNotaFiscal } from '@features/financeiro';
import { AlertService } from '@shared/services';
import { navegacaoWhatsapp } from '@shared/utils';
import { FinanceiroFaturamento } from './faturamento';

describe('FinanceiroFaturamento', () => {
  it('filtra as contas pelos botões de situação, com a contagem de cada uma', () => {
    TestBed.configureTestingModule({
      imports: [FinanceiroFaturamento],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    const totais: Record<string, number> = { 'ABERTA,PARCIAL': 3, PAGA: 2, CANCELADA: 0, '': 5 };
    const responder = (): string[] => http.match((r) => r.url.endsWith('/contas')).map((req) => {
      const status = req.request.params.get('status') ?? '';
      req.flush({ content: [], number: 0, totalPages: 1, totalElements: totais[status] });
      return `${status}|${req.request.params.get('size')}`;
    });
    const fixture = TestBed.createComponent(FinanceiroFaturamento);
    fixture.componentInstance.aba.set('contas');
    fixture.detectChanges();
    responder();
    fixture.detectChanges();

    const botoes = (): HTMLButtonElement[] => [...fixture.nativeElement.querySelectorAll('.situacoes button')] as HTMLButtonElement[];
    expect(botoes().map((b) => b.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['3 A receber', '2 Pagas', '0 Canceladas', '5 Todas']);
    expect(botoes().map((b) => b.disabled)).toEqual([false, false, true, false]);

    botoes()[1].click();
    fixture.detectChanges();
    expect(botoes().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false']);
    expect(responder()).toContain('PAGA|20');
  });

  it('abre o WhatsApp Desktop com a mensagem da nota e avisa se a API recusar', () => {
    TestBed.configureTestingModule({
      imports: [FinanceiroFaturamento],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    const componente = TestBed.createComponent(FinanceiroFaturamento).componentInstance;
    const conta = { id: 1, notaFiscal: { id: 9, status: 'AUTORIZADA' } } as unknown as Conta;
    const ir = spyOn(navegacaoWhatsapp, 'ir');
    const erro = spyOn(TestBed.inject(AlertService), 'error');
    const pedido = () => http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/financeiro/notas-fiscais/9/whatsapp'));
    jasmine.clock().install();
    try {
      componente.whatsappNota(conta);
      pedido().flush({ telefone: null, mensagem: 'Olá!', link: 'https://x/d.pdf', url: 'https://wa.me/?text=Ol%C3%A1!' });
      expect(ir).toHaveBeenCalledWith('whatsapp://send?text=Ol%C3%A1%21');
      window.dispatchEvent(new Event('blur')); // o aplicativo assumiu o foco
      jasmine.clock().tick(2000);

      componente.whatsappNota(conta);
      pedido().flush({ message: 'Só é possível enviar uma nota autorizada' }, { status: 400, statusText: 'Bad Request' });
      expect(erro).toHaveBeenCalledWith('Só é possível enviar uma nota autorizada');
      expect(ir).toHaveBeenCalledTimes(1);
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('abre a emissão da NFS-e por cima do detalhe da conta', () => {
    TestBed.configureTestingModule({
      imports: [FinanceiroFaturamento],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(FinanceiroFaturamento);
    const conta = {
      id: 1, descricao: 'Consulta', data: '2026-12-15', status: 'PAGA', total: 250, restante: 0, recebido: 250, itens: [], recebimentos: [],
    } as unknown as Conta;
    const previa = { contaId: 1, valor: 250, discriminacao: 'Consulta', ambiente: 'HOMOLOGACAO', avisos: [] } as unknown as PreviaNotaFiscal;
    fixture.componentInstance.detalhe.set(conta);
    fixture.componentInstance.emissao.set({ conta, previa, valor: 250, discriminacao: 'Consulta' });
    fixture.detectChanges();

    // Mesma camada (z-index): fica por cima o que vem por último
    const titulos: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.internacao-dialog-overlay .modal-title');
    expect([...titulos].map((t) => t.textContent?.trim())).toEqual(['Consulta', 'Emitir NFS-e']);
  });
});
