-- CreateTable
CREATE TABLE "Job" (
    "id" UUID NOT NULL,
    "maintenanceReportId" UUID NOT NULL,
    "janitorId" UUID NOT NULL,
    "estimateValue" INTEGER,
    "estimateUnit" "EstimateUnit",
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "startedAt" TIMESTAMPTZ(3),
    "endedAt" TIMESTAMPTZ(3),

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Job_janitorId_endedAt_idx" ON "Job"("janitorId", "endedAt");

-- CreateIndex
CREATE INDEX "Job_maintenanceReportId_idx" ON "Job"("maintenanceReportId");

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_maintenanceReportId_fkey" FOREIGN KEY ("maintenanceReportId") REFERENCES "MaintenanceReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_janitorId_fkey" FOREIGN KEY ("janitorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A report has at most one job without an end
CREATE UNIQUE INDEX "Job_current_maintenanceReportId_key" ON "Job"("maintenanceReportId") WHERE "endedAt" IS NULL;

-- An estimate has both a number and a unit, or none of them
ALTER TABLE "Job" ADD CONSTRAINT "Job_estimate_check" CHECK (("estimateValue" IS NULL) = ("estimateUnit" IS NULL));
