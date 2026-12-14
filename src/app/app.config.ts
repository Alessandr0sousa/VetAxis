import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { routes } from './app.routes';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { NoReuseStrategy } from './no-reuse-strategy';
import { RouteReuseStrategy } from '@angular/router';
import { authInterceptor } from '@infrastructure/interceptors';
import { SessaoCompartilhadaService } from '@infrastructure/storage';
import { SessaoAtividadeService } from '@core/services';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor])
    ),
    provideRouter(routes),
    // Aba nova pega o login de uma aba já aberta antes da primeira navegação
    provideAppInitializer(() => inject(SessaoCompartilhadaService).iniciar()),
    // Sessão encerra após 15 minutos sem atividade; enquanto há uso, o token é renovado.
    provideAppInitializer(() => inject(SessaoAtividadeService).iniciar()),
    provideClientHydration(withEventReplay()),
    { provide: RouteReuseStrategy, useClass: NoReuseStrategy }
  ]
};
