import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  Conexoes,
  ContaCadastrada,
  FiltrosGerencial,
  ListaPagamentos,
  PaginaAcessos,
  ResumoGerencial,
} from '../models/gerencial.model';

/** Área gerencial do sistema (somente ADMIN_SISTEMA). */
@Injectable({ providedIn: 'root' })
export class GerencialService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/gerencial`;

  resumo(): Observable<ResumoGerencial> {
    return this.http.get<ResumoGerencial>(`${this.url}/resumo`);
  }

  acessos(filtros: FiltrosGerencial): Observable<PaginaAcessos> {
    return this.http.get<PaginaAcessos>(`${this.url}/acessos`, { params: this.params(filtros) });
  }

  cadastros(filtros: FiltrosGerencial): Observable<ContaCadastrada[]> {
    return this.http.get<ContaCadastrada[]>(`${this.url}/cadastros`, { params: this.params(filtros) });
  }

  pagamentos(filtros: FiltrosGerencial): Observable<ListaPagamentos> {
    return this.http.get<ListaPagamentos>(`${this.url}/pagamentos`, { params: this.params(filtros) });
  }

  /** Busca no Asaas as cobranças de todas as contas com assinatura. */
  atualizarPagamentos(): Observable<{ contas: number; cobrancas: number; falhas: number }> {
    return this.http.post<{ contas: number; cobrancas: number; falhas: number }>(`${this.url}/pagamentos/atualizar`, {});
  }

  /** Concede um plano pago por $dias (cortesia, sem cobrança). Devolve a conta atualizada. */
  conceder(clinicaId: number, plano: string, dias: number): Observable<ContaCadastrada> {
    return this.http.post<ContaCadastrada>(`${this.url}/contas/${clinicaId}/conceder`, { plano, dias });
  }

  /** Situação do Google Cloud (login pelo Google) e do Asaas, testando a conexão. */
  conexoes(): Observable<Conexoes> {
    return this.http.get<Conexoes>(`${this.url}/conexoes`);
  }

  private params(filtros: FiltrosGerencial): HttpParams {
    let params = new HttpParams();
    for (const [chave, valor] of Object.entries(filtros)) {
      if (valor !== undefined && valor !== null && valor !== '') params = params.set(chave, String(valor));
    }
    return params;
  }
}
