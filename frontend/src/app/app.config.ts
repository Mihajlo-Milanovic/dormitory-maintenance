import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  inject,
  Injectable,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  type ApplicationConfig,
} from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { provideRouter } from '@angular/router';
import { DEFAULT_LOCALE, LOCALES } from '@dormitory/shared';
import { provideTransloco, type Translation, type TranslocoLoader } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';
import { provideEffects } from '@ngrx/effects';
import { provideStore } from '@ngrx/store';
import { routes } from './app.routes';
import { apiInterceptor } from './core/api.interceptor';
import { LanguageService } from './core/language.service';
import { MaterialLabels } from './core/material-labels';
import * as sessionEffects from './core/session/session.effects';
import { clearWhenEnded, sessionReducer } from './core/session/session.reducer';

@Injectable({ providedIn: 'root' })
class TranslationLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);

  getTranslation(locale: string) {
    return this.http.get<Translation>(`/i18n/${locale}.json`);
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([apiInterceptor])),
    provideStore({ session: sessionReducer }, { metaReducers: [clearWhenEnded] }),
    provideEffects(sessionEffects),
    provideTransloco({
      config: {
        availableLangs: [...LOCALES],
        defaultLang: DEFAULT_LOCALE,
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: TranslationLoader,
    }),
    provideTranslocoMessageformat(),
    provideAppInitializer(() => inject(LanguageService).start()),
    { provide: MatPaginatorIntl, useClass: MaterialLabels },
  ],
};
