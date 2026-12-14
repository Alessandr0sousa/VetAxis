import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { AgendamentoCompleto } from '@core/models';
import { AnexoService } from '@features/agendamentos';
import { InternacaoHistorico, PetHistorico, PetService } from '@features/pets';
import { AlertService } from '@shared/services';
import { classeStatus, rotuloStatus } from '@shared/utils';
import { PetResumo } from '../../shared/pet-resumo/pet-resumo';
import { PetDocumentos } from '../pet-documentos/pet-documentos';

type Tipo = 'CONSULTA' | 'EXAME' | 'CIRURGIA' | 'VACINA' | 'SERVICO' | 'INTERNACAO';

interface Campo {
  rotulo: string;
  valor: string;
  longo?: boolean;
}

/** Item da linha do tempo (atendimento ou internação). */
interface Evento {
  chave: string;
  tipo: Tipo;
  ordem: string;
  data: string;
  titulo: string;
  veterinario?: string | null;
  status?: string | null;
  campos: Campo[];
  anexos: { id: number; nome: string; tipo: string }[];
  insumos: string[];
  evolucoes: { data: string; veterinario?: string | null; campos: Campo[] }[];
}

const TIPOS: Record<Tipo, { rotulo: string; icone: string }> = {
  CONSULTA: { rotulo: 'Consultas', icone: 'fa-solid fa-stethoscope' },
  EXAME: { rotulo: 'Exames', icone: 'fa-solid fa-vials' },
  CIRURGIA: { rotulo: 'Cirurgias', icone: 'fa-solid fa-user-doctor' },
  VACINA: { rotulo: 'Vacinas', icone: 'fa-solid fa-syringe' },
  SERVICO: { rotulo: 'Serviços', icone: 'fa-solid fa-scissors' },
  INTERNACAO: { rotulo: 'Internações', icone: 'fa-solid fa-bed-pulse' },
};

/** Rótulos dos campos clínicos de cada tipo (os vazios não são exibidos). */
const CAMPOS: Record<Exclude<Tipo, 'INTERNACAO'>, [string, string, boolean?][]> = {
  CONSULTA: [
    ['anamnese', 'Anamnese', true], ['exameFisico', 'Exame físico', true], ['diagnostico', 'Diagnóstico', true],
    ['tratamento', 'Tratamento', true], ['prescricao', 'Prescrição', true],
  ],
  EXAME: [
    ['tipo', 'Tipo'], ['materialColetado', 'Material coletado'], ['descricao', 'Coleta', true], ['laudo', 'Laudo', true],
  ],
  CIRURGIA: [
    ['tipo', 'Tipo'], ['anestesia', 'Anestesia'], ['anestesista', 'Anestesista'],
    ['protocoloAnestesia', 'Protocolo anestésico', true], ['descricao', 'Descrição', true],
    ['relaProcedimento', 'Relato do procedimento', true],
  ],
  VACINA: [['nome', 'Vacina'], ['dose', 'Dose'], ['fabricante', 'Fabricante'], ['lote', 'Lote'], ['dataValidade', 'Validade']],
  SERVICO: [['nome', 'Serviço'], ['categoria', 'Categoria'], ['observacoes', 'Observações', true]],
};

/** Campos da evolução de internação exibidos no histórico. */
const CAMPOS_EVOLUCAO: [string, string][] = [
  ['descricao', 'Descrição'], ['estadoGeral', 'Estado geral'], ['trCelsius', 'Temperatura (°C)'], ['fcBpm', 'FC (bpm)'],
  ['frMpm', 'FR (mpm)'], ['paMmHg', 'PA (mmHg)'], ['mucosa', 'Mucosa'], ['suspeitaClinica', 'Suspeita clínica'],
  ['prognostico', 'Prognóstico'], ['conversaResponsavel', 'Conversa com o responsável'],
];

const RELACAO: Record<Exclude<Tipo, 'INTERNACAO'>, string> = {
  CONSULTA: 'consulta', EXAME: 'exame', CIRURGIA: 'cirurgia', VACINA: 'vacina', SERVICO: 'servico',
};

function texto(valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return '';
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  return String(valor).trim();
}

/** dd/MM/yyyy + HH:mm → yyyy-MM-ddTHH:mm (para ordenar). */
function ordemDoAgendamento(dia?: string, horario?: string): string {
  const [d, m, a] = (dia ?? '').split('/');
  return a ? `${a}-${m}-${d}T${horario ?? '00:00'}` : '';
}

/** yyyy-MM-ddTHH:mm:ss → dd/MM/yyyy HH:mm */
function dataHoraBR(iso?: string | null): string {
  if (!iso) return '';
  const [data, hora = ''] = iso.split('T');
  const [a, m, d] = data.split('-');
  return `${d}/${m}/${a}${hora ? ' ' + hora.slice(0, 5) : ''}`;
}

/** Histórico do pet: tudo o que foi registrado para ele, em linha do tempo. */
@Component({
  selector: 'app-pet-historico',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PetResumo, RouterLink, PetDocumentos],
  templateUrl: './pet-historico.html',
  styleUrl: './pet-historico.scss',
})
export class PetHistoricoPage implements OnInit {
  /** Pet a mostrar (no modal); na rota pets/:id/historico vem do parâmetro. */
  readonly petId = input<number | null>(null);
  /** Dentro do modal: sem o cabeçalho da página. */
  readonly embutido = input(false);
  private readonly rota = inject(ActivatedRoute);
  private get id(): number {
    return this.petId() ?? Number(this.rota.snapshot.paramMap.get('id'));
  }

  /** Pet da ficha, para os receituários e solicitações. */
  petDaFicha(): number {
    return this.id;
  }

  private readonly petService = inject(PetService);
  private readonly anexoService = inject(AnexoService);
  private readonly alert = inject(AlertService);

  readonly historico = signal<PetHistorico | null>(null);
  readonly carregando = signal(true);
  readonly erro = signal(false);
  readonly filtro = signal<Tipo | null>(null);
  readonly tipos = TIPOS;
  readonly listaTipos = Object.keys(TIPOS) as Tipo[];
  readonly classeStatus = classeStatus;
  readonly rotuloStatus = rotuloStatus;

  readonly eventos = computed<Evento[]>(() => {
    const h = this.historico();
    if (!h) return [];
    return [...h.agendamentos.map((a) => this.deAgendamento(a)), ...h.internacoes.map((i) => this.deInternacao(i))]
      .sort((a, b) => b.ordem.localeCompare(a.ordem));
  });

  readonly visiveis = computed(() => {
    const f = this.filtro();
    return f ? this.eventos().filter((e) => e.tipo === f) : this.eventos();
  });

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.petService.historico(this.id).subscribe({
      next: (h) => {
        this.historico.set(h);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  alternarFiltro(tipo: Tipo): void {
    this.filtro.update((atual) => (atual === tipo ? null : tipo));
  }

  total(tipo: Tipo): number {
    return this.historico()?.resumo?.[tipo] ?? 0;
  }

  abrirAnexo(anexo: { id: number; nome: string }): void {
    this.anexoService.buscarAnexo(anexo.id).subscribe({
      next: (completo) => {
        const dataUrl = completo.arquivo.startsWith('data:')
          ? completo.arquivo
          : `data:${completo.tipo};base64,${completo.arquivo}`;
        fetch(dataUrl)
          .then((r) => r.blob())
          .then((blob) => window.open(URL.createObjectURL(blob), '_blank'))
          .catch(() => this.alert.error('Não foi possível abrir o anexo.'));
      },
      error: () => this.alert.error('Não foi possível carregar o anexo.'),
    });
  }

  private deAgendamento(a: AgendamentoCompleto): Evento {
    const tipo = (a.tipoAgendamento as Tipo) ?? 'CONSULTA';
    const registro = ((a as unknown as Record<string, Record<string, unknown> | null>)[RELACAO[tipo as Exclude<Tipo, 'INTERNACAO'>]] ?? {}) as Record<string, unknown>;
    const campos: Campo[] = (CAMPOS[tipo as Exclude<Tipo, 'INTERNACAO'>] ?? [])
      .map(([chave, rotulo, longo]) => ({ rotulo, valor: texto(registro[chave]), longo }))
      .filter((c) => c.valor);
    if (tipo === 'SERVICO' && registro['preco'] != null) {
      campos.push({ rotulo: 'Preço', valor: Number(registro['preco']).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) });
    }
    const extra = a as unknown as { peso?: number | null; isRetorno?: boolean; insumos?: { nome?: string; quantidade?: number; unidade?: string }[] };
    if (extra.peso) campos.unshift({ rotulo: 'Peso', valor: `${extra.peso} kg` });
    if (extra.isRetorno) campos.unshift({ rotulo: 'Retorno', valor: 'Sim' });

    return {
      chave: `ag-${a.id}`,
      tipo,
      ordem: ordemDoAgendamento(a.dia, a.horario),
      data: `${a.dia ?? ''} ${a.horario ?? ''}`.trim(),
      titulo: texto(registro['nome']) || a.nome || TIPOS[tipo]?.rotulo,
      veterinario: a.veterinario?.nome,
      status: a.status,
      campos,
      anexos: ((a as unknown as { anexos?: { id: number; nome: string; tipo: string }[] }).anexos ?? []),
      insumos: (extra.insumos ?? []).map((i) => `${i.nome ?? 'Item'}: ${i.quantidade ?? ''} ${i.unidade ?? ''}`.trim()),
      evolucoes: [],
    };
  }

  private deInternacao(i: InternacaoHistorico): Evento {
    const campos: Campo[] = [
      { rotulo: 'Motivo', valor: texto(i.motivoInternacao), longo: true },
      { rotulo: 'Origem', valor: texto(i.origemTipo) },
      { rotulo: 'Peso de entrada', valor: i.pesoEntrada ? `${i.pesoEntrada} kg` : '' },
      { rotulo: 'Peso atual', valor: i.pesoAtual ? `${i.pesoAtual} kg` : '' },
      { rotulo: 'Alta', valor: dataHoraBR(i.dataHoraAlta) },
      { rotulo: 'Resumo da alta', valor: texto(i.resumoAlta), longo: true },
      { rotulo: 'Orientações da alta', valor: texto(i.orientacoesAlta), longo: true },
    ].filter((c) => c.valor);

    return {
      chave: `in-${i.id}`,
      tipo: 'INTERNACAO',
      ordem: (i.dataHoraAdmissao ?? '').slice(0, 16),
      data: dataHoraBR(i.dataHoraAdmissao),
      titulo: i.nome || 'Internação',
      veterinario: i.veterinarioNome,
      status: i.statusInternacao,
      campos,
      anexos: [],
      insumos: [],
      evolucoes: (i.evolucoes ?? []).map((e) => ({
        data: dataHoraBR(e.dataHora),
        veterinario: e.veterinarioNome,
        campos: CAMPOS_EVOLUCAO.map(([chave, rotulo]) => ({ rotulo, valor: texto(e[chave]) })).filter((c) => c.valor),
      })),
    };
  }
}
