import { inject, Pipe, type PipeTransform } from '@angular/core';
import type { NotificationContent } from '@dormitory/shared';
import { TranslocoService } from '@jsverse/transloco';
import { LocalizedDatePipe } from '../core/localized-date.pipe';

/** The text of a notification in the selected language: `{{ notification | notificationText }}`. */
@Pipe({
  name: 'notificationText',
  // The result also depends on the language, not only on the value.
  pure: false,
})
export class NotificationTextPipe implements PipeTransform {
  private readonly transloco = inject(TranslocoService);
  private readonly date = new LocalizedDatePipe();

  transform(content: NotificationContent): string {
    const { title } = content.payload;
    return this.text(`notifications.types.${content.type}`, { title, ...this.values(content) });
  }

  private values({ type, payload }: NotificationContent): Record<string, string> {
    switch (type) {
      case 'report_created':
        return {
          category: this.text(`categories.${payload.category}`),
          severity: this.text(`reports.severities.${payload.severity}`),
        };
      case 'report_status_changed':
        return { status: this.text(`reports.statuses.${payload.status}`) };
      case 'report_severity_changed':
        return {
          from: this.text(`reports.severities.${payload.from}`),
          to: this.text(`reports.severities.${payload.to}`),
        };
      case 'report_category_changed':
        return {
          from: this.text(`categories.${payload.from}`),
          to: this.text(`categories.${payload.to}`),
        };
      // Without a dot at the end, because a date in Serbian already has one.
      case 'supplies_updated': {
        const status = this.text(`reports.supplyStatuses.${payload.status}`);
        const date = this.date.transform(payload.expectedAt);
        return {
          status: date ? `${status}. ${this.text('reports.expectedAt', { date })}` : status,
        };
      }
      default:
        return {};
    }
  }

  private text(key: string, params: Record<string, string> = {}): string {
    return this.transloco.translate(key, params);
  }
}
