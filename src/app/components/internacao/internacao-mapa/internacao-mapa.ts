import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { RecursosDoPlanoService } from '@features/planos';
import {
  DoseMapa,
  InternacaoMapaService,
  MapaExecucaoDTO,
  PacienteMapa,
  PendenciaPlantao,
  PlantaoDTO,
  PrescricaoMapa,
  SituacaoDose,
  TIPOS_PRESCRICAO,
  TURNOS,
  TurnoInternacao,
  textoFrequencia,
  turnoDaHora,
} from '@features/internacoes';
import { AlertService } from '@shared/services';
import { InternacaoRegistrarDose, DoseSelecionada } from '../internacao-registrar-dose/internacao-registrar-dose';
import { getStatusLabel } from '../internacao-ui.utils';
import {
  CLASSE_DOSE,
  ICONE_DOSE,
  dataDaApi,
  ddmm,
  diaIso,
  hhmm,
  iniciais,
  minutosDeAtraso,
  textoAtraso,
} from './mapa-utils';

/** Um item dentro da célula da grade (a mesma dose adiada aparece no horário previsto e no novo). */
interface ItemCelula {
  dose: DoseMapa;
  classe: string;
  icone: string;
  hora: string;
  detalhe: string;
}

interface LinhaGrade {
  prescricao: PrescricaoMapa;
  icone: string;
  texto: string;
  /** Contínua: faixa em vez de células. */
  faixa: string | null;
  celulas: ItemCelula[][];
}

interface GrupoGrade {
  paciente: PacienteMapa;
  info: string;
  linhas: LinhaGrade[];
}

/** Atualiza o mapa e o plantão sozinho (atrasos mudam com o relógio). */
const ATUALIZAR_A_CADA_MS = 60_000;

@Component({
  selector: 'app-internacao-mapa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, InternacaoRegistrarDose],
  templateUrl: './internacao-mapa.html',
  styleUrls: ['./internacao-mapa.scss', './internacao-mapa-grade.scss', './internacao-mapa-plantao.scss'],
})
export class InternacaoMapa {
  private readonly service = inject(InternacaoMapaService);
  private readonly alert = inject(AlertService);
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly plano = inject(RecursosDoPlanoService);
  /** Sem o módulo Internação: o mapa fica só para consulta e impressão. */
  readonly somenteLeitura = computed(() => !this.plano.recursos().internacao);

  readonly turnos = TURNOS;
  readonly legenda: { classe: string; rotulo: string }[] = [
    { classe: 'dose-realizada', rotulo: 'Realizada' },
    { classe: 'dose-pendente', rotulo: 'Prevista' },
    { classe: 'dose-atrasada', rotulo: 'Atrasada' },
    { classe: 'dose-adiada', rotulo: 'Adiada' },
    { classe: 'dose-nao-realizada', rotulo: 'Não realizada' },
  ];

  readonly dia = signal(diaIso(new Date()));
  readonly turno = signal<TurnoInternacao>(turnoDaHora(new Date().getHours()));
  readonly mapa = signal<MapaExecucaoDTO | null>(null);
  readonly carregando = signal(false);
  readonly plantao = signal<PlantaoDTO | null>(null);

  readonly doseSelecionada = signal<DoseSelecionada | null>(null);
  readonly passagemAberta = signal(false);
  readonly recebidoPor = signal('');
  readonly observacoesPassagem = signal('');
  readonly salvandoPassagem = signal(false);

  readonly agora = computed(() => dataDaApi(this.mapa()?.agora) ?? new Date());
  readonly ehHoje = computed(() => this.dia() === diaIso(new Date()));

  /** Colunas: uma por hora do turno. */
  readonly horas = computed(() => {
    const m = this.mapa();
    const inicio = dataDaApi(m?.inicio);
    const fim = dataDaApi(m?.fim);
    if (!inicio || !fim) return [] as Date[];
    const lista: Date[] = [];
    for (let t = inicio.getTime(); t < fim.getTime(); t += 3_600_000) lista.push(new Date(t));
    return lista;
  });

  /** Índice da coluna da hora atual (ou -1 fora do turno). */
  readonly colunaAgora = computed(() => {
    const agora = this.agora().getTime();
    return this.horas().findIndex((h) => agora >= h.getTime() && agora < h.getTime() + 3_600_000);
  });

  readonly grade = computed<GrupoGrade[]>(() => {
    const m = this.mapa();
    if (!m) return [];
    const horas = this.horas();
    const agora = this.agora();
    return m.pacientes.map((paciente) => ({
      paciente,
      info: [paciente.especie, paciente.raca, paciente.peso ? `${String(paciente.peso).replace('.', ',')} kg` : null]
        .filter(Boolean)
        .join(' · '),
      linhas: paciente.prescricoes.map((p) => this.linha(p, horas, agora)),
    }));
  });

  readonly indicadores = computed(() => {
    const m = this.mapa();
    if (!m) return null;
    const r = m.resumo;
    const doses = m.pacientes.flatMap((p) => p.prescricoes.flatMap((pr) => pr.doses.map((d) => ({ d, pr, p }))));
    const agora = this.agora().getTime();
    const proximaHora = doses.filter(({ d }) => {
      const h = dataDaApi(d.horario)?.getTime() ?? 0;
      return (d.situacao === 'PENDENTE' || (d.situacao === 'ADIADA' && !d.atrasada)) && h >= agora && h < agora + 3_600_000;
    }).length;
    const atrasadas = doses.filter(({ d }) => d.situacao === 'ATRASADA' || (d.situacao === 'ADIADA' && d.atrasada));
    const primeira = atrasadas[0];
    return {
      realizadas: r.realizadas,
      previstas: r.previstas,
      percentual: r.previstas ? Math.round((r.realizadas / r.previstas) * 100) : 0,
      proximaHora,
      atrasadas: atrasadas.length,
      primeiraAtrasada: primeira ? `${primeira.p.petNome} · ${primeira.pr.descricao} ${hhmm(primeira.d.horario)}` : 'Nenhuma no turno',
      adiadasOuNao: r.adiadas + r.naoRealizadas,
    };
  });

  readonly subtitulo = computed(() => {
    const m = this.mapa();
    const d = dataDaApi(`${this.dia()}T12:00:00`);
    const data = d
      ? d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
      : '';
    if (!m) return data;
    const n = m.pacientes.length;
    return `${data.charAt(0).toUpperCase()}${data.slice(1)} · ${n} ${n === 1 ? 'paciente internado' : 'pacientes internados'} · ${m.resumo.previstas} horários no turno`;
  });

  readonly gruposPlantao = computed(() => {
    const p = this.plantao();
    if (!p) return [];
    return [
      { chave: 'atrasadas' as const, titulo: 'Atrasadas', classe: 'atrasada', itens: p.atrasadas },
      { chave: 'adiadas' as const, titulo: 'Adiadas', classe: 'adiada', itens: p.adiadas },
      { chave: 'naoRealizadas' as const, titulo: 'Não realizadas', classe: 'nao-realizada', itens: p.naoRealizadas },
      { chave: 'proximas' as const, titulo: 'Próximas 2 horas', classe: 'proxima', itens: p.proximas },
    ];
  });

  constructor() {
    this.carregar();
    this.carregarPlantao();
    if (this.navegador) {
      const timer = setInterval(() => {
        this.carregar(true);
        this.carregarPlantao();
      }, ATUALIZAR_A_CADA_MS);
      inject(DestroyRef).onDestroy(() => clearInterval(timer));
    }
  }

  carregar(silencioso = false): void {
    if (!silencioso) this.carregando.set(true);
    this.service.mapa(this.dia(), this.turno()).subscribe({
      next: (m) => {
        this.mapa.set(m);
        this.carregando.set(false);
      },
      error: (e) => {
        this.carregando.set(false);
        if (!silencioso) this.alert.error(e?.error?.message || 'Erro ao carregar o mapa de execução');
      },
    });
  }

  carregarPlantao(): void {
    this.service.plantao().subscribe({ next: (p) => this.plantao.set(p), error: () => this.plantao.set(null) });
  }

  mudarTurno(t: TurnoInternacao): void {
    this.turno.set(t);
    this.carregar();
  }

  mudarDia(delta: number): void {
    const d = dataDaApi(`${this.dia()}T12:00:00`) ?? new Date();
    d.setDate(d.getDate() + delta);
    this.definirDia(diaIso(d));
  }

  definirDia(valor: string): void {
    if (!valor) return;
    this.dia.set(valor);
    this.carregar();
  }

  irParaAgora(): void {
    this.dia.set(diaIso(new Date()));
    this.turno.set(turnoDaHora(new Date().getHours()));
    this.carregar();
  }

  abrirDose(paciente: PacienteMapa, prescricao: PrescricaoMapa, dose: DoseMapa): void {
    this.doseSelecionada.set({
      paciente: paciente.petNome ?? '',
      encerrada: this.somenteLeitura() || paciente.statusInternacao === 'ALTA_CONCLUIDA' || paciente.statusInternacao === 'OBITO',
      prescricao,
      dose,
    });
  }

  aoRegistrar(): void {
    this.doseSelecionada.set(null);
    this.carregar(true);
    this.carregarPlantao();
  }

  /** Abre o registro a partir de uma pendência do plantão. */
  abrirPendencia(p: PendenciaPlantao): void {
    const paciente = this.mapa()?.pacientes.find((x) => x.internacaoId === p.internacaoId);
    const prescricao = paciente?.prescricoes.find((x) => x.id === p.prescricaoId);
    if (paciente && prescricao) {
      this.abrirDose(paciente, prescricao, p);
      return;
    }
    // Fora do turno aberto: monta o contexto mínimo a partir da pendência.
    this.doseSelecionada.set({
      paciente: p.petNome ?? '',
      encerrada: this.somenteLeitura(),
      prescricao: { id: p.prescricaoId, descricao: p.descricao, dose: p.dose, via: p.via } as PrescricaoMapa,
      dose: p,
    });
  }

  abrirPassagem(): void {
    this.recebidoPor.set('');
    this.observacoesPassagem.set('');
    this.passagemAberta.set(true);
  }

  registrarPassagem(): void {
    const recebido = this.recebidoPor().trim();
    if (recebido.length < 2) {
      this.alert.warning('Informe quem está recebendo o plantão.');
      return;
    }
    this.salvandoPassagem.set(true);
    this.service.registrarPassagem(recebido, this.observacoesPassagem().trim() || null).subscribe({
      next: () => {
        this.salvandoPassagem.set(false);
        this.passagemAberta.set(false);
        this.alert.success('Passagem de plantão registrada');
        this.carregarPlantao();
      },
      error: (e) => {
        this.salvandoPassagem.set(false);
        this.alert.error(e?.error?.message || 'Erro ao registrar a passagem de plantão');
      },
    });
  }

  imprimir(): void {
    if (this.navegador) window.print();
  }

  textoPendencia(p: PendenciaPlantao, grupo: 'atrasadas' | 'adiadas' | 'naoRealizadas' | 'proximas'): string {
    const quem = p.registradoPor ? ` (${iniciais(p.registradoPor)})` : '';
    switch (grupo) {
      case 'atrasadas':
        return `Prevista ${hhmm(p.horario)} · ${textoAtraso(minutosDeAtraso(p.horario, this.agoraPlantao())).toLowerCase()}`;
      case 'adiadas':
        return `${hhmm(p.horarioPrevisto)} → ${hhmm(p.adiadaPara)}${p.motivo ? ` · ${p.motivo}` : ''}${quem}`;
      case 'naoRealizadas':
        return `${hhmm(p.horarioPrevisto)}${p.motivo ? ` · ${p.motivo}` : ''}${quem}`;
      default:
        return `${p.descricao}${p.situacao === 'ADIADA' ? ' (remarcada)' : ''}`;
    }
  }

  tituloPendencia(p: PendenciaPlantao, grupo: string): string {
    if (grupo === 'proximas') return `${hhmm(p.horario)} · ${p.petNome}`;
    return `${p.petNome} · ${[p.descricao, p.dose, p.via].filter(Boolean).join(' ')}`;
  }

  agoraPlantao(): Date {
    return dataDaApi(this.plantao()?.agora) ?? new Date();
  }

  readonly hhmm = hhmm;
  readonly ddmm = ddmm;
  readonly getStatusLabel = getStatusLabel;

  // ------------------------------------------------------------------

  private linha(p: PrescricaoMapa, horas: Date[], agora: Date): LinhaGrade {
    const tipo = TIPOS_PRESCRICAO.find((t) => t.valor === p.tipo);
    const texto = [p.dose, p.via, textoFrequencia(p)].filter(Boolean).join(' · ');
    if (p.frequencia === 'CONTINUA') {
      const desde = `${ddmm(p.inicio)} ${hhmm(p.inicio)}`;
      const ate = p.suspensaEm ? ` · suspensa às ${hhmm(p.suspensaEm)}` : p.fim ? ` · até ${ddmm(p.fim)} ${hhmm(p.fim)}` : '';
      return {
        prescricao: p,
        icone: tipo?.icone ?? 'fa-solid fa-droplet',
        texto,
        faixa: `Em curso desde ${desde}${ate}${p.observacoes ? ` · ${p.observacoes}` : ''}`,
        celulas: [],
      };
    }

    const celulas: ItemCelula[][] = horas.map(() => []);
    const coluna = (valor: string | null) => {
      const t = dataDaApi(valor)?.getTime();
      if (t === undefined) return -1;
      return horas.findIndex((h) => t >= h.getTime() && t < h.getTime() + 3_600_000);
    };
    const quem = (d: DoseMapa) => (d.registradoPor ? ` · ${iniciais(d.registradoPor)}` : '');

    for (const d of p.doses) {
      const cPrevista = coluna(d.horarioPrevisto);
      if (d.adiadaPara) {
        // No horário previsto: marca do adiamento. No novo horário: a dose (pendente, atrasada ou feita).
        if (cPrevista >= 0) {
          celulas[cPrevista].push(this.item(d, 'ADIADA', hhmm(d.horarioPrevisto), `→ ${hhmm(d.adiadaPara)}`));
        }
        const cNova = coluna(d.adiadaPara);
        if (cNova >= 0) {
          const situacao: SituacaoDose = d.situacao === 'ADIADA' ? (d.atrasada ? 'ATRASADA' : 'PENDENTE') : d.situacao;
          const detalhe =
            d.situacao === 'REALIZADA'
              ? `${hhmm(d.realizadaEm)}${quem(d)}`
              : d.atrasada
                ? textoAtraso(minutosDeAtraso(d.adiadaPara, agora))
                : 'Remarcada';
          celulas[cNova].push(this.item(d, situacao, hhmm(d.adiadaPara), detalhe));
        }
        continue;
      }
      if (cPrevista < 0) continue;
      const detalhe = {
        REALIZADA: `${hhmm(d.realizadaEm)}${quem(d)}`,
        PENDENTE: 'Prevista',
        ATRASADA: textoAtraso(minutosDeAtraso(d.horarioPrevisto, agora)),
        ADIADA: '',
        NAO_REALIZADA: d.motivo ?? 'Não realizada',
      }[d.situacao];
      celulas[cPrevista].push(this.item(d, d.situacao, hhmm(d.horarioPrevisto), detalhe));
    }

    return { prescricao: p, icone: tipo?.icone ?? 'fa-solid fa-syringe', texto, faixa: null, celulas };
  }

  private item(dose: DoseMapa, situacao: SituacaoDose, hora: string, detalhe: string): ItemCelula {
    return { dose, classe: CLASSE_DOSE[situacao], icone: ICONE_DOSE[situacao], hora, detalhe };
  }
}
