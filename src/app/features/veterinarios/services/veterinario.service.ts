import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpClient } from '@angular/common/http';

import { ApiService } from '../../../api-services/api.service';
import { VeterinarioModel } from '../../../components/models/veterinario-model';
import { Page } from '../../../components/models/page';

/**
 * Acesso do veterinário que já tem conta no Vetlume a esta clínica (um login, várias clínicas).
 * SEM_CONTA: ainda não tem conta; PRINCIPAL: a conta dele é desta clínica;
 * ATIVO / INATIVO: acesso dado por esta clínica; SEM_ACESSO: tem conta, mas não entra aqui.
 */
export interface AcessoVeterinario {
  situacao: 'SEM_CONTA' | 'PRINCIPAL' | 'ATIVO' | 'INATIVO' | 'SEM_ACESSO';
  nome: string | null;
}

@Injectable({ providedIn: 'root' })
export class VeterinarioService extends ApiService {
  private readonly endpoint = 'veterinarios';

  constructor(http: HttpClient) {
    super(http);
  }

  listar(page: number, size: number): Observable<Page<VeterinarioModel>> {
    return this.get<Page<VeterinarioModel>>(`${this.endpoint}?page=${page}&size=${size}`);
  }

  buscarPorId(id: number): Observable<VeterinarioModel> {
    return this.get<VeterinarioModel>(`${this.endpoint}/${id}`);
  }

  salvar(dto: VeterinarioModel): Observable<VeterinarioModel> {
    return this.post<VeterinarioModel>(this.endpoint, dto);
  }

  atualizar(dto: VeterinarioModel): Observable<VeterinarioModel> {
    return this.put<VeterinarioModel>(`${this.endpoint}/${dto.id}`, dto);
  }

  deletar(id: number): Observable<void> {
    return this.delete<void>(`${this.endpoint}/${id}`);
  }

  acesso(id: number): Observable<AcessoVeterinario> {
    return this.get<AcessoVeterinario>(`${this.endpoint}/${id}/acesso`);
  }

  definirAcesso(id: number, ativo: boolean, confirmarCobrancaExtra = false): Observable<AcessoVeterinario> {
    return this.put<AcessoVeterinario>(`${this.endpoint}/${id}/acesso`, { ativo, confirmarCobrancaExtra });
  }

  removerAcesso(id: number): Observable<void> {
    return this.delete<void>(`${this.endpoint}/${id}/acesso`);
  }
}
