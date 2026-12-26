import type { MailTemplates } from './index.js';

export const en: MailTemplates = {
  activation: ({ firstName, url }) => ({
    subject: 'Activate your dormitory account',
    greeting: `Hello ${firstName},`,
    paragraphs: [
      'An account has been created for you in the dormitory application. Choose a password to start using it.',
      'The link works once and is valid for 72 hours. If it expires, try to log in and you will be offered a new one.',
    ],
    button: { label: 'Activate the account', url },
    ending: 'If you did not expect this email, you can ignore it.',
  }),
};
