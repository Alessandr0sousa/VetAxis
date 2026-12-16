import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, switchMap } from 'rxjs';
import { AgendamentoCompleto, StatusAgendamento, TipoAgendamento } from '@core/models';
import { AgendamentosService } from '@features/agendamentos';
import { AlertService } from '@shared/services';
import { atendimentoConcluido, normalizarAgendamento } from '@shared/utils';
import { AgendamentosDoDia } from '../shared/agendamentos-do-dia/agendamentos-do-dia';
import { PetResumo } from '../shared/pet-resumo/pet-resumo';
import { ConsultaForm } from './consulta-form/consulta-form';
import { ConsultasFormAgendamentos } from './consultas-form-agendamentos/consultas-form-agendamentos';

type Modo = 'lista' | 'agendar' | 'atendimento';

@Component({
  selector: 'app-consultas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgendamentosDoDia, ConsultaForm, ConsultasFormAgendamentos, PetResumo],
  templateUrl: './consultas.html',
})
export class Consultas {
  private readonly agendamentoService = inject(AgendamentosService);
  private readonly alertService = inject(AlertService);
  private readonly lista = viewChild(AgendamentosDoDia);

  readonly tipo = TipoAgendamento.CONSULTA;
  readonly modo = signal<Modo>('lista');
  readonly emAtendimento = signal<AgendamentoCompleto | undefined>(undefined);
  /** Edição de uma consulta já concluída (não muda o status nem oferece retorno). */
  readonly editando = signal(false);
  /** Consulta de origem quando o usuário opta por agendar um retorno. */
  readonly retorno = signal<AgendamentoCompleto | undefined>(undefined);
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

  /** Consulta concluída abre na edição do atendimento; as demais, na edição do agendamento. */
  private abrirPeloHistorico(id: number): void {
    this.agendamentoService.buscarPorId(id).subscribe({
      next: (agendamento) => {
        const item = normalizarAgendamento(agendamento);
        if (atendimentoConcluido(item.status)) {
          this.editar(item);
          return;
        }
        this.retorno.set(undefined);
        this.emAtendimento.set(undefined);
        this.agendamentoEmEdicao.set(item);
        this.modo.set('agendar');
      },
      error: () => this.alertService.error('Não foi possível abrir a consulta.'),
    });
  }

  agendar(retorno?: AgendamentoCompleto): void {
    this.retorno.set(retorno);
    this.emAtendimento.set(undefined);
    this.agendamentoEmEdicao.set(undefined);
    this.modo.set('agendar');
  }

  voltarParaLista(): void {
    this.retorno.set(undefined);
    this.emAtendimento.set(undefined);
    this.agendamentoEmEdicao.set(undefined);
    this.editando.set(false);
    this.modo.set('lista');
  }

  editar(item: AgendamentoCompleto): void {
    this.agendamentoService.buscarPorId(item.id).subscribe({
      next: (agendamento) => {
        this.editando.set(true);
        this.emAtendimento.set(normalizarAgendamento({ ...item, ...agendamento }));
        this.modo.set('atendimento');
      },
      error: () => this.alertService.error('Não foi possível abrir a consulta.'),
    });
  }

  iniciarConsulta(item: AgendamentoCompleto): void {
    this.editando.set(false);
    const agendaDto: AgendamentoCompleto = {
      ...item,
      anamnese: item.anamnese || '',
      exameFisico: item.exameFisico || '',
      tratamento: item.tratamento || '',
      prescricao: item.prescricao || '',
      diagnostico: item.diagnostico || '',
      internamento: item.internamento || false,
      status: StatusAgendamento.INICIADO,
    };
    delete (agendaDto as any).veterinarioNome;
    delete (agendaDto as any).petNome;

    this.agendamentoService
      .atualizarConsulta(agendaDto)
      .pipe(switchMap(() => this.agendamentoService.buscarPorId(item.id)))
      .subscribe({
        next: (agendamento) => {
          this.emAtendimento.set(normalizarAgendamento({ ...item, ...agendamento }));
          this.modo.set('atendimento');
        },
        error: (err) => this.alertService.error(err?.error?.message || 'Não foi possível iniciar a consulta.'),
      });
  }

  onConsultaConcluida(consulta: AgendamentoCompleto): void {
    this.agendamentoService.atualizarConsulta(consulta).subscribe({
      next: () => {
        if (this.editando()) {
          this.alertService.success('Alterações salvas!');
          this.voltarParaLista();
          this.lista()?.recarregar();
          return;
        }
        this.perguntarRetorno(consulta);
      },
      // 400 traz a mensagem de negócio (ex.: estoque insuficiente).
      error: (err) => this.alertService.error(err?.error?.message || 'Erro ao salvar consulta.'),
    });
  }

  private perguntarRetorno(consulta: AgendamentoCompleto): void {
    const origem = this.emAtendimento() ?? consulta;
    this.voltarParaLista();
    this.lista()?.recarregar();

    this.alertService.confirm('Deseja agendar retorno dessa consulta?').then((agendarRetorno) => {
      if (agendarRetorno) {
        this.agendar({ ...origem, isRetorno: true });
      } else {
        this.alertService.success('Consulta concluída com sucesso!');
      }
    });
  }
}
