import { InternacaoResponseDTO } from './internacao.dto';

export type SimNao = 'SIM' | 'NAO';

/** Destino do corpo (as chaves são as mesmas da API). */
export const DESTINOS_CORPO: { valor: string; rotulo: string }[] = [
  { valor: 'ENTREGUE_TUTOR', rotulo: 'Entregue ao tutor' },
  { valor: 'CREMACAO_INDIVIDUAL', rotulo: 'Cremação individual' },
  { valor: 'CREMACAO_COLETIVA', rotulo: 'Cremação coletiva' },
  { valor: 'SEPULTAMENTO', rotulo: 'Sepultamento' },
  { valor: 'NECROPSIA', rotulo: 'Encaminhado para necropsia' },
  { valor: 'RECOLHIMENTO', rotulo: 'Recolhimento (empresa especializada)' },
  { valor: 'OUTRO', rotulo: 'Outro' },
];

export interface InternacaoObitoPayload {
  veterinarioId: number;
  dataHoraObito: string;
  causa: string;
  circunstancias?: string | null;
  reanimacao?: SimNao | null;
  reanimacaoDescricao?: string | null;
  eutanasia?: SimNao | null;
  eutanasiaMotivo?: string | null;
  eutanasiaAutorizada?: boolean | null;
  necropsia?: SimNao | null;
  destinoCorpo?: string | null;
  tutorComunicadoEm?: string | null;
  observacoes?: string | null;
}

export interface InternacaoObito extends InternacaoObitoPayload {
  id: number;
  internacaoId: number;
  veterinarioNome: string | null;
}

export interface InternacaoObitoSalvo {
  obito: InternacaoObito;
  internacao: InternacaoResponseDTO;
}
