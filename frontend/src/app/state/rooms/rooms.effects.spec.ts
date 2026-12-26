import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { EnvironmentProviders, Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Actions } from '@ngrx/effects';
import { provideStore, Store, type Action } from '@ngrx/store';
import { Subject, type Observable } from 'rxjs';
import { provideTestTranslations } from '../../../testing/translations';
import { testRoom } from '../../../testing/users';
import { LanguageService } from '../../core/language.service';
import { SessionActions } from '../../core/session/session.actions';
import { provideRooms } from './provide-rooms';
import { RoomsActions } from './rooms.actions';
import * as effects from './rooms.effects';

const open = vi.fn();
const navigate = vi.fn();
const failure = { status: 409, statusText: 'test' };

let http: HttpTestingController;
let actions: Subject<Action>;

function setUp(...providers: (Provider | EnvironmentProviders)[]) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideTestTranslations(),
      { provide: MatSnackBar, useValue: { open } },
      { provide: Router, useValue: { navigate } },
      ...providers,
    ],
  });
  http = TestBed.inject(HttpTestingController);
  actions = new Subject();
}

function run(effect: (actions: Actions) => Observable<unknown>): unknown[] {
  const sent: unknown[] = [];
  TestBed.runInInjectionContext(() => effect(new Actions(actions))).subscribe((action) =>
    sent.push(action),
  );
  return sent;
}

test('loads the list and one room', () => {
  setUp();
  const lists = run(effects.loadList);
  actions.next(RoomsActions.loadList());
  http.expectOne('/api/rooms').flush([testRoom]);
  expect(lists).toEqual([RoomsActions.listLoaded({ rooms: [testRoom] })]);

  const rooms = run(effects.loadRoom);
  actions.next(RoomsActions.loadRoom({ id: 'x' }));
  http.expectOne('/api/rooms/x').flush({ code: 'NOT_FOUND' }, { ...failure, status: 404 });
  expect(rooms).toEqual([
    RoomsActions.loadRoomFailed({ error: { key: 'errors.NOT_FOUND', params: {} } }),
  ]);
});

test('an answer that arrives after logging out is ignored', () => {
  setUp();
  const sent = run(effects.loadList);
  actions.next(RoomsActions.loadList());
  const request = http.expectOne('/api/rooms');
  actions.next(SessionActions.ended());

  expect(request.cancelled).toBe(true);
  expect(sent).toEqual([]);
});

test('saves a room and passes errors to the form', () => {
  setUp();
  const sent = run(effects.save);
  const data = { number: '204', floor: 2, capacity: 3 };
  actions.next(RoomsActions.create({ data }));
  http.expectOne({ url: '/api/rooms', method: 'POST' }).flush(testRoom);
  actions.next(RoomsActions.update({ id: 'x', data: { active: false } }));
  http
    .expectOne({ url: '/api/rooms/x', method: 'PATCH' })
    .flush({ code: 'ROOM_OCCUPIED' }, failure);

  expect(sent).toEqual([
    RoomsActions.saved({ room: testRoom }),
    RoomsActions.saveFailed({
      error: { text: { key: 'errors.ROOM_OCCUPIED', params: {} }, fields: [] },
    }),
  ]);
});

test('a saved room is opened instead of the form', async () => {
  setUp();
  await TestBed.inject(LanguageService).use('en');
  run(effects.openSaved);
  actions.next(RoomsActions.saved({ room: testRoom }));

  expect(navigate).toHaveBeenCalledExactlyOnceWith(['/rooms', testRoom.id], { replaceUrl: true });
  expect(open.mock.calls[0]?.[0]).toBe('The room was saved.');
});

test('two areas can use the state, and every request is still sent once', () => {
  setUp(provideStore(), provideRooms(), provideRooms());
  TestBed.inject(Store).dispatch(RoomsActions.loadList());

  http.expectOne('/api/rooms');
});
