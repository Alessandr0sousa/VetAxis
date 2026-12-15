import { ChangeDetectorRef, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { Location } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { opcoesDuracao, rotuloDuracao } from '@features/agendamentos';
import { EstoqueService, ItemEstoque } from '@features/estoque';
import { ServicoModel, ServicoService } from '@features/servicos';
import { AlertService, Customservice, ViaCepService } from '@shared/services';
import { CampoMoedaDirective } from '@shared/directives';
import { BaseForm } from '../../shared/base-form/base-form';

interface LinhaItem {
  itemId: number | null;
  quantidade: number | null;
}

/** Dados de itens que já estavam no serviço mas não aparecem mais no estoque ativo. */
interface ItemAnterior {
  nome: string;
  unidade: string;
  custoUnitario: number | null;
}

@Component({
  selector: 'app-servicos-form',
  imports: [ReactiveFormsModule, CampoMoedaDirective],
  templateUrl: './servicos-form.html',
  styleUrl: './servicos-form.scss',
})
export class ServicosForm extends BaseForm<ServicoModel> implements OnInit {
  private readonly servicoService = inject(ServicoService);
  private readonly estoqueService = inject(EstoqueService);
  private readonly destroyRef = inject(DestroyRef);

  /** Categorias já usadas na clínica (o usuário pode escolher uma ou digitar outra). */
  readonly categorias = signal<string[]>([]);
  /** Medicamentos e produtos ativos do estoque. */
  readonly itensEstoque = signal<ItemEstoque[]>([]);
  readonly linhas = signal<LinhaItem[]>([]);
  private readonly anteriores = new Map<number, ItemAnterior>();

  /** Soma de quantidade × preço de custo de cada linha. */
  readonly custoTotal = computed(() =>
    this.linhas().reduce((total, l) => total + this.custoLinha(l), 0),
  );
  readonly preco = signal<number | null>(null);
  readonly margem = computed(() => (this.preco() ?? 0) - this.custoTotal());

  constructor(
    fb: FormBuilder,
    viaCep: ViaCepService,
    customService: Customservice,
    cdr: ChangeDetectorRef,
    location: Location,
    private alertService: AlertService,
  ) {
    super(fb, viaCep, customService, cdr, location);
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.preco.set(this.form.get('preco')?.value ?? null);
    this.form
      .get('preco')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((v) => this.preco.set(v));

    for (const i of this.dto?.itens ?? []) {
      this.anteriores.set(i.itemId, { nome: i.nome ?? `Item #${i.itemId}`, unidade: i.unidade ?? '', custoUnitario: i.custoUnitario ?? null });
    }
    this.linhas.set((this.dto?.itens ?? []).map((i) => ({ itemId: i.itemId, quantidade: i.quantidade })));

    this.servicoService
      .categorias()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (c) => this.categorias.set(c ?? []), error: () => this.categorias.set([]) });

    forkJoin([
      this.estoqueService.listar('produtos', { ativo: true }, 0, 500),
      this.estoqueService.listar('medicamentos', { ativo: true }, 0, 500),
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([produtos, medicamentos]) =>
          this.itensEstoque.set([...(produtos.content ?? []), ...(medicamentos.content ?? [])]),
        error: () => this.alertService.error('Não foi possível carregar os itens do estoque.'),
      });
  }

  protected override buildForm(): void {
    this.form = this.fb.group({
      nome: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
      categoria: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      preco: [null as number | null, [Validators.required, Validators.min(0)]],
      duracaoMinutos: [null as number | null],
      descricao: ['', Validators.maxLength(2000)],
      ativo: [true],
    });
  }

  readonly rotuloDuracao = rotuloDuracao;

  opcoesDuracao(): number[] {
    return opcoesDuracao(this.dto?.duracaoMinutos);
  }

  invalido(campo: string): boolean {
    const c = this.form.get(campo);
    return !!c && c.invalid && c.touched;
  }

  // ---- Itens do estoque -------------------------------------------------

  item(id: number | null): ItemEstoque | null {
    return id ? (this.itensEstoque().find((i) => i.id === id) ?? null) : null;
  }

  /** Item que estava no serviço mas não está mais ativo no estoque. */
  itemAnterior(id: number | null): ItemAnterior | null {
    return id && !this.item(id) ? (this.anteriores.get(id) ?? null) : null;
  }

  /** Opções de uma linha: itens do tipo pedido que não estão em outra linha. */
  opcoes(indice: number, tipo: ItemEstoque['tipo']): ItemEstoque[] {
    const usados = new Set(this.linhas().filter((_, i) => i !== indice).map((l) => l.itemId));
    return this.itensEstoque().filter((i) => i.tipo === tipo && !usados.has(i.id));
  }

  unidade(linha: LinhaItem): string {
    return this.item(linha.itemId)?.unidade ?? this.itemAnterior(linha.itemId)?.unidade ?? '';
  }

  custoUnitario(linha: LinhaItem): number | null {
    const item = this.item(linha.itemId);
    if (item) return item.precoCusto ?? null;
    return this.itemAnterior(linha.itemId)?.custoUnitario ?? null;
  }

  custoLinha(linha: LinhaItem): number {
    return (linha.quantidade ?? 0) * (this.custoUnitario(linha) ?? 0);
  }

  adicionarItem(): void {
    this.linhas.update((l) => [...l, { itemId: null, quantidade: 1 }]);
  }

  removerItem(indice: number): void {
    this.linhas.update((l) => l.filter((_, i) => i !== indice));
  }

  atualizarLinha(indice: number, parcial: Partial<LinhaItem>): void {
    this.linhas.update((l) => l.map((linha, i) => (i === indice ? { ...linha, ...parcial } : linha)));
  }

  numero(valor: string): number | null {
    const n = Number(String(valor).replace(',', '.'));
    return valor !== '' && Number.isFinite(n) ? n : null;
  }

  moeda(v: number | null | undefined): string {
    return Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  // ---- Salvar -----------------------------------------------------------

  override salvarForm(): void {
    const linhas = this.linhas();
    const linhaInvalida = linhas.some((l) => !l.itemId || !l.quantidade || l.quantidade <= 0);
    if (this.form.invalid || linhaInvalida) {
      this.form.markAllAsTouched();
      this.alertService.warning(
        linhaInvalida
          ? 'Selecione o item e informe uma quantidade maior que zero em todos os itens do estoque.'
          : 'Preencha todos os campos obrigatórios.',
      );
      return;
    }

    const v = this.form.value;
    this.salvar.emit({
      ...(this.dto ?? {}),
      ...v,
      nome: String(v.nome).trim(),
      categoria: String(v.categoria).trim(),
      descricao: v.descricao?.trim() || null,
      itens: linhas.map((l) => ({ itemId: l.itemId!, quantidade: l.quantidade! })),
    } as ServicoModel);
  }
}
