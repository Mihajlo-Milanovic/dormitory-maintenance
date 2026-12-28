# Report schema

**Status:** Accepted

Database schema for maintenance reports, [[Security report]] and [[Discipline report]].

## Models

Three independent models, with no shared base:

| Model | Purpose |
|---|---|
| `MaintenanceReport` | Something in the dorm needs repair |
| `SecurityReport` | A breach of law and order in the dorm |
| `DisciplineReport` | A student needs to be disciplined |

The three have different statuses and different readers, and share little beyond a description and a creation date.

## MaintenanceReport

Everyone with an account can report broken infrastructure, students and staff, so the report has a `reporter` instead of a `student`.

Relations and foreign keys are named after the model they point to, for example `maintenanceReportId`. Plain fields such as `status`, `outcome` and `eventType` stay short, because the model they are in already says which report they belong to. Links to people are named after their part in the report, such as `reporter` or `handledBy`.

```prisma
// The order matters: sorting by status puts a janitor's active job first.
enum MaintenanceReportStatus {
  waiting
  accepted
  in_progress
  paused
  waiting_for_supplies
  finished
  cancelled
}

enum MaintenanceReportEventType {
  report_created
  report_updated
  report_cancelled
  status_change
  severity_change
  category_change
  job_accepted
  job_assigned
  job_started
  job_paused
  job_resumed
  job_finished
  job_reassigned
  time_estimate_updated
  supply_requested
  supply_updated
}

enum PauseReason {
  urgent_job
  other_job
}

model MaintenanceReport {
  id          String                  @id @default(uuid())
  reporterId  String                  // any role
  category    Category
  title       String
  description String
  location    String                  // free-form description
  severity    Severity
  status      MaintenanceReportStatus @default(waiting)
  createdAt   DateTime                @default(now())
  updatedAt   DateTime                @updatedAt

  reporter                User                     @relation("MaintenanceReportsReported", fields: [reporterId], references: [id])
  jobs                    Job[]
  maintenanceReportEvents MaintenanceReportEvent[]
  attachments             Attachment[]
  supplyRequests          SupplyRequest[]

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
  fromStatus          MaintenanceReportStatus?
  toStatus            MaintenanceReportStatus?
  fromSeverity        Severity?
  toSeverity          Severity?
  fromCategory        Category?
  toCategory          Category?
  janitorId           String?                    // who got the job
  estimateValue       Int?                       // the new estimate
  estimateUnit        EstimateUnit?
  supplyStatus        SupplyRequestStatus?       // the new status of the supply request
  expectedAt          DateTime?                  @db.Date // when supplies are ordered or the date changes
  pauseReason         PauseReason?               // why the job was paused automatically
  comment             String?
  at                  DateTime                   @default(now())

  maintenanceReport MaintenanceReport @relation(fields: [maintenanceReportId], references: [id], onDelete: Cascade)
  actor             User              @relation("MaintenanceReportEventsDone", fields: [actorId], references: [id])
  janitor           User?             @relation("MaintenanceReportEventsAbout", fields: [janitorId], references: [id])

  @@index([maintenanceReportId, at])
}
```

An event has no saved title. The page builds the text from the type and the values, in the reader's language. Documents write statuses as users see them, for example `Repair in progress` for `in_progress`.

`Job`, `SupplyRequest` and `Attachment` belong to a report, so each of them has the fields below. Their other fields are described in [[Job]], [[Supply request]] and [[Attachment]].

```
  maintenanceReportId String
  maintenanceReport   MaintenanceReport @relation(fields: [maintenanceReportId], references: [id], onDelete: Cascade)
```

## SecurityReport and DisciplineReport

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

`User` has these relations:

```prisma
  maintenanceReports       MaintenanceReport[]      @relation("MaintenanceReportsReported")
  maintenanceReportEvents  MaintenanceReportEvent[] @relation("MaintenanceReportEventsDone")
  maintenanceReportEventsAbout MaintenanceReportEvent[] @relation("MaintenanceReportEventsAbout")
  securityReportsReported  SecurityReport[]   @relation("SecurityReportsReported")
  securityReportsHandled   SecurityReport[]   @relation("SecurityReportsHandled")
  securityReportEvents     SecurityReportEvent[]
  disciplineReportsAbout   DisciplineReport[] @relation("DisciplineReportsAbout")
  disciplineReportsWritten DisciplineReport[] @relation("DisciplineReportsWritten")
```

- A security report describes an event, not a person, so it is not linked to student accounts. People can still be named in the description.
- `SecurityReportEvent` has one event type per step of the lifecycle, so it needs no status columns. The event is written in the same transaction as the change it records.
- `DisciplineReport` has no event table. It has only one step, and `createdAt` and `decidedAt` already cover it.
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

Notifications need the same care. A notification must never contain a whole report. The notification to a disciplined student must contain only the report id, the decision and its date.
