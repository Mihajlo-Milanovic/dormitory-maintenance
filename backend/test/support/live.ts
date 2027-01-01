import { LIVE_MESSAGE, LIVE_PATH, type LiveNotification } from '@dormitory/shared';
import { io, type Socket } from 'socket.io-client';
import { onTestFinished } from 'vitest';
import type { TestApp } from './app.js';

export interface LiveConnection {
  socket: Socket;
  /** Everything that has arrived. */
  messages: LiveNotification[];
}

/** Connects as a page of the application does. Fails when the server refuses the connection. */
export async function connectLive(
  app: TestApp,
  headers: Record<string, string>,
  transport: 'websocket' | 'polling' = 'websocket',
): Promise<LiveConnection> {
  const socket = io((await app.nest.getUrl()).replace('[::1]', 'localhost'), {
    path: LIVE_PATH,
    transports: [transport],
    extraHeaders: { Origin: app.config.APP_URL, ...headers },
    forceNew: true,
    reconnection: false,
  });
  onTestFinished(() => {
    socket.disconnect();
  });
  const messages: LiveNotification[] = [];
  socket.on(LIVE_MESSAGE, (message: LiveNotification) => messages.push(message));

  await new Promise<void>((resolve, reject) => {
    socket.on('connect', resolve);
    socket.on('connect_error', reject);
  });
  return { socket, messages };
}
