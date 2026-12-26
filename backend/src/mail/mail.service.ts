import type { Locale } from '@dormitory/shared';
import { Inject, Injectable, Logger, type BeforeApplicationShutdown } from '@nestjs/common';
import type { SendMailOptions } from 'nodemailer';
import { Clock } from '../common/clock.js';
import { CONFIG, type ServerConfig } from '../config/config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { render, TEMPLATES, type MailContent, type MailTemplates } from './templates/index.js';

/** A connection to the mail server. The tests replace it. */
export interface MailConnection {
  sendMail(mail: SendMailOptions): Promise<unknown>;
  close(): void;
}

/** Separate connections, so that a single email does not wait behind an import. */
export const DIRECT_MAIL = Symbol('DIRECT_MAIL');
export const POOLED_MAIL = Symbol('POOLED_MAIL');

export const DIRECT_TIMEOUT_MS = 10_000;

export interface OutgoingMail {
  /** Whose account the email is about. It is written in their language. */
  user: { id: string; preferredLocale: Locale };
  to: string;
  /** Selects the email, for example `(templates) => templates.activation({ firstName, url })`. */
  content: (templates: MailTemplates) => MailContent;
  /** The link in the email. The time of sending is saved with it. */
  linkId?: string;
}

@Injectable()
export class MailService implements BeforeApplicationShutdown {
  private readonly logger = new Logger(MailService.name);
  private readonly background = new Set<Promise<void>>();

  constructor(
    @Inject(DIRECT_MAIL) private readonly direct: MailConnection,
    @Inject(POOLED_MAIL) private readonly pooled: MailConnection,
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    @Inject(CONFIG) private readonly config: Pick<ServerConfig, 'MAIL_FROM'>,
  ) {}

  /** Waits for the mail server, but at most 10 seconds. False means that the email was not sent. */
  async sendNow(mail: OutgoingMail): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => {
        this.logger.error(`Email for account ${mail.user.id}: no answer from the mail server`);
        resolve(false);
      }, DIRECT_TIMEOUT_MS);
    });
    try {
      return await Promise.race([this.send(this.direct, mail), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Returns immediately. The email can also be prepared in the background. */
  sendInBackground(mail: OutgoingMail | (() => Promise<OutgoingMail | undefined>)): void {
    const work = this.prepareAndSend(mail).finally(() => this.background.delete(work));
    this.background.add(work);
  }

  /** Waits until all emails in the background are finished. */
  async finishBackground(): Promise<void> {
    while (this.background.size > 0) {
      await Promise.all(this.background);
    }
  }

  /** Before the database is disconnected, because the time of sending is saved there. */
  async beforeApplicationShutdown(): Promise<void> {
    await this.finishBackground();
    this.direct.close();
    this.pooled.close();
  }

  private async prepareAndSend(
    mail: OutgoingMail | (() => Promise<OutgoingMail | undefined>),
  ): Promise<void> {
    try {
      const prepared = typeof mail === 'function' ? await mail() : mail;
      if (prepared) {
        await this.send(this.pooled, prepared);
      }
    } catch (error) {
      this.logger.error(`An email could not be prepared: ${messageOf(error)}`);
    }
  }

  private async send(connection: MailConnection, mail: OutgoingMail): Promise<boolean> {
    const { user, to, content, linkId } = mail;

    try {
      await connection.sendMail({
        from: this.config.MAIL_FROM,
        // As an object, so that no part of the address is read as another recipient.
        to: { name: '', address: to },
        ...render(content(TEMPLATES[user.preferredLocale]), user.preferredLocale),
      });
    } catch (error) {
      this.logger.error(`Email for account ${user.id} was not sent: ${messageOf(error)}`);
      return false;
    }

    try {
      if (linkId) {
        await this.prisma.emailToken.update({
          where: { id: linkId },
          data: { sentAt: this.clock.now() },
        });
      }
    } catch (error) {
      // The email is already on its way, so this is not a failure for the user.
      this.logger.error(`Email for account ${user.id} was sent, not saved: ${messageOf(error)}`);
    }
    return true;
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
