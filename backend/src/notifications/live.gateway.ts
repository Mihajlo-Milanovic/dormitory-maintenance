import { LIVE_MESSAGE, LIVE_PATH, type LiveNotification } from '@dormitory/shared';
import { Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import {
  WebSocketGateway,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
} from '@nestjs/websockets';
import type { Socket } from 'socket.io';
import { SessionService } from '../auth/session.service.js';
import type { LiveRequest, LiveSession } from './live.adapter.js';

const CHECK_EVERY = 60_000;

/**
 * The open live connections. They are kept in memory, so this works for one running server.
 *
 * It has no handlers for messages, so everything a browser sends is ignored. Who can connect is
 * decided in `LiveAdapter`.
 */
@WebSocketGateway({
  path: LIVE_PATH,
  transports: ['websocket'],
  serveClient: false,
  maxHttpBufferSize: 1024,
})
export class LiveGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(LiveGateway.name);
  private readonly connections = new Map<Socket, LiveSession>();
  private timer?: NodeJS.Timeout;

  constructor(private readonly sessions: SessionService) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      this.closeEnded().catch((error: unknown) => {
        this.logger.error('The live connections could not be checked.', error);
      });
    }, CHECK_EVERY);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  handleConnection(socket: Socket): void {
    const { session } = socket.request as LiveRequest;
    if (session) {
      this.connections.set(socket, session);
    } else {
      socket.disconnect(true);
    }
  }

  handleDisconnect(socket: Socket): void {
    this.connections.delete(socket);
  }

  isOnline(userId: string): boolean {
    return [...this.connections.values()].some((session) => session.userId === userId);
  }

  async send(messages: { userId: string; message: LiveNotification }[]): Promise<void> {
    // A session may have ended after the last check.
    await this.closeEnded(messages.map(({ userId }) => userId));
    for (const [socket, { userId }] of this.connections) {
      for (const { message } of messages.filter((one) => one.userId === userId)) {
        socket.emit(LIVE_MESSAGE, message);
      }
    }
  }

  /**
   * Closes the connections whose session has ended, of all users or only of some. This covers every
   * way of ending a session, without each having to report it.
   */
  async closeEnded(userIds?: string[]): Promise<void> {
    const checked = [...this.connections].filter(
      ([, { userId }]) => !userIds || userIds.includes(userId),
    );
    if (checked.length === 0) {
      return;
    }
    const valid = await this.sessions.stillValid([...new Set(checked.map(([, { id }]) => id))]);
    for (const [socket, { id }] of checked) {
      if (!valid.has(id)) {
        this.connections.delete(socket);
        socket.disconnect(true);
      }
    }
  }
}
