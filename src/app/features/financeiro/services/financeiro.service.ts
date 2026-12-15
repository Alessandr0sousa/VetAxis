import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ApuracaoComissoes, AtendimentoAFaturar, ConfiguracaoFiscal, Conta, ContaPayload, ContaResumo, Despesa, MensagemWhatsappNota, NotaFiscal, Pagina, Preco,
  PrecoServico, PreviaConta, PreviaNotaFiscal,
  FechamentoComissao, LinhaComissao, RecebimentoPayload, RegraComissao, RegraComissaoPayload, RelatorioCaixa,
} from '../models/financeiro.model';

/** API do financeiro (/financeiro). */
@Injectable({ providedIn: 'root' })
export class FinanceiroService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/financeiro`;

  // ---- Tabela de preços
  precos(): Observable<Preco[]> {
    return this.http.get<Preco[]>(`${this.url}/precos`);
  }

  /** Serviços do catálogo com o preço de venda. */
  precosServicos(): Observable<PrecoServico[]> {
    return this.http.get<PrecoServico[]>(`${this.url}/precos/servicos`);
  }

  /** Salva a tabela e, se vierem, os preços dos serviços do catálogo. */
  salvarPrecos(precos: Preco[], servicos?: Pick<PrecoServico, 'id' | 'preco'>[]): Observable<Preco[]> {
    return this.http.put<Preco[]>(`${this.url}/precos`, servicos?.length ? { precos, servicos } : { precos });
  }

  /** Tipos de consulta da tabela de preços (GET /consultas/tipos, liberado para a equipe). */
  tiposDeConsulta(): Observable<{ nome: string; valor: number }[]> {
    return this.http.get<{ nome: string; valor: number }[]>(`${environment.apiUrl}/consultas/tipos`);
  }

  // ---- Faturamento
  aFaturar(de: string, ate: string): Observable<AtendimentoAFaturar[]> {
    return this.http.get<AtendimentoAFaturar[]>(`${this.url}/a-faturar`, { params: { de, ate } });
  }

  previa(agendamentoId: number): Observable<PreviaConta> {
    return this.http.get<PreviaConta>(`${this.url}/a-faturar/${agendamentoId}`);
  }

  /** Prévia da conta de uma internação com alta (diárias × valor do plano). */
  previaInternacao(internacaoId: number): Observable<PreviaConta> {
    return this.http.get<PreviaConta>(`${this.url}/a-faturar/internacoes/${internacaoId}`);
  }

  contas(filtros: { status?: string; de?: string; ate?: string; busca?: string }, page = 0, size = 20): Observable<Pagina<ContaResumo>> {
    return this.http.get<Pagina<ContaResumo>>(`${this.url}/contas`, { params: this.params({ ...filtros, page, size }) });
  }

  conta(id: number): Observable<Conta> {
    return this.http.get<Conta>(`${this.url}/contas/${id}`);
  }

  criarConta(payload: ContaPayload): Observable<Conta> {
    return this.http.post<Conta>(`${this.url}/contas`, payload);
  }

  atualizarConta(id: number, payload: ContaPayload): Observable<Conta> {
    return this.http.put<Conta>(`${this.url}/contas/${id}`, payload);
  }

  cancelarConta(id: number): Observable<Conta> {
    return this.http.post<Conta>(`${this.url}/contas/${id}/cancelar`, {});
  }

  receber(contaId: number, payload: RecebimentoPayload): Observable<Conta> {
    return this.http.post<Conta>(`${this.url}/contas/${contaId}/recebimentos`, payload);
  }

  estornar(recebimentoId: number): Observable<Conta> {
    return this.http.delete<Conta>(`${this.url}/recebimentos/${recebimentoId}`);
  }

  // ---- NFS-e (Focus NFe)
  configuracaoFiscal(): Observable<ConfiguracaoFiscal> {
    return this.http.get<ConfiguracaoFiscal>(`${this.url}/fiscal/configuracao`);
  }

  salvarConfiguracaoFiscal(config: ConfiguracaoFiscal): Observable<ConfiguracaoFiscal> {
    return this.http.put<ConfiguracaoFiscal>(`${this.url}/fiscal/configuracao`, config);
  }

  /** Certificado A1 (.pfx/.p12): vai para a Focus NFe, que devolve os tokens da clínica. */
  enviarCertificado(arquivo: File, senha: string): Observable<ConfiguracaoFiscal> {
    const form = new FormData();
    form.append('arquivo', arquivo);
    form.append('senha', senha);
    return this.http.post<ConfiguracaoFiscal>(`${this.url}/fiscal/certificado`, form);
  }

  notasFiscais(filtros: { status?: string; de?: string; ate?: string; busca?: string }, page = 0, size = 20): Observable<Pagina<NotaFiscal>> {
    return this.http.get<Pagina<NotaFiscal>>(`${this.url}/notas-fiscais`, { params: this.params({ ...filtros, page, size }) });
  }

  notaFiscal(id: number): Observable<NotaFiscal> {
    return this.http.get<NotaFiscal>(`${this.url}/notas-fiscais/${id}`);
  }

  previaNotaFiscal(contaId: number): Observable<PreviaNotaFiscal> {
    return this.http.get<PreviaNotaFiscal>(`${this.url}/contas/${contaId}/nota-fiscal`);
  }

  emitirNotaFiscal(contaId: number, dados: { valor?: number; discriminacao?: string }): Observable<NotaFiscal> {
    return this.http.post<NotaFiscal>(`${this.url}/contas/${contaId}/nota-fiscal`, dados);
  }

  atualizarNotaFiscal(id: number): Observable<NotaFiscal> {
    return this.http.post<NotaFiscal>(`${this.url}/notas-fiscais/${id}/atualizar`, {});
  }

  cancelarNotaFiscal(id: number, justificativa: string): Observable<NotaFiscal> {
    return this.http.post<NotaFiscal>(`${this.url}/notas-fiscais/${id}/cancelar`, { justificativa });
  }

  enviarNotaFiscal(id: number, emails: string[]): Observable<NotaFiscal> {
    return this.http.post<NotaFiscal>(`${this.url}/notas-fiscais/${id}/email`, { emails });
  }

  /** Mensagem com o link do PDF da nota para abrir no WhatsApp. */
  whatsappNotaFiscal(id: number): Observable<MensagemWhatsappNota> {
    return this.http.post<MensagemWhatsappNota>(`${this.url}/notas-fiscais/${id}/whatsapp`, {});
  }

  // ---- Despesas
  despesas(filtros: { situacao?: string; de?: string; ate?: string; categoria?: string; busca?: string }, page = 0, size = 20): Observable<Pagina<Despesa>> {
    return this.http.get<Pagina<Despesa>>(`${this.url}/despesas`, { params: this.params({ ...filtros, page, size }) });
  }

  categoriasDespesa(): Observable<string[]> {
    return this.http.get<string[]>(`${this.url}/despesas/categorias`);
  }

  salvarDespesa(despesa: Despesa): Observable<Despesa> {
    return despesa.id
      ? this.http.put<Despesa>(`${this.url}/despesas/${despesa.id}`, despesa)
      : this.http.post<Despesa>(`${this.url}/despesas`, despesa);
  }

  pagarDespesa(id: number, forma: string, data: string): Observable<Despesa> {
    return this.http.post<Despesa>(`${this.url}/despesas/${id}/pagar`, { forma, data });
  }

  reabrirDespesa(id: number): Observable<Despesa> {
    return this.http.post<Despesa>(`${this.url}/despesas/${id}/reabrir`, {});
  }

  excluirDespesa(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/despesas/${id}`);
  }

  // ---- Relatório
  relatorio(de: string, ate: string): Observable<RelatorioCaixa> {
    return this.http.get<RelatorioCaixa>(`${this.url}/relatorio`, { params: { de, ate } });
  }

  // ---- Comissões
  comissoes(de: string, ate: string): Observable<ApuracaoComissoes> {
    return this.http.get<ApuracaoComissoes>(`${this.url}/comissoes`, { params: { de, ate } });
  }

  comissoesDoVeterinario(veterinarioId: number, de: string, ate: string): Observable<LinhaComissao[]> {
    return this.http.get<LinhaComissao[]>(`${this.url}/comissoes/veterinarios/${veterinarioId}`, { params: { de, ate } });
  }

  regrasComissao(): Observable<RegraComissao[]> {
    return this.http.get<RegraComissao[]>(`${this.url}/comissoes/regras`);
  }

  salvarRegrasComissao(regras: RegraComissaoPayload[]): Observable<RegraComissao[]> {
    return this.http.put<RegraComissao[]>(`${this.url}/comissoes/regras`, { regras });
  }

  fecharComissao(veterinarioId: number, de: string, ate: string, vencimento: string): Observable<FechamentoComissao> {
    return this.http.post<FechamentoComissao>(`${this.url}/comissoes/fechamentos`, { veterinarioId, de, ate, vencimento });
  }

  desfazerFechamentoComissao(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/comissoes/fechamentos/${id}`);
  }

  private params(valores: Record<string, string | number | undefined | null>): HttpParams {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(valores)) {
      if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
    }
    return p;
  }
}
