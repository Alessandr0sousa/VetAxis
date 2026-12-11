import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { StatusAgendamento } from '@core/models';
import { atendimentoConcluido } from '@shared/utils';
import { ConsultasFormAgendamentosModel } from '../../../models/consultas-form-agendametos-model';
import { AnexosUpload } from '../../../shared/anexos-upload/anexos-upload';

/** Etapas do atendimento de exame: primeiro a coleta, depois o laudo. */
export type EtapaExame = 'realizacao' | 'laudo';

@Component({
  selector: 'app-exame-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, AnexosUpload],
  templateUrl: './exame-form.html',
  styleUrl: './exame-form.scss',
})
export class ExameForm implements OnInit {
  @Input() agendamento?: ConsultasFormAgendamentosModel;
  @Output() cancelar = new EventEmitter<void>();
  @Output() atendimentoConcluido = new EventEmitter<ConsultasFormAgendamentosModel>();

  private fb = inject(FormBuilder);

  readonly etapa = signal<EtapaExame>('realizacao');
  /** Exame já concluído aberto para edição: salva sem mudar o status e sem exigir novo anexo. */
  readonly concluido = signal(false);

  /** Anexos do resultado (só existem na etapa do laudo). */
  private readonly anexosUpload = viewChild(AnexosUpload);
  readonly totalAnexos = computed(() => this.anexosUpload()?.anexos().length ?? 0);

  readonly realizacao = this.fb.group({
    tipo: ['', Validators.required],
    materialColetado: [''],
    descricao: ['', Validators.required],
  });

  readonly laudoForm = this.fb.group({
    laudo: ['', Validators.required],
  });

  ngOnInit(): void {
    if (!this.agendamento) return;

    // Os dados clínicos vêm aninhados em "exame"; os campos planos têm prioridade.
    const ag = this.agendamento as any;
    const exame = ag.exame ?? {};
    const valor = (campo: string) => ag[campo] || exame[campo] || '';

    this.realizacao.patchValue({
      tipo: valor('tipo'),
      materialColetado: valor('materialColetado'),
      descricao: valor('descricao'),
    });
    this.laudoForm.patchValue({ laudo: valor('laudo') });

    const status = String(ag.status || exame.statusExame || '').toUpperCase();
    this.concluido.set(atendimentoConcluido(status));
    this.etapa.set(status === StatusAgendamento.AGUARDANDO_LAUDO || this.concluido() ? 'laudo' : 'realizacao');
  }

  /** Etapa 1: registra a coleta do exame; ele passa a aguardar o laudo. */
  registrarRealizacao(): void {
    if (this.realizacao.invalid) {
      this.realizacao.markAllAsTouched();
      return;
    }
    if (this.concluido()) {
      this.etapa.set('laudo');
      return;
    }
    this.emitir(StatusAgendamento.AGUARDANDO_LAUDO);
  }

  /** Etapa 2: com o laudo e o resultado anexado, conclui o exame (ou salva a edição do concluído). */
  concluirExame(): void {
    if (this.laudoForm.invalid) {
      this.laudoForm.markAllAsTouched();
      return;
    }
    if (this.totalAnexos() === 0 && !this.concluido()) {
      return;
    }
    this.emitir(StatusAgendamento.REALIZADO);
  }

  onCancelar(): void {
    this.cancelar.emit();
  }

  private emitir(status: StatusAgendamento): void {
    if (!this.agendamento) return;

    const r = this.realizacao.getRawValue();
    const l = this.laudoForm.getRawValue();
    const dados = {
      tipo: r.tipo?.trim() ?? '',
      materialColetado: r.materialColetado?.trim() ?? '',
      descricao: r.descricao?.trim() ?? '',
      laudo: l.laudo?.trim() ?? '',
    };

    this.atendimentoConcluido.emit({
      ...this.agendamento,
      ...dados,
      status,
      statusExame: status,
      exame: { ...((this.agendamento as any).exame ?? {}), ...dados, status, statusExame: status },
    } as ConsultasFormAgendamentosModel);
  }
}
