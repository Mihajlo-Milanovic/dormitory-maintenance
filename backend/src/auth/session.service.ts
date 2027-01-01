import { Inject, Injectable } from '@nestjs/common';
import type { CookieOptions, Response } from 'express';
import { Clock } from '../common/clock.js';
import { lockUser } from '../common/user-lock.js';
import { CONFIG, type ServerConfig } from '../config/config.js';
import type { Prisma, User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashToken, randomToken } from './random-token.js';

export const SESSION_COOKIE = 'session';

const HOUR = 60 * 60 * 1000;
const VALID_FOR = 7 * 24 * HOUR;
const RENEW_AFTER = HOUR;

@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @Inject(CONFIG) private readonly config: Pick<ServerConfig, 'APP_URL'>,
  ) {}

  /** The user must be locked. Also deletes the expired sessions of that user. */
  async create(tx: Prisma.TransactionClient, userId: string): Promise<string> {
    const now = this.clock.now();
    await tx.session.deleteMany({ where: { userId, lastUsedAt: { lte: this.oldest(now) } } });

    const token = randomToken();
    await tx.session.create({ data: { userId, tokenHash: hashToken(token), lastUsedAt: now } });
    return token;
  }

  /** Finds the user of a session. `renewed` means that the cookie has to be sent again. */
  async find(token: string): Promise<{ user: User; renewed: boolean } | undefined> {
    const now = this.clock.now();
    const session = await this.lookUp(token, now);
    if (!session) {
      return undefined;
    }

    // At most once an hour, to avoid a write on every request.
    const renewed = now.getTime() - session.lastUsedAt.getTime() >= RENEW_AFTER;
    if (renewed) {
      // updateMany does not fail if the session was ended in the meantime.
      await this.prisma.session.updateMany({
        where: { id: session.id },
        data: { lastUsedAt: now },
      });
    }
    return { user: session.user, renewed };
  }

  /** Finds a session without renewing it, for a connection that cannot send the cookie again. */
  async peek(token: string): Promise<{ id: string; userId: string } | undefined> {
    const session = await this.lookUp(token, this.clock.now());
    return session && { id: session.id, userId: session.userId };
  }

  /** The ids of those sessions that have not ended. */
  async stillValid(ids: string[]): Promise<Set<string>> {
    const sessions = await this.prisma.session.findMany({
      where: {
        id: { in: ids },
        lastUsedAt: { gt: this.oldest(this.clock.now()) },
        user: { deactivatedAt: null },
      },
      select: { id: true },
    });
    return new Set(sessions.map(({ id }) => id));
  }

  /** Ends one session. The other devices of the user stay logged in. */
  async end(userId: string, token: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      await tx.session.deleteMany({ where: { tokenHash: hashToken(token) } });
    });
  }

  /** The user must be locked. */
  async endAll(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.session.deleteMany({ where: { userId } });
  }

  sendCookie(response: Response, token: string): void {
    response.cookie(SESSION_COOKIE, token, { ...this.cookieOptions(), maxAge: VALID_FOR });
  }

  clearCookie(response: Response): void {
    response.clearCookie(SESSION_COOKIE, this.cookieOptions());
  }

  private async lookUp(token: string, now: Date) {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    const ended =
      !session || session.lastUsedAt <= this.oldest(now) || session.user.deactivatedAt !== null;
    return ended ? undefined : session;
  }

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.APP_URL.startsWith('https://'),
      sameSite: 'lax',
      path: '/',
    };
  }

  private oldest(now: Date): Date {
    return new Date(now.getTime() - VALID_FOR);
  }
}
