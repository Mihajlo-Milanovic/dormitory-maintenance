import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  inject,
  Injectable,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  type ApplicationConfig,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { DEFAULT_LOCALE, LOCALES } from '@dormitory/shared';
import { provideTransloco, type Translation, type TranslocoLoader } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';
import { provideEffects } from '@ngrx/effects';
import { provideStore } from '@ngrx/store';
import { routes } from './app.routes';
import { apiInterceptor } from './core/api.interceptor';
import { LanguageService } from './core/language.service';
import * as sessionEffects from './core/session/session.effects';
import { clearWhenEnded, sessionReducer } from './core/session/session.reducer';
import * as notificationsEffects from './state/notifications/notifications.effects';
import { notificationsReducer } from './state/notifications/notifications.reducer';
import { NOTIFICATIONS_FEATURE } from './state/notifications/notifications.selectors';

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
    provideStore(
      // The header of every page shows the number of unread notifications.
      { session: sessionReducer, [NOTIFICATIONS_FEATURE]: notificationsReducer },
      { metaReducers: [clearWhenEnded] },
    ),
    provideEffects(sessionEffects, notificationsEffects),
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
  ],
};
