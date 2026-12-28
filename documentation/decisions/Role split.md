# Role split

**Status:** Accepted

## Roles

Each user has exactly one role.

| Role | Responsible for |
|---|---|
| [[Student]] | Own reports, bookings and room exchange requests |
| [[Janitor]] | Accepting and performing maintenance jobs, requesting supplies |
| [[Janitor supervisor]] | Janitor accounts and specializations, report severity and category, job reassignment, supply requests |
| [[Porter]] | Security and order reports, discipline reports, keys for the laundry room and vacuum cleaner |
| [[Dorm manager]] | Student accounts, rooms, approval of moves to a free bed, prices, monthly bills and payments, decisions on discipline reports, announcements |
| Administrator | Accounts of dorm managers, janitor supervisors, porters and other administrators |

In addition, every role can create a [[Maintenance report]] and follow their own.

## Who does what

| Action | Role |
|---|---|
| Change severity and category of a maintenance report | Janitor supervisor |
| Reassign a job | Janitor supervisor |
| Order supplies and mark them delivered | Janitor supervisor |
| Create and deactivate janitors, assign specializations | Janitor supervisor |
| Create, import and deactivate students | Dorm manager |
| Create and deactivate other staff | Administrator |

## Accounts

```
User {
	id: string,
	firstName: string,
	lastName: string,
	email: string, // unique
	preferredLocale: Locale, // enum: en, sr, default en
	role: Role, // enum: student, janitor, janitor_supervisor, porter, dorm_manager, admin
	activatedAt: Date | null, // null = never activated
	deactivatedAt: Date | null, // null = not deactivated
	createdAt: Date,
	updatedAt: Date,
}
```

- The role of an existing account cannot be changed.
- A dorm manager can manage only students, and a janitor supervisor only janitors.
- Whoever manages an account can change its email address only until the account is activated. All links sent earlier stop working, and a new activation link is sent to the new address.
- After activation only the owner can change the email address, see [[Login]]. Otherwise a manager could take over an account that someone already uses.
- Someone who has lost both the password and access to the email address gets a new account, and the old one is deactivated.
- An email address can be used by only one account.
- Supply request notifications go to the janitor supervisor.

Login, sessions and password reset are described in [[Login]].

## Account activation

- Creating an account sends the first activation email. User management has no button for sending it again.
- When someone logs in to an account that is not activated, login fails with "account is not activated" and offers to send a new activation link.
- This applies to every role, not only students.
- The link is only ever sent to the email address stored on the account.
- Requests for a new link are rate-limited, and a new link invalidates the previous one.
- A deactivated account cannot request a link, and deactivation invalidates any link already sent.

An account that is not activated has no password the user knows, so this error appears based on the email alone. Anyone can therefore find out that an address has a pending account. The password reset flow deliberately hides this; here it is accepted in exchange for a clearer login.

## Deactivation

**Student:** the room assignment is closed, and future bookings and pending room requests are cancelled. A student who still has a key cannot be deactivated until the [[Porter]] confirms its return.

**Janitor:** the [[Janitor supervisor]] can first reassign their unfinished jobs by hand. On deactivation, the app gives each remaining one to a different janitor with the matching specialization and no active job. If there are several, the one with the fewest unfinished jobs gets it, and among equals the one who was last given a job the longest ago. When there is none, the report goes back to `Waiting` and the supervisor is notified.

## Decided

- The Administrator has no fallback access to other roles' work.
- One role per account. A worker who takes over another role gets a second account. Emails are unique, so it needs a different email address.
- Accounts are never deleted, only deactivated. This includes accounts that were never activated, because payments and room assignments may still point to them.
