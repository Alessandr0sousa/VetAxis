import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EstoqueService, ItemEstoque } from '@features/estoque';
import { forkJoin } from 'rxjs';

/** Insumo da vacina: item do estoque e quantidade na unidade de uso. */
export interface InsumoVacina {
  itemId: number | null;
  quantidade: number | null;
  /** Vindos da API (item que pode já não estar ativo). */
  nome?: string | null;
  unidade?: string | null;
}

/** Linhas completas, no formato do campo `itens` da API. */
export function insumosParaApi(linhas: InsumoVacina[]): { itemId: number; quantidade: number }[] {
  return linhas
    .filter((l) => l.itemId && Number(l.quantidade) > 0)
    .map((l) => ({ itemId: Number(l.itemId), quantidade: Number(l.quantidade) }));
}

/** Há linha sem item ou sem quantidade maior que zero. */
export function insumosIncompletos(linhas: InsumoVacina[]): boolean {
  return linhas.some((l) => !l.itemId || !(Number(l.quantidade) > 0));
}

/**
 * Insumos do estoque usados na aplicação da vacina, além da própria vacina (seringa, agulha,
 * diluente...). Saem do estoque junto com a dose quando a vacina é aplicada; o backend exige
 * que estejam ativos, dentro da validade e com saldo.
 */
@Component({
  selector: 'app-vacina-insumos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vacina-insumos.html',
  styleUrl: './vacina-insumos.scss',
})
export class VacinaInsumos implements OnInit {
  private readonly estoqueService = inject(EstoqueService);
  private readonly destroyRef = inject(DestroyRef);

  /** Vacina escolhida: não aparece como insumo. */
  @Input() vacinaItemId: number | null = null;
  @Input() set itens(valor: InsumoVacina[] | null | undefined) {
    this.linhas.set((valor ?? []).map((i) => ({ ...i })));
  }
  @Output() itensChange = new EventEmitter<InsumoVacina[]>();

  /** Medicamentos e produtos ativos do estoque. */
  readonly itensEstoque = signal<ItemEstoque[]>([]);
  readonly linhas = signal<InsumoVacina[]>([]);

  ngOnInit(): void {
    forkJoin([
      this.estoqueService.listar('produtos', { ativo: true }, 0, 500),
      this.estoqueService.listar('medicamentos', { ativo: true }, 0, 500),
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([produtos, medicamentos]) => this.itensEstoque.set([...(produtos.content ?? []), ...(medicamentos.content ?? [])]),
        error: () => this.itensEstoque.set([]),
      });
  }

  item(id: number | null): ItemEstoque | null {
    return id ? (this.itensEstoque().find((i) => i.id === id) ?? null) : null;
  }

  /** Opções de uma linha: itens do tipo pedido, fora a vacina e os de outras linhas. */
  opcoes(indice: number, tipo: ItemEstoque['tipo']): ItemEstoque[] {
    const usados = new Set(this.linhas().filter((_, i) => i !== indice).map((l) => l.itemId));
    return this.itensEstoque().filter((i) => i.tipo === tipo && i.id !== this.vacinaItemId && !usados.has(i.id));
  }

  unidade(linha: InsumoVacina): string {
    return this.item(linha.itemId)?.unidade ?? linha.unidade ?? '';
  }

  /** Aviso de indisponibilidade (inativo, vencido ou sem saldo para a quantidade). */
  aviso(linha: InsumoVacina): string | null {
    if (!linha.itemId) return null;
    const item = this.item(linha.itemId);
    if (!item) return 'inativo';
    if (item.vencido) return 'vencido';
    if (Number(linha.quantidade) > item.quantidade) return `saldo ${item.saldoDescricao || item.quantidade + ' ' + item.unidade}`;
    return null;
  }

  saldo(linha: InsumoVacina): string {
    const item = this.item(linha.itemId);
    return item ? item.saldoDescricao || `${item.quantidade} ${item.unidade}` : '—';
  }

  adicionar(): void {
    this.alterar([...this.linhas(), { itemId: null, quantidade: 1 }]);
  }

  remover(indice: number): void {
    this.alterar(this.linhas().filter((_, i) => i !== indice));
  }

  atualizar(indice: number, parcial: Partial<InsumoVacina>): void {
    this.alterar(this.linhas().map((l, i) => (i === indice ? { ...l, ...parcial } : l)));
  }

  numero(valor: string): number | null {
    const n = Number(String(valor).replace(',', '.'));
    return valor !== '' && Number.isFinite(n) ? n : null;
  }

  private alterar(linhas: InsumoVacina[]): void {
    this.linhas.set(linhas);
    this.itensChange.emit(linhas);
  }
}
