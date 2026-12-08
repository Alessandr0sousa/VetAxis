import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import {
  AcaoProdutoNota,
  EstoqueService,
  ItemEstoque,
  LeituraNotaFiscal,
  NovoItemNota,
  ProdutoNota,
  ResultadoImportacaoNota,
  UNIDADES_ESTOQUE,
} from '@features/estoque';
import { AlertService } from '@shared/services';

/** Decisão editável de cada produto da nota. */
interface Linha {
  produto: ProdutoNota;
  acao: AcaoProdutoNota;
  itemId: number | null;
  fator: number;
  novoItem: NovoItemNota;
}

/**
 * Importação de NF-e: o usuário escolhe o XML, confere a ligação de cada produto com o estoque
 * (ou cria o item, ou ignora), ajusta a conversão de unidade e, se quiser, gera a despesa.
 */
@Component({
  selector: 'app-importar-nota',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './importar-nota.html',
  styleUrl: './importar-nota.scss',
})
export class ImportarNota {
  private readonly estoque = inject(EstoqueService);
  private readonly alert = inject(AlertService);

  readonly fechar = output<void>();
  /** Emitido depois de importar, para recarregar a lista do estoque. */
  readonly importado = output<void>();

  readonly unidades = UNIDADES_ESTOQUE;

  readonly lendo = signal(false);
  readonly importando = signal(false);
  readonly nomeArquivo = signal('');
  readonly xml = signal('');
  readonly nota = signal<LeituraNotaFiscal | null>(null);
  readonly linhas = signal<Linha[]>([]);
  readonly gerarDespesa = signal(true);
  readonly categoriaDespesa = signal('');
  readonly resultado = signal<ResultadoImportacaoNota | null>(null);

  readonly medicamentos = signal<ItemEstoque[]>([]);
  readonly produtos = signal<ItemEstoque[]>([]);

  readonly paraImportar = computed(() => this.linhas().filter((l) => l.acao !== 'IGNORAR').length);
  readonly pendencias = computed(() =>
    this.linhas().filter(
      (l) =>
        (l.acao === 'VINCULAR' && !l.itemId) ||
        (l.acao !== 'IGNORAR' && !(Number(l.fator) > 0)) ||
        (l.acao === 'CRIAR' && (!l.novoItem.nome.trim() || !l.novoItem.unidade.trim())),
    ).length,
  );

  constructor() {
    // Itens ativos para ligar os produtos da nota
    forkJoin([
      this.estoque.listar('medicamentos', { ativo: true }, 0, 500),
      this.estoque.listar('produtos', { ativo: true }, 0, 500),
    ]).subscribe({
      next: ([m, p]) => {
        this.medicamentos.set(m.content ?? []);
        this.produtos.set(p.content ?? []);
      },
      error: () => this.alert.warning('Não foi possível carregar os itens do estoque.'),
    });
  }

  escolherArquivo(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    input.value = '';
    if (!arquivo) return;
    if (arquivo.size > 3_000_000) {
      this.alert.warning('O arquivo XML deve ter no máximo 3 MB.');
      return;
    }
    this.nomeArquivo.set(arquivo.name);
    arquivo.text().then((conteudo) => this.ler(conteudo));
  }

  private ler(conteudo: string, resultado: ResultadoImportacaoNota | null = null): void {
    this.lendo.set(true);
    this.resultado.set(resultado);
    this.estoque.lerNotaFiscal(conteudo).subscribe({
      next: (nota) => {
        this.xml.set(conteudo);
        this.nota.set(nota);
        this.gerarDespesa.set(nota.jaImportada ? nota.despesasGeradas.length > 0 : nota.financeiroDisponivel);
        this.categoriaDespesa.set(nota.despesasGeradas[0]?.categoria ?? nota.categoriaDespesa);
        this.linhas.set(
          nota.produtos.map((p) => ({
            produto: p,
            acao: p.sugestao.acao,
            itemId: p.sugestao.itemId,
            fator: p.sugestao.fator || 1,
            novoItem: p.sugestao.novoItem ?? {
              tipo: p.medicamento ? 'MEDICAMENTO' : 'PRODUTO',
              nome: p.descricao.slice(0, 120),
              unidade: p.unidade,
              categoria: null,
            },
          })),
        );
        this.lendo.set(false);
      },
      error: (err) => {
        this.lendo.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível ler a nota fiscal.');
      },
    });
  }

  /** Atualiza a linha (imutável, para o OnPush). */
  alterar(linha: Linha, mudanca: Partial<Linha>): void {
    this.linhas.update((ls) => ls.map((l) => (l === linha ? { ...l, ...mudanca } : l)));
  }

  alterarNovo(linha: Linha, mudanca: Partial<NovoItemNota>): void {
    this.alterar(linha, { novoItem: { ...linha.novoItem, ...mudanca } });
  }

  /** Ao escolher o item, sugere o fator pela embalagem cadastrada (ex.: CX com 10 FR). */
  escolherItem(linha: Linha, id: string): void {
    const itemId = Number(id) || null;
    const item = this.item(itemId);
    let fator = linha.fator;
    if (item) {
      const u = linha.produto.unidade.toUpperCase();
      fator =
        item.unidade.toUpperCase() === u
          ? 1
          : item.unidadeEmbalagem?.toUpperCase() === u && Number(item.conteudoEmbalagem) > 0
            ? Number(item.conteudoEmbalagem)
            : linha.fator;
    }
    this.alterar(linha, { itemId, fator });
  }

  item(id: number | null): ItemEstoque | undefined {
    if (!id) return undefined;
    return this.medicamentos().find((i) => i.id === id) ?? this.produtos().find((i) => i.id === id);
  }

  /** Unidade de uso em que a quantidade entra no estoque. */
  unidadeDestino(linha: Linha): string {
    return linha.acao === 'CRIAR' ? linha.novoItem.unidade || 'UN' : (this.item(linha.itemId)?.unidade ?? '');
  }

  quantidadeDestino(linha: Linha): number {
    return Math.round(linha.produto.quantidade * (Number(linha.fator) || 0) * 1000) / 1000;
  }

  importar(): void {
    const nota = this.nota();
    if (!nota || nota.jaImportada) return;
    if (this.paraImportar() === 0) {
      this.alert.warning('Escolha ao menos um produto para dar entrada no estoque.');
      return;
    }
    if (this.pendencias() > 0) {
      this.alert.warning('Confira os produtos marcados: escolha o item, o nome/unidade do item novo e a conversão.');
      return;
    }
    this.importando.set(true);
    this.estoque
      .importarNotaFiscal({
        xml: this.xml(),
        gerarDespesa: this.gerarDespesa() && nota.financeiroDisponivel,
        categoriaDespesa: this.categoriaDespesa().trim() || null,
        itens: this.linhas().map((l) => ({
          indice: l.produto.indice,
          acao: l.acao,
          itemId: l.acao === 'VINCULAR' ? l.itemId : null,
          fator: Number(l.fator) || 1,
          novoItem: l.acao === 'CRIAR' ? { ...l.novoItem, nome: l.novoItem.nome.trim(), unidade: l.novoItem.unidade.trim().toUpperCase() } : null,
        })),
      })
      .subscribe({
        next: (res) => {
          this.importando.set(false);
          this.alert.success(`NF-e ${res.numero} importada: ${res.entradas.length} item(ns) no estoque.`);
          this.importado.emit();
          // Mostra a nota já importada (consulta), com o resumo das entradas
          this.ler(this.xml(), res);
        },
        error: (err) => {
          this.importando.set(false);
          this.alert.error(err?.error?.message ?? 'Não foi possível importar a nota fiscal.');
        },
      });
  }

  /** Vencimentos e valores da despesa: os gerados (nota importada), as parcelas ou o total na emissão. */
  readonly vencimentos = computed(() => {
    const n = this.nota();
    if (!n) return [];
    if (n.jaImportada) return n.despesasGeradas.map((d) => ({ vencimento: d.vencimento, valor: d.valor }));
    if (n.parcelas.length) return n.parcelas.map((p) => ({ vencimento: p.vencimento, valor: p.valor }));
    return [{ vencimento: n.dataEmissao, valor: n.valorTotal }];
  });

  /** "2026-12-08 00:27" → "08/12/2026 às 00:27". */
  dataHoraBR(valor: string | null | undefined): string {
    if (!valor) return '-';
    const [data, hora] = valor.split(' ');
    return hora ? `${this.dataBR(data)} às ${hora}` : this.dataBR(data);
  }

  /** Texto da origem da ligação, para o bloco do item. */
  explicacao(l: Linha): string {
    if (l.acao === 'IGNORAR') return 'Este produto não entra no estoque.';
    if (l.acao === 'CRIAR') return 'Será cadastrado como item novo do estoque.';
    const origem = l.produto.sugestao.origem;
    if (origem && l.itemId === l.produto.sugestao.itemId) {
      return origem === 'FORNECEDOR'
        ? 'Vinculado em uma nota anterior deste fornecedor.'
        : origem === 'CODIGO_BARRAS'
          ? 'Encontrado pelo código de barras.'
          : 'Encontrado pelo nome.';
    }
    return 'Escolhido manualmente.';
  }

  tituloItem(l: Linha): string {
    return l.acao === 'VINCULAR' ? 'Item vinculado no estoque' : l.acao === 'CRIAR' ? 'Item novo no estoque' : 'Sem entrada no estoque';
  }

  nomeItem(l: Linha): string {
    if (l.acao === 'CRIAR') return `${l.novoItem.nome} (${l.novoItem.unidade || 'UN'})`;
    const item = this.item(l.itemId) ?? l.produto.sugestao.item;
    return item ? `${item.nome} (${item.unidade})` : '—';
  }

  reais(v: number | null | undefined): string {
    return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  dataBR(iso: string | null | undefined): string {
    if (!iso) return '-';
    const [a, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${a}`;
  }

  numero(v: number): string {
    return v.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  }

  /** Volta para a escolha do arquivo. */
  outraNota(): void {
    this.nota.set(null);
    this.resultado.set(null);
    this.linhas.set([]);
    this.xml.set('');
    this.nomeArquivo.set('');
  }

    onFechar(): void {
    this.fechar.emit();
  }
}
