import { Location } from '@angular/common';
import { ChangeDetectorRef, Component } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ReactiveFormsModule } from '@angular/forms';
import { EspecialidadeVeterinaria, VeterinarioModel } from '../../models/veterinario-model';
import { Customservice } from '@shared/services';
import { AlertService } from '@shared/services';
import { UserProfileService } from '@infrastructure/storage';
import { ViaCepService } from '@shared/services';
import { BaseForm } from '../../shared/base-form/base-form';

@Component({
  selector: 'app-veterinarios-form',
  imports: [ReactiveFormsModule],
  templateUrl: './veterinarios-form.html',
  styleUrl: './veterinarios-form.scss',
})
export class VeterinariosForm extends BaseForm<VeterinarioModel> {
  especialidades = Object.values(EspecialidadeVeterinaria);

  constructor(
    fb: FormBuilder,
    viaCep: ViaCepService,
    customService: Customservice,
    cdr: ChangeDetectorRef,
    location: Location,
    private userProfileService: UserProfileService,
    private alertService: AlertService,
  ) {
    super(fb, viaCep, customService, cdr, location);
  }

  override ngOnInit(): void {
    super.ngOnInit();
  }

  protected buildForm(): void {
    this.form = this.fb.group({
      nome: ['', [Validators.required, Validators.minLength(3)]],
      cpf: ['', [Validators.required, Validators.minLength(14), Validators.maxLength(14)]],
      telefone: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      crmv: ['', [Validators.required]],
      especialidade: ['', [Validators.required]],
      status: [true],
      endereco: this.fb.group({
        logradouro: ['', Validators.required],
        numero: ['', Validators.required],
        bairro: ['', Validators.required],
        cidade: ['', Validators.required],
        uf: ['', [Validators.required, Validators.maxLength(2)]],
        cep: ['', Validators.required],
      }),
      clinicaId: [this.userProfileService.getClinicaId(), Validators.required],
    });
  }

  override salvarForm(): void {
    const clinicaId = this.userProfileService.getClinicaId();
    if (!this.userProfileService.isProfileValid() || clinicaId <= 0) {
      this.alertService.error('Perfil de usuário inválido. Por favor, faça login novamente.');
      return;
    }

    this.form.get('clinicaId')?.setValue(clinicaId);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.alertService.warning('Preencha todos os campos obrigatórios.');
      return;
    }
    super.salvarForm();
  }
}
