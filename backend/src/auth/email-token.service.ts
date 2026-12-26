import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { Clock } from '../common/clock.js';
import { lockUser } from '../common/user-lock.js';
import { CONFIG, type CommandConfig } from '../config/config.js';
import type { EmailToken, EmailTokenPurpose, Prisma, User } from '../generated/prisma/client.js';
import { hashToken, randomToken } from './random-token.js';

const HOUR = 60 * 60 * 1000;

const VALID_FOR: Readonly<Record<EmailTokenPurpose, number>> = {
  activation: 72 * HOUR,
  password_reset: HOUR,
  email_change: HOUR,
};

const PAGES: Readonly<Record<EmailTokenPurpose, string>> = {
  activation: '/activate',
  password_reset: '/new-password',
  email_change: '/confirm-email',
};

export interface CreatedLink {
  id: string;
  /** The full address. The token exists only here, and the database has its hash. */
  url: string;
}

/** Links sent by email. The user must be locked before a link is created or invalidated. */
@Injectable()
export class EmailTokenService {
  constructor(
    private readonly clock: Clock,
    @Inject(CONFIG) private readonly config: Pick<CommandConfig, 'APP_URL'>,
  ) {}

  /** Creates a link and invalidates the earlier ones of the same kind. */
  async create(
    tx: Prisma.TransactionClient,
    userId: string,
    purpose: EmailTokenPurpose,
    newEmail?: string,
  ): Promise<CreatedLink> {
    const now = this.clock.now();
    await tx.emailToken.updateMany({
      where: { userId, purpose, usedAt: null },
      data: { usedAt: now },
    });

    const token = randomToken();
    const { id } = await tx.emailToken.create({
      data: {
        userId,
        purpose,
        newEmail: newEmail ?? null,
        tokenHash: hashToken(token),
        expiresAt: new Date(now.getTime() + VALID_FOR[purpose]),
      },
    });
    // The part after # is not sent to the server, so the token does not appear in its logs.
    return { id, url: `${this.config.APP_URL}${PAGES[purpose]}#token=${token}` };
  }

  /** Finds a link that can be used, and locks its user. */
  async find(
    tx: Prisma.TransactionClient,
    token: string,
    purpose: EmailTokenPurpose,
  ): Promise<{ link: EmailToken; user: User }> {
    const where = { tokenHash: hashToken(token) };
    const found = await tx.emailToken.findUnique({ where });
    if (!found) {
      throw new AppError('LINK_INVALID');
    }

    const user = await lockUser(tx, found.userId);
    // Read again, because another request may have used the link while this one was waiting.
    const link = await tx.emailToken.findUniqueOrThrow({ where });
    if (link.purpose !== purpose || link.usedAt || link.expiresAt <= this.clock.now()) {
      throw new AppError('LINK_INVALID');
    }
    return { link, user };
  }

  async use(tx: Prisma.TransactionClient, link: EmailToken): Promise<void> {
    await tx.emailToken.update({ where: { id: link.id }, data: { usedAt: this.clock.now() } });
  }

  async invalidateAll(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.emailToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: this.clock.now() },
    });
  }
}
