# Application basics

**Status:** Accepted

The application is written from scratch, following the documents in `decisions` and the accepted proposals.

## Technologies

| Part | Used |
|---|---|
| Backend | NestJS, Prisma, PostgreSQL, Socket.IO, Nodemailer |
| Frontend | Angular, Angular Material, NgRx, Transloco, Socket.IO client |
| Validation | Zod, with the same rules in forms and on the server |
| Tests | Vitest, Playwright for tests in a real browser |

Styling uses Angular Material theming and the SCSS of each component. Tailwind CSS is not used.

## Language

The interface and emails are in English and in Serbian (Latin script) from the start.

- The language is saved on the account as `preferredLocale`. It is English for every new user, and they can change it when activating the account or later in the settings.
- Emails are sent in the user's `preferredLocale`, so the first activation email is in English.
- Pages shown before login use the language last used on that device, or English if there is none.
- Text written by users, such as reports and announcements, is not translated.

## Devices

All pages work on phones and desktop.

| Designed first for | Roles |
|---|---|
| Phone | [[Student]], [[Janitor]], [[Porter]] |
| Desktop | [[Dorm manager]], [[Janitor supervisor]], Administrator |
