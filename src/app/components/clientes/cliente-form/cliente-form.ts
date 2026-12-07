import { ChangeDetectorRef, Component, signal } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { ReactiveFormsModule } from '@angular/forms';
import { Cliente } from '../../models/cliente';
import { Customservice } from '@shared/services';
import { Estado, IbgeService } from '@shared/services';
import { ViaCepService } from '@shared/services';
import { UserProfileService } from '@infrastructure/storage';
import { AlertService } from '@shared/services';
import { BaseForm } from '../../shared/base-form/base-form';
import { Location } from '@angular/common';

@Component({
  selector: 'app-cliente-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './cliente-form.html',
  styleUrls: ['./cliente-form.scss'],
})
export class ClienteForm extends BaseForm<Cliente> {
  readonly estados = signal<Estado[]>([]);
  readonly municipios = signal<{ id: number; nome: string }[]>([]);

  constructor(
    private ibgeService: IbgeService,
    fb: FormBuilder,
    viaCep: ViaCepService,
    customService: Customservice,
    cdr: ChangeDetectorRef,
    location: Location,
    private userProfileService: UserProfileService,
    private alertService: AlertService,
  ) {
    super(fb, viaCep, customService, cdr, location);

    this.ibgeService.listarEstados().subscribe((dados) => {
      this.estados.set(dados.sort((a, b) => a.nome.localeCompare(b.nome)));
    });
  }

  protected buildForm(): void {
    this.form = this.fb.group({
      nome: ['', Validators.required],
      // CPF e e-mail do tutor são opcionais; se preenchidos, são validados.
      cpf: ['', [Validators.minLength(14), Validators.maxLength(14)]],
      telefone: ['', [Validators.required, Validators.maxLength(15)]],
      email: ['', [Validators.email]],
      endereco: this.fb.group({
        logradouro: ['', Validators.required],
        numero: ['', Validators.required],
        bairro: ['', Validators.required],
        cidade: ['', Validators.required],
        uf: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(2)]],
        cep: ['', [Validators.minLength(9), Validators.maxLength(9)]],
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

  buscarMunicipiosPorEstado(sigla: string) {
    const estado = this.estados().find((e) => e.sigla === sigla);
    if (estado) {
      this.ibgeService.listarMunicipiosPorEstado(estado.id).subscribe((dados) => {
        this.municipios.set(dados.sort((a, b) => a.nome.localeCompare(b.nome)));
      });
    }
  }
}
