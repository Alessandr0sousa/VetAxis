import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UserProfileService } from '@infrastructure/storage';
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

  it('não pede a anamnese no agendamento e mostra o texto do botão', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('#anamnese')).toBeNull();
    expect(component.camposInvalidos().some((c) => c.includes('Anamnese'))).toBeFalse();
    expect(component.camposInvalidos()).toContain('Horário');
    expect(el.querySelector('form button[type="submit"]')?.textContent?.trim()).toBe('Agendar');
  });

  it('autônomo: o dia da escala mostra os horários, com os agendados como ocupados', () => {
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
    const dia = amanha.toLocaleDateString('pt-BR');
    tela.componentInstance.onDiaSelecionado(dia);
    responder('agendamentos', [{ id: 9, dia, horario: '08:00', tipoAgendamento: 'CONSULTA', veterinario: { id: 4 }, status: 'AGENDADO' }]);
    tela.detectChanges();

    const opcoes: NodeListOf<HTMLElement> = tela.nativeElement.querySelectorAll('.horario-option');
    expect([...opcoes].map((o) => o.textContent?.trim())).toEqual(['07:00', '08:00', '09:00']);
    expect([...opcoes].map((o) => o.classList.contains('horario-agendado'))).toEqual([false, true, false]);
    perfil.clearUserProfile();
  });
});
