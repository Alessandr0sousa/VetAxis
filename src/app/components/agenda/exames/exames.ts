import { ChangeDetectionStrategy, Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { AgendamentoCompleto, StatusAgendamento, TipoAgendamento } from '@core/models';
import { AgendamentosService } from '@features/agendamentos';
import { AlertService } from '@shared/services';
import { atendimentoConcluido, normalizarAgendamento, normalizarAgendamentos } from '@shared/utils';
import { ConsultasFormAgendamentos } from '../../consultas/consultas-form-agendamentos/consultas-form-agendamentos';
import { AgendamentosDoDia } from '../../shared/agendamentos-do-dia/agendamentos-do-dia';
import { PetResumo } from '../../shared/pet-resumo/pet-resumo';
import { ExameForm } from './exame-form/exame-form';

type Modo = 'lista' | 'agendar' | 'atendimento';

@Component({
  selector: 'app-exames',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgendamentosDoDia, ConsultasFormAgendamentos, PetResumo, ExameForm],
  templateUrl: './exames.html',
})
export class Exames implements OnInit {
  private readonly agendamentoService = inject(AgendamentosService);
  private readonly alertService = inject(AlertService);
  private readonly lista = viewChild(AgendamentosDoDia);

  readonly tipo = TipoAgendamento.EXAME;
  readonly modo = signal<Modo>('lista');
  readonly selecionado = signal<AgendamentoCompleto | undefined>(undefined);
  /** Edição de um exame já concluído (não muda o status nem exige novo anexo). */
  readonly editando = signal(false);
  /** Agendamento ainda não realizado aberto pelo histórico do pet, no formulário de agendamento. */
  readonly agendamentoEmEdicao = signal<AgendamentoCompleto | undefined>(undefined);
  private readonly router = inject(Router);
  /** Exames de hoje para trás ainda sem laudo (agendados, em atendimento ou coletados): ficam até o laudo. */
  readonly pendentes = signal<AgendamentoCompleto[]>([]);

  constructor() {
    // Botão "Editar" da linha do tempo do pet: chega com o id do agendamento no state da navegação
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => {
        const id = this.router.lastSuccessfulNavigation?.extras.state?.['editarAgendamentoId'];
        if (typeof id === 'number') this.abrirPeloHistorico(id);
      });
  }

  /** Atendimento concluído abre na edição do atendimento; os demais, na edição do agendamento. */
  private abrirPeloHistorico(id: number): void {
    this.agendamentoService.buscarPorId(id).subscribe({
      next: (agendamento) => {
        const item = normalizarAgendamento(agendamento);
        if (atendimentoConcluido(item.status)) {
          this.editar(item);
          return;
        }
        this.selecionado.set(undefined);
        this.agendamentoEmEdicao.set(item);
        this.modo.set('agendar');
      },
      error: () => this.alertService.error('Não foi possível abrir o exame.'),
    });
  }

  ngOnInit(): void {
    this.carregarPendentes();
  }

  carregarPendentes(): void {
    this.agendamentoService.examesPendentesDeLaudo().subscribe({
      next: (lista) => this.pendentes.set(normalizarAgendamentos(lista)),
      error: () => this.pendentes.set([]),
    });
  }

  agendar(): void {
    this.selecionado.set(undefined);
    this.agendamentoEmEdicao.set(undefined);
    this.modo.set('agendar');
  }

  voltarParaLista(): void {
    this.selecionado.set(undefined);
    this.agendamentoEmEdicao.set(undefined);
    this.editando.set(false);
    this.modo.set('lista');
    this.carregarPendentes();
  }

  editar(item: AgendamentoCompleto): void {
    this.editando.set(true);
    this.selecionado.set(item);
    this.modo.set('atendimento');
  }

  iniciar(item: AgendamentoCompleto): void {
    this.editando.set(false);
    const status = StatusAgendamento.INICIADO;
    const atualizado = {
      ...item,
      status,
      statusExame: status,
      exame: { ...(item as any).exame, status, statusExame: status },
    } as AgendamentoCompleto;

    // Exame já realizado: abre direto na etapa do laudo, sem mudar o status.
    if (item.status === StatusAgendamento.AGUARDANDO_LAUDO) {
      this.selecionado.set(item);
      this.modo.set('atendimento');
      return;
    }

    // Abre o atendimento imediatamente; reverte em caso de erro.
    this.selecionado.set(atualizado);
    this.modo.set('atendimento');

    if (item.status === status) {
      return;
    }

    this.agendamentoService.atualizarAgendamento(atualizado).subscribe({
      error: (err) => {
        this.alertService.error(err?.error?.message || 'Erro ao iniciar exame');
        this.voltarParaLista();
      },
    });
  }

  concluir(item: AgendamentoCompleto): void {
    this.agendamentoService.atualizarAgendamento(item).subscribe({
      next: () => {
        this.alertService.success(
          this.editando()
            ? 'Alterações salvas!'
            : item.status === StatusAgendamento.AGUARDANDO_LAUDO
              ? 'Coleta registrada. Use "Laudar" para emitir o laudo e anexar o resultado.'
              : 'Exame laudado e concluído!',
        );
        this.voltarParaLista();
        this.lista()?.recarregar();
        this.carregarPendentes();
      },
      error: (err) => this.alertService.error(err?.error?.message || 'Erro ao salvar o exame'),
    });
  }
}
