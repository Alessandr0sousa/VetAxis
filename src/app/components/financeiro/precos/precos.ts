import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EstoqueService, ItemEstoque } from '@features/estoque';
import { FinanceiroService, Preco, PrecoServico, TIPOS_PRECO, TipoPreco } from '@features/financeiro';
import { AlertService } from '@shared/services';
import { CampoMoedaDirective } from '@shared/directives';

/** Linha editável da tabela (chave local para o @for). */
interface Linha extends Preco {
  chave: number;
}

/**
 * Tabela de preços: preço padrão de cada tipo de atendimento e, se quiser, preços por item
 * (tipo de exame, vacina do estoque, tipo de cirurgia). O valor vem preenchido ao faturar e pode
 * ser ajustado na conta. Os serviços cadastrados (Cadastros › Serviços) aparecem com o preço do
 * catálogo, que pode ser ajustado aqui mesmo.
 * As vacinas são escolhidas entre as do estoque (o preço casa pelo nome da vacina aplicada).
 */
@Component({
  selector: 'app-financeiro-precos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, CampoMoedaDirective],
  templateUrl: './precos.html',
  styleUrl: './precos.scss',
})
export class FinanceiroPrecos implements OnInit {
  private readonly service = inject(FinanceiroService);
  private readonly estoque = inject(EstoqueService);
  private readonly alert = inject(AlertService);
  private seq = 0;

  readonly tipos = TIPOS_PRECO;
  readonly linhas = signal<Linha[]>([]);
  readonly carregando = signal(true);
  readonly salvando = signal(false);
  readonly alterado = signal(false);
  /** Vacinas do estoque (medicamentos ativos de categoria Vacina). */
  readonly vacinas = signal<ItemEstoque[]>([]);
  /** Serviços do catálogo; o preço editado aqui é gravado no próprio catálogo. */
  readonly servicos = signal<PrecoServico[]>([]);
  /** Preço original de cada serviço, para enviar só os que mudaram. */
  private precoOriginal = new Map<number, number>();

  /** Linhas de cada tipo: a padrão (sem nome) primeiro. */
  readonly porTipo = computed(() => {
    const mapa = new Map<TipoPreco, Linha[]>();
    for (const t of TIPOS_PRECO) mapa.set(t.valor, []);
    for (const l of this.linhas()) mapa.get(l.tipo)?.push(l);
    return mapa;
  });

  ngOnInit(): void {
    this.estoque.listar('medicamentos', { categoria: 'Vacina', ativo: true }, 0, 500).subscribe({
      next: (page) => this.vacinas.set(page.content ?? []),
      error: () => this.vacinas.set([]),
    });
    this.carregarServicos();
    this.service.precos().subscribe({
      next: (precos) => {
        const linhas = precos.map((p) => this.linha(p));
        // Garante a linha do preço padrão de cada tipo
        for (const t of TIPOS_PRECO) {
          if (!linhas.some((l) => l.tipo === t.valor && !l.nome)) linhas.push(this.linha({ tipo: t.valor, nome: null, valor: 0 }));
        }
        this.linhas.set(linhas);
        this.carregando.set(false);
      },
      error: () => {
        this.carregando.set(false);
        this.alert.error('Não foi possível carregar a tabela de preços.');
      },
    });
  }

  padrao(tipo: TipoPreco): Linha | undefined {
    return this.porTipo().get(tipo)?.find((l) => !l.nome && l.nome !== '');
  }

  itens(tipo: TipoPreco): Linha[] {
    return (this.porTipo().get(tipo) ?? []).filter((l) => l !== this.padrao(tipo));
  }

  /** Vacinas que ainda não têm preço em outra linha (mais a da própria linha). */
  vacinasDisponiveis(linha: Linha): ItemEstoque[] {
    const usadas = new Set(
      this.itens('VACINA')
        .filter((l) => l !== linha && l.nome)
        .map((l) => l.nome!.toLowerCase()),
    );
    return this.vacinas().filter((v) => !usadas.has(v.nome.toLowerCase()));
  }

  vacinaNoEstoque(nome: string): ItemEstoque | undefined {
    return this.vacinas().find((v) => v.nome.toLowerCase() === nome.toLowerCase());
  }

  /** Escolhe a vacina da linha; sem valor ainda, sugere o preço de venda do estoque. */
  escolherVacina(linha: Linha, nome: string): void {
    const vacina = this.vacinaNoEstoque(nome);
    this.linhas.update((ls) =>
      ls.map((l) =>
        l === linha
          ? { ...l, nome, valor: !(Number(l.valor) > 0) && vacina?.precoVenda ? vacina.precoVenda : l.valor }
          : l,
      ),
    );
    this.alterado.set(true);
  }

  private carregarServicos(): void {
    this.service.precosServicos().subscribe({
      next: (servicos) => {
        this.precoOriginal = new Map(servicos.map((s) => [s.id, Number(s.preco) || 0]));
        this.servicos.set(servicos.map((s) => ({ ...s })));
      },
      error: () => this.servicos.set([]),
    });
  }

  adicionar(tipo: TipoPreco): void {
    this.linhas.update((ls) => [...ls, this.linha({ tipo, nome: '', valor: 0 })]);
    this.alterado.set(true);
  }

  remover(linha: Linha): void {
    this.linhas.update((ls) => ls.filter((l) => l !== linha));
    this.alterado.set(true);
  }

  mudou(): void {
    this.alterado.set(true);
  }

  salvar(): void {
    const linhas = this.linhas();
    if (linhas.some((l) => l.nome !== null && l.nome.trim() === '')) {
      this.alert.warning('Preencha o nome de cada preço por item (ou remova a linha).');
      return;
    }
    // Padrão zerado e sem uso não precisa ser gravado
    const precos: Preco[] = linhas
      .filter((l) => l.nome || Number(l.valor) > 0)
      .map((l) => ({ tipo: l.tipo, nome: l.nome ? l.nome.trim() : null, valor: Number(l.valor) || 0 }));
    const servicos = this.servicos()
      .map((s) => ({ id: s.id, preco: Number(s.preco) || 0 }))
      .filter((s) => s.preco !== this.precoOriginal.get(s.id));
    this.salvando.set(true);
    this.service.salvarPrecos(precos, servicos).subscribe({
      next: () => {
        for (const s of servicos) this.precoOriginal.set(s.id, s.preco);
        this.salvando.set(false);
        this.alterado.set(false);
        this.alert.success('Tabela de preços salva.');
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível salvar a tabela de preços.');
      },
    });
  }

  private linha(p: Preco): Linha {
    return { ...p, chave: ++this.seq };
  }
}
