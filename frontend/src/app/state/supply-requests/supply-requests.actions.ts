import type {
  OrderSupplies,
  Paging,
  RejectSupplies,
  SupplyRequestInList,
  SupplyRequestList,
} from '@dormitory/shared';
import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { ErrorText } from '../../core/api-error';

export const SupplyRequestsActions = createActionGroup({
  source: 'Supply Requests',
  events: {
    'Load List': props<{ query: Paging }>(),
    /** The page that is open now. */
    'Reload List': emptyProps(),
    'List Loaded': props<{ list: SupplyRequestList }>(),
    'Load List Failed': props<{ error: ErrorText }>(),

    /** Also changes the expected day. */
    Order: props<{ id: string } & OrderSupplies>(),
    Deliver: props<{ id: string }>(),
    Reject: props<{ id: string } & RejectSupplies>(),
    Changed: props<{ request: SupplyRequestInList }>(),
    /** With `outdated`, the list shows an old state, so it is loaded again. */
    'Change Failed': props<{ error: ErrorText; outdated: boolean }>(),
  },
});
