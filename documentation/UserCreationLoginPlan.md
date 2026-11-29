# User Creation → Login: Implementation Options

**Date:** 2026-11-29
**Status:** Implemented — SMTP email is the primary invitation-delivery path. The option comparison below is retained for context.
**Decision:** Adopt the Option 3 subset now: SMTP out-of-band invite/reset links, purpose-separated one-time tokens, no debug tokens, no password hashes in responses, and deactivation that revokes sessions. Rate limiting, mandatory production secrets, and MFA remain follow-ups.
**Scope:** `dormitory-maintenance-backend/src/users/**`, `dormitory-maintenance-backend/src/auth/**`, `dormitory-maintenance-frontend/src/app/**`
**Goal:** Decide how to make an admin-created user able to log in, and compare the path of least resistance with industry-standard approaches.

Paths below are relative to the repository root.

---

## Problem (verified against the current code)

| Layer | Current code | Effect |
| --- | --- | --- |
| Backend create | `dormitory-maintenance-backend/src/users/users.service.ts:61-72` generates a random 16-byte hex password, hashes it, and creates the user with `active: false`. The plaintext is never returned. | Created user has no password anyone knows. |
| Backend login | `dormitory-maintenance-backend/src/auth/auth.service.ts:18-23` rejects `!user.active` before password verification. | Even with a known password, login is refused. |
| Backend invite | `users.service.ts:143-170` (`POST /api/v1/users/:id/invite`) creates a 3-day activation token and returns `debugActivationToken`. | The only credential that can fix the account exists, but only via raw API. |
| Backend activation | `auth.service.ts:160-192` (`POST /api/v1/auth/activate`) sets a new password, `activatedAt`, and `active: true`. | The fix endpoint exists and works. |
| Frontend admin layer | `dormitory-maintenance-frontend/src/app/services/admin.service.ts:40-56` has `getUsers`, `createUser`, `importUsersCsv`, `updateUser` — no invite call. | No UI path can request an invitation. |
| Frontend store | `src/app/store/admin-users/admin-users.actions.ts:5-24` has load/create/import/update only. | Invite/activation state is absent. |
| Frontend UX | `src/app/components/admin/user-creation-form/user-creation-form.ts:41-51` closes the form and alerts "User created successfully." `user-table.ts:24-27` only toggles `active`. | Admin is told success, but the user still cannot authenticate. Toggling `active` does not set a usable password. |
| Frontend routes | `src/app/app.routes.ts:6-108` has only `/auth/login` plus guarded role areas; no `/auth/activate`. | No screen consumes the activation token. |
| CSV import | `users.service.ts:173-350` calls the same `createInTx()`; `csv-import-fix-plan.md:39` explicitly lists invite/activation as a non-goal. | Bulk-created users have the same problem. |

**Conclusion:** the backend provisioning chain (`create → invite → activate → login`) is complete; the SPA stops after `create`. That is the direct cause of "created user cannot log in".

---

## Implemented outcome (SMTP mailer)

The chosen path is **Option 3 (SMTP)** rather than manual token handoff:

- `nodemailer` sends activation and password-reset emails from `src/mail/mail.service.ts`. Links use `/auth/activate#token=...` and `/auth/reset-password#token=...`; the fragment keeps the token out of server logs and `Referer` headers.
- `UsersService.create()` and `importCsv()` create the user and a hashed `INVITE` token in one transaction, then email the link after commit. No token is returned in any API response. Delivery failures are reported via `emailSent` / `emailFailures` so the admin can resend without losing the records.
- `ActivationToken.type` (`INVITE` / `PASSWORD_RESET`) separates the two flows; `/auth/activate` and `/auth/password-reset/confirm` only accept their own type. Anonymous `debugToken` / `debugActivationToken` values are gone.
- A user activates exactly once: activation requires an unused invite, sets `activatedAt` and `active: true`, consumes the token, and writes an `ACTIVATE_USER` audit entry. Reactivation by an admin reuses the existing password and never sends a new invite.
- Admin can **deactivate** (revokes refresh tokens and disconnects live sockets) and **reactivate**; enabling a never-activated user is rejected, and **Resend activation email** is available only then.
- User responses use an explicit public `select`, excluding `passwordHash`. Password resets email a link, return a generic response, revoke sessions, and are audited.
- Frontend adds public `/auth/activate`, `/auth/forgot-password`, and `/auth/reset-password` pages. Activation redirects to `/auth/login?activated=true`; password reset redirects to `/auth/login?reset=true`.

Configuration: see `.env.example`. `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, and `FRONTEND_URL` are injected by both compose files. Without `SMTP_HOST`, links are logged for local development; with `NODE_ENV=production`, delivery fails loudly instead of silently dropping the invite.

### Related issues (addressed by the implementation above)

1. **Password hashes are returned by the users API.** `users.service.ts:22-39` (`findAll` / `findOne`) returns the whole Prisma record, including `passwordHash`. It is exposed to admins by `GET /api/v1/users`, `GET /api/v1/users/:id`, `POST /api/v1/users`, and `PATCH /api/v1/users/:id`. The frontend mapper drops it, but it is on the wire.
2. **Invite and reset tokens are interchangeable.** Both use `ActivationToken` (`prisma/schema.prisma:95-103`) with no type discriminator. `activateAccount()` (`auth.service.ts:160-176`) accepts *any* unused, unexpired token and activates the account. `confirmPasswordReset()` (`auth.service.ts:219-250`) accepts the same token types but intentionally does not activate.
3. **Password reset is effectively unauthenticated account takeover today.** `requestPasswordReset()` (`auth.service.ts:194-217`) returns `debugToken` to an anonymous caller who knows an email address. That token can be passed to `/auth/activate` to set a new password **and** activate the account. For active users, `/auth/password-reset/confirm` alone is enough to take over the account. There is no mailer, so the debug token is the only delivery mechanism.
4. **No tests** cover single-user create, invite, activation, reset, or inactive-user login rejection. The e2e suite creates active users directly with a known hash (`test/dormitory-maintenance.e2e-spec.ts:78-133`).
5. Minor: `login.dto.ts` exists but is unused by the login route; backend activation/reset require 6 characters while the frontend login form requires 8.

---

## Shared acceptance criteria

Regardless of the chosen option:

- An admin can create a user through `/admin/users`, and that user can authenticate at `/auth/login` without manual database edits.
- No endpoint returns `passwordHash` or a usable activation/reset token to a client that is not entitled to it.
- Activation tokens cannot be consumed by the password-reset flow and vice versa.
- Create, invite, activate, and password changes are audited with actor attribution.
- CSV-imported users are covered by the same path as singly created users.
- Tests cover: inactive login rejection, create → invite → activate → login, wrong-purpose token rejection, and the chosen happy path through the UI.
- Backend and frontend `npm test` and `npm run build` pass.

---

## Option 0 — Operational workaround, zero code (least resistance today)

This uses only endpoints that already exist. It is a **local-development unblock, not a deployable process**.

1. In `/admin/users`, click the status toggle for the new user → `PATCH /api/v1/users/:id { "active": true }` (`user-table.ts:24-27`).
2. Call `POST /api/v1/auth/password-reset/request` with `{"email":"..."}` and copy `debugToken` from the response.
3. Call `POST /api/v1/auth/password-reset/confirm` with `{"token":"...","newPassword":"..."}`.
4. The user logs in at `/auth/login`.

Why it works: step 1 satisfies the `active` check in `validateUser()`, and step 3 replaces the unknown random password hash.

| Pros | Cons |
| --- | --- |
| No development work; works immediately. | Admin must use curl/Postman and pass plaintext tokens/password around manually. |
| No schema or UI changes. | Relies on `debugToken` in an anonymous endpoint — anyone who knows the email can do the same (account takeover). |
| Uses only existing endpoints. | No activation audit entry, no email, no expiry UX; doesn't scale to CSV imports. |
| | Conflates reset and activation; leaves issue #2 and #3 above open. |

**Verdict:** acceptable only on a local/dev instance. Do not document this as the production onboarding process.

---

## Option 1 — Smallest code change: admin sets the initial password at creation

Let the admin choose the password in the creation form and create the account as active.

**Backend changes**

- `src/users/dto/create-user.dto.ts`: add `password` with a validation decorator (align length with frontend policy, e.g. `@MinLength(8)`).
- `users.service.ts:61-72`: hash the supplied password instead of generating a random one; set `active: true` (or keep `false` only if a separate "enable" action is added).
- Strip `passwordHash` from all user responses (`findAll`, `findOne`, `create`, `update`): Prisma `select` or a `toPublicUser()` mapper.
- `import-users.dto.ts` / `importCsv()`: decide whether CSV rows carry a password column (simplest) or remain inactive and need a separate bulk flow. A password column in CSV is a security regression; prefer keeping imported users inactive and handling them with Option 2.

**Frontend changes**

- Add a password field to `user-creation-form.html`/`.ts` and include it in the payload.
- Update mapper/service specs for the new field.
- Optionally change `user-table.ts:24-27` so toggling to active is only allowed after a password exists.

| Pros | Cons |
| --- | --- |
| Smallest implementation; one form, one DTO change. | Admin knows and transmits every initial password. |
| No token/email infrastructure needed. | No proof that the intended user received the credential. |
| Easy to test end to end. | Password can end up in CSVs, chats, audit logs, or browser history. |
| | No first-login password change unless added. |
| | Diverges from the documented rule "Administrators never see or set user passwords" (`documentation/AdminAccountCreation.md:103`). |

**Verdict:** reasonable for an internal prototype or a single trusted operator; not a production onboarding model. If chosen, still fix the hash leak and the reset-token takeover issue.

---

## Option 2 — Complete the existing invite/activation flow in the SPA (recommended pragmatic path)

Keep the backend design and build the missing UI. This is the closest fit to the code and documentation already in the repo.

### Backend work (small hardening, endpoints already exist)

1. Give tokens a purpose: add `type` (`INVITE` / `PASSWORD_RESET`) to `ActivationToken` (`prisma/schema.prisma:95-103`) plus a migration, or introduce separate `InvitationToken` / `PasswordResetToken` tables. Have `invite()` and `requestPasswordReset()` write their own type; have `activateAccount()` and `confirmPasswordReset()` filter by it.
2. Stop returning `debugActivationToken` / `debugToken` unconditionally. Gate them behind a non-production debug flag, or remove them once the UI can display the invite token to the admin. Keep the reset-request response generic for anti-enumeration.
3. Strip `passwordHash` from `findAll()` / `findOne()` responses.
4. Audit `ACTIVATE_USER` (and optional `PASSWORD_CHANGE`) with actor = activated user.
5. Add rate limiting / attempt caps on `login`, `activate`, and `password-reset/*` (even a simple DB/Redis counter).

### Frontend work

1. `services/admin.service.ts`: add `inviteUser(id): Observable<InviteResponse>` → `POST users/${id}/invite`; define `InviteResponse` in `models/`.
2. `store/admin-users/`: add `inviteUser`, `inviteUserSuccess`, `inviteUserFailure` actions, an effect, and state for the last returned token/result; clear it on a new invite or on navigate away.
3. `components/admin/user-table/`: add an **Invite** action per inactive user; show the returned token in a dialog with a "Copy" button and a short note that it expires in 3 days. Keep the active toggle, but disable "activate" for users with no activation record if that state can be exposed.
4. `services/auth.service.ts`: add `activate(token, password)` → `POST auth/activate`; optionally `requestPasswordReset` / `confirmPasswordReset` for parity.
5. `store/auth/` (or a small standalone component service): add activation actions/effects with error handling; on success navigate to `/auth/login` with a message.
6. `app.routes.ts`: add public `auth/activate` with a lazy-loaded form; accept the token from a query parameter or let the user paste it. The route must remain public (only `/auth/login` currently has `guestGuard`).
7. CSV import: after `importUsersCsvSuccess`, offer "Invite all N inactive users" or automatically invite the imported ids and present the tokens together. Do not leave bulk-created users stranded.
8. Tests: `admin.service.spec.ts` invite URL/body, effects and reducer specs, activation component/service specs, backend e2e for create → invite → activate → login, inactive-login rejection, and cross-purpose token rejection.

| Pros | Cons |
| --- | --- |
| Uses the backend flow that already exists; minimal backend change. | Token delivery remains manual until an email sender exists. |
| Admins never see or set user passwords. | Requires several coordinated frontend changes plus a migration. |
| Token has a 3-day expiry and audit trail (`INVITE_USER`). | Debug token must be surfaced carefully (admin-only dialog, not a global toast). |
| Clear, testable happy path. | Doesn't by itself solve rate limiting or first-login policy. |

**Verdict:** recommended next milestone. It fixes the reported problem while staying consistent with `documentation/AdminAccountCreation.md` and `documentation/AuthImplementation.md:654-664`.

---

## Option 3 — Industry best practice (target architecture)

The production-grade version of Option 2, with delivery and abuse controls added.

**Identity lifecycle**

- Invitation is initiated by an admin but delivered **out of band** (transactional email/SMS) through a mailer adapter (SMTP, SES, SendGrid, etc.). The API response contains no token.
- Single-purpose, one-time, short-lived tokens: separate `InvitationToken` and `PasswordResetToken` records (or a strict `type` column), stored only as salted hashes (Argon2 or HMAC-SHA256 with server secret), with `expiresAt`, `usedAt`, attempt counts, and revocation. Invites expire in hours/days; resets in minutes.
- Token in the email link is single-use; after consumption, the user is forced to set a password meeting policy (length, common/breached-password check) and is optionally forced to change it again on first login if a temporary password was used.
- Password-reset requests always return a generic message (no `debugToken`, no account enumeration).
- Email verification for self-service signup if it is later enabled; no signup today is correct for this domain.

**Abuse resilience**

- Rate limiting and lockout on login, activation, and reset (per IP and per account), with exponential backoff or CAPTCHA after thresholds.
- Audit log entries for create/invite/activate/reset/password-change/role-change with actor, target, timestamp, and state diff; alerts on failed-activation spikes.
- MFA/WebAuthn readiness and step-up auth for admin actions; least-privilege roles already exist via `RolesGuard`.
- Session hygiene: keep `httpOnly`/`Secure`/`SameSite` refresh cookies; add CSRF tokens if cross-site origins are ever allowed; keep short-lived access tokens and rotation/reuse detection (already implemented).
- Secret management: mandatory `JWT_SECRET` in production (no fallback), separate secrets per environment, secret rotation plan.

**Operational**

- Outbox/queue for email delivery with retries and observability; admin can resend an invite, which revokes the previous token.
- Bulk onboarding via CSV imports creates users and queues invitations; results report per-row delivery status.
- Deactivation immediately revokes refresh-token families (today only the JWT path is blocked).

| Pros | Cons |
| --- | --- |
| Production-ready, scalable, auditable. | Largest effort: email infrastructure, schema migration, rate-limit store. |
| No secrets travel through admin UI/API responses. | Requires ops configuration (SMTP/API keys, Redis or equivalent). |
| Resistant to takeover, enumeration, and brute force. | More test surface and monitoring to maintain. |
| Supports self-service and bulk onboarding. | Overkill for a local demo with one trusted admin. |

**Verdict:** the target state before exposing the system to real users outside a trusted lab.

---

## Comparison at a glance

| | Option 0: workaround | Option 1: admin-set password | Option 2: invite/activate UI | Option 3: best practice |
| --- | --- | --- | --- | --- |
| Unblocks created user | Yes, manually | Yes | Yes | Yes |
| Admin knows password | No (uses reset) | **Yes** | No | No |
| Token delivered to user | Admin copies from API | N/A | Admin copies from UI | Email/out-of-band only |
| Expiry / one-time enforcement | Partial | N/A | 3-day, single-use | Short, single-use, revocable |
| Brute-force / enumeration protection | None | None | None until added | Rate limits, generic responses |
| Password hash leak fixed | No | Only if included | Only if included | Yes |
| Token-purpose confusion | Exposed | Not relevant | Fixed | Fixed by design |
| Effort | None | Small | Medium | Large |
| Suitable for production | **No** | **No** | Conditionally | **Yes** |

---

## Recommendation and sequencing (resolved)

1. **Implemented:** Option 3 subset with SMTP delivery, explicit token purposes, no debug tokens, no password hashes in responses, one-time activation, resend/reactivate flow, and session revocation on deactivation. Option 0 remains a local debugging shortcut only, not a user-facing process.
2. **Before real deployment:** finish the remaining Option 3 items — rate limiting on login/activate/reset, mandatory production `JWT_SECRET`/`JWT_REFRESH_SECRET`, align the 6-character backend minimum with the 8-character frontend rule, and an email outbox with retries/monitoring.
3. **Later:** MFA/WebAuthn readiness and alerting on failed-activation spikes.

**Explicitly do not ship:** `debugToken` / `debugActivationToken` in ordinary API responses, a shared untyped `ActivationToken` table, or password hashes in user-list responses.

---

## Decisions and remaining open questions

- **Resolved:** activation redirects to `/auth/login?activated=true` (no auto-login), so `guestGuard` and NgRx session handling stay untouched.
- **Resolved:** CSV imports email invitations automatically for every valid row; per-row delivery failures are returned as `emailFailures`. Tokens are never downloadable or displayed to admins.
- **Resolved:** SMTP was selected as the delivery mechanism; `FRONTEND_URL` builds absolute links. Configure it via `.env` / compose.
- **Open:** align the backend 6-character minimum with the frontend 8-character rule and decide whether to add a breached-password check.
- **Open:** backfill invitations for pre-existing inactive users that have never activated (admin can resend individually from `/admin/users`).
- **Open:** confirm the production SMTP provider and frontend origin before exposing the system outside a trusted lab.

---

## Verification checklist

- Create a user (`POST /api/v1/users`) and confirm the activation email is sent to that address (or logged locally when `SMTP_HOST` is empty). The API response contains no token.
- Open the email link (`/auth/activate#token=...`), set a password, then log in at `/auth/login`. A second use of the link fails.
- Login fails while `active: false` and before activation, with the same generic "Invalid credentials" response.
- A password-reset token is rejected by `/auth/activate`, and an invite token is rejected by `/auth/password-reset/confirm`.
- `GET /api/v1/users` and other user responses contain no `passwordHash`, `debugToken`, or `debugActivationToken`.
- Deactivate the user: refresh tokens are revoked, live sockets are disconnected, and re-enabling keeps the same password and sends no new invite. Enabling a never-activated user is rejected; **Resend activation email** is available only for those users.
- CSV import creates inactive users, emails invitations, and reports `emailFailures` per address when delivery fails.
- Backend `npm run build`, `npm run lint`, and `npm test` pass (14 tests). Frontend `npm run build` passes; the auth/admin-user service, effects, mapper, and user-table specs pass when run individually. The full frontend suite still has pre-existing cross-file TestBed isolation failures (missing router providers, stale `/api/notifications` URLs, and socket mock assumptions) that are unrelated to this work.
