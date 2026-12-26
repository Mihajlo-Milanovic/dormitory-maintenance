import type { ActivateRequest, LoginRequest } from '@dormitory/shared';
import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { Clock } from '../common/clock.js';
import { lockUser } from '../common/user-lock.js';
import type { User } from '../generated/prisma/client.js';
import { MailService, type OutgoingMail } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AttemptLimiter } from './attempt-limiter.js';
import { EmailTokenService } from './email-token.service.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly limiter: AttemptLimiter,
    private readonly passwords: PasswordService,
    private readonly tokens: EmailTokenService,
    private readonly sessions: SessionService,
    private readonly mail: MailService,
  ) {}

  /** Returns the user and the token of the new session. */
  async login(
    { email, password }: LoginRequest,
    address: string | undefined,
  ): Promise<{ user: User; token: string }> {
    const attempt = this.limiter.countLogin(email, address);

    const found = await this.prisma.user.findUnique({ where: { email } });
    if (found) {
      refuseInactive(found);
    }
    if (!(await this.passwords.check(found?.passwordHash, password)) || !found) {
      throw new AppError('INVALID_CREDENTIALS');
    }

    const session = await this.prisma.$transaction(async (tx) => {
      const user = await lockUser(tx, found.id);
      // The account may have changed while the password was being checked.
      refuseInactive(user);
      if (user.passwordHash !== found.passwordHash || user.email !== email) {
        throw new AppError('INVALID_CREDENTIALS');
      }
      return { user, token: await this.sessions.create(tx, user.id) };
    });

    attempt.succeeded();
    return session;
  }

  async activate({ token, password, preferredLocale }: ActivateRequest): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { link, user } = await this.tokens.find(tx, token, 'activation');
      // Only after the link is found, because hashing takes a lot of work.
      const passwordHash = await this.passwords.hash(password);
      await this.tokens.use(tx, link);
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, preferredLocale, activatedAt: this.clock.now() },
      });
    });
  }

  /** The caller never learns whether an email was sent. */
  requestActivationLink(email: string, address: string | undefined): void {
    if (this.limiter.countLink(email, address)) {
      // Everything else is in the background, so that the time of the answer shows nothing.
      this.mail.sendInBackground(() => this.newActivationMail(email));
    }
  }

  private async newActivationMail(email: string): Promise<OutgoingMail | undefined> {
    const found = await this.prisma.user.findUnique({ where: { email } });
    if (!found) {
      return undefined;
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await lockUser(tx, found.id);
      if (user.activatedAt || user.deactivatedAt) {
        return undefined;
      }
      const link = await this.tokens.create(tx, user.id, 'activation');
      // The address on the account, which may have been corrected in the meantime.
      return {
        user,
        to: user.email,
        content: ({ activation }) => activation({ firstName: user.firstName, url: link.url }),
        linkId: link.id,
      };
    });
  }
}

/** Answered before the password is checked, so that the person does not keep trying. */
function refuseInactive(user: User): void {
  if (user.deactivatedAt) {
    throw new AppError('ACCOUNT_DEACTIVATED');
  }
  if (!user.activatedAt) {
    throw new AppError('ACCOUNT_NOT_ACTIVATED');
  }
}
