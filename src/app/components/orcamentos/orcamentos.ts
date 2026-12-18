import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { dataBR, hojeISO, reais, somarDias } from '@features/financeiro';
import {
  AprovacaoPayload, ItemOrcamento, Orcamento, OrcamentoPayload, OrcamentoResumo, OrcamentoService, ROTULO_STATUS_ORCAMENTO,
  StatusOrcamento, TIPOS_AGENDAMENTO_ORCAMENTO, TipoAgendamentoOrcamento, TipoItemOrcamento,
} from '@features/orcamentos';
import { DisponibilidadeService } from '@features/agendamentos';
import { ClientesService } from '@features/clientes';
import { PetService } from '@features/pets';
import { VeterinarioService } from '@features/veterinarios';
import { ServicoModel, ServicoService } from '@features/servicos';
import { EstoqueService, ItemEstoque } from '@features/estoque';
import { RecursosDoPlanoService } from '@features/planos';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { abrirWhatsapp } from '@shared/utils';
import { CampoMoedaDirective } from '@shared/directives';
import { Cliente } from '../models/cliente';
import { Pet } from '../models/pet';
import { VeterinarioModel } from '../models/veterinario-model';
import { EscolhaHorario } from '../shared/escolha-horario/escolha-horario';

/** Filtro de situação da lista, em botões com a contagem (como em Faturamento). PENDENTE = abertos, enviados e expirados. */
const SITUACOES = [
  { status: 'PENDENTE', rotulo: 'Aguardando resposta', icone: 'fa-solid fa-hourglass-half', classe: 'situacao-receber' },
  { status: 'ABERTO', rotulo: 'Abertos', icone: 'fa-regular fa-file-lines', classe: 'situacao-aberto' },
  { status: 'ENVIADO', rotulo: 'Enviados', icone: 'fa-solid fa-paper-plane', classe: 'situacao-receber' },
  { status: 'APROVADO', rotulo: 'Aprovados', icone: 'fa-solid fa-circle-check', classe: 'situacao-paga' },
  { status: 'RECUSADO', rotulo: 'Recusados', icone: 'fa-solid fa-ban', classe: 'situacao-cancelada' },
  { status: 'EXPIRADO', rotulo: 'Expirados', icone: 'fa-regular fa-calendar-xmark', classe: 'situacao-expirado' },
  { status: '', rotulo: 'Todos', icone: 'fa-solid fa-list', classe: 'situacao-todas' },
];

/** Validade padrão de um orçamento novo (dias). */
const VALIDADE_DIAS = 15;

interface Edicao {
  id: number | null;
  numero: string | null;
  cadastrado: boolean;
  clienteId: number | null;
  petId: number | null;
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail: string;
  petNome: string;
  veterinarioId: number | null;
  data: string;
  validade: string;
  observacoes: string;
  desconto: number;
  acrescimo: number;
  itens: ItemOrcamento[];
}

interface Aprovacao {
  orcamento: Orcamento;
  tipoAgendamento: TipoAgendamentoOrcamento;
  servicoId: number | null;
  clienteId: number | null;
  petId: number | null;
  veterinarioId: number | null;
  dia: string;
  horario: string;
  /** null = duração padrão do serviço ou da clínica. */
  duracao: number | null;
  descricao: string;
  observacoes: string;
  gerarConta: boolean;
}

interface EnvioEmail {
  orcamento: OrcamentoResumo;
  email: string;
  mensagem: string;
}

/** Item do catálogo ou do estoque que pode entrar no orçamento. */
interface Opcao {
  chave: string;
  tipo: TipoItemOrcamento;
  id: number;
  nome: string;
  detalhe: string;
  preco: number | null;
}

/**
 * Orçamentos: toda a equipe cria, envia (PDF por e-mail ou link pelo WhatsApp), aprova e recusa.
 * Aprovado, vira agendamento (e conta a receber nos planos com financeiro); o estoque só é baixado
 * quando esse atendimento é executado. No Freemium, até 5 orçamentos por mês.
 */
@Component({
  selector: 'app-orcamentos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, CampoMoedaDirective, EscolhaHorario],
  templateUrl: './orcamentos.html',
  styleUrls: ['../financeiro/faturamento/faturamento.scss', './orcamentos.scss'],
})
export class Orcamentos implements OnInit {
  private readonly service = inject(OrcamentoService);
  private readonly alert = inject(AlertService);
  private readonly clientesService = inject(ClientesService);
  private readonly disponibilidade = inject(DisponibilidadeService);
  private readonly escolhaHorario = viewChild(EscolhaHorario);
  private readonly petService = inject(PetService);
  private readonly veterinarioService = inject(VeterinarioService);
  private readonly servicoService = inject(ServicoService);
  private readonly estoqueService = inject(EstoqueService);
  private readonly recursosDoPlano = inject(RecursosDoPlanoService);
  private readonly perfil = inject(UserProfileService);

  readonly reais = reais;
  readonly dataBR = dataBR;
  readonly gestor = this.perfil.possuiPerfil(['ADMIN', 'ADMIN_SISTEMA']);
  readonly autonomo = this.perfil.ehAutonomo();
  readonly veterinarioAutonomo = this.perfil.getUserProfile()?.veterinarioId ?? null;
  readonly recursos = this.recursosDoPlano.recursos;
  readonly podeCompartilhar = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function';

  // ---- Lista
  readonly situacoes = SITUACOES;
  readonly filtroStatus = signal('PENDENTE');
  /** Orçamentos por situação, com a busca e o período atuais (null enquanto não carrega). */
  readonly contagens = signal<Record<string, number> | null>(null);
  private contando?: Subscription;
  readonly busca = signal('');
  readonly de = signal('');
  readonly ate = signal('');
  readonly orcamentos = signal<OrcamentoResumo[]>([]);
  readonly pagina = signal(0);
  readonly totalPaginas = signal(0);
  readonly total = signal(0);
  readonly carregando = signal(false);

  // ---- Cadastros auxiliares (carregados ao abrir o formulário)
  readonly clientes = signal<Cliente[]>([]);
  readonly pets = signal<Pet[]>([]);
  readonly veterinarios = signal<VeterinarioModel[]>([]);
  readonly opcoes = signal<Opcao[]>([]);
  private auxiliaresCarregados = false;

  // ---- Diálogos
  readonly edicao = signal<Edicao | null>(null);
  readonly detalhe = signal<Orcamento | null>(null);
  readonly aprovacao = signal<Aprovacao | null>(null);
  readonly envioEmail = signal<EnvioEmail | null>(null);
  readonly salvando = signal(false);

  /** Inclusão de item no formulário. */
  readonly filtroItem = signal('');
  readonly opcaoEscolhida = signal('');

  readonly opcoesFiltradas = computed(() => {
    const termo = normalizar(this.filtroItem());
    const lista = this.opcoes();
    return termo ? lista.filter((o) => normalizar(`${o.nome} ${o.detalhe}`).includes(termo)) : lista;
  });

  readonly subtotalEdicao = computed(() => {
    const e = this.edicao();
    return e ? e.itens.reduce((s, i) => s + this.totalItem(i), 0) : 0;
  });

  readonly tiposAgendamento = computed(() => TIPOS_AGENDAMENTO_ORCAMENTO.filter((t) =>
    (t.valor !== 'CIRURGIA' || !this.autonomo) && (t.valor !== 'EXAME' || this.recursos().exames)));

  readonly servicosAtivos = computed(() => this.opcoes().filter((o) => o.tipo === 'SERVICO'));

  ngOnInit(): void {
    this.recursosDoPlano.carregar().subscribe();
    this.carregar();
  }

  rotuloStatus(s: StatusOrcamento): string {
    return ROTULO_STATUS_ORCAMENTO[s];
  }

  pendente(o: OrcamentoResumo): boolean {
    return o.status === 'ABERTO' || o.status === 'ENVIADO' || o.status === 'EXPIRADO';
  }

  // ======================= Lista =======================
  filtrarSituacao(status: string): void {
    this.filtroStatus.set(status);
    this.carregar();
  }

  /** Total de cada situação para os botões do filtro; se falhar, eles ficam sem o número. */
  private contarSituacoes(): void {
    const filtros = { busca: this.busca(), de: this.de(), ate: this.ate() };
    this.contando?.unsubscribe();
    this.contando = forkJoin(SITUACOES.map((s) => this.service.listar({ ...filtros, status: s.status }, 0, 1))).subscribe({
      next: (paginas) => this.contagens.set(Object.fromEntries(SITUACOES.map((s, i) => [s.status, paginas[i].totalElements]))),
      error: () => this.contagens.set(null),
    });
  }

  carregar(pagina = 0): void {
    this.contarSituacoes();
    this.carregando.set(true);
    this.service.listar({ status: this.filtroStatus(), busca: this.busca(), de: this.de(), ate: this.ate() }, pagina).subscribe({
      next: (p) => {
        this.orcamentos.set(p.content);
        this.pagina.set(p.number);
        this.totalPaginas.set(p.totalPages);
        this.total.set(p.totalElements);
        this.carregando.set(false);
      },
      error: (err) => {
        this.carregando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível carregar os orçamentos.');
      },
    });
  }

  abrir(o: OrcamentoResumo): void {
    this.service.buscar(o.id).subscribe({
      next: (orc) => this.detalhe.set(orc),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível abrir o orçamento.'),
    });
  }

  // ======================= Formulário =======================
  novo(): void {
    this.carregarAuxiliares();
    const hoje = hojeISO();
    this.limparInclusao();
    this.edicao.set({
      id: null, numero: null, cadastrado: true, clienteId: null, petId: null, clienteNome: '', clienteTelefone: '', clienteEmail: '',
      petNome: '', veterinarioId: null, data: hoje, validade: somarDias(hoje, VALIDADE_DIAS), observacoes: '', desconto: 0, acrescimo: 0, itens: [],
    });
  }

  editar(o: Orcamento): void {
    this.carregarAuxiliares();
    this.limparInclusao();
    this.detalhe.set(null);
    this.edicao.set({
      id: o.id, numero: o.numeroFormatado, cadastrado: o.clienteCadastrado || !o.clienteNome, clienteId: o.clienteId, petId: o.petId,
      clienteNome: o.clienteCadastrado ? '' : o.clienteNome ?? '', clienteTelefone: o.clienteTelefone ?? '', clienteEmail: o.clienteEmail ?? '',
      petNome: o.petId ? '' : o.petNome ?? '', veterinarioId: o.veterinarioId, data: o.data, validade: o.validade,
      observacoes: o.observacoes ?? '', desconto: o.desconto, acrescimo: o.acrescimo, itens: o.itens.map((i) => ({ ...i })),
    });
  }

  petsDoCliente(clienteId: number | null): Pet[] {
    return clienteId ? this.pets().filter((p) => Number(p.clienteId) === Number(clienteId)) : [];
  }

  escolherCliente(e: Edicao, clienteId: number | null): void {
    const cliente = this.clientes().find((c) => c.id === Number(clienteId));
    const pets = this.petsDoCliente(clienteId);
    this.edicao.set({
      ...e,
      clienteId: clienteId ? Number(clienteId) : null,
      petId: pets.length === 1 ? Number(pets[0].id) : null,
      clienteTelefone: cliente?.telefone ?? '',
      clienteEmail: cliente?.email ?? '',
    });
  }

  alternarCadastro(e: Edicao, cadastrado: boolean): void {
    this.edicao.set({ ...e, cadastrado, clienteId: null, petId: null, clienteNome: '', petNome: '', clienteTelefone: '', clienteEmail: '' });
  }

  incluirItem(): void {
    const e = this.edicao();
    const opcao = this.opcoes().find((o) => o.chave === this.opcaoEscolhida());
    if (!e || !opcao) return;
    const existente = e.itens.find((i) => i.tipo === opcao.tipo && (opcao.tipo === 'SERVICO' ? i.servicoId : i.estoqueItemId) === opcao.id);
    if (existente) {
      existente.quantidade = (Number(existente.quantidade) || 0) + 1;
      this.atualizarEdicao();
    } else {
      this.edicao.set({
        ...e,
        itens: [...e.itens, {
          tipo: opcao.tipo, servicoId: opcao.tipo === 'SERVICO' ? opcao.id : null, estoqueItemId: opcao.tipo === 'ESTOQUE' ? opcao.id : null,
          descricao: opcao.tipo === 'ESTOQUE' && opcao.detalhe ? `${opcao.nome} (${opcao.detalhe})` : opcao.nome,
          quantidade: 1, valorUnitario: opcao.preco ?? 0,
        }],
      });
      if (opcao.preco === null) this.alert.warning(`${opcao.nome} não tem preço de venda no estoque: informe o valor.`);
    }
    this.limparInclusao();
  }

  removerItem(item: ItemOrcamento): void {
    this.edicao.update((e) => (e ? { ...e, itens: e.itens.filter((i) => i !== item) } : e));
  }

  totalItem(i: ItemOrcamento): number {
    return Math.round((Number(i.quantidade) || 0) * (Number(i.valorUnitario) || 0) * 100) / 100;
  }

  totalEdicao(e: Edicao): number {
    return Math.round((this.subtotalEdicao() - (Number(e.desconto) || 0) + (Number(e.acrescimo) || 0)) * 100) / 100;
  }

  atualizarEdicao(): void {
    this.edicao.update((e) => (e ? { ...e, itens: [...e.itens] } : e));
  }

  salvar(): void {
    const e = this.edicao();
    if (!e) return;
    if (!e.itens.length) {
      this.alert.warning('Inclua ao menos um serviço ou item do estoque.');
      return;
    }
    if (e.itens.some((i) => !i.descricao.trim() || !(Number(i.quantidade) > 0))) {
      this.alert.warning('Cada item precisa de descrição e quantidade.');
      return;
    }
    if (!e.data || !e.validade || e.validade < e.data) {
      this.alert.warning('Informe a data e uma validade igual ou posterior a ela.');
      return;
    }
    const texto = (v: string) => (v.trim() ? v.trim() : null);
    const payload: OrcamentoPayload = {
      clienteId: e.cadastrado ? e.clienteId : null,
      petId: e.cadastrado ? e.petId : null,
      clienteNome: e.cadastrado ? null : texto(e.clienteNome),
      clienteTelefone: texto(e.clienteTelefone),
      clienteEmail: texto(e.clienteEmail),
      petNome: e.cadastrado ? null : texto(e.petNome),
      veterinarioId: this.autonomo ? null : e.veterinarioId,
      data: e.data,
      validade: e.validade,
      observacoes: texto(e.observacoes),
      desconto: Number(e.desconto) || 0,
      acrescimo: Number(e.acrescimo) || 0,
      itens: e.itens.map((i) => ({
        tipo: i.tipo, servicoId: i.servicoId, estoqueItemId: i.estoqueItemId, descricao: i.descricao.trim(),
        quantidade: Number(i.quantidade), valorUnitario: Number(i.valorUnitario) || 0,
      })),
    };
    this.salvando.set(true);
    this.service.salvar(e.id, payload).subscribe({
      next: (orc) => {
        this.salvando.set(false);
        this.edicao.set(null);
        this.alert.success(e.id ? 'Orçamento atualizado.' : `Orçamento nº ${orc.numeroFormatado} criado.`);
        this.detalhe.set(orc);
        this.carregar(this.pagina());
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível salvar o orçamento.');
      },
    });
  }

  // ======================= Documento e envio =======================
  /** Abre o PDF numa nova aba (a janela é aberta antes da resposta para não ser bloqueada). */
  verPdf(o: OrcamentoResumo): void {
    const janela = window.open('', '_blank');
    this.service.pdf(o.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        if (janela) {
          janela.location.href = url;
        } else {
          this.baixar(url, `orcamento-${o.numeroFormatado}.pdf`);
        }
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      error: (err) => {
        janela?.close();
        this.alert.error(err?.error?.message ?? 'Não foi possível gerar o PDF.');
      },
    });
  }

  baixarPdf(o: OrcamentoResumo): void {
    this.service.pdf(o.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        this.baixar(url, `orcamento-${o.numeroFormatado}.pdf`);
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível gerar o PDF.'),
    });
  }

  /** Compartilhamento do sistema (no celular, permite anexar o PDF direto no WhatsApp). */
  compartilhar(o: OrcamentoResumo): void {
    this.service.pdf(o.id).subscribe({
      next: async (blob) => {
        const arquivo = new File([blob], `orcamento-${o.numeroFormatado}.pdf`, { type: 'application/pdf' });
        if (!navigator.canShare?.({ files: [arquivo] })) {
          this.alert.warning('Este navegador não compartilha arquivos. Use o e-mail, o WhatsApp ou baixe o PDF.');
          return;
        }
        try {
          await navigator.share({ files: [arquivo], title: `Orçamento nº ${o.numeroFormatado}` });
        } catch {
          // compartilhamento cancelado
        }
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível gerar o PDF.'),
    });
  }

  abrirEmail(o: OrcamentoResumo): void {
    this.envioEmail.set({ orcamento: o, email: o.clienteEmail ?? '', mensagem: '' });
  }

  enviarEmail(): void {
    const envio = this.envioEmail();
    if (!envio) return;
    if (!/^\S+@\S+\.\S+$/.test(envio.email.trim())) {
      this.alert.warning('Informe um e-mail válido.');
      return;
    }
    this.salvando.set(true);
    this.service.enviarEmail(envio.orcamento.id, envio.email.trim(), envio.mensagem.trim() || null).subscribe({
      next: (orc) => {
        this.salvando.set(false);
        this.envioEmail.set(null);
        this.alert.success(`Orçamento enviado para ${envio.email.trim()}.`);
        if (this.detalhe()) this.detalhe.set(orc);
        this.carregar(this.pagina());
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível enviar o e-mail.');
      },
    });
  }

  /** Abre o WhatsApp com a mensagem e o link do PDF (sem telefone, o WhatsApp pede o contato). */
  whatsapp(o: OrcamentoResumo): void {
    abrirWhatsapp(this.service.whatsapp(o.id, null), {
      aoAbrir: () => {
        this.carregar(this.pagina());
        if (this.detalhe()?.id === o.id) this.service.buscar(o.id).subscribe((orc) => this.detalhe.set(orc));
      },
      aoFalhar: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível montar a mensagem do WhatsApp.'),
      semApp: this.whatsappWeb,
    });
  }

  /** WhatsApp Desktop não abriu e o navegador bloqueou a aba do WhatsApp Web: abre com um clique. */
  private readonly whatsappWeb = (web: string): void => {
    void this.alert.confirm('O WhatsApp não abriu neste computador. Abrir pelo WhatsApp Web?', 'WhatsApp').then((ok) => {
      if (ok) window.open(web, '_blank');
    });
  };

  // ======================= Decisão =======================
  abrirAprovacao(o: Orcamento): void {
    this.carregarAuxiliares();
    const primeiroServico = o.itens.find((i) => i.tipo === 'SERVICO')?.servicoId ?? null;
    this.detalhe.set(null);
    this.aprovacao.set({
      orcamento: o,
      tipoAgendamento: primeiroServico ? 'SERVICO' : 'CONSULTA',
      servicoId: primeiroServico,
      clienteId: o.clienteId,
      petId: o.petId,
      veterinarioId: o.veterinarioId,
      dia: somarDias(hojeISO(), 1),
      horario: '',
      duracao: null,
      descricao: '',
      observacoes: '',
      gerarConta: true,
    });
  }

  /** Outro dia ou veterinário: a lista de horários muda. */
  alterarAprovacao(dados: Partial<Aprovacao>): void {
    this.aprovacao.update((a) => (a ? { ...a, ...('dia' in dados || 'veterinarioId' in dados ? { horario: '' } : {}), ...dados } : a));
  }

  aprovar(confirmarEncaixe = false): void {
    const a = this.aprovacao();
    if (!a) return;
    if (!a.petId) {
      this.alert.warning('Escolha o pet do cadastro para agendar.');
      return;
    }
    if (!this.autonomo && !a.veterinarioId) {
      this.alert.warning('Escolha o veterinário do agendamento.');
      return;
    }
    if (a.tipoAgendamento === 'SERVICO' && !a.servicoId) {
      this.alert.warning('Escolha o serviço do agendamento.');
      return;
    }
    if (!a.dia || !a.horario) {
      this.alert.warning('Informe a data e o horário do agendamento.');
      return;
    }
    const payload: AprovacaoPayload = {
      tipoAgendamento: a.tipoAgendamento,
      servicoId: a.tipoAgendamento === 'SERVICO' ? a.servicoId : null,
      petId: a.petId,
      veterinarioId: this.autonomo ? null : a.veterinarioId,
      dia: a.dia,
      horario: a.horario,
      duracaoMinutos: a.duracao,
      confirmarEncaixe,
      descricao: a.descricao.trim() || null,
      observacoes: a.observacoes.trim() || null,
      gerarConta: this.recursos().financeiro && a.gerarConta,
    };
    this.salvando.set(true);
    this.service.aprovar(a.orcamento.id, payload).subscribe({
      next: (orc) => {
        this.salvando.set(false);
        this.aprovacao.set(null);
        this.alert.success(orc.contaReceberId ? 'Orçamento aprovado: agendamento e conta a receber criados.' : 'Orçamento aprovado e agendado.');
        this.detalhe.set(orc);
        this.carregar(this.pagina());
      },
      error: async (err) => {
        this.salvando.set(false);
        if (this.disponibilidade.horarioOcupado(err)) {
          this.escolhaHorario()?.recarregar();
          if (err.error.detalhes.permiteEncaixe) {
            if (await this.disponibilidade.confirmarEncaixe(err)) this.aprovar(true);
            return;
          }
        }
        this.alert.error(err?.error?.message ?? 'Não foi possível aprovar o orçamento.');
      },
    });
  }

  async recusar(o: Orcamento): Promise<void> {
    if (!(await this.alert.confirm(`Marcar o orçamento nº ${o.numeroFormatado} como recusado pelo cliente?`, 'Recusar orçamento'))) return;
    this.acao(this.service.recusar(o.id), 'Orçamento recusado.');
  }

  reabrir(o: Orcamento): void {
    this.acao(this.service.reabrir(o.id), 'Orçamento reaberto.');
  }

  duplicar(o: Orcamento): void {
    this.acao(this.service.duplicar(o.id), 'Orçamento duplicado.');
  }

  async excluir(o: Orcamento): Promise<void> {
    if (!(await this.alert.confirm(`Excluir o orçamento nº ${o.numeroFormatado}?`, 'Excluir orçamento'))) return;
    this.service.excluir(o.id).subscribe({
      next: () => {
        this.detalhe.set(null);
        this.alert.success('Orçamento excluído.');
        this.carregar(this.pagina());
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível excluir o orçamento.'),
    });
  }

  nomeTipoAgendamento(tipo: string): string {
    return TIPOS_AGENDAMENTO_ORCAMENTO.find((t) => t.valor === tipo)?.rotulo ?? tipo;
  }

  private acao(req: ReturnType<OrcamentoService['recusar']>, mensagem: string): void {
    req.subscribe({
      next: (orc) => {
        this.alert.success(mensagem);
        this.detalhe.set(orc);
        this.carregar(this.pagina());
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível concluir a ação.'),
    });
  }

  private limparInclusao(): void {
    this.filtroItem.set('');
    this.opcaoEscolhida.set('');
  }

  private baixar(url: string, nome: string): void {
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    a.click();
  }

  /** Clientes, pets, veterinários, serviços e itens do estoque ativos (uma vez por tela). */
  private carregarAuxiliares(): void {
    if (this.auxiliaresCarregados) return;
    this.auxiliaresCarregados = true;
    const vazio = { content: [] as never[] };
    forkJoin({
      clientes: this.clientesService.listar(0, 500).pipe(catchError(() => of(vazio))),
      pets: this.petService.listar(0, 500).pipe(catchError(() => of(vazio))),
      veterinarios: this.autonomo ? of(vazio) : this.veterinarioService.listar(0, 200).pipe(catchError(() => of(vazio))),
      servicos: this.servicoService.listar(0, 500).pipe(catchError(() => of(vazio))),
      medicamentos: this.estoqueService.listar('medicamentos', { ativo: true }, 0, 500).pipe(catchError(() => of(vazio))),
      produtos: this.estoqueService.listar('produtos', { ativo: true }, 0, 500).pipe(catchError(() => of(vazio))),
    }).subscribe((r) => {
      this.clientes.set([...(r.clientes.content as Cliente[])].sort((a, b) => a.nome.localeCompare(b.nome)));
      this.pets.set(r.pets.content as Pet[]);
      this.veterinarios.set(r.veterinarios.content as VeterinarioModel[]);
      const servicos: Opcao[] = (r.servicos.content as ServicoModel[]).filter((s) => s.ativo).map((s) => ({
        chave: `S${s.id}`, tipo: 'SERVICO', id: Number(s.id), nome: s.nome, detalhe: s.categoria ?? '', preco: Number(s.preco) || 0,
      }));
      const estoque: Opcao[] = [...(r.medicamentos.content as ItemEstoque[]), ...(r.produtos.content as ItemEstoque[])]
        .filter((i) => i.ativo)
        .map((i) => ({
          chave: `E${i.id}`, tipo: 'ESTOQUE', id: i.id, nome: i.nome, detalhe: i.unidade ?? '',
          preco: i.precoVenda != null ? Number(i.precoVenda) : null,
        }));
      this.opcoes.set([...servicos, ...estoque.sort((a, b) => a.nome.localeCompare(b.nome))]);
    });
  }
}

function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
