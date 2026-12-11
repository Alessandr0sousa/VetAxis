import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EstoqueService, ItemEstoque } from '@features/estoque';
import { PrevisaoVacina, VacinaAlertasService } from '@features/vacinas';
import { atendimentoConcluido } from '@shared/utils';
import { ConsultasFormAgendamentosModel } from '../../../models/consultas-form-agendametos-model';
import { InsumoVacina, VacinaInsumos, insumosIncompletos, insumosParaApi } from '../../../shared/vacina-insumos/vacina-insumos';

/** dd/MM/yyyy ou yyyy-MM-dd → Date local. */
function paraData(valor: string | null | undefined): Date | null {
  if (!valor) return null;
  const mBr = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(valor);
  if (mBr) return new Date(+mBr[3], +mBr[2] - 1, +mBr[1]);
  const mIso = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
  return mIso ? new Date(+mIso[1], +mIso[2] - 1, +mIso[3]) : null;
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** yyyy-MM-dd → dd/MM/yyyy */
const br = (valor: string) => (valor ? valor.split('-').reverse().join('/') : '');

/**
 * Aplicação da vacina (atendimento). A vacina é composta por itens do estoque: o medicamento da
 * vacina (obrigatório) e os insumos da aplicação. Ao salvar com status efetivo, o backend dá baixa
 * de `doseQuantidade` e dos insumos e preenche nome/fabricante/lote/validade.
 * O protocolo (doses da série, intervalo e reforço) vem do estoque e pode ser ajustado; a próxima
 * dose é prevista a partir do dia do atendimento e gera os alertas.
 */
@Component({
  selector: 'app-vacina-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, VacinaInsumos],
  templateUrl: './vacina-form.html',
})
export class VacinaForm implements OnInit {
  @Input() agendamento?: ConsultasFormAgendamentosModel;
  @Output() cancelar = new EventEmitter<void>();
  @Output() atendimentoConcluido = new EventEmitter<ConsultasFormAgendamentosModel>();

  private readonly fb = inject(FormBuilder);
  private readonly estoqueService = inject(EstoqueService);
  private readonly alertasService = inject(VacinaAlertasService);
  private readonly destroyRef = inject(DestroyRef);

  readonly vacinasEstoque = signal<ItemEstoque[]>([]);
  readonly estoqueItemId = signal<number | null>(null);
  /** Insumos da aplicação (seringa, diluente...), além da própria vacina. */
  readonly insumos = signal<InsumoVacina[]>([]);
  readonly itemSelecionado = computed(() => {
    const id = this.estoqueItemId();
    return id ? (this.vacinasEstoque().find((v) => v.id === id) ?? null) : null;
  });

  readonly form = this.fb.group({
    tipo: ['', Validators.required],
    dose: ['', Validators.required],
    nome: [''],
    doseQuantidade: [1 as number | null],
    lote: [''],
    fabricante: [''],
    dataValidade: [''],
    // Protocolo desta aplicação e a próxima dose (yyyy-MM-dd); vazio = sem próxima dose
    doseNumero: [null as number | null],
    dosesTotal: [null as number | null],
    intervaloDias: [null as number | null],
    reforcoDias: [null as number | null],
    proximaDose: [''],
  });

  /** Ex.: "2ª dose de 3" ou "Reforço", conforme o protocolo preenchido. */
  readonly descricaoProxima = signal('');

  ngOnInit(): void {
    this.carregarVacinasEstoque();
    if (!this.agendamento) return;

    // A API devolve os dados da vacina aninhados; aceita também o formato plano.
    const v: any = this.agendamento.vacina ?? this.agendamento;
    this.estoqueItemId.set(v.estoqueItemId ?? null);
    this.insumos.set(v.itens ?? []);
    this.form.patchValue({
      tipo: v.tipo ?? '',
      dose: v.dose ?? '',
      nome: v.nome ?? '',
      doseQuantidade: v.doseQuantidade ?? 1,
      lote: v.lote ?? '',
      fabricante: v.fabricante ?? '',
      dataValidade: v.dataValidade ?? '',
      doseNumero: v.doseNumero ?? null,
      dosesTotal: v.dosesTotal ?? null,
      intervaloDias: v.intervaloDias ?? null,
      reforcoDias: v.reforcoDias ?? null,
      proximaDose: v.proximaDose ? iso(paraData(v.proximaDose)!) : '',
    });
    // Já aplicada: mantém o que foi gravado; senão, busca a previsão do protocolo.
    if (v.proximaDose || v.doseNumero || v.dosesTotal || v.reforcoDias) {
      this.atualizarDescricao();
    } else {
      this.buscarPrevisao();
    }
  }

  /** Protocolo do item e dose da série pelo histórico do pet (backend). */
  buscarPrevisao(): void {
    const id = this.agendamento?.id;
    if (!id) return;
    this.alertasService
      .previsao(id, this.estoqueItemId(), null)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (p) => this.aplicarPrevisao(p),
        error: () => undefined,
      });
  }

  private aplicarPrevisao(p: PrevisaoVacina): void {
    this.form.patchValue({
      doseNumero: p.doseNumero,
      dosesTotal: p.dosesTotal,
      intervaloDias: p.intervaloDias,
      reforcoDias: p.reforcoDias,
      proximaDose: p.proximaDose ? iso(paraData(p.proximaDose)!) : '',
    });
    if (!this.form.value.dose) this.form.patchValue({ dose: p.dose });
    this.atualizarDescricao();
  }

  /** Recalcula a próxima dose depois de ajustar o protocolo (a data ainda pode ser mudada à mão). */
  recalcularProxima(): void {
    const f = this.form.getRawValue();
    const dia = paraData(this.agendamento?.dia as string | undefined);
    const dose = Number(f.doseNumero) || null;
    const doses = Number(f.dosesTotal) || null;
    const intervalo = Number(f.intervaloDias) || null;
    const reforco = Number(f.reforcoDias) || null;
    let dias: number | null = null;
    if (dose && doses && dose < doses && intervalo) dias = intervalo;
    else if (reforco) dias = reforco;
    this.form.patchValue({
      proximaDose: dia && dias ? iso(new Date(dia.getFullYear(), dia.getMonth(), dia.getDate() + dias)) : '',
    });
    this.atualizarDescricao();
  }

  private atualizarDescricao(): void {
    const f = this.form.getRawValue();
    const dose = Number(f.doseNumero) || null;
    const doses = Number(f.dosesTotal) || null;
    this.descricaoProxima.set(dose && doses && dose < doses ? `${dose + 1}ª dose de ${doses}` : 'Reforço');
  }

  private carregarVacinasEstoque(): void {
    this.estoqueService
      .listar('medicamentos', { categoria: 'Vacina', ativo: true }, 0, 200)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => this.vacinasEstoque.set(page.content ?? []),
        error: () => this.vacinasEstoque.set([]),
      });
  }

  /** Escolha da vacina no estoque (obrigatória). */
  onEstoqueChange(valor: string): void {
    const id = Number(valor) || null;
    this.estoqueItemId.set(id);
    const item = this.itemSelecionado();
    if (item) {
      this.form.patchValue({
        nome: item.nome,
        lote: item.lote ?? '',
        fabricante: item.fabricante ?? '',
        dataValidade: item.validade ?? '',
      });
      if (!(Number(this.form.value.doseQuantidade) > 0)) this.form.patchValue({ doseQuantidade: 1 });
    }
    this.form.patchValue({ dose: '' });
    this.buscarPrevisao();
  }

  /** Motivo de a vacina não poder ser aplicada (vencida ou sem saldo); null = disponível. */
  indisponivel(item: ItemEstoque): string | null {
    if (item.vencido) return 'vencida';
    if (!(item.quantidade > 0)) return 'sem saldo';
    return null;
  }

  rotulo(item: ItemEstoque): string {
    const indisponivel = this.indisponivel(item);
    const partes = [indisponivel ? `${item.nome} (${indisponivel})` : item.nome];
    if (item.lote) partes.push(`lote ${item.lote}`);
    if (item.validade) partes.push(`val. ${item.validade}`);
    partes.push(`saldo ${item.saldoDescricao || `${item.quantidade} ${item.unidade}`}`);
    return partes.join(' · ');
  }

  get doseQuantidadeInvalida(): boolean {
    return !!this.estoqueItemId() && !(Number(this.form.value.doseQuantidade) > 0);
  }

  /** Vacina já aplicada aberta para edição. */
  get concluida(): boolean {
    return atendimentoConcluido(this.agendamento?.status);
  }

  /** Não dá para salvar: sem vacina do estoque, dose sem quantidade ou insumo incompleto. */
  get composicaoInvalida(): boolean {
    return !this.estoqueItemId() || this.doseQuantidadeInvalida || insumosIncompletos(this.insumos());
  }

  salvar(): void {
    if (!this.agendamento || this.form.invalid || this.composicaoInvalida) {
      this.form.markAllAsTouched();
      return;
    }

    const f = this.form.getRawValue();
    const estoqueItemId = this.estoqueItemId();
    const status = 'REALIZADO';
    const numero = (v: number | null | undefined) => (Number(v) > 0 ? Number(v) : null);
    const protocolo = {
      doseNumero: numero(f.doseNumero),
      dosesTotal: numero(f.dosesTotal),
      intervaloDias: numero(f.intervaloDias),
      reforcoDias: numero(f.reforcoDias),
      proximaDose: f.proximaDose ? br(f.proximaDose) : null,
    };
    // Do estoque: o backend preenche nome/fabricante/lote/validade e dá baixa da dose e dos insumos.
    const dados = {
      tipo: f.tipo ?? '',
      dose: f.dose ?? '',
      estoqueItemId,
      doseQuantidade: Number(f.doseQuantidade),
      itens: insumosParaApi(this.insumos()),
      ...protocolo,
    };

    const atualizado = {
      ...this.agendamento,
      ...dados,
      status,
      statusVacina: status,
      vacina: { ...(this.agendamento.vacina ?? {}), ...dados, statusVacina: status },
    } as ConsultasFormAgendamentosModel;
    delete (atualizado as any).insumos;

    this.atendimentoConcluido.emit(atualizado);
  }

  onCancelar(): void {
    this.cancelar.emit();
  }
}
