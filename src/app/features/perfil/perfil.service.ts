import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

/**
 * Foto do veterinário autônomo (gravada como logo da clínica pessoal) e logo da clínica, enviada
 * pelo ADMIN. As duas vão no topo do sistema e no timbre dos documentos em PDF.
 */
@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/perfil/foto`;

  /** Responde `{ message, foto }`, com a foto como data URL. */
  enviarFoto(arquivo: File): Observable<{ message?: string; foto: string | null }> {
    const form = new FormData();
    form.append('file', arquivo);
    return this.http.post<{ message?: string; foto: string | null }>(this.url, form);
  }

  removerFoto(): Observable<{ message?: string }> {
    return this.http.delete<{ message?: string }>(this.url);
  }

  /** Logo da própria clínica (ADMIN). Responde `{ message, logo }`. */
  enviarLogoClinica(arquivo: File): Observable<{ message?: string; logo: string | null }> {
    const form = new FormData();
    form.append('file', arquivo);
    return this.http.post<{ message?: string; logo: string | null }>(`${environment.apiUrl}/clinica/logo`, form);
  }

  removerLogoClinica(): Observable<{ message?: string }> {
    return this.http.delete<{ message?: string }>(`${environment.apiUrl}/clinica/logo`);
  }
}
