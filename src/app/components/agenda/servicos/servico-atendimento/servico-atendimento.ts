import { Component, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AgendamentoCompleto, StatusAgendamento } from '@core/models';
import { atendimentoConcluido } from '@shared/utils';

/** Conclusão de um serviço agendado: registra as observações e marca como realizado. */
@Component({
  selector: 'app-servico-atendimento',
  imports: [ReactiveFormsModule],
  templateUrl: './servico-atendimento.html',
})
export class ServicoAtendimento implements OnInit {
  @Input() agendamento?: AgendamentoCompleto;
  @Output() cancelar = new EventEmitter<void>();
  @Output() atendimentoConcluido = new EventEmitter<AgendamentoCompleto>();

  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.group({
    observacoes: ['', Validators.maxLength(5000)],
  });

  ngOnInit(): void {
    this.form.patchValue({ observacoes: this.agendamento?.servico?.observacoes ?? '' });
  }

  /** Serviço já realizado aberto para edição. */
  get concluido(): boolean {
    return atendimentoConcluido(this.agendamento?.status);
  }

  moeda(v: number | null | undefined): string {
    return Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  salvar(): void {
    if (!this.agendamento || this.form.invalid) return;

    const status = StatusAgendamento.REALIZADO;
    const observacoes = this.form.value.observacoes?.trim() || null;
    this.atendimentoConcluido.emit({
      ...this.agendamento,
      status,
      statusServico: status,
      observacoes,
      servico: { ...this.agendamento.servico!, observacoes, statusServico: status },
    });
  }
}
