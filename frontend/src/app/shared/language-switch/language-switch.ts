import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { LOCALES, type Locale } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService, LOCALE_TAGS } from '../../core/language.service';

/** Each language is written in that language, so that everyone can find their own. */
const NAMES: Readonly<Record<Locale, string>> = { en: 'English', sr: 'Srpski' };

@Component({
  selector: 'app-language-switch',
  imports: [MatButtonToggleModule, TranslocoPipe],
  templateUrl: './language-switch.html',
  styleUrl: './language-switch.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageSwitch {
  protected readonly language = inject(LanguageService);
  protected readonly options = LOCALES.map((locale) => ({
    locale,
    name: NAMES[locale],
    tag: LOCALE_TAGS[locale],
  }));

  protected async select(locale: Locale): Promise<void> {
    await this.language.use(locale);
  }
}
