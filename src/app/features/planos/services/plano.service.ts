import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AssinaturaConta, CodigoPlano, PlanoCatalogo, PlanoConta } from '../models/plano.model';

/** Planos de assinatura (o plano de cada conta é definido pelo ADMIN_SISTEMA). */
@Injectable({ providedIn: 'root' })
export class PlanoService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  /** Plano da conta logada, com uso e limites. */
  meu(): Observable<PlanoConta> {
    return this.http.get<PlanoConta>(`${this.url}/plano`);
  }

  /** Plano atual, planos para comparar e assinatura do Asaas (autônomo e ADMIN da clínica). */
  minhaAssinatura(): Observable<AssinaturaConta> {
    return this.http.get<AssinaturaConta>(`${this.url}/assinatura`);
  }

  /** Cria a assinatura do plano no Asaas; o plano muda quando o pagamento da fatura for confirmado. */
  assinar(plano: CodigoPlano, cpfCnpj?: string): Observable<AssinaturaConta> {
    return this.http.post<AssinaturaConta>(`${this.url}/assinatura`, { plano, cpfCnpj: cpfCnpj || null });
  }

  /** "Já paguei": confere o pagamento direto no Asaas e, se pago, muda o plano. */
  sincronizarAssinatura(): Observable<AssinaturaConta> {
    return this.http.post<AssinaturaConta>(`${this.url}/assinatura/sincronizar`, {});
  }

  /** Cancela a assinatura: o plano pago vale até o vencimento. */
  cancelarAssinatura(): Observable<AssinaturaConta> {
    return this.http.delete<AssinaturaConta>(`${this.url}/assinatura`);
  }

  catalogo(): Observable<PlanoCatalogo[]> {
    return this.http.get<PlanoCatalogo[]>(`${this.url}/planos`);
  }

  /** Todas as contas (clínicas e autônomos). Somente ADMIN_SISTEMA. */
  contas(): Observable<PlanoConta[]> {
    return this.http.get<PlanoConta[]>(`${this.url}/planos/contas`);
  }

  definir(clinicaId: number, plano: CodigoPlano, vencimento: string | null): Observable<PlanoConta> {
    return this.http.put<PlanoConta>(`${this.url}/planos/contas/${clinicaId}`, { plano, vencimento });
  }
}
