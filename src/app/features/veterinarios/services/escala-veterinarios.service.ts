import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { ApiService } from '../../../api-services/api.service';

/** Escala da equipe: cada horário é de um veterinário OU de um funcionário. */
export type EscalaVeterinariosPayload = {
  mes: number;
  ano: number;
  veterinarioId?: number | null;
  funcionarioId?: number | null;
  clinicaId: number;
  dias: { dia: number; horarios: { horaInicio: string; horaFim: string }[] }[];
};

export type EscalaVeterinariosItem = {
  id: number;
  nome: string;
  mes: number;
  ano: number;
  dia: number;
  horaInicio: string;
  horaFim: string;
  veterinarioId: number | null;
  funcionarioId?: number | null;
  clinicaId: number;
};

export type EscalaVeterinariosResponse = {
  content: EscalaVeterinariosItem[];
};

@Injectable({
  providedIn: 'root',
})
export class EscalaVeterinariosService extends ApiService {
  private endpoint = 'escala-veterinarios';

  constructor(http: HttpClient) {
    super(http);
  }

  salvar(payload: EscalaVeterinariosPayload): Observable<void> {
    const veterinarioId = Number(payload?.veterinarioId) || null;
    const funcionarioId = Number(payload?.funcionarioId) || null;
    const clinicaId = Number(payload?.clinicaId);

    if (!veterinarioId === !funcionarioId) {
      return throwError(() => new Error('Informe o veterinário ou o funcionário da escala'));
    }

    if (!Number.isFinite(clinicaId) || clinicaId <= 0) {
      return throwError(() => new Error('ID da clínica é obrigatório'));
    }

    return this.post<void>(`${this.endpoint}/lote`, {
      ...payload,
      veterinarioId,
      funcionarioId,
      clinicaId,
    });
  }

  /** Altera um plantão já cadastrado (dia e horários). */
  atualizar(item: EscalaVeterinariosItem, horaInicio: string, horaFim: string): Observable<EscalaVeterinariosItem> {
    return this.put<EscalaVeterinariosItem>(`${this.endpoint}/${item.id}`, {
      veterinarioId: item.veterinarioId ?? null,
      funcionarioId: item.funcionarioId ?? null,
      ano: item.ano,
      mes: item.mes,
      dia: item.dia,
      horaInicio,
      horaFim,
    });
  }

  /** Exclui um plantão (só ADMIN). */
  excluir(id: number): Observable<void> {
    return this.delete<void>(`${this.endpoint}/${id}`);
  }

  buscar(
    ano: number,
    mes: number,
    clinicaId: number,
    page = 0,
    size = 200,
  ): Observable<EscalaVeterinariosResponse> {
    return this.get<EscalaVeterinariosResponse>(`${this.endpoint}/filtrar`, {
      ano,
      mes,
      'clinica.id': clinicaId,
      page,
      size,
    });
  }

  buscarPorVeterinario(
    veterinarioId: number,
    clinicaId: number,
    page = 0,
    size = 500,
  ): Observable<EscalaVeterinariosResponse> {
    return this.get<EscalaVeterinariosResponse>(`${this.endpoint}/filtrar`, {
      'veterinario.id': veterinarioId,
      'clinica.id': clinicaId,
      page,
      size,
    });
  }
}
