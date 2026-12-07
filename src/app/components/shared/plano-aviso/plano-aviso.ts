import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { PlanoConta, PlanoService } from '@features/planos';

/** Dias para o vencimento a partir dos quais o aviso fica em destaque. */
const AVISAR_VENCIMENTO_EM_DIAS = 10;

/**
 * Plano da conta logada no Dashboard: uso x limites, usuários extras (cobrados à parte) e
 * vencimento. Fica em destaque quando o plano venceu, vence em breve ou os pets chegam a 80% do limite.
 */
@Component({
  selector: 'app-plano-aviso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plano-aviso.html',
  styleUrl: './plano-aviso.scss',
})
export class PlanoAviso implements OnInit {
  private readonly service = inject(PlanoService);

  readonly plano = signal<PlanoConta | null>(null);

  readonly diasParaVencer = computed(() => {
    const v = this.plano()?.vencimento;
    if (!v) return null;
    const [a, m, d] = v.split('-').map(Number);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return Math.round((new Date(a, m - 1, d).getTime() - hoje.getTime()) / 86_400_000);
  });

  readonly mensagem = computed(() => {
    const p = this.plano();
    if (!p) return '';
    if (p.vencido) return `O plano ${p.planoRotulo} venceu. A conta está com os limites do ${p.planoEfetivoRotulo}.`;
    const dias = this.diasParaVencer();
    if (dias !== null && dias <= AVISAR_VENCIMENTO_EM_DIAS) {
      return dias === 0 ? 'O plano vence hoje.' : `O plano vence em ${dias} dia${dias > 1 ? 's' : ''}.`;
    }
    if (this.perto(p.uso.pets, p.limites.pets)) return 'Você está perto do limite de pets do plano.';
    return '';
  });

  ngOnInit(): void {
    this.service.meu().subscribe({ next: (p) => this.plano.set(p), error: () => this.plano.set(null) });
  }

  perto(uso: number, limite: number | null): boolean {
    return limite !== null && uso >= limite * 0.8;
  }

  reais(valor: number): string {
    return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  /** dd/MM/yyyy */
  data(iso: string | null): string {
    if (!iso) return '';
    const [a, m, d] = iso.split('-');
    return `${d}/${m}/${a}`;
  }
}
