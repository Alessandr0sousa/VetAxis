import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { Dashboard } from './dashboard';
import { ClientesService } from '@features/clientes';
import { PetService } from '@features/pets';
import { InternacaoService } from '@features/internacoes';
import { AgendamentosService } from '@features/agendamentos';
import { EscalaVeterinariosService, VeterinarioService } from '@features/veterinarios';
import { AlertService } from '@shared/services';
import { PlanoService } from '@features/planos';
import { AlertaVacina, VacinaAlertasService } from '@features/vacinas';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;

  const clientesServiceMock = {
    listar: () =>
      of({
        content: [],
        totalElements: 0,
        totalPages: 0,
        size: 1,
        number: 0,
        first: true,
        last: true,
      }),
  };

  const petServiceMock = {
    listar: () =>
      of({
        content: [],
        totalElements: 0,
        totalPages: 0,
        size: 1,
        number: 0,
        first: true,
        last: true,
      }),
  };

  const internacaoServiceMock = {
    listar: () =>
      of({
        content: [],
        totalElements: 0,
        totalPages: 0,
        size: 20,
        number: 0,
        first: true,
        last: true,
      }),
  };

  const agendamentosServiceMock = {
    buscarPorCampo: () =>
      of({
        content: [],
        totalElements: 0,
        totalPages: 0,
        size: 200,
        number: 0,
        first: true,
        last: true,
      }),
  };

  const veterinarioServiceMock = {
    listar: () =>
      of({
        content: [],
        totalElements: 0,
        totalPages: 0,
        size: 200,
        number: 0,
        first: true,
        last: true,
      }),
  };

  const escalaServiceMock = {
    buscar: () => of({ content: [] }),
  };

  const planoServiceMock = {
    meu: () =>
      of({
        clinicaId: 1, nome: 'Clínica', tipo: 'CLINICA', ativo: true,
        plano: 'CLINICA_ESSENCIAL', planoRotulo: 'Clínica Essencial', vencimento: null, vencido: false,
        planoEfetivo: 'CLINICA_ESSENCIAL', planoEfetivoRotulo: 'Clínica Essencial',
        limites: {
          usuarios: 3, pets: null, clientes: null, servicos: null, medicamentos: null, produtos: null,
          agendamentosMes: null, orcamentosMes: null, janelaEscalaDias: null, diasEscala: null,
        },
        uso: { usuarios: 1, pets: 0, clientes: 0, servicos: 0, medicamentos: 0, produtos: 0, agendamentosMes: 0, orcamentosMes: 0 },
        recursos: { exames: true, vacinas: true, historicoPet: true, financeiro: true },
        cobranca: { plano: 149, usuariosExtras: 0, valorUsuariosExtras: 0, total: 149 },
      }),
  };

  const alertaTygra: AlertaVacina = {
    vacinaId: 7, agendamentoId: 70, petId: 3, pet: 'Tygra', clienteId: 2, cliente: 'Ana', telefone: '(11) 99999-0000',
    veterinarioId: 1, veterinario: 'Dr. João', vacina: 'V10', estoqueItemId: 5, aplicadaEm: '2026-12-07',
    doseAplicada: '1ª dose de 3', proximaDoseNumero: 2, proxima: '2ª dose de 3', proximaDose: '2026-12-28',
    dias: 3, situacao: 'PROXIMA',
  };

  const vacinaAlertasServiceMock = {
    alertas: () => of({ dias: 15, alertas: [alertaTygra] }),
  };

  const alertServiceMock = {
    error: jasmine.createSpy('error'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        { provide: ClientesService, useValue: clientesServiceMock },
        { provide: PetService, useValue: petServiceMock },
        { provide: InternacaoService, useValue: internacaoServiceMock },
        { provide: AgendamentosService, useValue: agendamentosServiceMock },
        { provide: VeterinarioService, useValue: veterinarioServiceMock },
        { provide: EscalaVeterinariosService, useValue: escalaServiceMock },
        { provide: AlertService, useValue: alertServiceMock },
        { provide: PlanoService, useValue: planoServiceMock },
        { provide: VacinaAlertasService, useValue: vacinaAlertasServiceMock },
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideZonelessChangeDetection(),
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('mostra as vacinas a vencer com a próxima dose e o prazo', () => {
    const texto = (fixture.nativeElement as HTMLElement).querySelector('app-vacinas-a-vencer')?.textContent ?? '';
    expect(texto).toContain('V10 de Tygra · 2ª dose de 3');
    expect(texto).toContain('28/12');
    expect(texto).toContain('vence em 3 dias');
    expect(texto).toContain('(11) 99999-0000');
  });
});
