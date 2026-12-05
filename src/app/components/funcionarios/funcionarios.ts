import { FuncionarioModel } from './../models/funcionario-model';
import { FuncionarioService } from '@features/funcionarios';
import { Component, inject } from '@angular/core';
import { contemTexto, formatarCPF, formatarTelefone } from '@shared/utils';
import { GenericList } from '../shared/generic-list/generic-list';
import { FuncionariosForm } from './funcionarios-form/funcionarios-form';
import { Columns } from '../models/columns';

@Component({
  selector: 'app-funcionarios',
  standalone: true,
  imports: [GenericList],
  templateUrl: './funcionarios.html',
  styleUrl: './funcionarios.scss',
})
export class Funcionarios {
  funcionarioService = inject(FuncionarioService);
  funcionariosForm = FuncionariosForm;
  icone = 'fa-solid fa-user-plus';

  funcionarioColumns: Columns<FuncionarioModel>[] = [
    { header: 'Nome', field: 'nome' },
    { header: 'CPF', field: (f: FuncionarioModel) => formatarCPF(f.cpf) },
    { header: 'Telefone', field: (f: FuncionarioModel) => formatarTelefone(f.telefone) },
    { header: 'E-mail', field: 'email' },
    { header: 'Cargo', field: 'cargo' },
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
      ]
    }
  ];

  filtrarFuncionarios(func: FuncionarioModel, filtro: string): boolean {
    return contemTexto(filtro, func.nome, func.cpf, func.telefone, func.email, func.cargo);
  }
}
