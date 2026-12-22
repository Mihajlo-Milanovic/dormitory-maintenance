# Frontend Store Review

**Date:** 2026-11-23  
**Last updated:** 2026-12-03  
**Scope:** `dormitory-maintenance-frontend/src/app/store/**`, store registration/usage in `app.config.ts`, guards, interceptors, services, and components consuming store state.  
**Goal:** Review the current NgRx store against Google Angular / NgRx best practices and identify improvements.

## Current store shape

- **Registration:** `provideStore({ auth, notifications, adminUsers, reports, supplies })` in `src/app/app.config.ts`.
- **Effects:** `provideEffects([AuthEffects, NotificationsEffects, AdminUsersEffects, ReportsEffects, SuppliesEffects])`.
- **Features:** `auth`, `notifications`, `adminUsers`, `reports`, `supplies`.
- **Reports source of truth:** `store/reports` owns the normalized `Report` entities. Student, janitor, and admin screens derive their views through selectors; they do not keep duplicate report collections.
- **Supplies source of truth:** `store/supplies` owns normalized supply requests. Supply mutations refresh the affected canonical report.
- **Session cleanup:** auth session boundaries reset both `reports` and `supplies`.
- **Implementation record:** see [`dormitory-maintenance-frontend/docs/reports-store-rewrite-plan.md`](../dormitory-maintenance-frontend/docs/reports-store-rewrite-plan.md).

## Reports/supplies store rewrite (2026-12-03)

The reports rewrite plan was implemented end-to-end:

```text
app/store/
  auth/
  notifications/
  admin-users/
  reports/
    reports.actions.ts
    reports.effects.ts
    reports.reducer.ts
    reports.selectors.ts
    reports.state.ts
  supplies/
    supplies.actions.ts
    supplies.effects.ts
    supplies.reducer.ts
    supplies.selectors.ts
    supplies.state.ts
```

- Removed the `student-reports`, `janitor`, and `admin-reports` slices and `admin-supplies`; there is now one canonical report entity per id.
- Added shared `Report`, `ReportJob`, `ReportEvent`, and `SupplyRequest` models plus `report.mapper.ts` / `supply.mapper.ts` at the API boundary.
- Added `ReportsService` and `SuppliesService` against the real backend endpoints, including report refresh after every report/job mutation.
- Replaced role-prefixed actions with one role-independent `ReportsActions` group. Role only shapes selectors and screen UI; the backend remains the permission authority.
- Migrated student list/detail/create, janitor feed/jobs/job-detail, and admin reassignment/supply queue to `reports` + `supplies`.
- Added mapper, service, reducer, effect, selector, and component specs covering the migrated behavior.
- Removed the obsolete `mock.interceptor.ts`; it targeted endpoints that do not exist and was not registered.

## Earlier store improvements

The following issues were addressed before the reports/supplies rewrite. References to the old feature slices below are historical.

- **Feature reducer isolation fixed.** Reducers initialize from their own feature initial state (`initialAuthState`, `initialStudentReportState`, `initialJanitorState`) instead of importing `initialState` from `app.state.ts`.
  - `store/reducers/auth.reducer.ts`
  - `store/reducers/student-report.reducer.ts`
  - `store/reducers/janitor.reducer.ts`
- **Student report selector feature typing fixed.** `selectStudentReportState` uses `createFeatureSelector<StudentReportState>('studentReports')` and selects fields directly from feature state.
  - `store/selectors/student-report.selectors.ts`
- **Dead global app state removed.** The stale `src/app/store/state/app.state.ts` file was removed; no production code imports it.
- **Explicit auth action payloads.** `AuthActions.loginSuccess` and `AuthActions.loadCurrentUserSuccess` use `props<{ user: User }>()`, with reducer/dispatch/effect sites updated accordingly.
- **Standardized effect error handling.** Added `src/app/shared/util/http-error-message.ts` and used it across auth, student-report, and janitor effects, and app bootstrap session restore.
- **Intentional effect flattening.** Read/detail loads use `switchMap` where latest request matters (`loadReportDetail`, `loadJobDetail`); mutations use `concatMap`/`exhaustMap` intentionally; `requestSupplies` now composes with `concatMap` + inner `switchMap` instead of nested `exhaustMap`.
- **Selector formatting/minor cleanup.** Auth/janitor/student-report selectors were reformatted consistently.

## Recommendations

### 1. Keep feature state isolated and remove dead/ambiguous global state

**Status:** Addressed.

**Implementation:** Removed `store/state/app.state.ts`. Feature reducers/selectors are the source of truth, and `app.config.ts` registers reducers directly.

**Follow-up:** If a root state type is needed later, derive it from the registered reducer map rather than maintaining a manual interface.

### 2. Use explicit action payloads instead of spreading domain models

**Status:** Addressed.

**Implementation:**
- `AuthActions.loginSuccess` and `AuthActions.loadCurrentUserSuccess` now use `props<{ user: User }>()`.
- `auth.reducer.ts` reads `{ user }` payloads.
- Dispatch sites updated in `app.config.ts` and `app.ts`.

**Why it matters:** Explicit payloads keep action contracts clear and avoid mixing domain fields with NgRx action metadata.

### 3. Standardize error handling in effects

**Status:** Addressed.

**Implementation:** Added `src/app/shared/util/http-error-message.ts` and used it in:
- `store/auth/auth.effects.ts`
- `store/reports/reports.effects.ts`
- `store/supplies/supplies.effects.ts`
- `store/admin-users/admin-users.effects.ts`
- `store/notifications/notifications.effects.ts`
- `app.config.ts` session restore catch

```ts
export function getHttpErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'string' && error) return error;
  if (error && typeof error === 'object') {
    const e = error as { message?: string; error?: { message?: string | string[] } };
    const apiMessage = e.error?.message;
    if (Array.isArray(apiMessage)) return apiMessage.join(', ');
    if (typeof apiMessage === 'string' && apiMessage) return apiMessage;
    if (typeof e.message === 'string' && e.message) return e.message;
  }
  return fallback;
}
```

### 4. Use flattening operators intentionally

**Status:** Addressed.

**Implementation choices:**
- `switchMap`: `loadReports` and `loadReport` - the latest query/detail wins; report mutations also use `switchMap` inside the service to refresh the canonical report after the mutation succeeds.
- `exhaustMap`: auth restore/login/logout, notification loads, and supply-list loads - ignore duplicate triggers while a request is active.
- `concatMap`: create/edit/cancel/accept/severity/status/reassign/estimate/job-status/resume and supply mutations - preserve mutation ordering.
- `requestSupplies$`: resolves the report's active job from the store, calls `POST /jobs/:jobId/supply-requests`, preserves the dispatching `reportId` on the response, and a follow-up effect dispatches `ReportsActions.loadReport` so the canonical report status is refreshed.

```ts
requestSupplies$ = createEffect(() =>
  this.actions$.pipe(
    ofType(SuppliesActions.requestSupplies),
    concatMap(({ reportId, item, quantity, justification }) =>
      this.store.select(selectReportById(reportId)).pipe(
        take(1),
        switchMap((report) => {
          if (!report?.activeJobId) {
            return of(
              SuppliesActions.requestSuppliesFailure({
                reportId,
                error: 'This report has no active job for a supply request.',
              }),
            );
          }

          return this.suppliesService
            .requestSupplies(report.activeJobId, { item, quantity, justification })
            .pipe(
              map((created) =>
                SuppliesActions.requestSuppliesSuccess({
                  supplyRequest: {
                    ...created,
                    reportId: created.reportId || reportId,
                    jobId: created.jobId ?? report.activeJobId,
                  },
                }),
              ),
              catchError((error) =>
                of(
                  SuppliesActions.requestSuppliesFailure({
                    reportId,
                    error: getHttpErrorMessage(error, 'Failed to request supplies.'),
                  }),
                ),
              ),
            );
        }),
      ),
    ),
  ),
);
```

### 5. Avoid component-level session/business orchestration where store boundaries are unclear

**Status:** Addressed (initial implementation; follow-up tests recommended).

**Implementation:**
- **Auth session boundary:** Added explicit session lifecycle actions (`sessionRestoreRequested/Succeeded/NoSession/Failed`, `crossTabSessionEventReceived`) in `store/auth/auth.actions.ts`. `auth.reducer.ts` handles them; `auth.effects.ts` owns restore, cross-tab login/logout handling, and role navigation for login/cross-tab restore on `/auth/login`.
- **Thin bootstrap:** `app.config.ts` `provideAppInitializer` now dispatches `AuthActions.sessionRestoreRequested()` and waits for `selectAuthInitialized`.
- **Notifications store:** Added `store/notifications/*` (actions, reducer, selectors, effects, state) registered in `app.config.ts`. Reducer owns merge/dedupe/read-state advancement via `mergeNotifications`; effects own session sync, websocket connect/disconnect, HTTP load/read/read-all, realtime message mapping, and mark-all recovery refresh.
- **Thin App shell:** `app.ts` no longer subscribes to auth session events or manages websocket/notification subscriptions. It selects auth/notifications state and dispatches notification/auth intents; dropdown remains local UI state. `app.html` uses `unreadCount$`.

**Follow-up:**
- Add dedicated reducer/effect specs for auth session restore/cross-tab and notifications lifecycle (the old `app.shell.spec.ts` was replaced with a thinner shell-intent spec).
- Consider tightening stale-load cancellation in notifications load effect (`switchMap`/session-keyed cancellation) if concurrent loads become an issue.

### 6. Add NgRx runtime checks and DevTools

**Status:** Open.

**Evidence:** `provideStore` has no runtime checks; no `provideStoreDevtools`.

**Why it matters:** NgRx runtime checks catch accidental state/action mutations and non-serializable actions early. DevTools improve debugging and time-travel inspection. This is standard NgRx hardening.

**Recommendation:**

```ts
import { isDevMode } from '@angular/core';
import { provideStoreDevtools } from '@ngrx/store-devtools';

provideStore(reducers, {
  runtimeChecks: {
    strictStateImmutability: true,
    strictActionImmutability: true,
    strictStateSerializability: true,
    strictActionSerializability: true,
    strictActionWithinNgZone: true,
    strictActionTypeUniqueness: true,
  },
}),
provideStoreDevtools({ maxAge: 25, logOnly: !isDevMode() }),
```

**Caution:** `strict*Serializability` may flag `Date` objects or non-serializable payloads; fix payloads rather than disabling checks unless there is a strong reason.

### 7. Model loading/error state per request or use entity adapters

**Status:** Addressed for reports and supplies.

**Implementation:** `ReportsState` uses a normalized `entities` + `ids` shape (equivalent to `@ngrx/entity` without adding the dependency) and separates `listStatus`, `detailStatus`, `creating`, `savingIds`, list/detail errors, and mutation errors. `SuppliesState` uses the same normalized shape with list, requesting, and saving state. `ReportsState.ownerUserId` guards against stale user responses, and auth session boundaries reset both slices.

**Follow-up:** Other features may adopt the same status split when they grow overlapping requests; `@ngrx/entity` can replace the hand-written normalization later without changing selectors or components.

### 8. Use feature selectors consistently and avoid manual root-state coupling

**Status:** Mostly addressed.

**What is good now:** Student report selectors correctly use `createFeatureSelector<StudentReportState>('studentReports')`. Auth and janitor selectors also use feature selectors.

**Remaining improvement:** Consider defining selectors beside feature state/reducer with clear naming and exposing only needed selectors. `selectActiveJob` is a good derived selector example.

### 9. Tighten action/event semantics

**Status:** Open.

**Evidence:**
- `loadCurrentUser` action exists but app bootstrap uses service calls directly. Either use it consistently or remove dead action/effect paths.
- `logoutFailure` exists but has no reducer/effect handling; logout effect converts failures into `logoutSuccess`.
- Success actions carry full objects where IDs/status may be enough; acceptable, but be deliberate.

**Why it matters:** Action APIs should reflect real flows. Dead/ambiguous actions increase maintenance cost.

**Recommendation:**
- If logout should always clear local session regardless of API failure, name/comment it intentionally and consider logging telemetry.
- Remove unused actions or wire them through; avoid "maybe later" public action surface.
- Add clear action naming for system events, e.g. `Session Restore Requested/Succeeded/Failed`.

### 10. Align store with Google Angular app structure

**Status:** Addressed.

**Implementation:** Migrated store files from technical-type folders to feature folders using direct import updates (Option A, no parallel work). The reports/supplies rewrite completed the final feature layout:

```text
app/store/
  auth/
    auth.actions.ts
    auth.effects.ts
    auth.reducer.ts
    auth.selectors.ts
    auth.state.ts
  notifications/
    notifications.actions.ts
    notifications.effects.ts
    notifications.reducer.ts
    notifications.selectors.ts
    notifications.state.ts
  admin-users/
    admin-users.actions.ts
    admin-users.effects.ts
    admin-users.reducer.ts
    admin-users.selectors.ts
    admin-users.state.ts
  reports/
    reports.actions.ts
    reports.effects.ts
    reports.reducer.ts
    reports.selectors.ts
    reports.state.ts
  supplies/
    supplies.actions.ts
    supplies.effects.ts
    supplies.reducer.ts
    supplies.selectors.ts
    supplies.state.ts
```

All `@store/actions|effects|reducers|selectors|state/*` imports were updated to feature paths; internal store imports now use same-feature relative paths. The original feature-structure proposal is documented in `dormitory-maintenance-frontend/docs/store-feature-structure-proposal.md`, and the report/supply consolidation is documented in `dormitory-maintenance-frontend/docs/reports-store-rewrite-plan.md`.

## Priority summary

| Priority | Item | Status | Reason |
| --- | --- | --- | --- |
| High | Remove/fix stale `AppState` `studentReport` key | Addressed | Removed stale global state file; feature reducers/selectors are isolated. |
| High | Explicit action payloads for user actions | Addressed | Auth success actions now use explicit `{ user }` payloads. |
| High | Standardize effect error mapping | Addressed | Shared `getHttpErrorMessage` used in effects/bootstrap. |
| Medium | Add runtime checks + DevTools | Open | Prevents common NgRx bugs early. |
| Medium | Review flattening operators and nested effect fetch | Addressed | Operators chosen by intent; nested `requestSupplies` flattening removed. |
| Medium | Split loading/error or use Entity | Addressed | Reports/supplies use normalized entities and separate list/detail/mutation state. |
| Medium | Notifications/session state boundary | Addressed | Auth restore/cross-tab and notifications are handled by NgRx effects/reducers; App is a thin selector/dispatch shell. |
| Low | Feature-oriented folder restructure | Addressed | Store organized by feature folders; imports updated with Option A. |

## Suggested next implementation pass

1. Add `provideStoreDevtools` and runtime checks in `app.config.ts`.
2. Tighten action semantics (`loadCurrentUser` bootstrap path, logout failure handling, dead actions).
3. Decide whether `admin-users` should be renamed to a broader `users` feature.
4. Continue with remaining StoreReview items (6 and 9) as needed.