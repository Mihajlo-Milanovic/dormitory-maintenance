-- Indexes backing the paginated/filtered report list queries.
CREATE INDEX "Report_studentId_createdAt_idx" ON "Report"("studentId", "createdAt");
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");
CREATE INDEX "Report_category_createdAt_idx" ON "Report"("category", "createdAt");
CREATE INDEX "Report_createdAt_idx" ON "Report"("createdAt");
