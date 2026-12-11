import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ClinicaService } from '@features/clinicas';
import {
  InternacaoEvolucaoResponseDTO,
  InternacaoResponseDTO,
  InternacaoService,
  SecaoFicha,
  rotuloFicha,
  FICHA,
  especieDaFicha,
  secoesDaFicha,
} from '@features/internacoes';
import { UserProfileService } from '@infrastructure/storage';
import { Pet } from '../../models/pet';
import { formatarData, getStatusLabel } from '../internacao-ui.utils';

interface EvolucaoDoRelatorio {
  id: number;
  dataHora: string;
  veterinarioNome: string;
  proximaReavaliacao?: string | null;
  secoes: SecaoFicha[];
  descricao: string | null;
}

/**
 * Relatório de internamento para impressão/PDF: dados da internação e todas as fichas de
 * monitoramento em ordem cronológica, nas seções do formulário.
 */
@Component({
  selector: 'app-internacao-relatorio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Sem encapsulamento: as regras de @media print precisam esconder o resto da página.
  encapsulation: ViewEncapsulation.None,
  templateUrl: './internacao-relatorio.html',
  styleUrl: './internacao-relatorio.scss',
})
export class InternacaoRelatorio {
  private readonly internacaoService = inject(InternacaoService);
  private readonly clinicaService = inject(ClinicaService);
  private readonly perfil = inject(UserProfileService);

  readonly internacao = input.required<InternacaoResponseDTO>();
  readonly pet = input<Pet | null>(null);
  readonly fechar = output<void>();

  readonly carregando = signal(true);
  readonly erro = signal(false);
  readonly evolucoes = signal<EvolucaoDoRelatorio[]>([]);

  readonly clinica = (() => {
    const p = this.perfil.getUserProfile();
    return {
      nome: p?.autonomo ? p?.nome || 'Veterinário autônomo' : p?.clinicaNome || 'Vetlume',
      logo: this.clinicaService.urlLogo(p?.clinicaLogo) || '/assets/img/marca/icone.png',
    };
  })();

  readonly emitidoEm = new Date().toLocaleString('pt-BR');
  readonly formatarData = formatarData;
  readonly getStatusLabel = getStatusLabel;

  constructor() {
    // Fica direto no <body>: na impressão o resto da página é ocultado (ver @media print).
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    document.body.appendChild(host);
    inject(DestroyRef).onDestroy(() => host.remove());

    effect(() => this.carregar(this.internacao().id));
  }

  private carregar(id: number): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.internacaoService.listarEvolucoes(id, 0, 500).subscribe({
      next: (res) => {
        const lista = [...(res.content ?? [])].sort(
          (a, b) => new Date(a.dataHora).getTime() - new Date(b.dataHora).getTime(),
        );
        this.evolucoes.set(lista.map((e) => this.paraRelatorio(e)));
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set(true);
        this.carregando.set(false);
      },
    });
  }

  private paraRelatorio(e: InternacaoEvolucaoResponseDTO): EvolucaoDoRelatorio {
    return {
      id: e.id,
      dataHora: e.dataHora,
      veterinarioNome: e.veterinarioNome,
      proximaReavaliacao: e.proximaReavaliacao,
      secoes: secoesDaFicha(e),
      descricao: e.descricao,
    };
  }

  especie(): string {
    const especie = this.pet()?.especie;
    return especie ? rotuloFicha(FICHA.especies, especieDaFicha(especie)) || especie : '-';
  }

  imprimir(): void {
    window.print();
  }

  onFechar(): void {
    this.fechar.emit();
  }
}
