import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../api-services/api.service';
import { Page } from '../../../components/models/page';
import {
  ExecucaoRequestDTO,
  ExecucaoResponseDTO,
  MapaExecucaoDTO,
  PassagemPlantaoDTO,
  PlantaoDTO,
  PrescricaoRequestDTO,
  PrescricaoResponseDTO,
  TurnoInternacao,
} from '../models/mapa-execucao.dto';

/** Prescrição com horários, mapa de execução e passagem de plantão da internação. */
@Injectable({ providedIn: 'root' })
export class InternacaoMapaService extends ApiService {
  private readonly endpoint = 'internacoes';

  constructor(http: HttpClient) {
    super(http);
  }

  prescricoes(internacaoId: number): Observable<PrescricaoResponseDTO[]> {
    return this.get<PrescricaoResponseDTO[]>(`${this.endpoint}/${internacaoId}/prescricoes`);
  }

  prescrever(internacaoId: number, dto: PrescricaoRequestDTO): Observable<PrescricaoResponseDTO> {
    return this.post<PrescricaoResponseDTO>(`${this.endpoint}/${internacaoId}/prescricoes`, dto);
  }

  alterarPrescricao(id: number, dto: PrescricaoRequestDTO): Observable<PrescricaoResponseDTO> {
    return this.put<PrescricaoResponseDTO>(`${this.endpoint}/prescricoes/${id}`, dto);
  }

  suspender(id: number, motivo: string): Observable<PrescricaoResponseDTO> {
    return this.post<PrescricaoResponseDTO>(`${this.endpoint}/prescricoes/${id}/suspender`, { motivo });
  }

  /** @param data yyyy-MM-dd */
  mapa(data: string, turno: TurnoInternacao): Observable<MapaExecucaoDTO> {
    return this.get<MapaExecucaoDTO>(`${this.endpoint}/mapa`, { data, turno });
  }

  registrar(dto: ExecucaoRequestDTO): Observable<ExecucaoResponseDTO> {
    return this.post<ExecucaoResponseDTO>(`${this.endpoint}/execucoes`, dto);
  }

  desfazer(execucaoId: number): Observable<void> {
    return this.delete<void>(`${this.endpoint}/execucoes/${execucaoId}`);
  }

  plantao(): Observable<PlantaoDTO> {
    return this.get<PlantaoDTO>(`${this.endpoint}/plantao`);
  }

  registrarPassagem(recebidoPor: string, observacoes: string | null): Observable<PassagemPlantaoDTO> {
    return this.post<PassagemPlantaoDTO>(`${this.endpoint}/passagens-plantao`, { recebidoPor, observacoes });
  }

  passagens(page = 0, size = 20): Observable<Page<PassagemPlantaoDTO>> {
    return this.get<Page<PassagemPlantaoDTO>>(`${this.endpoint}/passagens-plantao`, { page, size });
  }
}
