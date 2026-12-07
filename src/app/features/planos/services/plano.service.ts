import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CodigoPlano, PlanoCatalogo, PlanoConta } from '../models/plano.model';

/** Planos de assinatura (o plano de cada conta é definido pelo ADMIN_SISTEMA). */
@Injectable({ providedIn: 'root' })
export class PlanoService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  /** Plano da conta logada, com uso e limites. */
  meu(): Observable<PlanoConta> {
    return this.http.get<PlanoConta>(`${this.url}/plano`);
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
