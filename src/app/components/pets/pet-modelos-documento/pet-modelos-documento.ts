import { ChangeDetectionStrategy, Component, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DocumentoPetService, ModeloDocumento } from '@features/pets';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';

interface Edicao {
  /** Modelo editado (null = novo modelo da clínica). */
  origem: ModeloDocumento | null;
  nome: string;
  conteudo: string;
}

/**
 * Aba Documentos da ficha do paciente: termos padrão (internação, anestesia, evasão...) e os
 * modelos da clínica. Gerar abre o documento já preenchido com os dados do paciente, para
 * imprimir e/ou salvar na ficha. ADMIN e autônomo criam modelos e editam os existentes.
 */
@Component({
  selector: 'app-pet-modelos-documento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './pet-modelos-documento.html',
  styleUrl: './pet-modelos-documento.scss',
})
export class PetModelosDocumento {
  private readonly service = inject(DocumentoPetService);
  private readonly perfil = inject(UserProfileService);
  private readonly alert = inject(AlertService);

  /** Gera um documento do modelo para o paciente (o bloco de documentos abre o formulário). */
  readonly gerar = output<ModeloDocumento>();

  readonly modelos = signal<ModeloDocumento[]>([]);
  readonly carregando = signal(true);
  readonly campos = signal<{ campo: string; descricao: string }[]>([]);
  readonly edicao = signal<Edicao | null>(null);
  readonly salvando = signal(false);
  private readonly texto = viewChild<ElementRef<HTMLTextAreaElement>>('texto');

  /** Geram documentos: toda a equipe (a atendente também, para os termos de admissão etc.). */
  readonly podeGerar = this.perfil.possuiPerfil(['ADMIN_SISTEMA', 'ADMIN', 'VETERINARIO', 'ATENDENTE']);
  /** Mantêm os modelos: ADMIN da clínica e o veterinário autônomo. */
  readonly podeGerenciar = this.perfil.possuiPerfil(['ADMIN_SISTEMA', 'ADMIN']) || !!this.perfil.getUserProfile()?.autonomo;

  constructor() {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.service.modelos().subscribe({
      next: (lista) => {
        this.modelos.set(lista ?? []);
        this.carregando.set(false);
      },
      error: () => {
        this.modelos.set([]);
        this.carregando.set(false);
      },
    });
  }

  rotulo(m: ModeloDocumento): string {
    return m.padrao ? 'Padrão' : m.personalizado ? 'Personalizado' : 'Da clínica';
  }

  novo(): void {
    this.abrirEdicao({ origem: null, nome: '', conteudo: '' });
  }

  editar(m: ModeloDocumento): void {
    this.abrirEdicao({ origem: m, nome: m.nome, conteudo: m.conteudo });
  }

  private abrirEdicao(e: Edicao): void {
    this.edicao.set(e);
    if (!this.campos().length) {
      this.service.camposDosModelos().subscribe({
        next: (c) => this.campos.set(Object.entries(c ?? {}).map(([campo, descricao]) => ({ campo, descricao }))),
        error: () => this.campos.set([]),
      });
    }
  }

  fechar(): void {
    if (!this.salvando()) this.edicao.set(null);
  }

  atualizar(campo: 'nome' | 'conteudo', valor: string): void {
    this.edicao.update((e) => (e ? { ...e, [campo]: valor } : e));
  }

  /** Insere {{campo}} na posição do cursor do texto. */
  inserirCampo(campo: string): void {
    const area = this.texto()?.nativeElement;
    const e = this.edicao();
    if (!e) return;
    const marcador = `{{${campo}}}`;
    const inicio = area?.selectionStart ?? e.conteudo.length;
    const fim = area?.selectionEnd ?? inicio;
    const conteudo = e.conteudo.slice(0, inicio) + marcador + e.conteudo.slice(fim);
    this.atualizar('conteudo', conteudo);
    setTimeout(() => {
      area?.focus();
      area?.setSelectionRange(inicio + marcador.length, inicio + marcador.length);
    });
  }

  salvar(): void {
    const e = this.edicao();
    if (!e) return;
    const dados = { nome: e.nome.trim(), conteudo: e.conteudo };
    if (dados.nome.length < 3 || !dados.conteudo.trim()) {
      this.alert.warning('Preencha o nome (mínimo 3 letras) e o texto do modelo.');
      return;
    }
    this.salvando.set(true);
    const req = e.origem ? this.service.salvarModelo(e.origem, dados) : this.service.criarModelo(dados);
    req.subscribe({
      next: () => {
        this.salvando.set(false);
        this.edicao.set(null);
        this.alert.success('Modelo salvo.');
        this.carregar();
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível salvar o modelo.');
      },
    });
  }

  /** Modelo da clínica: exclui. Termo personalizado: volta ao texto padrão. */
  async excluir(m: ModeloDocumento): Promise<void> {
    if (!m.id) return;
    const ok = await this.alert.confirm(
      m.personalizado ? `Voltar "${m.nome}" para o texto padrão? A personalização será perdida.` : `Excluir o modelo "${m.nome}"?`,
      m.personalizado ? 'Restaurar padrão' : 'Excluir modelo',
    );
    if (!ok) return;
    this.service.excluirModelo(m.id).subscribe({
      next: () => {
        this.alert.success(m.personalizado ? 'Texto padrão restaurado.' : 'Modelo excluído.');
        this.carregar();
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível excluir o modelo.'),
    });
  }
}
