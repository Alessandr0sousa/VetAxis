import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { ApiService } from '../../../api-services/api.service';
import { environment } from '../../../../environments/environment';
import { Pet } from '../../../components/models/pet';
import { Page } from '../../../components/models/page';
import { PetHistorico } from '../models/pet-historico.model';

@Injectable({ providedIn: 'root' })
export class PetService extends ApiService {
  private endpoint = 'pets';

  constructor(private readonly cliente: HttpClient) {
    super(cliente);
  }

  listar(page: number = 0, size: number = 10): Observable<Page<Pet>> {
    return this.get<Page<Pet>>(`${this.endpoint}?page=${page}&size=${size}`);
  }

  buscarPorId(id: number): Observable<Pet> {
    return this.get<Pet>(`${this.endpoint}/${id}`);
  }

  /** Histórico completo do pet (atendimentos e internações), do mais recente ao mais antigo. */
  /** Ficha do paciente em PDF (dados, histórico e documentos, com o timbre da clínica). */
  fichaPdf(id: number): Observable<Blob> {
    return this.cliente.get(`${environment.apiUrl}/${this.endpoint}/${id}/ficha/pdf`, { responseType: 'blob' });
  }

  historico(id: number): Observable<PetHistorico> {
    return this.get<PetHistorico>(`${this.endpoint}/${id}/historico`);
  }

  salvar(pet: Pet): Observable<Pet> {
    return this.post<Pet>(this.endpoint, pet);
  }

  atualizar(pet: Pet): Observable<Pet> {
    return this.put<Pet>(`${this.endpoint}/${pet.id}`, pet);
  }

  deletePet(id: number): Observable<void> {
    return this.delete<void>(`${this.endpoint}/${id}`);
  }
}
