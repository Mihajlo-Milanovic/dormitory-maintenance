import { booleanAttribute, ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { LOCALES, type Locale } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { LanguageService, LOCALE_TAGS } from '../../core/language.service';
import { SessionActions } from '../../core/session/session.actions';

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
  /** Also saves the language on the account. Without it, only this device remembers it. */
  readonly saveOnAccount = input(false, { transform: booleanAttribute });

  private readonly store = inject(Store);
  protected readonly language = inject(LanguageService);
  protected readonly options = LOCALES.map((locale) => ({
    locale,
    name: NAMES[locale],
    tag: LOCALE_TAGS[locale],
  }));

  protected async select(locale: Locale): Promise<void> {
    if (this.saveOnAccount()) {
      this.store.dispatch(SessionActions.changeLanguage({ locale }));
    } else {
      await this.language.use(locale);
    }
  }
}
