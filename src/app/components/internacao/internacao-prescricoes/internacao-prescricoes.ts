import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  InternacaoMapaService,
  InternacaoResponseDTO,
  PrescricaoResponseDTO,
  TIPOS_PRESCRICAO,
  textoFrequencia,
} from '@features/internacoes';
import { AlertService } from '@shared/services';
import { InternacaoModalPrescricao } from '../internacao-modal-prescricao/internacao-modal-prescricao';
import { ddmm, hhmm } from '../internacao-mapa/mapa-utils';

/** Aba Prescrição do detalhe da internação: condutas com horários, alterar e suspender. */
@Component({
  selector: 'app-internacao-prescricoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, InternacaoModalPrescricao],
  templateUrl: './internacao-prescricoes.html',
  styleUrl: './internacao-prescricoes.scss',
})
export class InternacaoPrescricoes {
  private readonly service = inject(InternacaoMapaService);
  private readonly alert = inject(AlertService);

  readonly internacao = input.required<InternacaoResponseDTO>();
  readonly encerrada = input(false);

  readonly prescricoes = signal<PrescricaoResponseDTO[]>([]);
  readonly carregando = signal(false);
  /** undefined = modal fechado; null = nova; objeto = edição. */
  readonly emEdicao = signal<PrescricaoResponseDTO | null | undefined>(undefined);
  readonly suspendendo = signal<PrescricaoResponseDTO | null>(null);
  readonly motivoSuspensao = signal('');

  constructor() {
    effect(() => {
      const id = this.internacao().id;
      untracked(() => this.carregar(id));
    });
  }

  carregar(id = this.internacao().id): void {
    this.carregando.set(true);
    this.service.prescricoes(id).subscribe({
      next: (lista) => {
        this.prescricoes.set(lista ?? []);
        this.carregando.set(false);
      },
      error: (e) => {
        this.carregando.set(false);
        this.alert.error(e?.error?.message || 'Erro ao carregar as prescrições');
      },
    });
  }

  aoSalvar(): void {
    this.emEdicao.set(undefined);
    this.carregar();
  }

  abrirSuspensao(p: PrescricaoResponseDTO): void {
    this.motivoSuspensao.set('');
    this.suspendendo.set(p);
  }

  confirmarSuspensao(): void {
    const p = this.suspendendo();
    const motivo = this.motivoSuspensao().trim();
    if (!p) return;
    if (motivo.length < 3) {
      this.alert.warning('Informe o motivo da suspensão.');
      return;
    }
    this.service.suspender(p.id, motivo).subscribe({
      next: () => {
        this.alert.success('Prescrição suspensa');
        this.suspendendo.set(null);
        this.carregar();
      },
      error: (e) => this.alert.error(e?.error?.message || 'Erro ao suspender a prescrição'),
    });
  }

  icone(p: PrescricaoResponseDTO): string {
    return TIPOS_PRESCRICAO.find((t) => t.valor === p.tipo)?.icone ?? 'fa-solid fa-syringe';
  }

  rotuloTipo(p: PrescricaoResponseDTO): string {
    return TIPOS_PRESCRICAO.find((t) => t.valor === p.tipo)?.rotulo ?? p.tipo;
  }

  periodo(p: PrescricaoResponseDTO): string {
    const fim = p.suspensaEm ?? p.fim;
    return `${ddmm(p.inicio)} ${hhmm(p.inicio)} → ${fim ? `${ddmm(fim)} ${hhmm(fim)}` : 'sem fim'}`;
  }

  proximo(p: PrescricaoResponseDTO): string {
    if (p.status === 'SUSPENSA') return '—';
    if (p.frequencia === 'CONTINUA') return 'em curso';
    if (!p.proximoHorario) return 'encerrada';
    const hoje = ddmm(new Date()) === ddmm(p.proximoHorario);
    return `${hhmm(p.proximoHorario)} ${hoje ? 'hoje' : ddmm(p.proximoHorario)}`;
  }

  /** "25 mg/kg · IV · a cada 8 h" */
  detalhe(p: PrescricaoResponseDTO): string {
    return [p.dose, p.via, textoFrequencia(p)].filter(Boolean).join(' · ');
  }
}
