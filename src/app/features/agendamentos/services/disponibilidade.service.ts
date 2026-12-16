import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AlertService } from '@shared/services';
import { ApiService } from '../../../api-services/api.service';
import { ConsultaHorarios, DuracoesAgendamento, HorariosDoDia } from '../models/disponibilidade.model';

/** Horários livres, duração padrão dos atendimentos e confirmação de encaixe. */
@Injectable({ providedIn: 'root' })
export class DisponibilidadeService extends ApiService {
  private readonly endpoint = 'agendamentos';
  private readonly alert = inject(AlertService);

  constructor(http: HttpClient) {
    super(http);
  }

  horarios(consulta: ConsultaHorarios): Observable<HorariosDoDia> {
    let params = new HttpParams();
    for (const [chave, valor] of Object.entries(consulta)) {
      if (valor !== null && valor !== undefined && valor !== '') params = params.set(chave, valor);
    }
    return this.get<HorariosDoDia>(`${this.endpoint}/horarios-livres`, params);
  }

  duracoes(): Observable<DuracoesAgendamento> {
    return this.get<DuracoesAgendamento>(`${this.endpoint}/duracoes`);
  }

  salvarDuracoes(duracoes: DuracoesAgendamento): Observable<DuracoesAgendamento> {
    return this.put<DuracoesAgendamento>(`${this.endpoint}/duracoes`, duracoes);
  }

  /** A API recusou por horário ocupado (409). */
  horarioOcupado(erro: any): boolean {
    return erro?.error?.detalhes?.codigo === 'HORARIO_OCUPADO';
  }

  /**
   * Horário ocupado na própria clínica: pergunta se é um encaixe. true = reenviar com
   * "confirmarEncaixe". Conflito em outra clínica não aceita encaixe (devolve false sem perguntar).
   */
  async confirmarEncaixe(erro: any): Promise<boolean> {
    if (!this.horarioOcupado(erro) || !erro.error.detalhes.permiteEncaixe) return false;
    return this.alert.confirm(`${erro.error.message}. Agendar mesmo assim, como encaixe?`, 'Horário ocupado');
  }
}
