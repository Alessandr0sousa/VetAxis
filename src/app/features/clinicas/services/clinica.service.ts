import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../../../components/models/page';
import { Clinica, ClinicaAtualizacaoPayload, ClinicaCriacaoPayload } from '../models/clinica.model';

/** Clínicas do sistema. Escrita restrita ao ADMIN_SISTEMA. */
@Injectable({ providedIn: 'root' })
export class ClinicaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/clinicas`;

  /** GET /clinicas; `q` busca em nome ou CNPJ. */
  listar(page: number, size: number, q = '', sort = 'nome,asc'): Observable<Page<Clinica>> {
    let params = new HttpParams().set('page', page).set('size', size).set('sort', sort);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get<Page<Clinica>>(this.url, { params });
  }

  buscarPorId(id: number): Observable<Clinica> {
    return this.http.get<Clinica>(`${this.url}/${id}`);
  }

  criar(payload: ClinicaCriacaoPayload): Observable<Clinica> {
    return this.http.post<Clinica>(this.url, payload);
  }

  atualizar(id: number, payload: ClinicaAtualizacaoPayload): Observable<Clinica> {
    return this.http.put<Clinica>(`${this.url}/${id}`, payload);
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  /** Responde `{ message, logo }`, com o logo como data URL. */
  enviarLogo(id: number, arquivo: File): Observable<{ message?: string; logo: string | null }> {
    const form = new FormData();
    form.append('file', arquivo);
    return this.http.post<{ message?: string; logo: string | null }>(`${this.url}/${id}/logo`, form);
  }

  removerLogo(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}/logo`);
  }

  /** URL exibível do logo. A API devolve data URL ("data:image/png;base64,..."); caminhos relativos ficam por segurança. */
  urlLogo(logo?: string | null): string | null {
    if (!logo) return null;
    if (/^(https?:|data:|blob:)/.test(logo)) return logo;
    return `${environment.apiUrl}/${logo.replace(/^\/+/, '')}`;
  }
}
