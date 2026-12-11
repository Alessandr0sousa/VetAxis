import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { ClienteHistoricoPage } from '../../clientes/cliente-historico/cliente-historico';
import { PetHistoricoPage } from '../../pets/pet-historico/pet-historico';
import { HistoricoModalService } from './historico-modal.service';

/**
 * Modal do histórico (pet ou cliente), montado uma vez no layout. As telas de histórico são
 * carregadas sob demanda (@defer) para não pesar no carregamento inicial.
 */
@Component({
  selector: 'app-historico-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PetHistoricoPage, ClienteHistoricoPage],
  host: { '(document:keydown.escape)': 'modal.fechar()' },
  template: `
    @if (modal.atual(); as atual) {
      <div class="historico-overlay" (click)="modal.fechar()">
        <div class="historico-dialog" role="dialog" aria-modal="true"
          [attr.aria-label]="atual.tipo === 'pet' ? 'Histórico do pet' : 'Histórico do cliente'"
          (click)="$event.stopPropagation()">
          <header class="historico-topo">
            @if (modal.podeVoltar()) {
              <button type="button" class="btn btn-sm btn-outline-secondary" (click)="modal.voltar()">
                <i class="fa-solid fa-arrow-left me-1"></i> Voltar
              </button>
            }
            <h5 class="mb-0">
              <i class="fa-solid fa-clock-rotate-left me-1"></i>
              {{ atual.tipo === 'pet' ? 'Histórico do pet' : 'Histórico do cliente' }}
            </h5>
            <button type="button" class="btn-close ms-auto" aria-label="Fechar" (click)="modal.fechar()"></button>
          </header>
          <div class="historico-corpo">
            @for (item of [atual]; track item.tipo + item.id) {
              @defer (on immediate) {
                @if (item.tipo === 'pet') {
                  <app-pet-historico [petId]="item.id" [embutido]="true" />
                } @else {
                  <app-cliente-historico [clienteId]="item.id" [embutido]="true" />
                }
              } @loading (minimum 200ms) {
                <div class="empty-state">
                  <div class="spinner-border spinner-border-sm text-secondary" role="status"></div>
                  <span>Carregando histórico...</span>
                </div>
              }
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .historico-overlay {
      position: fixed; inset: 0; z-index: 1080; background: rgba(15, 23, 42, 0.55);
      display: flex; align-items: flex-start; justify-content: center; padding: 2rem 1rem;
    }
    .historico-dialog {
      width: min(1100px, 100%); max-height: calc(100vh - 4rem); display: flex; flex-direction: column;
      background: var(--va-bg, #f8fafc); border-radius: var(--va-radius-md, 12px);
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.35); overflow: hidden;
    }
    .historico-topo {
      display: flex; align-items: center; gap: 0.75rem; padding: 0.85rem 1.25rem;
      background: var(--va-surface, #fff); border-bottom: 1px solid var(--va-border, #e2e8f0);
      h5 { font-weight: 600; }
    }
    .historico-corpo { overflow-y: auto; padding: 1rem 1.25rem 1.25rem; }
    @media (max-width: 576px) {
      .historico-overlay { padding: 0; }
      .historico-dialog { max-height: 100vh; height: 100vh; border-radius: 0; }
    }
  `,
})
export class HistoricoModal {
  readonly modal = inject(HistoricoModalService);

  constructor() {
    // Trava a rolagem da página enquanto o modal está aberto
    effect(() => {
      document.body.style.overflow = this.modal.atual() ? 'hidden' : '';
    });
  }
}
