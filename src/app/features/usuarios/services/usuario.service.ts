import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../../../components/models/page';
import { FiltroUsuarios, RoleUsuario, Usuario, UsuarioPayload } from '../models/usuario.model';

/** CRUD de usuários de todas as clínicas (rotas restritas ao ADMIN_SISTEMA). */
@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/usuarios`;

  /** Lista com filtros opcionais (GET /usuarios/filtrar), ordenado por nome. */
  filtrar(filtro: FiltroUsuarios, page: number, size: number): Observable<Page<Usuario>> {
    let params = new HttpParams().set('page', page).set('size', size).set('sort', 'nome,asc');
    if (filtro.q?.trim()) params = params.set('q', filtro.q.trim());
    if (filtro.role) params = params.set('role', filtro.role);
    if (filtro.ativo !== null && filtro.ativo !== undefined) params = params.set('ativo', filtro.ativo);
    if (filtro.clinicaId) params = params.set('clinicaId', filtro.clinicaId);
    return this.http.get<Page<Usuario>>(`${this.url}/filtrar`, { params });
  }

  buscarPorId(id: number): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.url}/${id}`);
  }

  criar(payload: UsuarioPayload): Observable<Usuario> {
    return this.http.post<Usuario>(this.url, payload);
  }

  atualizar(id: number, payload: UsuarioPayload): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.url}/${id}`, payload);
  }

  excluir(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  /** Dá ou altera o acesso do usuário a outra clínica (um login, várias clínicas). */
  definirAcesso(
    id: number,
    clinicaId: number,
    dados: { role: RoleUsuario; ativo: boolean; confirmarCobrancaExtra?: boolean },
  ): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.url}/${id}/clinicas/${clinicaId}`, dados);
  }

  removerAcesso(id: number, clinicaId: number): Observable<Usuario> {
    return this.http.delete<Usuario>(`${this.url}/${id}/clinicas/${clinicaId}`);
  }
}
