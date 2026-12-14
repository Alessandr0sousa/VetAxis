import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FICHA } from '@features/internacoes';
import { VeterinarioModel } from '../../models/veterinario-model';

const normalizar = (v: unknown) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/**
 * Relatório de internamento (nova evolução), no formato da ficha de monitoramento:
 * listas de sugestões (datalist), radio buttons e seções condicionais (exames só com
 * solicitação = Sim, conversa só com visita = Sim, aspecto só com urina/fezes presentes).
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
  /** Sugestões para "qual alimento" (o campo é livre). */
  readonly alimentosSugeridos = ["Recovery", "AIG", "Ração gastrointestinal", "Ração renal", "Ração hipoalergênica", "Frango cozido"];

  /** Texto do campo de veterinário (o formulário guarda o id). */
  readonly textoVeterinario = signal('');

  constructor() {
    // Mantém o nome exibido em dia com o id do formulário (abertura, escala, lista carregada).
    effect((onCleanup) => {
      const controle = this.form().get('veterinarioId');
      const vets = this.veterinarios();
      if (!controle) return;
      const sincronizar = (id: unknown) =>
        this.textoVeterinario.set(vets.find((v) => Number(v.id) === Number(id))?.nome ?? '');
      sincronizar(controle.value);
      const sub = controle.valueChanges.subscribe(sincronizar);
      onCleanup(() => sub.unsubscribe());
    });
  }

  escolherVeterinario(texto: string): void {
    this.textoVeterinario.set(texto);
    const controle = this.form().get('veterinarioId');
    if (!controle) return;
    const vet = this.veterinarios().find((v) => normalizar(v.nome) === normalizar(texto));
    controle.setValue(vet ? vet.id : null, { emitEvent: false });
    controle.markAsDirty();
  }

  tocar(campo: string): void {
    this.form().get(campo)?.markAsTouched();
  }

  valor(campo: string): unknown {
    return this.form().get(campo)?.value;
  }

  /** Campo inválido depois de tentar salvar (ou de sair dele). */
  invalido(campo: string): boolean {
    const c = this.form().get(campo);
    return !!c && c.invalid && c.touched;
  }

  /** Texto fora da lista de sugestões. */
  foraDaLista(campo: string): boolean {
    const c = this.form().get(campo);
    return !!c && c.touched && !!c.errors?.['opcao'];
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
