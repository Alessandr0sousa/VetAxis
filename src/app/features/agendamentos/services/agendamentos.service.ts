import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiService } from '../../../api-services/api.service';
import { Page } from '../../../components/models/page';
import { ConsultasFormAgendamentosModel } from '../../../components/models/consultas-form-agendametos-model';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { tap, catchError, map } from 'rxjs/operators';
import { TipoAgendamento, AgendamentosAgrupados } from '@core/models';
import { ConsultaService } from './consulta.service';
import { ExameService } from '@features/exames';
import { CirurgiaService } from '@features/cirurgias';
import { VacinaService } from '@features/vacinas';

@Injectable({
  providedIn: 'root',
})
export class AgendamentosService extends ApiService {
  private endpoint = 'agendamentos';

  // Services específicos para cada tipo
  private consultaService = inject(ConsultaService);
  private exameService = inject(ExameService);
  private cirurgiaService = inject(CirurgiaService);
  private vacinaService = inject(VacinaService);

  // BehaviorSubject para manter a lista em memória e emitir atualizações
  private agendamentosSource = new BehaviorSubject<ConsultasFormAgendamentosModel[]>([]);
  agendamentos$ = this.agendamentosSource.asObservable();

  // BehaviorSubject para dados agrupados por tipo
  private agendamentosAgrupadosSource = new BehaviorSubject<AgendamentosAgrupados>({
    consultas: [],
    cirurgias: [],
    exames: [],
    vacinas: [],
    totalConsultas: 0,
    totalCirurgias: 0,
    totalExames: 0,
    totalVacinas: 0,
    total: 0,
  });
  agendamentosAgrupados$ = this.agendamentosAgrupadosSource.asObservable();

  constructor(http: HttpClient) {
    super(http);
  }

  private normalizarPayload(
    agendamento: ConsultasFormAgendamentosModel,
  ): ConsultasFormAgendamentosModel {
    const veterinarioIdRaw =
      (agendamento as any)?.veterinario?.id ?? (agendamento as any)?.veterinarioId;
    const petIdRaw = (agendamento as any)?.pet?.id ?? (agendamento as any)?.petId;

    const veterinarioId = Number(veterinarioIdRaw);
    const petId = Number(petIdRaw);

    if (!Number.isFinite(veterinarioId) || veterinarioId <= 0) {
      throw new Error('ID do veterinário é obrigatório');
    }

    if (!Number.isFinite(petId) || petId <= 0) {
      throw new Error('ID do pet é obrigatório');
    }

    // Validação condicional: consultaOrigemId obrigatório apenas quando isRetorno = true
    if ((agendamento as any)?.isRetorno === true) {
      const consultaOrigemIdRaw =
        (agendamento as any)?.consultaOrigem?.id ?? (agendamento as any)?.consultaOrigemId;
      const consultaOrigemId = Number(consultaOrigemIdRaw);

      if (!Number.isFinite(consultaOrigemId) || consultaOrigemId <= 0) {
        throw new Error('ID da consulta de origem é obrigatório para retorno');
      }
    }

    const payload: ConsultasFormAgendamentosModel = {
      ...agendamento,
      veterinario: { id: veterinarioId } as any,
      pet: { id: petId } as any,
      ...( { veterinarioId, petId } as any ),
    };

    delete (payload as any).veterinarioNome;
    delete (payload as any).petNome;

    return payload;
  }

  listar(page: number, size: number): Observable<Page<ConsultasFormAgendamentosModel>> {
    return this.get<Page<ConsultasFormAgendamentosModel>>(
      `${this.endpoint}?page=${page}&size=${size}&sort=dia,asc&sort=horario,asc`,
    ).pipe(
      tap((data) => {
        this.agendamentosSource.next(data.content ?? []);
      }),
    );
  }

  /**
   * Lista agendamentos agrupados por tipo retornados pelo backend
   * GET /agendamentos retorna: { consultas: [], cirurgias: [], exames: [], vacinas: [], totalConsultas, ... }
   */
  listarAgrupado(): Observable<AgendamentosAgrupados> {
    return this.get<AgendamentosAgrupados>(this.endpoint).pipe(
      tap((data) => {
        // Atualizar BehaviorSubject de dados agrupados
        this.agendamentosAgrupadosSource.next(data);

        // Também atualizar a lista flat para compatibilidade com subscribers existentes
        const listaFlat = [
          ...data.consultas,
          ...data.cirurgias,
          ...data.exames,
          ...data.vacinas,
          ...(data.servicos ?? []),
        ];
        this.agendamentosSource.next(listaFlat);
      }),
    );
  }

  /**
   * Exames ainda sem laudo (em atendimento ou aguardando laudo), de qualquer data.
   * Ficam disponíveis na tela de Exames até serem laudados.
   */
  examesPendentesDeLaudo(): Observable<ConsultasFormAgendamentosModel[]> {
    return this.get<ConsultasFormAgendamentosModel[]>(`${this.endpoint}/exames/pendentes-laudo`);
  }

  buscarPorCampo(params: {
    campo: string;
    valor: string;
    page?: number;
    size?: number;
    sort?: { field: string; direction: 'asc' | 'desc' }[];
  }): Observable<Page<ConsultasFormAgendamentosModel>> {
    let httpParams = new HttpParams()
      .set('campo', params.campo)
      .set('valor', params.valor)
      .set('page', params.page ?? 0)
      .set('size', params.size ?? 10);

    params.sort?.forEach((s) => {
      httpParams = httpParams.append('sort', `${s.field},${s.direction}`);
    });

    return this.get<Page<ConsultasFormAgendamentosModel>>(
      `${this.endpoint}/buscar`,
      httpParams,
    ).pipe(
      tap((data) => {
        this.agendamentosSource.next(data.content ?? []);
      }),
    );
  }

  /**
   * Busca agendamentos por campo com resposta agrupada por tipo
   * Espera que GET /agendamentos/buscar retorne AgendamentosAgrupados
   */
  buscarPorCampoAgrupado(params: {
    campo: string;
    valor: string;
    sort?: { field: string; direction: 'asc' | 'desc' }[];
  }): Observable<AgendamentosAgrupados> {
    let httpParams = new HttpParams()
      .set('campo', params.campo)
      .set('valor', params.valor);

    params.sort?.forEach((s) => {
      httpParams = httpParams.append('sort', `${s.field},${s.direction}`);
    });

    return this.get<AgendamentosAgrupados>(
      `${this.endpoint}/buscar`,
      httpParams,
    ).pipe(
      tap((data) => {
        // Atualizar BehaviorSubject de dados agrupados
        this.agendamentosAgrupadosSource.next(data);

        // Também atualizar a lista flat para compatibilidade
        const listaFlat = [
          ...data.consultas,
          ...data.cirurgias,
          ...data.exames,
          ...data.vacinas,
          ...(data.servicos ?? []),
        ];
        this.agendamentosSource.next(listaFlat);
      }),
    );
  }

  buscarPorId(id: number): Observable<ConsultasFormAgendamentosModel> {
    return this.get<ConsultasFormAgendamentosModel>(`${this.endpoint}/${id}`);
  }

  /**
   * Salvar consulta
   * POST /agendamentos/consultas
   */
  salvarConsulta(consulta: ConsultasFormAgendamentosModel): Observable<ConsultasFormAgendamentosModel> {
    try {
      // Validar IDs obrigatórios
      const veterinarioIdRaw = (consulta as any)?.veterinario?.id ?? (consulta as any)?.veterinarioId;
      const petIdRaw = (consulta as any)?.pet?.id ?? (consulta as any)?.petId;


      const veterinarioId = Number(veterinarioIdRaw);
      const petId = Number(petIdRaw);

      if (!Number.isFinite(veterinarioId) || veterinarioId <= 0) {
        throw new Error(`ID do veterinário é obrigatório (recebido: "${veterinarioIdRaw}")`);
      }

      if (!Number.isFinite(petId) || petId <= 0) {
        throw new Error(`ID do pet é obrigatório (recebido: "${petIdRaw}")`);
      }

      // Extrair dados completos conforme esperado pelo backend
      // Campos básicos + campos específicos da consulta
      const tipoPayload = {
        nome: (consulta as any)?.nome,
        veterinarioId: veterinarioId,
        petId: petId,
        dia: (consulta as any)?.dia,
        horario: (consulta as any)?.horario,
        duracaoMinutos: (consulta as any)?.duracaoMinutos ?? null,
        confirmarEncaixe: (consulta as any)?.confirmarEncaixe ?? false,
        peso: (consulta as any)?.peso,
        isRetorno: (consulta as any)?.isRetorno ?? false,
        consultaOrigemId: (consulta as any)?.consultaOrigemId ?? null,
        // Campos específicos da consulta (do subgrupo form.consulta)
        anamnese: (consulta as any)?.consulta?.anamnese ?? '',
        exameFisico: (consulta as any)?.consulta?.exameFisico ?? '',
        diagnostico: (consulta as any)?.consulta?.diagnostico ?? '',
        tratamento: (consulta as any)?.consulta?.tratamento ?? '',
        prescricao: (consulta as any)?.consulta?.prescricao ?? '',
        internamento: (consulta as any)?.consulta?.internamento ?? false,
        status: (consulta as any)?.consulta?.status ?? 'AGENDADA',
      };


      // Passo 1: Criar consulta usando ConsultaService

      return this.consultaService.criar(tipoPayload).pipe(
        map((consultaCriada) => {

          return {
            ...(consulta as any),
            ...(consultaCriada as any),
            tipoAgendamento: TipoAgendamento.CONSULTA,
            veterinario: { id: veterinarioId } as any,
            veterinarioId,
            pet: { id: petId } as any,
            petId,
          } as ConsultasFormAgendamentosModel;
        }),
        tap((agendamentoCriado) => {
          const listaAtual = this.agendamentosSource.value;
          this.agendamentosSource.next([...listaAtual, agendamentoCriado]);
        }),
        catchError((error) => {
          console.error('❌ AgendamentosService.salvarConsulta - ERRO AO CRIAR CONSULTA:', {
            status: error.status,
            statusText: error.statusText,
            url: error.url,
            message: error.message,
            errorBody: error.error,
            tipoPayload: tipoPayload,
          });

          // Diferenciar erros para melhor mensagem ao usuário
          if (error.status === 403) {
            return throwError(() => new Error('Você não tem permissão para criar consultas. Verifique suas permissões no sistema.'));
          }
          if (error.status === 401) {
            return throwError(() => new Error('Sessão expirada. Por favor, faça login novamente.'));
          }
          // Demais erros seguem como vieram: a tela mostra error.error.message (ex.: horário que já passou).
          return throwError(() => error);
        }),
      );
    } catch (error) {
      console.error('AgendamentosService.salvarConsulta - Erro na validação:', error);
      return throwError(() => (error instanceof Error ? error : new Error('Erro ao validar dados da consulta')));
    }
  }

  /**
   * Salvar cirurgia
   * POST /agendamentos/cirurgias
   */
  salvarCirurgia(cirurgia: ConsultasFormAgendamentosModel): Observable<ConsultasFormAgendamentosModel> {
    try {
      // Validar IDs obrigatórios
      const veterinarioIdRaw = (cirurgia as any)?.veterinario?.id ?? (cirurgia as any)?.veterinarioId;
      const petIdRaw = (cirurgia as any)?.pet?.id ?? (cirurgia as any)?.petId;


      const veterinarioId = Number(veterinarioIdRaw);
      const petId = Number(petIdRaw);

      if (!Number.isFinite(veterinarioId) || veterinarioId <= 0) {
        throw new Error(`ID do veterinário é obrigatório (recebido: "${veterinarioIdRaw}")`);
      }

      if (!Number.isFinite(petId) || petId <= 0) {
        throw new Error(`ID do pet é obrigatório (recebido: "${petIdRaw}")`);
      }

      // Extrair dados completos conforme esperado pelo backend
      // Campos básicos + campos específicos da cirurgia
      const tipoPayload = {
        nome: (cirurgia as any)?.nome,
        veterinarioId: veterinarioId,
        petId: petId,
        dia: (cirurgia as any)?.dia,
        horario: (cirurgia as any)?.horario,
        duracaoMinutos: (cirurgia as any)?.duracaoMinutos ?? null,
        confirmarEncaixe: (cirurgia as any)?.confirmarEncaixe ?? false,
        peso: (cirurgia as any)?.peso,
        isRetorno: (cirurgia as any)?.isRetorno ?? false,
        consultaOrigemId: (cirurgia as any)?.consultaOrigemId ?? null,
        // Campos específicos da cirurgia (payload flat)
        tipo: (cirurgia as any)?.tipo ?? '',
        descricao: (cirurgia as any)?.descricao ?? '',
        anestesia: (cirurgia as any)?.anestesia ?? '',
        anestesista: (cirurgia as any)?.anestesista ?? '',
        protocoloAnestesia: (cirurgia as any)?.protocoloAnestesia ?? '',
        relaProcedimento: (cirurgia as any)?.relaProcedimento ?? '',
        internamento: (cirurgia as any)?.internamento ?? false,
        statusCirurgia: (cirurgia as any)?.statusCirurgia ?? 'AGENDADA',
      };


      // Passo 1: Criar cirurgia usando CirurgiaService

      return this.cirurgiaService.criar(tipoPayload).pipe(
        map((cirurgiaCriada) => {

          return {
            ...(cirurgia as any),
            ...(cirurgiaCriada as any),
            tipoAgendamento: TipoAgendamento.CIRURGIA,
            veterinario: { id: veterinarioId } as any,
            veterinarioId,
            pet: { id: petId } as any,
            petId,
          } as ConsultasFormAgendamentosModel;
        }),
        tap((agendamentoCriado) => {
          const listaAtual = this.agendamentosSource.value;
          this.agendamentosSource.next([...listaAtual, agendamentoCriado]);
        }),
        catchError((error) => {
          console.error('❌ AgendamentosService.salvarCirurgia - ERRO AO CRIAR CIRURGIA:', {
            status: error.status,
            statusText: error.statusText,
            url: error.url,
            message: error.message,
            errorBody: error.error,
            tipoPayload: tipoPayload,
          });

          if (error.status === 403) {
            return throwError(() => new Error('❌ Erro 403 Forbidden: Você não tem permissão para criar cirurgias. Verifique suas permissões no sistema.'));
          }
          if (error.status === 401) {
            return throwError(() => new Error('❌ Erro 401 Unauthorized: Sessão expirada. Por favor, faça login novamente.'));
          }
          return throwError(() => error);
        }),
      );
    } catch (error) {
      console.error('AgendamentosService.salvarCirurgia - Erro na validação:', error);
      return throwError(() => (error instanceof Error ? error : new Error('Erro ao validar dados da cirurgia')));
    }
  }

  /**
   * Salvar exame
   * POST /agendamentos/exames
   */
  salvarExame(exame: ConsultasFormAgendamentosModel): Observable<ConsultasFormAgendamentosModel> {
    try {
      // Validar IDs obrigatórios
      const veterinarioIdRaw = (exame as any)?.veterinario?.id ?? (exame as any)?.veterinarioId;
      const petIdRaw = (exame as any)?.pet?.id ?? (exame as any)?.petId;


      const veterinarioId = Number(veterinarioIdRaw);
      const petId = Number(petIdRaw);

      if (!Number.isFinite(veterinarioId) || veterinarioId <= 0) {
        throw new Error(`ID do veterinário é obrigatório (recebido: "${veterinarioIdRaw}")`);
      }

      if (!Number.isFinite(petId) || petId <= 0) {
        throw new Error(`ID do pet é obrigatório (recebido: "${petIdRaw}")`);
      }

      // Extrair dados completos conforme esperado pelo backend
      // Campos básicos + campos específicos do exame
      const tipoPayload = {
        nome: (exame as any)?.nome,
        veterinarioId: veterinarioId,
        petId: petId,
        dia: (exame as any)?.dia,
        horario: (exame as any)?.horario,
        duracaoMinutos: (exame as any)?.duracaoMinutos ?? null,
        confirmarEncaixe: (exame as any)?.confirmarEncaixe ?? false,
        peso: (exame as any)?.peso,
        isRetorno: (exame as any)?.isRetorno ?? false,
        consultaOrigemId: (exame as any)?.consultaOrigemId ?? null,
        // Campos específicos do exame (payload flat)
        tipo: (exame as any)?.tipo ?? '',
        descricao: (exame as any)?.descricao ?? '',
        materialColetado: (exame as any)?.materialColetado ?? '',
        laudo: (exame as any)?.laudo ?? '',
        statusExame: (exame as any)?.statusExame ?? 'SOLICITADO',
      };


      // Passo 1: Criar exame usando ExameService

      return this.exameService.criar(tipoPayload).pipe(
        map((exameCriado) => {

          return {
            ...(exame as any),
            ...(exameCriado as any),
            tipoAgendamento: TipoAgendamento.EXAME,
            veterinario: { id: veterinarioId } as any,
            veterinarioId,
            pet: { id: petId } as any,
            petId,
          } as ConsultasFormAgendamentosModel;
        }),
        tap((agendamentoCriado) => {
          const listaAtual = this.agendamentosSource.value;
          this.agendamentosSource.next([...listaAtual, agendamentoCriado]);
        }),
        catchError((error) => {
          console.error('❌ AgendamentosService.salvarExame - ERRO AO CRIAR EXAME:', {
            status: error.status,
            statusText: error.statusText,
            url: error.url,
            message: error.message,
            errorBody: error.error,
            tipoPayload: tipoPayload,
          });

          if (error.status === 403) {
            return throwError(() => new Error('❌ Erro 403 Forbidden: Você não tem permissão para criar exames. Verifique suas permissões no sistema.'));
          }
          if (error.status === 401) {
            return throwError(() => new Error('❌ Erro 401 Unauthorized: Sessão expirada. Por favor, faça login novamente.'));
          }
          return throwError(() => error);
        }),
      );
    } catch (error) {
      console.error('AgendamentosService.salvarExame - Erro na validação:', error);
      return throwError(() => (error instanceof Error ? error : new Error('Erro ao validar dados do exame')));
    }
  }

  /**
   * Salvar vacina
   * POST /agendamentos/vacinas
   */
  salvarVacina(vacina: ConsultasFormAgendamentosModel): Observable<ConsultasFormAgendamentosModel> {
    try {
      // Validar IDs obrigatórios
      const veterinarioIdRaw = (vacina as any)?.veterinario?.id ?? (vacina as any)?.veterinarioId;
      const petIdRaw = (vacina as any)?.pet?.id ?? (vacina as any)?.petId;


      const veterinarioId = Number(veterinarioIdRaw);
      const petId = Number(petIdRaw);

      if (!Number.isFinite(veterinarioId) || veterinarioId <= 0) {
        throw new Error(`ID do veterinário é obrigatório (recebido: "${veterinarioIdRaw}")`);
      }

      if (!Number.isFinite(petId) || petId <= 0) {
        throw new Error(`ID do pet é obrigatório (recebido: "${petIdRaw}")`);
      }

      // Extrair dados completos conforme esperado pelo backend
      // Campos básicos + campos específicos da vacina
      const nomePet = (vacina as any)?.pet?.nome ?? (vacina as any)?.petNome;
      const nomeAgendamento = nomePet
        ? `Vacina ${nomePet}`
        : ((vacina as any)?.nomeAgendamento ?? ((vacina as any)?.nome ? `Vacina ${(vacina as any)?.nome}` : 'Vacina'));

      const tipoPayload = {
        nomeAgendamento,
        veterinarioId: veterinarioId,
        petId: petId,
        dia: (vacina as any)?.dia,
        horario: (vacina as any)?.horario,
        duracaoMinutos: (vacina as any)?.duracaoMinutos ?? null,
        confirmarEncaixe: (vacina as any)?.confirmarEncaixe ?? false,
        peso: (vacina as any)?.peso,
        isRetorno: (vacina as any)?.isRetorno ?? false,
        consultaOrigemId: (vacina as any)?.consultaOrigemId ?? null,
        // Campos específicos da vacina (payload flat)
        tipo: (vacina as any)?.tipo ?? '',
        nome: (vacina as any)?.nome ?? '',
        lote: (vacina as any)?.lote ?? '',
        fabricante: (vacina as any)?.fabricante ?? '',
        dataValidade: (vacina as any)?.dataValidade ?? null,
        dose: (vacina as any)?.dose ?? '',
        // Agendar não aplica a vacina: um status efetivo (APLICADA...) daria baixa no estoque.
        statusVacina: (vacina as any)?.statusVacina ?? 'AGENDADO',
        // Vacina do estoque: o backend preenche nome/fabricante/lote/validade a partir do item.
        estoqueItemId: (vacina as any)?.estoqueItemId ?? null,
        ...((vacina as any)?.estoqueItemId ? { doseQuantidade: (vacina as any)?.doseQuantidade ?? 1 } : {}),
        // Insumos da aplicação (seringa, diluente...): saem do estoque junto com a dose.
        ...(Array.isArray((vacina as any)?.itens) ? { itens: (vacina as any).itens } : {}),
      };


      // Passo 1: Criar vacina usando VacinaService

      return this.vacinaService.criar(tipoPayload).pipe(
        map((vacinaCriada) => {

          return {
            ...(vacina as any),
            ...(vacinaCriada as any),
            tipoAgendamento: TipoAgendamento.VACINA,
            veterinario: { id: veterinarioId } as any,
            veterinarioId,
            pet: { id: petId } as any,
            petId,
          } as ConsultasFormAgendamentosModel;
        }),
        tap((agendamentoCriado) => {
          const listaAtual = this.agendamentosSource.value;
          this.agendamentosSource.next([...listaAtual, agendamentoCriado]);
        }),
        catchError((error) => {
          console.error('❌ AgendamentosService.salvarVacina - ERRO AO CRIAR VACINA:', {
            status: error.status,
            statusText: error.statusText,
            url: error.url,
            message: error.message,
            errorBody: error.error,
            tipoPayload: tipoPayload,
          });

          if (error.status === 403) {
            return throwError(() => new Error('❌ Erro 403 Forbidden: Você não tem permissão para criar vacinas. Verifique suas permissões no sistema.'));
          }
          if (error.status === 401) {
            return throwError(() => new Error('❌ Erro 401 Unauthorized: Sessão expirada. Por favor, faça login novamente.'));
          }
          return throwError(() => error);
        }),
      );
    } catch (error) {
      console.error('AgendamentosService.salvarVacina - Erro na validação:', error);
      return throwError(() => (error instanceof Error ? error : new Error('Erro ao validar dados da vacina')));
    }
  }

  /**
   * Atualizar consulta
   * PUT /agendamentos/consultas/{id}
   */
  atualizarConsulta(
    agendamento: ConsultasFormAgendamentosModel,
  ): Observable<ConsultasFormAgendamentosModel> {
    try {
      const payload = this.normalizarPayload(agendamento);
      return this.put<ConsultasFormAgendamentosModel>(
        `${this.endpoint}/consultas/${payload.id}`,
        payload,
      ).pipe(
        catchError((error) => {
          if (error?.status === 403) {
            console.warn(
              'AgendamentosService.atualizarConsulta - 403 no endpoint específico, tentando fallback no endpoint genérico',
            );
            return this.put<ConsultasFormAgendamentosModel>(
              `${this.endpoint}/${payload.id}`,
              payload,
            );
          }
          return throwError(() => error);
        }),
        tap((atualizado) => {
          const listaAtual = this.agendamentosSource.value.map((a) =>
            a.id === atualizado.id ? atualizado : a,
          );
          this.agendamentosSource.next(listaAtual);
        }),
      );
    } catch (error) {
      return throwError(() => (error instanceof Error ? error : new Error('Erro ao validar agendamento')));
    }
  }

  /**
   * Atualizar agendamento genérico com detecção de tipo
   * Usa o serviço específico apropriado (ConsultaService, ExameService, etc.)
   * PUT /agendamentos/{tipo}/{id}
   */
  atualizarAgendamento(
    agendamento: ConsultasFormAgendamentosModel,
  ): Observable<ConsultasFormAgendamentosModel> {
    try {
      const payload = this.normalizarPayload(agendamento);
      const tipoAgendamento = (payload as any)?.tipoAgendamento;


      // Preparar payload com status em todos os níveis
      const payloadComStatus = {
        ...payload,
        status: (payload as any)?.status ?? 'AGENDADO',
        ...((payload as any)?.tipoAgendamento === TipoAgendamento.CONSULTA
          ? { consulta: { ...((payload as any)?.consulta ?? {}), status: (payload as any)?.status } }
          : {}),
        ...((payload as any)?.tipoAgendamento === TipoAgendamento.CIRURGIA
          ? {
              cirurgia: {
                ...((payload as any)?.cirurgia ?? {}),
                status: (payload as any)?.status,
                statusCirurgia: (payload as any)?.status,
              },
            }
          : {}),
        ...((payload as any)?.tipoAgendamento === TipoAgendamento.EXAME
          ? {
              exame: {
                ...((payload as any)?.exame ?? {}),
                status: (payload as any)?.status,
                statusExame: (payload as any)?.status,
              },
            }
          : {}),
        ...((payload as any)?.tipoAgendamento === TipoAgendamento.VACINA
          ? {
              vacina: {
                ...((payload as any)?.vacina ?? {}),
                status: (payload as any)?.status,
                statusVacina: (payload as any)?.status,
              },
            }
          : {}),
        ...((payload as any)?.tipoAgendamento === TipoAgendamento.SERVICO
          ? {
              statusServico: (payload as any)?.status,
              servico: {
                ...((payload as any)?.servico ?? {}),
                statusServico: (payload as any)?.status,
              },
            }
          : {}),
      } as ConsultasFormAgendamentosModel;


      // Escolher serviço específico por tipo de agendamento
      let updateRequest$: Observable<any>;

      if (tipoAgendamento === TipoAgendamento.CONSULTA) {
        updateRequest$ = this.consultaService.atualizar(payload.id, payloadComStatus as any);
      } else if (tipoAgendamento === TipoAgendamento.CIRURGIA) {
        updateRequest$ = this.cirurgiaService.atualizar(payload.id, payloadComStatus as any);
      } else if (tipoAgendamento === TipoAgendamento.EXAME) {
        updateRequest$ = this.exameService.atualizar(payload.id, payloadComStatus as any);
      } else if (tipoAgendamento === TipoAgendamento.VACINA) {
        updateRequest$ = this.vacinaService.atualizar(payload.id, payloadComStatus as any);
      } else if (tipoAgendamento === TipoAgendamento.SERVICO) {
        updateRequest$ = this.put<ConsultasFormAgendamentosModel>(`${this.endpoint}/servicos/${payload.id}`, payloadComStatus);
      } else {
        console.warn('⚠️ Tipo de agendamento não identificado, usando endpoint genérico');
        updateRequest$ = this.put<ConsultasFormAgendamentosModel>(
          `${this.endpoint}/${payload.id}`,
          payloadComStatus,
        );
      }

      return updateRequest$.pipe(
        catchError((error: any) => {
          // Se receber 403, tentar endpoint genérico como fallback
          if (error?.status === 403) {
            console.warn('⚠️ Recebido 403 no endpoint específico, tentando endpoint genérico:', `${this.endpoint}/${payload.id}`);
            return this.put<ConsultasFormAgendamentosModel>(
              `${this.endpoint}/${payload.id}`,
              payloadComStatus,
            );
          }
          return throwError(() => error);
        }),
        tap((atualizado) => {
          const listaAtual = this.agendamentosSource.value.map((a) =>
            a.id === atualizado.id ? atualizado : a,
          );
          this.agendamentosSource.next(listaAtual);
        }),
      );
    } catch (error) {
      console.error('❌ AgendamentosService.atualizarAgendamento - Erro:', error);
      return throwError(() => (error instanceof Error ? error : new Error('Erro ao validar agendamento')));
    }
  }

  /**
   * Atualizar cirurgia
   * PUT /agendamentos/cirurgias/{id}
   */
  atualizarCirurgia(
    agendamento: ConsultasFormAgendamentosModel,
  ): Observable<ConsultasFormAgendamentosModel> {
    try {
      const payload = this.normalizarPayload(agendamento);
      return this.put<ConsultasFormAgendamentosModel>(
        `${this.endpoint}/cirurgias/${payload.id}`,
        payload,
      ).pipe(
        tap((atualizado) => {
          const listaAtual = this.agendamentosSource.value.map((a) =>
            a.id === atualizado.id ? atualizado : a,
          );
          this.agendamentosSource.next(listaAtual);
        }),
      );
    } catch (error) {
      return throwError(() => (error instanceof Error ? error : new Error('Erro ao validar agendamento')));
    }
  }

  /**
   * Atualizar exame
   * PUT /agendamentos/exames/{id}
   */
  atualizarExame(
    agendamento: ConsultasFormAgendamentosModel,
  ): Observable<ConsultasFormAgendamentosModel> {
    try {
      const payload = this.normalizarPayload(agendamento);
      return this.put<ConsultasFormAgendamentosModel>(
        `${this.endpoint}/exames/${payload.id}`,
        payload,
      ).pipe(
        tap((atualizado) => {
          const listaAtual = this.agendamentosSource.value.map((a) =>
            a.id === atualizado.id ? atualizado : a,
          );
          this.agendamentosSource.next(listaAtual);
        }),
      );
    } catch (error) {
      return throwError(() => (error instanceof Error ? error : new Error('Erro ao validar agendamento')));
    }
  }

  /**
   * Atualizar vacina
   * PUT /agendamentos/vacinas/{id}
   */
  atualizarVacina(
    agendamento: ConsultasFormAgendamentosModel,
  ): Observable<ConsultasFormAgendamentosModel> {
    try {
      const payload = this.normalizarPayload(agendamento);
      return this.put<ConsultasFormAgendamentosModel>(
        `${this.endpoint}/vacinas/${payload.id}`,
        payload,
      ).pipe(
        tap((atualizado) => {
          const listaAtual = this.agendamentosSource.value.map((a) =>
            a.id === atualizado.id ? atualizado : a,
          );
          this.agendamentosSource.next(listaAtual);
        }),
      );
    } catch (error) {
      return throwError(() => (error instanceof Error ? error : new Error('Erro ao validar agendamento')));
    }
  }

  /**
   * Agendar serviço do catálogo
   * POST /agendamentos/servicos (nome e preço vêm do catálogo no backend)
   */
  salvarServico(agendamento: ConsultasFormAgendamentosModel): Observable<ConsultasFormAgendamentosModel> {
    const a = agendamento as any;
    const veterinarioId = Number(a?.veterinario?.id ?? a?.veterinarioId);
    const petId = Number(a?.pet?.id ?? a?.petId);
    if (!Number.isFinite(veterinarioId) || veterinarioId <= 0) {
      return throwError(() => new Error('ID do veterinário é obrigatório'));
    }
    if (!Number.isFinite(petId) || petId <= 0) {
      return throwError(() => new Error('ID do pet é obrigatório'));
    }

    const payload = {
      nome: a?.nome,
      veterinarioId,
      petId,
      dia: a?.dia,
      horario: a?.horario,
      duracaoMinutos: a?.duracaoMinutos ?? null,
      confirmarEncaixe: a?.confirmarEncaixe ?? false,
      peso: a?.peso,
      isRetorno: a?.isRetorno ?? false,
      consultaOrigemId: a?.consultaOrigemId ?? null,
      servicoId: Number(a?.servicoId),
      observacoes: a?.observacoes || null,
      statusServico: 'AGENDADO',
    };

    return this.post<ConsultasFormAgendamentosModel>(`${this.endpoint}/servicos`, payload).pipe(
      tap((criado) => this.agendamentosSource.next([...this.agendamentosSource.value, criado])),
    );
  }

  /**
   * Atualizar serviço agendado
   * PUT /agendamentos/servicos/{id}
   */
  atualizarServico(agendamento: ConsultasFormAgendamentosModel): Observable<ConsultasFormAgendamentosModel> {
    try {
      const payload = this.normalizarPayload(agendamento);
      return this.put<ConsultasFormAgendamentosModel>(`${this.endpoint}/servicos/${payload.id}`, payload).pipe(
        tap((atualizado) => {
          this.agendamentosSource.next(this.agendamentosSource.value.map((x) => (x.id === atualizado.id ? atualizado : x)));
        }),
      );
    } catch (error) {
      return throwError(() => (error instanceof Error ? error : new Error('Erro ao validar agendamento')));
    }
  }

  excluir(id: number): Observable<void> {
    return this.delete<void>(`${this.endpoint}/${id}`).pipe(
      tap(() => {
        const listaAtual = this.agendamentosSource.value.filter((a) => a.id !== id);
        this.agendamentosSource.next(listaAtual);
      }),
    );
  }

  filtrarEscala(params: {
    veterinarioId: number;
    clinicaId: number;
    mes: number;
    ano: number;
  }): Observable<Page<ConsultasFormAgendamentosModel>> {
    let httpParams = new HttpParams()
      .set('veterinarioId', params.veterinarioId.toString())
      .set('clinicaId', params.clinicaId.toString())
      .set('mes', params.mes.toString())
      .set('ano', params.ano.toString());

    return this.get<Page<ConsultasFormAgendamentosModel>>(
      `${this.endpoint}/filtrar`,
      httpParams,
    );
  }
}
