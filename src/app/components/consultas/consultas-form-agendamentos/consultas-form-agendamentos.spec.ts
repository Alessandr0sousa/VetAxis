import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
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
});
