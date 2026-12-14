import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { SupplyRequest, SupplyStatus } from '@models/supply.model';

export const SuppliesActions = createActionGroup({
  source: 'Supplies',
  events: {
    'Load Supply Requests': emptyProps(),
    'Load Supply Requests Success': props<{ requests: SupplyRequest[] }>(),
    'Load Supply Requests Failure': props<{ error: string }>(),

    'Request Supplies': props<{
      reportId: string;
      items: { item: string; quantity: number; unit?: string }[];
      justification?: string;
    }>(),
    'Request Supplies Success': props<{ supplyRequest: SupplyRequest }>(),
    'Request Supplies Failure': props<{ reportId: string; error: string }>(),

    'Update Supply Request': props<{
      id: string;
      payload: { status: SupplyStatus; arrivalAt?: string };
    }>(),
    'Update Supply Request Success': props<{ supplyRequest: SupplyRequest }>(),
    'Update Supply Request Failure': props<{ id: string; error: string }>(),

    'Reset Supplies': emptyProps(),
  },
});
