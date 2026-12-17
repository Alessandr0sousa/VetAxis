import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { AlertService, NotificacoesPushService } from '@shared/services';

/**
 * Quadro do Dashboard do veterinário autônomo para ativar as notificações no celular: lembretes 48h e
 * 24h antes dos agendamentos e aviso diário quando o plano está perto de vencer.
 */
@Component({
  selector: 'app-notificacoes-push',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notificacoes-push.html',
  styleUrl: './notificacoes-push.scss',
})
export class NotificacoesPush implements OnInit {
  readonly push = inject(NotificacoesPushService);
  private readonly alert = inject(AlertService);
  readonly enviando = signal(false);

  ngOnInit(): void {
    void this.push.carregar();
  }

  async ativar(): Promise<void> {
    this.enviando.set(true);
    try {
      if (await this.push.ativar()) {
        this.alert.success('Este aparelho vai receber os lembretes dos agendamentos e os avisos de vencimento do plano.', 'Notificações ativadas');
      }
    } catch {
      this.alert.error('Não foi possível ativar as notificações neste aparelho. Tente de novo.');
    } finally {
      this.enviando.set(false);
    }
  }

  /** Teste na hora: mostra se o serviço de push aceitou (e o motivo, se recusou). */
  async testar(): Promise<void> {
    this.enviando.set(true);
    try {
      const resultados = await this.push.testar();
      const recusados = resultados.filter((r) => !r.ok);
      if (!recusados.length) {
        this.alert.success('O teste foi enviado. A notificação deve aparecer neste aparelho em alguns segundos.', 'Teste enviado');
      } else {
        const r = recusados[0];
        this.alert.error(`O serviço de push recusou a notificação (${r.servico ?? 'serviço'}${r.status ? `, HTTP ${r.status}` : ''}): ${r.motivo ?? 'sem motivo informado'}`, 'Teste recusado');
      }
    } catch (e) {
      const erro = e as { error?: { message?: string } };
      this.alert.error(erro?.error?.message || 'Não foi possível enviar o teste.');
    } finally {
      this.enviando.set(false);
    }
  }

  async desativar(): Promise<void> {
    if (!(await this.alert.confirm('Este aparelho vai parar de receber as notificações do Vetlume.', 'Desativar notificações'))) return;
    this.enviando.set(true);
    try {
      await this.push.desativar();
    } finally {
      this.enviando.set(false);
    }
  }
}
