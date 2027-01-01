# Dormitory

A web application for one student dormitory: accounts, rooms and maintenance reports. It is being rewritten from scratch, so only a part of it exists. What is planned is described in [documentation](documentation/). The first step, [Foundation](documentation/proposals/Foundation.md), is finished, and the current one is [Maintenance](documentation/proposals/Maintenance.md).

| Folder | Content |
|---|---|
| `backend` | API: NestJS, Prisma, PostgreSQL |
| `frontend` | Pages: Angular, Angular Material |
| `shared` | Roles, error codes, limits and validation rules used by both |
| `documentation` | Specification, decisions and proposals |

## Start

You need Node.js 24.2 or newer and Docker.

1. If you used the old application on this computer, do these two things first:
   - Stop its containers. Its data stays on the disk.
     ```bash
     docker compose -p dormitory-maintenance down --remove-orphans
     ```
   - Keep a copy of your old `.env` outside the repository if you need anything from it. The next step replaces it.
2. Install the packages and create the settings:
   ```bash
   npm install
   cp .env.example .env
   ```
3. Start the database and the test mail server, then create the tables and load the test data:
   ```bash
   docker compose up -d --wait
   npm run db:reset
   npm run db:seed
   ```
4. Start the application:
   ```bash
   npm run dev
   ```

| Address | What is there |
|---|---|
| http://localhost:4200 | The application |
| http://localhost:4200/api/health | Shows whether the server and the database work |
| http://localhost:8025 | All emails sent during development |

### Test accounts

`npm run db:seed` creates these accounts. The password of each is `dormitory`.

| Email | Role |
|---|---|
| `student@dorm.test` | Student |
| `janitor@dorm.test` | Janitor for plumbing and heating |
| `janitor-2@dorm.test` | Janitor for plumbing and electrical repairs |
| `janitor-supervisor@dorm.test` | Janitor supervisor |
| `porter@dorm.test` | Porter |
| `dorm-manager@dorm.test` | Dorm manager |
| `admin@dorm.test` | Administrator |
| `new-student@dorm.test` | Student who has not activated the account. Try to log in to request a link, then open it from http://localhost:8025 |

It also creates 12 rooms on 3 floors. Both students live in room 204. There are also 7 maintenance reports from different users. The first janitor is working on one of them and has paused another.

If the application reports an error after you download new changes, the tables may have changed. Run `npm run db:reset` and `npm run db:seed` again.

## First administrator

An empty installation has no accounts. Someone with access to the server creates the first administrator:

```bash
npm run build
npm run create-admin -w backend -- --first-name Ana --last-name Anić --email ana@example.com
```

The command prints a link for choosing the password, valid for 72 hours. It sends no email, so it works before email is set up. Run it again to get a new link, or with another email if nobody has access to an administrator account any more.

The administrator adds the dorm manager, the janitor supervisor and the porters under **Accounts**. The janitor supervisor adds the janitors in the same place. The dorm manager first adds the rooms under **Rooms**, and then the students, because every student needs a room with a free bed.

Many students can be added at once from a CSV file, under **Accounts** → **Import students**. That page describes the file and has an example. An import sends one email per student, so in production the mail account must allow up to 1000 emails at once.

## Commands

Run them in the root folder.

| Command | What it does |
|---|---|
| `npm run dev` | Starts everything and rebuilds on change |
| `npm run build` | Builds everything |
| `npm run check` | Build, lint, unit tests and API tests. Run it before every pull request |
| `npm run lint` | Checks the code and its formatting |
| `npm run format` | Fixes the formatting |
| `npm test` | Unit tests |
| `npm run test:api` | API tests. They empty the database `dormitory_test` |
| `npm run test:e2e` | Browser tests. They empty the database `dormitory_e2e` |
| `npm run db:reset` | **Deletes everything** in the development database and creates the tables again |
| `npm run db:seed` | Loads the test accounts, rooms and maintenance reports |

Stop `npm run dev` before you run `build`, `check`, `test:e2e` or `db:seed`. They build the same files again, which stops the running server.

The browser tests need a browser, which is downloaded once:

```bash
npx playwright install chromium
```

`npm install` may say that some packages have install scripts that are not approved. The application works without them.

## Settings

All settings are in `.env` in the root folder and are explained in [.env.example](.env.example). Values set in the environment win over the file. `.env` is not in Git, so never put real passwords in `.env.example`.
