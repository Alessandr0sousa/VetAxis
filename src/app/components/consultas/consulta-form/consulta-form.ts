import { CommonModule, Location } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MedicamentoUsado } from '@core/models';
import { EstoqueService, ItemEstoque } from '@features/estoque';
import { AlertService } from '@shared/services';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  ConsultaModel,
  StatusAgendamento,
  StatusAgendamentoLabels,
} from '../../models/consulta-model';
import { ConsultasFormAgendamentosModel } from '../../models/consultas-form-agendametos-model';
import { Customservice } from '@shared/services';
import { ViaCepService } from '@shared/services';
import { BaseForm } from '../../shared/base-form/base-form';
import { Pet } from './../../models/pet';
import { AnexosUpload } from '../../shared/anexos-upload/anexos-upload';
import { PetDocumentos } from '../../pets/pet-documentos/pet-documentos';

/** Linha do bloco "Medicamentos usados" (quantidade total usada na consulta). */
interface LinhaMedicamento {
  itemId: number | null;
  quantidade: number | null;
  emEmbalagens: boolean;
}

@Component({
  selector: 'app-consulta-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, AnexosUpload, PetDocumentos],
  templateUrl: './consulta-form.html',
  styleUrls: ['./consulta-form.scss'],
})
export class ConsultaForm extends BaseForm<ConsultaModel> {
  @Input() agendamento?: ConsultasFormAgendamentosModel;
  @Output() consultaConcluida = new EventEmitter<ConsultasFormAgendamentosModel>();

  statusOptions = Object.values(StatusAgendamento).map((status) => ({
    value: status,
    label: StatusAgendamentoLabels[status],
  }));

  pets: Pet[] = [];

  /** Pet e veterinário da consulta, para o receituário e a solicitação. */
  get petDaConsulta(): number | null {
    const a = this.agendamento as unknown as { pet?: { id?: number }; petId?: number } | undefined;
    return a?.pet?.id ?? a?.petId ?? null;
  }

  /** O receituário da consulta abre com o que está no campo Prescrição. */
  readonly lerPrescricao = (): string => this.form.get('consulta.prescricao')?.value ?? '';

  get veterinarioDaConsulta(): number | null {
    const a = this.agendamento as unknown as { veterinario?: { id?: number }; veterinarioId?: number } | undefined;
    return a?.veterinario?.id ?? a?.veterinarioId ?? null;
  }

  private readonly estoqueService = inject(EstoqueService);
  private readonly alerta = inject(AlertService);
  private readonly destroyRef = inject(DestroyRef);

  /** Medicamentos ativos do estoque disponíveis para a consulta. */
  readonly medicamentosEstoque = signal<ItemEstoque[]>([]);
  readonly linhas = signal<LinhaMedicamento[]>([]);
  /** Só envia `medicamentos` se o usuário mexeu no bloco (omitido = backend não altera a baixa). */
  private medicamentosAlterados = false;
  /** Nome/unidade dos itens já baixados (para itens que não estão mais ativos no estoque). */
  private readonly insumosAnteriores = new Map<number, { nome: string; unidade: string }>();

  constructor(
    fb: FormBuilder,
    viaCep: ViaCepService,
    customService: Customservice,
    cdr: ChangeDetectorRef,
    location: Location,
  ) {
    super(fb, viaCep, customService, cdr, location);
  }

  override ngOnInit(): void {
    super.ngOnInit();
    this.carregarDados();
    this.carregarMedicamentos();
  }

  private carregarMedicamentos(): void {
    this.estoqueService
      .listar('medicamentos', { ativo: true }, 0, 500)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => this.medicamentosEstoque.set(page.content ?? []),
        error: () => this.medicamentosEstoque.set([]),
      });
  }

  item(id: number | null): ItemEstoque | null {
    return id ? (this.medicamentosEstoque().find((m) => m.id === id) ?? null) : null;
  }

  /** Itens do estoque que ainda não estão em outra linha. */
  opcoesPara(indice: number): ItemEstoque[] {
    const usados = new Set(this.linhas().filter((_, i) => i !== indice).map((l) => l.itemId));
    return this.medicamentosEstoque().filter((m) => !usados.has(m.id));
  }

  /** Item já baixado que não está entre os ativos (exibido como opção extra). */
  itemAnterior(id: number | null): { nome: string; unidade: string } | null {
    return id && !this.item(id) ? (this.insumosAnteriores.get(id) ?? null) : null;
  }

  unidadeDaLinha(linha: LinhaMedicamento): string {
    const item = this.item(linha.itemId);
    if (item) return linha.emEmbalagens && item.unidadeEmbalagem ? item.unidadeEmbalagem : item.unidade;
    return this.itemAnterior(linha.itemId)?.unidade ?? '';
  }

  adicionarMedicamento(): void {
    this.medicamentosAlterados = true;
    this.linhas.update((l) => [...l, { itemId: null, quantidade: null, emEmbalagens: false }]);
  }

  removerMedicamento(indice: number): void {
    this.medicamentosAlterados = true;
    this.linhas.update((l) => l.filter((_, i) => i !== indice));
  }

  atualizarLinha(indice: number, parcial: Partial<LinhaMedicamento>): void {
    this.medicamentosAlterados = true;
    this.linhas.update((l) =>
      l.map((linha, i) => {
        if (i !== indice) return linha;
        const nova = { ...linha, ...parcial };
        // Item sem embalagem só aceita a unidade de uso.
        if (!this.item(nova.itemId)?.unidadeEmbalagem) nova.emEmbalagens = false;
        return nova;
      }),
    );
  }

  numero(valor: string): number | null {
    const n = Number(String(valor).replace(',', '.'));
    return valor !== '' && Number.isFinite(n) ? n : null;
  }

  protected buildForm(): void {
    this.form = this.fb.group({
      id: [null],
      peso: [null, [Validators.required, Validators.min(0)]],
      pet: [null, Validators.required],
      consultaOrigem: [null],
      veterinarioNome: [null],
      petNome: [null],
      consulta: this.fb.group({
        anamnese: ['', Validators.required],
        exameFisico: ['', Validators.required],
        tratamento: ['', Validators.required],
        prescricao: ['', Validators.required],
        diagnostico: ['', Validators.required],
        internamento: [false],
        status: [null],
      }),
      anexos: [[]],
    });
  }

  carregarDados() {
    if (this.agendamento) {
      this.form.patchValue({
        id: this.agendamento.id,
        peso: this.agendamento.peso,
        pet: this.agendamento.pet.id,
        veterinarioNome: this.agendamento.veterinario.nome,
        petNome: this.agendamento.pet.nome,
        consultaOrigem: this.agendamento.consultaOrigem,
        // NÃO passar anexos aqui - deixar AnexosUpload gerenciar via API
      });

      // A API devolve os dados clínicos aninhados em "consulta"; os campos planos têm prioridade.
      const ag = this.agendamento as unknown as Record<string, unknown> & { consulta?: Record<string, unknown> | null };
      const consulta = ag.consulta ?? {};
      const valor = (campo: string) => ag[campo] || consulta[campo] || '';
      if (valor('anamnese') || valor('exameFisico') || valor('tratamento') || valor('prescricao') || valor('diagnostico')) {
        this.form.get('consulta')?.patchValue({
          anamnese: valor('anamnese'),
          exameFisico: valor('exameFisico'),
          tratamento: valor('tratamento'),
          prescricao: valor('prescricao'),
          diagnostico: valor('diagnostico'),
          internamento: Boolean(ag['internamento'] ?? consulta['internamento'] ?? false),
          status: this.agendamento.status,
        });
      }

      // Medicamentos já baixados nesta consulta (quantidade na unidade de uso).
      const insumos = (this.agendamento.insumos ?? []).filter((i) => i.origem === 'CONSULTA');
      insumos.forEach((i) => this.insumosAnteriores.set(i.itemId, { nome: i.nome ?? `Item #${i.itemId}`, unidade: i.unidade ?? '' }));
      this.linhas.set(insumos.map((i) => ({ itemId: i.itemId, quantidade: i.quantidade, emEmbalagens: false })));
    }
  }


  salvarConsulta() {
    if (!this.agendamento) return;

    const veterinarioId = (this.agendamento as any)?.veterinario?.id ?? (this.agendamento as any)?.veterinarioId;
    const petId = (this.agendamento as any)?.pet?.id ?? (this.agendamento as any)?.petId;

    if (!veterinarioId || !petId) {
      return;
    }

    const linhas = this.linhas();
    if (linhas.some((l) => !l.itemId || !(Number(l.quantidade) > 0))) {
      this.alerta.warning('Em "Medicamentos usados", escolha o medicamento e informe uma quantidade maior que zero (ou remova a linha).');
      return;
    }
    if (this.medicamentosAlterados) {
      // Lista TOTAL usada na consulta; o backend lança só a diferença no estoque.
      this.agendamento.medicamentos = linhas.map(
        (l): MedicamentoUsado => ({ itemId: l.itemId!, quantidade: Number(l.quantidade), emEmbalagens: l.emEmbalagens }),
      );
    } else {
      delete this.agendamento.medicamentos;
    }
    delete this.agendamento.insumos;

    // Atualizar campos de consulta diretamente no agendamento (campos flattened)
    this.agendamento.anamnese = this.form.get('consulta.anamnese')?.value || '';
    this.agendamento.exameFisico = this.form.get('consulta.exameFisico')?.value || '';
    this.agendamento.tratamento = this.form.get('consulta.tratamento')?.value || '';
    this.agendamento.prescricao = this.form.get('consulta.prescricao')?.value || '';
    this.agendamento.diagnostico = this.form.get('consulta.diagnostico')?.value || '';
    this.agendamento.internamento = this.form.get('consulta.internamento')?.value ?? false;
    this.agendamento.peso = this.form.get('peso')?.value;
    this.agendamento.status = 'REALIZADO';
    (this.agendamento as any).veterinarioId = Number(veterinarioId);
    (this.agendamento as any).petId = Number(petId);
    this.agendamento.veterinario = { id: Number(veterinarioId) } as any;
    this.agendamento.pet = { id: Number(petId) } as any;

    delete (this.agendamento as any).veterinarioNome;
    delete (this.agendamento as any).petNome;

    this.consultaConcluida.emit(this.agendamento);
  }
}
