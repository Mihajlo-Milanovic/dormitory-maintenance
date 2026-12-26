import type { SendMailOptions } from 'nodemailer';
import type { MailConnection } from '../../src/mail/mail.service.js';

/** Replaces the mail server. Keeps the emails in memory. */
export class TestMail implements MailConnection {
  /** Set to true to make sending fail. */
  failing = false;
  private readonly sent: { to: string; subject: string; text: string }[] = [];

  sendMail({ to, subject, text }: SendMailOptions): Promise<void> {
    if (this.failing) {
      return Promise.reject(new Error('The test mail server refuses all emails.'));
    }
    this.sent.push({
      to: (to as { address: string }).address,
      subject: subject ?? '',
      text: text as string,
    });
    return Promise.resolve();
  }

  close(): void {}

  to(address: string): { subject: string; text: string }[] {
    return this.sent.filter((mail) => mail.to === address);
  }

  /** The token of the link in the newest email to an address. */
  newestToken(address: string): string {
    const text = this.to(address).at(-1)?.text ?? '';
    const token = /#token=(\S+)/.exec(text)?.[1];
    if (!token) {
      throw new Error(`There is no link for ${address}.`);
    }
    return token;
  }

  reset(): void {
    this.failing = false;
    this.sent.length = 0;
  }
}
