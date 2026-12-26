import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';
import { LOCALES, type Locale } from '@dormitory/shared';
import { provideTransloco, type Translation, type TranslocoLoader } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';
import { of } from 'rxjs';
import en from '../../public/i18n/en.json';
import sr from '../../public/i18n/sr.json';

const texts: Record<Locale, Translation> = { en, sr };

class TestLoader implements TranslocoLoader {
  getTranslation(locale: string) {
    return of(texts[locale as Locale]);
  }
}

/** The real texts, without a server. */
export function provideTestTranslations(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideTransloco({
      config: { availableLangs: [...LOCALES], defaultLang: 'en', reRenderOnLangChange: true },
      loader: TestLoader,
    }),
    provideTranslocoMessageformat(),
  ]);
}
