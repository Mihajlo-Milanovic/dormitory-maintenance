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
  passwordReset: ({ firstName, url }) => ({
    subject: 'Choose a new password',
    greeting: `Hello ${firstName},`,
    paragraphs: [
      'Someone asked for a new password for your dormitory account.',
      'The link works once and is valid for 1 hour. After the change you will be logged out on all devices.',
    ],
    button: { label: 'Choose a new password', url },
    ending: 'If it was not you, ignore this email. Your password stays the same.',
  }),
  confirmEmail: ({ url }) => ({
    subject: 'Confirm your new email address',
    greeting: 'Hello,',
    paragraphs: [
      'Someone asked to use this email address for their account in the dormitory application.',
      'If it was you, open the link and enter your current password. The link works once and is valid for 1 hour.',
    ],
    button: { label: 'Confirm the email address', url },
    ending: 'If it was not you, ignore this email. Nothing will change.',
  }),
  emailChanged: ({ firstName }) => ({
    subject: 'Your email address was changed',
    greeting: `Hello ${firstName},`,
    paragraphs: [
      'The email address of your dormitory account was changed, so you no longer log in with this one.',
    ],
    ending: 'If it was not you, tell the dormitory staff immediately.',
  }),
};
