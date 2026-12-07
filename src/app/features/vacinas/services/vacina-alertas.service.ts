import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AgendarProximaDose, AlertasVacina, PrevisaoVacina } from '../models/vacina-alerta.model';

/** API do protocolo das vacinas: alertas de próxima dose, prévia e agendamento da próxima dose. */
@Injectable({ providedIn: 'root' })
export class VacinaAlertasService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  alertas(): Observable<AlertasVacina> {
    return this.http.get<AlertasVacina>(`${this.url}/vacinas/alertas`);
  }

  /** Antecedência dos alertas (ADMIN). */
  configurar(dias: number): Observable<{ dias: number }> {
    return this.http.put<{ dias: number }>(`${this.url}/vacinas/alertas/configuracao`, { dias });
  }

  dispensar(vacinaId: number): Observable<void> {
    return this.http.post<void>(`${this.url}/vacinas/${vacinaId}/dispensar-alerta`, {});
  }

  previsao(agendamentoId: number, estoqueItemId: number | null, nome: string | null): Observable<PrevisaoVacina> {
    let params = new HttpParams().set('agendamentoId', agendamentoId);
    if (estoqueItemId) params = params.set('estoqueItemId', estoqueItemId);
    if (nome) params = params.set('nome', nome);
    return this.http.get<PrevisaoVacina>(`${this.url}/vacinas/previsao`, { params });
  }

  agendarProximaDose(dados: AgendarProximaDose): Observable<unknown> {
    return this.http.post(`${this.url}/agendamentos/vacinas`, { ...dados, statusVacina: 'AGENDADO' });
  }
}
