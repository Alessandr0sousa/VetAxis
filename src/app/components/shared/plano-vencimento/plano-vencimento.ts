import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlanoConta } from '@features/planos';
import { UserProfileService } from '@infrastructure/storage';

/** O alerta aparece a partir de quantos dias antes do vencimento. */
export const AVISAR_VENCIMENTO_EM_DIAS = 10;

/** Dias de hoje até o vencimento do plano (0 = vence hoje); null = sem vencimento. */
export function diasParaVencer(plano: PlanoConta | null): number | null {
  if (!plano?.vencimento) return null;
  const [a, m, d] = plano.vencimento.split('-').map(Number);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  return Math.round((new Date(a, m - 1, d).getTime() - hoje.getTime()) / 86_400_000);
}

/** Tela em que o usuário muda o plano da conta: ADMIN e autônomo assinam; o ADMIN_SISTEMA define. null = não pode. */
export function rotaParaMudarPlano(perfil: UserProfileService): string | null {
  if (perfil.possuiPerfil(['ADMIN'])) return '/meu-plano';
  return perfil.possuiPerfil(['ADMIN_SISTEMA']) ? '/configuracoes/planos' : null;
}

/**
 * Alerta da tela inicial: quantos dias faltam para o plano vencer (ou que já venceu), o que muda
 * na conta e o botão para atualizar o plano (autônomo, ADMIN da clínica e ADMIN_SISTEMA).
 */
@Component({
  selector: 'app-plano-vencimento',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './plano-vencimento.html',
  styleUrl: './plano-vencimento.scss',
})
export class PlanoVencimento {
  readonly plano = input<PlanoConta | null>(null);
  readonly rotaPlano = rotaParaMudarPlano(inject(UserProfileService));

  readonly alerta = computed(() => {
    const p = this.plano();
    const dias = diasParaVencer(p);
    if (!p || dias === null || (!p.vencido && dias > AVISAR_VENCIMENTO_EM_DIAS)) return null;

    const data = p.vencimento!.split('-').reverse().join('/');
    const telas = 'o financeiro, o histórico do pet e a agenda de exames e vacinas';
    if (p.vencido) {
      return {
        vencido: true,
        titulo: `O plano ${p.planoRotulo} venceu em ${data}`,
        detalhe: p.emTeste
          ? `Estão bloqueados ${telas}, e valem os limites do plano ${p.planoEfetivoRotulo}. Seus dados continuam guardados.`
          : `A conta está com os limites do plano ${p.planoEfetivoRotulo}.`,
      };
    }
    return {
      vencido: false,
      titulo: dias <= 0
        ? `O plano ${p.planoRotulo} vence hoje`
        : `${dias === 1 ? 'Falta 1 dia' : `Faltam ${dias} dias`} para o plano ${p.planoRotulo} vencer`,
      detalhe: p.emTeste
        ? `Sem pagamento, depois de ${data} ficam bloqueados ${telas}, e passam a valer os limites do plano Freemium.`
        : `Sem renovação, depois de ${data} passam a valer os limites do plano Freemium.`,
    };
  });
}
