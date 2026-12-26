import type { Locale, Me } from '@dormitory/shared';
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
    /** The user selected another language in the settings. It is saved on the account. */
    'Change Language': props<{ locale: Locale }>(),
    'Language Changed': props<{ user: Me }>(),
    'Change Language Failed': props<{ error: ErrorText }>(),
    /**
     * The user logged out, the session is no longer valid, or the password or email was changed.
     * Opens the login page.
     */
    Ended: emptyProps(),
  },
});
