import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { AgendamentoCompleto, StatusAgendamento, TipoAgendamento } from '@core/models';
import { AgendamentosService } from '@features/agendamentos';
import { AlertService } from '@shared/services';
import { atendimentoConcluido, normalizarAgendamento } from '@shared/utils';
import { ConsultasFormAgendamentos } from '../../consultas/consultas-form-agendamentos/consultas-form-agendamentos';
import { AgendamentosDoDia } from '../../shared/agendamentos-do-dia/agendamentos-do-dia';
import { PetResumo } from '../../shared/pet-resumo/pet-resumo';
import { ServicoAtendimento } from './servico-atendimento/servico-atendimento';

type Modo = 'lista' | 'agendar' | 'atendimento';

/** Agenda › Serviços: serviços do catálogo agendados para os pets. */
@Component({
  selector: 'app-agenda-servicos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgendamentosDoDia, ConsultasFormAgendamentos, PetResumo, ServicoAtendimento],
  templateUrl: './servicos.html',
})
export class AgendaServicos {
  private readonly agendamentoService = inject(AgendamentosService);
  private readonly alertService = inject(AlertService);
  private readonly lista = viewChild(AgendamentosDoDia);

  readonly tipo = TipoAgendamento.SERVICO;
  readonly modo = signal<Modo>('lista');
  readonly selecionado = signal<AgendamentoCompleto | undefined>(undefined);
  /** Edição de um atendimento já concluído (não muda o status). */
  readonly editando = signal(false);
  /** Agendamento ainda não realizado aberto pelo histórico do pet, no formulário de agendamento. */
  readonly agendamentoEmEdicao = signal<AgendamentoCompleto | undefined>(undefined);
  private readonly router = inject(Router);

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
      error: () => this.alertService.error('Não foi possível abrir o serviço.'),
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
      statusServico: status,
      servico: { ...item.servico, statusServico: status },
    } as AgendamentoCompleto;

    // Abre o atendimento imediatamente; reverte em caso de erro.
    this.selecionado.set(atualizado);
    this.modo.set('atendimento');

    if (item.status === status) {
      return;
    }

    this.agendamentoService.atualizarAgendamento(atualizado as any).subscribe({
      error: () => {
        this.alertService.error('Erro ao iniciar o serviço');
        this.voltarParaLista();
      },
    });
  }

  concluir(item: AgendamentoCompleto): void {
    this.agendamentoService.atualizarAgendamento(item as any).subscribe({
      next: () => {
        this.alertService.success(this.editando() ? 'Alterações salvas!' : 'Serviço finalizado com sucesso!');
        this.voltarParaLista();
        this.lista()?.recarregar();
      },
      error: (err) => this.alertService.error(err?.error?.message || 'Erro ao finalizar o serviço'),
    });
  }
}
