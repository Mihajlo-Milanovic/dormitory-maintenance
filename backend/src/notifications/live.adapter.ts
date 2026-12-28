import { Logger, type INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import cookieParser from 'cookie-parser';
import type { Request, Response } from 'express';
import type { IncomingMessage } from 'node:http';
import type { Server, ServerOptions } from 'socket.io';
import { SESSION_COOKIE, type SessionService } from '../auth/session.service.js';
import type { ServerConfig } from '../config/config.js';

export interface LiveSession {
  id: string;
  userId: string;
}

/** The request that opened a connection. */
export interface LiveRequest extends IncomingMessage {
  session?: LiveSession;
}

const readCookies = cookieParser();

/**
 * Decides who can open a live connection. The guards of the endpoints do not run for it, so the
 * same two checks are made here: the address of the page, and the session.
 */
export class LiveAdapter extends IoAdapter {
  private readonly log = new Logger(LiveAdapter.name);

  constructor(
    app: INestApplicationContext,
    private readonly sessions: Pick<SessionService, 'peek'>,
    private readonly config: Pick<ServerConfig, 'APP_URL'>,
  ) {
    super(app);
  }

  override createIOServer(port: number | undefined, options?: ServerOptions): Server {
    return super.createIOServer(port, {
      ...options,
      allowRequest: (request, answer) => {
        this.findSession(request).then(
          (session) => {
            (request as LiveRequest).session = session;
            answer(null, session !== undefined);
          },
          (error: unknown) => {
            this.log.error('A live connection could not be checked.', error);
            answer(null, false);
          },
        );
      },
    } as ServerOptions);
  }

  /** Without a session, the connection is refused. */
  async findSession(request: IncomingMessage): Promise<LiveSession | undefined> {
    // The browser sends the cookie also when another website opens the connection.
    if (request.headers.origin !== this.config.APP_URL) {
      return undefined;
    }
    const withCookies = request as Request;
    readCookies(withCookies, {} as Response, () => undefined);
    const token: unknown = (withCookies.cookies as Record<string, unknown>)[SESSION_COOKIE];
    return typeof token === 'string' ? this.sessions.peek(token) : undefined;
  }
}
