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
// import { mockInterceptor } from './core/interceptors/mock.interceptor';
import { authReducer } from '@store/auth/auth.reducer';
import { AuthEffects } from '@store/auth/auth.effects';
import { studentReportReducer } from '@store/student-reports/student-report.reducer';
import { StudentReportEffects } from '@store/student-reports/student-report.effects';
import { janitorReducer } from '@store/janitor/janitor.reducer';
import { JanitorEffects } from '@store/janitor/janitor.effects';
import { notificationsReducer } from '@store/notifications/notifications.reducer';
import { NotificationsEffects } from '@store/notifications/notifications.effects';
import { adminUsersReducer } from '@store/admin-users/admin-users.reducer';
import { AdminUsersEffects } from '@store/admin-users/admin-users.effects';
import { adminSuppliesReducer } from '@store/admin-supplies/admin-supplies.reducer';
import { AdminSuppliesEffects } from '@store/admin-supplies/admin-supplies.effects';
import { adminReportsReducer } from '@store/admin-reports/admin-reports.reducer';
import { AdminReportsEffects } from '@store/admin-reports/admin-reports.effects';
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
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor /*, mockInterceptor*/])),
    provideStore({
      auth: authReducer,
      studentReports: studentReportReducer,
      janitor: janitorReducer,
      notifications: notificationsReducer,
      adminUsers: adminUsersReducer,
      adminSupplies: adminSuppliesReducer,
      adminReports: adminReportsReducer,
    }),
    provideEffects([
      AuthEffects,
      StudentReportEffects,
      JanitorEffects,
      NotificationsEffects,
      AdminUsersEffects,
      AdminSuppliesEffects,
      AdminReportsEffects,
    ]),
  ],
};
