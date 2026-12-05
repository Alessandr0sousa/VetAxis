import { VeterinarioModel } from './../models/veterinario-model';
import { Component, inject } from '@angular/core';
import { PERFIS_ADMIN } from '@infrastructure/guards';
import { contemTexto, formatarTelefone } from '@shared/utils';
import { VeterinarioService } from '@features/veterinarios';
import { VeterinariosForm } from './veterinarios-form/veterinarios-form';
import { GenericList } from '../shared/generic-list/generic-list';
import { Columns } from '../models/columns';

@Component({
  selector: 'app-veterinarios',
  standalone: true,
  imports: [GenericList],
  templateUrl: './veterinarios.html'
})
export class Veterinarios {
  vetService = inject(VeterinarioService);
  vetForm = VeterinariosForm;
  icone = 'fa-solid fa-user-doctor';

  vetColumns: Columns<VeterinarioModel>[] = [
  { header: 'Nome', field: 'nome' },
  { header: 'CRMV', field: 'crmv' },
  { header: 'Telefone', field: (v: VeterinarioModel) => formatarTelefone(v.telefone) },
  { header: 'E-mail', field: 'email' },
  { header: 'Especialidade', field: 'especialidade' },
  {
      header: 'Ações',
      actions: [
        {
          type: 'edit',
          class: 'btn btn-sm',
          icon: 'fa-regular fa-pen-to-square',
          title: 'Editar',
          callback: '',
        },
        {
          type: 'delete',
          class: 'btn btn-sm',
          icon: 'fa-regular fa-trash-can',
          title: 'Remover desta clínica',
          callback: '',
          roles: PERFIS_ADMIN,
          confirmacao: (v: VeterinarioModel) =>
            `Remover ${v.nome} desta clínica? A escala dele aqui também será apagada. ` +
            'O cadastro continua disponível para as outras clínicas em que ele atende.',
        },
      ]
    }
];

  /** O POST de um veterinário já cadastrado em outra clínica só cria o vínculo e devolve o cadastro existente. */
  mensagemAposSalvar = (_enviado: VeterinarioModel, resposta: VeterinarioModel): string | null =>
    resposta.vinculadoExistente
      ? 'Veterinário já cadastrado no sistema: foi vinculado a esta clínica com os dados do cadastro existente.'
      : null;

  filtrarVets(vet: VeterinarioModel, filtro: string): boolean {
    return contemTexto(filtro, vet.nome, vet.crmv, vet.telefone, vet.email, vet.especialidade);
  }
}
