import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { InternacaoObito, InternacaoObitoPayload, InternacaoObitoSalvo } from '../models/internacao-obito.model';

/** Relatório de óbito da internação (encerra a internação e sai em PDF com o timbre da clínica). */
@Injectable({ providedIn: 'root' })
export class InternacaoObitoService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  /** O relatório já registrado, ou null. */
  buscar(internacaoId: number): Observable<InternacaoObito | null> {
    return this.http
      .get<InternacaoObito | Record<string, never> | null>(`${this.url}/internacoes/${internacaoId}/obito`)
      .pipe(map((r) => (r && 'id' in r ? (r as InternacaoObito) : null)));
  }

  salvar(internacaoId: number, dados: InternacaoObitoPayload): Observable<InternacaoObitoSalvo> {
    return this.http.put<InternacaoObitoSalvo>(`${this.url}/internacoes/${internacaoId}/obito`, dados);
  }

  pdf(internacaoId: number): Observable<Blob> {
    return this.http.get(`${this.url}/internacoes/${internacaoId}/obito/pdf`, { responseType: 'blob' });
  }
}
