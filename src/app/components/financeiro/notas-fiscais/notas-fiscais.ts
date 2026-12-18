import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, Subscription, forkJoin, switchMap, tap } from 'rxjs';
import {
  ConfiguracaoFiscal, FinanceiroService, NotaFiscal, REGIMES_ESPECIAIS, REGIMES_TRIBUTARIOS, StatusNotaFiscal, dataBR, reais,
} from '@features/financeiro';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService, ViaCepService } from '@shared/services';
import { abrirWhatsapp } from '@shared/utils';

/** Filtro de situação da lista, em botões com a contagem (como em Faturamento). */
const SITUACOES: { status: '' | StatusNotaFiscal; rotulo: string; icone: string; classe: string }[] = [
  { status: '', rotulo: 'Todas', icone: 'fa-solid fa-list', classe: 'situacao-todas' },
  { status: 'AUTORIZADA', rotulo: 'Autorizadas', icone: 'fa-solid fa-circle-check', classe: 'situacao-paga' },
  { status: 'PROCESSANDO', rotulo: 'Processando', icone: 'fa-solid fa-hourglass-half', classe: 'situacao-receber' },
  { status: 'ERRO', rotulo: 'Com erro', icone: 'fa-solid fa-triangle-exclamation', classe: 'situacao-cancelada' },
  { status: 'CANCELADA', rotulo: 'Canceladas', icone: 'fa-solid fa-ban', classe: 'situacao-nota-cancelada' },
];

/**
 * Notas fiscais de serviço (NFS-e pela Focus NFe): lista das notas emitidas a partir das contas a
 * receber e, para o ADMIN, a configuração fiscal da clínica e o envio do certificado digital A1.
 */
@Component({
  selector: 'app-financeiro-notas-fiscais',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './notas-fiscais.html',
  styleUrls: ['../faturamento/faturamento.scss', './notas-fiscais.scss'],
})
export class FinanceiroNotasFiscais implements OnInit {
  private readonly service = inject(FinanceiroService);
  private readonly alert = inject(AlertService);
  private readonly viaCep = inject(ViaCepService);

  readonly gestor = inject(UserProfileService).possuiPerfil(['ADMIN', 'ADMIN_SISTEMA']);
  readonly reais = reais;
  readonly dataBR = dataBR;
  readonly regimes = REGIMES_TRIBUTARIOS;
  readonly regimesEspeciais = REGIMES_ESPECIAIS;

  readonly situacoes = SITUACOES;
  readonly status = signal<'' | StatusNotaFiscal>('');
  /** Notas por situação, com a busca e o período atuais (null enquanto não carrega). */
  readonly contagens = signal<Record<string, number> | null>(null);
  private contando?: Subscription;
  readonly busca = signal('');
  readonly de = signal('');
  readonly ate = signal('');
  readonly notas = signal<NotaFiscal[]>([]);
  readonly pagina = signal(0);
  readonly totalPaginas = signal(0);
  readonly total = signal(0);
  readonly carregando = signal(false);

  readonly detalhe = signal<NotaFiscal | null>(null);
  readonly config = signal<ConfiguracaoFiscal | null>(null);
  readonly salvando = signal(false);
  readonly certificado = signal<File | null>(null);
  readonly senhaCertificado = signal('');
  readonly tokensManuais = signal(false);

  ngOnInit(): void {
    this.carregar();
  }

  filtrarSituacao(status: '' | StatusNotaFiscal): void {
    this.status.set(status);
    this.carregar();
  }

  /** Total de cada situação para os botões do filtro; se falhar, eles ficam sem o número. */
  private contarSituacoes(): void {
    const filtros = { busca: this.busca(), de: this.de(), ate: this.ate() };
    this.contando?.unsubscribe();
    this.contando = forkJoin(SITUACOES.map((s) => this.service.notasFiscais({ ...filtros, status: s.status }, 0, 1))).subscribe({
      next: (paginas) => this.contagens.set(Object.fromEntries(SITUACOES.map((s, i) => [s.status, paginas[i].totalElements]))),
      error: () => this.contagens.set(null),
    });
  }

  carregar(pagina = 0): void {
    this.contarSituacoes();
    this.carregando.set(true);
    this.service.notasFiscais({ status: this.status(), busca: this.busca(), de: this.de(), ate: this.ate() }, pagina).subscribe({
      next: (p) => {
        this.notas.set(p.content);
        this.pagina.set(p.number);
        this.totalPaginas.set(p.totalPages);
        this.total.set(p.totalElements);
        this.carregando.set(false);
      },
      error: (err) => {
        this.carregando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível carregar as notas fiscais.');
      },
    });
  }

  dataHora(iso: string | null): string {
    if (!iso) return '';
    const [d, h] = iso.split('T');
    return `${dataBR(d)} ${h?.slice(0, 5) ?? ''}`.trim();
  }

  documento(doc: string | null): string {
    if (!doc) return '';
    return doc.length === 11
      ? doc.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
      : doc.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }

  // ======================= Nota =======================
  atualizar(n: NotaFiscal): void {
    this.service.atualizarNotaFiscal(n.id).subscribe({
      next: (nova) => {
        this.substituir(nova);
        if (nova.status === 'PROCESSANDO') this.alert.info('A prefeitura ainda está processando a nota.');
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível consultar a nota.'),
    });
  }

  async cancelar(n: NotaFiscal): Promise<void> {
    const justificativa = await this.alert.prompt('Motivo do cancelamento (mínimo de 15 caracteres)', `Cancelar a NFS-e nº ${n.numero ?? ''}`);
    if (!justificativa) return;
    if (justificativa.trim().length < 15) {
      this.alert.warning('O motivo do cancelamento precisa ter pelo menos 15 caracteres.');
      return;
    }
    this.service.cancelarNotaFiscal(n.id, justificativa.trim()).subscribe({
      next: (nova) => {
        this.substituir(nova);
        this.alert.success('Nota fiscal cancelada.');
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível cancelar a nota.'),
    });
  }

  async enviar(n: NotaFiscal): Promise<void> {
    const email = await this.alert.prompt('E-mail do cliente', 'Enviar a nota fiscal por e-mail', n.tomadorEmail ?? '');
    if (!email?.trim()) return;
    this.service.enviarNotaFiscal(n.id, [email.trim()]).subscribe({
      next: () => this.alert.success('A nota será enviada por e-mail em instantes.'),
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível enviar a nota.'),
    });
  }

  /** Abre o WhatsApp com a mensagem e o link do PDF (sem telefone, o WhatsApp pede o contato). */
  whatsapp(n: NotaFiscal): void {
    abrirWhatsapp(this.service.whatsappNotaFiscal(n.id), {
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

  private substituir(nota: NotaFiscal): void {
    this.notas.update((l) => l.map((n) => (n.id === nota.id ? nota : n)));
    if (this.detalhe()?.id === nota.id) this.detalhe.set(nota);
    this.contarSituacoes();
  }

  // ======================= Configuração fiscal =======================
  abrirConfiguracao(): void {
    this.service.configuracaoFiscal().subscribe({
      next: (c) => {
        this.config.set({ ...c, tokenHomologacao: '', tokenProducao: '' });
        this.certificado.set(null);
        this.senhaCertificado.set('');
        this.tokensManuais.set(false);
      },
      error: (err) => this.alert.error(err?.error?.message ?? 'Não foi possível abrir a configuração fiscal.'),
    });
  }

  escolherCertificado(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    this.certificado.set(input.files?.[0] ?? null);
  }

  /** CEP completo: preenche o endereço e, se estiver vazio, o código IBGE do município. */
  buscarCep(valor: string): void {
    const cep = valor.replace(/\D/g, '');
    if (cep.length !== 8) return;
    this.viaCep.buscarCep(cep).subscribe({
      next: (r) => {
        if (r.erro) {
          this.alert.warning('CEP não encontrado.');
          return;
        }
        this.config.update((c) => c && {
          ...c,
          codigoMunicipio: c.codigoMunicipio || r.ibge,
          endereco: {
            ...c.endereco,
            logradouro: r.logradouro || c.endereco.logradouro,
            bairro: r.bairro || c.endereco.bairro,
            cidade: r.localidade,
            uf: r.uf,
          },
        });
      },
      error: () => this.alert.warning('Não foi possível consultar o CEP. Preencha o endereço à mão.'),
    });
  }

  private gravar(c: ConfiguracaoFiscal): Observable<ConfiguracaoFiscal> {
    return this.service.salvarConfiguracaoFiscal({
      ...c,
      aliquotaIss: Number(c.aliquotaIss) || 0,
      regimeTributario: Number(c.regimeTributario),
      regimeEspecialTributacao: c.regimeEspecialTributacao || null,
      email: c.email?.trim() || null,
      telefone: c.telefone?.trim() || null,
      tokenHomologacao: c.tokenHomologacao || null,
      tokenProducao: c.tokenProducao || null,
    });
  }

  salvarConfiguracao(): void {
    const c = this.config();
    if (!c) return;
    this.salvando.set(true);
    this.gravar(c).subscribe({
      next: (salva) => {
        this.salvando.set(false);
        this.config.set({ ...salva, tokenHomologacao: '', tokenProducao: '' });
        this.alert.success(salva.avisos?.length ? salva.avisos.join(' ') : 'Configuração fiscal salva.');
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(this.mensagem(err, 'Não foi possível salvar a configuração fiscal.'));
      },
    });
  }

  /** Salva os dados da tela e envia o certificado (a Focus recebe o cadastro junto com ele). */
  enviarCertificado(): void {
    const c = this.config();
    if (!c) return;
    const arquivo = this.certificado();
    if (!arquivo || !this.senhaCertificado()) {
      this.alert.warning('Selecione o arquivo do certificado (.pfx) e informe a senha.');
      return;
    }
    this.salvando.set(true);
    // Sem o token do ambiente a API não aceita a emissão ativa: ela é ligada depois do certificado
    const temToken = c.ambiente === 'PRODUCAO' ? c.temTokenProducao || !!c.tokenProducao : c.temTokenHomologacao || !!c.tokenHomologacao;
    this.gravar({ ...c, ativo: c.ativo && temToken }).pipe(
      tap((salva) => this.config.set({ ...salva, tokenHomologacao: '', tokenProducao: '' })),
      switchMap(() => this.service.enviarCertificado(arquivo, this.senhaCertificado())),
    ).subscribe({
      next: (salva) => {
        this.salvando.set(false);
        this.certificado.set(null);
        this.senhaCertificado.set('');
        this.config.set({ ...salva, tokenHomologacao: '', tokenProducao: '' });
        this.alert.success(
          'Certificado enviado e clínica cadastrada na Focus NFe.' + (salva.ativo ? '' : ' Para emitir notas, ligue "Emissão ativa" e salve.') + (salva.avisos?.length ? ' ' + salva.avisos.join(' ') : ''),
        );
      },
      error: (err) => {
        this.salvando.set(false);
        this.alert.error(this.mensagem(err, 'Não foi possível enviar o certificado.'));
      },
    });
  }

  /** Mensagem da API (regra de negócio ou primeiro erro de validação). */
  private mensagem(err: { error?: { message?: string; errors?: Record<string, string[]> } }, padrao: string): string {
    const erros = err?.error?.errors;
    if (erros) {
      const primeiro = Object.values(erros)[0];
      if (primeiro?.length) return primeiro[0];
    }
    return err?.error?.message ?? padrao;
  }
}
