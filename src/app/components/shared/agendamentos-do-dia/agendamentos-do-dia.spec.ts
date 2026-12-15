import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { AgendamentoCompleto, TipoAgendamento } from '@core/models';
import { UserProfileService } from '@infrastructure/storage';
import { AgendamentosDoDia } from './agendamentos-do-dia';

describe('AgendamentosDoDia', () => {
  const botoes = (role: string, tipo: TipoAgendamento, extra: Record<string, unknown> = {}): string[] => {
    TestBed.inject(UserProfileService).setUserProfile({
      nome: 'X', login: 'x@x.com', role, clinicaId: 1, clinicaNome: 'C', clinicaLogo: null, ...extra,
    });
    const fixture = TestBed.createComponent(AgendamentosDoDia);
    fixture.componentRef.setInput('tipo', tipo);
    fixture.componentRef.setInput('titulo', 'Atendimentos');
    fixture.detectChanges();
    fixture.componentInstance.carregando.set(false);
    fixture.componentInstance.itens.set([
      { id: 1, status: 'CONFIRMADO' },
      { id: 2, status: 'REALIZADO' },
    ] as unknown as AgendamentoCompleto[]);
    fixture.detectChanges();
    const lista: NodeListOf<HTMLElement> = fixture.nativeElement.querySelectorAll('.agendamento-card footer button');
    return [...lista].map((b) => (b.textContent ?? '').trim());
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AgendamentosDoDia],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  afterEach(() => TestBed.inject(UserProfileService).clearUserProfile());

  for (const tipo of [TipoAgendamento.CONSULTA, TipoAgendamento.EXAME, TipoAgendamento.CIRURGIA, TipoAgendamento.VACINA]) {
    it(`o atendente não inicia nem edita ${tipo.toLowerCase()}, e o veterinário sim`, () => {
      expect(botoes('ATENDENTE', tipo)).toEqual([]);
      TestBed.inject(UserProfileService).clearUserProfile();
      expect(botoes('VETERINARIO', tipo).length).toBe(2);
    });
  }

  it('o atendente continua nos serviços', () => {
    expect(botoes('ATENDENTE', TipoAgendamento.SERVICO).length).toBe(2);
  });

  it('veterinário, autônomo e administrador atendem consultas', () => {
    expect(botoes('VETERINARIO', TipoAgendamento.CONSULTA)).toEqual(['Iniciar consulta', 'Editar consulta']);
    expect(botoes('VETERINARIO', TipoAgendamento.CONSULTA, { autonomo: true }).length).toBe(2);
    expect(botoes('ADMIN', TipoAgendamento.CONSULTA).length).toBe(2);
  });
});
