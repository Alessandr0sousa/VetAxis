import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { DocumentoPet, DocumentoPetPayload, ProximaControlada } from '../models/documento-pet.model';

/** Receituários e solicitações da ficha do paciente (PDF com o timbre da clínica). */
@Injectable({ providedIn: 'root' })
export class DocumentoPetService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  listar(petId: number): Observable<DocumentoPet[]> {
    return this.http.get<DocumentoPet[]>(`${this.url}/pets/${petId}/documentos`);
  }

  criar(petId: number, dados: DocumentoPetPayload): Observable<DocumentoPet> {
    return this.http.post<DocumentoPet>(`${this.url}/pets/${petId}/documentos`, dados);
  }

  atualizar(id: number, dados: DocumentoPetPayload): Observable<DocumentoPet> {
    return this.http.put<DocumentoPet>(`${this.url}/documentos/${id}`, dados);
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/documentos/${id}`);
  }

  proximaControlada(): Observable<ProximaControlada> {
    return this.http.get<ProximaControlada>(`${this.url}/documentos/controlada/proxima`);
  }

  pdf(id: number): Observable<Blob> {
    return this.http.get(`${this.url}/documentos/${id}/pdf`, { responseType: 'blob' });
  }
}
