import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PlanoConta, PlanoService } from '@features/planos';
import { PlanoAviso } from './plano-aviso';

describe('PlanoAviso', () => {
  function texto(vencido: boolean): string {
    const plano = {
      planoRotulo: 'Autônomo',
      planoEfetivoRotulo: vencido ? 'Freemium' : 'Autônomo',
      vencimento: '2026-12-10',
      vencido,
      uso: { usuarios: 1, pets: 2 },
      limites: { usuarios: 1, pets: vencido ? 50 : null },
    } as unknown as PlanoConta;
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter([]), { provide: PlanoService, useValue: { meu: () => of(plano) } }],
    });
    const fixture = TestBed.createComponent(PlanoAviso);
    fixture.componentRef.setInput('compacto', true);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('plano vencido: mostra o Freemium e qual plano venceu', () => {
    const t = texto(true);
    expect(t).toContain('Plano Freemium');
    expect(t).toContain('Autônomo venceu em 10/12/2026');
  });

  it('plano em dia: mostra o plano contratado', () => {
    const t = texto(false);
    expect(t).toContain('Plano Autônomo');
    expect(t).not.toContain('venceu');
  });
});
