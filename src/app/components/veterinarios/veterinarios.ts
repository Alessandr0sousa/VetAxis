import { VeterinarioModel } from './../models/veterinario-model';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { PERFIS_ADMIN } from '@infrastructure/guards';
import { contemTexto, formatarTelefone } from '@shared/utils';
import { AcessoVeterinario, VeterinarioService } from '@features/veterinarios';
import { AlertService } from '@shared/services';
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
  private readonly alert = inject(AlertService);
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
          type: 'acesso',
          class: 'btn btn-sm',
          icon: 'fa-solid fa-key',
          title: 'Acesso ao Vetlume',
          callback: (v: VeterinarioModel) => this.abrirAcesso(v),
          roles: PERFIS_ADMIN,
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

  // ---- Acesso ao Vetlume: o veterinário que já tem conta entra aqui com o mesmo login ----

  readonly acessoVet = signal<VeterinarioModel | null>(null);
  readonly acesso = signal<AcessoVeterinario | null>(null);
  readonly acessoCarregando = signal(false);

  abrirAcesso(vet: VeterinarioModel): void {
    this.acessoVet.set(vet);
    this.acesso.set(null);
    this.acessoCarregando.set(true);
    this.vetService.acesso(vet.id!).subscribe({
      next: (a) => {
        this.acesso.set(a);
        this.acessoCarregando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.acessoCarregando.set(false);
        this.fecharAcesso();
        this.alert.error(err.error?.message || 'Erro ao consultar o acesso.');
      },
    });
  }

  fecharAcesso(): void {
    this.acessoVet.set(null);
  }

  /** Dá, suspende ou reativa o acesso; passando dos usuários do plano, pede a confirmação da cobrança extra. */
  definirAcesso(ativo: boolean, confirmarCobrancaExtra = false): void {
    const vet = this.acessoVet();
    if (!vet) return;
    this.acessoCarregando.set(true);
    this.vetService.definirAcesso(vet.id!, ativo, confirmarCobrancaExtra).subscribe({
      next: (a) => {
        this.acesso.set(a);
        this.acessoCarregando.set(false);
        this.alert.success(ativo ? 'Acesso liberado.' : 'Acesso suspenso.');
      },
      error: async (err: HttpErrorResponse) => {
        this.acessoCarregando.set(false);
        if (err.status === 409 && err.error?.detalhes?.codigo === 'COBRANCA_USUARIO_EXTRA') {
          if (await this.alert.confirm(`${err.error.message} Confirmar?`, 'Usuário extra')) this.definirAcesso(ativo, true);
          return;
        }
        this.alert.error(err.error?.message || 'Erro ao salvar o acesso.');
      },
    });
  }

  async removerAcesso(): Promise<void> {
    const vet = this.acessoVet();
    if (!vet || !(await this.alert.confirm(`Retirar o acesso de ${vet.nome} a esta clínica? O cadastro e o histórico dele continuam aqui.`, 'Retirar acesso'))) return;
    this.acessoCarregando.set(true);
    this.vetService.removerAcesso(vet.id!).subscribe({
      next: () => {
        this.acesso.set({ situacao: 'SEM_ACESSO', nome: this.acesso()?.nome ?? null });
        this.acessoCarregando.set(false);
        this.alert.success('Acesso retirado.');
      },
      error: (err: HttpErrorResponse) => {
        this.acessoCarregando.set(false);
        this.alert.error(err.error?.message || 'Erro ao retirar o acesso.');
      },
    });
  }

  filtrarVets(vet: VeterinarioModel, filtro: string): boolean {
    return contemTexto(filtro, vet.nome, vet.crmv, vet.telefone, vet.email, vet.especialidade);
  }
}
