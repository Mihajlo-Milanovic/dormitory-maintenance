import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideStore, Store } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { catchError, firstValueFrom, of, tap } from 'rxjs';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
// import { mockInterceptor } from './core/interceptors/mock.interceptor';
import { authReducer } from '@store/auth/auth.reducer';
import { AuthEffects } from '@store/auth/auth.effects';
import { studentReportReducer } from '@store/student-reports/student-report.reducer';
import { StudentReportEffects } from '@store/student-reports/student-report.effects';
import { janitorReducer } from '@store/janitor/janitor.reducer';
import { JanitorEffects } from '@store/janitor/janitor.effects';
import { AuthService } from '@services/auth.service';
import { AuthActions } from '@store/auth/auth.actions';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => {
      const authService = inject(AuthService);
      const store = inject(Store);

      const token = authService.getAccessToken();
      if (token) {
        return firstValueFrom(
          authService.getCurrentUser().pipe(
            tap((user) => store.dispatch(AuthActions.loadCurrentUserSuccess({ user }))),
            catchError((error) => {
              authService.setAccessToken(null);
              store.dispatch(
                AuthActions.loadCurrentUserFailure({
                  error: getHttpErrorMessage(error, 'Failed to restore session'),
                }),
              );
              return of(null);
            }),
          ),
        );
      }

      return firstValueFrom(
        authService.refreshToken().pipe(
          tap((response) =>
            store.dispatch(AuthActions.loadCurrentUserSuccess({ user: response.user })),
          ),
          catchError(() => {
            authService.setAccessToken(null);
            store.dispatch(AuthActions.sessionRestoreFinished());
            return of(null);
          }),
        ),
      );
    }),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor /*, mockInterceptor*/])),
    provideStore({
      auth: authReducer,
      studentReports: studentReportReducer,
      janitor: janitorReducer,
    }),
    provideEffects([AuthEffects, StudentReportEffects, JanitorEffects]),
  ],
};
