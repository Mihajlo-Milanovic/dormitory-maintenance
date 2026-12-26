import type { PasswordReset } from '@dormitory/shared';
import { Injectable } from '@nestjs/common';
import { lockUser } from '../common/user-lock.js';
import { MailService, type OutgoingMail } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AttemptLimiter } from './attempt-limiter.js';
import { EmailTokenService } from './email-token.service.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limiter: AttemptLimiter,
    private readonly passwords: PasswordService,
    private readonly tokens: EmailTokenService,
    private readonly sessions: SessionService,
    private readonly mail: MailService,
  ) {}

  /** The caller never learns whether an account exists or an email was sent. */
  request(email: string, address: string | undefined): void {
    // Counted together with activation links.
    if (this.limiter.countLink(email, address)) {
      // Everything else is in the background, so that the time of the answer shows nothing.
      this.mail.sendInBackground(() => this.newMail(email));
    }
  }

  async confirm({ token, password }: PasswordReset): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { user } = await this.tokens.find(tx, token, 'password_reset');
      // Only after the link is found, because hashing takes a lot of work.
      const passwordHash = await this.passwords.hash(password);
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });

      // Someone who knew the old password may be logged in or waiting to confirm a new email.
      await this.tokens.invalidateAll(tx, user.id);
      await this.sessions.endAll(tx, user.id);
    });
  }

  private async newMail(email: string): Promise<OutgoingMail | undefined> {
    const found = await this.prisma.user.findUnique({ where: { email } });
    if (!found) {
      return undefined;
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await lockUser(tx, found.id);
      if (!user.activatedAt || user.deactivatedAt || user.email !== email) {
        return undefined;
      }
      const link = await this.tokens.create(tx, user.id, 'password_reset');
      return {
        user,
        to: user.email,
        content: ({ passwordReset }) => passwordReset({ firstName: user.firstName, url: link.url }),
        linkId: link.id,
      };
    });
  }
}
