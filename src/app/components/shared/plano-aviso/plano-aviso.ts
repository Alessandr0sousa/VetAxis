import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlanoConta, PlanoService } from '@features/planos';
import { UserProfileService } from '@infrastructure/storage';

/** Limites mostrados além de usuários e pets (só aparecem os que o plano limita). */
const OUTROS_LIMITES: { chave: 'clientes' | 'servicos' | 'medicamentos' | 'produtos' | 'agendamentosMes' | 'orcamentosMes' | 'diasEscala'; icone: string; rotulo: string }[] = [
  { chave: 'clientes', icone: 'fa-solid fa-user', rotulo: 'clientes' },
  { chave: 'servicos', icone: 'fa-solid fa-briefcase-medical', rotulo: 'serviços' },
  { chave: 'medicamentos', icone: 'fa-solid fa-pills', rotulo: 'medicamentos' },
  { chave: 'produtos', icone: 'fa-solid fa-box', rotulo: 'produtos' },
  { chave: 'agendamentosMes', icone: 'fa-solid fa-calendar-days', rotulo: 'agendamentos no mês' },
  { chave: 'orcamentosMes', icone: 'fa-solid fa-file-invoice', rotulo: 'orçamentos no mês' },
  { chave: 'diasEscala', icone: 'fa-solid fa-calendar-check', rotulo: 'dias de escala' },
];

/** Dias para o vencimento a partir dos quais o aviso fica em destaque. */
const AVISAR_VENCIMENTO_EM_DIAS = 10;

/**
 * Plano da conta logada no Dashboard: uso x limites, usuários extras (cobrados à parte) e
 * vencimento. Fica em destaque quando o plano venceu, vence em breve ou algum limite chega a 80%.
 */
@Component({
  selector: 'app-plano-aviso',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './plano-aviso.html',
  styleUrl: './plano-aviso.scss',
})
export class PlanoAviso implements OnInit {
  private readonly service = inject(PlanoService);

  /** Quadro resumido (faixa escura do Dashboard): nome do plano, usuários e pets, e o alerta, se houver. */
  readonly compacto = input(false);

  readonly plano = signal<PlanoConta | null>(null);
  /** Quem pode mudar de plano: o autônomo e o ADMIN da clínica. */
  readonly podeMudar = inject(UserProfileService).possuiPerfil(['ADMIN']);

  readonly diasParaVencer = computed(() => {
    const v = this.plano()?.vencimento;
    if (!v) return null;
    const [a, m, d] = v.split('-').map(Number);
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return Math.round((new Date(a, m - 1, d).getTime() - hoje.getTime()) / 86_400_000);
  });

  /** Demais limites do plano com o uso atual (no Freemium: clientes, serviços, estoque, agenda e escala). */
  readonly outros = computed(() => {
    const p = this.plano();
    if (!p) return [];
    return OUTROS_LIMITES
      .map((l) => ({ ...l, uso: p.uso[l.chave] ?? 0, limite: p.limites[l.chave] }))
      .filter((l): l is typeof l & { limite: number } => l.limite !== null && l.limite !== undefined);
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
    const outro = this.outros().find((l) => this.perto(l.uso, l.limite));
    if (outro) return `Você está perto do limite de ${outro.rotulo} do plano.`;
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
