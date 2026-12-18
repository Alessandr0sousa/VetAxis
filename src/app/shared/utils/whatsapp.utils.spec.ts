import { of } from 'rxjs';
import { abrirWhatsapp, ehCelular, linksWhatsapp, navegacaoWhatsapp } from './whatsapp.utils';

describe('whatsapp.utils', () => {
  it('converte o link wa.me da API para o aplicativo e para o WhatsApp Web', () => {
    expect(linksWhatsapp('https://wa.me/5511999998888?text=Ol%C3%A1%2C%20segue%20o%20link%3A%20https%3A%2F%2Fx.com%2Fa%3Fb%3D1')).toEqual({
      app: 'whatsapp://send?phone=5511999998888&text=Ol%C3%A1%2C%20segue%20o%20link%3A%20https%3A%2F%2Fx.com%2Fa%3Fb%3D1',
      web: 'https://web.whatsapp.com/send?phone=5511999998888&text=Ol%C3%A1%2C%20segue%20o%20link%3A%20https%3A%2F%2Fx.com%2Fa%3Fb%3D1',
    });
    // Sem telefone: o WhatsApp pede o contato
    expect(linksWhatsapp('https://wa.me/?text=Oi')?.app).toBe('whatsapp://send?text=Oi');
    expect(linksWhatsapp('https://exemplo.com/x')).toBeNull();
    expect(linksWhatsapp('nada')).toBeNull();
  });

  it('reconhece celular e tablet', () => {
    expect(ehCelular('Mozilla/5.0 (Linux; Android 14) Mobile', 5)).toBeTrue();
    expect(ehCelular('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', 5)).toBeTrue();
    expect(ehCelular('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBeTrue(); // iPad
    expect(ehCelular('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toBeFalse();
  });

  describe('no computador', () => {
    let ir: jasmine.Spy;
    beforeEach(() => {
      jasmine.clock().install();
      ir = spyOn(navegacaoWhatsapp, 'ir');
    });
    afterEach(() => jasmine.clock().uninstall());

    const resposta = of({ url: 'https://wa.me/?text=Oi' });

    it('abre o aplicativo e, se ele assumir o foco, não abre o WhatsApp Web', () => {
      if (ehCelular()) return pending('teste de computador');
      const abrir = spyOn(window, 'open');
      const aoAbrir = jasmine.createSpy('aoAbrir');
      abrirWhatsapp(resposta, { aoFalhar: fail, semApp: fail, aoAbrir });
      expect(ir).toHaveBeenCalledWith('whatsapp://send?text=Oi');
      expect(aoAbrir).toHaveBeenCalled();
      window.dispatchEvent(new Event('blur'));
      jasmine.clock().tick(2000);
      expect(abrir).not.toHaveBeenCalled();
    });

    it('sem o aplicativo, abre o WhatsApp Web; com a aba bloqueada, pede um clique', () => {
      if (ehCelular()) return pending('teste de computador');
      const abrir = spyOn(window, 'open').and.returnValue(null);
      const semApp = jasmine.createSpy('semApp');
      abrirWhatsapp(resposta, { aoFalhar: fail, semApp });
      jasmine.clock().tick(2000);
      expect(abrir).toHaveBeenCalledWith('https://web.whatsapp.com/send?text=Oi', '_blank');
      expect(semApp).toHaveBeenCalledWith('https://web.whatsapp.com/send?text=Oi');
    });
  });
});
