-- CreateEnum
CREATE TYPE "Severity" AS ENUM ('low', 'medium', 'high', 'critical');

-- CreateEnum
CREATE TYPE "MaintenanceReportStatus" AS ENUM ('waiting', 'accepted', 'in_progress', 'paused', 'waiting_for_supplies', 'finished', 'cancelled');

-- CreateEnum
CREATE TYPE "MaintenanceReportEventType" AS ENUM ('report_created', 'report_updated', 'report_cancelled', 'status_change', 'severity_change', 'category_change', 'job_accepted', 'job_assigned', 'job_started', 'job_paused', 'job_resumed', 'job_finished', 'job_reassigned', 'time_estimate_updated', 'supply_requested', 'supply_updated');

-- CreateEnum
CREATE TYPE "EstimateUnit" AS ENUM ('minutes', 'hours', 'days');

-- CreateEnum
CREATE TYPE "PauseReason" AS ENUM ('urgent_job', 'other_job');

-- CreateEnum
CREATE TYPE "SupplyRequestStatus" AS ENUM ('requested', 'ordered', 'delivered', 'rejected');

-- CreateTable
CREATE TABLE "MaintenanceReport" (
    "id" UUID NOT NULL,
    "reporterId" UUID NOT NULL,
    "category" "Category" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "severity" "Severity" NOT NULL,
    "status" "MaintenanceReportStatus" NOT NULL DEFAULT 'waiting',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MaintenanceReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaintenanceReportEvent" (
    "id" UUID NOT NULL,
    "maintenanceReportId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "eventType" "MaintenanceReportEventType" NOT NULL,
    "fromStatus" "MaintenanceReportStatus",
    "toStatus" "MaintenanceReportStatus",
    "fromSeverity" "Severity",
    "toSeverity" "Severity",
    "fromCategory" "Category",
    "toCategory" "Category",
    "janitorId" UUID,
    "estimateValue" INTEGER,
    "estimateUnit" "EstimateUnit",
    "supplyStatus" "SupplyRequestStatus",
    "expectedAt" DATE,
    "pauseReason" "PauseReason",
    "comment" TEXT,
    "at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MaintenanceReportEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MaintenanceReport_reporterId_createdAt_idx" ON "MaintenanceReport"("reporterId", "createdAt");

-- CreateIndex
CREATE INDEX "MaintenanceReport_status_createdAt_idx" ON "MaintenanceReport"("status", "createdAt");

-- CreateIndex
CREATE INDEX "MaintenanceReport_category_createdAt_idx" ON "MaintenanceReport"("category", "createdAt");

-- CreateIndex
CREATE INDEX "MaintenanceReport_createdAt_idx" ON "MaintenanceReport"("createdAt");

-- CreateIndex
CREATE INDEX "MaintenanceReportEvent_maintenanceReportId_at_idx" ON "MaintenanceReportEvent"("maintenanceReportId", "at");

-- AddForeignKey
ALTER TABLE "MaintenanceReport" ADD CONSTRAINT "MaintenanceReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceReportEvent" ADD CONSTRAINT "MaintenanceReportEvent_maintenanceReportId_fkey" FOREIGN KEY ("maintenanceReportId") REFERENCES "MaintenanceReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceReportEvent" ADD CONSTRAINT "MaintenanceReportEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceReportEvent" ADD CONSTRAINT "MaintenanceReportEvent_janitorId_fkey" FOREIGN KEY ("janitorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

