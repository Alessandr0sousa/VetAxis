import { BaseEntity } from '../../../components/models/base-entity';

/** Item do estoque usado no serviço (quantidade na unidade de uso do item). */
export interface ServicoItemModel {
  itemId: number;
  quantidade: number;
  // Somente na resposta
  nome?: string;
  tipo?: 'MEDICAMENTO' | 'PRODUTO';
  unidade?: string;
  /** Preço de custo atual do item, por unidade de uso (null = sem custo cadastrado). */
  custoUnitario?: number | null;
  custoTotal?: number;
  ativo?: boolean;
}

export interface ServicoModel extends BaseEntity {
  /** Texto livre definido pela clínica. */
  categoria: string;
  descricao?: string | null;
  /** Preço de venda. */
  preco: number;
  /** Tempo reservado na agenda, em minutos (null = padrão da clínica para serviços). */
  duracaoMinutos?: number | null;
  /** Soma do custo dos itens do estoque (calculado pelo backend). */
  custo?: number;
  ativo: boolean;
  itens?: ServicoItemModel[];
  clinicaId?: number;
}
