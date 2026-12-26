import type { Locale } from '@dormitory/shared';
import { en } from './en.js';
import { sr } from './sr.js';

/** The content of an email. The same content is sent as plain text and as HTML. */
export interface MailContent {
  subject: string;
  greeting: string;
  paragraphs: string[];
  /** Shown as a button in HTML and as an address in plain text. */
  button?: { label: string; url: string };
  ending: string;
}

export interface MailTemplates {
  activation: (values: { firstName: string; url: string }) => MailContent;
  passwordReset: (values: { firstName: string; url: string }) => MailContent;
  /** Sent to the new address. Without a name, because the address may belong to someone else. */
  confirmEmail: (values: { url: string }) => MailContent;
  /** Notice to the old address. */
  emailChanged: (values: { firstName: string }) => MailContent;
}

/** The build stops here if a language or one of its emails is missing. */
export const TEMPLATES: Readonly<Record<Locale, MailTemplates>> = { en, sr };

export interface RenderedMail {
  subject: string;
  text: string;
  html: string;
}

export function render(content: MailContent, locale: Locale): RenderedMail {
  const { subject, greeting, paragraphs, button, ending } = content;
  const toHtml = (text: string) => `<p>${escapeHtml(text)}</p>`;

  return {
    subject,
    text: [
      greeting,
      ...paragraphs,
      ...(button ? [`${button.label}:\n${button.url}`] : []),
      ending,
    ].join('\n\n'),
    html: [
      `<!doctype html><html lang="${locale === 'sr' ? 'sr-Latn' : locale}"><body>`,
      ...[greeting, ...paragraphs].map(toHtml),
      ...(button
        ? [`<p><a href="${escapeHtml(button.url)}">${escapeHtml(button.label)}</a></p>`]
        : []),
      toHtml(ending),
      '</body></html>',
    ].join('\n'),
  };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
