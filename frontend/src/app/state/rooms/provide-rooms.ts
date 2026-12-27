import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import * as roomsEffects from './rooms.effects';
import { roomsReducer } from './rooms.reducer';
import { ROOMS_FEATURE } from './rooms.selectors';

/** Used by two areas. NgRx starts the effects only once, because they are the same object. */
export function provideRooms(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideState(ROOMS_FEATURE, roomsReducer),
    provideEffects(roomsEffects),
  ]);
}
