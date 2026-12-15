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
import { filter, firstValueFrom, take } from 'rxjs';

import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { authReducer } from '@store/auth/auth.reducer';
import { AuthEffects } from '@store/auth/auth.effects';
import { notificationsReducer } from '@store/notifications/notifications.reducer';
import { NotificationsEffects } from '@store/notifications/notifications.effects';
import { adminUsersReducer } from '@store/admin-users/admin-users.reducer';
import { AdminUsersEffects } from '@store/admin-users/admin-users.effects';
import { reportsReducer } from '@store/reports/reports.reducer';
import { ReportsEffects } from '@store/reports/reports.effects';
import { suppliesReducer } from '@store/supplies/supplies.reducer';
import { SuppliesEffects } from '@store/supplies/supplies.effects';
import { janitorsReducer } from '@store/janitors/janitors.reducer';
import { JanitorsEffects } from '@store/janitors/janitors.effects';
import { AuthActions } from '@store/auth/auth.actions';
import { selectAuthInitialized } from '@store/auth/auth.selectors';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => {
      const store = inject(Store);
      store.dispatch(AuthActions.sessionRestoreRequested());
      return firstValueFrom(store.select(selectAuthInitialized).pipe(filter(Boolean), take(1)));
    }),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    provideStore({
      auth: authReducer,
      notifications: notificationsReducer,
      adminUsers: adminUsersReducer,
      reports: reportsReducer,
      supplies: suppliesReducer,
      janitors: janitorsReducer,
    }),
    provideEffects([
      AuthEffects,
      NotificationsEffects,
      AdminUsersEffects,
      ReportsEffects,
      SuppliesEffects,
      JanitorsEffects,
    ]),
  ],
};
