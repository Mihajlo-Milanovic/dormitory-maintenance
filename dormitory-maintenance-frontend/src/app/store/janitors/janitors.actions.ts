import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { JanitorFilters, JanitorListItem } from '@models/user/janitor.model';

export const JanitorsActions = createActionGroup({
  source: 'Janitors',
  events: {
    'Load Janitors': props<{ filters?: JanitorFilters }>(),
    'Load Janitors Success': props<{ janitors: JanitorListItem[] }>(),
    'Load Janitors Failure': props<{ error: string }>(),
    'Set Filters': props<{ filters: JanitorFilters }>(),
    'Clear Filters': emptyProps(),
  },
});
