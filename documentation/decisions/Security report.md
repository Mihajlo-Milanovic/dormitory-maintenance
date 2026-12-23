# Security report

**Status:** Accepted

Covers the "Security and order" category of [[Incident report]]: noise, fights, theft, unknown people in the building and similar. Maintenance reports keep their own flow with janitors.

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
	involvedStudentIds: string[], // set by the porter, can be empty
	handledById: string | null, // porter
	status: SecurityReportStatus, // enum: open, in progress, resolved
	outcome: Outcome | null, // enum: confirmed, unfounded
	resolutionNote: string | null,
	createdAt: Date,
	lastUpdated: Date,
}
```

## Lifecycle

`Open` → `In progress` → `Resolved`

1. A new report is `Open`, and all porters are notified.
2. A porter takes it over, and it becomes `In progress`.
3. The porter resolves it with a short note and an outcome: `confirmed` or `unfounded`.

A student can name the people involved in the description, but only the porter links a report to a student account, after checking what happened.

## When a student needs to be disciplined

The porter writes a separate [[Discipline report]] for the dorm manager. To help decide, the porter can see earlier confirmed reports linked to the same student. Unfounded reports are not shown there.

## Privacy

- The app never shows a reported student who reported them, or that a report exists.
- Porters always see who the reporter is. A student who sends fake reports can therefore be identified.
- Other students never see security reports.

## Left out

- Automatic penalties, appeals, photos, contacting the police or emergency services through the app.
