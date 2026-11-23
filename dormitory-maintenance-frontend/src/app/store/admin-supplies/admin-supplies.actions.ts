import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { SupplyRequest, SupplyStatus } from '@models/supply.model';

export const AdminSuppliesActions = createActionGroup({
  source: 'Admin Supplies',
  events: {
    'Load Supply Requests': emptyProps(),
    'Load Supply Requests Success': props<{ requests: SupplyRequest[] }>(),
    'Load Supply Requests Failure': props<{ error: string }>(),

    'Update Supply Request': props<{
      id: string;
      payload: { status: SupplyStatus; arrivalAt?: string };
    }>(),
    'Update Supply Request Success': props<{ request: SupplyRequest }>(),
    'Update Supply Request Failure': props<{ id: string; error: string }>(),
  },
});
