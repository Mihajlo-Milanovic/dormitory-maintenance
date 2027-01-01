-- CreateTable
CREATE TABLE "SupplyRequest" (
    "id" UUID NOT NULL,
    "maintenanceReportId" UUID NOT NULL,
    "janitorId" UUID NOT NULL,
    "note" TEXT,
    "status" "SupplyRequestStatus" NOT NULL DEFAULT 'requested',
    "expectedAt" DATE,
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SupplyRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplyRequestItem" (
    "id" UUID NOT NULL,
    "supplyRequestId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" DECIMAL(6,2) NOT NULL,
    "unit" TEXT,

    CONSTRAINT "SupplyRequestItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SupplyRequest_maintenanceReportId_idx" ON "SupplyRequest"("maintenanceReportId");

-- CreateIndex
CREATE INDEX "SupplyRequest_status_createdAt_idx" ON "SupplyRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "SupplyRequestItem_supplyRequestId_idx" ON "SupplyRequestItem"("supplyRequestId");

-- AddForeignKey
ALTER TABLE "SupplyRequest" ADD CONSTRAINT "SupplyRequest_maintenanceReportId_fkey" FOREIGN KEY ("maintenanceReportId") REFERENCES "MaintenanceReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyRequest" ADD CONSTRAINT "SupplyRequest_janitorId_fkey" FOREIGN KEY ("janitorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyRequestItem" ADD CONSTRAINT "SupplyRequestItem_supplyRequestId_fkey" FOREIGN KEY ("supplyRequestId") REFERENCES "SupplyRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- A report has at most one open request
CREATE UNIQUE INDEX "SupplyRequest_open_maintenanceReportId_key" ON "SupplyRequest"("maintenanceReportId") WHERE "status" IN ('requested', 'ordered');

-- Only a rejected request has a reason
ALTER TABLE "SupplyRequest" ADD CONSTRAINT "SupplyRequest_rejectionReason_check" CHECK ("rejectionReason" IS NULL OR "status" = 'rejected');
