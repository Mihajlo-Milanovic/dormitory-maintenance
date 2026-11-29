import { Injectable, Logger } from '@nestjs/common';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export interface MailRecipient {
  email: string;
  name: string;
}

/**
 * SMTP delivery for activation and password-reset links.
 *
 * Configuration (all optional locally, required in production):
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, FRONTEND_URL
 *
 * When SMTP_HOST is not set, links are logged to the console for local
 * development. In production a missing SMTP_HOST is an error so that an
 * invitation can never silently disappear.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;
  private readonly frontendUrl: string;
  private readonly isProduction = process.env.NODE_ENV === 'production';

  constructor() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT ?? 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    this.from = process.env.MAIL_FROM || user || 'noreply@localhost';
    this.frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:4200').replace(/\/$/, '');

    this.transporter = host
      ? nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          ...(user && pass ? { auth: { user, pass } } : {}),
        })
      : null;
  }

  get configured(): boolean {
    return this.transporter !== null;
  }

  async sendActivationEmail(recipient: MailRecipient, token: string): Promise<void> {
    const link = this.buildLink('activate', token);
    await this.deliver(
      recipient,
      'Activate your Dormitory Maintenance account',
      [
        `Hello ${recipient.name},`,
        '',
        'An administrator created an account for you in the Dormitory Maintenance system.',
        'Open the link below to set your password and activate the account:',
        link,
        '',
        'This link can only be used once and expires in 3 days.',
        'If you were not expecting this message, you can ignore it.',
      ].join('\n'),
      link,
      'Activate your account',
    );
  }

  async sendPasswordResetEmail(recipient: MailRecipient, token: string): Promise<void> {
    const link = this.buildLink('reset-password', token);
    await this.deliver(
      recipient,
      'Reset your Dormitory Maintenance password',
      [
        `Hello ${recipient.name},`,
        '',
        'Open the link below to choose a new password:',
        link,
        '',
        'This link can only be used once and expires in 1 hour.',
        'If you were not expecting this message, you can ignore it.',
      ].join('\n'),
      link,
      'Reset your password',
    );
  }

  private buildLink(route: 'activate' | 'reset-password', token: string): string {
    // The token travels in the URL fragment: fragments are not sent to the
    // server in HTTP requests or Referer headers.
    return `${this.frontendUrl}/auth/${route}#token=${encodeURIComponent(token)}`;
  }

  private async deliver(
    recipient: MailRecipient,
    subject: string,
    text: string,
    link: string,
    actionLabel: string,
  ): Promise<void> {
    if (!this.transporter) {
      if (this.isProduction) {
        throw new Error('SMTP_HOST is not configured');
      }
      this.logger.warn(`SMTP is not configured; link for ${recipient.email}: ${link}`);
      return;
    }

    try {
      await this.transporter.sendMail({
        from: this.from,
        to: recipient.email,
        subject,
        text,
        html: `<p>${escapeHtml(text).replace(/\n/g, '<br>')}</p><p><a href="${escapeHtml(
          link,
        )}">${escapeHtml(actionLabel)}</a></p>`,
      });
      this.logger.log(`Sent "${subject}" to ${recipient.email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send "${subject}" to ${recipient.email}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      throw error;
    }
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
