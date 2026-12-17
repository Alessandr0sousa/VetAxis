import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AlertService, NotificacoesPushService, SituacaoPush } from '@shared/services';
import { NotificacoesPush } from './notificacoes-push';

describe('NotificacoesPush', () => {
  function montar(situacao: SituacaoPush) {
    const push = {
      situacao: signal<SituacaoPush>(situacao),
      carregar: jasmine.createSpy('carregar').and.resolveTo(),
      ativar: jasmine.createSpy('ativar').and.resolveTo(true),
      desativar: jasmine.createSpy('desativar').and.resolveTo(),
      testar: jasmine.createSpy('testar').and.resolveTo([{ aparelho: 1, servico: 'fcm.googleapis.com', ok: false, status: 403, motivo: 'Forbidden' }]),
    };
    const alert = jasmine.createSpyObj<AlertService>('AlertService', ['success', 'error', 'confirm']);
    alert.confirm.and.resolveTo(true);
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: NotificacoesPushService, useValue: push },
        { provide: AlertService, useValue: alert },
      ],
    });
    const fixture = TestBed.createComponent(NotificacoesPush);
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, push, alert };
  }

  it('desativado: oferece ativar e ativa pelo botão', async () => {
    const { el, push, alert } = montar('desativado');
    expect(push.carregar).toHaveBeenCalled();
    expect(el.textContent).toContain('48h e 24h antes de cada agendamento');
    el.querySelector('button')!.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(push.ativar).toHaveBeenCalled();
    expect(alert.success).toHaveBeenCalled();
  });

  it('iPhone fora do app instalado: orienta a instalar, sem botão', () => {
    const { el } = montar('instalar');
    expect(el.textContent).toContain('Tela de Início');
    expect(el.querySelector('button')).toBeNull();
  });

  it('ativado: mostra a situação e permite desativar', async () => {
    const { el, push } = montar('ativado');
    expect(el.textContent).toContain('Notificações ativadas neste aparelho');
    el.querySelectorAll('button')[1].click();
    await Promise.resolve();
    await Promise.resolve();
    expect(push.desativar).toHaveBeenCalled();
  });

  it('teste recusado: mostra a resposta do serviço de push', async () => {
    const { el, push, alert } = montar('ativado');
    el.querySelector('button')!.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(push.testar).toHaveBeenCalled();
    expect(alert.error.calls.mostRecent().args[0]).toContain('HTTP 403): Forbidden');
  });

  it('indisponível: não mostra nada', () => {
    expect(montar('indisponivel').el.textContent?.trim()).toBe('');
  });

  it('reconhece inscrição feita com outra chave VAPID', () => {
    const com = (bytes: number[]) => ({ options: { applicationServerKey: new Uint8Array(bytes).buffer } }) as unknown as PushSubscription;
    expect(NotificacoesPushService.mesmaChave(com([1, 2, 3, 255, 239]), 'AQID_-8')).toBeTrue();
    expect(NotificacoesPushService.mesmaChave(com([1, 2, 3, 255, 238]), 'AQID_-8')).toBeFalse();
    expect(NotificacoesPushService.mesmaChave({ options: {} } as unknown as PushSubscription, 'AQID_-8')).toBeTrue();
  });

  it('converte a chave VAPID de base64url para bytes', () => {
    expect(Array.from(NotificacoesPushService.bytes('AQID_-8'))).toEqual([1, 2, 3, 255, 239]);
  });
});
