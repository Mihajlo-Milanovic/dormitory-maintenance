import type { Me } from '@dormitory/shared';
import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { ErrorText } from '../api-error';

export const SessionActions = createActionGroup({
  source: 'Session',
  events: {
    /** Asks the server who is logged in. Sent when the application starts. */
    Load: emptyProps(),
    'Load Succeeded': props<{ user: Me }>(),
    'Load Failed': emptyProps(),
    /** The server answered that nobody is logged in. */
    'No User': emptyProps(),
    'Logged In': props<{ user: Me }>(),
    'Log Out': emptyProps(),
    'Log Out Failed': props<{ error: ErrorText }>(),
    /** The user logged out or the session is no longer valid. Opens the login page. */
    Ended: emptyProps(),
  },
});
