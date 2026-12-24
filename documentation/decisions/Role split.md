# Role split

**Status:** Accepted

## Problem

The code has three roles: `student`, `janitor`, `admin`. The README names six actors, so the work `admin` does today has to be divided between [[Dorm manager]], [[Janitor supervisor]] and Administrator.

## Proposal

Each user has exactly one role, as now.

| Role | Responsible for |
|---|---|
| [[Student]] | Own reports, bookings and room exchange requests |
| [[Janitor]] | Accepting and performing maintenance jobs, requesting supplies |
| [[Janitor supervisor]] | Janitor accounts and specializations, report severity, job reassignment, supply requests |
| [[Porter]] | Security and order reports, discipline reports, keys for the laundry room and vacuum cleaner |
| [[Dorm manager]] | Student accounts, rooms, approval of moves to a free bed, prices and rent, decisions on discipline reports, announcements |
| Administrator | Accounts of dorm managers, janitor supervisors, porters and other administrators |

In addition, every role can create a [[Maintenance report]] and follow their own.

## What moves away from `admin`

| Action | New owner |
|---|---|
| Change severity | Janitor supervisor |
| Reassign a job | Janitor supervisor |
| Order supplies and mark them delivered | Janitor supervisor |
| Assign specializations | Janitor supervisor |
| Create, import and deactivate students | Dorm manager |
| Create and deactivate janitors | Janitor supervisor |
| Create and deactivate other staff | Administrator (unchanged) |

## Impact on existing code

- Add `dorm_manager`, `janitor_supervisor` and `porter` to the `Role` enum.
- Update the role checks on the reports, supplies and users endpoints.
- User management must check the target's role: a dorm manager may only manage students, and a janitor supervisor only janitors.
- Send supply request notifications to the janitor supervisor.
- Login must recognise accounts that are not activated, and a new endpoint must send the activation link.
- Remove the resend button from the user table, and the messages in the user creation and CSV import forms that point to it.

## Account activation

- Creating an account still sends the first activation email.
- The "Resend activation email" button in user management is removed.
- When someone logs in to an account that is not activated, login fails with "account is not activated" and offers to send a new activation link.
- This applies to every role, not only students.
- The link is only ever sent to the email address stored on the account.
- Requests for a new link are rate-limited, and a new link invalidates the previous one.

An account that is not activated has no password the user knows, so this error appears based on the email alone. Anyone can therefore find out that an address has a pending account. The password reset flow deliberately hides this; here it is accepted in exchange for a clearer login.

## Decided

- The Administrator has no fallback access to other roles' work.
- One role per account. A worker who takes over another role gets a second account. Emails are unique, so it needs a different email address.
- Accounts are never deleted, only deactivated. This includes accounts that were never activated, because payments and room assignments may still point to them.
