import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@dormitory/shared';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';

const STORAGE_KEY = 'language';

/** Names for browsers and screen readers. Serbian is written in Latin script. */
export const LOCALE_TAGS: Readonly<Record<Locale, string>> = { en: 'en-GB', sr: 'sr-Latn-RS' };

/** Selects the language of the interface and remembers it on the device. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);
  private readonly selected = signal<Locale>(DEFAULT_LOCALE);

  readonly current = this.selected.asReadonly();

  /** Loads the language last used on this device before the first page is shown. */
  async start(): Promise<void> {
    try {
      await this.use(this.remembered());
    } catch (error) {
      // The application still starts, so that an error can be shown instead of an empty page.
      console.error('The texts could not be loaded.', error);
    }
  }

  async use(locale: Locale): Promise<void> {
    await firstValueFrom(this.transloco.load(locale));
    this.transloco.setActiveLang(locale);
    this.selected.set(locale);
    this.document.documentElement.lang = LOCALE_TAGS[locale];
    this.remember(locale);
  }

  private remembered(): Locale {
    try {
      const saved = this.document.defaultView?.localStorage.getItem(STORAGE_KEY);
      return LOCALES.find((locale) => locale === saved) ?? DEFAULT_LOCALE;
    } catch {
      return DEFAULT_LOCALE; // the browser does not allow saving
    }
  }

  private remember(locale: Locale): void {
    try {
      this.document.defaultView?.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // The browser does not allow saving. The language still works until the page is closed.
    }
  }
}
