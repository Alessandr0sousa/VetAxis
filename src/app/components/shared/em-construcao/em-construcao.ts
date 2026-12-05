import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';

/** Página exibida para módulos planejados que ainda não foram implementados. */
@Component({
  selector: 'app-em-construcao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="page">
      <div class="card em-construcao">
        <div class="card-body">
          <span class="icone"><i [class]="icone()"></i></span>
          <h4 class="screen-title">{{ titulo() }}</h4>
          <p class="text-muted">Este módulo está em desenvolvimento e estará disponível em breve.</p>
          <a routerLink="/dashboard" class="btn btn-primary">Voltar ao dashboard</a>
        </div>
      </div>
    </section>
  `,
  styles: `
    .em-construcao { max-width: 520px; margin: 3rem auto; text-align: center; overflow: hidden; }
    .em-construcao .card-body {
      position: relative; padding: 2.5rem 2rem;
      background: url('/assets/img/marca/logo-mono.png') right -40px bottom -40px / 200px no-repeat;
    }
    .em-construcao .card-body::before {
      content: ''; position: absolute; inset: 0; background: rgba(255, 255, 255, 0.92); pointer-events: none;
    }
    .em-construcao .card-body > * { position: relative; }
    .icone {
      width: 64px; height: 64px; margin: 0 auto 1rem; border-radius: 50%;
      display: grid; place-items: center; font-size: 1.6rem;
      background: var(--va-primary-soft); color: var(--va-primary);
    }
  `,
})
export class EmConstrucao {
  private readonly data = toSignal(inject(ActivatedRoute).data);
  readonly titulo = () => (this.data()?.['titulo'] as string) ?? 'Em construção';
  readonly icone = () => (this.data()?.['icone'] as string) ?? 'fa-solid fa-person-digging';
}
