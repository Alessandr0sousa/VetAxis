import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FICHA } from '@features/internacoes';
import { VeterinarioModel } from '../../models/veterinario-model';

/**
 * Relatório de internamento (nova evolução), no formato do formulário de monitoramento:
 * opções fixas, exames por categoria e seções condicionais (exames só com solicitação = Sim,
 * PCR realizado só com PCR = Sim, aspecto só com urina/fezes presentes).
 */
@Component({
  selector: 'app-internacao-modal-evolucao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './internacao-modal-evolucao.html',
  styleUrl: './internacao-modal-evolucao.scss',
})
export class InternacaoModalEvolucao {
  readonly aberto = input.required<boolean>();
  readonly form = input.required<FormGroup>();
  readonly veterinarios = input.required<VeterinarioModel[]>();

  readonly fechar = output<void>();
  readonly salvar = output<void>();

  readonly ficha = FICHA;

  valor(campo: string): unknown {
    return this.form().get(campo)?.value;
  }

  /** Campo obrigatório não preenchido depois de tentar salvar. */
  invalido(campo: string): boolean {
    const c = this.form().get(campo);
    return !!c && c.invalid && c.touched;
  }

  marcado(campo: string, valor: string): boolean {
    const atual = this.valor(campo);
    return Array.isArray(atual) && atual.includes(valor);
  }

  /** Marca/desmarca um item de múltipla escolha. */
  alternar(campo: string, valor: string): void {
    const c = this.form().get(campo);
    if (!c) return;
    const atual: string[] = Array.isArray(c.value) ? c.value : [];
    c.setValue(atual.includes(valor) ? atual.filter((v) => v !== valor) : [...atual, valor]);
    c.markAsTouched();
  }

  onFechar(): void {
    this.fechar.emit();
  }

  onSalvar(): void {
    this.salvar.emit();
  }
}
