import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, forkJoin, interval } from 'rxjs';
import { AutenticacaoService } from '@core/services';
import { AgendamentosService } from '@features/agendamentos';
import { EstoqueService, ItemEstoque } from '@features/estoque';
import { PetService } from '@features/pets';
import { ServicoModel, ServicoService } from '@features/servicos';
import { EscalaVeterinariosItem, EscalaVeterinariosService, VeterinarioService } from '@features/veterinarios';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { formatarDataBR, normalizarAgendamentos, parseDataBR } from '@shared/utils';
import { TipoAgendamento, TipoAgendamentoLabels } from '../../models/agendamentos-model';
import { StatusAgendamento } from '../../models/consulta-model';
import { ConsultasFormAgendamentosModel } from '../../models/consultas-form-agendametos-model';
import { Pet } from '../../models/pet';
import { VeterinarioModel } from '../../models/veterinario-model';
import { AgendaCalendario } from '../../shared/agenda-calendario/agenda-calendario';
import { AnexosUpload } from '../../shared/anexos-upload/anexos-upload';
import { InsumoVacina, VacinaInsumos, insumosIncompletos, insumosParaApi } from '../../shared/vacina-insumos/vacina-insumos';
import { ConsultasList } from '../consultas-list/consultas-list';
import { FinanceiroService } from '@features/financeiro';

type HorarioDisponivel = {
  horario: string;
  agendado: boolean;
};

/** Rótulos dos controles para listar o que falta preencher (chave = caminho no form). */
const ROTULOS_CAMPOS: Record<string, string> = {
  veterinario: 'Veterinário',
  veterinarioNome: 'Veterinário',
  pet: 'Pet',
  petNome: 'Pet',
  dia: 'Dia',
  horario: 'Horário',
  peso: 'Peso',
  'consulta.anamnese': 'Anamnese / motivo (mín. 10 caracteres)',
  'exame.tipo': 'Tipo de exame',
  'exame.descricao': 'Descrição',
  'exame.materialColetado': 'Material coletado',
  'cirurgia.tipo': 'Tipo de cirurgia',
  'cirurgia.descricao': 'Descrição',
  'cirurgia.protocoloAnestesia': 'Protocolo de anestesia',
  'servico.servicoId': 'Serviço',
  'vacina.tipo': 'Tipo de vacina',
  'vacina.nome': 'Nome da vacina',
  'vacina.dose': 'Dose',
};

/** Intervalo entre horários gerados a partir da escala (minutos). */
const INTERVALO_HORARIOS_MIN = 60;

/**
 * Formulário único de agendamento para todos os tipos (consulta, exame, cirurgia, vacina).
 *
 * Entradas:
 * - `dto`: agendamento existente a ser editado/reagendado;
 * - `retornoDe`: consulta de origem quando se agenda um retorno (cria um NOVO agendamento);
 * - `petInicial`: pet pré-selecionado (ex.: atalho a partir da lista de pets).
 */
@Component({
  selector: 'app-consultas-form-agendamentos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AgendaCalendario, CommonModule, ReactiveFormsModule, ConsultasList, AnexosUpload, VacinaInsumos],
  templateUrl: './consultas-form-agendamentos.html',
  styleUrls: ['./consultas-form-agendamentos.scss'],
})
export class ConsultasFormAgendamentos implements OnInit {
  @Input() dto?: ConsultasFormAgendamentosModel;
  @Input() retornoDe?: ConsultasFormAgendamentosModel;
  @Input() petInicial?: Pet;
  @Input() tipoAgendamento: TipoAgendamento = TipoAgendamento.CONSULTA;
  @Output() cancelar = new EventEmitter<void>();
  @ViewChild(AnexosUpload) anexosUpload?: AnexosUpload;

  private readonly fb = inject(FormBuilder);
  private readonly vetService = inject(VeterinarioService);
  private readonly petService = inject(PetService);
  private readonly agendamentoService = inject(AgendamentosService);
  private readonly escalaService = inject(EscalaVeterinariosService);
  private readonly swa = inject(AlertService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly userProfileService = inject(UserProfileService);
  private readonly estoqueService = inject(EstoqueService);
  private readonly servicoService = inject(ServicoService);
  private readonly financeiroService = inject(FinanceiroService);
  private readonly authService = inject(AutenticacaoService);

  readonly tipoAgendamentoEnum = TipoAgendamento;
  readonly tipoAgendamentoLabels = TipoAgendamentoLabels;

  readonly pets = signal<Pet[]>([]);
  readonly vets = signal<VeterinarioModel[]>([]);
  readonly salvando = signal(false);
  form!: FormGroup;
  diaSelected = formatarDataBR(new Date());

  readonly escalasVeterinario = signal<EscalaVeterinariosItem[]>([]);
  readonly agendamentosDoDia = signal<ConsultasFormAgendamentosModel[]>([]);
  /** Data selecionada (meia-noite local) — usada para filtrar a escala por dia/mês/ano. */
  readonly dataSelecionada = signal<Date | null>(null);

  /** Vacinas do estoque (medicamentos ativos de categoria Vacina). */
  readonly vacinasEstoque = signal<ItemEstoque[]>([]);
  readonly vacinaEstoqueId = signal<number | null>(null);
  /** Insumos da aplicação (seringa, diluente...), além da própria vacina. */
  readonly vacinaInsumos = signal<InsumoVacina[]>([]);
  readonly vacinaEstoque = computed(() => {
    const id = this.vacinaEstoqueId();
    return id ? (this.vacinasEstoque().find((v) => v.id === id) ?? null) : null;
  });

  /** Serviços ativos do catálogo (agendamento de serviço). */
  readonly servicosCatalogo = signal<ServicoModel[]>([]);
  /** Tipos de consulta da tabela de preços (Financeiro › Tabela de preços). */
  readonly tiposConsulta = signal<{ nome: string; valor: number }[]>([]);
  readonly servicoSelecionadoId = signal<number | null>(null);
  /** Serviço do agendamento em edição (pode estar inativo no catálogo). */
  private servicoAgendado: { servicoId: number; nome?: string; preco?: number } | null = null;
  readonly servicoSelecionado = computed(() => {
    const id = this.servicoSelecionadoId();
    return id ? (this.servicosCatalogo().find((s) => s.id === id) ?? null) : null;
  });

  readonly diasHabilitados = computed<Date[]>(() => {
    const unicas = new Map<string, Date>();
    for (const escala of this.escalasVeterinario()) {
      if (!Number.isInteger(escala.dia) || escala.dia < 1 || escala.dia > 31) continue;
      unicas.set(this.chaveData(escala.ano, escala.mes, escala.dia), new Date(escala.ano, escala.mes - 1, escala.dia));
    }
    return [...unicas.values()].sort((a, b) => a.getTime() - b.getTime());
  });

  /** "Agora" (horário local): atualizado ao trocar de dia e a cada minuto, para esconder horários que já passaram. */
  readonly agora = signal(new Date());

  /** Horários da escala no dia selecionado, sem descartar os que já passaram. */
  private readonly horariosDaEscala = computed<HorarioDisponivel[]>(() => {
    const data = this.dataSelecionada();
    if (!data) return [];

    const chave = this.chaveData(data.getFullYear(), data.getMonth() + 1, data.getDate());
    const escalasDoDia = this.escalasVeterinario().filter(
      (escala) => this.chaveData(escala.ano, escala.mes, escala.dia) === chave,
    );
    if (escalasDoDia.length === 0) return [];

    // Horário do próprio agendamento em edição não deve aparecer como ocupado.
    const horariosOcupados = new Set(
      this.agendamentosDoDia()
        .filter((a) => a.id !== this.dto?.id && a.status !== StatusAgendamento.CANCELADO)
        .map((a) => a.horario),
    );

    const horarios = new Set<string>();
    for (const escala of escalasDoDia) {
      this.gerarHorarios(escala.horaInicio, escala.horaFim).forEach((h) => horarios.add(h));
    }

    return [...horarios]
      .sort((a, b) => a.localeCompare(b))
      .map((horario) => ({ horario, agendado: horariosOcupados.has(horario) }));
  });

  /**
   * Só horários futuros. Na edição, o dia/horário já salvos continuam selecionáveis
   * (concluir/editar um atendimento antigo); o backend recusa (400) remarcar para o passado.
   */
  readonly horariosDisponiveis = computed<HorarioDisponivel[]>(() => {
    const data = this.dataSelecionada();
    if (!data) return [];
    const agora = this.agora();
    return this.horariosDaEscala().filter(
      (h) => this.ehHorarioOriginal(data, h.horario) || !this.jaPassou(data, h.horario, agora),
    );
  });

  /** O dia selecionado é hoje e todos os horários da escala já passaram. */
  readonly semHorariosHoje = computed(() => {
    const data = this.dataSelecionada();
    return (
      !!data &&
      this.mesmoDia(data, this.agora()) &&
      this.horariosDaEscala().length > 0 &&
      this.horariosDisponiveis().length === 0
    );
  });

  /** Veterinário autônomo: o veterinário do agendamento é sempre ele (o backend força). */
  readonly ehAutonomo = this.userProfileService.ehAutonomo();
  private readonly vetIdAutonomo = this.userProfileService.getUserProfile()?.veterinarioId ?? null;
  /** Autônomo sem CPF/CRMV cadastrados: não consegue agendar. */
  readonly semDadosProfissionais = this.ehAutonomo && !this.vetIdAutonomo;
  static readonly MSG_SEM_DADOS =
    'Seus dados profissionais (CPF/CRMV) ainda não foram cadastrados. Peça ao administrador do sistema para completá-los.';
  readonly msgSemDados = ConsultasFormAgendamentos.MSG_SEM_DADOS;

  get titulo(): string {
    const tipo = this.tipoAgendamentoLabels[this.tipoAgendamento];
    if (this.retornoDe) return `Agendar retorno de ${tipo}`;
    return this.dto?.id ? `Editar agendamento de ${tipo}` : `Agendamento de ${tipo}`;
  }

  /** "Dados da consulta", "Dados do exame"... */
  get tituloDados(): string {
    const masculino = this.tipoAgendamento === TipoAgendamento.EXAME || this.tipoAgendamento === TipoAgendamento.SERVICO;
    return `Dados ${masculino ? 'do' : 'da'} ${this.tipoAgendamentoLabels[this.tipoAgendamento].toLowerCase()}`;
  }

  ngOnInit(): void {
    this.form = this.criarForm();
    this.aplicarValidadoresPorTipo();
    this.carregarDadosIniciais();
    interval(60_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.agora.set(new Date()));
    if (this.tipoAgendamento === TipoAgendamento.VACINA) this.carregarVacinasEstoque();
    if (this.tipoAgendamento === TipoAgendamento.SERVICO) this.carregarServicos();
    if (this.tipoAgendamento === TipoAgendamento.CONSULTA) this.carregarTiposConsulta();

    if (this.dto) {
      this.preencherComAgendamento(this.dto, false);
    } else if (this.retornoDe) {
      this.preencherComAgendamento(this.retornoDe, true);
    } else if (this.petInicial) {
      this.form.patchValue({ pet: this.petInicial, petNome: this.petInicial.nome });
    }

    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((val) => {
      this.form.get('nome')?.setValue(this.montarNomeAgendamento(val), { emitEvent: false });
    });

    // Autônomo sem veterinário vinculado: o backend recusa (400); não deixa preencher à toa.
    if (this.semDadosProfissionais) {
      this.form.disable({ emitEvent: false });
      void this.avisarSemDadosProfissionais();
    }
  }

  private async avisarSemDadosProfissionais(): Promise<void> {
    const sair = await this.swa.confirm(
      `${this.msgSemDados} Depois que o cadastro for completado, saia e entre de novo no sistema. Deseja sair agora?`,
      'Dados profissionais pendentes',
    );
    if (sair) this.authService.logout();
  }

  /** Recarrega o perfil (veterinarioId vem no login). */
  sairEEntrarDeNovo(): void {
    this.authService.logout();
  }

  /** Rótulos dos campos inválidos, sem repetir (ex.: veterinario/veterinarioNome). */
  camposInvalidos(): string[] {
    const rotulos = new Set<string>();
    const visitar = (grupo: FormGroup, prefixo: string) => {
      for (const [nome, controle] of Object.entries(grupo.controls)) {
        const caminho = prefixo ? `${prefixo}.${nome}` : nome;
        if (controle instanceof FormGroup) {
          if (controle.enabled) visitar(controle, caminho);
        } else if (controle.invalid) {
          rotulos.add(ROTULOS_CAMPOS[caminho] ?? caminho);
        }
      }
    };
    visitar(this.form, '');
    return [...rotulos];
  }

  private criarForm(): FormGroup {
    return this.fb.group({
      nome: [''],
      veterinario: [null, Validators.required],
      veterinarioNome: ['', Validators.required],
      dia: ['', Validators.required],
      horario: ['', Validators.required],
      pet: [null, Validators.required],
      petNome: ['', Validators.required],
      isRetorno: [false],
      peso: [0, [Validators.required, Validators.min(0)]],
      consultaOrigem: [null],
      consulta: this.fb.group({
        tipo: [''],
        anamnese: [''],
        status: [StatusAgendamento.AGENDADO],
      }),
      exame: this.fb.group({
        tipo: [''],
        descricao: [''],
        materialColetado: [''],
      }),
      cirurgia: this.fb.group({
        tipo: [''],
        descricao: [''],
        protocoloAnestesia: [''],
        internamento: [false],
      }),
      vacina: this.fb.group({
        tipo: [''],
        nome: [''],
        dose: [''],
        // Vacina do estoque: nome/fabricante/lote/validade vêm do item (somente leitura).
        estoqueItemId: [null as number | null],
        doseQuantidade: [1 as number | null],
        fabricante: [''],
        lote: [''],
        dataValidade: [''],
      }),
      servico: this.fb.group({
        servicoId: [null as number | null],
        observacoes: [''],
      }),
      anexos: [[]],
    });
  }

  /** Habilita apenas o grupo do tipo atual e aplica seus validadores. */
  private aplicarValidadoresPorTipo(): void {
    const regras: Record<TipoAgendamento, [string, Record<string, any[]>]> = {
      [TipoAgendamento.CONSULTA]: ['consulta', { anamnese: [Validators.required, Validators.minLength(10)] }],
      [TipoAgendamento.EXAME]: [
        'exame',
        { tipo: [Validators.required], descricao: [Validators.required], materialColetado: [Validators.required] },
      ],
      [TipoAgendamento.CIRURGIA]: [
        'cirurgia',
        { tipo: [Validators.required], descricao: [Validators.required], protocoloAnestesia: [Validators.required] },
      ],
      [TipoAgendamento.VACINA]: [
        'vacina',
        { tipo: [Validators.required], nome: [Validators.required], dose: [Validators.required] },
      ],
      [TipoAgendamento.SERVICO]: ['servico', { servicoId: [Validators.required] }],
    };

    const [grupoAtivo, validadores] = regras[this.tipoAgendamento];
    for (const nomeGrupo of ['consulta', 'exame', 'cirurgia', 'vacina', 'servico']) {
      const grupo = this.form.get(nomeGrupo) as FormGroup;
      if (nomeGrupo === grupoAtivo) {
        grupo.enable({ emitEvent: false });
        Object.entries(validadores).forEach(([campo, v]) => grupo.get(campo)?.setValidators(v));
      } else {
        Object.values(grupo.controls).forEach((c) => c.clearValidators());
        grupo.disable({ emitEvent: false });
      }
      grupo.updateValueAndValidity({ emitEvent: false });
    }
  }

  montarNomeAgendamento(val: { petNome?: string }): string {
    const petNome = String(val.petNome || '').trim();
    const tipo = this.tipoAgendamentoLabels[this.tipoAgendamento] || 'Agendamento';
    return petNome ? `${tipo} ${petNome}` : tipo;
  }

  onDiaSelecionado(dia: string): void {
    this.agora.set(new Date());
    this.diaSelected = dia;
    this.form.patchValue({ dia, horario: '' });
    this.form.get('dia')?.markAsTouched();
    this.dataSelecionada.set(parseDataBR(dia));
    this.carregarAgendamentosDoDia();
  }

  onHorarioClick(event: Event, horario: HorarioDisponivel): void {
    if (!horario.agendado) return;
    event.preventDefault();
    event.stopPropagation();
  }

  private carregarDadosIniciais(): void {
    forkJoin([this.vetService.listar(0, 200), this.petService.listar(0, 500)])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([vetsResponse, petsResponse]) => {
          this.vets.set(vetsResponse.content ?? []);
          this.pets.set(petsResponse.content ?? []);
          this.fixarVeterinarioAutonomo();
        },
        error: () => this.swa.error('Erro ao carregar veterinários e pets.'),
      });
  }

  /** Para o autônomo, preenche o veterinário com o cadastro dele (campo somente leitura). */
  private fixarVeterinarioAutonomo(): void {
    if (!this.ehAutonomo || !this.vetIdAutonomo) return;
    const vet = this.vets().find((v) => v.id === this.vetIdAutonomo);
    if (!vet) return;
    const jaSelecionado = this.form.get('veterinario')?.value?.id === vet.id;
    this.form.patchValue({ veterinario: vet, veterinarioNome: vet.nome });
    if (!jaSelecionado) {
      this.carregarEscalaVeterinario(vet.id!);
      this.carregarAgendamentosDoDia();
    }
  }

  private carregarTiposConsulta(): void {
    this.financeiroService
      .tiposDeConsulta()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (tipos) => this.tiposConsulta.set(tipos ?? []), error: () => this.tiposConsulta.set([]) });
  }

  /** Tipo gravado na consulta que não está mais na tabela de preços (para continuar aparecendo). */
  tipoConsultaForaDaTabela(): string | null {
    const atual = String(this.form?.get('consulta.tipo')?.value ?? '').trim();
    return atual && !this.tiposConsulta().some((t) => t.nome === atual) ? atual : null;
  }

  private carregarServicos(): void {
    this.servicoService
      .listar(0, 500)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => this.servicosCatalogo.set((page.content ?? []).filter((s) => s.ativo)),
        error: () => this.servicosCatalogo.set([]),
      });
  }

  onServicoChange(valor: string): void {
    const id = Number(valor) || null;
    this.servicoSelecionadoId.set(id);
    this.form.get('servico.servicoId')?.setValue(id);
    this.form.get('servico.servicoId')?.markAsTouched();
  }

  /** Serviço do agendamento que não está mais ativo no catálogo (mantido na edição). */
  servicoInativo(): { servicoId: number; nome?: string; preco?: number } | null {
    const atual = this.servicoAgendado;
    return atual && !this.servicosCatalogo().some((s) => s.id === atual.servicoId) ? atual : null;
  }

  /** Preço exibido: o registrado no agendamento (se o serviço não mudou) ou o do catálogo. */
  precoServico(): string {
    const id = this.servicoSelecionadoId();
    if (!id) return '—';
    if (this.servicoAgendado?.servicoId === id && this.servicoAgendado.preco != null) {
      return this.moeda(this.servicoAgendado.preco);
    }
    const s = this.servicoSelecionado();
    return s ? this.moeda(s.preco) : '—';
  }

  moeda(v: number | null | undefined): string {
    return Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  private carregarVacinasEstoque(): void {
    this.estoqueService
      .listar('medicamentos', { categoria: 'Vacina', ativo: true }, 0, 200)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.vacinasEstoque.set(page.content ?? []);
          // Edição: atualiza os dados exibidos com o item atual.
          const item = this.vacinaEstoque();
          if (item) this.aplicarItemVacina(item);
        },
        error: () => this.vacinasEstoque.set([]),
      });
  }

  /** Escolha da vacina no estoque (obrigatória: a vacina é composta por itens do estoque). */
  onVacinaEstoqueChange(valor: string): void {
    const id = Number(valor) || null;
    this.vacinaEstoqueId.set(id);
    const grupo = this.form.get('vacina') as FormGroup;
    grupo.patchValue({ estoqueItemId: id });
    const item = this.vacinaEstoque();
    if (item) {
      this.aplicarItemVacina(item);
      if (!(Number(grupo.get('doseQuantidade')?.value) > 0)) grupo.patchValue({ doseQuantidade: 1 });
    } else {
      grupo.patchValue({ nome: '', fabricante: '', lote: '', dataValidade: '' });
    }
  }

  private aplicarItemVacina(item: ItemEstoque): void {
    (this.form.get('vacina') as FormGroup).patchValue({
      nome: item.nome,
      fabricante: item.fabricante ?? '',
      lote: item.lote ?? '',
      dataValidade: item.validade ?? '',
    });
  }

  /** Motivo de a vacina não poder ser agendada (vencida ou sem saldo); null = disponível. */
  vacinaIndisponivel(item: ItemEstoque): string | null {
    if (item.vencido) return 'vencida';
    if (!(item.quantidade > 0)) return 'sem saldo';
    return null;
  }

  rotuloVacinaEstoque(item: ItemEstoque): string {
    const indisponivel = this.vacinaIndisponivel(item);
    const partes = [indisponivel ? `${item.nome} (${indisponivel})` : item.nome];
    if (item.lote) partes.push(`lote ${item.lote}`);
    if (item.validade) partes.push(`val. ${item.validade}`);
    partes.push(`saldo ${item.saldoDescricao || `${item.quantidade} ${item.unidade}`}`);
    return partes.join(' · ');
  }

  onChangeSelecionado(event: Event, tipo: 'vet' | 'pet'): void {
    const nomeSelecionado = (event.target as HTMLInputElement).value;

    if (tipo === 'vet') {
      const vet = this.vets().find((v) => v.nome === nomeSelecionado) ?? null;
      this.form.get('veterinario')?.setValue(vet);
      this.form.get('veterinario')?.markAsTouched();
      this.form.patchValue({ horario: '' });
      this.escalasVeterinario.set([]);
      this.agendamentosDoDia.set([]);

      if (vet?.id) {
        this.carregarEscalaVeterinario(vet.id);
        this.carregarAgendamentosDoDia();
      }
      return;
    }

    const pet = this.pets().find((p) => p.nome === nomeSelecionado) ?? null;
    this.form.get('pet')?.setValue(pet);
    this.form.get('pet')?.markAsTouched();
  }

  salvarAgendamento(): void {
    const clinicaId = this.userProfileService.getClinicaId();
    if (!this.userProfileService.isProfileValid() || clinicaId <= 0) {
      this.swa.error('Perfil de usuário inválido. Por favor, faça login novamente.');
      return;
    }

    if (this.semDadosProfissionais) {
      this.swa.error(this.msgSemDados);
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      const faltando = this.camposInvalidos();
      this.swa.warning(
        faltando.length ? `Preencha: ${faltando.join(', ')}.` : 'Preencha todos os campos obrigatórios antes de salvar.',
      );
      return;
    }

    const formValue = this.form.getRawValue();

    const dataEscolhida = parseDataBR(formValue.dia);
    if (dataEscolhida && !this.ehHorarioOriginal(dataEscolhida, formValue.horario) && this.jaPassou(dataEscolhida, formValue.horario, new Date())) {
      this.agora.set(new Date());
      this.form.patchValue({ horario: '' });
      this.swa.warning('Esse horário já passou. Escolha outro horário.');
      return;
    }

    if (this.tipoAgendamento === TipoAgendamento.VACINA) {
      if (!formValue.vacina?.estoqueItemId) {
        this.swa.warning('Selecione a vacina no estoque.');
        return;
      }
      const vacina = this.vacinaEstoque();
      if (vacina && this.vacinaIndisponivel(vacina) && vacina.id !== this.dto?.vacina?.estoqueItemId) {
        this.swa.warning(`${vacina.nome} está ${this.vacinaIndisponivel(vacina)} no estoque.`);
        return;
      }
      if (!(Number(formValue.vacina.doseQuantidade) > 0)) {
        this.swa.warning('Informe quanto sai do estoque a cada aplicação (maior que zero).');
        return;
      }
      if (insumosIncompletos(this.vacinaInsumos())) {
        this.swa.warning('Selecione o item e informe uma quantidade maior que zero em todos os insumos.');
        return;
      }
    }

    if (!formValue.veterinario?.id) {
      this.form.get('veterinario')?.setErrors({ required: true });
      this.swa.warning('Selecione um veterinário válido da lista.');
      return;
    }

    if (!formValue.pet?.id) {
      this.form.get('pet')?.setErrors({ required: true });
      this.swa.warning('Selecione um pet válido da lista.');
      return;
    }

    const consultaOrigemId = Number(formValue.consultaOrigem?.id);
    if (formValue.isRetorno === true && (!Number.isFinite(consultaOrigemId) || consultaOrigemId <= 0)) {
      this.swa.warning('Para marcar como retorno, inicie o agendamento a partir de uma consulta concluída.');
      return;
    }

    const { anexos, veterinarioNome, petNome, consultaOrigem, ...valores } = formValue;
    const agendaDto: ConsultasFormAgendamentosModel = {
      ...(this.dto ?? {}),
      ...valores,
      veterinario: { id: formValue.veterinario.id },
      pet: { id: formValue.pet.id },
      clinicaId,
      isRetorno: formValue.isRetorno ?? false,
      tipo: this.tipoAgendamento,
      tipoAgendamento: this.tipoAgendamento,
      ...(formValue.isRetorno === true && { consultaOrigemId }),
    };

    // Mantém apenas o subgrupo do tipo atual no payload.
    for (const grupo of ['consulta', 'exame', 'cirurgia', 'vacina', 'servico'] as const) {
      if (grupo !== this.grupoDoTipo()) {
        delete (agendaDto as any)[grupo];
      }
    }
    delete (agendaDto as any).veterinarioNome;
    delete (agendaDto as any).petNome;
    delete (agendaDto as any).consultaOrigem;

    // O backend lê os dados clínicos "planos" (têm prioridade sobre os aninhados).
    const grupo = this.grupoDoTipo();
    if (grupo !== 'consulta') {
      const dados = { ...((agendaDto as any)[grupo] ?? {}) };
      if (grupo === 'vacina') {
        dados.estoqueItemId = Number(dados.estoqueItemId) || null;
        dados.doseQuantidade = Number(dados.doseQuantidade);
        dados.itens = insumosParaApi(this.vacinaInsumos());
        // Preenchidos pelo backend a partir do item.
        delete dados.fabricante;
        delete dados.lote;
        delete dados.dataValidade;
        delete (agendaDto as any).insumos;
      }
      if (grupo === 'servico') {
        dados.servicoId = Number(dados.servicoId) || null;
        dados.observacoes = String(dados.observacoes ?? '').trim() || null;
      }
      Object.assign(agendaDto, dados);
    }

    this.salvando.set(true);
    this.requisicaoSalvar(agendaDto)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (salvo) => {
          this.salvando.set(false);
          this.swa.success(agendaDto.id ? 'Agendamento atualizado com sucesso!' : 'Agendamento salvo com sucesso!');
          if (salvo?.id && this.anexosUpload) {
            this.anexosUpload.salvarAnexosTemporarios(salvo.id);
          }
          this.cancelarAgendamento();
        },
        error: (err) => {
          this.salvando.set(false);
          // 400/409 trazem a mensagem de negócio (ex.: autônomo sem dados profissionais).
          // 400 "Não é possível agendar em um dia/horário que já passou" e afins.
          this.swa.error(err?.error?.message || (err instanceof Error ? err.message : '') || 'Erro ao salvar agendamento.');
        },
      });
  }

  cancelarAgendamento(): void {
    this.form.reset();
    this.cancelar.emit();
  }

  private grupoDoTipo(): 'consulta' | 'exame' | 'cirurgia' | 'vacina' | 'servico' {
    switch (this.tipoAgendamento) {
      case TipoAgendamento.SERVICO:
        return 'servico';
      case TipoAgendamento.EXAME:
        return 'exame';
      case TipoAgendamento.CIRURGIA:
        return 'cirurgia';
      case TipoAgendamento.VACINA:
        return 'vacina';
      default:
        return 'consulta';
    }
  }

  private requisicaoSalvar(dto: ConsultasFormAgendamentosModel): Observable<ConsultasFormAgendamentosModel> {
    const s = this.agendamentoService;
    const atualizar = !!dto.id;
    switch (this.tipoAgendamento) {
      case TipoAgendamento.CIRURGIA:
        return atualizar ? s.atualizarCirurgia(dto) : s.salvarCirurgia(dto);
      case TipoAgendamento.EXAME:
        return atualizar ? s.atualizarExame(dto) : s.salvarExame(dto);
      case TipoAgendamento.VACINA:
        return atualizar ? s.atualizarVacina(dto) : s.salvarVacina(dto);
      case TipoAgendamento.SERVICO:
        return atualizar ? s.atualizarServico(dto) : s.salvarServico(dto);
      default:
        return atualizar ? s.atualizarConsulta(dto) : s.salvarConsulta(dto);
    }
  }

  /**
   * Preenche o formulário a partir de um agendamento.
   * Em modo retorno, reaproveita pet/veterinário mas cria um novo agendamento ligado à consulta de origem.
   */
  private preencherComAgendamento(origem: ConsultasFormAgendamentosModel, comoRetorno: boolean): void {
    this.form.patchValue({
      veterinarioNome: origem.veterinario?.nome ?? '',
      veterinario: origem.veterinario ?? null,
      petNome: origem.pet?.nome ?? '',
      pet: origem.pet ?? null,
      peso: origem.peso ?? 0,
      isRetorno: comoRetorno || (origem.isRetorno ?? false),
      consultaOrigem: comoRetorno ? origem : origem.consultaOrigem ?? null,
    });

    if (!comoRetorno) {
      // A API devolve os dados de cada tipo aninhados (exame/cirurgia/vacina); aceita também o formato plano.
      const o = origem as any;
      const exame = o.exame ?? o;
      const cirurgia = o.cirurgia ?? o;
      const vacina = o.vacina ?? o;
      const dia = origem.dia || formatarDataBR(new Date());
      this.diaSelected = dia;
      this.dataSelecionada.set(parseDataBR(dia));
      this.form.patchValue({
        dia,
        horario: origem.horario ?? '',
        consulta: {
          tipo: (o.consulta ? o.consulta.tipo : o.tipo) ?? '',
          anamnese: origem.anamnese ?? '',
          status: origem.status ?? StatusAgendamento.AGENDADO,
        },
        exame: { tipo: exame.tipo ?? '', descricao: exame.descricao ?? '', materialColetado: exame.materialColetado ?? '' },
        cirurgia: {
          tipo: cirurgia.tipo ?? '',
          descricao: cirurgia.descricao ?? '',
          protocoloAnestesia: cirurgia.protocoloAnestesia ?? '',
          internamento: cirurgia.internamento ?? false,
        },
        vacina: {
          tipo: vacina.tipo ?? '',
          nome: vacina.nome ?? '',
          dose: vacina.dose ?? '',
          estoqueItemId: vacina.estoqueItemId ?? null,
          doseQuantidade: vacina.doseQuantidade ?? 1,
          fabricante: vacina.fabricante ?? '',
          lote: vacina.lote ?? '',
          dataValidade: vacina.dataValidade ?? '',
        },
      });
      this.vacinaEstoqueId.set(vacina.estoqueItemId ?? null);
      this.vacinaInsumos.set(vacina.itens ?? []);

      const servico = o.servico ?? o;
      const servicoId = Number(servico.servicoId) || null;
      this.servicoAgendado = servicoId ? { servicoId, nome: servico.nome, preco: servico.preco } : null;
      this.servicoSelecionadoId.set(servicoId);
      this.form.patchValue({ servico: { servicoId, observacoes: servico.observacoes ?? '' } });
    }

    if (origem.veterinario?.id) {
      this.carregarEscalaVeterinario(origem.veterinario.id);
      this.carregarAgendamentosDoDia();
    }
  }

  private carregarEscalaVeterinario(veterinarioId: number): void {
    this.escalaService
      .buscarPorVeterinario(veterinarioId, this.userProfileService.getClinicaId())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.escalasVeterinario.set(response.content ?? []),
        error: () => {
          this.swa.error('Erro ao carregar escala do veterinário.');
          this.escalasVeterinario.set([]);
        },
      });
  }

  /** Carrega os agendamentos do dia selecionado para o veterinário atual (marca horários ocupados). */
  private carregarAgendamentosDoDia(): void {
    const veterinarioId = this.form.get('veterinario')?.value?.id;
    const dia = this.form.get('dia')?.value;
    if (!veterinarioId || !dia) {
      this.agendamentosDoDia.set([]);
      return;
    }

    this.agendamentoService
      .buscarPorCampo({ campo: 'dia', valor: dia, page: 0, size: 200, sort: [] })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.agendamentosDoDia.set(
            normalizarAgendamentos(response.content).filter((a) => a.veterinario?.id === veterinarioId),
          );
        },
        error: () => {
          this.swa.error('Erro ao carregar agendamentos do dia.');
          this.agendamentosDoDia.set([]);
        },
      });
  }

  private gerarHorarios(horaInicio: string, horaFim: string): string[] {
    const [hInicio, mInicio] = horaInicio.split(':').map(Number);
    const [hFim, mFim] = horaFim.split(':').map(Number);
    const horarios: string[] = [];

    for (let min = hInicio * 60 + mInicio; min < hFim * 60 + mFim; min += INTERVALO_HORARIOS_MIN) {
      horarios.push(`${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`);
    }
    return horarios;
  }

  /** Dia/horário salvos no agendamento em edição (continuam selecionáveis). */
  private ehHorarioOriginal(data: Date, horario: string): boolean {
    if (!this.dto?.id || !this.dto.horario) return false;
    const diaOriginal = parseDataBR(this.dto.dia);
    return !!diaOriginal && this.mesmoDia(diaOriginal, data) && this.dto.horario.slice(0, 5) === horario;
  }

  private jaPassou(data: Date, horario: string, agora: Date): boolean {
    const [h, m] = String(horario ?? '').split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return false;
    const inicio = new Date(data.getFullYear(), data.getMonth(), data.getDate(), h, m);
    return inicio.getTime() <= agora.getTime();
  }

  private mesmoDia(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  private chaveData(ano: number, mes: number, dia: number): string {
    return `${ano}-${mes}-${dia}`;
  }
}
