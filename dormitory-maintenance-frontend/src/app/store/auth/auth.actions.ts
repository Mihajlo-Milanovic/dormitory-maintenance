import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { ActivateAccountRequest, LoginRequest } from '@models/auth.model';
import { User } from '@models/user/user.model';

export type AuthSessionEvent = 'login' | 'logout';

export const AuthActions = createActionGroup({
  source: 'Auth',
  events: {
    'Session Restore Requested': emptyProps(),
    'Session Restore Succeeded': props<{ user: User }>(),
    'Session Restore No Session': emptyProps(),
    'Session Restore Failed': props<{ error: string }>(),

    'Cross Tab Session Event Received': props<{ event: AuthSessionEvent }>(),

    Login: props<{ credentials: LoginRequest }>(),
    LoginSuccess: props<{ user: User }>(),
    LoginFailure: props<{ error: string }>(),

    ActivateAccount: props<{ request: ActivateAccountRequest }>(),
    ActivateAccountSuccess: emptyProps(),
    ActivateAccountFailure: props<{ error: string }>(),

    Logout: emptyProps(),
    LogoutSuccess: emptyProps(),
    LogoutFailure: emptyProps(),

    LoadCurrentUser: emptyProps(),
    LoadCurrentUserSuccess: props<{ user: User }>(),
    LoadCurrentUserFailure: props<{ error: string }>(),

    SessionRestoreFinished: emptyProps(),
  },
});
