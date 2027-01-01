import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { MaterialLabels } from '../../core/material-labels';
import * as supplyRequestsEffects from './supply-requests.effects';
import { supplyRequestsReducer } from './supply-requests.reducer';
import { SUPPLY_REQUESTS_FEATURE } from './supply-requests.selectors';

export function provideSupplyRequests(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideState(SUPPLY_REQUESTS_FEATURE, supplyRequestsReducer),
    provideEffects(supplyRequestsEffects),
    { provide: MatPaginatorIntl, useClass: MaterialLabels },
  ]);
}
