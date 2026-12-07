import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FinanceiroService, Preco, TIPOS_PRECO, TipoPreco } from '@features/financeiro';
import { AlertService } from '@shared/services';

/** Linha editável da tabela (chave local para o @for). */
interface Linha extends Preco {
  chave: number;
}

/**
 * Tabela de preços: preço padrão de cada tipo de atendimento e, se quiser, preços por item
 * (tipo de exame, nome da vacina, tipo de cirurgia). O valor vem preenchido ao faturar e pode
 * ser ajustado na conta. Serviços usam o preço do catálogo (Cadastros › Serviços).
 */
@Component({
  selector: 'app-financeiro-precos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './precos.html',
  styleUrl: './precos.scss',
})
export class FinanceiroPrecos implements OnInit {
  private readonly service = inject(FinanceiroService);
  private readonly alert = inject(AlertService);
  private seq = 0;

  readonly tipos = TIPOS_PRECO;
  readonly linhas = signal<Linha[]>([]);
  readonly carregando = signal(true);
  readonly salvando = signal(false);
  readonly alterado = signal(false);

  /** Linhas de cada tipo: a padrão (sem nome) primeiro. */
  readonly porTipo = computed(() => {
    const mapa = new Map<TipoPreco, Linha[]>();
    for (const t of TIPOS_PRECO) mapa.set(t.valor, []);
    for (const l of this.linhas()) mapa.get(l.tipo)?.push(l);
    return mapa;
  });

  ngOnInit(): void {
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
    this.salvando.set(true);
    this.service.salvarPrecos(precos).subscribe({
      next: () => {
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
