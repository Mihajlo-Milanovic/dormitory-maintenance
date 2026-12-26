# Security report

**Status:** Accepted

Covers breaches of law and order in the dorm: noise, fights, theft, unknown people in the building and similar. It is independent from a [[Maintenance report]], which is handled by janitors.

## Who does what

| Role | Can |
|---|---|
| [[Student]] | Create a report, follow the status of their own reports |
| [[Porter]] | Create a report, see and handle all reports |

The [[Dorm manager]] is not involved and does not see security reports.

## Model

```
SecurityReport {
	id: string,
	description: string,
	location: string,
	reporterId: string, // student or porter
	handledById: string | null, // porter
	status: SecurityReportStatus, // enum: open, in progress, resolved
	outcome: SecurityReportOutcome | null, // enum: confirmed, unfounded
	resolutionNote: string | null,
	createdAt: Date,
	updatedAt: Date,
}

SecurityReportEvent {
	id: string,
	securityReportId: string,
	actorId: string, // who did it: student or porter
	eventType: SecurityReportEventType, // enum: created, taken over, resolved
	at: Date,
}
```

## Lifecycle

`Open` → `In progress` → `Resolved`

1. A new report is `Open`, and all porters are notified.
2. A porter takes it over, and it becomes `In progress`.
3. Any other porter can take over a report that is already `In progress`, for example after a shift change. They become its handler, and the status stays the same.
4. The porter handling it resolves it with a short note and an outcome: `confirmed` or `unfounded`.

Each step, including every takeover, is recorded as a `SecurityReportEvent`.

A report describes an event, not a person, so it is not linked to the accounts of the students involved. People can be named in the description. The full database schema is in [[Report schema]].

## When a student needs to be disciplined

The porter writes a separate [[Discipline report]] for the dorm manager. The two reports are not linked in the app, because the dorm manager must not learn that a security report exists.

## Privacy

- The app never shows a reported student who reported them, or that a report exists.
- Porters always see who the reporter is. A student who sends fake reports can therefore be identified.
- Other students never see security reports.

## Left out

- Automatic penalties, appeals, photos, contacting the police or emergency services through the app.
