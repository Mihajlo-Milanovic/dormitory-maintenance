import type { EmailChangeConfirm } from '@dormitory/shared';
import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { isUniqueViolation } from '../common/unique-violation.js';
import { lockUser } from '../common/user-lock.js';
import type { Prisma, User } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AttemptLimiter } from './attempt-limiter.js';
import { EmailTokenService } from './email-token.service.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

/** The owner of an activated account changes its email address. */
@Injectable()
export class EmailChangeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limiter: AttemptLimiter,
    private readonly passwords: PasswordService,
    private readonly tokens: EmailTokenService,
    private readonly sessions: SessionService,
    private readonly mail: MailService,
  ) {}

  /** Sends a link to the new address. Returns whether the email was sent. */
  async request(caller: User, newEmail: string): Promise<boolean> {
    // Also counts requests that are refused below. Otherwise anyone who is logged in could check
    // many addresses.
    this.limiter.countEmailChange(caller.id);

    const { user, link } = await this.prisma.$transaction(async (tx) => {
      const user = await lockUser(tx, caller.id);
      // Each of these ends all sessions, also the one that sent this request.
      if (
        user.deactivatedAt ||
        user.passwordHash !== caller.passwordHash ||
        user.email !== caller.email
      ) {
        throw new AppError('NOT_LOGGED_IN');
      }
      if (await tx.user.findUnique({ where: { email: newEmail } })) {
        throw new AppError('EMAIL_IN_USE');
      }
      return { user, link: await this.tokens.create(tx, user.id, 'email_change', newEmail) };
    });

    return this.mail.sendNow({
      user,
      to: newEmail,
      content: ({ confirmEmail }) => confirmEmail({ url: link.url }),
      linkId: link.id,
    });
  }

  /**
   * Asks for the password, so that a stranger who receives the link because of a mistyped address
   * cannot finish the change. A wrong password does not use up the link.
   */
  async confirm(
    { token, password }: EmailChangeConfirm,
    address: string | undefined,
  ): Promise<void> {
    const user = await this.prisma.$transaction(async (tx) => {
      const { link, user } = await this.tokens.find(tx, token, 'email_change');

      const attempt = this.limiter.countLogin(user.email, address);
      if (!(await this.passwords.check(user.passwordHash, password))) {
        throw new AppError('INVALID_CREDENTIALS');
      }
      attempt.succeeded();

      await this.saveEmail(tx, user.id, link.newEmail);
      await this.tokens.invalidateAll(tx, user.id);
      await this.sessions.endAll(tx, user.id);
      return user;
    });

    this.mail.sendInBackground({
      user,
      to: user.email, // the old address
      content: ({ emailChanged }) => emailChanged({ firstName: user.firstName }),
    });
  }

  private async saveEmail(
    tx: Prisma.TransactionClient,
    id: string,
    email: string | null,
  ): Promise<void> {
    if (!email) {
      throw new Error('The link has no new email address.');
    }
    try {
      await tx.user.update({ where: { id }, data: { email } });
    } catch (error) {
      // Another account may have taken the address after the link was sent.
      throw isUniqueViolation(error) ? new AppError('EMAIL_IN_USE') : error;
    }
  }
}
