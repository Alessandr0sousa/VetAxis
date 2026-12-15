import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Pet } from '../models/pet';
import { VeterinarioModel } from '../models/veterinario-model';
import { PetService } from '@features/pets';
import { RecursosDoPlanoService } from '@features/planos';
import { EscalaVeterinariosService, VeterinarioService } from '@features/veterinarios';
import { UserProfileService } from '@infrastructure/storage';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import {
  InternacaoAltaRequestDTO,
  InternacaoEvolucaoResponseDTO,
  InternacaoEvolucaoRequestDTO,
  InternacaoResponseDTO,
  InternacaoService,
  InternacaoStatusRequestDTO,
  OrigemTipo,
  StatusInternacao,
  especieDaFicha,
  PlanoInternacao,
  codigoFicha,
  FICHA,
} from '@features/internacoes';
import { AlertService } from '@shared/services';
import { InternacaoSidebarFilters } from './internacao-sidebar-filters/internacao-sidebar-filters';
import { InternacaoPatientList } from './internacao-patient-list/internacao-patient-list';
import { InternacaoDetail } from './internacao-detail/internacao-detail';
import { InternacaoModalAdmissao } from './internacao-modal-admissao/internacao-modal-admissao';
import { InternacaoModalEvolucao } from './internacao-modal-evolucao/internacao-modal-evolucao';
import { InternacaoModalStatus } from './internacao-modal-status/internacao-modal-status';
import { InternacaoModalAlta } from './internacao-modal-alta/internacao-modal-alta';
import { InternacaoModalObito } from './internacao-modal-obito/internacao-modal-obito';
import { InternacaoRelatorio } from './internacao-relatorio/internacao-relatorio';
import { getStatusClass, getStatusLabel, veterinarioDePlantao } from './internacao-ui.utils';
import { InternacaoFacade } from './internacao.facade';
import {
  createAdmissaoForm,
  createAltaForm,
  createEvolucaoForm,
  createStatusForm,
} from './internacao-form.factory';

@Component({
  selector: 'app-internacao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    InternacaoSidebarFilters,
    InternacaoPatientList,
    InternacaoDetail,
    InternacaoModalAdmissao,
    InternacaoModalEvolucao,
    InternacaoModalStatus,
    InternacaoModalAlta,
    InternacaoModalObito,
    InternacaoRelatorio,
    RouterLink,
  ],
  providers: [InternacaoFacade],
  templateUrl: './internacao.html',
  styleUrl: './internacao.scss',
})
export class Internacao {
  private readonly internacaoService = inject(InternacaoService);
  private readonly petService = inject(PetService);
  private readonly veterinarioService = inject(VeterinarioService);
  private readonly escalaService = inject(EscalaVeterinariosService);
  private readonly userProfileService = inject(UserProfileService);
  private readonly alertService = inject(AlertService);
  private readonly fb = inject(FormBuilder);
  private readonly facade = inject(InternacaoFacade);

  readonly pets = signal<Pet[]>([]);
  readonly veterinarios = signal<VeterinarioModel[]>([]);
  /** Diária padrão e planos de internação da tabela de preços. */
  readonly planos = signal<PlanoInternacao[]>([]);

  readonly listLoading = this.facade.listLoading;
  readonly detailLoading = this.facade.detailLoading;
  readonly evolucoesLoading = this.facade.evolucoesLoading;
  readonly internacoes = this.facade.internacoes;
  readonly evolucoes = this.facade.evolucoes;
  readonly selected = this.facade.selected;
  readonly listPage = this.facade.listPage;
  readonly listTotalPages = this.facade.listTotalPages;
  readonly evolucoesPage = this.facade.evolucoesPage;
  readonly evolucoesTotalPages = this.facade.evolucoesTotalPages;
  readonly filtroStatus = this.facade.filtroStatus;
  readonly busca = this.facade.busca;
  readonly activeTab = this.facade.activeTab;
  readonly modalNovaInternacao = this.facade.modalNovaInternacao;
  readonly modalNovaEvolucao = this.facade.modalNovaEvolucao;
  readonly modalAlterarStatus = this.facade.modalAlterarStatus;
  readonly modalAlta = this.facade.modalAlta;

  readonly origemTipos: OrigemTipo[] = ['CONSULTA', 'CIRURGIA', 'OUTRO'];
  readonly statusOptions: StatusInternacao[] = [
    'PRE_INTERNACAO',
    'ADMITIDO',
    'EM_OBSERVACAO',
    'EM_TRATAMENTO',
    'POS_CIRURGICO',
    'AGUARDANDO_ALTA',
    'ALTA_CONCLUIDA',
    'OBITO',
  ];

  readonly internacoesFiltradas = this.facade.internacoesFiltradas;
  readonly statusPermitidos = this.facade.statusPermitidos;
  readonly selectedIsFinalizado = this.facade.selectedIsFinalizado;
  private readonly plano = inject(RecursosDoPlanoService);
  /** Sem o módulo Internação: só consulta, impressão, alta e óbito (a API barra o resto). */
  readonly somenteLeitura = computed(() => !this.plano.recursos().internacao);

  readonly admissaoForm = createAdmissaoForm(this.fb, this.getNowLocalDateTime());
  readonly evolucaoForm = createEvolucaoForm(this.fb, this.getNowLocalDateTime());
  readonly statusForm = createStatusForm(this.fb);
  readonly altaForm = createAltaForm(this.fb, this.getNowLocalDateTime());

  ngOnInit(): void {
    this.carregarDadosAuxiliares();
    this.carregarInternacoes();
  }

  carregarInternacoes(page = this.listPage()): void {
    this.listLoading.set(true);
    this.internacaoService.listar(page, 20, 'dataHoraAdmissao,desc').subscribe({
      next: (res) => {
        this.internacoes.set(res.content ?? []);
        this.listPage.set(res.pageable?.pageNumber ?? res.number ?? page);
        this.listTotalPages.set(res.totalPages ?? 1);
        this.listLoading.set(false);
      },
      error: () => {
        this.listLoading.set(false);
        this.alertService.error('Erro ao carregar internações');
      },
    });
  }

  carregarDetalhe(id: number): void {
    this.detailLoading.set(true);
    this.internacaoService.detalhar(id).subscribe({
      next: (res) => {
        this.selected.set(res);
        this.detailLoading.set(false);
        this.activeTab.set('resumo');
        this.carregarEvolucoes(0);
      },
      error: () => {
        this.detailLoading.set(false);
        this.alertService.error('Erro ao carregar detalhes da internação');
      },
    });
  }

  carregarEvolucoes(page = this.evolucoesPage()): void {
    const item = this.selected();
    if (!item) return;

    this.evolucoesLoading.set(true);
    this.internacaoService.listarEvolucoes(item.id, page, 20).subscribe({
      next: (res) => {
        this.evolucoes.set(res.content ?? []);
        this.evolucoesPage.set(res.pageable?.pageNumber ?? res.number ?? page);
        this.evolucoesTotalPages.set(res.totalPages ?? 1);
        this.evolucoesLoading.set(false);
      },
      error: () => {
        this.evolucoesLoading.set(false);
        this.alertService.error('Erro ao carregar evoluções');
      },
    });
  }

  onBuscarChange(value: string): void {
    this.busca.set(value);
  }

  onFiltroStatusChange(value: string): void {
    this.filtroStatus.set((value as StatusInternacao) || '');
  }

  abrirModalNovaInternacao(): void {
    this.admissaoForm.reset({
      nome: '',
      petId: null,
      veterinarioId: null,
      origemTipo: 'OUTRO',
      dataHoraAdmissao: this.getNowLocalDateTime(),
      motivoInternacao: '',
      internamento: true,
      pesoEntrada: null,
      pesoAtual: null,
      planoInternacao: '',
    });
    this.modalNovaInternacao.set(true);
  }

  fecharModalNovaInternacao(): void {
    this.modalNovaInternacao.set(false);
  }

  salvarNovaInternacao(): void {
    if (this.admissaoForm.invalid) {
      this.admissaoForm.markAllAsTouched();
      this.alertService.warning('Preencha os campos obrigatórios para admitir o paciente');
      return;
    }

    const value = this.admissaoForm.getRawValue();
    const payload = {
      nome: value.nome || undefined,
      petId: Number(value.petId),
      veterinarioId: Number(value.veterinarioId),
      origemTipo: value.origemTipo!,
      origemId: null,
      dataHoraAdmissao: value.dataHoraAdmissao!,
      motivoInternacao: value.motivoInternacao!,
      internamento: true as const,
      pesoEntrada: this.parseNumero(value.pesoEntrada),
      pesoAtual: this.parseNumero(value.pesoAtual),
      planoInternacao: value.planoInternacao || null,
    };

    this.internacaoService.admitir(payload).subscribe({
      next: (res) => {
        if (!res || !Number.isFinite(res.id) || res.id <= 0) {
          this.alertService.error('A API respondeu sem confirmar a internação (id inválido).');
          return;
        }

        this.internacaoService.detalhar(res.id).subscribe({
          next: () => {
            this.internacaoService.listar(0, 20, 'dataHoraAdmissao,desc').subscribe({
              next: (page) => {
                const createdInList = (page.content ?? []).some((item) => item.id === res.id);
                if (!createdInList) {
                  this.alertService.warning(
                    'Internação criada, mas não apareceu na listagem atual. Verifique filtros/escopo da clínica.'
                  );
                } else {
                  this.alertService.success('Paciente admitido com sucesso');
                }

                this.modalNovaInternacao.set(false);
                this.carregarInternacoes(0);
                this.carregarDetalhe(res.id);
              },
              error: () => {
                this.alertService.warning(
                  'Internação confirmada no detalhe, mas não foi possível validar a listagem.'
                );
                this.modalNovaInternacao.set(false);
                this.carregarInternacoes(0);
                this.carregarDetalhe(res.id);
              },
            });
          },
          error: () => {
            this.alertService.error(
              'A API retornou sucesso, mas não foi possível confirmar a persistência da internação no backend.'
            );
          },
        });
      },
      error: (error) => {
        const backendMessage = String(error?.error?.message ?? '').toLowerCase();
        const isInternacaoAtiva =
          backendMessage.includes('interna') &&
          (backendMessage.includes('ativa') ||
            backendMessage.includes('internado') ||
            backendMessage.includes('tratamento') ||
            backendMessage.includes('já possui'));

        if (error?.status === 400 && isInternacaoAtiva) {
          this.alertService.warning('Este animal já encontra-se em tratamento na internação.');
          return;
        }

        this.alertService.error(error?.error?.message || 'Erro ao admitir paciente');
      },
    });
  }

  readonly relatorioAberto = signal(false);

  /** Pet da internação selecionada (espécie e tutor no relatório). */
  petDaInternacao(): Pet | null {
    return this.pets().find((pet) => pet.id === this.selected()?.petId) ?? null;
  }

  abrirRelatorio(): void {
    if (this.selected()) this.relatorioAberto.set(true);
  }

  fecharRelatorio(): void {
    this.relatorioAberto.set(false);
  }

  abrirModalEvolucao(): void {
    if (this.selectedIsFinalizado()) {
      this.alertService.warning('Não é possível adicionar evolução para internação encerrada');
      return;
    }

    const petSelecionado = this.pets().find((pet) => pet.id === this.selected()?.petId);

    this.evolucaoForm.reset({
      veterinarioId: this.selected()?.veterinarioId ?? null,
      dataHora: this.getNowLocalDateTime(),
      nomePaciente: this.selected()?.petNome ?? '',
      especie: especieDaFicha(petSelecionado?.especie),
      suspeitaClinica: '',
      tipoAlimentacao: '',
      quantidadeGramas: null,
      forma: '',
      estadoGeral: '',
      solicitacaoExames: '',
      exames: [],
      testesRapidos: [],
      pcr: '',
      qualPcrRealizado: '',
      trCelsius: null,
      fcBpm: null,
      frMpm: null,
      paMmHg: '',
      mucosa: '',
      urina: '',
      aspectoUrina: '',
      fezes: '',
      aspectoFezes: '',
      pesoAtual: null,
      alimento: '',
      urinaVezes: null,
      fezesVezes: null,
      vomito: '',
      vomitoConteudo: '',
      vomitoVezes: null,
      vomitoAspecto: '',
      houveVisita: '',
      conversaResponsavel: '',
      prognostico: '',
      indicacaoAlta: '',
      conduta: '',
      proximaReavaliacao: '',
    });
    this.modalNovaEvolucao.set(true);
    this.preencherVeterinarioDaEscala();
  }

  /**
   * Veterinário do relatório = quem está na escala agora (o responsável pela internação, se ele
   * estiver de plantão). Sem ninguém na escala, fica o responsável. Não sobrescreve se o usuário
   * já escolheu outro.
   */
  private preencherVeterinarioDaEscala(): void {
    const clinicaId = this.userProfileService.getClinicaId();
    if (!clinicaId) return;

    const agora = new Date();
    const ontem = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1);
    const meses = [agora, ontem]
      .map((d) => ({ ano: d.getFullYear(), mes: d.getMonth() + 1 }))
      .filter((m, i, todos) => todos.findIndex((o) => o.ano === m.ano && o.mes === m.mes) === i);

    forkJoin(
      meses.map((m) =>
        this.escalaService.buscar(m.ano, m.mes, clinicaId, 0, 500).pipe(
          map((res) => res.content ?? []),
          catchError(() => of([])),
        ),
      ),
    ).subscribe((listas) => {
      const controle = this.evolucaoForm.controls.veterinarioId;
      if (!this.modalNovaEvolucao() || controle.dirty) return;

      // Só os plantões de veterinários (a escala também tem funcionários)
      const turnos = listas.flat().flatMap((e) => (e.veterinarioId ? [{ ...e, veterinarioId: e.veterinarioId }] : []));
      const plantao = veterinarioDePlantao(turnos, agora, this.selected()?.veterinarioId);
      if (plantao && this.veterinarios().some((v) => Number(v.id) === plantao)) {
        controle.setValue(plantao);
      }
    });
  }

  fecharModalEvolucao(): void {
    this.modalNovaEvolucao.set(false);
  }

  salvarEvolucao(): void {
    const item = this.selected();
    if (!item) return;

    if (this.evolucaoForm.invalid) {
      this.evolucaoForm.markAllAsTouched();
      this.alertService.warning('Preencha os campos obrigatórios do relatório (marcados com *).');
      return;
    }

    const value = this.evolucaoForm.getRawValue();

    if (value.proximaReavaliacao) {
      const proximaReavaliacao = new Date(value.proximaReavaliacao).getTime();
      if (proximaReavaliacao <= Date.now()) {
        this.alertService.warning('A próxima reavaliação deve ser uma data futura');
        return;
      }

      if (proximaReavaliacao <= new Date(value.dataHora!).getTime()) {
        this.alertService.warning('A próxima reavaliação deve ser posterior ao registro da evolução');
        return;
      }
    }

    // Exames, testes e PCR só com solicitação = Sim; aspecto só com urina/fezes presentes;
    // conversa com o responsável só com visita = Sim. Campos de lista vão como código da ficha.
    const comExames = value.solicitacaoExames === 'SIM';
    const texto = (v: string) => v.trim() || null;
    const payload: InternacaoEvolucaoRequestDTO = {
      veterinarioId: Number(value.veterinarioId),
      dataHora: value.dataHora,
      nomePaciente: value.nomePaciente.trim(),
      especie: value.especie,
      suspeitaClinica: value.suspeitaClinica.trim(),
      tipoAlimentacao: [codigoFicha(FICHA.alimentacao, value.tipoAlimentacao) ?? ''],
      quantidadeGramas: value.quantidadeGramas,
      forma: codigoFicha(FICHA.formaAlimentacao, value.forma) ?? '',
      estadoGeral: value.estadoGeral,
      solicitacaoExames: value.solicitacaoExames,
      exames: comExames ? value.exames : [],
      testesRapidos: comExames ? value.testesRapidos : [],
      pcr: comExames ? value.pcr || null : null,
      qualPcrRealizado: comExames && value.pcr === 'SIM' ? texto(value.qualPcrRealizado) : null,
      trCelsius: value.trCelsius,
      fcBpm: value.fcBpm,
      frMpm: value.frMpm,
      paMmHg: texto(value.paMmHg),
      mucosa: value.mucosa.trim(),
      urina: value.urina,
      aspectoUrina: value.urina === 'PRESENTE' ? codigoFicha(FICHA.aspectoUrina, value.aspectoUrina) : null,
      fezes: value.fezes,
      aspectoFezes: value.fezes === 'PRESENTE' && value.aspectoFezes ? [codigoFicha(FICHA.aspectoFezes, value.aspectoFezes) ?? ''] : [],
      pesoAtual: value.pesoAtual,
      alimento: texto(value.alimento),
      urinaVezes: value.urina === 'PRESENTE' ? value.urinaVezes : null,
      fezesVezes: value.fezes === 'PRESENTE' ? value.fezesVezes : null,
      vomito: value.vomito || null,
      vomitoConteudo: value.vomito === 'SIM' ? texto(value.vomitoConteudo) : null,
      vomitoVezes: value.vomito === 'SIM' ? value.vomitoVezes : null,
      vomitoAspecto: value.vomito === 'SIM' ? texto(value.vomitoAspecto) : null,
      houveVisita: value.houveVisita === 'SIM',
      conversaResponsavel: value.houveVisita === 'SIM' ? texto(value.conversaResponsavel) : null,
      prognostico: codigoFicha(FICHA.prognostico, value.prognostico) ?? '',
      indicacaoAlta: value.indicacaoAlta,
      conduta: value.conduta.trim() || undefined,
      proximaReavaliacao: value.proximaReavaliacao || undefined,
    };

    this.internacaoService.registrarEvolucao(item.id, payload).subscribe({
      next: () => {
        this.alertService.success('Relatório de internamento registrado');
        this.modalNovaEvolucao.set(false);
        this.carregarEvolucoes(0);
      },
      error: (error) => {
        this.alertService.error(error?.error?.message || 'Erro ao registrar evolução');
      },
    });
  }

  abrirModalStatus(): void {
    if (this.selectedIsFinalizado()) {
      this.alertService.warning('Não é possível alterar status de internação encerrada');
      return;
    }

    this.statusForm.reset({
      novoStatus: null,
      justificativa: '',
    });
    this.modalAlterarStatus.set(true);
  }

  fecharModalStatus(): void {
    this.modalAlterarStatus.set(false);
  }

  salvarStatus(): void {
    const item = this.selected();
    if (!item) return;

    if (this.statusForm.invalid) {
      this.statusForm.markAllAsTouched();
      return;
    }

    const value = this.statusForm.getRawValue();
    // Óbito não muda só o status: abre o relatório de óbito, que encerra a internação ao salvar
    if (value.novoStatus === 'OBITO') {
      this.modalAlterarStatus.set(false);
      this.abrirModalObito();
      return;
    }
    const payload: InternacaoStatusRequestDTO = {
      novoStatus: value.novoStatus!,
      justificativa: value.justificativa || undefined,
    };

    this.internacaoService.alterarStatus(item.id, payload).subscribe({
      next: (res) => {
        this.alertService.success('Status alterado com sucesso');
        this.modalAlterarStatus.set(false);
        this.selected.set(res);
        this.carregarInternacoes(this.listPage());
      },
      error: (error) => {
        this.alertService.error(error?.error?.message || 'Erro ao alterar status');
      },
    });
  }

  /** Relatório de óbito (registrar ou, na internação já encerrada por óbito, ver/corrigir/imprimir). */
  readonly modalObito = signal(false);

  abrirModalObito(): void {
    if (this.selected()) this.modalObito.set(true);
  }

  obitoSalvo(res: InternacaoResponseDTO): void {
    this.modalObito.set(false);
    this.selected.set(res);
    this.carregarInternacoes(this.listPage());
  }

  abrirModalAlta(): void {
    if (this.selectedIsFinalizado()) {
      this.alertService.warning('Internação já encerrada');
      return;
    }

    this.altaForm.reset({
      dataHoraAlta: this.getNowLocalDateTime(),
      condicaoAlta: '',
      resumoAlta: '',
      orientacoesTutor: '',
      retornoRecomendado: false,
      dataRetorno: '',
    });
    this.modalAlta.set(true);
  }

  fecharModalAlta(): void {
    this.modalAlta.set(false);
  }

  salvarAlta(): void {
    const item = this.selected();
    if (!item) return;

    if (this.altaForm.invalid) {
      this.altaForm.markAllAsTouched();
      return;
    }

    const value = this.altaForm.getRawValue();

    if (value.retornoRecomendado && !value.dataRetorno) {
      this.alertService.warning('Informe a data de retorno quando o retorno for recomendado');
      return;
    }

    if (new Date(value.dataHoraAlta!).getTime() < new Date(item.dataHoraAdmissao).getTime()) {
      this.alertService.warning('A data/hora da alta deve ser posterior à admissão');
      return;
    }

    const payload: InternacaoAltaRequestDTO = {
      dataHoraAlta: value.dataHoraAlta!,
      condicaoAlta: value.condicaoAlta!,
      resumoAlta: value.resumoAlta!,
      orientacoesTutor: value.orientacoesTutor!,
      retornoRecomendado: !!value.retornoRecomendado,
      dataRetorno: value.retornoRecomendado ? value.dataRetorno! : null,
    };

    this.internacaoService.darAlta(item.id, payload).subscribe({
      next: (res) => {
        this.alertService.success('Alta registrada com sucesso');
        this.modalAlta.set(false);
        this.selected.set(res);
        this.carregarInternacoes(this.listPage());
      },
      error: (error) => {
        this.alertService.error(error?.error?.message || 'Erro ao registrar alta');
      },
    });
  }

  removerInternacao(id: number): void {
    this.alertService.confirm('Deseja remover esta internação?', 'Confirmação').then((ok) => {
      if (!ok) return;
      this.internacaoService.remover(id).subscribe({
        next: () => {
          this.alertService.success('Internação removida com sucesso');
          if (this.selected()?.id === id) {
            this.selected.set(null);
            this.evolucoes.set([]);
          }
          this.carregarInternacoes(this.listPage());
        },
        error: (error) => {
          this.alertService.error(error?.error?.message || 'Erro ao remover internação');
        },
      });
    });
  }

  setTab(tab: 'resumo' | 'evolucao' | 'prescricao' | 'alta'): void {
    this.activeTab.set(tab);
    if (tab === 'evolucao') {
      this.carregarEvolucoes(this.evolucoesPage());
    }
  }

  getStatusLabel(status: StatusInternacao): string {
    return getStatusLabel(status);
  }

  getStatusClass(status: StatusInternacao): string {
    return getStatusClass(status);
  }

  formatarData(date: string | null | undefined): string {
    if (!date) return '-';
    return new Date(date).toLocaleString('pt-BR');
  }

  private carregarDadosAuxiliares(): void {
    this.petService.listar(0, 200).subscribe({
      next: (res) => this.pets.set(res.content ?? []),
      error: () => this.alertService.warning('Não foi possível carregar os pets'),
    });

    this.internacaoService.planos().subscribe({
      next: (planos) => this.planos.set(planos ?? []),
      error: () => this.planos.set([]),
    });
    this.veterinarioService.listar(0, 200).subscribe({
      next: (res) => this.veterinarios.set(res.content ?? []),
      error: () => this.alertService.warning('Não foi possível carregar os veterinários'),
    });
  }

  private parseNumero(valor: unknown): number | null {
    if (valor === null || valor === undefined || valor === '') return null;
    const numero = Number(valor);
    if (!Number.isFinite(numero) || numero <= 0) return null;
    return numero;
  }

  private getNowLocalDateTime(): string {
    const agora = new Date();
    const tzOffset = agora.getTimezoneOffset() * 60000;
    return new Date(agora.getTime() - tzOffset).toISOString().slice(0, 16);
  }

}
