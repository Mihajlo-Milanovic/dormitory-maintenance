import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { MaterialLabels } from '../../core/material-labels';
import * as reportsEffects from './reports.effects';
import { reportsReducer } from './reports.reducer';
import { REPORTS_FEATURE } from './reports.selectors';

/** Used by two areas. NgRx starts the effects only once, because they are the same object. */
export function provideReports(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideState(REPORTS_FEATURE, reportsReducer),
    provideEffects(reportsEffects),
    { provide: MatPaginatorIntl, useClass: MaterialLabels },
  ]);
}
