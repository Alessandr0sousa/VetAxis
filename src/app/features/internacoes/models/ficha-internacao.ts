import { InternacaoEvolucaoResponseDTO } from './internacao.dto';

/**
 * Relatório de internamento (ficha de monitoramento do paciente internado), no formato do
 * formulário que a clínica já usava. Os códigos são os gravados pela API.
 */
export interface Opcao {
  valor: string;
  rotulo: string;
}

const op = (valor: string, rotulo: string): Opcao => ({ valor, rotulo });

export const FICHA = {
  especies: [op('CANINO', 'Canino'), op('FELINO', 'Felino'), op('OUTRA', 'Outra')],
  alimentacao: [op('SECA', 'Seca'), op('UMIDA', 'Úmida'), op('AMBAS', 'Ambas'), op('ESPECIAL', 'Especial')],
  formaAlimentacao: [op('ESPONTANEA', 'Espontânea'), op('FORCADA', 'Forçada'), op('VIA_SONDA', 'Via sonda')],
  estadoGeral: [op('ATIVO', 'Ativo'), op('APATICO', 'Apático')],
  simNao: [op('SIM', 'Sim'), op('NAO', 'Não')],
  presenca: [op('PRESENTE', 'Presente'), op('AUSENTE', 'Ausente')],
  aspectoUrina: [op('TURVO', 'Turvo'), op('LIMPIDO', 'Límpido'), op('HEMATURIA', 'Hematúria')],
  aspectoFezes: [
    op('NORMAL', 'Normal'),
    op('PASTOSA', 'Pastosa'),
    op('LIQUIDA', 'Líquida'),
    op('COM_SANGUE', 'Com sangue'),
    op('COM_MUCO', 'Com muco'),
    op('RESSECADA', 'Ressecada'),
    op('COM_PARASITAS', 'Com parasitas'),
  ],
  prognostico: [op('BOM', 'Bom'), op('RUIM', 'Ruim'), op('RESERVADO', 'Reservado')],
  testesRapidos: [op('4DX', '4Dx'), op('CINOMOSE', 'Cinomose'), op('PARVOVIROSE', 'Parvovirose'), op('FIV_FELV', 'FIV e FeLV')],
  mucosas: ['Normocorada', 'Hipocorada', 'Hiperêmica', 'Ictérica', 'Cianótica', 'Pálida'],
  exames: [
    {
      categoria: 'SANGUE',
      rotulo: 'Sangue',
      itens: [
        op('HEMOGRAMA', 'Hemograma'),
        op('TGP', 'TGP'),
        op('TGO', 'TGO'),
        op('GGT', 'GGT'),
        op('FA', 'FA'),
        op('UREIA', 'Ureia'),
        op('CREATININA', 'Creatinina'),
        op('PROTEINAS_TOTAIS', 'Proteínas totais e frações'),
        op('GLICOSE', 'Glicose'),
        op('COLESTEROL', 'Colesterol'),
        op('TRIGLICERIDEOS', 'Triglicerídeos'),
        op('BILIRRUBINAS', 'Bilirrubinas'),
        op('SDMA', 'SDMA'),
        op('CHEM10', 'Chem 10'),
      ],
    },
    {
      categoria: 'FEZES_PARASITOLOGICO',
      rotulo: 'Fezes (parasitológico)',
      itens: [op('PARASITOLOGICO_COMPLETO', 'Completo'), op('PARASITOLOGICO_MIF', 'MIF'), op('PARASITOLOGICO_DIRETO', 'Direto')],
    },
    {
      categoria: 'URINA',
      rotulo: 'Urina',
      itens: [op('URINALISE', 'Urinálise'), op('RPCU', 'RPCU'), op('UROCULTURA', 'Urocultura')],
    },
    {
      categoria: 'IMAGEM',
      rotulo: 'Imagem',
      itens: [op('RADIOGRAFIA', 'Radiografia'), op('ULTRASSONOGRAFIA', 'Ultrassonografia')],
    },
    {
      categoria: 'CARDIOLOGICOS',
      rotulo: 'Cardiológicos',
      itens: [op('ELETROCARDIOGRAMA', 'Eletrocardiograma'), op('PRESSAO_ARTERIAL', 'Pressão arterial')],
    },
  ],
} as const;

/** Rótulo de um código (ou o próprio texto, nos registros antigos digitados à mão). */
export function rotuloFicha(opcoes: readonly Opcao[], valor: unknown): string {
  if (valor === null || valor === undefined || valor === '') return '';
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  const texto = String(valor).trim();
  return opcoes.find((o) => o.valor === texto)?.rotulo ?? texto;
}

/** Lista gravada como texto ("SECA, UMIDA") ou array → rótulos separados por vírgula. */
export function rotulosFicha(opcoes: readonly Opcao[], valor: unknown): string {
  const itens = Array.isArray(valor) ? valor : typeof valor === 'string' ? valor.split(',') : [];
  return itens
    .map((v) => rotuloFicha(opcoes, String(v).trim()))
    .filter((v) => v)
    .join(', ');
}

export interface ItemFicha {
  rotulo: string;
  valor: string;
  /** Ocupa a linha inteira (textos longos). */
  largo?: boolean;
}

export interface SecaoFicha {
  titulo: string;
  itens: ItemFicha[];
}

/** Campos da evolução: os próprios (registros novos) ou o JSON de "descricao" (registros antigos). */
function camposDaEvolucao(e: InternacaoEvolucaoResponseDTO): Record<string, unknown> {
  const proprios = e as unknown as Record<string, unknown>;
  if (proprios['estadoGeral'] || proprios['suspeitaClinica'] || proprios['trCelsius'] != null) {
    return proprios;
  }
  try {
    const legado = JSON.parse(e.descricao ?? '') as Record<string, unknown>;
    if (!legado || typeof legado !== 'object' || Array.isArray(legado)) return proprios;
    const legadoExames = Array.isArray(legado['examesSolicitados']) ? (legado['examesSolicitados'] as string[]) : [];
    return {
      ...legado,
      conversaResponsavel: legado['conversadoResponsavel'],
      paMmHg: legado['paMmhg'],
      solicitacaoExames: legadoExames.length ? 'SIM' : legado['solicitacaoExames'],
      categoriasLegado: legadoExames,
    };
  } catch {
    return proprios;
  }
}

/** Seções da ficha, na ordem do formulário, só com o que foi preenchido. */
export function secoesDaFicha(e: InternacaoEvolucaoResponseDTO): SecaoFicha[] {
  const c = camposDaEvolucao(e);
  const t = (k: string) => (c[k] === null || c[k] === undefined ? '' : String(c[k]).trim());
  const unid = (k: string, u: string) => (t(k) ? `${t(k)} ${u}` : '');

  const exames: ItemFicha[] = [];
  const marcados = Array.isArray(c['exames']) ? (c['exames'] as string[]) : [];
  for (const grupo of FICHA.exames) {
    const nomes = grupo.itens.filter((i) => marcados.includes(i.valor)).map((i) => i.rotulo);
    const legado = Array.isArray(c['categoriasLegado']) && (c['categoriasLegado'] as string[]).includes(grupo.categoria);
    if (nomes.length || legado) exames.push({ rotulo: grupo.rotulo, valor: nomes.join(', ') || 'Solicitado' });
  }

  const secoes: SecaoFicha[] = [
    {
      titulo: 'Paciente e alimentação',
      itens: [
        { rotulo: 'Paciente', valor: t('nomePaciente') },
        { rotulo: 'Espécie', valor: rotuloFicha(FICHA.especies, c['especie']) },
        { rotulo: 'Suspeita clínica', valor: t('suspeitaClinica'), largo: true },
        { rotulo: 'Peso atual', valor: unid('pesoAtual', 'kg') },
        { rotulo: 'Alimentação', valor: rotulosFicha(FICHA.alimentacao, c['tipoAlimentacao']) },
        { rotulo: 'Alimento', valor: t('alimento') },
        { rotulo: 'Quantidade', valor: unid('quantidadeGramas', 'g') },
        { rotulo: 'Forma', valor: rotuloFicha(FICHA.formaAlimentacao, c['forma']) },
        { rotulo: 'Estado geral', valor: rotuloFicha(FICHA.estadoGeral, c['estadoGeral']) },
      ],
    },
    {
      titulo: 'Exames',
      itens: [
        { rotulo: 'Solicitação de exames', valor: rotuloFicha(FICHA.simNao, c['solicitacaoExames']) },
        ...exames,
        { rotulo: 'Testes rápidos', valor: rotulosFicha(FICHA.testesRapidos, c['testesRapidos']) },
        { rotulo: 'PCR', valor: rotuloFicha(FICHA.simNao, c['pcr']) },
        { rotulo: 'PCR realizado', valor: t('qualPcrRealizado') },
      ],
    },
    {
      titulo: 'Parâmetros fisiológicos',
      itens: [
        { rotulo: 'TR', valor: unid('trCelsius', 'ºC') },
        { rotulo: 'FC', valor: unid('fcBpm', 'bpm') },
        { rotulo: 'FR', valor: unid('frMpm', 'mpm') },
        { rotulo: 'PA', valor: unid('paMmHg', 'mmHg') },
        { rotulo: 'Mucosa', valor: t('mucosa') },
        { rotulo: 'Urina', valor: rotuloFicha(FICHA.presenca, c['urina']) },
        { rotulo: 'Aspecto da urina', valor: rotuloFicha(FICHA.aspectoUrina, c['aspectoUrina']) },
        { rotulo: 'Urinou (vezes)', valor: t('urinaVezes') },
        { rotulo: 'Fezes', valor: rotuloFicha(FICHA.presenca, c['fezes']) },
        { rotulo: 'Aspecto das fezes', valor: rotulosFicha(FICHA.aspectoFezes, c['aspectoFezes']) },
        { rotulo: 'Defecou (vezes)', valor: t('fezesVezes') },
        { rotulo: 'Vômito', valor: rotuloFicha(FICHA.simNao, c['vomito']) },
        { rotulo: 'Conteúdo do vômito', valor: t('vomitoConteudo') },
        { rotulo: 'Vomitou (vezes)', valor: t('vomitoVezes') },
        { rotulo: 'Aspecto do vômito', valor: t('vomitoAspecto') },
        { rotulo: 'Houve visita', valor: rotuloFicha(FICHA.simNao, c['houveVisita']) },
      ],
    },
    {
      titulo: 'Conversa com o responsável',
      itens: [{ rotulo: 'O que foi conversado', valor: t('conversaResponsavel'), largo: true }],
    },
    {
      titulo: 'Prognóstico',
      itens: [
        { rotulo: 'Prognóstico', valor: rotuloFicha(FICHA.prognostico, c['prognostico']) },
        { rotulo: 'Indicação de alta', valor: rotuloFicha(FICHA.simNao, c['indicacaoAlta']) },
        { rotulo: 'Conduta', valor: (e.conduta ?? '').trim(), largo: true },
      ],
    },
  ];

  return secoes
    .map((s) => ({ ...s, itens: s.itens.filter((i) => i.valor) }))
    .filter((s) => s.itens.length > 0);
}

/** Resumo de uma linha para a linha do tempo (estado geral e prognóstico). */
export function resumoDaFicha(e: InternacaoEvolucaoResponseDTO): string {
  const c = camposDaEvolucao(e);
  const partes = [
    rotuloFicha(FICHA.estadoGeral, c['estadoGeral']),
    c['prognostico'] ? `Prognóstico ${rotuloFicha(FICHA.prognostico, c['prognostico']).toLowerCase()}` : '',
    c['indicacaoAlta'] === 'SIM' ? 'Indicação de alta' : '',
  ];
  return partes.filter((p) => p).join(' · ');
}

/** Espécie do cadastro do pet ("Cão", "Canina", "Gato"...) → opção da ficha. */
export function especieDaFicha(especie: string | null | undefined): string {
  const e = (especie ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
  if (!e) return '';
  if (/^(cao|caes|canin|cachorr|dog)/.test(e)) return 'CANINO';
  if (/^(gat|felin|cat)/.test(e)) return 'FELINO';
  return 'OUTRA';
}

const normalizarTexto = (v: unknown) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .trim();

/** Texto digitado/escolhido numa lista de sugestões (rótulo ou código) → código da ficha. */
export function codigoFicha(opcoes: readonly Opcao[], texto: unknown): string | null {
  const alvo = normalizarTexto(texto);
  if (!alvo) return null;
  return opcoes.find((o) => normalizarTexto(o.rotulo) === alvo || normalizarTexto(o.valor) === alvo)?.valor ?? null;
}
