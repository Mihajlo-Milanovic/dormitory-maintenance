-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'report_severity_changed' AFTER 'report_status_changed';
ALTER TYPE "NotificationType" ADD VALUE 'report_category_changed' AFTER 'report_severity_changed';
