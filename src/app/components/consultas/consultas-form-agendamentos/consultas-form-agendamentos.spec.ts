import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';

import { ConsultasFormAgendamentos } from './consultas-form-agendamentos';

describe('ConsultasFormAgendamentos', () => {
  let component: ConsultasFormAgendamentos;
  let fixture: ComponentFixture<ConsultasFormAgendamentos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConsultasFormAgendamentos],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    })
    .compileComponents();

    fixture = TestBed.createComponent(ConsultasFormAgendamentos);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('horário ocupado: confirma o encaixe e reenvia; sem confirmar, não reenvia', async () => {
    const http = TestBed.inject(HttpTestingController);
    const confirmar = spyOn(TestBed.inject(AlertService), 'confirm').and.resolveTo(true);
    spyOn(TestBed.inject(AlertService), 'success');
    const ocupado = { message: 'Horário ocupado', detalhes: { codigo: 'HORARIO_OCUPADO', permiteEncaixe: true } };
    const dto = { dia: '07/01/2030', horario: '09:00', duracaoMinutos: 45, veterinario: { id: 1 }, pet: { id: 2 }, consulta: {} };
    const envio = () => http.expectOne((r) => r.method === 'POST');

    (component as any).enviar(dto);
    const primeiro = envio();
    expect(primeiro.request.body.duracaoMinutos).toBe(45);
    expect(primeiro.request.body.confirmarEncaixe).toBeFalse();
    primeiro.flush(ocupado, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    const segundo = envio();
    expect(segundo.request.body.confirmarEncaixe).toBeTrue();

    confirmar.and.resolveTo(false);
    segundo.flush(ocupado, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    http.expectNone((r) => r.method === 'POST');
    expect(component.salvando()).toBeFalse();
  });

  it('não pede a anamnese no agendamento e mostra o texto do botão', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('#anamnese')).toBeNull();
    expect(component.camposInvalidos().some((c) => c.includes('Anamnese'))).toBeFalse();
    expect(component.camposInvalidos()).toContain('Horário');
    expect(el.querySelector('form button[type="submit"]')?.textContent?.trim()).toBe('Agendar');
  });

  it('autônomo: o dia da escala mostra os horários, com os agendados como ocupados', async () => {
    const perfil = TestBed.inject(UserProfileService);
    perfil.setUserProfile({
      nome: 'Ana', login: 'ana@x.com', role: 'VETERINARIO', clinicaId: 2, clinicaNome: 'C', clinicaLogo: null, autonomo: true, veterinarioId: 4,
    });
    const tela = TestBed.createComponent(ConsultasFormAgendamentos);
    tela.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const responder = (trecho: string, content: unknown[]) =>
      http.match((r) => r.url.includes(trecho)).filter((r) => !r.cancelled).forEach((r) => r.flush({ content }));

    const amanha = new Date();
    amanha.setDate(amanha.getDate() + 1);
    responder('/pets', []);
    responder('/veterinarios', [{ id: 4, nome: 'Ana' }]);
    responder('escala-veterinarios', [
      { id: 1, veterinarioId: 4, ano: amanha.getFullYear(), mes: amanha.getMonth() + 1, dia: amanha.getDate(), horaInicio: '07:00', horaFim: '10:00' },
    ]);
    await tela.whenStable();
    expect(tela.componentInstance.diasHabilitados().length).toBe(1);
    const dia = amanha.toLocaleDateString('pt-BR');
    tela.componentInstance.onDiaSelecionado(dia);
    await tela.whenStable();
    const pedido = http.expectOne((r) => r.url.endsWith('/agendamentos/horarios-livres'));
    expect(pedido.request.params.get('veterinarioId')).toBe('4');
    const horario = (h: number, livre: boolean) => ({ horario: `0${h}:00`, fim: `0${h}:30`, livre, passou: false });
    pedido.flush({
      veterinarioId: 4, dia, duracaoMinutos: 30, escala: [{ inicio: '07:00', fim: '10:00' }],
      horarios: [horario(7, true), horario(8, false), horario(9, true)],
    });
    await tela.whenStable();

    const opcoes: NodeListOf<HTMLElement> = tela.nativeElement.querySelectorAll('app-escolha-horario .opcao');
    expect([...opcoes].map((o) => o.textContent?.trim())).toEqual(['07:00', '08:00', '09:00']);
    expect([...opcoes].map((o) => o.classList.contains('ocupado'))).toEqual([false, true, false]);
    perfil.clearUserProfile();
  });
});
