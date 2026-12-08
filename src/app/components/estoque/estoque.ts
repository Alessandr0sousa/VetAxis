import { UpperCasePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subject, debounceTime, map } from 'rxjs';
import {
  EstoqueService,
  ItemEstoque,
  ItemEstoquePayload,
  MOTIVO_LABELS,
  MOTIVOS_PERDA,
  MOTIVOS_POR_TIPO,
  MotivoTipo,
  Movimentacao,
  RelatorioSaidas,
  ResumoTipo,
  TipoEstoque,
  TipoMovimentacao,
  UNIDADES_ESTOQUE,
} from '@features/estoque';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { CampoMoedaDirective } from '@shared/directives';
import { ImportarNota } from './importar-nota/importar-nota';

type Situacao = '' | 'estoqueBaixo' | 'vencidos' | 'vencendo' | 'inativos';

const ROTULO_MOV: Record<TipoMovimentacao, string> = {
  ENTRADA: 'Entrada',
  SAIDA: 'Saída',
  AJUSTE: 'Ajuste',
};

/** Aceita "dd/MM/yyyy" ou "yyyy-MM-dd" e devolve o valor do <input type="date"> (yyyy-MM-dd). */
const paraInputData = (v?: string | null): string => {
  if (!v) return '';
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
  return br ? `${br[3]}-${br[2]}-${br[1]}` : v.slice(0, 10);
};

/** yyyy-MM-dd → dd/MM/yyyy (formato da API). */
const paraDataBR = (v: string): string | null => {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : null;
};

/** Unidade e conteúdo da embalagem andam juntos (um sem o outro dá 422 no backend). */
const embalagemCompleta: ValidatorFn = (g: AbstractControl): ValidationErrors | null => {
  const un = String(g.get('unidadeEmbalagem')?.value ?? '').trim();
  const conteudo = g.get('conteudoEmbalagem')?.value;
  const temConteudo = conteudo !== null && conteudo !== '' && conteudo !== undefined;
  return !!un === temConteudo ? null : { embalagemIncompleta: true };
};

/** Primeiro e último dia do mês atual (yyyy-MM-dd). */
const mesAtual = (): { de: string; ate: string } => {
  const h = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  const ultimo = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate();
  return {
    de: `${h.getFullYear()}-${p(h.getMonth() + 1)}-01`,
    ate: `${h.getFullYear()}-${p(h.getMonth() + 1)}-${p(ultimo)}`,
  };
};

const numOuNull = (v: unknown): number | null =>
  v === '' || v === null || v === undefined ? null : Number(v);
const textoOuNull = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v.trim() : null;

/**
 * Estoque de medicamentos ou produtos (definido por `data.tipo` da rota).
 * VETERINARIO/ATENDENTE só consultam e registram entrada/saída; ADMINs e o autônomo gerenciam tudo.
 */
@Component({
  selector: 'app-estoque',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, UpperCasePipe, ImportarNota, CampoMoedaDirective],
  templateUrl: './estoque.html',
  styleUrls: ['../configuracoes/usuarios/usuarios.scss', './estoque.scss', './estoque-lista.scss'],
})
export class Estoque {
  private readonly service = inject(EstoqueService);
  private readonly alert = inject(AlertService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly perfil = inject(UserProfileService);

  /** A mesma instância pode trocar de tipo ao navegar entre Medicamentos e Produtos. */
  readonly tipo = toSignal(
    inject(ActivatedRoute).data.pipe(map((d) => (d['tipo'] as TipoEstoque) ?? 'medicamentos')),
    {
      initialValue: 'medicamentos' as TipoEstoque,
    },
  );
  readonly ehMedicamento = computed(() => this.tipo() === 'medicamentos');
  readonly titulo = computed(() => (this.ehMedicamento() ? 'Medicamentos' : 'Produtos'));
  readonly singular = computed(() => (this.ehMedicamento() ? 'medicamento' : 'produto'));

  readonly podeGerenciar = this.perfil.podeGerenciarEstoque();
  /** Janela de importação de NF-e (XML). */
  readonly importandoNota = signal(false);
  readonly unidades = UNIDADES_ESTOQUE;
  readonly rotuloMov = ROTULO_MOV;
  readonly motivoLabels = MOTIVO_LABELS;
  readonly motivosPorTipo = MOTIVOS_POR_TIPO;

  // Resumo e lista
  readonly resumo = signal<ResumoTipo | null>(null);
  readonly itens = signal<ItemEstoque[]>([]);
  readonly carregando = signal(false);
  readonly pagina = signal(0);
  readonly totalPaginas = signal(0);
  readonly totalElementos = signal(0);
  readonly tamanhoPagina = 20;
  readonly termo = signal('');
  readonly situacao = signal<Situacao>('');
  readonly filtroControlado = signal<'' | 'true' | 'false'>('');
  private readonly busca$ = new Subject<void>();

  // Formulário do item
  readonly formAberto = signal(false);
  readonly editando = signal<ItemEstoque | null>(null);
  readonly salvando = signal(false);

  /** Na edição: a unidade de uso fica travada se o item já tem movimentações. */
  readonly unidadeTravada = signal(false);

  readonly form = this.fb.nonNullable.group(
    {
      nome: ['', [Validators.required, Validators.maxLength(200)]],
      codigo: ['', Validators.maxLength(60)],
      categoria: [''],
      fabricante: [''],
      descricao: [''],
      unidade: ['UN', [Validators.required, Validators.maxLength(20)]],
      unidadeEmbalagem: ['', Validators.maxLength(20)],
      conteudoEmbalagem: [null as number | null, Validators.min(0.001)],
      /** Só no cadastro: estoque inicial informado em embalagens. */
      inicialEmEmbalagens: [false],
      quantidade: [0 as number | null, [Validators.required, Validators.min(0)]],
      quantidadeMinima: [null as number | null, Validators.min(0)],
      precoCusto: [null as number | null, Validators.min(0)],
      precoVenda: [null as number | null, Validators.min(0)],
      lote: [''],
      validade: [''],
      ativo: [true],
      principioAtivo: [''],
      concentracao: [''],
      formaFarmaceutica: [''],
      viaAdministracao: [''],
      registroMapa: [''],
      controlado: [false],
      vacinaDoses: [null as number | null, [Validators.min(1), Validators.max(10)]],
      vacinaIntervaloDias: [null as number | null, [Validators.min(1), Validators.max(3650)]],
      vacinaReforcoDias: [null as number | null, [Validators.min(1), Validators.max(3650)]],
    },
    { validators: embalagemCompleta },
  );

  /** Valores da embalagem, para a dica "1 FR = 10 ML" e os seletores de unidade. */
  private readonly valoresForm = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });
  readonly dicaEmbalagem = computed(() => {
    const v = { ...this.form.getRawValue(), ...this.valoresForm() };
    const un = String(v.unidadeEmbalagem ?? '')
      .trim()
      .toUpperCase();
    const conteudo = Number(v.conteudoEmbalagem);
    return un && conteudo > 0
      ? `1 ${un} = ${this.formatarNumero(conteudo)} ${String(v.unidade ?? '').toUpperCase()}`
      : '';
  });
  readonly embalagemNoForm = computed(() => !!this.dicaEmbalagem());

  /** Medicamento da categoria Vacina (ou com protocolo já cadastrado): mostra o protocolo. */
  readonly ehVacina = computed(() => {
    const v = { ...this.form.getRawValue(), ...this.valoresForm() };
    return this.ehMedicamento() && (String(v.categoria ?? '').trim().toLowerCase() === 'vacina' || !!v.vacinaDoses || !!v.vacinaReforcoDias);
  });
  /** Série com mais de uma dose: o intervalo entre as doses é obrigatório. */
  readonly faltaIntervalo = computed(() => {
    const v = { ...this.form.getRawValue(), ...this.valoresForm() };
    return this.ehVacina() && Number(v.vacinaDoses) > 1 && !(Number(v.vacinaIntervaloDias) > 0);
  });

  // Movimentação (diálogo)
  readonly movItem = signal<ItemEstoque | null>(null);
  readonly movTipo = signal<TipoMovimentacao>('ENTRADA');
  readonly movSalvando = signal(false);
  readonly movForm = this.fb.nonNullable.group({
    quantidade: [null as number | null, [Validators.required, Validators.min(0)]],
    emEmbalagens: [false],
    motivoTipo: ['COMPRA' as MotivoTipo, Validators.required],
    motivo: ['', Validators.maxLength(255)],
  });
  private readonly movValores = toSignal(this.movForm.valueChanges, {
    initialValue: this.movForm.getRawValue(),
  });
  /** Prévia da conversão quando a quantidade é informada em embalagens. */
  readonly previaConversao = computed(() => {
    const item = this.movItem();
    const v = this.movValores();
    if (
      !item?.conteudoEmbalagem ||
      !v.emEmbalagens ||
      v.quantidade == null ||
      v.quantidade === ('' as unknown)
    )
      return '';
    return `= ${this.formatarNumero(Number(v.quantidade) * item.conteudoEmbalagem)} ${item.unidade}`;
  });

  // Histórico (diálogo)
  readonly histItem = signal<ItemEstoque | null>(null);
  readonly historico = signal<Movimentacao[]>([]);
  readonly histCarregando = signal(false);
  readonly histPagina = signal(0);
  readonly histTotalPaginas = signal(0);
  readonly histFiltroTipo = signal<TipoMovimentacao | ''>('');
  readonly histFiltroMotivo = signal<MotivoTipo | ''>('');
  readonly todosMotivos = Object.keys(MOTIVO_LABELS) as MotivoTipo[];

  // Relatório de saídas e perdas (diálogo)
  readonly relAberto = signal(false);
  readonly relCarregando = signal(false);
  readonly relatorio = signal<RelatorioSaidas | null>(null);
  readonly relDe = signal(mesAtual().de);
  readonly relAte = signal(mesAtual().ate);
  readonly ehMotivoPerda = (m: MotivoTipo) => MOTIVOS_PERDA.includes(m);

  constructor() {
    this.busca$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(() => this.carregar(0));
    // Recarrega ao trocar de tipo (Medicamentos ↔ Produtos).
    inject(ActivatedRoute)
      .data.pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.fecharForm();
        this.termo.set('');
        this.situacao.set('');
        this.filtroControlado.set('');
        this.carregar(0);
      });
  }

  // ---------------------------------------------------------------- lista

  carregar(pagina = this.pagina()): void {
    const s = this.situacao();
    const controlado = this.filtroControlado();
    this.carregando.set(true);
    this.service
      .listar(
        this.tipo(),
        {
          q: this.termo(),
          // Por padrão lista só os ativos; "inativos" mostra os desativados.
          ativo: s === 'inativos' ? false : true,
          estoqueBaixo: s === 'estoqueBaixo',
          vencidos: s === 'vencidos',
          vencendoEmDias: s === 'vencendo' ? 30 : null,
          controlado: this.ehMedicamento() && controlado ? controlado === 'true' : null,
        },
        pagina,
        this.tamanhoPagina,
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.itens.set(page.content ?? []);
          this.pagina.set(page.number ?? pagina);
          this.totalPaginas.set(page.totalPages ?? 0);
          this.totalElementos.set(page.totalElements ?? 0);
          this.carregando.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.carregando.set(false);
          this.itens.set([]);
          if (err.status !== 403)
            this.alert.error(
              this.mensagemErro(err, `Erro ao carregar ${this.titulo().toLowerCase()}.`),
            );
        },
      });
    this.carregarResumo();
  }

  private carregarResumo(): void {
    this.service
      .resumo()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => this.resumo.set(r?.[this.tipo()] ?? null),
        error: () => this.resumo.set(null),
      });
  }

  onBusca(valor: string): void {
    this.termo.set(valor);
    this.busca$.next();
  }

  filtrarSituacao(s: Situacao): void {
    this.situacao.set(this.situacao() === s ? '' : s);
    this.carregar(0);
  }

  onFiltroControlado(valor: string): void {
    this.filtroControlado.set(valor as '' | 'true' | 'false');
    this.carregar(0);
  }

  irParaPagina(p: number): void {
    if (p >= 0 && p < this.totalPaginas() && p !== this.pagina()) this.carregar(p);
  }

  /** Troca a linha da lista pelo item atualizado (após movimentação/edição). */
  private substituirNaLista(item: ItemEstoque): void {
    this.itens.update((lista) => lista.map((i) => (i.id === item.id ? item : i)));
  }

  formatarNumero(v?: number | null): string {
    return v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  }

  formatarPreco(v?: number | null): string {
    return v == null
      ? '—'
      : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  formatarDataHora(v?: string | null): string {
    if (!v) return '—';
    const d = new Date(v);
    return isNaN(d.getTime())
      ? v
      : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }

  // ------------------------------------------------------------- excluir

  async excluir(item: ItemEstoque): Promise<void> {
    if (!this.podeGerenciar) return;
    const ok = await this.alert.confirm(
      `Excluir "${item.nome}"? Esta ação não pode ser desfeita.`,
      `Excluir ${this.singular()}`,
    );
    if (!ok) return;

    this.service.excluir(this.tipo(), item.id).subscribe({
      next: () => {
        this.alert.success('Item excluído.');
        const pagina =
          this.itens().length === 1 && this.pagina() > 0 ? this.pagina() - 1 : this.pagina();
        this.carregar(pagina);
      },
      error: async (err: HttpErrorResponse) => {
        // 409: já tem movimentações. Oferece desativar.
        if (err.status === 409 && item.ativo) {
          const desativar = await this.alert.confirm(
            `${err.error?.message || 'O item possui movimentações e não pode ser excluído.'} Deseja desativá-lo?`,
            'Desativar item',
          );
          if (desativar) this.alterarSituacao(item, false);
          return;
        }
        this.alert.error(this.mensagemErro(err, 'Erro ao excluir.'));
      },
    });
  }

  alterarSituacao(item: ItemEstoque, ativo: boolean): void {
    this.service.atualizar(this.tipo(), item.id, { ...this.payloadDeItem(item), ativo }).subscribe({
      next: () => {
        this.alert.success(ativo ? 'Item reativado.' : 'Item desativado.');
        this.carregar();
      },
      error: (err: HttpErrorResponse) =>
        this.alert.error(this.mensagemErro(err, 'Erro ao alterar a situação.')),
    });
  }

  // ---------------------------------------------------------- formulário

  novo(): void {
    this.editando.set(null);
    this.form.reset();
    this.form.controls.quantidade.enable();
    this.form.controls.inicialEmEmbalagens.enable();
    this.form.controls.unidade.enable();
    this.unidadeTravada.set(false);
    this.formAberto.set(true);
  }

  editar(item: ItemEstoque): void {
    this.service.buscarPorId(this.tipo(), item.id).subscribe({
      next: (i) => {
        this.editando.set(i);
        this.form.reset({
          nome: i.nome,
          codigo: i.codigo ?? '',
          categoria: i.categoria ?? '',
          fabricante: i.fabricante ?? '',
          descricao: i.descricao ?? '',
          unidade: i.unidade || 'UN',
          unidadeEmbalagem: i.unidadeEmbalagem ?? '',
          conteudoEmbalagem: i.conteudoEmbalagem ?? null,
          inicialEmEmbalagens: false,
          quantidade: i.quantidade,
          quantidadeMinima: i.quantidadeMinima ?? null,
          precoCusto: i.precoCusto ?? null,
          precoVenda: i.precoVenda ?? null,
          lote: i.lote ?? '',
          validade: paraInputData(i.validade),
          ativo: i.ativo,
          principioAtivo: i.principioAtivo ?? '',
          concentracao: i.concentracao ?? '',
          formaFarmaceutica: i.formaFarmaceutica ?? '',
          viaAdministracao: i.viaAdministracao ?? '',
          registroMapa: i.registroMapa ?? '',
          controlado: !!i.controlado,
          vacinaDoses: i.vacinaDoses ?? null,
          vacinaIntervaloDias: i.vacinaIntervaloDias ?? null,
          vacinaReforcoDias: i.vacinaReforcoDias ?? null,
        });
        // A quantidade só muda por movimentação.
        this.form.controls.quantidade.disable();
        this.form.controls.inicialEmEmbalagens.disable();
        this.form.controls.unidade.enable();
        this.unidadeTravada.set(false);
        this.formAberto.set(true);
        // Com histórico, a unidade de uso não pode mudar (o backend responde 400).
        this.service.movimentacoes(this.tipo(), i.id, 0, 1).subscribe({
          next: (page) => {
            if ((page.totalElements ?? page.content?.length ?? 0) > 0) {
              this.unidadeTravada.set(true);
              this.form.controls.unidade.disable();
            }
          },
        });
      },
      error: (err: HttpErrorResponse) =>
        this.alert.error(this.mensagemErro(err, 'Erro ao carregar o item.')),
    });
  }

  fecharForm(): void {
    this.formAberto.set(false);
    this.editando.set(null);
  }

  salvar(): void {
    if (this.form.invalid || this.faltaIntervalo()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const payload: ItemEstoquePayload = {
      nome: v.nome.trim(),
      codigo: textoOuNull(v.codigo),
      categoria: textoOuNull(v.categoria),
      fabricante: textoOuNull(v.fabricante),
      descricao: textoOuNull(v.descricao),
      unidade: (v.unidade || 'UN').trim().toUpperCase(),
      // Embalagem: os dois campos juntos, ou nenhum.
      unidadeEmbalagem: textoOuNull(v.unidadeEmbalagem)?.toUpperCase() ?? null,
      conteudoEmbalagem: textoOuNull(v.unidadeEmbalagem) ? numOuNull(v.conteudoEmbalagem) : null,
      quantidadeMinima: numOuNull(v.quantidadeMinima),
      precoCusto: numOuNull(v.precoCusto),
      precoVenda: numOuNull(v.precoVenda),
      lote: textoOuNull(v.lote),
      validade: paraDataBR(v.validade),
      ativo: v.ativo,
      ...(this.ehMedicamento()
        ? {
            principioAtivo: textoOuNull(v.principioAtivo),
            concentracao: textoOuNull(v.concentracao),
            formaFarmaceutica: textoOuNull(v.formaFarmaceutica),
            viaAdministracao: textoOuNull(v.viaAdministracao),
            registroMapa: textoOuNull(v.registroMapa),
            controlado: v.controlado,
            ...(this.ehVacina()
              ? {
                  vacinaDoses: numOuNull(v.vacinaDoses),
                  vacinaIntervaloDias: Number(v.vacinaDoses) > 1 ? numOuNull(v.vacinaIntervaloDias) : null,
                  vacinaReforcoDias: numOuNull(v.vacinaReforcoDias),
                }
              : { vacinaDoses: null, vacinaIntervaloDias: null, vacinaReforcoDias: null }),
          }
        : {}),
    };

    const item = this.editando();
    const request$ = item
      ? this.service.atualizar(this.tipo(), item.id, payload)
      : this.service.criar(
          this.tipo(),
          // Estoque inicial em embalagens (o backend converte) OU na unidade de uso.
          v.inicialEmEmbalagens && payload.unidadeEmbalagem
            ? { ...payload, quantidadeEmbalagens: Number(v.quantidade ?? 0) }
            : { ...payload, quantidade: Number(v.quantidade ?? 0) },
        );

    this.salvando.set(true);
    request$.subscribe({
      next: () => {
        this.salvando.set(false);
        this.alert.success(item ? 'Item atualizado.' : 'Item cadastrado.');
        this.fecharForm();
        this.carregar(item ? this.pagina() : 0);
      },
      error: (err: HttpErrorResponse) => {
        this.salvando.set(false);
        this.aplicarErrosValidacao(err);
        this.alert.error(this.mensagemErro(err, 'Erro ao salvar.'));
      },
    });
  }

  // -------------------------------------------------------- movimentação

  abrirMovimentacao(item: ItemEstoque, tipo: TipoMovimentacao): void {
    if (tipo === 'AJUSTE' && !this.podeGerenciar) return;
    this.movItem.set(item);
    this.movTipo.set(tipo);
    const { quantidade, motivo } = this.movForm.controls;
    // AJUSTE: informa o novo saldo (>= 0) e o motivo é obrigatório. ENTRADA/SAÍDA: quantidade > 0.
    quantidade.setValidators(
      tipo === 'AJUSTE'
        ? [Validators.required, Validators.min(0)]
        : [Validators.required, Validators.min(0.001)],
    );
    motivo.setValidators(
      tipo === 'AJUSTE'
        ? [Validators.required, Validators.maxLength(255)]
        : [Validators.maxLength(255)],
    );
    this.movForm.reset({
      quantidade: tipo === 'AJUSTE' ? item.quantidade : null,
      emEmbalagens: false,
      motivoTipo: MOTIVOS_POR_TIPO[tipo][0],
      motivo: '',
    });
  }

  fecharMovimentacao(): void {
    this.movItem.set(null);
  }

  confirmarMovimentacao(): void {
    const item = this.movItem();
    if (!item) return;
    if (this.movForm.invalid) {
      this.movForm.markAllAsTouched();
      return;
    }
    const v = this.movForm.getRawValue();
    this.movSalvando.set(true);
    this.service
      .movimentar(this.tipo(), item.id, {
        tipo: this.movTipo(),
        quantidade: Number(v.quantidade),
        motivoTipo: v.motivoTipo,
        ...(item.unidadeEmbalagem && v.emEmbalagens ? { emEmbalagens: true } : {}),
        ...(v.motivo.trim() ? { motivo: v.motivo.trim() } : {}),
      })
      .subscribe({
        next: (r) => {
          this.movSalvando.set(false);
          if (r?.item) this.substituirNaLista(r.item);
          this.alert.success(
            `${ROTULO_MOV[this.movTipo()]} registrada. Saldo: ${this.descricaoSaldo(r?.item)}`,
          );
          this.fecharMovimentacao();
          this.carregarResumo();
        },
        error: (err: HttpErrorResponse) => {
          this.movSalvando.set(false);
          const erros = err.error?.errors as Record<string, string[] | string> | undefined;
          if (err.status === 422 && erros) {
            for (const [campo, msgs] of Object.entries(erros)) {
              const c = this.movForm.get(campo);
              c?.setErrors({ servidor: Array.isArray(msgs) ? msgs[0] : msgs });
              c?.markAsTouched();
            }
          }
          // 400 traz a mensagem de negócio (ex.: "Estoque insuficiente: disponível 4 CP").
          this.alert.error(this.mensagemErro(err, 'Erro ao registrar a movimentação.'));
        },
      });
  }

  erroMov(campo: 'quantidade' | 'motivo' | 'motivoTipo'): string | null {
    const c = this.movForm.controls[campo];
    if (!c.touched || !c.errors) return null;
    if (c.errors['servidor']) return c.errors['servidor'];
    if (c.errors['required'])
      return campo === 'motivo' ? 'Informe o motivo do ajuste.' : 'Informe a quantidade.';
    if (c.errors['min'])
      return this.movTipo() === 'AJUSTE'
        ? 'O saldo não pode ser negativo.'
        : 'A quantidade deve ser maior que zero.';
    return 'Valor inválido.';
  }

  // ------------------------------------------------------------ histórico

  abrirHistorico(item: ItemEstoque): void {
    this.histItem.set(item);
    this.histFiltroTipo.set('');
    this.histFiltroMotivo.set('');
    this.carregarHistorico(0);
  }

  fecharHistorico(): void {
    this.histItem.set(null);
    this.historico.set([]);
  }

  carregarHistorico(pagina: number): void {
    const item = this.histItem();
    if (!item) return;
    this.histCarregando.set(true);
    this.service
      .movimentacoes(this.tipo(), item.id, pagina, 10, {
        tipo: this.histFiltroTipo(),
        motivoTipo: this.histFiltroMotivo(),
      })
      .subscribe({
        next: (page) => {
          this.historico.set(page.content ?? []);
          this.histPagina.set(page.number ?? pagina);
          this.histTotalPaginas.set(page.totalPages ?? 0);
          this.histCarregando.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.histCarregando.set(false);
          this.alert.error(this.mensagemErro(err, 'Erro ao carregar o histórico.'));
        },
      });
  }

  filtrarHistorico(tipo: string, motivo: string): void {
    this.histFiltroTipo.set(tipo as TipoMovimentacao | '');
    this.histFiltroMotivo.set(motivo as MotivoTipo | '');
    this.carregarHistorico(0);
  }

  /** "20 ML (2 FR)" quando lançado em embalagens. */
  quantidadeMov(m: Movimentacao): string {
    const unidade = this.histItem()?.unidade ?? '';
    const base = `${this.formatarNumero(m.quantidade)} ${unidade}`.trim();
    return m.quantidadeInformada != null && m.unidadeInformada
      ? `${base} (${this.formatarNumero(m.quantidadeInformada)} ${m.unidadeInformada})`
      : base;
  }

  descricaoSaldo(i?: ItemEstoque | null): string {
    if (!i) return '';
    return i.saldoDescricao || `${this.formatarNumero(i.quantidade)} ${i.unidade}`;
  }

  // ----------------------------------------------------- saídas e perdas

  abrirRelatorio(): void {
    this.relAberto.set(true);
    this.carregarRelatorio();
  }

  fecharRelatorio(): void {
    this.relAberto.set(false);
    this.relatorio.set(null);
  }

  carregarRelatorio(): void {
    const de = paraDataBR(this.relDe()) ?? undefined;
    const ate = paraDataBR(this.relAte()) ?? undefined;
    this.relCarregando.set(true);
    this.service.saidas(this.tipo(), de, ate).subscribe({
      next: (r) => {
        this.relatorio.set(r);
        this.relCarregando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.relCarregando.set(false);
        this.alert.error(this.mensagemErro(err, 'Erro ao carregar o relatório.'));
      },
    });
  }

  // ---------------------------------------------------------------- erros

  erro(campo: string): string | null {
    const c = this.form.get(campo);
    if (!c || !c.touched || !c.errors) return null;
    const e = c.errors;
    if (e['servidor']) return e['servidor'];
    if (e['required']) return 'Campo obrigatório.';
    if (e['min'])
      return campo === 'conteudoEmbalagem' ? 'Deve ser maior que zero.' : 'Não pode ser negativo.';
    if (e['maxlength']) return `Máximo de ${e['maxlength'].requiredLength} caracteres.`;
    return 'Valor inválido.';
  }

  private aplicarErrosValidacao(err: HttpErrorResponse): void {
    const erros = err.error?.errors as Record<string, string[] | string> | undefined;
    if (err.status !== 422 || !erros) return;
    for (const [campo, msgs] of Object.entries(erros)) {
      const control = this.form.get(campo);
      if (control) {
        control.setErrors({ servidor: Array.isArray(msgs) ? msgs[0] : msgs });
        control.markAsTouched();
      }
    }
  }

  private mensagemErro(err: HttpErrorResponse, padrao: string): string {
    if (err.status === 422) return 'Verifique os campos destacados.';
    return (err.error?.message as string) || padrao;
  }

  /** Reenvia os dados atuais do item (usado para ativar/desativar). */
  private payloadDeItem(i: ItemEstoque): ItemEstoquePayload {
    const {
      id,
      tipo,
      clinicaId,
      atualizadoEm,
      estoqueBaixo,
      vencido,
      vencendo,
      quantidade,
      embalagensCompletas,
      restoUnidades,
      saldoDescricao,
      ...resto
    } = i;
    return resto;
  }
}
