import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Pet } from '@core/models';
import { RecursosDoPlanoService } from '@features/planos';
import { HistoricoModalService } from '../historico-modal/historico-modal.service';

/** Cabeçalho de atendimento com os dados do pet e do tutor. */
@Component({
  selector: 'app-pet-resumo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = pet();
    <section class="pet-resumo card">
      <div class="card-body">
        <div class="pet-resumo-header">
          <span class="pet-avatar"><i class="fa-solid fa-paw"></i></span>
          <div>
            <h4 class="screen-title mb-0">{{ titulo() }} {{ p.sexo === 'Fêmea' ? 'da' : 'do' }} {{ p.nome }}</h4>
            <span class="text-muted small">{{ p.especie || 'Espécie não informada' }}{{ p.raca ? ' · ' + p.raca : '' }}</span>
          </div>
          @if (comHistorico() && p.id) {
            <button type="button" class="btn btn-sm btn-outline-secondary ms-auto" (click)="historico.abrirPet(p.id)"
              title="Mostra o histórico do pet sem sair do atendimento">
              <i class="fa-solid fa-clock-rotate-left me-1"></i> Ver histórico
            </button>
          }
          <span class="status-chip" [class.ms-auto]="!comHistorico() || !p.id" [class]="p.status ? 'status-confirmado' : 'status-cancelado'">
            {{ p.status ? 'Ativo' : 'Inativo' }}
          </span>
        </div>
        <dl class="pet-resumo-grid">
          <div><dt>Sexo</dt><dd>{{ p.sexo || '—' }}</dd></div>
          <div><dt>Esterilizado</dt><dd>{{ p.esterilizacao ? 'Sim' : 'Não' }}</dd></div>
          <div><dt>Pelagem</dt><dd>{{ p.pelagem || '—' }}</dd></div>
          <div><dt>Temperamento</dt><dd>{{ p.temperamento || '—' }}</dd></div>
          @if (p.microchip) {
            <div><dt>Chip</dt><dd>{{ p.chip || '—' }}</dd></div>
          }
          @if (p.cliente) {
            <div><dt>Tutor</dt><dd>{{ p.cliente.nome }}</dd></div>
            <div><dt>CPF</dt><dd>{{ p.cliente.cpf || '—' }}</dd></div>
            @if (endereco()) {
              <div class="span-2"><dt>Endereço</dt><dd>{{ endereco() }}</dd></div>
            }
          }
        </dl>
      </div>
    </section>
  `,
  styles: `
    .pet-resumo { margin-bottom: 1rem; }
    .pet-resumo-header { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.75rem; }
    .pet-avatar {
      width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center;
      background: var(--va-primary-soft); color: var(--va-primary); font-size: 1.1rem;
    }
    .pet-resumo-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: 0.5rem 1rem; margin: 0;
    }
    .pet-resumo-grid .span-2 { grid-column: span 2; }
    dt { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--va-text-muted); font-weight: 600; }
    dd { margin: 0; font-size: 0.9rem; }
  `,
})
export class PetResumo {
  readonly pet = input.required<Pet>();
  readonly titulo = input<string>('Atendimento');
  /** Mostra o link "Ver histórico" (desligado na própria tela de histórico). */
  readonly linkHistorico = input(true);
  private readonly plano = inject(RecursosDoPlanoService);
  readonly historico = inject(HistoricoModalService);
  /** O link só aparece se o plano da conta inclui o histórico (o Freemium não inclui). */
  readonly comHistorico = computed(() => this.linkHistorico() && this.plano.recursos().historicoPet);

  readonly endereco = computed(() => {
    const e = this.pet().cliente?.endereco;
    if (!e) return '';
    return [e.logradouro, e.numero, e.bairro, [e.cidade, e.uf].filter(Boolean).join(' - ')]
      .filter(Boolean)
      .join(', ');
  });
}
