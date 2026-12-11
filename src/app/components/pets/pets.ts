import { Component, inject } from '@angular/core';
import { HistoricoModalService } from '../shared/historico-modal/historico-modal.service';
import { contemTexto } from '@shared/utils';
import { Columns } from '../models/columns';
import { PetService } from '@features/pets';
import { RecursosDoPlanoService } from '@features/planos';
import { Pet } from './../models/pet';
import { GenericList } from './../shared/generic-list/generic-list';
import { PetForm } from './pet-form/pet-form';

@Component({
  selector: 'app-pets',
  standalone: true,
  imports: [GenericList],
  templateUrl: './pets.html',
  styleUrls: ['./pets.scss'],
})
export class Pets {
  petService = inject(PetService);
  private readonly historico = inject(HistoricoModalService);
  private readonly plano = inject(RecursosDoPlanoService);
  petForm = PetForm;
  icone = 'fa-solid fa-paw';

  petColumns: Columns<Pet>[] = [
    { header: 'Nome', field: 'nome' },
    { header: 'Espécie', field: 'especie' },
    { header: 'Status', field: (p: Pet) => (p.status ? 'Ativo' : 'Inativo') },
    { header: 'Responsável', field: 'cliente.nome' },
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
          type: 'historico',
          class: 'btn btn-sm',
          icon: 'fa-solid fa-clock-rotate-left',
          title: 'Histórico',
          callback: (p: Pet) => this.historico.abrirPet(p.id!),
          // O Freemium não inclui o histórico do pet
          visivel: () => this.plano.recursos().historicoPet,
        },
        {
          type: 'consultar',
          class: 'btn btn-sm',
          icon: 'fa-solid fa-calendar-plus',
          title: 'Agendar consulta',
          callback: '',
        },
      ],
    },
  ];

  constructor() {
    this.plano.carregar().subscribe();
  }

  filtrarPets(pet: Pet, filtro: string): boolean {
    return contemTexto(filtro, pet.nome, pet.especie, pet.raca, pet.cliente?.nome);
  }
}
