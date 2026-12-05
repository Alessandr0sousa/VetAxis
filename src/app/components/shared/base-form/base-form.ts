import { ChangeDetectorRef, Directive, EventEmitter, Input, OnChanges, OnInit, Output } from '@angular/core';
import { Location } from '@angular/common';
import { FormBuilder, FormGroup } from '@angular/forms';
import { Customservice, ViaCepService } from '@shared/services';

/** Campos com máscara: chegam do backend só com dígitos e são enviados sem máscara. */
const CAMPOS_COM_MASCARA = ['cpf', 'telefone', 'endereco.cep'] as const;

@Directive()
export abstract class BaseForm<T> implements OnInit, OnChanges {
  @Input() dto?: T;
  @Output() salvar = new EventEmitter<T>();
  @Output() cancelar = new EventEmitter<void>();

  form!: FormGroup;

  constructor(
    protected fb: FormBuilder,
    protected viaCep: ViaCepService,
    protected customService: Customservice,
    protected cdr: ChangeDetectorRef,
    private location: Location,
  ) {}

  /** Cada componente filho deve implementar a construção do formulário */
  protected abstract buildForm(): void;

  ngOnInit(): void {
    this.buildForm();
    this.aplicarDto();
  }

  ngOnChanges(): void {
    if (this.form) {
      this.aplicarDto();
    }
  }

  private aplicarDto(): void {
    if (!this.dto) {
      return;
    }
    this.form.patchValue(this.dto as object);
    this.aplicarMascaras();
    this.cdr.markForCheck();
  }

  /** Reaplica as máscaras de CPF/telefone/CEP aos valores carregados. */
  protected aplicarMascaras(): void {
    const formatadores: Record<string, (v: string) => string> = {
      cpf: (v) => this.customService.formatarCPF(v),
      telefone: (v) => this.customService.formatarTelefone(v),
      'endereco.cep': (v) => this.customService.formatarCEP(v),
    };

    for (const campo of CAMPOS_COM_MASCARA) {
      const control = this.form.get(campo);
      const valor = this.limparCampo(control?.value);
      if (control && valor) {
        control.setValue(formatadores[campo](valor), { emitEvent: false });
      }
    }
  }

  protected limparCampo(valor: unknown): string {
    return valor ? String(valor).replace(/\D/g, '') : '';
  }

  protected buscarEnderecoPorCep(): void {
    const cep = this.limparCampo(this.form.get('endereco.cep')?.value);
    if (cep.length !== 8) {
      return;
    }
    this.viaCep.buscarCep(cep).subscribe((dados) => {
      if (!dados.erro) {
        this.form.patchValue({
          endereco: {
            logradouro: dados.logradouro,
            bairro: dados.bairro,
            cidade: dados.localidade,
            uf: dados.uf,
          },
        });
        this.cdr.markForCheck();
      }
    });
  }

  salvarForm(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const clinicaId = this.form.get('clinicaId')?.value;
    if (clinicaId !== undefined && clinicaId !== null && clinicaId <= 0) {
      console.error('Tentativa de salvar com clinicaId inválido:', clinicaId);
      return;
    }

    const valor = this.form.value;
    const atualizado: T = {
      ...(this.dto ?? {}),
      ...valor,
      ...(valor.endereco && {
        endereco: { ...valor.endereco, cep: this.limparCampo(valor.endereco.cep) },
      }),
      ...('cpf' in valor && { cpf: this.limparCampo(valor.cpf) }),
      ...('telefone' in valor && { telefone: this.limparCampo(valor.telefone) }),
    };

    this.salvar.emit(atualizado);
  }

  cancelarForm(): void {
    this.form.reset();
    this.cancelar.emit();
  }

  voltar(): void {
    this.location.back();
  }

  /** Aplica máscara enquanto o usuário digita (usa o formControlName do input). */
  formatarCampo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const valor = input.value.replace(/\D/g, '');
    const tipo = input.getAttribute('formControlName') ?? '';
    const grupo = input.closest('[formGroupName]')?.getAttribute('formGroupName');
    const caminho = grupo ? `${grupo}.${tipo}` : tipo;

    const formatadores: Record<string, (v: string) => string> = {
      telefone: (v) => this.customService.formatarTelefone(v),
      cpf: (v) => this.customService.formatarCPF(v),
      cep: (v) => this.customService.formatarCEP(v),
    };

    const formatador = formatadores[tipo];
    this.form.get(caminho)?.setValue(formatador ? formatador(valor) : valor, { emitEvent: false });
  }
}
