import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Page } from '../../../components/models/page';
import {
  FiltroEstoque,
  FiltroMovimentacoes,
  ItemEstoque,
  ItemEstoquePayload,
  Movimentacao,
  MovimentacaoPayload,
  MovimentacaoResposta,
  RelatorioSaidas,
  ResumoEstoque,
  TipoEstoque,
} from '../models/estoque.model';
import { ImportacaoNotaPayload, LeituraNotaFiscal, ResultadoImportacaoNota } from '../models/nota-fiscal.model';

/** Medicamentos e produtos têm o mesmo contrato; muda só o segmento da rota. */
@Injectable({ providedIn: 'root' })
export class EstoqueService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/estoque`;

  private url(tipo: TipoEstoque): string {
    return `${this.base}/${tipo}`;
  }

  // ---- Importação de NF-e (XML)
  lerNotaFiscal(xml: string): Observable<LeituraNotaFiscal> {
    return this.http.post<LeituraNotaFiscal>(`${this.base}/notas-fiscais/leitura`, { xml });
  }

  importarNotaFiscal(payload: ImportacaoNotaPayload): Observable<ResultadoImportacaoNota> {
    return this.http.post<ResultadoImportacaoNota>(`${this.base}/notas-fiscais`, payload);
  }

  listar(tipo: TipoEstoque, filtro: FiltroEstoque, page: number, size: number, sort = 'nome,asc'): Observable<Page<ItemEstoque>> {
    let params = new HttpParams().set('page', page).set('size', size).set('sort', sort);
    if (filtro.q?.trim()) params = params.set('q', filtro.q.trim());
    if (filtro.categoria?.trim()) params = params.set('categoria', filtro.categoria.trim());
    if (filtro.ativo != null) params = params.set('ativo', filtro.ativo);
    if (filtro.controlado != null) params = params.set('controlado', filtro.controlado);
    if (filtro.estoqueBaixo) params = params.set('estoqueBaixo', true);
    if (filtro.vencidos) params = params.set('vencidos', true);
    if (filtro.vencendoEmDias) params = params.set('vencendoEmDias', filtro.vencendoEmDias);
    return this.http.get<Page<ItemEstoque>>(this.url(tipo), { params });
  }

  buscarPorId(tipo: TipoEstoque, id: number): Observable<ItemEstoque> {
    return this.http.get<ItemEstoque>(`${this.url(tipo)}/${id}`);
  }

  criar(tipo: TipoEstoque, payload: ItemEstoquePayload): Observable<ItemEstoque> {
    return this.http.post<ItemEstoque>(this.url(tipo), payload);
  }

  /** Não altera a quantidade (use movimentações). */
  atualizar(tipo: TipoEstoque, id: number, payload: ItemEstoquePayload): Observable<ItemEstoque> {
    return this.http.put<ItemEstoque>(`${this.url(tipo)}/${id}`, payload);
  }

  excluir(tipo: TipoEstoque, id: number): Observable<void> {
    return this.http.delete<void>(`${this.url(tipo)}/${id}`);
  }

  movimentacoes(
    tipo: TipoEstoque,
    id: number,
    page: number,
    size: number,
    filtro: FiltroMovimentacoes = {},
  ): Observable<Page<Movimentacao>> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (filtro.tipo) params = params.set('tipo', filtro.tipo);
    if (filtro.motivoTipo) params = params.set('motivoTipo', filtro.motivoTipo);
    return this.http.get<Page<Movimentacao>>(`${this.url(tipo)}/${id}/movimentacoes`, { params });
  }

  movimentar(tipo: TipoEstoque, id: number, payload: MovimentacaoPayload): Observable<MovimentacaoResposta> {
    return this.http.post<MovimentacaoResposta>(`${this.url(tipo)}/${id}/movimentacoes`, payload);
  }

  /** Saídas agrupadas por item × motivo. Sem datas = mês atual. Datas em dd/MM/yyyy. */
  saidas(tipo: TipoEstoque, de?: string, ate?: string): Observable<RelatorioSaidas> {
    let params = new HttpParams().set('tipo', tipo === 'medicamentos' ? 'MEDICAMENTO' : 'PRODUTO');
    if (de) params = params.set('de', de);
    if (ate) params = params.set('ate', ate);
    return this.http.get<RelatorioSaidas>(`${this.base}/saidas`, { params });
  }

  resumo(): Observable<ResumoEstoque> {
    return this.http.get<ResumoEstoque>(`${this.base}/resumo`);
  }
}
