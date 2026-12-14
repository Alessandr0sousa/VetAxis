import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DocumentoPet, DocumentoPetPayload, DocumentoPetService, ModeloDocumento, ModeloReceita, TipoDocumentoPet } from '@features/pets';
import { VeterinarioService } from '@features/veterinarios';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';

interface Rascunho {
  id: number | null;
  tipo: TipoDocumentoPet;
  modelo: ModeloReceita;
  /** Controlada: número já dado (na edição) e MAPA. */
  sequencia: number | null;
  ano: number | null;
  mapa: string;
  titulo: string;
  /** aaaa-mm-dd (input date) */
  data: string;
  veterinarioId: number | null;
  conteudo: string;
  /** Termo novo: texto do modelo (com os campos) e o último texto preenchido automaticamente. */
  modeloConteudo?: string;
  textoGerado?: string;
}

/** Sugestões de título da solicitação (o campo é livre). */
const TITULOS_SOLICITACAO = ['Exames laboratoriais', 'Exames de imagem', 'Cirurgia', 'Internação', 'Encaminhamento', 'Procedimento'];

/**
 * Receituários e solicitações (exames ou outros procedimentos) da ficha do paciente, com ou sem
 * atendimento. O PDF sai com o timbre da clínica (logo, dados e assinatura do veterinário).
 */
@Component({
  selector: 'app-pet-documentos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './pet-documentos.html',
  styleUrl: './pet-documentos.scss',
})
export class PetDocumentos {
  readonly petId = input.required<number>();
  /** Na consulta: o atendimento de origem, o veterinário dela e a prescrição já digitada. */
  readonly agendamentoId = input<number | null>(null);
  readonly veterinarioId = input<number | null>(null);
  /** Lê a prescrição da consulta no momento do clique (o receituário já abre com ela). */
  readonly lerPrescricao = input<(() => string | null | undefined) | null>(null);
  /** Lista atualizada (a ficha mostra os documentos também em Anexos). */
  readonly alterados = output<DocumentoPet[]>();

  private readonly service = inject(DocumentoPetService);
  private readonly veterinarioService = inject(VeterinarioService);
  private readonly perfil = inject(UserProfileService);
  private readonly alert = inject(AlertService);

  readonly titulosSolicitacao = TITULOS_SOLICITACAO;
  readonly exemploReceita = 'Ex.:\n1) Amoxicilina 250 mg — 1 comprimido a cada 12 h, por 7 dias.\n2) ...';
  readonly exemploSolicitacao = 'Ex.:\nHemograma completo\nBioquímico (ALT, FA, ureia, creatinina)\nUltrassonografia abdominal';
  readonly documentos = signal<DocumentoPet[]>([]);
  readonly carregando = signal(true);
  readonly rascunho = signal<Rascunho | null>(null);
  readonly salvando = signal(false);
  readonly veterinarios = signal<{ id: number; nome: string }[]>([]);
  /** Tentou salvar sem escolher o veterinário (destaca o campo). */
  readonly faltaVeterinario = signal(false);
  /** Próxima numeração da receita controlada (para os documentos novos). */
  readonly proxima = signal<{ sequencia: number; ano: number; mapa: string | null } | null>(null);
  /** Documentos feitos neste atendimento (só na consulta). */
  readonly doAtendimento = computed(() => {
    const id = this.agendamentoId();
    return id ? this.documentos().filter((d) => d.agendamentoId === id) : [];
  });

  /** Escrevem: ADMIN e veterinário (o autônomo também); a atendente só imprime. */
  readonly podeEscrever = this.perfil.possuiPerfil(['ADMIN_SISTEMA', 'ADMIN', 'VETERINARIO']);
  readonly autonomo = !!this.perfil.getUserProfile()?.autonomo;

  constructor() {
    effect(() => this.carregar(this.petId()));
    effect(() => this.alterados.emit(this.documentos()));
  }

  carregar(petId = this.petId()): void {
    this.carregando.set(true);
    this.service.listar(petId).subscribe({
      next: (lista) => {
        this.documentos.set(lista ?? []);
        this.carregando.set(false);
      },
      error: () => {
        this.documentos.set([]);
        this.carregando.set(false);
      },
    });
  }

  novo(tipo: TipoDocumentoPet): void {
    this.faltaVeterinario.set(false);
    this.carregarVeterinarios();
    this.rascunho.set({
      id: null,
      tipo,
      modelo: 'COMUM',
      sequencia: null,
      ano: null,
      mapa: '',
      titulo: '',
      data: new Date().toISOString().slice(0, 10),
      veterinarioId: this.veterinarioId() ?? this.perfil.getUserProfile()?.veterinarioId ?? null,
      // Na consulta, o receituário já vem com a prescrição digitada
      conteudo: tipo === 'RECEITUARIO' ? String(this.lerPrescricao()?.() ?? '').trim() : '',
    });
  }

  /** Termo ou declaração a partir de um modelo: abre com o texto já preenchido com os dados do paciente. */
  novoTermo(modelo: ModeloDocumento): void {
    this.faltaVeterinario.set(false);
    this.carregarVeterinarios();
    const veterinarioId = this.veterinarioId() ?? this.perfil.getUserProfile()?.veterinarioId ?? null;
    const data = new Date().toISOString().slice(0, 10);
    this.service.preencher(this.petId(), modelo.conteudo, this.autonomo ? null : veterinarioId, data).subscribe({
      next: ({ conteudo }) =>
        this.rascunho.set({
          id: null, tipo: 'TERMO', modelo: 'COMUM', sequencia: null, ano: null, mapa: '',
          titulo: modelo.nome, data, veterinarioId, conteudo,
          modeloConteudo: modelo.conteudo, textoGerado: conteudo,
        }),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível preencher o documento.'),
    });
  }

  editar(d: DocumentoPet): void {
    this.faltaVeterinario.set(false);
    this.carregarVeterinarios();
    const [dia, mes, ano] = d.data.split('/');
    this.rascunho.set({
      id: d.id,
      tipo: d.tipo,
      modelo: d.modelo ?? 'COMUM',
      sequencia: d.sequencia,
      ano: d.ano,
      mapa: d.mapa ?? '',
      titulo: d.titulo ?? '',
      data: ano ? `${ano}-${mes}-${dia}` : '',
      veterinarioId: d.veterinarioId,
      conteudo: d.conteudo,
    });
  }

  fechar(): void {
    if (!this.salvando()) this.rascunho.set(null);
  }

  /** Salva e, se pedido, já abre o PDF. */
  salvar(abrirPdf: boolean): void {
    const r = this.rascunho();
    if (!r) return;
    if (!r.conteudo.trim()) {
      this.alert.warning(r.tipo === 'RECEITUARIO' ? 'Escreva a prescrição.' : r.tipo === 'TERMO' ? 'Escreva o texto do documento.' : 'Descreva o que está sendo solicitado.');
      return;
    }
    if (!this.autonomo && !r.veterinarioId && r.tipo !== 'TERMO') {
      this.faltaVeterinario.set(true);
      this.alert.warning('Selecione o veterinário que assina o documento.');
      return;
    }
    // Abre a aba antes da resposta para o navegador não bloquear
    const janela = abrirPdf ? window.open('', '_blank') : null;
    const dados = this.payload(r);
    this.salvando.set(true);
    const requisicao = r.id ? this.service.atualizar(r.id, dados) : this.service.criar(this.petId(), dados);
    requisicao.subscribe({
      next: (salvo) => {
        this.salvando.set(false);
        this.rascunho.set(null);
        this.carregar();
        this.alert.success(salvo.tipo === 'TERMO' ? 'Documento salvo na ficha.' : `${salvo.tipoRotulo} salvo.`.replace('Solicitação salvo', 'Solicitação salva'));
        if (abrirPdf) this.verPdf(salvo, janela);
      },
      error: (err) => {
        janela?.close();
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível salvar o documento.');
      },
    });
  }

  /** Abre o PDF numa nova aba (ou baixa, se o navegador bloquear a aba). */
  verPdf(d: DocumentoPet, janelaAberta: Window | null = null): void {
    const janela = janelaAberta ?? window.open('', '_blank');
    this.service.pdf(d.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        if (janela) {
          janela.location.href = url;
        } else {
          const a = document.createElement('a');
          a.href = url;
          a.download = `${d.tipo === 'RECEITUARIO' ? 'receituario' : d.tipo === 'SOLICITACAO' ? 'solicitacao' : 'documento'}-${d.data.replaceAll('/', '-')}.pdf`;
          a.click();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      error: (err) => {
        janela?.close();
        this.alert.error(err?.error?.message ?? 'Não foi possível gerar o PDF.');
      },
    });
  }

  async excluir(d: DocumentoPet): Promise<void> {
    const ok = await this.alert.confirm(`Excluir ${d.tipoRotulo.toLowerCase()} de ${d.data}?`, 'Excluir documento');
    if (!ok) return;
    this.service.excluir(d.id).subscribe({
      next: () => {
        this.documentos.update((lista) => lista.filter((x) => x.id !== d.id));
        this.alert.success('Documento excluído.');
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível excluir o documento.'),
    });
  }

  /** Controlada: busca a próxima sequência e sugere o último MAPA usado. */
  escolherModelo(modelo: ModeloReceita): void {
    this.atualizar('modelo', modelo);
    if (modelo !== 'CONTROLADA') return;
    this.service.proximaControlada().subscribe({
      next: (p) => {
        this.proxima.set(p);
        this.rascunho.update((r) => (r && !r.mapa && p.mapa ? { ...r, mapa: p.mapa } : r));
      },
      error: () => this.proxima.set(null),
    });
  }

  private payload(r: Rascunho): DocumentoPetPayload {
    return {
      tipo: r.tipo,
      modelo: r.tipo === 'RECEITUARIO' ? r.modelo : null,
      mapa: r.tipo === 'RECEITUARIO' && r.modelo === 'CONTROLADA' ? r.mapa.trim() || null : null,
      agendamentoId: r.id ? undefined : this.agendamentoId(),
      titulo: r.titulo.trim() || null,
      conteudo: r.conteudo,
      data: r.data || null,
      veterinarioId: this.autonomo ? null : r.veterinarioId,
    };
  }

  /** Imprimir sem salvar (o documento não fica na ficha). */
  imprimirSemSalvar(): void {
    const r = this.rascunho();
    if (!r || !r.conteudo.trim()) return;
    const janela = window.open('', '_blank');
    this.service.previa(this.petId(), this.payload(r)).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        if (janela) {
          janela.location.href = url;
        } else {
          const a = document.createElement('a');
          a.href = url;
          a.download = `${r.titulo || 'documento'}.pdf`;
          a.click();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      error: (err) => {
        janela?.close();
        this.alert.error(err?.error?.message ?? 'Não foi possível gerar o PDF.');
      },
    });
  }

  atualizar<K extends keyof Rascunho>(campo: K, valor: Rascunho[K]): void {
    if (campo === 'veterinarioId' && valor) this.faltaVeterinario.set(false);
    this.rascunho.update((r) => (r ? { ...r, [campo]: valor } : r));
    if (campo === 'veterinarioId' || campo === 'data') void this.repreencherTermo();
  }

  /**
   * Termo novo: ao escolher o veterinário (ou a data), preenche de novo o texto do modelo com ele.
   * Se o texto já foi alterado à mão, pergunta antes de refazer.
   */
  private async repreencherTermo(): Promise<void> {
    const r = this.rascunho();
    if (!r || r.tipo !== 'TERMO' || r.id || !r.modeloConteudo) return;
    if (r.conteudo !== r.textoGerado) {
      const ok = await this.alert.confirm(
        'Atualizar o texto com o veterinário e a data escolhidos? As alterações feitas no texto serão perdidas.',
        'Atualizar documento',
      );
      if (!ok) return;
    }
    const vetId = this.autonomo ? null : r.veterinarioId;
    this.service.preencher(this.petId(), r.modeloConteudo, vetId, r.data || null).subscribe({
      next: ({ conteudo }) =>
        this.rascunho.update((atual) =>
          atual && atual.modeloConteudo === r.modeloConteudo && !atual.id ? { ...atual, conteudo, textoGerado: conteudo } : atual,
        ),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível preencher o documento.'),
    });
  }


  private carregarVeterinarios(): void {
    if (this.autonomo || this.veterinarios().length) return;
    this.veterinarioService.listar(0, 200).subscribe({
      next: (page) =>
        this.veterinarios.set(
          (page.content ?? []).filter((v) => v.id).map((v) => ({ id: v.id!, nome: v.nome ?? '' })),
        ),
      error: () => this.veterinarios.set([]),
    });
  }
}
