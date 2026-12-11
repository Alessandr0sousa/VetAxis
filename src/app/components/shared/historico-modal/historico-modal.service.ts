import { Injectable, computed, signal } from '@angular/core';

/** O que está aberto no modal de histórico. */
export interface HistoricoAberto {
  tipo: 'pet' | 'cliente';
  id: number;
}

/**
 * Abre o histórico do pet ou do cliente num modal sobre a tela atual (sem sair dela nem abrir
 * outra aba). Guarda uma pilha: do histórico do cliente dá para abrir o de um pet e voltar.
 */
@Injectable({ providedIn: 'root' })
export class HistoricoModalService {
  private readonly pilha = signal<HistoricoAberto[]>([]);

  readonly atual = computed(() => this.pilha().at(-1) ?? null);
  readonly podeVoltar = computed(() => this.pilha().length > 1);

  abrirPet(id: number): void {
    this.abrir({ tipo: 'pet', id });
  }

  abrirCliente(id: number): void {
    this.abrir({ tipo: 'cliente', id });
  }

  voltar(): void {
    this.pilha.update((p) => p.slice(0, -1));
  }

  fechar(): void {
    this.pilha.set([]);
  }

  private abrir(item: HistoricoAberto): void {
    // Aberto a partir de outro histórico, empilha; de uma tela comum, começa do zero
    this.pilha.update((p) => (p.length ? [...p, item] : [item]));
  }
}
