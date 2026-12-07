import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { UserProfileService } from '@infrastructure/storage';
import { RecursosPlano } from '../models/plano.model';
import { PlanoService } from './plano.service';

/** Clínicas e planos pagos têm todas as telas. */
const TODOS: RecursosPlano = { exames: true, vacinas: true, historicoPet: true, financeiro: true };

/**
 * Telas incluídas no plano da conta logada (o Freemium não tem agenda de exames e vacinas nem
 * histórico do pet). Só o autônomo pode estar no Freemium: para os demais, tudo liberado sem
 * consultar a API. Fica em cache por conta (clínica): outra conta logada carrega de novo.
 */
@Injectable({ providedIn: 'root' })
export class RecursosDoPlanoService {
  private readonly planos = inject(PlanoService);
  private readonly perfil = inject(UserProfileService);
  private cache: { clinicaId: number; recursos$: Observable<RecursosPlano> } | null = null;

  /** Último valor carregado (para menus e listas). */
  readonly recursos = signal<RecursosPlano>(TODOS);

  carregar(): Observable<RecursosPlano> {
    if (!this.perfil.ehAutonomo()) {
      this.recursos.set(TODOS);
      return of(TODOS);
    }
    const clinicaId = this.perfil.getClinicaId();
    if (this.cache?.clinicaId !== clinicaId) {
      const recursos$ = this.planos.meu().pipe(
        map((p) => p.recursos ?? TODOS),
        // Sem resposta da API, não esconde nada: o backend continua barrando o que o plano não inclui
        catchError(() => of(TODOS)),
        tap((r) => this.recursos.set(r)),
        shareReplay(1),
      );
      this.cache = { clinicaId, recursos$ };
    }
    return this.cache.recursos$;
  }
}
