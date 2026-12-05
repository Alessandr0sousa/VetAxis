import { Component, EventEmitter, Input, OnChanges, OnInit, Output, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Pet } from '../../models/pet';
import { ClientesService } from '@features/clientes';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { Cliente } from '../../models/cliente';
import { Especie, Pelagem, Temperamento, getRacasPorEspecie } from '../../models/enum-model';

@Component({
  selector: 'app-pet-form',
  standalone: true, // importante para standalone
  imports: [ReactiveFormsModule],
  templateUrl: './pet-form.html',
  styleUrls: ['./pet-form.scss'],
})
export class PetForm implements OnInit, OnChanges {
  @Input() dto?: Pet;
  @Output() cancelar = new EventEmitter<void>();
  @Output() salvar = new EventEmitter<Pet>();

  petForm!: FormGroup;

  readonly clientes = signal<Cliente[]>([]);
  clienteId?: number;

  especies = Object.values(Especie);
  pelagens = Object.values(Pelagem);
  temperamentos = Object.values(Temperamento);

  readonly racasSelecionadas = signal<string[]>([]);

  constructor(
    private fb: FormBuilder,
    private clienteService: ClientesService,
    private userProfileService: UserProfileService,
    private alertService: AlertService
  ) {
    this.petForm = this.fb.group({
      nome: ['', Validators.required],
      sexo: ['', Validators.required],
      esterilizacao: [false],
      nascimento: ['', Validators.required],
      especie: ['', Validators.required],
      raca: [''],
      pelagem: [''],
      temperamento: [''],
      microchip: [false],
      chip: [],
      status: [true],
      cliente: [null, Validators.required],
      clienteNome: ['', Validators.required],
    });
  }

  ngOnInit(): void {
    this.listarClientes();
  }

  ngOnChanges(): void {
    if (this.dto) {
      this.petForm.patchValue({
        ...this.dto,
        clienteNome: this.dto.cliente?.nome ?? '',
      });
      this.onEspecieChange(String(this.dto.especie ?? ''));
    } else {
      this.petForm.reset();
    }
  }

  onEspecieChange(valor: string) {
    const especie = valor as Especie;
    this.racasSelecionadas.set(getRacasPorEspecie(especie));
  }

  onClienteSelecionado(event: Event) {
    const input = event.target as HTMLInputElement;
    const nomeSelecionado = input.value;

    // procura o cliente pelo nome
    const cliente = this.clientes().find((c) => c.nome === nomeSelecionado);

    if (cliente) {
      // atualiza o form com o objeto completo
      this.petForm.patchValue({
        cliente: cliente,
      });
    }
  }

  listarClientes() {
    return this.clienteService.listar(0, 500).subscribe({
      next: (data) => this.clientes.set(data.content ?? []),
      error: (err) => console.error('Erro ao carregar clientes', err),
    });
  }

  salvarPet(): void {
    if (this.petForm.invalid) {
      this.petForm.markAllAsTouched();
      return;
    }

    const clinicaId = this.userProfileService.getClinicaId();
    if (!this.userProfileService.isProfileValid() || clinicaId <= 0) {
      this.alertService.error('Perfil de usuário inválido. Por favor, faça login novamente.');
      return;
    }

    const formValue = this.petForm.value;
    if (!formValue.cliente?.id) {
      this.petForm.get('clienteNome')?.setErrors({ required: true });
      this.alertService.warning('Selecione um responsável válido da lista.');
      return;
    }

    const pet: Pet = {
      ...(this.dto ?? {}),
      ...formValue,
      clienteId: formValue.cliente.id,
      esterilizacao: formValue.esterilizacao ?? false,
      microchip: formValue.microchip ?? false,
      status: formValue.status ?? false,
      clinicaId,
    };
    delete (pet as any).clienteNome;
    delete (pet as any).cliente;

    this.salvar.emit(pet);
  }

  cancelarPet() {
    this.petForm.reset();
    this.cancelar.emit();
  }
}
