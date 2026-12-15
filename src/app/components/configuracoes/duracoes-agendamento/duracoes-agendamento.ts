import { ChangeDetectionStrategy, Component, OnInit, inject, output, signal } from '@angular/core';
import { DisponibilidadeService, DuracoesAgendamento, opcoesDuracao, rotuloDuracao } from '@features/agendamentos';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';

/** Diálogo da duração padrão de cada tipo de atendimento (ADMIN da clínica e autônomo). */
@Component({
  selector: 'app-duracoes-agendamento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './duracoes-agendamento.html',
})
export class DuracoesAgendamentoDialogo implements OnInit {
  private readonly service = inject(DisponibilidadeService);
  private readonly alert = inject(AlertService);
  readonly fechar = output<void>();

  readonly tipos = (
    [
      { codigo: 'CONSULTA', rotulo: 'Consulta' },
      { codigo: 'VACINA', rotulo: 'Vacina' },
      { codigo: 'EXAME', rotulo: 'Exame' },
      { codigo: 'SERVICO', rotulo: 'Serviço' },
      { codigo: 'CIRURGIA', rotulo: 'Cirurgia' },
    ] as { codigo: keyof DuracoesAgendamento; rotulo: string }[]
  ).filter((t) => t.codigo !== 'CIRURGIA' || !inject(UserProfileService).ehAutonomo());

  readonly duracoes = signal<DuracoesAgendamento | null>(null);
  readonly salvando = signal(false);
  readonly opcoesDuracao = opcoesDuracao;
  readonly rotuloDuracao = rotuloDuracao;

  ngOnInit(): void {
    this.service.duracoes().subscribe({
      next: (d) => this.duracoes.set(d),
      error: (err) => {
        this.alert.error(err?.error?.message ?? 'Não foi possível carregar as durações.');
        this.fechar.emit();
      },
    });
  }

  mudar(tipo: keyof DuracoesAgendamento, valor: string): void {
    this.duracoes.update((d) => (d ? { ...d, [tipo]: Number(valor) } : d));
  }

  salvar(): void {
    const duracoes = this.duracoes();
    if (!duracoes) return;
    this.salvando.set(true);
    this.service.salvarDuracoes(duracoes).subscribe({
      next: () => {
        this.salvando.set(false);
        this.fechar.emit();
        this.alert.success('Duração dos atendimentos salva. Vale para os próximos agendamentos.');
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível salvar as durações.');
      },
    });
  }
}
