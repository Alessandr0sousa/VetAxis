import { Component, EventEmitter, Input, OnChanges, OnInit, Output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Pet } from '../../models/pet';
import { ClientesService } from '@features/clientes';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { Cliente } from '../../models/cliente';
import { Especie, Pelagem, Racas, Temperamento, getRacasPorEspecie } from '../../models/enum-model';

const RACAS_TODAS = [...new Set(Racas.map((r) => r.nome))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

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

  readonly racasSelecionadas = signal<string[]>(RACAS_TODAS);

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

    // A lista de raças acompanha a espécie assim que ela é escolhida (no "change", que só dispara
    // ao sair do campo, o clique em Raça abria a lista ainda vazia).
    this.petForm
      .get('especie')!
      .valueChanges.pipe(takeUntilDestroyed())
      .subscribe((valor) => this.atualizarRacas(valor));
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
    } else {
      this.petForm.reset();
    }
  }

  /**
   * Raças da espécie (sem diferenciar maiúsculas; "gato"/"cachorro" valem como Felino/Canino);
   * sem espécie reconhecida, todas as raças.
   */
  private atualizarRacas(valor: unknown): void {
    const texto = String(valor ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const popular: Record<string, string> = { gato: 'felino', gata: 'felino', cachorro: 'canino', cachorra: 'canino', cao: 'canino' };
    const alvo = popular[texto] ?? texto;
    const especie = this.especies.find((e) => e.toLowerCase() === alvo);
    this.racasSelecionadas.set(especie ? getRacasPorEspecie(especie) : RACAS_TODAS);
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
