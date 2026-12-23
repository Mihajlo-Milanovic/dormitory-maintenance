# Announcement

**Status:** Accepted

A message from the [[Dorm manager]] to everyone in the dorm, for example "No water on Friday from 8 to 12".

## Model

```
Announcement {
	id: string,
	title: string,
	body: string,
	authorId: string,
	createdAt: Date,
	expiresAt: Date | null, // null = shown until removed
}
```

## Rules

- Only the dorm manager can create, edit or remove an announcement.
- Everyone with an account sees it, students and staff.
- Everyone gets an in-app notification when it is published. Edits do not send a new one.
- After it expires it is no longer shown.

## Left out

- Comments, read receipts, attachments, targeting a floor or role, scheduled publishing.
