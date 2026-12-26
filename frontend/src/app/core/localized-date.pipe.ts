import { inject, Pipe, type PipeTransform } from '@angular/core';
import { LanguageService, LOCALE_TAGS } from './language.service';

/** Shows a date in the selected language: `{{ createdAt | localizedDate }}`. */
@Pipe({
  name: 'localizedDate',
  // The result also depends on the language, not only on the value.
  pure: false,
})
export class LocalizedDatePipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(value: string | Date | null | undefined, style: 'date' | 'dateTime' = 'date'): string {
    if (!value) {
      return '';
    }
    return new Date(value).toLocaleString(LOCALE_TAGS[this.language.current()], {
      dateStyle: 'medium',
      timeStyle: style === 'dateTime' ? 'short' : undefined,
    });
  }
}
