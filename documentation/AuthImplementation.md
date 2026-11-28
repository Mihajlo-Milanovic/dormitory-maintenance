# Authentication Implementation — Detailed Reference

This document describes **how authentication and authorization are actually implemented** in the Student Dormitory Maintenance System, based on the current source code. It covers the backend (NestJS + Prisma + Passport), the frontend (Angular + NgRx), the WebSocket layer, the database models, configuration, and the known gaps between the specification and the implementation.

**Status:** Reflects the code as committed · **Stack:** Angular 22 + NgRx 22, NestJS 12, Passport.js (Local + JWT), Argon2, PostgreSQL/Prisma 7, Socket.IO

> The role identifier is consistently `admin` throughout the code, tests, and documentation; the UI displays it as the label "Administrator". Remaining implementation gaps and caveats are collected in [§14 Known Discrepancies and Caveats](#14-known-discrepancies-and-caveats).

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Technology Stack and Dependencies](#2-technology-stack-and-dependencies)
3. [Backend Module and Application Configuration](#3-backend-module-and-application-configuration)
4. [Environment Variables](#4-environment-variables)
5. [Database Models (Prisma)](#5-database-models-prisma)
6. [Backend Authentication Flows](#6-backend-authentication-flows)
7. [Authorization and RBAC](#7-authorization-and-rbac)
8. [Frontend Authentication Implementation](#8-frontend-authentication-implementation)
9. [WebSocket Authentication](#9-websocket-authentication)
10. [User Provisioning (No Self-Registration)](#10-user-provisioning-no-self-registration)
11. [Security Design Notes](#11-security-design-notes)
12. [Endpoint and Route Access Matrix](#12-endpoint-and-route-access-matrix)
13. [Tests](#13-tests)
14. [Known Discrepancies and Caveats](#14-known-discrepancies-and-caveats)
15. [File Map](#15-file-map)
16. [Deployment / Configuration Checklist](#16-deployment--configuration-checklist)

---

## 1. Architecture Overview

This repository is a **two-package monorepo**. There is no Next.js/NextAuth, Supabase Auth, Auth.js, or OAuth provider anywhere in the system. Authentication is implemented from scratch using Passport strategies on the backend and a hand-written token/session layer on the frontend.

```
┌───────────────────────────────┐          ┌──────────────────────────────────────────┐
│ Angular SPA (port 4200 / :80) │          │ NestJS REST API (port 3000)              │
│                               │          │                                          │
│ • AuthService (token store)   │  HTTP    │ • LocalStrategy / JwtStrategy            │
│ • authInterceptor (Bearer+401)│ ───────► │ • AuthController + AuthService           │
│ • NgRx auth store + effects   │ ◄─────── │ • Guards (JwtAuthGuard, RolesGuard)      │
│ • auth/guest/role guards      │  JSON    │ • Prisma → PostgreSQL                    │
│ • WebSocketService            │          │ • NotificationsGateway (Socket.IO JWT)   │
└───────────────────────────────┘          └──────────────────────────────────────────┘
        │  refresh cookie (httpOnly)                 │
        └─────────────── SameSite=strict ────────────┘
```

**Division of responsibility:**

| Concern | Owner |
|---|---|
| Identity, password verification, token issuance | Backend `AuthService` |
| Access-token signing/verification | Backend `@nestjs/jwt` + Passport |
| Refresh-token rotation, reuse detection, storage | Backend `AuthService` + `RefreshToken` table |
| Refresh cookie (httpOnly) | Backend `AuthController` |
| Roles, authorization, RBAC enforcement | Backend `RolesGuard` + service-level checks |
| Access-token storage | Frontend `AuthService` (`sessionStorage` + in-memory `BehaviorSubject`) |
| Attaching Bearer token, refresh-on-401 | Frontend `authInterceptor` |
| Session restore, route protection | Frontend app initializer + `authGuard`/`guestGuard`/`roleGuard` |
| Session UI state | Frontend NgRx `auth` feature |
| Cross-tab session sync | Frontend `BroadcastChannel('auth-session')` |
| WebSocket authentication | Backend `NotificationsGateway` verifies the same JWT |

The frontend is served through the same origin as the API in Docker (`nginx.conf`) and through the Angular dev proxy (`proxy.conf.mjs`). This is important because the refresh cookie uses `SameSite=strict`; both `/api` and `/ws` are proxied so the cookie and WebSocket handshake share an origin.

---

## 2. Technology Stack and Dependencies

### Backend (`dormitory-maintenance-backend/package.json`)

| Package | Version | Role in auth |
|---|---|---|
| `@nestjs/jwt` | `^12.0.2` | Signs and verifies access JWTs |
| `@nestjs/passport` | `^12.0.0` | Passport integration and `AuthGuard` base class |
| `passport` | `^0.7.0` | Core strategy framework |
| `passport-local` | `^1.0.0` | Email + password strategy |
| `passport-jwt` | `^4.0.1` | Bearer-token strategy |
| `argon2` | `^0.45.1` | Password hashing and hashing of refresh/activation/reset tokens |
| `cookie-parser` | `^1.4.7` | Parses the `refreshToken` cookie in `main.ts` |
| `class-validator` / `class-transformer` | `^0.15.1` / `^0.5.1` | DTO validation via the global `ValidationPipe` |
| `@prisma/client` / `@prisma/adapter-pg` / `pg` | `^7.10.0` / `^7.10.0` / `^8.23.1` | User and token persistence |

Dev dependencies relevant to auth: `@types/passport-jwt`, `@types/passport-local`, `@types/cookie-parser`, `dotenv`, `vitest`, `@nestjs/testing`, `supertest`, `testcontainers`.

### Frontend (`dormitory-maintenance-frontend/package.json`)

| Package | Version | Role in auth |
|---|---|---|
| `@angular/core`, `@angular/router`, `@angular/forms`, `@angular/common` | `^22.2.0` | SPA, routing, guards, reactive form |
| `@ngrx/store`, `@ngrx/effects` | `^22.0.1` | Auth state, actions, effects |
| `socket.io-client` | `^4.8.4` | Sends the JWT on the WebSocket handshake |
| `rxjs` | `~7.8.0` | Token subjects, shared refresh, guard observables |

**No** frontend auth library (no `angular-auth-oidc-client`, no OAuth), **no** `jwt-decode` (the token is opaque to the SPA), and **no** Zod. Backend validation uses `class-validator`; frontend form validation uses Angular `Validators`.

---

## 3. Backend Module and Application Configuration

### 3.1 `AuthModule`

`dormitory-maintenance-backend/src/auth/auth.module.ts` is the central wiring:

```ts
@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'super-secret-jwt-key',
      signOptions: {
        expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any,
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    LocalStrategy,
    JwtStrategy,
    LocalAuthGuard,
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [AuthService, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
```

**Explanation:**

- `PassportModule` provides the Passport registry that the strategies register into.
- `JwtModule.register(...)` creates a module-local `JwtService` used by `AuthService` to sign access tokens.
- `AuthService`, the two strategies, and the three guards are all providers so they can be injected anywhere in the module.
- The module exports `AuthService`, `JwtAuthGuard`, and `RolesGuard` so *other* feature modules (`UsersModule`, `ReportsModule`, `JobsModule`, `SuppliesModule`, `NotificationsModule`) can protect their controllers. `LocalAuthGuard` is intentionally not exported because only the login endpoint uses it.
- `AuthModule` is registered in `app.module.ts` alongside the global `PrismaModule`, which exports `PrismaService`.

> **Note:** The fallback secret `'super-secret-jwt-key'` is a development convenience. In production, `JWT_SECRET` must be set; otherwise anyone can forge access tokens. See [§11](#11-security-design-notes).

### 3.2 Bootstrap (`src/main.ts`)

```ts
const app = await NestFactory.create(AppModule);
app.use(cookieParser());
app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

const configuredOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean)
  : ['http://localhost:4200', 'http://127.0.0.1:4200', 'http://localhost', 'http://localhost:80'];

app.enableCors({
  origin: configuredOrigins,
  credentials: true,
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
});

await app.listen(process.env.PORT ?? 3000);
```

**Why each piece matters for auth:**

- `cookieParser()` is required so `AuthController` can read `request.cookies.refreshToken`.
- The global `ValidationPipe` with `whitelist: true` strips undeclared properties from DTO bodies and `transform: true` converts plain JSON into DTO instances so `class-validator` decorators run. This is the only request validation layer; there is no Zod.
- CORS `credentials: true` allows the browser to send/receive the refresh cookie. The allowed origins default to the local Angular dev server and the Docker-exposed frontend. `CORS_ORIGIN` overrides this with a comma-separated list.
- There is **no global auth guard**: a route is public unless a controller/handler explicitly applies `JwtAuthGuard` (and optionally `RolesGuard`).
- There is **no** Helmet, rate limiter, or CSRF middleware. `SameSite=strict` on the cookie is the main CSRF mitigation.

### 3.3 Second `JwtModule` registration (`notifications.module.ts`)

`NotificationsModule` registers its own `JwtModule` with the **same** `JWT_SECRET` / `JWT_EXPIRES_IN` defaults:

```ts
JwtModule.register({
  secret: process.env.JWT_SECRET || 'super-secret-jwt-key',
  signOptions: { expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any },
})
```

This is needed because `NotificationsGateway` injects `JwtService` directly to verify tokens during the Socket.IO handshake. It must use the identical secret as `AuthModule`, otherwise WebSocket verification would reject tokens issued by the REST API.

---

## 4. Environment Variables

| Variable | Used in | Default / example | Notes |
|---|---|---|---|
| `JWT_SECRET` | `auth.module.ts`, `strategies/jwt.strategy.ts`, `notifications.module.ts` | Fallback `super-secret-jwt-key`; example `super-secret-jwt-key-dormitory-maintenance` | Signs and verifies all access JWTs. Shared by REST and WS. |
| `JWT_EXPIRES_IN` | `auth.module.ts`, `auth.service.ts`, `notifications.module.ts` | Fallback `15m` | Access-token lifetime. Not set in any env/compose file, so `15m` is always used in practice. |
| `JWT_REFRESH_SECRET` | `.env`, `development.env`, both compose files | `super-secret-refresh-key-dormitory-maintenance` | **Dead configuration.** Never read in source: refresh tokens are opaque random strings, not JWTs. |
| `NODE_ENV` | `auth.controller.ts` (cookie `secure` flag) | `production` in the backend Dockerfile final stage | When `production`, the refresh cookie gets the `Secure` attribute. |
| `DATABASE_URL` | `prisma.service.ts`, `prisma.config.ts`, `prisma/seed.ts`, e2e test | Compose: `postgresql://postgres:postgres@postgres:5432/dormitory_maintenance?schema=public` | Local dev example uses `localhost`. See caveat below about `.env`. |
| `CORS_ORIGIN` | `main.ts` | Comma-separated origins; defaults to the localhost values listed in §3.2 | Not set in any env/compose file. |
| `PORT` | `main.ts` | `3000` | Set in both compose files. |
| `BACKEND_URL` | frontend `proxy.conf.mjs` | `http://localhost:3000` | Dev proxy target for `/api` and `/ws`. |

**Env files on disk** (the root `.gitignore` pattern `*.env*` keeps them untracked):

- `dormitory-maintenance-backend/.env` — contains `DATABASE_URL` **twice** (the second, `postgresql://postgres:postgres@localhost:5432/dormitory`, wins on load and is likely wrong), plus `JWT_SECRET` and `JWT_REFRESH_SECRET`.
- `dormitory-maintenance-backend/development.env` — local `DATABASE_URL` pointing at `localhost:5432/dormitory_maintenance`, plus both JWT secrets.
- `docker-compose.yml` and `docker-compose.backend-only.yml` inject `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, and `PORT=3000` into the backend container.
- There is **no `.env.example`**; the compose files are the closest thing to a production reference.

---

## 5. Database Models (Prisma)

Schema: `dormitory-maintenance-backend/prisma/schema.prisma`; migration: `prisma/migrations/20261115224833_admin/migration.sql`.

### 5.1 Roles

```prisma
enum Role {
  student
  janitor
  admin
}
```

These are the three canonical roles. The Prisma enum is imported directly on both backend (`Role.admin`) and frontend (`UserRole = 'student' | 'janitor' | 'admin'`).

### 5.2 `User` (auth-relevant fields)

```prisma
model User {
  id           String   @id @default(uuid())
  name         String
  email        String   @unique
  passwordHash String
  role         Role
  active       Boolean  @default(true)
  roomNumber   String?              // students only
  activatedAt  DateTime?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  activationTokens ActivationToken[]
  refreshTokens    RefreshToken[]
  auditLogsActor   AuditLog[] @relation("ActorAuditLogs")
  // ... reports, jobs, notifications, etc.
}
```

`active` is the master switch: login, JWT strategy validation, and refresh all refuse inactive users.

### 5.3 `RefreshToken`

```prisma
model RefreshToken {
  id        String    @id @default(uuid())
  userId    String
  tokenHash String
  family    String              // rotation family / reuse detection
  expiresAt DateTime
  revokedAt DateTime?
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

**Explanation of the family model:** On login, a new `family` UUID is created and one token row is stored. Every refresh revokes the used row and inserts a new row in the **same** family. If a revoked/stolen token is presented again, the service detects that no active token remains in the family (or that the presented token does not match) and revokes the entire family. This gives theft detection with automatic containment.

### 5.4 `ActivationToken`

```prisma
model ActivationToken {
  id        String    @id @default(uuid())
  userId    String
  tokenHash String
  expiresAt DateTime
  usedAt    DateTime?
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

This **single table serves two flows**: account activation (invite) and password reset. There is no type discriminator; the flows are distinguished only by which service method consumes the token.

### 5.5 `AuditLog`

```prisma
model AuditLog {
  id           String   @id @default(uuid())
  actorId      String
  action       String
  targetUserId String?
  oldValue     String?
  newValue     String?
  at           DateTime @default(now())
}
```

Auth-related provisioning actions recorded here: `CREATE_USER`, `UPDATE_USER`, `INVITE_USER`.

There is **no `Session` model and no `Account`/OAuth model** — sessions exist only as the `RefreshToken` rows plus the frontend's in-memory/`sessionStorage` access token.

### 5.6 Seed Administrator

`prisma/seed.ts` (run automatically by `docker/docker-entrypoint.sh` via `prisma db seed`) upserts:

```ts
const passwordHash = await argon2.hash('admin123!');
await prisma.user.upsert({
  where: { email: 'admin@dorm.com' },
  update: {}, // existing password is preserved on re-seed
  create: {
    name: 'System Administrator',
    email: 'admin@dorm.com',
    passwordHash,
    role: 'admin',
    active: true,
  },
});
```

Default credentials: **`admin@dorm.com` / `admin123!`**. Change this password after first login in any real deployment.

---

## 6. Backend Authentication Flows

All auth endpoints are mounted under `api/v1/auth` by `AuthController`.

### 6.1 Login (`POST /api/v1/auth/login`)

**Guard:** `@UseGuards(LocalAuthGuard)` — `AuthGuard('local')`, which runs `LocalStrategy`.

`LocalStrategy` (`strategies/local.strategy.ts`):

```ts
super({ usernameField: 'email' });   // Passport uses "email" instead of "username"

async validate(email: string, pass: string): Promise<any> {
  const user = await this.authService.validateUser(email, pass);
  if (!user) throw new UnauthorizedException('Invalid credentials');
  return user;
}
```

`AuthService.validateUser()`:

```ts
const user = await this.prisma.user.findUnique({ where: { email } });
if (!user || !user.active) return null;
const isPasswordValid = await argon2.verify(user.passwordHash, pass);
if (!isPasswordValid) return null;
const { passwordHash, ...result } = user;
return result; // password hash never leaves the service
```

`AuthController.login()` calls `authService.login(user)`, sets the refresh cookie, and returns only the safe fields:

```ts
response.cookie('refreshToken', result.refreshToken, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
});
return { accessToken: result.accessToken, user: result.user };
```

**Why `httpOnly` + `SameSite=strict`:** JavaScript cannot read the cookie (it is sent automatically by the browser), and the browser will not attach it on cross-site requests, which mitigates XSS-based token theft and CSRF. `Secure` is added in production.

> **Note:** `LoginDto` exists with `@IsEmail()` and `@MinLength(6)` but is **not** used by the login route. The local guard reads `body.email` / `body.password` directly, so login input is not validated by DTO decorators. The frontend form requires a password of at least 8 characters.

### 6.2 Access tokens

`AuthService.login()` builds the payload and signs it:

```ts
const payload = { sub: user.id, email: user.email, role: user.role };
const accessToken = this.jwtService.sign(payload, {
  expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any,
});
```

- Short-lived (15 minutes by default).
- Contains only identity and role — no permissions array, no session id.
- Signed with `JWT_SECRET` (HS256 by `@nestjs/jwt` default).
- There are **no custom JWT callbacks**; "enrichment" happens in `JwtStrategy.validate()` (see §6.5).

### 6.3 Refresh tokens and rotation

`AuthService.login()` creates the refresh token:

```ts
const family = crypto.randomUUID();
const refreshTokenString = crypto.randomBytes(40).toString('hex'); // 80 hex chars
const tokenHash = await argon2.hash(refreshTokenString);
// expiresAt = now + 7 days
await this.prisma.refreshToken.create({
  data: { userId: user.id, tokenHash, family, expiresAt },
});
// cookie value: `${family}.${refreshTokenString}`
```

`AuthService.refreshTokens(raw)` (called by `POST /auth/refresh`, which has **no guard** — the cookie itself is the credential):

1. Reject anything without a `.`; split into `family` and `tokenString`.
2. Query all **non-revoked** rows in that family (including the user).
3. If there are none → revoke every row in the family and throw `UnauthorizedException('Invalid or reused refresh token')`.
4. Loop over candidates with `argon2.verify(record.tokenHash, tokenString)`. If none match → revoke the whole family and throw `'Refresh token reuse detected'`.
5. Reject if the matched row is expired.
6. Revoke the matched row.
7. Reject if the user is inactive.
8. Issue a **new** access token and a **new** refresh string in the **same family** (7-day expiry), return `{ accessToken, refreshToken, user }` with `passwordHash` stripped.

The controller re-sets the cookie with the same options as login.

**Why this design:** Rotation means each refresh token is single-use; reuse detection means a stolen token that is replayed invalidates the entire token family (forcing re-login everywhere), limiting the attacker's window. Storing only an Argon2 hash means a database leak cannot be replayed.

### 6.4 Logout (`POST /api/v1/auth/logout`)

No guard; reads the cookie. `AuthService.logout()` splits the token, finds non-revoked rows in the family, `argon2.verify`s each, and revokes the matching row. The controller calls `response.clearCookie('refreshToken', { httpOnly, secure, sameSite })` and returns `{ success: true }`. Logout is idempotent: malformed/missing tokens simply return success.

> Only the presented token is revoked, not the whole family. Other devices' refresh tokens remain valid.

### 6.5 `GET /api/v1/auth/me` and JWT enrichment

Guard: `JwtAuthGuard` (`AuthGuard('jwt'`)), which runs `JwtStrategy`:

```ts
super({
  jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
  ignoreExpiration: false,
  secretOrKey: process.env.JWT_SECRET || 'super-secret-jwt-key',
});

async validate(payload: { sub: string; email: string; role: string }) {
  const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || !user.active) throw new UnauthorizedException('User not found or inactive');
  return { id: user.id, email: user.email, role: user.role, name: user.name };
}
```

**Key security property:** the effective `request.user.role` is read from the **database on every request**, not trusted from the (possibly stale) JWT payload. Deactivating a user or changing their role takes effect immediately for HTTP requests. `GET /auth/me` simply returns this enriched object, which is what the frontend stores as its `User`.

### 6.6 Activation (`POST /api/v1/auth/activate`)

Body: `ActivateDto { token, password }` (`@MinLength(6)`). `AuthService.activateAccount()`:

1. Load all `ActivationToken` rows with `usedAt: null` and `expiresAt > now`.
2. `argon2.verify` each hash against the supplied token until one matches.
3. On no match → `BadRequestException('Invalid or expired activation token')`.
4. Hash the new password with Argon2.
5. In a single Prisma `$transaction`: update the user `{ passwordHash, activatedAt: now, active: true }` and set the token's `usedAt: now`.
6. Return `{ message: 'Account successfully activated' }`.

### 6.7 Password reset (`POST /api/v1/auth/password-reset/request` and `/confirm`)

**Request** (`RequestPasswordResetDto { email }`):

- If no user exists, returns the same generic message as success — an **anti-enumeration** measure.
- Otherwise generates a 32-byte hex token, Argon2-hashes it into an `ActivationToken` with a **1-hour** expiry, and returns `{ message, debugToken: resetTokenString }`.

**Confirm** (`ConfirmPasswordResetDto { token, newPassword }`) mirrors activation but only updates `passwordHash` (it does **not** set `active`/`activatedAt`), marks the token used, and returns `{ message: 'Password successfully reset' }`.

> `debugToken` and `debugActivationToken` are development/testing affordances. There is **no email sender dependency** in the project, so tokens are returned in the API response rather than emailed. See [§14](#14-known-discrepancies-and-caveats).

---

## 7. Authorization and RBAC

### 7.1 Decorators and guard

`decorators/roles.decorator.ts`:

```ts
export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
```

`guards/roles.guard.ts`:

```ts
const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
  context.getHandler(),
  context.getClass(),
]);
if (!requiredRoles) return true;                      // no role requirement → allow
const { user } = context.switchToHttp().getRequest();
if (!user || !user.role) return false;
return requiredRoles.some((role) => user.role === role);
```

The guard reads metadata from both the handler and the controller class, so a class-level `@Roles(Role.admin)` applies to every endpoint unless overridden by a handler-level `@Roles(...)`. Because `RolesGuard` relies on `request.user`, it must be applied **after** `JwtAuthGuard`.

`decorators/current-user.decorator.ts` is a thin param decorator returning `request.user`:

```ts
export const CurrentUser = createParamDecorator((_data, ctx: ExecutionContext) =>
  ctx.switchToHttp().getRequest().user,
);
```

### 7.2 Controller guard matrix

| Controller | Guard scope | Roles |
|---|---|---|
| `AuthController` | `POST login` → `LocalAuthGuard`; `GET me` → `JwtAuthGuard` | any authenticated for `/me` |
| `UsersController` | Class-level `JwtAuthGuard, RolesGuard` + `@Roles(Role.admin)` | **admin only**, all endpoints |
| `ReportsController` | Class-level `JwtAuthGuard, RolesGuard`; per-handler `@Roles` | `POST` student, `:id/cancel` student, `:id/accept` janitor, `:id/reassign` admin; `GET`, `GET :id`, `PATCH :id` any authenticated |
| `JobsController` | Class-level `JwtAuthGuard, RolesGuard` + `@Roles(Role.janitor)` | **janitor only** |
| `SuppliesController` | Class-level guards; `GET` janitor+admin, `PATCH :id` admin | per-handler |
| `NotificationsController` | `JwtAuthGuard` | any authenticated |
| `AppController` | none | public |

### 7.3 Service-level ownership checks

Guards answer "may this role call this endpoint?"; services answer "may this *user* touch this *record*?" Examples:

- `ReportsService.findAll()` scopes by `studentId` for students, by specialization + assigned jobs for janitors, and returns everything for admins. `findOne()` throws `ForbiddenException('Access denied to this report')` when a student requests someone else's report. `update()` restricts students to `Waiting` reports; `reassign()` is admin-only and validates the target janitor's role/active status.
- `JobsService` throws `ForbiddenException('Job is not assigned to this janitor')` when a janitor acts on another janitor's job and validates allowed status transitions.
- `SuppliesService` scopes requests by janitor (own only) vs. admin (all).
- `NotificationsService.markAsRead()` verifies `notification.userId === userId`, otherwise 404; `findAll()` is user-scoped.

### 7.4 WebSocket room authorization

`NotificationsGateway` assigns rooms after verifying the JWT (see [§9](#9-websocket-authentication)): `user:${id}`, `role:${role}`, and for janitors `category:${spec.category}` for each specialization. Helpers `sendToUser`, `broadcastToCategory`, `broadcastToRole` target these rooms.

---

## 8. Frontend Authentication Implementation

### 8.1 `AuthService` — token store and session events

`src/app/services/auth.service.ts` (root-provided):

- Holds the access token in memory and mirrors it in `sessionStorage['access_token']`; publishes changes through a `BehaviorSubject<string | null>` exposed as `accessToken$`. `setAccessToken(null)` removes the storage entry and emits `null`.
- Restores the token from `sessionStorage` in its constructor.
- `login(credentials)` → `POST auth/login` with `{ withCredentials: true }`; on success stores the token and broadcasts a `'login'` event.
- `logout()` → `POST auth/logout` with credentials; in `finalize` clears the token and broadcasts `'logout'`.
- `refreshToken()` caches a single in-flight `POST auth/refresh` observable using `share()` and clears the cache in `finalize`. This is what prevents a burst of 401s from firing many concurrent refreshes.
- `getCurrentUser()` → `GET auth/me` (relies on `authInterceptor` to attach the Bearer token).
- `BroadcastChannel('auth-session')` + a per-instance `crypto.randomUUID()` id implements cross-tab login/logout notification; messages from the same instance are ignored.

### 8.2 `authInterceptor` — Bearer token + refresh-on-401

`src/app/core/interceptors/auth.interceptor.ts`:

1. If a token exists, clone the request with `Authorization: Bearer <token>`.
2. On a `401` for a **non-exempt** path, call `authService.refreshToken()`, then retry the request with a fresh Bearer token. The retry clones `authReq` (the already-authenticated request), not the original `req`, so headers added upstream are preserved.
3. If refresh fails, clear the local token only — it deliberately does **not** call `logout()` because that endpoint would itself 401; redirecting is the app shell's responsibility via `accessToken$`/guards.
4. Exempt paths are `/auth/login` and `/auth/refresh`, matched against the URL **pathname** (via `new URL(...)`) so a route like `/api/user-auth/refresh-settings` cannot false-match.

The interceptor is registered in `app.config.ts` together with `errorInterceptor` (the latter only logs errors). The `mockInterceptor` exists but is commented out.

### 8.3 Session restore at startup

`app.config.ts` uses `provideAppInitializer(...)` to block app startup until auth state is known:

- If a token exists in storage → `GET auth/me` → dispatch `loadCurrentUserSuccess`. On failure, clear the token and dispatch `loadCurrentUserFailure`.
- If no token exists → `POST auth/refresh` (the httpOnly cookie may still be valid) → dispatch `loadCurrentUserSuccess(response.user)`; on failure clear the token and dispatch `sessionRestoreFinished`.

All route guards wait on `selectAuthInitialized` (`filter(initialized) → take(1)`) before deciding, so users never see a flash of the wrong page.

### 8.4 NgRx auth state

`AuthState` (`store/state/auth.state.ts`): `{ user, isAuthenticated, loading, initialized, error }`, initially all null/false.

- **Actions** (`store/actions/auth.actions.ts`): `login`, `loginSuccess`, `loginFailure`, `logout`, `logoutSuccess`, `logoutFailure`, `loadCurrentUser`, `loadCurrentUserSuccess`, `loadCurrentUserFailure`, `sessionRestoreFinished`.
- **Reducer**: login/load success sets the user, `isAuthenticated: true`, `initialized: true`; logout/reset restores initial state but keeps `initialized: true`.
- **Selectors**: `selectCurrentUser`, `selectIsAuthenticated`, `selectUserRole`, `selectAuthLoading`, `selectAuthInitialized`, `selectAuthError`.
- **Effects** (`store/effects/auth.effects.ts`): `login$` (exhaustMap → service login), `loginSuccess$` (navigates to `/admin`, `/janitor`, or `/student` by role), `logout$`, `logoutSuccess$` (navigate to `/auth/login`), `loadCurrentUser$`.

> `authGuard` passes a `returnUrl` query parameter to `/auth/login`, but `loginSuccess$` ignores it and always navigates by role. See [§14](#14-known-discrepancies-and-caveats).

### 8.5 Guards and route map

- `authGuard` — waits for initialization; if unauthenticated, redirects to `/auth/login?returnUrl=<state.url>`.
- `guestGuard` — waits for initialization; if a role is present, redirects to `/<role>`; otherwise allows the login page.
- `roleGuard(allowedRoles)` — waits for initialization; allows if the user's role is in the list, otherwise redirects to `/<role>` (wrong role) or `/auth/login` (no role).

`app.routes.ts`:

| Route | Guards | Component |
|---|---|---|
| `auth/login` | `guestGuard` | `Login` |
| `admin/**` | `authGuard, roleGuard(['admin'])` | `AdminLayout` + children |
| `student/**` | `authGuard, roleGuard(['student'])` | student components |
| `janitor/**` | `authGuard, roleGuard(['janitor'])` | janitor components |
| `''` | — | redirect to `auth/login` |
| `**` | — | `NotFound` (public) |

These guards are **UI convenience only** — the backend guards are the real security boundary.

### 8.6 Login component

`components/auth/login/login.ts` uses a reactive form:

```ts
protected readonly loginForm = this.fb.group({
  email: ['', [Validators.required, Validators.email]],
  password: ['', [Validators.required, Validators.minLength(8)]],
});

protected onSubmit(): void {
  if (this.loginForm.valid) {
    const { email, password } = this.loginForm.value;
    if (email && password) this.store.dispatch(AuthActions.login({ email, password }));
  }
}
```

The template is a Angular Material card with email/password fields, a password-visibility toggle signal, a spinner bound to `loading()`, and an error footer bound to `selectAuthError`.

### 8.7 Cross-tab synchronization and WebSocket lifecycle

`app.ts` (`App.ngOnInit()`):

- Subscribes to `AuthService.sessionEvents$`: `'logout'` clears the token and dispatches `logoutSuccess`; `'login'` from another tab triggers `refreshToken()` (the httpOnly cookie is shared across tabs), dispatches `loadCurrentUserSuccess`, and navigates away from the login page.
- Combines `isAuthenticated$` and `currentUser$` into a `userId`; when it changes, tears down the notification session and, for a non-null user, starts WebSocket notifications. `onLogout()` ends the session and dispatches `logout`.

`WebSocketService` subscribes to `accessToken$` with `distinctUntilChanged()`, opening a new socket whenever the token changes; on `auth.rejected` it records the rejected token and stops reconnecting until the token changes again (preventing a reconnect loop with a bad token).

---

## 9. WebSocket Authentication

`NotificationsGateway` (`src/notifications/notifications.gateway.ts`) is a Socket.IO gateway on namespace `/ws`, path `/ws/socket.io`:

```ts
async handleConnection(client: Socket) {
  const token =
    client.handshake.auth?.token ||
    client.handshake.headers?.authorization?.replace('Bearer ', '');
  if (!token) { client.emit('auth.rejected'); client.disconnect(); return; }

  let payload;
  try { payload = this.jwtService.verify(token); }
  catch { client.emit('auth.rejected'); client.disconnect(); return; }

  client.data.user = payload;
  await client.join(`user:${payload.sub}`);
  await client.join(`role:${payload.role}`);
  if (payload.role === 'janitor') {
    const specs = await this.prisma.janitorSpecialization.findMany({
      where: { janitorId: payload.sub },
    });
    for (const spec of specs) await client.join(`category:${spec.category}`);
  }
}
```

The frontend sends the token via `io(`${origin}/ws`, { path: '/ws/socket.io', auth: { token } })`, the same access token used for HTTP.

**Differences from HTTP auth:**

- The gateway calls `jwtService.verify(token)` directly; it does **not** reload the user from the DB, so it does not check the `active` flag on connect. A deactivated user's existing JWT could still open a socket until the token expires.
- Rooms are derived from the JWT payload (`sub`, `role`). Broadcasts consistently target `broadcastToRole('admin', ...)`, which matches the `role:admin` room clients join — the role value is `admin` everywhere in code, while the UI displays it as "Administrator".

---

## 10. User Provisioning (No Self-Registration)

There is no public sign-up endpoint. Accounts are provisioned by an admin (or seeded):

1. **`POST /api/v1/users`** (admin only) — `UsersService.create()` generates a random 16-byte hex temporary password, Argon2-hashes it, creates the user with `active: false`, optionally initializes janitor specializations, and writes a `CREATE_USER` audit log. The temporary password is never returned.
2. **`POST /api/v1/users/import`** — all-or-nothing CSV import (`name,email,role,roomNumber,specializations`; multiple specializations separated by `;`). All rows are validated before any write; an invalid row returns `{ imported: 0, errors: [{ row, field?, message }] }` and writes nothing. A valid file is written in one transaction.
3. **`POST /api/v1/users/:id/invite`** — `UsersService.invite()` generates a 32-byte hex token, Argon2-hashes it into an `ActivationToken` with **3-day** expiry, writes an `INVITE_USER` audit log, and returns `{ message, debugActivationToken, user }`.
4. **`POST /api/v1/auth/activate`** — the invited user sets their own password and activates the account (see §6.6).
5. **`PATCH /api/v1/users/:id`** — admin can change role, `active`, room number, and specializations; writes `UPDATE_USER` audit log (old/new values).

The admin UI (`components/admin/user-management/`) supports create, CSV import, and toggling active state, but has **no invite button** — invitations currently require the API. The seeded `admin@dorm.com` account is the bootstrap identity.

---

## 11. Security Design Notes

**What is done well:**

- Passwords and all bearer-like token values are hashed with **Argon2** (memory-hard); the database never stores a usable token.
- Refresh tokens are **rotated on every use** with **reuse detection** and per-family revocation.
- Access tokens are short-lived; the refresh cookie is long-lived but `httpOnly`, `Secure` in production, and `SameSite=strict`.
- The JWT strategy reloads the user from the DB, so role changes and deactivation apply immediately to HTTP requests.
- Password-reset requests do not reveal whether an email exists (generic response).
- Provisioning actions are recorded in `AuditLog` with actor attribution.
- CORS is restricted to configured origins with credentials enabled.

**Gaps / hardening opportunities:**

- Default secrets (`super-secret-jwt-key`, `admin123!`) are unsafe in production; `JWT_SECRET` must be overridden.
- No rate limiting or account lockout, despite the specification calling for it; brute-force protection is missing.
- Tokens are returned in API responses (`debugToken`, `debugActivationToken`) because no mailer exists; user-facing activation/reset screens are absent from the frontend.
- Activation/reset verification does `argon2.verify` against **every outstanding token** (O(n) expensive scans); token lookups have no type discriminator between activation and reset.
- The WebSocket gateway verifies only the JWT signature; it does not re-check `active`.
- Access tokens live in `sessionStorage`, which is readable by any XSS; `httpOnly` protects only the refresh cookie.
- No CSRF token; protection relies on `SameSite=strict` and same-origin proxying.
- Logout revokes only the presented refresh token, not the entire family.
- `LoginDto` is unused; login input is not validated server-side.

---

## 12. Endpoint and Route Access Matrix

### Backend API

| Endpoint | Access | Purpose |
|---|---|---|
| `GET /` | Public | Health/root |
| `POST /api/v1/auth/login` | Public (credentials) | Issue access token + refresh cookie |
| `POST /api/v1/auth/refresh` | Public (cookie) | Rotate refresh token, issue new access token |
| `POST /api/v1/auth/logout` | Public (cookie) | Revoke refresh token, clear cookie |
| `GET /api/v1/auth/me` | Bearer JWT | Return enriched current user |
| `POST /api/v1/auth/activate` | Public + token | Activate account / set password |
| `POST /api/v1/auth/password-reset/request` | Public | Create reset token |
| `POST /api/v1/auth/password-reset/confirm` | Public + token | Set new password |
| `GET/PATCH /api/v1/users/**`, `POST /users`, `/users/import`, `/users/:id/invite` | Admin | User management |
| `GET/POST/PATCH /api/v1/reports/**` | Student / janitor / admin per handler | Reports |
| `/api/v1/jobs/**` | Janitor | Jobs |
| `/api/v1/supplies/**` | Janitor + admin | Supplies |
| `/api/v1/notifications/**` | Any authenticated | Notifications |
| `/ws` (Socket.IO) | JWT in handshake | Real-time notifications |

### Frontend routes

| Route | Guard |
|---|---|
| `/auth/login` | `guestGuard` |
| `/admin/**` | `authGuard` + `roleGuard(['admin'])` |
| `/student/**` | `authGuard` + `roleGuard(['student'])` |
| `/janitor/**` | `authGuard` + `roleGuard(['janitor'])` |
| `/**` (not found) | Public |

---

## 13. Tests

**Backend:**

- `src/notifications/notifications.gateway.spec.ts` — `describe('NotificationsGateway authentication')`: asserts `auth.rejected` is emitted before disconnect for missing/expired tokens and that no rooms are joined.
- `test/dormitory-maintenance.e2e-spec.ts` — Testcontainers-based e2e: logs in as admin/student/janitor, captures `accessToken`, makes bearer-authenticated calls across reports/jobs/supplies, and opens a JWT-authenticated Socket.IO connection receiving `report.updated`. Uses `Password123!` hashed with Argon2 and the correct `role: 'admin'`.
- `src/app.controller.spec.ts`, `src/notifications/notifications.service.spec.ts` — not auth-focused.

**Frontend:**

- `src/app/services/websocket.service.spec.ts` — mocks `AuthService.accessToken$`; asserts the socket uses `auth: { token }`, reconnects on token change, and stops reconnecting after `auth.rejected` until the token changes.
- `src/app/app.notifications.spec.ts` — asserts notification session teardown on logout/user change.
- `src/app/app.spec.ts` — smoke test with `provideStore({})`.

**No dedicated tests** for `AuthService`, `JwtStrategy`, `LocalStrategy`, `RolesGuard`, `authInterceptor`, the frontend guards, the login component, the auth reducer/effects, refresh rotation/reuse detection, activation, or password reset.

Test commands: `npm test` (`vitest run` / `ng test`) and `npm run test:e2e` (backend, `vitest.config.e2e.ts`).

---

## 14. Known Discrepancies and Caveats

Role naming is now consistent: the role identifier is `admin` in the schema, code, tests, and docs, and the UI renders the human-friendly label "Administrator" via `roleLabel()` in `models/user-role.model.ts`. `administrator` is never used as a role value. The remaining caveats are:

1. **`JWT_REFRESH_SECRET` is dead config:** present in env files/compose but never read; refresh tokens are opaque random strings, not JWTs.
2. **Duplicate `DATABASE_URL` in backend `.env`:** the second value (`.../dormitory`) wins and is probably wrong for local development.
3. **Specification gaps:** email-sent activation/reset links, rate limiting/lockout, and breached-password checks are described in `Specification.md` but not implemented; tokens are returned as debug fields and no mailer is installed.
4. **`returnUrl` ignored:** `authGuard` adds the query parameter, but `loginSuccess$` always routes by role, so deep links are not restored after login.
5. **Frontend endpoint mismatch remains:** `admin.service.ts` calls `reports/:id/severity`, which does not exist (backend has `PATCH reports/:id`). The CSV import call now correctly uses `users/import`.
6. **`LoginDto` unused** and password-length rules differ (backend DTO 6, frontend form 8); login has no server-side DTO validation.
7. **Argon2 O(n) scans** in activation/reset and shared `ActivationToken` table for two token types.
8. **WebSocket auth does not check `active`** in the database on connect, unlike HTTP.
9. **Compiled `dist/auth/**` files** duplicate the source; `src/auth/**` is the source of truth.

---

## 15. File Map

### Backend

| File | Purpose |
|---|---|
| `src/auth/auth.module.ts` | Module wiring, `JwtModule` registration |
| `src/auth/auth.controller.ts` | Seven auth REST endpoints, refresh cookie |
| `src/auth/auth.service.ts` | Password/token logic, rotation, activation, reset |
| `src/auth/strategies/local.strategy.ts` | Email/password Passport strategy |
| `src/auth/strategies/jwt.strategy.ts` | Bearer strategy, DB user enrichment |
| `src/auth/guards/{local-auth,jwt-auth,roles}.guard.ts` | Guards |
| `src/auth/decorators/{current-user,roles}.decorator.ts` | Metadata/param decorators |
| `src/auth/dto/{login,activate,password-reset}.dto.ts` | Validation DTOs (`login.dto.ts` unused) |
| `src/main.ts` | `cookieParser`, `ValidationPipe`, CORS |
| `src/notifications/notifications.module.ts` | Second `JwtModule` registration for WS |
| `src/notifications/notifications.gateway.ts` | Socket.IO JWT handshake + rooms |
| `src/users/users.controller.ts` / `users.service.ts` | Admin-only provisioning, invite, audit logs |
| `src/reports/reports.controller.ts` etc. | Guard/Roles usage per feature |
| `prisma/schema.prisma` / `prisma/migrations/.../migration.sql` | User, RefreshToken, ActivationToken, AuditLog, Role |
| `prisma/seed.ts` | Seed admin account |
| `Dockerfile`, `docker/docker-entrypoint.sh` | `NODE_ENV=production`, migrate + seed + run |
| `docker-compose.yml`, `docker-compose.backend-only.yml` | Auth env vars |

### Frontend

| File | Purpose |
|---|---|
| `src/app/services/auth.service.ts` | Token store, login/logout/refresh, BroadcastChannel |
| `src/app/services/api.service.ts` | HttpClient wrapper, `withCredentials` |
| `src/app/core/interceptors/auth.interceptor.ts` | Bearer header, refresh-on-401, retry |
| `src/app/core/interceptors/error.interceptor.ts` | Error logging |
| `src/app/core/guards/{auth,guest,role}.guard.ts` | Route protection |
| `src/app/app.config.ts` | App initializer, interceptors, NgRx registration |
| `src/app/app.ts` | Cross-tab session handling, WS notification lifecycle |
| `src/app/app.routes.ts` | Guarded route map |
| `src/app/store/{actions,reducers,effects,selectors,state}/auth.*` | NgRx auth feature |
| `src/app/models/{auth,user,user-role}.model.ts` | Auth/user types |
| `src/app/components/auth/login/*` | Login UI |
| `src/app/services/websocket.service.ts` | Token-driven Socket.IO connection |
| `src/environments/environment*.ts` | `apiUrl: '/api/v1'` |
| `nginx.conf`, `proxy.conf.mjs` | Same-origin `/api` and `/ws` proxies |

---

## 16. Deployment / Configuration Checklist

1. Set a strong, unique `JWT_SECRET` in the backend environment (both REST and WS use it). Never rely on the fallback.
2. Set `DATABASE_URL` to the production PostgreSQL instance; remove the stale duplicate from `backend/.env`.
3. Set `NODE_ENV=production` so the refresh cookie is `Secure` (requires HTTPS).
4. Configure `CORS_ORIGIN` to the exact frontend origin(s); `credentials: true` requires explicit origins (no wildcard).
5. Change the seeded admin password (`admin@dorm.com` / `admin123!`) immediately after first login.
6. Proxy `/api` and `/ws` through the same origin as the SPA (nginx/dev proxy) so `SameSite=strict` cookies and the WS handshake work.
7. `JWT_EXPIRES_IN` may be set to tune access-token lifetime; default is `15m`. `JWT_REFRESH_SECRET` can be ignored/removed (unused).
8. Treat `debugToken`/`debugActivationToken` as unsafe for production: build an email delivery path or a controlled admin handoff before exposing activation/reset to real users.
9. Add rate limiting/lockout and consider replacing `sessionStorage` with a more XSS-resistant token strategy if the threat model requires it.
