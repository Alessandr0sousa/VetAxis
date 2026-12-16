import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EscolhaHorario } from './escolha-horario';

const resposta = {
  veterinarioId: 1,
  dia: '2030-01-07',
  duracaoMinutos: 30,
  escala: [{ inicio: '08:00', fim: '18:00' }],
  horarios: [
    { horario: '08:00', fim: '08:30', livre: true, passou: true },
    { horario: '09:00', fim: '09:30', livre: true, passou: false },
    { horario: '14:00', fim: '14:30', livre: false, passou: false },
  ],
};

describe('EscolhaHorario', () => {
  let fixture: ComponentFixture<EscolhaHorario>;
  let http: HttpTestingController;
  const tela = () => fixture.nativeElement as HTMLElement;
  const pedido = () => http.expectOne((r) => r.url.endsWith('/agendamentos/horarios-livres'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EscolhaHorario],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EscolhaHorario);
    fixture.componentRef.setInput('tipo', 'CONSULTA');
    await fixture.whenStable();
  });

  async function carregar(): Promise<void> {
    fixture.componentRef.setInput('veterinarioId', 1);
    fixture.componentRef.setInput('dia', '2030-01-07');
    await fixture.whenStable();
    pedido().flush(resposta);
    await fixture.whenStable();
  }

  it('só consulta com veterinário e dia', () => {
    http.expectNone(() => true);
    expect(tela().textContent).toContain('Selecione o veterinário e o dia');
  });

  it('mostra os horários por período, sem os que já passaram', async () => {
    await carregar();
    expect([...tela().querySelectorAll('.periodo')].map((e) => e.textContent)).toEqual(['Manhã', 'Tarde']);
    expect([...tela().querySelectorAll('.opcao')].map((e) => e.textContent)).toEqual(['09:00', '14:00']);
  });

  it('horário ocupado pode ser escolhido, com aviso de encaixe', async () => {
    await carregar();
    tela().querySelector<HTMLButtonElement>('.opcao.ocupado')!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.horario()).toBe('14:00');
    expect(tela().textContent).toContain('confirmar o encaixe');
  });

  it('avisa quando o horário digitado fica fora da escala', async () => {
    await carregar();
    fixture.componentInstance.horario.set('19:00');
    await fixture.whenStable();
    expect(tela().querySelector<HTMLInputElement>('input[type=time]')!.value).toBe('19:00');
    expect(tela().textContent).toContain('Fora da escala');
  });

  it('mudar a duração refaz a consulta', async () => {
    await carregar();
    fixture.componentInstance.mudarDuracao('60');
    await fixture.whenStable();
    expect(pedido().request.params.get('duracaoMinutos')).toBe('60');
  });
});
