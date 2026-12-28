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
```

Statuses: `Waiting`, `Accepted`, `Repair in progress`, `Paused`, `Waiting for supplies`, `Finished`, `Cancelled`.

The full database schema, with the history of a report (`MaintenanceReportEvent`), is in [[Report schema]]. The work on a report is described in [[Job]], supplies in [[Supply request]] and photos in [[Attachment]].

## Rules

- Everyone with an account can create a report, students and staff.
- Everyone sees the reports they created and is notified when their status changes.
- The reporter can edit or cancel their own report while it is `Waiting`.
- Only the reporter can cancel a report. Nobody else can, including the [[Janitor supervisor]].
- Every other status change follows from the work on the job. Nobody sets a status by hand.
- The [[Janitor supervisor]] can change the severity and category if they think they are not appropriate, until the report is `Finished` or `Cancelled`, and reassign the job, see [[Role split]].
- A `Finished` report is not opened again. The reporter creates a new one.
- The reporter can add a comment when cancelling, the janitor when changing the status or the time estimate, and the supervisor when assigning, reassigning or changing the severity or category. Comments are optional and cannot be changed later.
- Everyone who can open a report sees everything on it: the history, all comments, the estimate and the supply requests.
- Janitors see waiting reports in their specializations and the reports they have worked on, the janitor supervisor sees all reports, and everyone else sees only their own.
