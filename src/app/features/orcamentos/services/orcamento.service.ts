import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Pagina } from '@features/financeiro';
import { AprovacaoPayload, MensagemWhatsapp, Orcamento, OrcamentoPayload, OrcamentoResumo } from '../models/orcamento.model';

/** API de orçamentos (/orcamentos). */
@Injectable({ providedIn: 'root' })
export class OrcamentoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/orcamentos`;

  listar(filtros: { status?: string; de?: string; ate?: string; busca?: string }, page = 0, size = 20): Observable<Pagina<OrcamentoResumo>> {
    let params = new HttpParams().set('page', page).set('size', size);
    for (const [chave, valor] of Object.entries(filtros)) {
      if (valor) params = params.set(chave, valor);
    }
    return this.http.get<Pagina<OrcamentoResumo>>(this.url, { params });
  }

  buscar(id: number): Observable<Orcamento> {
    return this.http.get<Orcamento>(`${this.url}/${id}`);
  }

  salvar(id: number | null, payload: OrcamentoPayload): Observable<Orcamento> {
    return id ? this.http.put<Orcamento>(`${this.url}/${id}`, payload) : this.http.post<Orcamento>(this.url, payload);
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  aprovar(id: number, payload: AprovacaoPayload): Observable<Orcamento> {
    return this.http.post<Orcamento>(`${this.url}/${id}/aprovar`, payload);
  }

  recusar(id: number): Observable<Orcamento> {
    return this.http.post<Orcamento>(`${this.url}/${id}/recusar`, {});
  }

  reabrir(id: number): Observable<Orcamento> {
    return this.http.post<Orcamento>(`${this.url}/${id}/reabrir`, {});
  }

  duplicar(id: number): Observable<Orcamento> {
    return this.http.post<Orcamento>(`${this.url}/${id}/duplicar`, {});
  }

  /** Documento em PDF (o mesmo enviado ao cliente). */
  pdf(id: number): Observable<Blob> {
    return this.http.get(`${this.url}/${id}/pdf`, { responseType: 'blob' });
  }

  enviarEmail(id: number, email: string, mensagem: string | null): Observable<Orcamento> {
    return this.http.post<Orcamento>(`${this.url}/${id}/email`, { email, mensagem });
  }

  /** Mensagem com o link do PDF para abrir no WhatsApp (marca o orçamento como enviado). */
  whatsapp(id: number, telefone: string | null): Observable<MensagemWhatsapp> {
    return this.http.post<MensagemWhatsapp>(`${this.url}/${id}/whatsapp`, { telefone });
  }
}
