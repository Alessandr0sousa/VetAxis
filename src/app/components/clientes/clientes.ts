import { Component, inject } from '@angular/core';
import { contemTexto, formatarCPF, formatarTelefone } from '@shared/utils';
import { GenericList } from '../shared/generic-list/generic-list';
import { Cliente } from './../models/cliente';
import { ClientesService } from '@features/clientes';
import { ClienteForm } from './cliente-form/cliente-form';
import { Columns } from '../models/columns';

@Component({
  selector: 'app-clientes',
  standalone: true,
  imports: [GenericList],
  templateUrl: './clientes.html',
  styleUrls: ['./clientes.scss'],
})
export class Clientes {
  clienteService = inject(ClientesService);
  clienteForm = ClienteForm;
  icone = 'fa-solid fa-user-plus';

  clienteColumns: Columns<Cliente>[] = [
    { header: 'Nome', field: 'nome' },
    { header: 'CPF', field: (c: Cliente) => formatarCPF(c.cpf) },
    { header: 'Telefone', field: (c: Cliente) => formatarTelefone(c.telefone) },
    { header: 'E-mail', field: 'email' },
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

  filtrarClientes(cli: Cliente, filtro: string): boolean {
    return contemTexto(filtro, cli.nome, cli.cpf, cli.telefone, cli.email);
  }

}
