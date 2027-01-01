import { inject, Injectable, InjectionToken } from '@angular/core';
import { LIVE_MESSAGE, LIVE_PATH, type LiveNotification } from '@dormitory/shared';
import { defer, Observable, switchMap } from 'rxjs';

/** Loaded only after login, so that the login page stays small. */
export const LOAD_SOCKET_IO = new InjectionToken('Socket.IO', {
  factory: () => () => import('socket.io-client'),
});

export type LiveEvent =
  /** `again` means that messages may have been missed. */
  | { type: 'connected'; again: boolean }
  /** The server closed the connection, which it does when the session has ended. */
  | { type: 'closed' }
  | { type: 'message'; message: LiveNotification };

/** The live connection with the server. Nothing is ever sent to the server through it. */
@Injectable({ providedIn: 'root' })
export class LiveService {
  private readonly loadSocketIo = inject(LOAD_SOCKET_IO);

  /**
   * Stays connected until the subscription ends, and connects again after every break. Without a
   * connection, for example in a network that blocks it, there are simply no events.
   */
  open(): Observable<LiveEvent> {
    return defer(this.loadSocketIo).pipe(
      switchMap(
        ({ io }) =>
          new Observable<LiveEvent>((events) => {
            const socket = io({
              path: LIVE_PATH,
              transports: ['websocket'],
              reconnectionDelayMax: 10_000,
            });
            let again = false;
            socket.on('connect', () => {
              events.next({ type: 'connected', again });
              again = true;
            });
            socket.on('disconnect', (reason) => {
              if (reason === 'io server disconnect') {
                events.next({ type: 'closed' });
                // Only in this case it does not connect again by itself.
                socket.connect();
              }
            });
            socket.on(LIVE_MESSAGE, (message: LiveNotification) => {
              events.next({ type: 'message', message });
            });
            return () => {
              socket.disconnect();
            };
          }),
      ),
    );
  }
}
