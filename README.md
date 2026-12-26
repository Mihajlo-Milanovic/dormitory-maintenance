# Dormitory

A web application for one student dormitory: accounts, rooms and maintenance reports. It is being rewritten from scratch, so only a part of it exists. What is planned is described in [documentation](documentation/), and the current step in [Foundation](documentation/proposals/Foundation.md).

| Folder | Content |
|---|---|
| `backend` | API: NestJS, Prisma, PostgreSQL |
| `frontend` | Pages: Angular, Angular Material |
| `shared` | Roles, error codes, limits and validation rules used by both |
| `documentation` | Specification, decisions and proposals |

## Start

You need Node.js 24 or newer and Docker.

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

There are no test accounts yet. They are added together with the login.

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
| `npm run db:seed` | Loads the test data |

The browser tests need a browser, which is downloaded once:

```bash
npx playwright install chromium
```

`npm install` may say that some packages have install scripts that are not approved. The application works without them.

## Settings

All settings are in `.env` in the root folder and are explained in [.env.example](.env.example). Values set in the environment win over the file. `.env` is not in Git, so never put real passwords in `.env.example`.
