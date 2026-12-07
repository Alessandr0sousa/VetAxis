import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FinanceiroService, RelatorioCaixa, dataBR, hojeISO, reais } from '@features/financeiro';
import { AlertService } from '@shared/services';

/** Primeiro e último dia do mês de uma data yyyy-MM-dd. */
function mes(iso: string, deslocamento = 0): { de: string; ate: string } {
  const [a, m] = iso.split('-').map(Number);
  const inicio = new Date(a, m - 1 + deslocamento, 1);
  const fim = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0);
  const f = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { de: f(inicio), ate: f(fim) };
}

/** Relatório de caixa: entradas (recebimentos), saídas (despesas pagas), saldo e posição a receber/a pagar. */
@Component({
  selector: 'app-financeiro-relatorio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './relatorio.html',
  styleUrl: './relatorio.scss',
})
export class FinanceiroRelatorio implements OnInit {
  private readonly service = inject(FinanceiroService);
  private readonly alert = inject(AlertService);

  readonly reais = reais;
  readonly dataBR = dataBR;
  readonly de = signal(mes(hojeISO()).de);
  readonly ate = signal(mes(hojeISO()).ate);
  readonly relatorio = signal<RelatorioCaixa | null>(null);
  readonly carregando = signal(false);

  /** Maior valor diário, para a largura das barras do movimento por dia. */
  readonly maiorDia = computed(() => Math.max(1, ...(this.relatorio()?.porDia ?? []).flatMap((d) => [d.entradas, d.saidas])));

  ngOnInit(): void {
    this.carregar();
  }

  periodo(deslocamento: number): void {
    const p = mes(this.de(), deslocamento);
    this.de.set(p.de);
    this.ate.set(p.ate);
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.service.relatorio(this.de(), this.ate()).subscribe({
      next: (r) => {
        this.relatorio.set(r);
        this.carregando.set(false);
      },
      error: (err) => {
        this.carregando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível gerar o relatório.');
      },
    });
  }

  /** Percentual de um valor sobre o total (para as barras). */
  pct(valor: number, total: number): number {
    return total > 0 ? Math.round((valor / total) * 100) : 0;
  }
}
