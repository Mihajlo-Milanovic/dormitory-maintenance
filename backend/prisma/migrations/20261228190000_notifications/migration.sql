-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('report_created', 'report_status_changed', 'job_assigned', 'job_taken_away', 'report_returned', 'supplies_requested', 'supplies_updated');

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "payload" JSONB NOT NULL,
    "readAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Counts the unread notifications of a user
CREATE INDEX "Notification_unread_userId_idx" ON "Notification"("userId") WHERE "readAt" IS NULL;
