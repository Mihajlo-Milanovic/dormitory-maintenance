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

Statuses: `Waiting`, `Accepted`, `Repair in progress`, `Waiting for supplies`, `Finished`, `Cancelled`.

The full database schema is in [[Report schema]].

## Rules

- Everyone with an account can create a report, students and staff.
- Everyone sees the reports they created and is notified when their status changes.
- The reporter can edit or cancel their own report while it is `Waiting`.
- The [[Janitor supervisor]] can change the severity and reassign the job, see [[Role split]].
