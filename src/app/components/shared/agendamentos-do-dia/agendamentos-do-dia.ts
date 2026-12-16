import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AgendamentoCompleto, TipoAgendamento, TipoAgendamentoLabels } from '@core/models';
import { AgendamentosService } from '@features/agendamentos';
import { PERFIS_ATENDIMENTO } from '@infrastructure/guards';
import { UserProfileService } from '@infrastructure/storage';
import {
  atendimentoConcluido,
  classeStatus,
  filtrarPorTipo,
  formatarDataBR,
  normalizarAgendamentos,
  podeIniciarAtendimento,
  rotuloStatus,
} from '@shared/utils';

/**
 * Lista os agendamentos de um tipo para um dia, com navegação entre datas.
 * Usado pelas telas de Consultas, Exames, Cirurgias e Vacinas.
 */
@Component({
  selector: 'app-agendamentos-do-dia',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  templateUrl: './agendamentos-do-dia.html',
  styleUrl: './agendamentos-do-dia.scss',
})
export class AgendamentosDoDia {
  private readonly agendamentosService = inject(AgendamentosService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly atende = inject(UserProfileService).possuiPerfil(PERFIS_ATENDIMENTO);

  readonly tipo = input.required<TipoAgendamento>();
  readonly titulo = input.required<string>();
  readonly icone = input<string>('fa-solid fa-calendar-day');
  readonly textoVazio = input<string>('Nenhum agendamento para este dia.');
  /** Atendimentos pendentes de outros dias (ex.: exames sem laudo), exibidos acima da lista do dia. */
  readonly pendentes = input<AgendamentoCompleto[]>([]);
  readonly tituloPendentes = input<string>('Pendentes');

  readonly iniciar = output<AgendamentoCompleto>();
  /** Atendimento já concluído: abre o formulário para edição, sem mudar o status. */
  readonly editar = output<AgendamentoCompleto>();
  readonly agendar = output<void>();

  readonly dia = signal(this.hojeMeiaNoite());
  readonly carregando = signal(false);
  readonly erro = signal(false);
  readonly itens = signal<AgendamentoCompleto[]>([]);

  /** "Terça-feira, 08 de dezembro de 2026". */
  readonly diaLabel = computed(() => {
    const texto = this.dia().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  });
  /** "consulta", "exame"... (contador e botão do cartão). */
  readonly nomeItem = computed(() => TipoAgendamentoLabels[this.tipo()].toLowerCase());
  /** Pendentes que não são do dia exibido (os do dia já aparecem na lista abaixo). */
  readonly pendentesDeOutrosDias = computed(() => {
    const dia = formatarDataBR(this.dia());
    return this.pendentes().filter((p) => p.dia !== dia);
  });
  readonly ehHoje = computed(() => this.dia().getTime() === this.hojeMeiaNoite().getTime());

  /** Fora os serviços, só o veterinário ou o administrador atende (a API também recusa o atendente). */
  readonly podeAtender = computed(() => this.tipo() === TipoAgendamento.SERVICO || this.atende);

  readonly classeStatus = classeStatus;
  readonly rotuloStatus = rotuloStatus;
  readonly podeIniciar = podeIniciarAtendimento;
  readonly concluido = atendimentoConcluido;

  constructor() {
    effect(() => {
      // Recarrega sempre que o dia ou o tipo mudar.
      this.carregar(this.dia(), this.tipo());
    });
  }

  recarregar(): void {
    this.carregar(this.dia(), this.tipo());
  }

  mudarDia(delta: number): void {
    const novo = new Date(this.dia());
    novo.setDate(novo.getDate() + delta);
    this.dia.set(novo);
  }

  irParaHoje(): void {
    this.dia.set(this.hojeMeiaNoite());
  }

  private carregar(dia: Date, tipo: TipoAgendamento): void {
    this.carregando.set(true);
    this.erro.set(false);

    this.agendamentosService
      .buscarPorCampo({
        campo: 'dia',
        valor: formatarDataBR(dia),
        page: 0,
        size: 200,
        sort: [
          { field: 'dia', direction: 'asc' },
          { field: 'horario', direction: 'asc' },
        ],
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.itens.set(filtrarPorTipo(normalizarAgendamentos(page.content), tipo));
          this.carregando.set(false);
        },
        error: () => {
          this.itens.set([]);
          this.erro.set(true);
          this.carregando.set(false);
        },
      });
  }

  private hojeMeiaNoite(): Date {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    return hoje;
  }
}
