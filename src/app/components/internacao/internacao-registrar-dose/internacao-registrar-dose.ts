import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DoseMapa, InternacaoMapaService, PrescricaoMapa, SituacaoExecucao } from '@features/internacoes';
import { AlertService } from '@shared/services';
import { dataDaApi, ddmm, hhmm, paraInputLocal } from '../internacao-mapa/mapa-utils';

/** Dose clicada no mapa (ou numa pendência do plantão). */
export interface DoseSelecionada {
  paciente: string;
  encerrada: boolean;
  prescricao: PrescricaoMapa;
  dose: DoseMapa;
}

const MOTIVOS: Record<'ADIADA' | 'NAO_REALIZADA', string[]> = {
  ADIADA: [
    'Paciente sedado ou dormindo',
    'Paciente em exame ou procedimento',
    'Aguardando avaliação do veterinário',
    'Medicamento em falta',
    'Acesso venoso a refazer',
  ],
  NAO_REALIZADA: [
    'Vômito ou regurgitação',
    'Recusa do paciente',
    'Suspensa pelo veterinário',
    'Medicamento em falta',
    'Acesso venoso perdido',
  ],
};

/**
 * Registro de um horário do mapa: aplicada (hora exata), adiada (novo horário e motivo) ou não
 * realizada (motivo). Quem registra é o usuário logado. Também desfaz um registro.
 */
@Component({
  selector: 'app-internacao-registrar-dose',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './internacao-registrar-dose.html',
  styleUrl: './internacao-registrar-dose.scss',
})
export class InternacaoRegistrarDose implements OnInit {
  private readonly service = inject(InternacaoMapaService);
  private readonly alert = inject(AlertService);

  readonly selecao = input.required<DoseSelecionada>();
  readonly fechar = output<void>();
  readonly salvo = output<void>();

  readonly situacao = signal<SituacaoExecucao>('REALIZADA');
  readonly realizadaEm = signal('');
  readonly adiadaPara = signal('');
  readonly motivo = signal('');
  readonly observacao = signal('');
  readonly salvando = signal(false);

  readonly opcoes: { valor: SituacaoExecucao; rotulo: string; icone: string; classe: string }[] = [
    { valor: 'REALIZADA', rotulo: 'Aplicada', icone: 'fa-solid fa-check', classe: 'dose-realizada' },
    { valor: 'ADIADA', rotulo: 'Adiada', icone: 'fa-solid fa-hourglass-half', classe: 'dose-adiada' },
    { valor: 'NAO_REALIZADA', rotulo: 'Não realizada', icone: 'fa-regular fa-circle-xmark', classe: 'dose-nao-realizada' },
  ];

  readonly motivos = computed(() => {
    const s = this.situacao();
    return s === 'REALIZADA' ? [] : MOTIVOS[s];
  });

  readonly subtitulo = computed(() => {
    const { paciente, prescricao, dose } = this.selecao();
    const conduta = [prescricao.descricao, prescricao.dose, prescricao.via].filter(Boolean).join(' · ');
    const adiada = dose.adiadaPara ? ` · adiada para ${hhmm(dose.adiadaPara)}` : '';
    return `${paciente} · ${conduta} · prevista para ${hhmm(dose.horarioPrevisto)} de ${ddmm(dose.horarioPrevisto)}${adiada}`;
  });

  /** Texto de quem já registrou este horário. */
  readonly registroAtual = computed(() => {
    const d = this.selecao().dose;
    if (!d.execucaoId) return null;
    const quando = d.registradoEm ? ` em ${ddmm(d.registradoEm)} às ${hhmm(d.registradoEm)}` : '';
    return `Registrado por ${d.registradoPor ?? 'usuário removido'}${quando}`;
  });

  ngOnInit(): void {
    const d = this.selecao().dose;
    const agora = new Date();
    const previsto = dataDaApi(d.horarioPrevisto) ?? agora;
    // Dose adiada que ainda não foi aplicada: o próximo passo natural é aplicar.
    this.situacao.set(d.situacao === 'ADIADA' || d.situacao === 'PENDENTE' || d.situacao === 'ATRASADA' ? 'REALIZADA' : d.situacao);
    this.realizadaEm.set(paraInputLocal(dataDaApi(d.realizadaEm) ?? (agora < previsto ? previsto : agora)));
    this.adiadaPara.set(paraInputLocal(dataDaApi(d.adiadaPara) ?? new Date(Math.max(previsto.getTime(), agora.getTime()) + 3_600_000)));
    this.motivo.set(d.situacao === 'REALIZADA' ? '' : (d.motivo ?? ''));
    this.observacao.set(d.observacao ?? '');
  }

  salvar(): void {
    const sel = this.selecao();
    const situacao = this.situacao();
    const motivo = this.motivo().trim();
    if (situacao !== 'REALIZADA' && motivo.length < 3) {
      this.alert.warning('Informe o motivo.');
      return;
    }
    if (situacao === 'ADIADA' && !this.adiadaPara()) {
      this.alert.warning('Informe o novo horário.');
      return;
    }
    this.salvando.set(true);
    this.service
      .registrar({
        prescricaoId: sel.prescricao.id,
        horarioPrevisto: sel.dose.horarioPrevisto,
        situacao,
        realizadaEm: situacao === 'REALIZADA' ? this.realizadaEm() || null : null,
        adiadaPara: situacao === 'ADIADA' ? this.adiadaPara() : null,
        motivo: motivo || null,
        observacao: this.observacao().trim() || null,
      })
      .subscribe({
        next: () => {
          this.salvando.set(false);
          this.alert.success('Registro salvo');
          this.salvo.emit();
        },
        error: (e) => {
          this.salvando.set(false);
          this.alert.error(e?.error?.message || 'Erro ao salvar o registro');
        },
      });
  }

  desfazer(): void {
    const id = this.selecao().dose.execucaoId;
    if (!id) return;
    this.alert.confirm('Desfazer este registro? O horário volta a ficar pendente.', 'Desfazer registro').then((ok) => {
      if (!ok) return;
      this.service.desfazer(id).subscribe({
        next: () => {
          this.alert.success('Registro desfeito');
          this.salvo.emit();
        },
        error: (e) => this.alert.error(e?.error?.message || 'Erro ao desfazer o registro'),
      });
    });
  }
}
