import { Pipe, type PipeTransform } from '@angular/core';
import type { Locale } from '@dormitory/shared';
import { LOCALE_TAGS } from '../core/language.service';

/** A date in the selected language, for example `{{ room.from | localDate: locale() }}`. */
@Pipe({ name: 'localDate' })
export class LocalDatePipe implements PipeTransform {
  transform(date: string, locale: Locale): string {
    return new Intl.DateTimeFormat(LOCALE_TAGS[locale], { dateStyle: 'long' }).format(
      new Date(date),
    );
  }
}
