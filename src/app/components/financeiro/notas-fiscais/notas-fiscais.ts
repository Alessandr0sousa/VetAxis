import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ConfiguracaoFiscal, FinanceiroService, NotaFiscal, REGIMES_ESPECIAIS, REGIMES_TRIBUTARIOS, StatusNotaFiscal, dataBR, reais,
} from '@features/financeiro';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';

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

  readonly gestor = inject(UserProfileService).possuiPerfil(['ADMIN', 'ADMIN_SISTEMA']);
  readonly reais = reais;
  readonly dataBR = dataBR;
  readonly regimes = REGIMES_TRIBUTARIOS;
  readonly regimesEspeciais = REGIMES_ESPECIAIS;

  readonly status = signal<'' | StatusNotaFiscal>('');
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

  carregar(pagina = 0): void {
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

  private substituir(nota: NotaFiscal): void {
    this.notas.update((l) => l.map((n) => (n.id === nota.id ? nota : n)));
    if (this.detalhe()?.id === nota.id) this.detalhe.set(nota);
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

  salvarConfiguracao(): void {
    const c = this.config();
    if (!c) return;
    this.salvando.set(true);
    this.service.salvarConfiguracaoFiscal({
      ...c,
      aliquotaIss: Number(c.aliquotaIss) || 0,
      regimeTributario: Number(c.regimeTributario),
      regimeEspecialTributacao: c.regimeEspecialTributacao || null,
      tokenHomologacao: c.tokenHomologacao || null,
      tokenProducao: c.tokenProducao || null,
    }).subscribe({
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

  enviarCertificado(): void {
    const arquivo = this.certificado();
    if (!arquivo || !this.senhaCertificado()) {
      this.alert.warning('Selecione o arquivo do certificado (.pfx) e informe a senha.');
      return;
    }
    this.salvando.set(true);
    this.service.enviarCertificado(arquivo, this.senhaCertificado()).subscribe({
      next: (salva) => {
        this.salvando.set(false);
        this.certificado.set(null);
        this.senhaCertificado.set('');
        this.config.update((c) => ({ ...(c ?? salva), ...salva, tokenHomologacao: '', tokenProducao: '' }));
        this.alert.success(
          'Certificado enviado e clínica cadastrada na Focus NFe.' + (salva.avisos?.length ? ' ' + salva.avisos.join(' ') : ''),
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
