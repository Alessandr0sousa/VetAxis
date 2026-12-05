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
import { ConsultasFormAgendamentosModel } from '../../../models/consultas-form-agendametos-model';

/**
 * Aplicação da vacina (atendimento). Com uma vacina do estoque escolhida, o backend dá baixa
 * de `doseQuantidade` ao salvar com status efetivo e preenche nome/fabricante/lote/validade.
 */
@Component({
  selector: 'app-vacina-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './vacina-form.html',
})
export class VacinaForm implements OnInit {
  @Input() agendamento?: ConsultasFormAgendamentosModel;
  @Output() cancelar = new EventEmitter<void>();
  @Output() atendimentoConcluido = new EventEmitter<ConsultasFormAgendamentosModel>();

  private readonly fb = inject(FormBuilder);
  private readonly estoqueService = inject(EstoqueService);
  private readonly destroyRef = inject(DestroyRef);

  readonly vacinasEstoque = signal<ItemEstoque[]>([]);
  readonly estoqueItemId = signal<number | null>(null);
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
  });

  ngOnInit(): void {
    this.carregarVacinasEstoque();
    if (!this.agendamento) return;

    // A API devolve os dados da vacina aninhados; aceita também o formato plano.
    const v: any = this.agendamento.vacina ?? this.agendamento;
    this.estoqueItemId.set(v.estoqueItemId ?? null);
    this.form.patchValue({
      tipo: v.tipo ?? '',
      dose: v.dose ?? '',
      nome: v.nome ?? '',
      doseQuantidade: v.doseQuantidade ?? 1,
      lote: v.lote ?? '',
      fabricante: v.fabricante ?? '',
      dataValidade: v.dataValidade ?? '',
    });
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

  /** Valor vazio = vacina informada manualmente (sem baixa no estoque). */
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
  }

  rotulo(item: ItemEstoque): string {
    const partes = [item.nome];
    if (item.lote) partes.push(`lote ${item.lote}`);
    if (item.validade) partes.push(`val. ${item.validade}`);
    partes.push(`saldo ${item.saldoDescricao || `${item.quantidade} ${item.unidade}`}`);
    return partes.join(' · ');
  }

  get doseQuantidadeInvalida(): boolean {
    return !!this.estoqueItemId() && !(Number(this.form.value.doseQuantidade) > 0);
  }

  salvar(): void {
    if (!this.agendamento || this.form.invalid || this.doseQuantidadeInvalida) {
      this.form.markAllAsTouched();
      return;
    }

    const f = this.form.getRawValue();
    const estoqueItemId = this.estoqueItemId();
    const status = 'REALIZADO';
    const dados = estoqueItemId
      ? // Do estoque: o backend preenche nome/fabricante/lote/validade e dá baixa da dose.
        { tipo: f.tipo ?? '', dose: f.dose ?? '', estoqueItemId, doseQuantidade: Number(f.doseQuantidade) }
      : {
          tipo: f.tipo ?? '',
          dose: f.dose ?? '',
          estoqueItemId: null,
          lote: f.lote ?? '',
          fabricante: f.fabricante ?? '',
          dataValidade: f.dataValidade ?? '',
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
