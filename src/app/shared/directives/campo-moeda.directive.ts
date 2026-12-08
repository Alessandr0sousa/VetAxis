import { Directive, ElementRef, HostListener, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** Até R$ 9.999.999.999,99: evita números além da precisão segura. */
const MAX_DIGITOS = 12;

const formato = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Campo de valor em reais preenchido da direita para a esquerda, sem precisar digitar a vírgula:
 * 1 → 0,01 · 12 → 0,12 · 1250 → 12,50. O modelo (formControlName ou ngModel) recebe um número
 * (12.5) ou null quando o campo fica vazio.
 *
 * Uso: `<input campoMoeda class="formControl" formControlName="preco" />` (sem type="number").
 */
@Directive({
  selector: 'input[campoMoeda]',
  host: { type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: '0,00' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CampoMoedaDirective), multi: true }],
})
export class CampoMoedaDirective implements ControlValueAccessor {
  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private digitos = '';
  private onChange: (valor: number | null) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(valor: number | string | null | undefined): void {
    const numero = valor === null || valor === undefined || valor === '' ? null : Number(valor);
    this.digitos = numero === null || Number.isNaN(numero) ? '' : String(Math.round(Math.abs(numero) * 100));
    this.mostrar();
  }

  registerOnChange(fn: (valor: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(desabilitado: boolean): void {
    this.el.disabled = desabilitado;
  }

  /** Backspace/Delete apagam o último dígito (ou tudo, se o texto estiver selecionado). */
  @HostListener('keydown', ['$event'])
  aoTeclar(evento: KeyboardEvent): void {
    if (evento.key !== 'Backspace' && evento.key !== 'Delete') return;
    evento.preventDefault();
    const tudoSelecionado = this.el.selectionStart === 0 && this.el.selectionEnd === this.el.value.length && this.el.value.length > 0;
    this.digitos = tudoSelecionado ? '' : this.digitos.slice(0, -1);
    this.atualizar();
  }

  /** Digitação, colar e preenchimento automático: usa só os dígitos e reformata. */
  @HostListener('input')
  aoDigitar(): void {
    this.digitos = this.el.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DIGITOS);
    this.atualizar();
  }

  @HostListener('blur')
  aoSair(): void {
    this.onTouched();
  }

  private atualizar(): void {
    this.mostrar();
    this.onChange(this.digitos ? Number(this.digitos) / 100 : null);
  }

  private mostrar(): void {
    this.el.value = this.digitos ? formato.format(Number(this.digitos) / 100) : '';
    // Cursor sempre no fim: os dígitos entram pela direita.
    if (this.el.ownerDocument?.activeElement === this.el) {
      const fim = this.el.value.length;
      this.el.setSelectionRange(fim, fim);
    }
  }
}
