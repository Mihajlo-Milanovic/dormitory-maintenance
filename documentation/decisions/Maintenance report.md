# Maintenance report

**Status:** Accepted

Broken infrastructure in the dorm that a [[Janitor]] needs to repair. It is independent from a [[Security report]] and a [[Discipline report]]; there is no shared base report.

## Model

```
MaintenanceReport {
	id: string,
	reporterId: string, // any role
	category: Category, // enum: plumbing, electrical, furniture, heating, other
	title: string,
	description: string, // free form
	location: string,
	severity: Severity, // enum: low, medium, high, critical
	status: MaintenanceReportStatus, // enum
	createdAt: Date,
	updatedAt: Date,
}

MaintenanceReportEvent {
	id: string,
	maintenanceReportId: string,
	actorId: string,
	eventType: MaintenanceReportEventType, // enum
	title: string,
	fromStatus: MaintenanceReportStatus | null,
	toStatus: MaintenanceReportStatus | null,
	fromSeverity: Severity | null,
	toSeverity: Severity | null,
	comment: string | null,
	at: Date,
}
```

Statuses: `Waiting`, `Accepted`, `Repair in progress`, `Waiting for supplies`, `Paused`, `Finished`, `Cancelled`.

The full database schema is in [[Report schema]]. The work on a report is described in [[Job]], supplies in [[Supply request]] and photos in [[Attachment]].

## Rules

- Everyone with an account can create a report, students and staff.
- Everyone sees the reports they created and is notified when their status changes.
- The reporter can edit or cancel their own report while it is `Waiting`.
- Only the reporter can cancel a report. Nobody else can, including the [[Janitor supervisor]].
- Every other status change follows from the work on the job. Nobody sets a status by hand.
- The [[Janitor supervisor]] can change the severity if they think it is not appropriate, and reassign the job, see [[Role split]].
- Janitors see waiting reports in their specializations and the reports they have worked on, the janitor supervisor sees all reports, and everyone else sees only their own.
