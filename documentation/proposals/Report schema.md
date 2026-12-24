# Report schema

**Status:** Accepted

Database schema for maintenance reports, [[Security report]] and [[Discipline report]].

## Proposal

Three independent models, with no shared base:

| Model | Purpose | Change |
|---|---|---|
| `MaintenanceReport` | Something in the dorm needs repair | Renamed from `Report` |
| `SecurityReport` | A breach of law and order in the dorm | New |
| `DisciplineReport` | A student needs to be disciplined | New |

The general `IncidentReport` is removed. The three have different statuses and different readers, and share little beyond a description and a creation date.

## MaintenanceReport

The model, its events and its two enums get the `Maintenance` prefix. No fields are added or removed.

| Old name | New name |
|---|---|
| `Report` | `MaintenanceReport` |
| `ReportEvent` | `MaintenanceReportEvent` |
| `ReportStatus` | `MaintenanceReportStatus` |
| `ReportEventType` | `MaintenanceReportEventType` |
| `reportId` and `report` in `Job`, `Attachment` and the event | `maintenanceReportId` and `maintenanceReport` |
| `studentId` and `student` in the report | `reporterId` and `reporter` |
| `events` in the report | `maintenanceReportEvents` |
| `reports` and `reportEvents` in `User` | `maintenanceReports` and `maintenanceReportEvents` |

Everyone with an account can report broken infrastructure, students and staff, so the report has a `reporter` instead of a `student`.

Relations and foreign keys are named after the model they point to, in the new models too. Plain fields such as `status`, `outcome` and `eventType` stay short, because the model they are in already says which report they belong to. Links to people are named after their part in the report, such as `reporter` or `handledBy`.

```prisma
enum MaintenanceReportStatus {
  Waiting
  Accepted
  Repair_in_progress   @map("Repair in progress")
  Waiting_for_supplies @map("Waiting for supplies")
  Finished
  Cancelled
}

enum MaintenanceReportEventType {
  report_created
  report_updated
  report_cancelled
  status_change
  severity_change
  job_accepted
  job_started
  job_finished
  job_reassigned
  time_estimate_updated
  supply_requested
  supply_updated
}

model MaintenanceReport {
  id          String                  @id @default(uuid())
  reporterId  String                  // any role
  category    Category
  title       String
  description String
  location    String                  // free-form description
  severity    Severity
  status      MaintenanceReportStatus @default(Waiting)
  createdAt   DateTime                @default(now())
  updatedAt   DateTime                @updatedAt

  reporter                User                     @relation("MaintenanceReportsReported", fields: [reporterId], references: [id])
  jobs                    Job[]
  maintenanceReportEvents MaintenanceReportEvent[]
  attachments             Attachment[]

  @@index([reporterId, createdAt])
  @@index([status, createdAt])
  @@index([category, createdAt])
  @@index([createdAt])
}

model MaintenanceReportEvent {
  id                  String                     @id @default(uuid())
  maintenanceReportId String
  actorId             String
  eventType           MaintenanceReportEventType
  title               String
  fromStatus          MaintenanceReportStatus?
  toStatus            MaintenanceReportStatus?
  fromSeverity        Severity?
  toSeverity          Severity?
  comment             String?
  at                  DateTime                   @default(now())

  maintenanceReport MaintenanceReport @relation(fields: [maintenanceReportId], references: [id], onDelete: Cascade)
  actor             User              @relation(fields: [actorId], references: [id])

  @@index([maintenanceReportId, at])
}
```

`Job` and `Attachment` both get:

```
  maintenanceReportId String
  maintenanceReport   MaintenanceReport @relation(fields: [maintenanceReportId], references: [id], onDelete: Cascade)
```

## New models

```prisma
enum SecurityReportStatus {
  open
  in_progress
  resolved
}

enum SecurityReportOutcome {
  confirmed
  unfounded
}

enum SecurityReportEventType {
  created
  taken_over
  resolved
}

enum DisciplineReportStatus {
  open
  closed
}

model SecurityReport {
  id             String                 @id @default(uuid())
  reporterId     String                 // student or porter
  handledById    String?                // porter, null while open
  description    String
  location       String
  status         SecurityReportStatus   @default(open)
  outcome        SecurityReportOutcome?
  resolutionNote String?
  createdAt      DateTime               @default(now())
  updatedAt      DateTime               @updatedAt

  reporter             User                  @relation("SecurityReportsReported", fields: [reporterId], references: [id])
  handledBy            User?                 @relation("SecurityReportsHandled", fields: [handledById], references: [id])
  securityReportEvents SecurityReportEvent[]

  @@index([status, createdAt])
  @@index([reporterId, createdAt])
}

model SecurityReportEvent {
  id               String                  @id @default(uuid())
  securityReportId String
  actorId          String                  // who did it: student or porter
  eventType        SecurityReportEventType
  at               DateTime                @default(now())

  securityReport SecurityReport @relation(fields: [securityReportId], references: [id], onDelete: Cascade)
  actor          User           @relation(fields: [actorId], references: [id])

  @@index([securityReportId, at])
}

model DisciplineReport {
  id          String                 @id @default(uuid())
  studentId   String                 // the student to be disciplined
  porterId    String
  description String                 // never sent to the student
  status      DisciplineReportStatus @default(open)
  decision    String?
  createdAt   DateTime               @default(now())
  decidedAt   DateTime?

  student User @relation("DisciplineReportsAbout", fields: [studentId], references: [id])
  porter  User @relation("DisciplineReportsWritten", fields: [porterId], references: [id])

  @@index([status, createdAt])
  @@index([studentId, createdAt])
}
```

In `User`, `reports` and `reportEvents` are replaced and the rest is added:

```prisma
  maintenanceReports       MaintenanceReport[]      @relation("MaintenanceReportsReported")
  maintenanceReportEvents  MaintenanceReportEvent[]
  securityReportsReported  SecurityReport[]   @relation("SecurityReportsReported")
  securityReportsHandled   SecurityReport[]   @relation("SecurityReportsHandled")
  securityReportEvents     SecurityReportEvent[]
  disciplineReportsAbout   DisciplineReport[] @relation("DisciplineReportsAbout")
  disciplineReportsWritten DisciplineReport[] @relation("DisciplineReportsWritten")
```

- A security report describes an event, not a person, so it is not linked to student accounts. People can still be named in the description.
- `SecurityReportEvent` has one event type per step of the lifecycle, so it needs no status columns. The event is written in the same transaction as the change it records.
- `DisciplineReport` has no event table. It has only one step, and `createdAt` and `decidedAt` already cover it.
- `lastUpdated` is named `updatedAt`, like in the existing tables.
- There is no link between a discipline report and a security report. The dorm manager must not learn that a security report exists.

## Constraints

Prisma cannot express these, so they are added by hand to the migration SQL:

```sql
-- Open = nobody handles it yet
ALTER TABLE "SecurityReport" ADD CONSTRAINT "SecurityReport_handler_check"
  CHECK (("status" = 'open') = ("handledById" IS NULL));

-- Resolved = has both an outcome and a note
ALTER TABLE "SecurityReport" ADD CONSTRAINT "SecurityReport_resolution_check"
  CHECK (
    ("status" = 'resolved') = ("outcome" IS NOT NULL)
    AND ("status" = 'resolved') = ("resolutionNote" IS NOT NULL)
  );

-- Closed = has both a decision and a date
ALTER TABLE "DisciplineReport" ADD CONSTRAINT "DisciplineReport_decision_check"
  CHECK (
    ("status" = 'closed') = ("decision" IS NOT NULL)
    AND ("status" = 'closed') = ("decidedAt" IS NOT NULL)
  );
```

Roles are checked in the services, because a foreign key only guarantees that the user exists.

## Who reads what

| Table | Student | Porter | Dorm manager |
|---|---|---|---|
| `SecurityReport` and its events | Own reports | All | Nothing |
| `DisciplineReport` | Only `decision` and `decidedAt`, once closed | Reports they wrote | All |

Notifications need the same care. Maintenance notifications currently store the whole report in `Notification.payload`. The notification to a disciplined student must contain only the report id, the decision and its date.

## Migration

The app is still in development and its data can be wiped, so the generated migration is fine even though it drops `Report` and `ReportEvent` and creates the renamed tables empty. Only the checks above are added by hand. Reset and seed the database afterwards.

In the backend, `prisma.report` becomes `prisma.maintenanceReport`, `prisma.reportEvent` becomes `prisma.maintenanceReportEvent`, and the enums, `Prisma.Report*` types and renamed fields change the same way. This affects the reports, jobs and supplies modules and their tests. The API routes do not have to change, but the services return database rows directly, so the renamed fields also appear in the responses. The frontend models and mappers must change together with the backend.

Because everyone can report:

- Creating a report, and editing or cancelling your own while it is `Waiting`, is allowed for every role instead of only students.
- Everyone sees the maintenance reports they created. For janitors this is in addition to the reports they see today.
- Status notifications go to the reporter, whatever their role is.

The `porter` and `dorm_manager` roles from [[Role split]] must exist before the features can be used.

## Changes to the decisions

Applied to the files in `documentation/decisions/`:

- **Incident report:** deleted, and its maintenance part moved to the new [[Maintenance report]] decision, which says that everyone with an account can create one.
- **[[Security report]]:** added `SecurityReportEvent`. Removed `involvedStudentIds`, the rule that a porter links reports to students, and the lookup of a student's earlier confirmed reports. Removed the mention of Incident report.
- **[[Discipline report]]:** renamed `DisciplineStatus` to `DisciplineReportStatus`, and added that a porter sees only the reports they wrote.
- **[[Role split]]:** added that every role can create maintenance reports and follow their own.
- **[[Student]]:** replaced "Report an incident" with links to the maintenance and security reports.
