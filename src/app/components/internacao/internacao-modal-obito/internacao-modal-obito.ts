import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  DESTINOS_CORPO,
  InternacaoObitoPayload,
  InternacaoObitoService,
  InternacaoResponseDTO,
  SimNao,
} from '@features/internacoes';
import { AlertService } from '@shared/services';
import { VeterinarioModel } from '../../models/veterinario-model';

/**
 * Relatório de óbito: ao salvar, a internação é encerrada por óbito. Depois pode ser corrigido
 * e impresso (PDF com o timbre da clínica).
 */
@Component({
  selector: 'app-internacao-modal-obito',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './internacao-modal-obito.html',
})
export class InternacaoModalObito {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(InternacaoObitoService);
  private readonly alert = inject(AlertService);

  readonly aberto = input.required<boolean>();
  readonly internacao = input<InternacaoResponseDTO | null>(null);
  readonly veterinarios = input<VeterinarioModel[]>([]);

  readonly fechar = output<void>();
  readonly salvo = output<InternacaoResponseDTO>();

  readonly destinos = DESTINOS_CORPO;
  readonly simNao: { valor: SimNao; rotulo: string }[] = [
    { valor: 'SIM', rotulo: 'Sim' },
    { valor: 'NAO', rotulo: 'Não' },
  ];

  readonly carregando = signal(false);
  readonly salvando = signal(false);
  /** Já existe relatório registrado (modo correção). */
  readonly existente = signal(false);

  readonly form = this.fb.group({
    veterinarioId: this.fb.control<number | null>(null, Validators.required),
    dataHoraObito: this.fb.control('', Validators.required),
    causa: this.fb.control('', [Validators.required, Validators.maxLength(5000)]),
    circunstancias: this.fb.control(''),
    reanimacao: this.fb.control<SimNao | null>(null),
    reanimacaoDescricao: this.fb.control(''),
    eutanasia: this.fb.control<SimNao | null>(null),
    eutanasiaMotivo: this.fb.control(''),
    eutanasiaAutorizada: this.fb.control(false),
    necropsia: this.fb.control<SimNao | null>(null),
    destinoCorpo: this.fb.control<string | null>(null),
    tutorComunicadoEm: this.fb.control(''),
    observacoes: this.fb.control(''),
  });

  constructor() {
    effect(() => {
      const item = this.internacao();
      if (this.aberto() && item) this.carregar(item);
    });
  }

  private carregar(item: InternacaoResponseDTO): void {
    this.existente.set(false);
    this.form.reset({
      veterinarioId: item.veterinarioId ?? null,
      dataHoraObito: agoraLocal(),
      causa: '',
      circunstancias: '',
      reanimacao: null,
      reanimacaoDescricao: '',
      eutanasia: null,
      eutanasiaMotivo: '',
      eutanasiaAutorizada: false,
      necropsia: null,
      destinoCorpo: null,
      tutorComunicadoEm: '',
      observacoes: '',
    });
    this.carregando.set(true);
    this.service.buscar(item.id).subscribe({
      next: (o) => {
        this.carregando.set(false);
        if (!o) return;
        this.existente.set(true);
        this.form.patchValue({
          veterinarioId: o.veterinarioId,
          dataHoraObito: paraInput(o.dataHoraObito),
          causa: o.causa ?? '',
          circunstancias: o.circunstancias ?? '',
          reanimacao: o.reanimacao ?? null,
          reanimacaoDescricao: o.reanimacaoDescricao ?? '',
          eutanasia: o.eutanasia ?? null,
          eutanasiaMotivo: o.eutanasiaMotivo ?? '',
          eutanasiaAutorizada: !!o.eutanasiaAutorizada,
          necropsia: o.necropsia ?? null,
          destinoCorpo: o.destinoCorpo ?? null,
          tutorComunicadoEm: paraInput(o.tutorComunicadoEm),
          observacoes: o.observacoes ?? '',
        });
      },
      error: () => this.carregando.set(false),
    });
  }

  campoInvalido(nome: string): boolean {
    const c = this.form.get(nome);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  salvar(abrirPdf: boolean): void {
    const item = this.internacao();
    if (!item) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.alert.warning('Preencha o veterinário, a data e hora e a causa do óbito.');
      return;
    }
    const v = this.form.getRawValue();
    if (new Date(v.dataHoraObito!).getTime() < new Date(item.dataHoraAdmissao).getTime()) {
      this.alert.warning('A data do óbito não pode ser anterior à admissão.');
      return;
    }
    const texto = (s: string | null | undefined) => (s ?? '').trim() || null;
    const dados: InternacaoObitoPayload = {
      veterinarioId: Number(v.veterinarioId),
      dataHoraObito: v.dataHoraObito!,
      causa: v.causa!.trim(),
      circunstancias: texto(v.circunstancias),
      reanimacao: v.reanimacao,
      reanimacaoDescricao: v.reanimacao === 'SIM' ? texto(v.reanimacaoDescricao) : null,
      eutanasia: v.eutanasia,
      eutanasiaMotivo: v.eutanasia === 'SIM' ? texto(v.eutanasiaMotivo) : null,
      eutanasiaAutorizada: v.eutanasia === 'SIM' ? !!v.eutanasiaAutorizada : null,
      necropsia: v.necropsia,
      destinoCorpo: v.destinoCorpo || null,
      tutorComunicadoEm: v.tutorComunicadoEm || null,
      observacoes: texto(v.observacoes),
    };

    const janela = abrirPdf ? window.open('', '_blank') : null;
    this.salvando.set(true);
    this.service.salvar(item.id, dados).subscribe({
      next: (r) => {
        this.salvando.set(false);
        this.alert.success(this.existente() ? 'Relatório de óbito atualizado' : 'Óbito registrado e internação encerrada');
        this.salvo.emit(r.internacao);
        if (abrirPdf) this.verPdf(janela);
      },
      error: (err) => {
        janela?.close();
        this.salvando.set(false);
        this.alert.error(err?.error?.message ?? 'Não foi possível registrar o óbito.');
      },
    });
  }

  /** Abre o PDF numa nova aba (ou baixa, se o navegador bloquear a aba). */
  verPdf(janelaAberta: Window | null = null): void {
    const item = this.internacao();
    if (!item) return;
    const janela = janelaAberta ?? window.open('', '_blank');
    this.service.pdf(item.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        if (janela) {
          janela.location.href = url;
        } else {
          const a = document.createElement('a');
          a.href = url;
          a.download = `relatorio-obito-${item.id}.pdf`;
          a.click();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      },
      error: (err) => {
        janela?.close();
        this.alert.error(err?.error?.message ?? 'Não foi possível gerar o PDF.');
      },
    });
  }
}

function agoraLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/** "2026-03-24T03:15:00" → "2026-03-24T03:15" (formato do datetime-local). */
function paraInput(valor: string | null | undefined): string {
  return valor ? valor.slice(0, 16) : '';
}
