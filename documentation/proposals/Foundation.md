# Foundation

*   **Author:** Mihajlo-Milanovic
*   **Status:** Accepted
*   **Date:** 2026-12-24

--------------------------------------------------------------------------------

## Overview

The application is used in one student dormitory. Students report repairs, book the laundry room and vacuum cleaner and follow their bills, and the staff handle repairs, rooms, payments and order in the building. An earlier version exists but was never used in production. It is replaced because the new decisions change so much of it that starting again is cheaper than reworking it.

This is the design of the first step of the new application. It covers the project setup, the six roles (student, janitor, janitor supervisor, porter, dorm manager and administrator), accounts, activation, login, password reset and basic room management. Every later feature builds on it.

The rules come from [[Role split]], [[Login]], [[Room]] and [[Application basics]]. This document describes how they are built and does not repeat all of them.

## The Problem

Every planned feature needs to know who the user is, which role they have and, for a student, which room they live in. Reports, bookings and bills cannot be built or tested without that.

Accounts and rooms also depend on each other. A student account cannot be created without a free bed, so rooms have to be part of the first step.

The application is written from scratch, so this step also sets the structure that later features follow. A mistake here, for example in how access is checked, would be repeated in every feature.

## Goals

*   A new developer can start the application, with a database and test accounts, by following the README.
*   All six roles can log in, and each sees only the pages meant for it.
*   The server checks access on every request. An endpoint with no access rule refuses everyone.
*   Accounts are created, deactivated and reactivated by the responsible role: the administrator for staff, the janitor supervisor for janitors and the dorm manager for students.
*   Whoever manages an account can correct its email address until it is activated. After that, only the owner can change it.
*   The dorm manager can import students from a CSV file. If any row has an error, nothing is imported and all errors are listed by row.
*   A new user receives an email, sets a password and logs in without help from staff. If the link has expired, they can request a new one at login.
*   A user who forgot their password can reset it by email.
*   The dorm manager can create and edit rooms, see how full they are, and move a student to another room.
*   A room can never have more students than beds, even when two people assign the last bed at the same moment.
*   The interface and emails are available in English and in Serbian (Latin script). New users start with English and can change it when activating the account or later in the settings.
*   All pages work at widths of 390 pixels (phone) and 1280 pixels (desktop).

## Non-Goals

*   Reports, jobs, supplies, bookings, prices, bills, room exchange requests, announcements and in-app notifications. Each gets its own design.
*   The parts of deactivation that depend on those features, such as reassigning a janitor's jobs or checking whether a student still has a key. Each feature adds its own part.
*   Moving data from the old application.
*   Deployment to production.
*   Languages other than English and Serbian, two-factor login and public registration.

## Open Questions

None at the moment.

## Critical User Journeys (CUJs)

### CUJ 1: The dorm manager adds a student

*   **Given**: The dorm manager is logged in, and room 204 has a free bed.
*   **When**: They enter the student's first name, last name and email, and choose room 204.
*   **Then**: The account and room assignment are created together, the bed is taken, and the student is sent an activation link. If the email could not be sent, the account is still created and the dorm manager is told.

### CUJ 2: The dorm manager imports students

*   **Given**: A CSV file with 100 students, where row 12 refers to a room that does not exist and row 40 to a room without a free bed.
*   **When**: The dorm manager uploads the file.
*   **Then**: Nothing is imported, and both rows are listed with the reason. After the file is corrected and uploaded again, all 100 accounts are created and activation links are sent.

### CUJ 3: A student activates an account with an expired link

*   **Given**: The account was created five days ago, and the 72-hour link has expired.
*   **When**: The student tries to log in.
*   **Then**: They see that the account is not activated and can request a new link. The link goes only to the address on the account. They set a password and log in.

### CUJ 4: The dorm manager corrects a mistyped email

*   **Given**: A student's account is not activated, because the activation link went to a mistyped address.
*   **When**: The dorm manager corrects the email address.
*   **Then**: The old link stops working and a new one is sent to the corrected address. The student keeps the same account and room.

### CUJ 5: A user resets a password

*   **Given**: A user with an activated account does not remember the password.
*   **When**: They request a reset, open the link within one hour and set a new password.
*   **Then**: The new password works, the link cannot be used again, and all earlier sessions are ended.

### CUJ 6: The janitor supervisor deactivates a janitor

*   **Given**: The janitor is logged in on a phone.
*   **When**: The supervisor deactivates the account.
*   **Then**: The janitor's next request is refused. At login they see that the account is no longer valid, and they cannot request a new link.

### CUJ 7: Someone tries to manage an account outside their role

*   **Given**: The dorm manager is logged in.
*   **When**: They send a request to the server to deactivate a janitor, bypassing the interface.
*   **Then**: The server refuses it and nothing changes.

### CUJ 8: The dorm manager moves a student

*   **Given**: A student lives in room 204, and room 310 has a free bed.
*   **When**: The dorm manager moves the student to room 310.
*   **Then**: The assignment to 204 is closed and one to 310 is opened together. The history shows both.

### CUJ 9: A user changes their email address

*   **Given**: A user with an activated account is logged in.
*   **When**: They enter a new address in the settings, open the link sent to that address and enter their password there.
*   **Then**: They log in with the new address from then on, and the old address gets a notice. If the change is not confirmed, nothing changes. Someone else who opens the link cannot finish the change without the password. Whoever manages the account cannot change the address of an activated account.

## Technical Plan (Architecture)

### Branch and folders

The new application is built on a new branch created from `main`. The old application stays on `main` until the new one replaces it through a pull request.

1. All documentation changes are committed first.
2. The first commit on the branch removes the old backend and frontend and keeps `documentation`.
3. The new code goes into the folders `backend`, `frontend` and `shared`.
4. The work is divided into one pull request per feature, each merged into the new branch. Each contains the server code, pages and tests of one working part.

### Parts of the system

```text
 Browser (Angular)
   pages, language files, route guards
        |
        | HTTPS, JSON
        v
 Backend (NestJS)
   access check -> auth | accounts | rooms -> Prisma -> PostgreSQL
                     |        |
                     +--------+--> mail --> SMTP server
```

| Backend module | Responsible for |
|---|---|
| `auth` | Login, logout, activation, password reset, email links, access check |
| `accounts` | Creating, importing, editing, deactivating and reactivating accounts, and a user's own settings |
| `rooms` | Rooms, room assignments and their history |
| `mail` | Email templates in both languages, and sending |

`accounts` asks `rooms` to assign or free a bed. `rooms` never calls `accounts`, so the dependency goes only one way. When it needs a student's state, it reads and locks the row in `User` directly.

### Shared package

`shared` holds what the backend and frontend must agree on: the types of API requests and responses, the roles and other fixed lists, the error codes, and limits such as the password length. Both import it, so a type change that does not fit one side stops that side's build.

- The three folders are npm workspaces. They are installed together from the root of the repository and have one lock file.
- `shared` never imports from the other two, and it contains no secrets or database code, because everything in it can end up in the browser.
- The database has its own definitions of roles and other lists. The backend build fails if they differ from those in `shared`.
- Validation rules are written with Zod in `shared`. Forms and the server use the same ones, and the types are derived from them. Rules that need the database, such as whether an email is already used, stay on the server.

### Data

`User`, `Room` and `RoomAssignment` have the fields listed in [[Role split]] and [[Room]]. This step adds:

```text
User {
	passwordHash: string | null, // null until the account is activated
}

JanitorSpecialization {
	janitorId: string,
	category: Category, // unique together with janitorId
}

EmailToken {
	id: string,
	userId: string,
	purpose: EmailTokenPurpose, // enum: activation, password_reset, email_change
	newEmail: string | null, // email_change only
	tokenHash: string, // unique
	expiresAt: Date,
	usedAt: Date | null, // also set when the link is invalidated
	sentAt: Date | null, // set when the mail server accepts the email
	createdAt: Date,
}

Session {
	id: string,
	userId: string,
	tokenHash: string, // unique
	createdAt: Date,
	lastUsedAt: Date,
}
```

- `Category` is defined in [[Maintenance report]]. A specialization says which kinds of repairs a janitor takes.
- Emails are trimmed and saved in lower case, so `Ana@x.rs` and `ana@x.rs` are the same account.
- Passwords are stored as Argon2id hashes and must have 8 to 128 characters.
- An email link contains 32 random bytes. Only its SHA-256 hash is saved, so someone who reads the database cannot use it. A slow hash is not needed, because the value is random and cannot be guessed.

### Access check

One check runs before every endpoint. Each endpoint must state one of three rules: public, any logged-in user, or a list of roles. An endpoint without a rule is refused, and an automated test fails if one exists.

For accounts, the role of the caller is not enough. The target's role is checked too:

| Caller | Can manage |
|---|---|
| Administrator | Administrators, dorm managers, janitor supervisors, porters |
| Janitor supervisor | Janitors |
| Dorm manager | Students |

This table exists in one place in the code, and every account query is filtered by it. An account outside the caller's group is answered with "not found". The same rule decides which roles a caller can create.

An administrator cannot deactivate their own account. Deactivating administrators is also done one at a time, using a lock, and the caller must still be active. Two administrators therefore cannot deactivate each other at the same moment, and at least one always remains.

### Rooms and full beds

Checking for a free bed and then assigning it are two actions, so two requests at the same moment could both see the last bed as free. To prevent this:

1. The database transaction first locks the student's account, if it already exists, and checks its state. It then locks the room's row. A second request for the same room waits.
2. It counts the current assignments and compares them with the capacity.
3. It creates the assignment, or fails with `ROOM_FULL`.

- Changing the capacity or making a room inactive uses the same lock on the room. The rules in [[Room]] are refused with these codes: assigning to an inactive room with `ROOM_INACTIVE`, making an occupied room inactive with `ROOM_OCCUPIED`, and a capacity below the number of occupants with `CAPACITY_TOO_LOW`.
- Moving, deactivating and reactivating a student all lock the account first and the rooms after it. A student who is moved and deactivated at the same moment therefore cannot keep a bed.
- When several rooms are involved, as in an import, they are locked in order of their id, so two requests cannot block each other forever. For the same reason, creating a student locks the room before the new account is saved, as the import does.
- A unique index allows only one assignment without an end date per student.
- These transactions use Read Committed, the default of PostgreSQL. The count is a separate query after the lock, so it sees what the previous request saved.

### Changes to one account at the same moment

Two requests can change the same account at once, for example a password reset while someone logs in with the old password. One rule covers all such cases:

1. Every operation that creates or ends a session, creates, uses or invalidates a link, or activates, deactivates, reactivates or moves a user first locks the user's row in the database.
2. It then checks the account's state again. For a login, this includes that the password has not changed since it was checked.
3. Only then does it change links, sessions and rooms.

**Resetting the password, changing the email and deactivating the account all end every session and invalidate every unused link of that user.** Otherwise someone who knew the old password could request an email change, and finish it after the owner has reset the password.

### Account flows

**Create.** One transaction saves the account, its specializations or room assignment, and the activation link. The email is sent after that. If sending fails, the account stays and the response says so.

**Import.** The file has the columns `firstName`, `lastName`, `email` and `roomNumber`, in UTF-8, with at most 1000 rows. The server checks the whole file first, including repeated emails and whether all rows for a room fit in it together. All accounts are created in one transaction. Emails are sent in the background afterwards, because sending hundreds would take too long for one request. The time each one was sent is saved in `EmailToken.sentAt`. The result page links to the list of accounts whose email was not sent. If the server stops before all emails are sent, the remaining accounts stay in this list. The dorm manager asks those students to request a link at login.

**Change email before activation.** Done by whoever manages the account. All unused links stop working and a new activation link is sent. For an activated account the server refuses with `ACCOUNT_ALREADY_ACTIVATED`. The check and the change are one step in the database, so an account activated at the same moment cannot be changed.

**Change email after activation.** Done only by the owner:

1. The logged-in owner enters the new address in the settings. A link valid for 1 hour is sent to it, and the address is saved with the link. An account can request 3 such links per hour, and after that the server answers with `TOO_MANY_ATTEMPTS`.
2. The page opened from the link asks for the current password. A stranger who receives a link sent to a mistyped address therefore cannot finish the change. Wrong passwords are counted and delayed as at login and do not use up the link.
3. The new address moves to the account, and a notice is sent to the old one. The server checks in both steps that no other account uses the new address.

**Deactivate.** One transaction sets `deactivatedAt`, invalidates links, ends sessions and, for a student, closes the room assignment. The first feature that has to refuse or extend deactivation, for example because a student still has a key, also designs how it is connected.

**Reactivate.** Clears `deactivatedAt`. A student needs a room with a free bed. An account that was never activated gets a new activation link.

### First administrator

Someone with access to the server runs a command with a first name, last name and email. It creates an administrator who is not activated and prints the activation link, valid for 72 hours. No email is sent, so this also works before email is set up.

- The command can be run again at any time, for example when the only administrator has lost access. It then creates another administrator with a different email.
- For an administrator who is neither activated nor deactivated, it prints a new link instead of creating a second account. For any other existing email it changes nothing and reports an error.
- It uses the same code as the rest of the application, so the rules for emails and links are the same.
- The test data for development already contains one activated account per role, so the command is not needed there. Test data cannot be loaded in production.

### Login, activation and password reset

Login checks in this order:

| Situation | Answer |
|---|---|
| Login is delayed for this email or blocked for this network address | `TOO_MANY_ATTEMPTS`, with the number of seconds to wait |
| Account is deactivated | `ACCOUNT_DEACTIVATED` |
| Account is not activated | `ACCOUNT_NOT_ACTIVATED`, and the page offers a new link |
| Email is unknown or the password is wrong | `INVALID_CREDENTIALS` |

- The state of the account is answered before the password is checked, so any password gives the first three answers.
- Requesting an activation or reset link gives the same answer whether or not an email was sent, except for a blocked network address, which gets `TOO_MANY_ATTEMPTS`.
- Failed logins and requested links are limited as described in [[Login#Limits]]. The values are in the configuration.
- The counters are kept in memory, so they work for one running server and start from zero after a restart.

### Sessions

After login, the server creates a random 32-byte session token, saves its SHA-256 hash in `Session` and sends the token to the browser in a cookie. On every request it finds the session and the user with one indexed lookup. For a single dorm this load is small. The role is always read from the database.

- A session ends when it has not been used for 7 days. `lastUsedAt` is updated at most once an hour, to avoid a write on every request, and the cookie is renewed at the same time.
- Logging out deletes that session. Resetting the password, changing the email and deactivating the account delete all sessions of that user, so the next request is refused.
- Expired sessions are refused. Those of a user are deleted when that user logs in.
- The cookie is `HttpOnly`, so scripts on the page cannot read it, `Secure`, so it is sent only over HTTPS (except in local development), and `SameSite=Lax`.
- The browser sends the cookie by itself, so another website could try to send a request in the user's name. For every request that changes something, the server also checks that the `Origin` header is the application's own address.
- The frontend and the API are served from the same address, with the API under `/api`. The cookie then works without special cross-site settings.
- Live notifications will later use the same cookie when they connect. Their design must also close open connections when a session ends.

### API

| Endpoint | Who |
|---|---|
| `POST /auth/login`, `/auth/activate`, `/auth/activation-link`, `/auth/password-reset/request`, `/auth/password-reset/confirm`, `/auth/email-change/confirm` | Public |
| `GET /health` (whether the server and database work) | Public |
| `POST /auth/logout`, `GET /me`, `PATCH /me` (only `preferredLocale`), `POST /me/email-change` | Any logged-in user |
| `GET /accounts`, `GET /accounts/:id`, `POST /accounts`, `PATCH /accounts/:id` | Administrator, janitor supervisor, dorm manager, each for their own group |
| `POST /accounts/:id/deactivate`, `/accounts/:id/reactivate` | Same as above |
| `POST /accounts/import` | Dorm manager |
| `GET /rooms`, `GET /rooms/:id` (with occupants and history), `POST /rooms`, `PATCH /rooms/:id` | Dorm manager |
| `POST /accounts/:id/room` (move a student) | Dorm manager |

The addresses in this table are under `/api`. Errors contain a code such as `ROOM_FULL` and never a finished sentence. The frontend turns the code into text in the user's language.

### Frontend

| Page | Who |
|---|---|
| Login, activation, forgotten password, new password, confirming a new email | Everyone |
| Home, with a greeting and links to the pages for the user's role | Any logged-in user |
| Settings (language, email) | Any logged-in user |
| Accounts: list, details, create, edit, deactivate, reactivate | Administrator, janitor supervisor, dorm manager |
| Moving a student to another room | Dorm manager |
| Import students | Dorm manager |
| Rooms: list with occupancy, details, create, edit | Dorm manager |

The logged-in user and the data of each area are kept in classic NgRx (actions, reducer, effects and selectors). The user is loaded at start, and the data of an area is loaded with its pages.

Pages are loaded per area, so a student's phone does not download the management pages. Hiding a page is only for convenience; the server's access check is what protects the data. Lists are shown as tables on desktop and as cards on phones.

### Translations

The interface uses Transloco, with one JSON text file per language: `en` and `sr`. The language changes immediately, without reloading the page.

- Its MessageFormat add-on handles plural forms, which Serbian needs (1 soba, 2 sobe, 5 soba).
- Activating an account saves the language shown on the activation page as `preferredLocale`, so the choice is kept at first login.
- After login the language comes from `preferredLocale`. It is also remembered on the device for the pages shown before login.
- Dates and numbers follow the selected language, and so do the built-in texts of Angular Material, such as those in tables.
- Every error code from the API has a text in both files.
- An automated test fails if the two files do not contain the same texts or use different variables.
- Emails do not use these files. The `mail` module has its own templates in both languages, and the build fails if one is missing. The language is the user's `preferredLocale`, which is English until activation.

### Tests

| Kind | What it covers |
|---|---|
| Unit tests (Vitest) | Individual rules and page components |
| API tests (Vitest) | The running backend with a real PostgreSQL database, including requests sent at the same moment, such as two people assigning the last bed |
| Browser tests (Playwright) | All nine user journeys, from the page to the database, in a phone size and a desktop size |

Browser tests read links from a local test mail server. API tests keep emails in memory instead, which also lets them test what happens when sending fails. No real emails are sent.

### Risks

| Risk | Response |
|---|---|
| Anyone can find out from an email that an account is not activated or is deactivated | Accepted in [[Role split]] and [[Login]]. The limits above slow down checking many addresses |
| Someone who manages accounts tries to take one over by changing its email | They can change it only before activation, when nobody uses the account yet |
| Someone keeps entering wrong passwords for another person's email, and the owner has to wait before each login | Accepted in [[Login#Limits]]. The delay is at most 1 minute. On devices where the owner is already logged in, it affects only confirming a new email |
| Someone who manages accounts creates or corrects an account with their own address and uses it under another name | Creating, correcting, deactivating and reactivating are written to the server log with the ids of both people |
| A user loses both the password and access to their email | They cannot recover the account. It is deactivated and a new one is created |
| Emails do not arrive | Accounts whose activation email was not sent are marked in the list, including imported ones, and users can request a new link. An email sent to a mistyped address still counts as sent |

## Alternatives Considered

### Login sessions: access token and refresh token

The browser holds a signed token valid for about 15 minutes, and a second one in a protected cookie to renew it.

*   **Pros**: The token itself shows who the user is. It suits separate mobile apps, or several services that do not share a database.
*   **Cons**: It needs more code: token renewal, coordination between open tabs and detection of stolen tokens. Deactivation must take effect immediately, so the server would have to read the database on every request anyway.
*   **Reason for Rejection**: Rejected by author: the application serves a single dorm, so one database lookup per request is not a problem. Sessions in the database need less code and end immediately.

### Translations: Angular's built-in translation

A separate version of the application is built for each language.

*   **Pros**: It is maintained as part of Angular, and a missing translation can stop the build.
*   **Cons**: Changing the language reloads the page, so an unfinished form is lost. The server must send each user the right version.
*   **Reason for Rejection**: Rejected by author: it is less flexible than a library that switches the language immediately. The missing check during the build is replaced by an automated test that compares the language files.

### Translations: our own small service

*   **Pros**: No extra dependency, and a missing text can stop the build.
*   **Cons**: Loading, switching and Serbian plural forms have to be written, tested and maintained.
*   **Reason for Rejection**: Rejected by author: Transloco gives the same flexibility with less work.

### API data types: generated from the backend

The backend describes its API in the OpenAPI format, and a command generates the frontend's types from it.

*   **Pros**: The backend is the only source, and the description also gives a browsable page of the API. It works for clients in other languages.
*   **Cons**: Endpoints need extra descriptions, and the command must be run after every change. Incomplete descriptions give wrong types.
*   **Reason for Rejection**: Rejected by author: both sides are written in TypeScript, so a shared package is simpler and needs no generating step.

### API data types: written separately on each side

*   **Pros**: No extra setup, and the two sides are fully independent.
*   **Cons**: Every change is made twice, and nothing warns when one side is forgotten.
*   **Reason for Rejection**: Rejected by author: a shared package avoids the duplicate work, because both sides are written in TypeScript.

### Validation: Valibot

*   **Pros**: It works like Zod and adds less to the download on phones.
*   **Cons**: It has a smaller community, with fewer examples and add-ons.
*   **Reason for Rejection**: Rejected by author: Zod is more widely used, and its larger download is acceptable.

### Validation: class-validator

*   **Pros**: It is the usual way in older NestJS projects.
*   **Cons**: Angular forms cannot use its rules directly, and it needs `class-transformer`, which has had no new version since 2021.
*   **Reason for Rejection**: Rejected by author: the same rules must work in the forms and on the server.

### Browser tests: only the main journeys

Only activation and login, adding a student, and password reset run in a browser. The other journeys are tested through the API.

*   **Pros**: Fewer tests to maintain and faster runs, while failures that block everyone are still found.
*   **Cons**: A broken import or room page can go unnoticed.
*   **Reason for Rejection**: Rejected by author: every approved user journey must be checked from the page to the database.

### Browser tests: none

*   **Pros**: The least setup and the fastest runs.
*   **Cons**: Nothing checks that the pages, cookies and server work together, so someone has to click through the application before each release.
*   **Reason for Rejection**: Rejected by author: every approved user journey must be checked from the page to the database.

### Login: a ready-made library

A library for login and sessions, together with `@nestjs/throttler` for limits.

*   **Pros**: Less security code to write and maintain, and the library is tested by many users.
*   **Cons**: The rules for growing delays, activation by email, roles that manage only certain accounts, and immediate deactivation would still need custom code around it.
*   **Reason for Rejection**: Rejected by author: most of the rules in [[Login]] and [[Role split]] are specific to this application. Password hashing still uses a ready-made library.

### Page data: NgRx SignalStore for accounts and rooms

Each area would have one store file instead of separate actions, reducer, effects and selectors.

*   **Pros**: Less code for simple lists and forms.
*   **Cons**: Two styles in one application, because the logged-in user would stay in the classic store.
*   **Reason for Rejection**: Rejected by author: one style for the whole application is easier to follow than two, and this is worth the extra files. This can be looked at again if the files become a burden.

### First administrator: email in the configuration

If there is no administrator when the server starts, it creates one with the configured email and sends the normal activation link.

*   **Pros**: No manual step after the configuration is set.
*   **Cons**: Email sending must already work. It does not help when the only administrator loses access.
*   **Reason for Rejection**: Rejected by author: the server command works without email and can also restore access later.

### First administrator: setup page

The first visitor to a new installation sees a page for creating the administrator.

*   **Pros**: Nobody needs access to the server.
*   **Cons**: It is a public page that is used once and needs its own protection. A stranger who opens it first becomes the administrator.
*   **Reason for Rejection**: Rejected by author: the server command does the same without a public page.

### Branch: an empty branch without history

*   **Pros**: The history contains only the new application.
*   **Cons**: The documentation loses its history on that branch, and Git refuses a normal merge into `main`.
*   **Reason for Rejection**: Rejected by author: a branch from `main` keeps the documentation history and can replace the old application through a normal pull request.

### Dividing the work: backend first, then frontend

*   **Pros**: The API is complete before any page uses it.
*   **Cons**: Nothing can be tried in the browser until the second half, so mistakes in the API are found late.
*   **Reason for Rejection**: Rejected by author: with one pull request per feature, each part can be tried as soon as it is done.

### Dividing the work: one pull request for everything

*   **Pros**: The least process, with no waiting between parts.
*   **Cons**: The review is very large, so problems are easy to miss and expensive to fix.
*   **Reason for Rejection**: Rejected by author: smaller pull requests can be reviewed carefully.

### Changing an email: password when requesting the change

*   **Pros**: Someone who uses a device that was left logged in cannot even request a change.
*   **Cons**: The link alone finishes the change. A stranger who receives it because of a mistyped address could take over the account.
*   **Reason for Rejection**: Rejected by author: asking for the password on the page opened from the link prevents this, and the user still enters it only once.

### Changing an email: whoever manages the account can do it at any time

The old address would get a notice about every change.

*   **Pros**: They can help a user who has lost both the password and access to their email, and the user keeps the same account.
*   **Cons**: They could enter their own address, reset the password and take over an account that is in use. The notice would arrive only after the change.
*   **Reason for Rejection**: Rejected by author: allowing the change only before activation prevents the takeover instead of reporting it. The cost is that such a user needs a new account.

## Detailed Implementation Plan

The work is done in six pull requests into the branch `rewrite`. After each one, the application starts, all checks pass, and the finished part can be tried in the browser.

| Pull request | Result | Journeys tested |
|---|---|---|
| 1. Project setup | An empty application in two languages, with the access check in place | None |
| 2. Login and activation | All six roles can log in with test accounts | 3 |
| 3. Password reset and settings | Users manage their password, language and email | 5, 9 |
| 4. Staff accounts | Administrators and janitor supervisors manage accounts | 6, 7 |
| 5. Rooms and students | The dorm manager manages rooms and students | 1, 4, 8 |
| 6. Student import | The dorm manager imports a CSV file | 2 |

### Rules for all pull requests

**Files.**
- In the lists below, "New" files are created and "Changed" files exist from an earlier pull request.
- A frontend component `x` means the files `x.ts`, `x.html`, `x.scss` and `x.spec.ts` in the folder `x/`.
- Any other file marked with (t) also has a unit test `*.spec.ts` next to it. The mark applies only to the file directly before it.
- Folders under `backend/prisma/migrations/` have generated names.
- `package.json` files and `package-lock.json` may change in any pull request, but only for scripts and packages named in this plan, and the matching `@types/*` packages.

**Packages.** The latest release within these major versions is installed, and the lock file fixes the exact one.

| Where | Packages |
|---|---|
| Runtime | Node.js 24, PostgreSQL 18 |
| Root | `typescript` 6.0 (Angular 22 does not support 7), `eslint` 10, `typescript-eslint` 8, `angular-eslint` 22, `prettier` 3, `concurrently` 10, `vitest` 5 |
| `shared` | `zod` 4 |
| `backend` | `@nestjs/common`, `core`, `platform-express`, `testing` and `cli` 12, `reflect-metadata`, `rxjs` 7, `prisma`, `@prisma/client` and `@prisma/adapter-pg` 7 (not 8, which was released in December 2026), `argon2`, `cookie-parser`, `ipaddr.js`, `nodemailer` 11, `csv-parse` 7 |
| `frontend` | Angular and Angular Material 22, `@ngrx/store` and `@ngrx/effects` 22, `@jsverse/transloco` and `@jsverse/transloco-messageformat` 8, `@ng-icons/core` and `@ng-icons/material-icons`, `@playwright/test` 1, `pg` and `jsdom` (tests only) |

API tests use the `fetch` built into Node.js. File upload uses what `platform-express` already contains.

**Validation.** Every request body and query has a Zod schema in `shared`, and its type is derived from that schema.
- The backend uses NestJS's `StandardSchemaValidationPipe` for all endpoints and works with the value it returns, so emails arrive trimmed and in lower case. Fields that are not in the schema are removed.
- Forms are Angular Signal Forms and use `validateStandardSchema`. It only checks and does not change the value.
- Numbers in a query are converted from text. Yes/no values in a query accept only `true` and `false`.
- An id in the address that is not a UUID is answered with `NOT_FOUND`. A `roomId` in the request body that is not a UUID gives `VALIDATION_FAILED` with `INVALID_VALUE`.

**Field codes.** The message of every rule is one of these codes. They are used by forms, by the server and by the import.

| Code | Meaning |
|---|---|
| `REQUIRED` | The value is missing or empty |
| `INVALID_VALUE` | Wrong type or not one of the allowed values. Also used for any rule without its own code |
| `TOO_LONG` | Text is longer than allowed |
| `EMAIL_INVALID` | Not an email address |
| `PASSWORD_TOO_SHORT` | A new password has fewer than 8 characters |
| `OUT_OF_RANGE` | A number is too small or too large |

**Errors.** Every error has the form `{ code, details? }`.

| Status | Codes |
|---|---|
| 400 | `VALIDATION_FAILED` (details: a list of `{ field, code }`), `LINK_INVALID` (unknown, used, replaced or expired), `IMPORT_INVALID` (see pull request 6) |
| 401 | `NOT_LOGGED_IN` (no valid session, or the caller was deactivated meanwhile), `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN` (wrong role, or an endpoint without an access rule), `INVALID_ORIGIN`, `ACCOUNT_DEACTIVATED`, `ACCOUNT_NOT_ACTIVATED` |
| 404 | `NOT_FOUND`, `ROOM_NOT_FOUND` (a `roomId` in the request does not exist) |
| 409 | `EMAIL_IN_USE`, `ACCOUNT_ALREADY_ACTIVATED`, `CANNOT_DEACTIVATE_SELF`, `ROOM_FULL`, `ROOM_INACTIVE`, `ROOM_OCCUPIED`, `ROOM_NUMBER_IN_USE`, `CAPACITY_TOO_LOW`, `ALREADY_IN_ROOM`, `STUDENT_DEACTIVATED` |
| 429 | `TOO_MANY_ATTEMPTS` (details: `{ retryAfterSeconds }`) |
| 500 | `INTERNAL_ERROR`. The cause is written only to the server log |
| 503 | `DATABASE_UNAVAILABLE`, only from `GET /health` |

Passwords, links and session tokens are never written to the log.

Two requests can save the same value at the same moment, after both passed the check. The database then refuses the second one, which is answered with `EMAIL_IN_USE` for an email and `ROOM_NUMBER_IN_USE` for a room number.

**Responses.** Reading and changing answer with 200, creating with 201, and actions without data with 204 and no body.

**Database.** Ids are UUIDs, and times are saved in UTC. If a migration does not fit the existing development data, the developer runs `npm run db:reset`. Migrations never delete data by themselves.

**Finished means** that `npm run check` and `npm run test:e2e` pass, both language files are complete, and the new pages work at widths of 390 and 1280 pixels.

### Pages

| Address | Page | Who | Pull request |
|---|---|---|---|
| `/` | `home` | Everyone in pull request 1, then any logged-in user | 1, 2 |
| `/login` | `login` | Visitors. A logged-in user is sent to `/` | 2 |
| `/activate#token=…` | `activate` | Everyone | 2 |
| `/forgot-password` | `forgot-password` | Everyone | 3 |
| `/new-password#token=…` | `new-password` | Everyone | 3 |
| `/confirm-email#token=…` | `confirm-email` | Everyone | 3 |
| `/settings` | `settings` | Any logged-in user | 3 |
| `/accounts`, `/accounts/new`, `/accounts/:id`, `/accounts/:id/edit` | `account-list`, `account-form`, `account-details`, `account-form` | Administrator, janitor supervisor, dorm manager | 4 |
| `/rooms`, `/rooms/new`, `/rooms/:id`, `/rooms/:id/edit` | `room-list`, `room-form`, `room-details`, `room-form` | Dorm manager | 5 |
| `/accounts/import` | `account-import` | Dorm manager | 6 |

- Visitors who open a page that needs a login are sent to `/login`. Logged-in users who open a page not meant for their role are sent to `/`.
- The part of a link after `#` is not sent to the server, so the token does not appear in its logs.
- Opening a link changes nothing until the user confirms on the page, because some email programs open links by themselves.
- For `LINK_INVALID`, `activate` points to login, where a new link can be requested. `new-password` points to `/forgot-password`, and `confirm-email` to the settings.

### Emails

| Email | Requested by | How it is sent | What the caller learns |
|---|---|---|---|
| Activation | Creating an account, correcting its email, reactivating it | Directly, after the transaction | `emailSent` in the response |
| Activation | Import | In the background | The account list marks accounts whose email was not sent |
| Activation, password reset | A link request before login | In the background, so the response time does not reveal whether an account exists | Always the same answer |
| Activation | Administrator command | Not sent, the link is printed | The link |
| Confirming a new email | The owner in the settings | Directly, after the transaction | `emailSent` in the response |
| Notice to the old address | Confirming the new email | In the background | Nothing |

- Both ways of sending set `EmailToken.sentAt` when the mail server accepts an email with a link. The administrator command sets it when it prints the link.
- A failure is written to the server log with the account id.
- Sending directly waits at most 10 seconds. If it fails, `emailSent` is false and everything already saved stays.
- Sending in the background uses the connection pool built into Nodemailer, with 5 connections. Direct emails use a separate connection, so they do not wait behind an import.

### Pull request 1: Project setup

Before this:
1. The documentation is committed to `main`, and the branch `rewrite` is created from it.
2. The author deletes the old plans in `dormitory-maintenance-frontend/docs/` that are not in Git. They are not needed.

**Delete:** all tracked files in `dormitory-maintenance-backend/` and `dormitory-maintenance-frontend/`, and `docker-compose.backend-only.yml`. Files that Git does not track stay on the disk.

| File in the root | Action | Content |
|---|---|---|
| `package.json`, `package-lock.json` | New | Workspaces `shared` (package name `@dormitory/shared`), `backend`, `frontend`. Commands are listed below |
| `tsconfig.base.json` | New | Strict TypeScript settings used by all three |
| `eslint.config.js`, `.prettierrc` | New | Rules for TypeScript and Angular templates. ESLint's own `no-restricted-imports` stops `shared` from importing from the other two |
| `docker-compose.yml` | Changed | Replaced. Only for development, see below |
| `docker/create-test-databases.sql` | New | Creates `dormitory_test` and `dormitory_e2e` next to the development database `dormitory` |
| `.env.example` | Changed | Replaced. Every setting listed below, with values that work for development |
| `.gitignore` | Changed | Add `node_modules`, `dist`, `.angular`, `backend/src/generated`, Playwright reports and both old folders |
| `README.md` | Changed | Replaced. Steps from a fresh copy to a running application, test accounts, all commands |

| Command in the root | What it does |
|---|---|
| `dev` | Builds `shared`, then runs all three with `concurrently`, rebuilding on change |
| `build` | Builds `shared`, then `backend`, then `frontend` |
| `lint`, `test` | Checks and unit tests of all three |
| `test:api` | API tests of the backend |
| `test:e2e` | Builds, empties `dormitory_e2e`, applies migrations, loads the test accounts, then runs Playwright |
| `check` | `build`, `lint`, `test`, `test:api` |
| `db:reset`, `db:seed` | Empties the development database and applies all migrations; loads the test data |

`build`, `dev` and the test commands run `prisma generate` first, so a fresh copy works without extra steps.

**Docker Compose**
- `postgres:18-alpine` on port 5432, with a new volume `postgres-18-data` mounted at `/var/lib/postgresql`, and a health check. The old volume belongs to version 16 and cannot be used.
- `create-test-databases.sql` is mounted into `/docker-entrypoint-initdb.d/`. It runs only when the volume is empty.
- `axllent/mailpit:v1` on port 1025 for sending and 8025 for reading emails.
- The README tells people who used the old application to stop its containers first with `docker compose down --remove-orphans`, and to replace their old `.env` after keeping a copy.

| `shared/` file | Action | Content |
|---|---|---|
| `package.json`, `tsconfig.json`, `vitest.config.ts` | New | Built as ES modules with types |
| `src/index.ts` | New | Exports everything below |
| `src/roles.ts` (t) | New | `Role` list: `student`, `janitor`, `janitor_supervisor`, `porter`, `dorm_manager`, `admin`. `MANAGED_ROLES`: which roles each role can manage. This is the only place with that table |
| `src/locales.ts`, `src/categories.ts` | New | `en`, `sr`; `plumbing`, `electrical`, `furniture`, `heating`, `other` |
| `src/errors.ts` | New | `ErrorCode` and `FieldErrorCode` with all codes above, and the `ApiError` type |
| `src/validation.ts` (t) | New | Sets the message of built-in Zod rules: `REQUIRED` for a missing value, otherwise `INVALID_VALUE` |
| `src/limits.ts` | New | Password 8 to 128 characters, names up to 100, email up to 254, room number up to 10, floor -5 to 50, capacity 1 to 20, import up to 1000 rows and 1 MB |

| `backend/` file | Action | Content |
|---|---|---|
| `package.json`, `tsconfig.json`, `tsconfig.build.json`, `nest-cli.json`, `vitest.config.ts` | New | Project settings, with decorator metadata turned on |
| `vitest.config.api.ts` | New | API tests, with `fileParallelism` off because all files use one database |
| `prisma.config.ts`, `prisma/schema.prisma` | New | Connection and generator only, no tables yet. The client is generated into `src/generated/prisma` |
| `src/cli/seed.ts` | New | Loads the test data. Refuses to run when `NODE_ENV` is `production`. It is built with the backend and run from `dist`, like every command |
| `src/main.ts`, `src/app.setup.ts`, `src/app.module.ts` | New | Start. `app.setup.ts` holds the `/api` prefix, cookies, the trusted proxy, validation and error handling, and is also used by the tests |
| `src/config/load-env.ts` | New | Reads the `.env` in the root with `process.loadEnvFile`, if it exists. Values that are already set win. Also used by `prisma.config.ts` |
| `src/config/config.ts` (t) | New | Checks settings with Zod schemas, one for commands and one for the server. The server does not start if a required setting is missing or any setting is wrong |
| `src/prisma/prisma.module.ts`, `src/prisma/prisma.service.ts` | New | Database connection |
| `src/common/clock.ts` | New | `now()`. Every rule that depends on time uses it, so tests can move the time |
| `src/common/app-error.ts`, `src/common/error.filter.ts` (t) | New | Turns every error into the form above |
| `src/auth/access.decorator.ts` | New | `@Access('public')`, `@Access('logged-in')`, `@Access(roles)` |
| `src/auth/access.guard.ts` (t) | New | Runs before every endpoint and refuses those without a rule |
| `src/auth/origin.guard.ts` (t) | New | For every method except GET, HEAD and OPTIONS, requires `Origin` to equal `APP_URL` |
| `src/auth/auth.module.ts` | New | Registers both guards for the whole application |
| `src/health/health.controller.ts` | New | `GET /health`, public. Answers `{ status: "ok" }`, or 503 with `DATABASE_UNAVAILABLE` |
| `test/support/app.ts`, `test/support/database.ts`, `test/support/global-setup.ts` | New | Start the application for tests with a replaceable clock, apply migrations, and empty the tables before each test. They refuse a database whose name does not end in `_test` |
| `test/access.api-spec.ts` | New | Goes through all endpoints and fails if one has no access rule |
| `test/health.api-spec.ts` | New | The endpoint with and without a database |

| Setting | Required | Development value |
|---|---|---|
| `NODE_ENV`, `PORT` | No | `development`, `3000` |
| `DATABASE_URL` | Yes | The database `dormitory` on `localhost:5432` |
| `DATABASE_URL_TEST`, `DATABASE_URL_E2E` | Only for tests | The databases `dormitory_test` and `dormitory_e2e` |
| `APP_URL` | Yes | `http://localhost:4200`. Used in email links and the `Origin` check. In production it must start with `https://`, and the cookie is `Secure` whenever it does |
| `TRUSTED_PROXY` | No | Empty. The address of the proxy whose forwarded header is accepted |
| `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM` | Only for the server | `localhost`, `1025`, `dormitory@localhost` |
| `SMTP_USER`, `SMTP_PASS` | No | Empty |

The limits from [[Login#Limits]] are optional settings with these default values:

| Setting | Default | Meaning |
|---|---|---|
| `LOGIN_LIMIT_EMAIL` | 5 | Failed logins for one email before the delay starts |
| `LOGIN_LIMIT_ADDRESS` | 300 | Failed logins from one network address before it is blocked |
| `LOGIN_LIMIT_MINUTES` | 15 | How long a failed login is counted |
| `LOGIN_DELAY_SECONDS` | 60 | The longest delay between two attempts |
| `LINK_LIMIT_EMAIL` | 3 | Requested activation and reset links for one email, counted together |
| `LINK_LIMIT_ADDRESS` | 100 | Requested links from one network address before it is blocked |
| `EMAIL_CHANGE_LIMIT` | 3 | Requested email changes for one account |
| `LINK_LIMIT_MINUTES` | 60 | How long a requested link or email change is counted |
| `ADDRESS_BLOCK_MINUTES` | 5 | How long a network address is blocked |

| `frontend/` file | Action | Content |
|---|---|---|
| `package.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.spec.json`, `angular.json`, `public/favicon.ico` | New | Project settings |
| `proxy.conf.js` | New | The development server passes `/api` to the backend, on port 3000 or the one in `API_PORT`, so both have one address |
| `public/i18n/en.json`, `public/i18n/sr.json` | New | All texts, including one for each error code and field code |
| `src/index.html`, `src/main.ts`, `src/styles.scss` | New | Start and the Angular Material theme |
| `src/app/app.ts`, `app.config.ts`, `app.routes.ts` | New | Root component, providers, pages loaded per area |
| `src/app/core/language.service.ts` (t) | New | Selects and remembers the language, and sets it on the `<html>` element |
| `src/app/core/material-labels.ts`, `src/app/core/localized-date.pipe.ts` (t) | New | Texts of Material tables; dates in the selected language |
| `src/app/core/api-error.ts` (t) | New | Turns an error code into a text, with a general text for unknown codes |
| `src/app/shared/language-switch/`, `src/app/pages/home/`, `src/app/pages/not-found/` | New | Components. `home` shows only the name of the application for now |
| `src/i18n.spec.ts` | New | Fails if the two files differ in texts or variables, or if an error code or field code has no text |
| `playwright.config.ts` | New | See [Browser tests](#browser-tests) |
| `e2e/support/mail.ts` | New | Finds the newest email to an address through Mailpit and returns its link |
| `e2e/support/data.ts` | New | Direct access to `dormitory_e2e`. It refuses a database whose name does not end in `_e2e` |
| `e2e/start.spec.ts` | New | Opens the application and changes the language |

#### Browser tests

- Playwright starts the backend on port 3001 and the frontend on port 4201, with `DATABASE_URL_E2E` as the database and `http://localhost:4201` as `APP_URL`.
- Tests run one after another, first in the phone size and then in the desktop size.
- Every test creates its own accounts and rooms with names and emails that contain the size and a random part. No test depends on another or on data left by an earlier run.
- `data.ts` grows with each pull request that needs it: accounts in any state and expired links (2), specializations (4), rooms and assignments (5). New accounts get the password hash of a test account.

### Pull request 2: Login and activation

**Checked first:** a login form made with Signal Forms and Angular Material shows field errors from the shared schema. If this does not work, all forms use Reactive Forms with one validator that calls the same schemas.

**Database:** `User`, `EmailToken`, `Session` and their lists, as in [Data](#data). Indexes: `User.email` (unique), `User(role, lastName, firstName)`, `EmailToken(userId, purpose)`, `Session.userId`.

| Endpoint | Request | Response |
|---|---|---|
| `POST /auth/login` | `email`, `password` | 200 with `Me`, and the cookie `session` |
| `POST /auth/logout` | | 204 |
| `POST /auth/activate` | `token`, `password`, `preferredLocale` | 204. The user is not logged in and continues at login |
| `POST /auth/activation-link` | `email` | 204, also when no email is sent |
| `GET /me` | | `Me`: `id`, `firstName`, `lastName`, `email`, `role`, `preferredLocale` |

At login, the password only has to be present and at most 128 characters long. The minimum length applies only when a password is set. Otherwise a short password would hide the message that the account is deactivated or not activated.

| `shared/src/` file | Action | Content |
|---|---|---|
| `auth.ts` (t) | New | Rules for `email` (trimmed, lower case), a new password and an entered password, and schemas for the table above |
| `me.ts` | New | The type `Me` |
| `index.ts` | Changed | Exports both |

| `backend/` file | Action | Content |
|---|---|---|
| `prisma/schema.prisma` | Changed | The tables above |
| `prisma/migrations/` | New | The migration |
| `src/cli/seed.ts` | Changed | One activated account per role, with the password from the README, and one student who is not activated. Students get rooms in pull request 5 |
| `src/prisma/enum-check.ts` | New | Stops the build if the database lists of roles and locales differ from `shared`. `EmailTokenPurpose` is used only in the backend and is not in `shared` |
| `src/common/user-lock.ts` | New | `lockUser(tx, userId)` locks the user's row and returns its current state. Every operation in [Changes to one account at the same moment](#changes-to-one-account-at-the-same-moment) starts with it |
| `src/auth/password.service.ts` (t) | New | Argon2id hash and check, with 19 MiB of memory, 2 iterations and 1 thread |
| `src/auth/email-token.service.ts` (t) | New | `create(tx, user, purpose, newEmail?)` invalidates earlier links of that kind. `find(tx, token, purpose)` finds the link by its hash, locks its user and then reads the link again. `use(tx, link)` marks it as used. `invalidateAll(tx, userId)` |
| `src/auth/session.service.ts` (t) | New | Create (also deletes the user's expired sessions), find with the user, renew at most once an hour, end one, end all. A session of a deactivated user is never accepted |
| `src/auth/attempt-limiter.ts` (t) | New | The counters from [[Login#Limits]], with the additions below. `reset()` is for tests |
| `src/auth/access.guard.ts` (t) | Changed | Reads the cookie and loads the user |
| `src/auth/current-user.decorator.ts` | New | Gives an endpoint the logged-in user |
| `src/auth/auth.controller.ts`, `src/auth/auth.service.ts` (t) | New | The endpoints under `/auth` |
| `src/auth/auth.module.ts`, `src/app.module.ts` | Changed | Register the new parts |
| `src/accounts/accounts.module.ts`, `src/accounts/me.controller.ts` | New | `GET /me` |
| `src/accounts/account-creator.ts` (t) | New | Saves an account and its activation link. Used by the command here and by the pages later |
| `src/cli/create-admin.ts` | New | `npm run create-admin -w backend -- --first-name … --last-name … --email …`. It needs only `DATABASE_URL` and `APP_URL` |
| `src/mail/mail.module.ts`, `src/mail/mail.service.ts` (t) | New | `sendNow` and `sendInBackground`, as in [Emails](#emails) |
| `src/mail/templates/en.ts`, `sr.ts`, `index.ts` (t) | New | Each email as plain text and simple HTML, with names escaped. The build fails if an email is missing in one language |
| `test/support/mail.ts` | New | Replaces the connection to the mail server in API tests. It keeps emails in memory, returns the newest link for an address, and can be told to fail |
| `test/support/app.ts` | Changed | Uses `mail.ts`, and empties the kept emails and the limit counters before each test |
| `test/login.api-spec.ts`, `test/activation.api-spec.ts`, `test/create-admin.api-spec.ts` | New | See [Test cases](#test-cases) |

**Additions to the limits**
- Every attempt that is not refused by a limit is counted as a failure before the password is checked, so many attempts sent at once cannot pass the limit. It stays counted unless the login succeeds. `ACCOUNT_DEACTIVATED` and `ACCOUNT_NOT_ACTIVATED` therefore count too.
- Each failure is forgotten 15 minutes after it happened.
- From the fifth failure for an email, the next attempt must wait 5 seconds after the last counted one, then 10, 20, 40 and at most 60.
- After a successful login, the counter for that email goes back to zero. The counter for the network address goes down by one, because only this attempt is removed.
- IPv6 addresses are counted by their first 64 bits, because one device can have many.
- Counters that are no longer needed are removed every minute.
- The password is also checked against a fixed hash when the email is unknown, so the answer takes about as long.

| `frontend/src/app/` file | Action | Content |
|---|---|---|
| `core/session/session.actions.ts`, `session.reducer.ts` (t), `session.effects.ts` (t), `session.selectors.ts` | New | NgRx state with the logged-in user, loaded at start with `GET /me`. `NOT_LOGGED_IN` at start only means that there is no user. After any other error, the application shows a message with a button to try again. Clearing the user, for example at logout, also clears the data of all areas, so the next person on the device cannot see it |
| `core/session.guard.ts` (t) | New | Waits for the first `GET /me`, then applies the rules from [Pages](#pages) |
| `core/api.interceptor.ts` (t) | New | On `NOT_LOGGED_IN`, clears the user and opens login, but only if a user was logged in before. Pages opened from an email therefore stay open |
| `core/form-errors.ts` (t) | New | Shows errors from the server next to the right field |
| `layout/shell/` | New | Component: header, menu by role, logout |
| `pages/login/`, `pages/activate/` | New | Components. Login offers a new link for `ACCOUNT_NOT_ACTIVATED` |
| `pages/home/` | Changed | Greets the user by name and links to the pages for their role |
| `app.routes.ts`, `app.config.ts`, `app.ts` | Changed | New pages, NgRx, the shell |

Also changed: `frontend/public/i18n/en.json`, `frontend/public/i18n/sr.json`, `frontend/e2e/support/data.ts`, `README.md`. New: `frontend/e2e/cuj-3-expired-link.spec.ts`.

### Pull request 3: Password reset and settings

| Endpoint | Request | Response |
|---|---|---|
| `POST /auth/password-reset/request` | `email` | 204, also when no email is sent |
| `POST /auth/password-reset/confirm` | `token`, `password` | 204. The user continues at login |
| `PATCH /me` | `preferredLocale` | `Me` |
| `POST /me/email-change` | `newEmail` | 200 with `{ emailSent }`. `EMAIL_IN_USE` also for the current address |
| `POST /auth/email-change/confirm` | `token`, `password` | 204. The user continues at login with the new address |

Confirming an email change checks in this order:
1. The link. If it is not valid, the answer is `LINK_INVALID`.
2. The login limits for the account's current email and the network address. They give `TOO_MANY_ATTEMPTS`, and attempts here are counted exactly as at login.
3. The password. If it is wrong, the answer is `INVALID_CREDENTIALS`, and the link stays valid.
4. Whether another account uses the new address by now. If so, the answer is `EMAIL_IN_USE`.

After a password reset or an email change is confirmed, the page clears the logged-in user from the NgRx state and then opens `/login`. The server has already ended the sessions, and without this a browser that was logged in would be sent to `/`.

Every request for an email change counts towards the limit of 3 per hour, including one refused with `EMAIL_IN_USE`.

| File | Action | Content |
|---|---|---|
| `shared/src/auth.ts` (t), `shared/src/me.ts` | Changed | Schemas for the table above |
| `backend/src/auth/password-reset.service.ts` (t) | New | Request and confirm |
| `backend/src/auth/email-change.service.ts` (t) | New | Request and confirm |
| `backend/src/auth/auth.controller.ts`, `backend/src/auth/auth.module.ts`, `backend/src/accounts/me.controller.ts` | Changed | The endpoints above |
| `backend/src/mail/templates/en.ts`, `sr.ts`, `index.ts` (t) | Changed | Password reset, confirming a new email, notice to the old address |
| `backend/test/password-reset.api-spec.ts`, `backend/test/me.api-spec.ts` | New | See [Test cases](#test-cases) |
| `frontend/src/app/pages/forgot-password/`, `new-password/`, `confirm-email/`, `settings/` | New | Components. `confirm-email` asks for the current password |
| `frontend/src/app/pages/login/`, `frontend/src/app/layout/shell/` | Changed | Links to the forgotten password page and the settings |
| `frontend/src/app/core/session/session.actions.ts`, `session.reducer.ts` (t), `session.effects.ts` (t) | Changed | Changing the language of the logged-in user, and clearing the user after a confirmed password reset or email change |
| `frontend/src/app/app.routes.ts`, `frontend/public/i18n/en.json`, `frontend/public/i18n/sr.json` | Changed | New pages and texts |
| `frontend/e2e/cuj-5-password-reset.spec.ts`, `frontend/e2e/cuj-9-email-change.spec.ts` | New | Browser tests. The refusal in journey 9 is added in pull request 4 |

### Pull request 4: Staff accounts

**Database:** `JanitorSpecialization`.

```text
Account {
	id, firstName, lastName, email, role, preferredLocale, createdAt,
	status: active | not_activated | deactivated,
	activated: boolean, // stays true after deactivation. The email can be edited only while it is false
	emailNotSent: boolean,
	specializations: Category[] | null, // null for everyone who is not a janitor
}
```

| Endpoint | Request | Response |
|---|---|---|
| `GET /accounts` | `page` (from 1), `pageSize` (25, at most 100), `search` (name or email), `role`, `status`, `emailNotSent` | `{ items: Account[], total }`, ordered by last name, first name, id |
| `GET /accounts/:id` | | `Account` |
| `POST /accounts` | `role`, `firstName`, `lastName`, `email`, and `specializations` for a janitor | `{ account, emailSent }` |
| `PATCH /accounts/:id` | Any of `firstName`, `lastName`, `email`, `specializations` | `{ account, emailSent }` |
| `POST /accounts/:id/deactivate` | | `Account` |
| `POST /accounts/:id/reactivate` | | `{ account, emailSent }` |

- `emailNotSent` is true when an account is neither activated nor deactivated and its newest activation link has no `sentAt`. An email still waiting to be sent also counts, so the page says that sending can take a few minutes.
- `emailSent` is null whenever no email was needed.
- An email equal to the saved one counts as not sent in the request, so it causes no error and no new link.
- `specializations` replaces the whole list and needs at least one value (`REQUIRED`). For someone who is not a janitor it gives `INVALID_VALUE`.
- Deactivating an account that is already deactivated, or reactivating an active one, changes nothing.
- The email of a deactivated account that was never activated can be corrected. The link is sent only when the account is reactivated.
- Creating a role outside the caller's group is refused with `FORBIDDEN`.
- Until pull request 5, creating or reactivating a student is also refused with `FORBIDDEN`, because rooms do not exist yet. Listing, viewing, editing and deactivating students already work.

| File | Action | Content |
|---|---|---|
| `shared/src/accounts.ts` (t), `shared/src/index.ts` | New, Changed | Schemas and types for the above |
| `backend/prisma/schema.prisma`, `backend/src/cli/seed.ts` | Changed | The new table, and specializations for the test janitor |
| `backend/prisma/migrations/` | New | The migration |
| `backend/src/prisma/enum-check.ts` | Changed | Adds `Category` |
| `backend/src/accounts/managed-accounts.ts` (t) | New | The filter built from `MANAGED_ROLES` that every account query uses |
| `backend/src/accounts/accounts.controller.ts`, `accounts.service.ts` (t) | New | The endpoints above. Creating, correcting an email, deactivating and reactivating are written to the server log with the ids of the caller and the account |
| `backend/src/accounts/deactivation.service.ts` (t) | New | Deactivate and reactivate. Deactivating an administrator first locks the rows of all administrators in order of id, then checks that the caller is still active |
| `backend/src/accounts/account-creator.ts` (t), `accounts.module.ts` | Changed | Specializations, and the new parts |
| `backend/test/accounts.api-spec.ts`, `backend/test/deactivation.api-spec.ts` | New | See [Test cases](#test-cases) |
| `frontend/src/app/state/accounts/accounts.api.ts`, `accounts.actions.ts`, `accounts.reducer.ts` (t), `accounts.effects.ts` (t), `accounts.selectors.ts` | New | NgRx state of accounts |
| `frontend/src/app/pages/accounts/accounts.routes.ts` | New | Pages of the area. Loads the state with them |
| `frontend/src/app/pages/accounts/account-list/`, `account-form/`, `account-details/` | New | Components: table or cards with the mark "email not sent" and a filter for it, create and edit, details with deactivation and reactivation |
| `frontend/src/app/shared/confirm-dialog/` | New | Component that asks before deactivating |
| `frontend/src/app/app.routes.ts`, `frontend/src/app/layout/shell/`, `frontend/src/app/pages/home/`, `frontend/public/i18n/en.json`, `frontend/public/i18n/sr.json` | Changed | New pages, menu and texts |
| `frontend/e2e/cuj-6-deactivate-janitor.spec.ts`, `cuj-7-outside-role.spec.ts` | New | Browser tests |
| `frontend/e2e/cuj-9-email-change.spec.ts`, `frontend/e2e/support/data.ts` | Changed | The refusal for whoever manages the account; janitors with specializations |

### Pull request 5: Rooms and students

**Database:** `Room` and `RoomAssignment`. `Room.number` is unique. The migration adds, by hand, a unique index on `RoomAssignment.studentId` for rows without an end date, and an index on `RoomAssignment.roomId` for the same rows. The database also checks that capacity is at least 1.

**Checked first:** a second, empty migration does not remove these indexes. If Prisma tries to, the README says to delete those lines from new migrations. In both cases an API test fails if the unique index is missing.

```text
Room { id, number, floor, capacity, active, occupied }
RoomDetails = Room + {
	occupants: { accountId, firstName, lastName, from }[],
	history: { accountId, firstName, lastName, from, to }[], // ended assignments, newest first
}
Account + { room: { id, number } | null } // null for everyone without a current assignment
```

| Endpoint | Request | Response |
|---|---|---|
| `GET /rooms` | | `Room[]`, all rooms. The page filters them by capacity, free beds and active |
| `GET /rooms/:id` | | `RoomDetails` |
| `POST /rooms` | `number`, `floor`, `capacity` | `Room`, active |
| `PATCH /rooms/:id` | Any of `number`, `floor`, `capacity`, `active` | `Room` |
| `POST /accounts/:id/room` | `roomId` | 200 with `Account` |
| `POST /accounts`, `POST /accounts/:id/reactivate` | Also `roomId` for a student | As before |

- A missing `roomId` for a student gives `VALIDATION_FAILED` with `REQUIRED`. For everyone else it gives `INVALID_VALUE`.
- A room number is trimmed, saved in upper case and has 1 to 10 characters, so `204a` and `204A` are the same room.
- Rooms are ordered by floor and then by number as people read it, so 9 comes before 10.
- The highest capacity of 20 and the floors from -5 to 50 are decided here and are not rules from [[Room]]. They only catch typing mistakes, such as 30 beds instead of 3. They can be changed in `shared/src/limits.ts`.

| File | Action | Content |
|---|---|---|
| `shared/src/rooms.ts` (t) | New | Schemas and types for the above |
| `shared/src/accounts.ts` (t), `shared/src/index.ts` | Changed | `roomId` and `room` |
| `backend/prisma/schema.prisma`, `backend/src/cli/seed.ts` | Changed | The new tables, 12 rooms on 3 floors with 1 to 3 beds, and a room for each test student |
| `backend/prisma/migrations/` | New | The migration |
| `backend/src/rooms/rooms.module.ts`, `rooms.controller.ts`, `rooms.service.ts` (t) | New | Room endpoints. Changes lock the room's row first |
| `backend/src/rooms/room-assignments.service.ts` (t) | New | `assign(tx, studentId, roomId)`, `move(tx, studentId, roomId)`, `close(tx, studentId)`. The student is locked first, then all rooms in order of id. Moving to the same room is refused with `ALREADY_IN_ROOM`, and moving a deactivated student with `STUDENT_DEACTIVATED` |
| `backend/src/accounts/accounts.controller.ts`, `accounts.service.ts` (t), `account-creator.ts` (t), `deactivation.service.ts` (t), `accounts.module.ts`, `backend/src/app.module.ts` | Changed | Students can be created, moved and reactivated. Deactivation calls `close` in the same transaction |
| `backend/test/rooms.api-spec.ts`, `backend/test/students.api-spec.ts` | New | See [Test cases](#test-cases) |
| `backend/test/accounts.api-spec.ts`, `backend/test/deactivation.api-spec.ts` | Changed | Creating and reactivating students is no longer refused |
| `frontend/src/app/state/rooms/rooms.api.ts`, `rooms.actions.ts`, `rooms.reducer.ts` (t), `rooms.effects.ts` (t), `rooms.selectors.ts` | New | NgRx state of rooms. Loaded with the rooms pages and, for `room-select`, with the accounts pages, but there only for the dorm manager |
| `frontend/src/app/pages/rooms/rooms.routes.ts`, `room-list/`, `room-form/`, `room-details/` | New | Pages of the area |
| `frontend/src/app/shared/room-select/` | New | Component for choosing an active room with a free bed, found by number |
| `frontend/src/app/state/accounts/accounts.api.ts`, `accounts.actions.ts`, `accounts.reducer.ts` (t), `accounts.effects.ts` (t) | Changed | Moving a student |
| `frontend/src/app/pages/accounts/accounts.routes.ts`, `account-form/`, `account-details/` | Changed | Choosing a room, moving and reactivating a student |
| `frontend/src/app/app.routes.ts`, `frontend/src/app/layout/shell/`, `frontend/src/app/pages/home/`, `frontend/public/i18n/en.json`, `frontend/public/i18n/sr.json` | Changed | New pages, menu and texts |
| `frontend/e2e/cuj-1-add-student.spec.ts`, `cuj-4-correct-email.spec.ts`, `cuj-8-move-student.spec.ts` | New | Browser tests. Journey 8 opens both rooms: the old one shows the ended assignment, the new one the student |
| `frontend/e2e/support/data.ts` | Changed | Rooms and assignments |

### Pull request 6: Student import

`POST /accounts/import` receives the file as the form field `file` and returns `{ created }`. A request without a file gives `VALIDATION_FAILED`.

1. Check the whole file. The first problem ends the import and is returned alone.
   - The file has at most 1 MB, is in UTF-8, is not empty and has at most 1000 rows. A byte order mark at the start is accepted.
   - A comma or a semicolon separates the columns, because Excel uses a semicolon with Serbian settings. The header row decides which one.
   - All four columns are present, in any order and each only once. Upper and lower case do not matter, and other columns are ignored.
   - The text can be read as CSV. If not, for example because a quotation mark is not closed, or if a required column is repeated, the answer is `FILE_MALFORMED`.
   - A file with only a header row counts as empty.
2. Check each row with the same rules as the form for one student, then repeated emails in the file and emails already in use. Blank lines are skipped but still counted in row numbers. Missing cells at the end of a row count as empty, and extra cells are ignored. `roomNumber` follows the room number rule from `shared/src/rooms.ts`, so `204a` finds room `204A`.
3. Start one transaction, which can last up to 30 seconds, and lock all rooms from the file in order of id. Check that each exists, is active and has enough beds. All rows with that room count, including those with another error. If there are too few beds, every row of that room gets `ROOM_FULL`.
4. If steps 2 or 3 found any error, save nothing and return all of them together.
5. Save all accounts in order of email, their assignments and links, and commit.
6. Only then send the emails in the background.

If someone else uses one of the emails between steps 2 and 5, the database refuses the duplicate. The checks then run again, so that row is reported like any other error. After three failed runs the answer is `INTERNAL_ERROR`.

`IMPORT_INVALID` contains a list of `{ row, column, code }`. Rows are numbered as in a spreadsheet, so the header is row 1.

| Error | `row` | `column` | Codes |
|---|---|---|---|
| In a row | Number | Name | All field codes, and `EMAIL_REPEATED`, `EMAIL_IN_USE`, `ROOM_NOT_FOUND`, `ROOM_INACTIVE`, `ROOM_FULL` |
| Missing column | null | Name | `COLUMN_MISSING` |
| Whole file | null | null | `FILE_TOO_LARGE`, `NOT_UTF8`, `FILE_MALFORMED`, `FILE_EMPTY`, `TOO_MANY_ROWS` |

The result page says how many accounts were created and that emails are being sent. It links to the accounts whose email was not sent, and tells the dorm manager to ask those students to open the login page and request a link there. The mail account used in production must allow about 1000 emails at once for a full import.

| File | Action | Content |
|---|---|---|
| `shared/src/accounts.ts` (t), `shared/src/errors.ts` | Changed | Import types, and `ImportErrorCode` with the codes that are new here |
| `backend/src/accounts/import/import-parser.ts` (t) | New | Step 1, with `csv-parse` |
| `backend/src/accounts/import/import.service.ts` (t) | New | Steps 2 to 6 |
| `backend/src/accounts/accounts.controller.ts`, `accounts.module.ts` | Changed | The endpoint, for dorm managers. A file refused by the upload itself is also reported as `FILE_TOO_LARGE` |
| `backend/src/rooms/room-assignments.service.ts` (t) | Changed | `assignMany(tx, assignments)` |
| `backend/test/import.api-spec.ts` | New | See [Test cases](#test-cases) |
| `frontend/src/app/state/accounts/accounts.api.ts`, `accounts.actions.ts`, `accounts.reducer.ts` (t), `accounts.effects.ts` (t), `accounts.selectors.ts` | Changed | Sending the file, and its result or errors |
| `frontend/src/app/pages/accounts/account-import/` | New | Component: file choice, example file, list of errors, result |
| `frontend/public/import-example.csv` | New | The columns and two example rows |
| `frontend/src/app/pages/accounts/accounts.routes.ts`, `account-list/`, `frontend/public/i18n/en.json`, `frontend/public/i18n/sr.json`, `frontend/src/i18n.spec.ts` | Changed | The new page, a link to it, and texts, also for import codes |
| `frontend/e2e/cuj-2-import.spec.ts` | New | Browser test. It creates 10 rooms with 10 beds and writes the file with 100 students itself, so the emails are new in each run |

### Test cases

These are the cases the API tests must cover, in addition to the normal path of every endpoint.

| Test file | Cases |
|---|---|
| `login` | Each answer in the order from [Login, activation and password reset](#login-activation-and-password-reset), also with a password of one character. An account that is deactivated and was never activated gives `ACCOUNT_DEACTIVATED`. Delay after the fifth failure, also for an unknown email. A successful login clears it. 50 wrong passwords sent at once do not pass the limit. Address limit and its end after 5 minutes. A session ends after 7 days without use. Logout ends only one session. The cookie has the right attributes. A forged forwarded header and a foreign `Origin` are refused |
| `activation` | Expired, used and replaced links, and a link of another kind. Two uses at the same moment: one succeeds. Activation and deactivation at the same moment. The chosen language is saved. The fourth request in an hour gives the same answer but sends no email. The address limit gives `TOO_MANY_ATTEMPTS`. No link for a deactivated account |
| `create-admin` | New administrator, new link for one not activated, error for any other existing email, including a deactivated administrator. Works without email settings |
| `password-reset` | Unknown, not activated and deactivated accounts give the same answer and get no email. Expired, used and replaced links. The old password stops working. All sessions end. An email change requested before the reset gives `LINK_INVALID` afterwards |
| `me` | Changing the language. Wrong password when confirming: the failure counts, the link stays valid. Expired and used links. `EMAIL_IN_USE` when requesting, and when the address is taken before confirming. Confirming from a browser that is not logged in. All sessions and other links end. The old address gets a notice. Limit of 3 requests |
| `accounts` | Every role against every role, for reading, creating, editing and deactivating. Search, filters and pages. `emailNotSent` for direct, background and printed links. Changing the email of an activated account. The same email with a new name. Activation and email change at the same moment. The account stays when the email cannot be sent. Correcting a deactivated account sends nothing |
| `deactivation` | The next request is refused. Links stop working. Repeating it changes nothing. Reactivating an account that was never activated sends a new link. Two administrators deactivate each other at the same moment: one remains. Self-deactivation is refused |
| `rooms` | Other roles are refused. Occupancy is right. Capacity below the number of occupants. Making an occupied room inactive. Repeated number, also in lower case. Order of 9 and 10. The unique index exists |
| `students` | 10 requests for the last bed at the same moment: one succeeds. Moves between two rooms in both directions at the same moment do not block each other. Lowering the capacity while someone moves in. Moving and deactivating the same student at the same moment leaves no open assignment. `ALREADY_IN_ROOM`, `STUDENT_DEACTIVATED`, `ROOM_INACTIVE`, `ROOM_NOT_FOUND`. History after a move. Deactivation frees the bed. Reactivation requires a room with a free bed |
| `import` | Other roles are refused. Each row and file code. Several rows for one room with too few beds. Both separators, a byte order mark, blank lines, other column orders, missing and extra cells, a room number in lower case. 1000 correct rows. An email taken during the import. Two imports with the same emails at the same moment. Nothing is saved after an error. Emails are sent and `sentAt` is set |

A login at the same moment as a password reset has no test, because the moment is hard to hit reliably. The rule in [Changes to one account at the same moment](#changes-to-one-account-at-the-same-moment) covers it.

### Verification

| Command | Checks |
|---|---|
| `npm run build` | Types, differences between `shared` and the database lists, missing emails |
| `npm run lint` | Code rules |
| `npm test` | Unit tests of all three folders, language files |
| `npm run test:api` | Backend with PostgreSQL |
| `npm run test:e2e` | User journeys in both sizes |

At the end, someone who has not worked on the project follows the README on a fresh copy and logs in with each test account.

--------------------------------------------------------------------------------

*Drafted with EGM*
