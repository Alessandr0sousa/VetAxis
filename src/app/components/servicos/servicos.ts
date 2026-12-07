import { Component, inject } from '@angular/core';
import { PERFIS_ADMIN } from '@infrastructure/guards';
import { UserProfileService } from '@infrastructure/storage';
import { ServicoModel, ServicoService } from '@features/servicos';
import { contemTexto } from '@shared/utils';
import { GenericList } from '../shared/generic-list/generic-list';
import { Columns } from '../models/columns';
import { ServicosForm } from './servicos-form/servicos-form';

const moeda = (v: number | null | undefined): string =>
  Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Catálogo de serviços: a equipe consulta; só ADMIN (e o autônomo) cadastra, edita e exclui. */
@Component({
  selector: 'app-servicos',
  imports: [GenericList],
  templateUrl: './servicos.html',
  styleUrl: './servicos.scss',
})
export class Servicos {
  readonly servicoService = inject(ServicoService);
  readonly podeGerenciar = inject(UserProfileService).possuiPerfil(PERFIS_ADMIN);
  readonly servicosForm = ServicosForm;
  readonly icone = 'fa-solid fa-plus';

  readonly colunas: Columns<ServicoModel>[] = [
    { header: 'Nome', field: 'nome' },
    { header: 'Categoria', field: 'categoria' },
    { header: 'Custo', field: (s: ServicoModel) => moeda(s.custo) },
    { header: 'Preço', field: (s: ServicoModel) => moeda(s.preco) },
    { header: 'Situação', field: (s: ServicoModel) => (s.ativo ? 'Ativo' : 'Inativo') },
    {
      header: 'Ações',
      actions: [
        {
          type: 'edit',
          class: 'btn btn-sm',
          icon: 'fa-regular fa-pen-to-square',
          title: 'Editar',
          callback: '',
          roles: PERFIS_ADMIN,
        },
        {
          type: 'delete',
          class: 'btn btn-sm',
          icon: 'fa-regular fa-trash-can',
          title: 'Excluir',
          callback: '',
          roles: PERFIS_ADMIN,
          confirmacao: (s: ServicoModel) =>
            `Excluir o serviço "${s.nome}"? Para apenas parar de oferecê-lo, edite e marque como inativo.`,
        },
      ],
    },
  ];

  filtrarServicos(s: ServicoModel, filtro: string): boolean {
    return contemTexto(filtro, s.nome, s.categoria, s.descricao ?? '');
  }
}
