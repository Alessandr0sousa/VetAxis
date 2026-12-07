import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../api-services/api.service';
import { Page } from '../../../components/models/page';
import { ServicoModel } from '../models/servico.model';

@Injectable({ providedIn: 'root' })
export class ServicoService extends ApiService {
  private readonly endpoint = 'servicos';

  listar(page: number, size: number): Observable<Page<ServicoModel>> {
    return this.get<Page<ServicoModel>>(`${this.endpoint}?page=${page}&size=${size}&sort=nome,asc`);
  }

  /** Categorias já usadas nos serviços da clínica (sugestões do datalist). */
  categorias(): Observable<string[]> {
    return this.get<string[]>(`${this.endpoint}/categorias`);
  }

  buscarPorId(id: number): Observable<ServicoModel> {
    return this.get<ServicoModel>(`${this.endpoint}/${id}`);
  }

  salvar(dto: ServicoModel): Observable<ServicoModel> {
    return this.post<ServicoModel>(this.endpoint, dto);
  }

  atualizar(dto: ServicoModel): Observable<ServicoModel> {
    return this.put<ServicoModel>(`${this.endpoint}/${dto.id}`, dto);
  }

  excluir(id: number): Observable<void> {
    return this.delete<void>(`${this.endpoint}/${id}`);
  }
}
