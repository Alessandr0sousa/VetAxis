import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EstoqueService, ItemEstoque } from '@features/estoque';
import {
  FrequenciaPrescricao,
  InternacaoMapaService,
  InternacaoResponseDTO,
  PrescricaoRequestDTO,
  PrescricaoResponseDTO,
  TIPOS_PRESCRICAO,
  TipoPrescricao,
  horariosDaPrescricao,
} from '@features/internacoes';
import { AlertService } from '@shared/services';
import { dataDaApi, ddmm, hhmm, paraInputLocal } from '../internacao-mapa/mapa-utils';

const VIAS = ['Intravenosa (IV)', 'Subcutânea (SC)', 'Intramuscular (IM)', 'Oral (VO)', 'Tópica', 'Oftálmica', 'Otológica', 'Inalatória', 'Retal'];
const INTERVALOS = [1, 2, 4, 6, 8, 12, 24, 48];
const DIAS = 86_400_000;

/** Nova prescrição (ou edição) com prévia dos horários gerados. */
@Component({
  selector: 'app-internacao-modal-prescricao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './internacao-modal-prescricao.html',
  styleUrl: './internacao-modal-prescricao.scss',
})
export class InternacaoModalPrescricao implements OnInit {
  private readonly service = inject(InternacaoMapaService);
  private readonly estoque = inject(EstoqueService);
  private readonly alert = inject(AlertService);

  readonly internacao = input.required<InternacaoResponseDTO>();
  /** Prescrição em edição (null = nova). */
  readonly prescricao = input<PrescricaoResponseDTO | null>(null);
  readonly fechar = output<void>();
  readonly salvo = output<void>();

  readonly tipos = TIPOS_PRESCRICAO;
  readonly vias = VIAS;
  readonly intervalos = INTERVALOS;
  readonly frequencias: { valor: FrequenciaPrescricao; rotulo: string; icone: string }[] = [
    { valor: 'INTERVALO', rotulo: 'A cada X horas', icone: 'fa-regular fa-clock' },
    { valor: 'CONTINUA', rotulo: 'Contínua', icone: 'fa-solid fa-droplet' },
    { valor: 'DOSE_UNICA', rotulo: 'Dose única', icone: 'fa-solid fa-check' },
  ];

  readonly medicamentos = signal<ItemEstoque[]>([]);
  readonly tipo = signal<TipoPrescricao>('MEDICACAO');
  readonly itemId = signal<number | null>(null);
  readonly descricao = signal('');
  readonly dose = signal('');
  readonly via = signal('');
  readonly frequencia = signal<FrequenciaPrescricao>('INTERVALO');
  readonly intervaloHoras = signal<number | null>(8);
  readonly inicio = signal('');
  readonly duracaoDias = signal<number | null>(null);
  readonly observacoes = signal('');
  readonly salvando = signal(false);

  readonly editando = computed(() => this.prescricao() !== null);

  readonly subtitulo = computed(() => {
    const i = this.internacao();
    const peso = i.pesoAtual ?? i.pesoEntrada;
    return [i.petNome, peso ? `${String(peso).replace('.', ',')} kg` : null, `internado desde ${ddmm(i.dataHoraAdmissao)} ${hhmm(i.dataHoraAdmissao)}`]
      .filter(Boolean)
      .join(' · ');
  });

  /** Prévia: quantidade, período e os primeiros horários. */
  readonly previa = computed(() => {
    const inicio = dataDaApi(this.inicio());
    if (!inicio) return null;
    const dias = this.duracaoDias();
    const fim = dias && dias > 0 ? new Date(inicio.getTime() + dias * DIAS) : null;
    if (this.frequencia() === 'CONTINUA') {
      return { texto: `Contínua desde ${ddmm(inicio)} ${hhmm(inicio)}${fim ? ` até ${ddmm(fim)} ${hhmm(fim)}` : ', sem fim definido'}`, horarios: [], resto: 0 };
    }
    const todos = horariosDaPrescricao(inicio, this.frequencia(), this.intervaloHoras(), fim, fim ? 500 : 6);
    const ultimo = todos[todos.length - 1];
    const texto = fim
      ? `${todos.length} ${todos.length === 1 ? 'horário' : 'horários'} · de ${ddmm(inicio)} ${hhmm(inicio)} até ${ddmm(ultimo)} ${hhmm(ultimo)}`
      : this.frequencia() === 'DOSE_UNICA'
        ? `Dose única em ${ddmm(inicio)} às ${hhmm(inicio)}`
        : `A partir de ${ddmm(inicio)} ${hhmm(inicio)}, sem fim definido`;
    return { texto, horarios: todos.slice(0, 5), resto: fim ? Math.max(0, todos.length - 5) : 0 };
  });

  ngOnInit(): void {
    this.estoque.listar('medicamentos', { ativo: true }, 0, 500).subscribe({
      next: (page) => this.medicamentos.set(page.content ?? []),
      error: () => this.medicamentos.set([]),
    });

    const p = this.prescricao();
    if (!p) {
      // Próxima hora cheia
      const d = new Date();
      d.setMinutes(0, 0, 0);
      d.setHours(d.getHours() + 1);
      this.inicio.set(paraInputLocal(d));
      return;
    }
    this.tipo.set(p.tipo);
    this.itemId.set(p.estoqueItemId);
    this.descricao.set(p.descricao);
    this.dose.set(p.dose ?? '');
    this.via.set(p.via ?? '');
    this.frequencia.set(p.frequencia);
    this.intervaloHoras.set(p.intervaloHoras);
    this.inicio.set(paraInputLocal(dataDaApi(p.inicio) ?? new Date()));
    const inicio = dataDaApi(p.inicio);
    const fim = dataDaApi(p.fim);
    this.duracaoDias.set(inicio && fim ? Math.max(1, Math.round((fim.getTime() - inicio.getTime()) / DIAS)) : null);
    this.observacoes.set(p.observacoes ?? '');
  }

  escolherItem(id: number | null): void {
    this.itemId.set(id);
    const item = this.medicamentos().find((m) => m.id === id);
    if (!item) return;
    this.descricao.set([item.nome, item.concentracao].filter(Boolean).join(' '));
    if (!this.via() && item.viaAdministracao) this.via.set(item.viaAdministracao);
  }

  salvar(): void {
    const descricao = this.descricao().trim();
    if (!descricao && !this.itemId()) {
      this.alert.warning('Informe o que será feito (medicamento ou descrição).');
      return;
    }
    if (!this.inicio()) {
      this.alert.warning('Informe a primeira dose.');
      return;
    }
    if (this.frequencia() === 'INTERVALO' && !(Number(this.intervaloHoras()) > 0)) {
      this.alert.warning('Informe o intervalo em horas.');
      return;
    }

    const dto: PrescricaoRequestDTO = {
      tipo: this.tipo(),
      estoqueItemId: this.tipo() === 'MEDICACAO' ? this.itemId() : null,
      descricao: descricao || null,
      dose: this.dose().trim() || null,
      via: this.via().trim() || null,
      frequencia: this.frequencia(),
      intervaloHoras: this.frequencia() === 'INTERVALO' ? Number(this.intervaloHoras()) : null,
      inicio: this.inicio(),
      duracaoDias: this.duracaoDias() || null,
      fim: null,
      observacoes: this.observacoes().trim() || null,
      veterinarioId: this.prescricao()?.veterinarioId ?? null,
    };
    const p = this.prescricao();
    const requisicao = p ? this.service.alterarPrescricao(p.id, dto) : this.service.prescrever(this.internacao().id, dto);
    this.salvando.set(true);
    requisicao.subscribe({
      next: () => {
        this.salvando.set(false);
        this.alert.success(p ? 'Prescrição alterada' : 'Prescrição registrada');
        this.salvo.emit();
      },
      error: (e) => {
        this.salvando.set(false);
        this.alert.error(e?.error?.message || 'Erro ao salvar a prescrição');
      },
    });
  }

  readonly hhmm = hhmm;
  readonly ddmm = ddmm;
}
