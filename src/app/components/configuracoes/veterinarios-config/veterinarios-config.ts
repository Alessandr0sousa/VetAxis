import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AlertService } from '@shared/services';
import { UserProfileService } from '@infrastructure/storage';
import { PERFIS_ADMIN } from '@infrastructure/guards';
import { DuracoesAgendamentoDialogo } from '../duracoes-agendamento/duracoes-agendamento';
import { VeterinarioModel } from '../../models/veterinario-model';
import { VeterinarioService } from '@features/veterinarios';
import { FuncionarioService } from '@features/funcionarios';
import {
  EscalaVeterinariosItem,
  EscalaVeterinariosService,
} from '@features/veterinarios';

type DiaEscala = {
  diaNumero: number;
  data: string;
  diaSemana: string;
};

type CelulaCalendario = DiaEscala | null;

/** Pessoa da equipe que pode entrar na escala: veterinário ou funcionário. */
type PessoaEscala = {
  /** 'v:ID' (veterinário) ou 'f:ID' (funcionário). */
  chave: string;
  tipo: 'veterinario' | 'funcionario';
  id: number;
  nome: string;
  /** Texto da lista de escolha: "Nome · Veterinário" ou "Nome · Cargo". */
  rotulo: string;
};

/** Chave da pessoa de um horário da escala. */
function chaveDoItem(item: EscalaVeterinariosItem): string {
  return item.funcionarioId ? `f:${item.funcionarioId}` : `v:${item.veterinarioId}`;
}

/** Cores dos plantões: cada pessoa da escala tem a sua (fundo, borda e texto). */
const CORES_ESCALA = [
  { fundo: '#e3f3ec', borda: '#2f8f6f', texto: '#1f5f4f' },
  { fundo: '#e6efff', borda: '#3b6fd8', texto: '#23468f' },
  { fundo: '#fff1dc', borda: '#d98a1c', texto: '#8a5208' },
  { fundo: '#f6e6fb', borda: '#9b4fc0', texto: '#65287f' },
  { fundo: '#ffe6e9', borda: '#d24a5f', texto: '#8c2333' },
  { fundo: '#e0f6f8', borda: '#1f9fb0', texto: '#11616c' },
  { fundo: '#f3f6dc', borda: '#8a9a1f', texto: '#55600f' },
  { fundo: '#eee9e3', borda: '#8a6a4b', texto: '#56402b' },
];

@Component({
  selector: 'app-veterinarios-config',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DuracoesAgendamentoDialogo],
  templateUrl: './veterinarios-config.html',
  styleUrl: './veterinarios-config.scss',
})
export class VeterinariosConfig implements OnInit {
  private veterinarioService = inject(VeterinarioService);
  private funcionarioService = inject(FuncionarioService);
  private escalaService = inject(EscalaVeterinariosService);
  private alertService = inject(AlertService);
  private fb = inject(FormBuilder);
  private userProfileService = inject(UserProfileService);

  readonly veterinarios = signal<VeterinarioModel[]>([]);
  readonly funcionarios = signal<{ id: number; nome: string; cargo: string }[]>([]);
  readonly pessoaSelecionada = signal<PessoaEscala | null>(null);
  readonly anoSelecionado = signal<number | null>(null);
  readonly mesSelecionado = signal<number | null>(null);
  readonly escalasMes = signal<EscalaVeterinariosItem[]>([]);
  readonly mostrarEscalasCarregadas = signal(false);
  /** Dia cujos horários aparecem no painel "Editar horários". */
  readonly diaEmEdicao = signal<number | null>(null);

  readonly meses = [
    { value: 1, label: 'Janeiro' },
    { value: 2, label: 'Fevereiro' },
    { value: 3, label: 'Março' },
    { value: 4, label: 'Abril' },
    { value: 5, label: 'Maio' },
    { value: 6, label: 'Junho' },
    { value: 7, label: 'Julho' },
    { value: 8, label: 'Agosto' },
    { value: 9, label: 'Setembro' },
    { value: 10, label: 'Outubro' },
    { value: 11, label: 'Novembro' },
    { value: 12, label: 'Dezembro' },
  ];

  readonly anosDisponiveis = computed(() => {
    const anoAtual = new Date().getFullYear();
    return [anoAtual - 1, anoAtual, anoAtual + 1, anoAtual + 2];
  });

  readonly diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  readonly diasDoMes = computed<DiaEscala[]>(() => {
    const ano = this.anoSelecionado();
    const mes = this.mesSelecionado();
    if (!ano || !mes) return [];

    const totalDias = new Date(ano, mes, 0).getDate();
    const dias: DiaEscala[] = [];

    for (let dia = 1; dia <= totalDias; dia++) {
      const data = this.formatarData(ano, mes, dia);
      const diaSemana = this.obterDiaSemana(ano, mes, dia);
      dias.push({ diaNumero: dia, data, diaSemana });
    }

    return dias;
  });

  readonly celulasCalendario = computed<CelulaCalendario[]>(() => {
    const ano = this.anoSelecionado();
    const mes = this.mesSelecionado();
    if (!ano || !mes) return [];

    // Descobre que dia da semana é o primeiro dia do mês (0 = domingo, 6 = sábado)
    const primeiroDia = new Date(ano, mes - 1, 1).getDay();

    // Cria células vazias para os dias antes do início do mês
    const celulas: CelulaCalendario[] = Array(primeiroDia).fill(null);

    // Adiciona todos os dias do mês
    celulas.push(...this.diasDoMes());

    // Completa a última semana
    while (celulas.length % 7 !== 0) celulas.push(null);

    return celulas;
  });

  readonly escalasPorDia = computed(() => {
    const mapa = new Map<number, EscalaVeterinariosItem[]>();
    for (const item of this.escalasMes()) {
      const lista = mapa.get(item.dia) ?? [];
      lista.push(item);
      mapa.set(item.dia, lista);
    }
    return mapa;
  });

  /** Equipe que pode entrar na escala: veterinários e depois funcionários. */
  readonly pessoas = computed<PessoaEscala[]>(() => [
    ...this.veterinarios().map((v) => ({
      chave: `v:${v.id}`, tipo: 'veterinario' as const, id: v.id!, nome: v.nome ?? '', rotulo: `${v.nome ?? ''} · Veterinário`,
    })),
    ...this.funcionarios().map((f) => ({
      chave: `f:${f.id}`, tipo: 'funcionario' as const, id: f.id, nome: f.nome, rotulo: `${f.nome} · ${f.cargo || 'Funcionário'}`,
    })),
  ]);

  readonly pessoasMap = computed(() => new Map(this.pessoas().map((p) => [p.chave, p])));

  /** Cor de cada pessoa (pela ordem da lista, para ficar igual em todos os meses). */
  readonly coresPorPessoa = computed(() => {
    const mapa = new Map<string, (typeof CORES_ESCALA)[number]>();
    this.pessoas().forEach((p, i) => mapa.set(p.chave, CORES_ESCALA[i % CORES_ESCALA.length]));
    return mapa;
  });

  /** Legenda: quem tem plantão no mês, com a sua cor. */
  readonly legendaMes = computed(() => {
    const chaves = [...new Set(this.escalasMes().map(chaveDoItem))];
    return chaves
      .map((chave) => ({ id: chave, nome: this.nomeDaChave(chave), cor: this.corDaChave(chave) }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  });

  /** Duração padrão dos atendimentos: ADMIN da clínica e o autônomo. */
  readonly podeConfigurarDuracoes = this.userProfileService.possuiPerfil(PERFIS_ADMIN) || this.userProfileService.ehAutonomo();
  readonly configurandoDuracoes = signal(false);
  readonly podeExcluirPlantao = this.userProfileService.possuiPerfil(PERFIS_ADMIN);
  /** Plantão cadastrado sendo gravado (id). */
  readonly salvandoPlantao = signal<number | null>(null);

  /** Cor da pessoa do horário. */
  corDoItem(item: EscalaVeterinariosItem): (typeof CORES_ESCALA)[number] {
    return this.corDaChave(chaveDoItem(item));
  }

  private corDaChave(chave: string): (typeof CORES_ESCALA)[number] {
    const id = Number(chave.slice(2)) || 0;
    return this.coresPorPessoa().get(chave) ?? CORES_ESCALA[id % CORES_ESCALA.length];
  }

  /** Grava os horários alterados de um plantão já cadastrado. */
  salvarPlantao(item: EscalaVeterinariosItem, horaInicio: string, horaFim: string): void {
    const hora = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!hora.test(horaInicio) || !hora.test(horaFim)) {
      this.alertService.warning('Informe início e fim no formato HH:mm.');
      return;
    }
    if (horaInicio === item.horaInicio && horaFim === item.horaFim) return;
    this.salvandoPlantao.set(item.id);
    this.escalaService.atualizar(item, horaInicio, horaFim).subscribe({
      next: (atualizado) => {
        this.salvandoPlantao.set(null);
        this.escalasMes.update((lista) =>
          lista.map((e) => (e.id === item.id ? { ...e, horaInicio: atualizado?.horaInicio ?? horaInicio, horaFim: atualizado?.horaFim ?? horaFim } : e)),
        );
        this.alertService.success('Horário atualizado.');
      },
      error: (err) => {
        this.salvandoPlantao.set(null);
        this.alertService.error(err?.error?.message || 'Erro ao atualizar o horário.');
      },
    });
  }

  async excluirPlantao(item: EscalaVeterinariosItem): Promise<void> {
    const ok = await this.alertService.confirm(
      `Excluir o plantão de ${this.getNomePessoa(item)} das ${item.horaInicio} às ${item.horaFim}?`,
      'Excluir plantão',
    );
    if (!ok) return;
    this.salvandoPlantao.set(item.id);
    this.escalaService.excluir(item.id).subscribe({
      next: () => {
        this.salvandoPlantao.set(null);
        this.escalasMes.update((lista) => lista.filter((e) => e.id !== item.id));
        this.alertService.success('Plantão excluído.');
      },
      error: (err) => {
        this.salvandoPlantao.set(null);
        this.alertService.error(err?.error?.message || 'Erro ao excluir o plantão.');
      },
    });
  }

  /** Máscara HH:mm nos horários dos plantões cadastrados. */
  mascararHora(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitos = input.value.replace(/\D/g, '').slice(0, 4);
    input.value = digitos.length > 2 ? `${digitos.slice(0, 2)}:${digitos.slice(2)}` : digitos;
  }

  readonly form: FormGroup = this.fb.group({
    pessoaNome: [''],
    pessoaChave: [null, Validators.required],
    ano: [null, Validators.required],
    mesNome: [''],
    mes: [null, Validators.required],
    clinicaId: [this.userProfileService.getClinicaId(), Validators.required],
    dias: this.fb.array([]),
  });

  ngOnInit(): void {
    const hoje = new Date();
    const anoAtual = hoje.getFullYear();
    const mesAtual = hoje.getMonth() + 1;
    const mesLabel = this.meses.find((m) => m.value === mesAtual)?.label ?? '';

    this.anoSelecionado.set(anoAtual);
    this.mesSelecionado.set(mesAtual);
    this.form.patchValue({ ano: anoAtual, mes: mesAtual, mesNome: mesLabel, clinicaId: this.userProfileService.getClinicaId() });
    this.carregarVeterinarios();
    this.carregarFuncionarios();
    this.carregarEscalasMes();
    // Abre com o dia de hoje no painel de edição
    this.toggleDia(hoje.getDate());
  }

  get diasForm(): FormArray {
    return this.form.get('dias') as FormArray;
  }

  /** Escolha na lista ("Nome · Cargo") ou o nome digitado, quando só uma pessoa tem esse nome. */
  onPessoaInput(valor: string): void {
    const texto = valor.trim().toLowerCase();
    const pessoas = this.pessoas();
    let encontrada = pessoas.find((p) => p.rotulo.toLowerCase() === texto);
    if (!encontrada) {
      const mesmoNome = pessoas.filter((p) => p.nome.toLowerCase() === texto);
      encontrada = mesmoNome.length === 1 ? mesmoNome[0] : undefined;
    }
    this.pessoaSelecionada.set(encontrada ?? null);
    this.form.patchValue({
      pessoaNome: valor,
      pessoaChave: encontrada?.chave ?? null,
    });
  }

  onAnoInput(valor: string): void {
    const ano = Number(valor);
    const valido = Number.isFinite(ano) ? ano : null;
    this.anoSelecionado.set(valido);
    this.form.patchValue({ ano: valido });
    this.carregarEscalasMes();
  }

  onMesInput(valor: string): void {
    const nome = valor.trim();
    const encontrado = this.meses.find(
      (m) => m.label.toLowerCase() === nome.toLowerCase(),
    );
    this.mesSelecionado.set(encontrado?.value ?? null);
    this.form.patchValue({
      mesNome: valor,
      mes: encontrado?.value ?? null,
    });
    this.carregarEscalasMes();
  }

  getEscalasDoDia(diaNumero: number): EscalaVeterinariosItem[] {
    return this.escalasPorDia().get(diaNumero) ?? [];
  }

  /** Nome abreviado da pessoa do horário (veterinário ou funcionário). */
  getNomePessoa(item: EscalaVeterinariosItem): string {
    return this.nomeDaChave(chaveDoItem(item));
  }

  private nomeDaChave(chave: string): string {
    const nome = this.pessoasMap().get(chave)?.nome;
    return nome ? this.formatarNomeAbreviado(nome) : 'Pessoa não encontrada';
  }

  private formatarNomeAbreviado(nomeCompleto: string): string {
    if (!nomeCompleto) {
      return nomeCompleto;
    }

    const partes = nomeCompleto.trim().split(/\s+/);

    if (partes.length === 1) {
      return partes[0];
    }

    const primeiroNome = partes[0];
    const iniciaisSobrenomes = partes
      .slice(1)
      .map(parte => parte.charAt(0).toUpperCase() + '.')
      .join(' ');

    return `${primeiroNome} ${iniciaisSobrenomes}`;
  }

  /** Horários já cadastrados da pessoa selecionada no dia (o limite de 4 é por pessoa). */
  private horariosDaPessoaNoDia(diaNumero: number): number {
    const chave = this.pessoaSelecionada()?.chave;
    return chave ? this.getEscalasDoDia(diaNumero).filter((e) => chaveDoItem(e) === chave).length : 0;
  }

  getTotalHorariosDia(diaNumero: number): number {
    const escalasExistentes = this.horariosDaPessoaNoDia(diaNumero);
    const diaControl = this.diasForm.controls.find(
      (control) => control.get('dia')?.value === diaNumero,
    );
    const horariosEmEdicao = diaControl
      ? this.getHorarios(diaControl as FormGroup).length
      : 0;
    return escalasExistentes + horariosEmEdicao;
  }

  canAdicionarHorario(diaNumero: number): boolean {
    return this.getTotalHorariosDia(diaNumero) < 4;
  }

  private carregarEscalasMes(): void {
    // Os dias em edição são do mês anterior: descarta ao trocar de mês/ano
    this.diasForm.clear();
    this.diaEmEdicao.set(null);
    const ano = this.anoSelecionado();
    const mes = this.mesSelecionado();
    const clinicaId = this.userProfileService.getClinicaId();
    if (!ano || !mes) {
      this.escalasMes.set([]);
      return;
    }

    this.escalaService.buscar(ano, mes, clinicaId).subscribe({
      next: (data) => this.escalasMes.set(data.content ?? []),
      error: () => {
        this.escalasMes.set([]);
        this.alertService.error('Erro ao carregar a escala da equipe.');
      },
    });
  }

  private carregarVeterinarios(): void {
    this.veterinarioService.listar(0, 200).subscribe({
      next: (data) => (this.veterinarios.set(data.content ?? [])),
      error: () => this.alertService.error('Erro ao carregar veterinarios'),
    });
  }

  /** Funcionários ativos (o autônomo não tem funcionários e a API recusa a lista com 403: nem pede). */
  private carregarFuncionarios(): void {
    if (this.userProfileService.ehAutonomo()) return;
    this.funcionarioService.listar(0, 200).subscribe({
      next: (data) =>
        this.funcionarios.set(
          (data.content ?? [])
            .filter((f) => f.id && f.status !== false)
            .map((f) => ({ id: f.id!, nome: f.nome ?? '', cargo: f.cargo ?? '' })),
        ),
      error: () => this.funcionarios.set([]),
    });
  }

  /**
   * Clique num dia: o primeiro clique coloca o dia em edição (com um horário em branco);
   * num dia já selecionado, passa a editá-lo; no dia em edição, tira-o da escala a salvar.
   */
  toggleDia(diaNumero: number): void {
    const index = this.diasForm.controls.findIndex(
      (control) => control.get('dia')?.value === diaNumero,
    );

    if (index >= 0) {
      if (this.diaEmEdicao() !== diaNumero) {
        this.diaEmEdicao.set(diaNumero);
        return;
      }
      this.removerDia(diaNumero);
      return;
    }

    // Pessoa já com 4 horários no dia: abre só para editar os plantões cadastrados, sem horário novo.
    const cheio = this.horariosDaPessoaNoDia(diaNumero) >= 4;

    this.diasForm.push(
      this.fb.group({
        dia: [diaNumero, Validators.required],
        horarios: this.fb.array(cheio ? [] : [this.criarHorario()]),
      }),
    );
    this.diaEmEdicao.set(diaNumero);
  }

  /** Tira o dia da escala a salvar; o painel passa para outro dia selecionado, se houver. */
  removerDia(diaNumero: number): void {
    const index = this.diasForm.controls.findIndex((c) => c.get('dia')?.value === diaNumero);
    if (index >= 0) this.diasForm.removeAt(index);
    if (this.diaEmEdicao() === diaNumero) {
      const ultimo = this.diasForm.controls.at(-1)?.get('dia')?.value as number | undefined;
      this.diaEmEdicao.set(ultimo ?? null);
    }
  }

  /** Grupo do formulário do dia em edição (painel da direita). */
  diaEmEdicaoForm(): FormGroup | null {
    const dia = this.diaEmEdicao();
    const control = this.diasForm.controls.find((c) => c.get('dia')?.value === dia);
    return (control as FormGroup | undefined) ?? null;
  }

  /** "Terça-feira, 8 de dezembro". */
  descricaoDia(diaNumero: number): string {
    const ano = this.anoSelecionado();
    const mes = this.mesSelecionado();
    if (!ano || !mes) return '';
    const texto = new Date(ano, mes - 1, diaNumero).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  dataDoDia(diaNumero: number): string {
    const ano = this.anoSelecionado();
    const mes = this.mesSelecionado();
    return ano && mes ? this.formatarData(ano, mes, diaNumero) : '';
  }

  /** Sábado ou domingo. */
  ehFimDeSemana(dia: DiaEscala): boolean {
    return dia.diaSemana === 'Dom' || dia.diaSemana === 'Sab';
  }

  ehHoje(diaNumero: number): boolean {
    const hoje = new Date();
    return hoje.getFullYear() === this.anoSelecionado() && hoje.getMonth() + 1 === this.mesSelecionado() && hoje.getDate() === diaNumero;
  }

  readonly tituloMes = computed(() => {
    const mes = this.meses.find((m) => m.value === this.mesSelecionado())?.label;
    return mes && this.anoSelecionado() ? `${mes} de ${this.anoSelecionado()}` : '';
  });

  isDiaSelecionado(diaNumero: number): boolean {
    return this.diasForm.controls.some(
      (control) => control.get('dia')?.value === diaNumero,
    );
  }

  getHorarios(control: FormGroup): FormArray {
    return control.get('horarios') as FormArray;
  }

  asDiaFormGroup(control: any): FormGroup {
    return control as FormGroup;
  }

  formatarHoraInput(event: Event, control: any, campo: 'horaInicio' | 'horaFim'): void {
    const input = event.target as HTMLInputElement;
    const valor = input.value.replace(/\D/g, ''); // Remove tudo que não é número

    if (valor.length === 0) {
      control.get(campo)?.setValue('', { emitEvent: false });
      return;
    }

    let horas = '';
    let minutos = '';

    if (valor.length <= 2) {
      horas = valor;
    } else {
      horas = valor.substring(0, 2);
      minutos = valor.substring(2, 4);
    }

    // Valida horas (00-23)
    if (parseInt(horas) > 23) {
      horas = '23';
    }

    // Valida minutos (00-59)
    if (minutos && parseInt(minutos) > 59) {
      minutos = '59';
    }

    const horaFormatada = minutos ? `${horas}:${minutos}` : horas;
    control.get(campo)?.setValue(horaFormatada, { emitEvent: false });

    // Atualiza a posição do cursor
    const novaPosicao = horaFormatada.length;
    setTimeout(() => {
      input.setSelectionRange(novaPosicao, novaPosicao);
    }, 0);
  }

  adicionarHorario(control: FormGroup): void {
    const diaNumero = control.get('dia')?.value;
    const totalHorarios = this.getTotalHorariosDia(diaNumero);

    if (totalHorarios >= 4) {
      this.alertService.warning('Máximo de 4 horários por pessoa no dia (incluindo os já cadastrados).');
      return;
    }

    const horarios = this.getHorarios(control);
    horarios.push(this.criarHorario());
  }

  removerHorario(control: FormGroup, index: number): void {
    this.getHorarios(control).removeAt(index);
  }

  salvarEscala(): void {
    if (this.form.invalid) {
      this.alertService.warning('Preencha os campos obrigatorios antes de salvar.');
      return;
    }

    const payload = this.montarPayload();
    const incompleto = this.diasForm.controls.some((dia) =>
      this.getHorarios(dia as FormGroup).controls.some((h) => !h.get('horaInicio')?.value !== !h.get('horaFim')?.value),
    );
    if (incompleto) {
      this.alertService.warning('Preencha o início e o fim de cada horário (ou remova o horário).');
      return;
    }
    if (payload.dias.length === 0) {
      this.alertService.warning('Informe ao menos um horário em um dia da escala.');
      return;
    }

    this.escalaService.salvar(payload).subscribe({
      next: () => {
        this.alertService.success('Escala salva com sucesso!');
        // Limpar dados em edição
        while (this.diasForm.length > 0) {
          this.diasForm.removeAt(0);
        }
        this.diaEmEdicao.set(null);
        // Recarregar a escala do período selecionado
        this.mostrarEscalasCarregadas.set(true);
        this.carregarEscalasMes();
      },
      // 400 traz a regra violada (ex.: "O dia X passaria de 4 horários na escala").
      error: (err) => this.alertService.error(err?.error?.message || 'Erro ao salvar escala'),
    });
  }

  private montarPayload(): {
    mes: number;
    ano: number;
    veterinarioId: number | null;
    funcionarioId: number | null;
    clinicaId: number;
    dias: { dia: number; horarios: { horaInicio: string; horaFim: string }[] }[];
  } {
    const { ano, mes, pessoaChave } = this.form.value;
    const pessoa = this.pessoasMap().get(pessoaChave);
    const clinicaId = this.userProfileService.getClinicaId();
    const dias = this.diasForm.controls.map((control) => {
      // Linhas em branco (início e fim vazios) são ignoradas
      const horarios = this.getHorarios(control as FormGroup)
        .controls.map((h) => ({
          horaInicio: h.get('horaInicio')?.value as string,
          horaFim: h.get('horaFim')?.value as string,
        }))
        .filter((h) => h.horaInicio && h.horaFim);

      return {
        dia: control.get('dia')?.value as number,
        horarios,
      };
    }).filter((d) => d.horarios.length > 0);

    return {
      mes,
      ano,
      veterinarioId: pessoa?.tipo === 'veterinario' ? pessoa.id : null,
      funcionarioId: pessoa?.tipo === 'funcionario' ? pessoa.id : null,
      clinicaId,
      dias,
    };
  }

  private criarHorario(): FormGroup {
    return this.fb.group({
      horaInicio: [''],
      horaFim: [''],
    });
  }

  private formatarData(ano: number, mes: number, dia: number): string {
    const diaStr = String(dia).padStart(2, '0');
    const mesStr = String(mes).padStart(2, '0');
    return `${diaStr}/${mesStr}/${ano}`;
  }

  private obterDiaSemana(ano: number, mes: number, dia: number): string {
    const data = new Date(ano, mes - 1, dia);
    const diasSemana = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
    return diasSemana[data.getDay()];
  }

}
