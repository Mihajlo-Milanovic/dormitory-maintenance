import type {
  Category,
  EstimateUnit,
  Locale,
  NotificationType,
  PauseReason,
  ReportEventType,
  ReportStatus,
  Role,
  Severity,
  SupplyStatus,
} from '@dormitory/shared';
import type {
  Category as DatabaseCategory,
  EstimateUnit as DatabaseEstimateUnit,
  Locale as DatabaseLocale,
  MaintenanceReportEventType,
  MaintenanceReportStatus,
  NotificationType as DatabaseNotificationType,
  PauseReason as DatabasePauseReason,
  Role as DatabaseRole,
  Severity as DatabaseSeverity,
  SupplyRequestStatus,
} from '../generated/prisma/enums.js';

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

// The build stops here if a list in schema.prisma differs from the one in shared.
export const rolesAreTheSame: Same<Role, DatabaseRole> = true;
export const localesAreTheSame: Same<Locale, DatabaseLocale> = true;
export const categoriesAreTheSame: Same<Category, DatabaseCategory> = true;
export const severitiesAreTheSame: Same<Severity, DatabaseSeverity> = true;
export const reportStatusesAreTheSame: Same<ReportStatus, MaintenanceReportStatus> = true;
export const reportEventsAreTheSame: Same<ReportEventType, MaintenanceReportEventType> = true;
export const estimateUnitsAreTheSame: Same<EstimateUnit, DatabaseEstimateUnit> = true;
export const pauseReasonsAreTheSame: Same<PauseReason, DatabasePauseReason> = true;
export const supplyStatusesAreTheSame: Same<SupplyStatus, SupplyRequestStatus> = true;
export const notificationsAreTheSame: Same<NotificationType, DatabaseNotificationType> = true;
