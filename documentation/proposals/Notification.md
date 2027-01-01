# Notification

**Status:** Accepted

## Model

```
Notification {
	id: string,
	userId: string,
	type: NotificationType, // enum
	payload: Json, // only the ids and values needed to show it
	readAt: Date | null,
	createdAt: Date,
}
```

## Rules

- Notifications are shown in the app and arrive live. They are saved, so a user who was offline sees them later.
- The payload never contains a whole report or another record, see [[Report schema]].
- A user sees only their own notifications and can mark one or all of them as read.
- Nobody is notified about something they did themselves. The only exception is a report returned to `Waiting`: every supervisor is notified, including the one who deactivated the janitor.
- Email is used only for account activation, password reset and changing the email address.

## Adding email later

Features only say what happened and who should know. Delivery is a separate part that saves the notification and sends it live. Email can later be added there as another channel, without changing the features.

## Who is notified

| Event | Recipient |
|---|---|
| New maintenance report, or a changed category while it is `Waiting` | Janitors with the matching specialization, janitor supervisor |
| Maintenance report status changed | Reporter |
| Severity or category of a maintenance report changed by the janitor supervisor | Reporter |
| Job assigned or reassigned | The new and the previous janitor |
| Report returned to `Waiting` because no janitor was free | Janitor supervisor |
| Supplies requested | Janitor supervisor |
| Supplies ordered, delivered or rejected, or their expected date changed | Janitor on the job |
| New security report | All porters |
| New discipline report | Dorm manager |
| Discipline report decided | Porter who wrote it, student |
| Machine not returned when the next booking starts | Next student |
| Machine out of order, or month closed | Students with affected bookings |
| Room change events | See [[Room exchange]] |
| Monthly bill created | Student |
| Announcement published | Everyone |

## Left out

- Email and push notifications, per-user notification settings.
