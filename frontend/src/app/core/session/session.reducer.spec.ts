import { combineReducers, createAction, createReducer, on } from '@ngrx/store';
import { testUser } from '../../../testing/users';
import { SessionActions } from './session.actions';
import { clearWhenEnded, sessionReducer } from './session.reducer';

const start = sessionReducer(undefined, { type: 'start' });

test('waits for the server at the start', () => {
  expect(start).toEqual({ user: null, status: 'loading' });
});

test('keeps the user after loading and after login', () => {
  const expected = { user: testUser, status: 'ready' };

  expect(sessionReducer(start, SessionActions.loadSucceeded({ user: testUser }))).toEqual(expected);
  expect(sessionReducer(start, SessionActions.loggedIn({ user: testUser }))).toEqual(expected);
});

test('keeps the new language of the user', () => {
  const user = { ...testUser, preferredLocale: 'en' } as const;
  const before = sessionReducer(start, SessionActions.loggedIn({ user: testUser }));

  expect(sessionReducer(before, SessionActions.languageChanged({ user }))).toEqual({
    user,
    status: 'ready',
  });
});

test('a language saved after logging out does not bring the user back', () => {
  const before = sessionReducer(start, SessionActions.noUser());

  expect(sessionReducer(before, SessionActions.languageChanged({ user: testUser }))).toBe(before);
});

test('nobody being logged in is not a failure', () => {
  expect(sessionReducer(start, SessionActions.noUser()).status).toBe('ready');
  expect(sessionReducer(start, SessionActions.loadFailed()).status).toBe('failed');
});

test('the end of a session clears the user and the data of all areas', () => {
  const fill = createAction('fill');
  const rooms = createReducer<string[]>(
    [],
    on(fill, () => ['204']),
  );
  const reducer = clearWhenEnded(combineReducers({ session: sessionReducer, rooms }));
  const full = [SessionActions.loggedIn({ user: testUser }), fill()].reduce(reducer, undefined);
  expect(full).toMatchObject({ session: { user: testUser }, rooms: ['204'] });

  expect(reducer(full, SessionActions.ended())).toEqual({
    session: { user: null, status: 'ready' },
    rooms: [],
  });
});
