import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  InternacaoEvolucaoResponseDTO,
  InternacaoResponseDTO,
  PlanoInternacao,
  resumoDaFicha,
  secoesDaFicha,
} from '@features/internacoes';
import { InternacaoPrescricoes } from '../internacao-prescricoes/internacao-prescricoes';
import { diariasInternacao, formatarData, getStatusClass, getStatusLabel } from '../internacao-ui.utils';

@Component({
  selector: 'app-internacao-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [InternacaoPrescricoes],
  templateUrl: './internacao-detail.html',
})
export class InternacaoDetail {
  readonly evolucaoSelecionada = signal<InternacaoEvolucaoResponseDTO | null>(null);

  readonly detailLoading = input.required<boolean>();
  readonly selected = input<InternacaoResponseDTO | null>(null);
  readonly activeTab = input.required<'resumo' | 'evolucao' | 'prescricao' | 'alta'>();
  readonly selectedIsFinalizado = input.required<boolean>();
  /** Sem o módulo Internação: sem evolução, prescrição, mudança de status nem remoção (alta e óbito continuam). */
  readonly somenteLeitura = input(false);

  readonly evolucoesLoading = input.required<boolean>();
  readonly evolucoes = input.required<InternacaoEvolucaoResponseDTO[]>();
  readonly evolucoesPage = input.required<number>();
  readonly evolucoesTotalPages = input.required<number>();
  readonly planos = input<PlanoInternacao[]>([]);

  /** Diárias até a alta (ou até agora) e valor estimado pelo plano da internação. */
  readonly cobranca = computed(() => {
    const i = this.selected();
    if (!i) return null;
    const diarias = diariasInternacao(i.dataHoraAdmissao, i.dataHoraAlta);
    const plano = i.planoInternacao ?? null;
    const valor =
      this.planos().find((p) => (p.nome ?? '').toLowerCase() === (plano ?? '').toLowerCase())?.valor ??
      this.planos().find((p) => !p.nome)?.valor ??
      null;
    return { plano: plano || 'Diária padrão', diarias, valor, total: valor === null ? null : valor * diarias };
  });

  reais(valor: number | null | undefined): string {
    return valor === null || valor === undefined ? '-' : valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  readonly tabChange = output<'resumo' | 'evolucao' | 'prescricao' | 'alta'>();
  readonly abrirEvolucao = output<void>();
  readonly carregarEvolucoes = output<number>();
  readonly abrirAlta = output<void>();
  readonly abrirStatus = output<void>();
  readonly remover = output<number>();
  readonly abrirRelatorio = output<void>();
  readonly abrirObito = output<void>();

  readonly secoesDaFicha = secoesDaFicha;
  readonly resumoDaFicha = resumoDaFicha;

  onTabChange(tab: 'resumo' | 'evolucao' | 'prescricao' | 'alta'): void {
    this.tabChange.emit(tab);
  }

  onAbrirEvolucao(): void {
    this.abrirEvolucao.emit();
  }

  onEvolucaoPageChange(page: number): void {
    this.carregarEvolucoes.emit(page);
  }

  onAbrirAlta(): void {
    this.abrirAlta.emit();
  }

  onAbrirStatus(): void {
    this.abrirStatus.emit();
  }

  onAbrirRelatorio(): void {
    this.abrirRelatorio.emit();
  }

  onRemover(id: number): void {
    this.remover.emit(id);
  }

  abrirDetalhesEvolucao(evolucao: InternacaoEvolucaoResponseDTO): void {
    this.evolucaoSelecionada.set(evolucao);
  }

  fecharDetalhesEvolucao(): void {
    this.evolucaoSelecionada.set(null);
  }

  hasProximaReavaliacaoPendente(evolucao: InternacaoEvolucaoResponseDTO): boolean {
    if (!evolucao.proximaReavaliacao) {
      return false;
    }

    const reavaliacaoTs = new Date(evolucao.proximaReavaliacao).getTime();
    if (!Number.isFinite(reavaliacaoTs)) {
      return false;
    }

    return reavaliacaoTs > Date.now();
  }

  getStatusLabel = getStatusLabel;
  getStatusClass = getStatusClass;
  formatarData = formatarData;
}
