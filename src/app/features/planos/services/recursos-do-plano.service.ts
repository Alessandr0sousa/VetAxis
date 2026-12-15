import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { UserProfileService } from '@infrastructure/storage';
import { RecursosPlano } from '../models/plano.model';
import { PlanoService } from './plano.service';

/** Sem resposta da API, não esconde nada (o backend continua barrando o que o plano não inclui). */
const TODOS: RecursosPlano = {
  exames: true,
  vacinas: true,
  historicoPet: true,
  financeiro: true,
  internacao: true,
  internacaoLeitura: true,
  fiscal: true,
};

/**
 * Telas incluídas no plano e nos módulos da conta logada (o Freemium não tem agenda de exames e
 * vacinas nem histórico do pet; internação e NFS-e dependem dos módulos). Fica em cache por conta
 * (clínica): outra conta logada carrega de novo; recarregar() busca de novo (ex.: módulo contratado).
 */
@Injectable({ providedIn: 'root' })
export class RecursosDoPlanoService {
  private readonly planos = inject(PlanoService);
  private readonly perfil = inject(UserProfileService);
  private cache: { clinicaId: number; recursos$: Observable<RecursosPlano> } | null = null;

  /** Último valor carregado (para menus e listas). */
  readonly recursos = signal<RecursosPlano>(TODOS);

  carregar(): Observable<RecursosPlano> {
    const clinicaId = this.perfil.getClinicaId();
    if (this.cache?.clinicaId !== clinicaId) {
      const recursos$ = this.planos.meu().pipe(
        map((p) => ({ ...TODOS, ...p.recursos })),
        // Sem resposta da API, não esconde nada: o backend continua barrando o que o plano não inclui
        catchError(() => of(TODOS)),
        tap((r) => this.recursos.set(r)),
        shareReplay(1),
      );
      this.cache = { clinicaId, recursos$ };
    }
    return this.cache.recursos$;
  }

  /** Descarta o cache e carrega de novo (depois de mudar plano ou módulos). */
  recarregar(): void {
    this.cache = null;
    this.carregar().subscribe();
  }
}
