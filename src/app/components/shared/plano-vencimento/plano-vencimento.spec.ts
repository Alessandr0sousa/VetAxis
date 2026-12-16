import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PlanoConta } from '@features/planos';
import { UserProfileService } from '@infrastructure/storage';
import { PlanoVencimento } from './plano-vencimento';

describe('PlanoVencimento', () => {
  function emDias(dias: number): string {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    const dois = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
  }

  async function montar(dados: Partial<PlanoConta>, role = 'ADMIN'): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      imports: [PlanoVencimento],
      providers: [
        { provide: UserProfileService, useValue: { possuiPerfil: (roles: string[]) => roles.includes(role) } },
        provideRouter([]),
        provideZonelessChangeDetection(),
      ],
    });
    const fixture = TestBed.createComponent(PlanoVencimento);
    fixture.componentRef.setInput('plano', {
      plano: 'AUTONOMO', planoRotulo: 'Autônomo', planoEfetivoRotulo: 'Freemium', vencido: false, emTeste: true, ...dados,
    } as PlanoConta);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('avisa quantos dias faltam, com o botão para atualizar o plano', async () => {
    const el = await montar({ vencimento: emDias(5) });
    expect(el.textContent).toContain('Faltam 5 dias para o plano Autônomo vencer');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/meu-plano');
    expect(el.querySelector('a')?.textContent).toContain('Atualizar plano');
  });

  it('usa o singular e avisa no próprio dia', async () => {
    expect((await montar({ vencimento: emDias(1) })).textContent).toContain('Falta 1 dia para');
    TestBed.resetTestingModule();
    expect((await montar({ vencimento: emDias(0) })).textContent).toContain('vence hoje');
  });

  it('não aparece longe do vencimento nem sem vencimento', async () => {
    expect((await montar({ vencimento: emDias(11) })).querySelector('section')).toBeNull();
    TestBed.resetTestingModule();
    expect((await montar({ vencimento: null })).querySelector('section')).toBeNull();
  });

  it('teste vencido lista o que foi bloqueado; quem já pagou só vê os limites', async () => {
    const vencido = { vencimento: emDias(-2), vencido: true };
    expect((await montar(vencido)).textContent).toContain('Estão bloqueados o financeiro');
    TestBed.resetTestingModule();
    const pagante = (await montar({ ...vencido, emTeste: false })).textContent;
    expect(pagante).toContain('limites do plano Freemium');
    expect(pagante).not.toContain('bloqueados');
  });

  it('o ADMIN_SISTEMA muda o plano na tela Planos', async () => {
    const el = await montar({ vencimento: emDias(1) }, 'ADMIN_SISTEMA');
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/configuracoes/planos');
    expect(el.textContent).not.toContain('Fale com o administrador');
  });

  it('quem não pode mudar o plano é orientado a falar com o administrador', async () => {
    const el = await montar({ vencimento: emDias(3) }, 'ATENDENTE');
    expect(el.querySelector('a')).toBeNull();
    expect(el.textContent).toContain('. Fale com o administrador da clínica');
  });
});
