import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { DocumentoPet, DocumentoPetPayload, ModeloDocumento, ProximaControlada } from '../models/documento-pet.model';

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

  /** Texto do modelo preenchido com os dados do paciente, do tutor, da clínica e do veterinário. */
  preencher(petId: number, conteudo: string, veterinarioId: number | null, data: string | null): Observable<{ conteudo: string }> {
    return this.http.post<{ conteudo: string }>(`${this.url}/pets/${petId}/documentos/preencher`, { conteudo, veterinarioId, data });
  }

  /** PDF sem salvar o documento (imprimir sem guardar na ficha). */
  previa(petId: number, dados: DocumentoPetPayload): Observable<Blob> {
    return this.http.post(`${this.url}/pets/${petId}/documentos/previa`, dados, { responseType: 'blob' });
  }

  modelos(): Observable<ModeloDocumento[]> {
    return this.http.get<ModeloDocumento[]>(`${this.url}/modelos-documento`);
  }

  camposDosModelos(): Observable<Record<string, string>> {
    return this.http.get<Record<string, string>>(`${this.url}/modelos-documento/campos`);
  }

  criarModelo(dados: { nome: string; conteudo: string }): Observable<ModeloDocumento> {
    return this.http.post<ModeloDocumento>(`${this.url}/modelos-documento`, dados);
  }

  /** Modelo da clínica pelo id; termo padrão (ainda não personalizado) pela chave. */
  salvarModelo(modelo: Pick<ModeloDocumento, 'id' | 'chave'>, dados: { nome: string; conteudo: string }): Observable<ModeloDocumento> {
    return modelo.id
      ? this.http.put<ModeloDocumento>(`${this.url}/modelos-documento/${modelo.id}`, dados)
      : this.http.put<ModeloDocumento>(`${this.url}/modelos-documento/padrao/${modelo.chave}`, dados);
  }

  excluirModelo(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/modelos-documento/${id}`);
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
