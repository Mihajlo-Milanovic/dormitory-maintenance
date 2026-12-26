import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { EnvironmentProviders, Provider, Type } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Locale, Me } from '@dormitory/shared';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { LanguageService } from '../app/core/language.service';
import { provideTestTranslations } from './translations';

/** A page opened by a visitor or a user, in English, with a server that the test answers for. */
export class TestPage<Page> {
  readonly http = TestBed.inject(HttpTestingController);
  readonly dispatch = vi.spyOn(TestBed.inject(MockStore), 'dispatch');

  private constructor(private readonly fixture: ComponentFixture<Page>) {}

  static async open<Page>(
    page: Type<Page>,
    providers: (Provider | EnvironmentProviders)[] = [],
    user: Me | null = null,
  ): Promise<TestPage<Page>> {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTestTranslations(),
        provideMockStore({ initialState: { session: { user, status: 'ready' } } }),
        ...providers,
      ],
    });
    await TestBed.inject(LanguageService).use('en');
    const fixture = TestBed.createComponent(page);
    await fixture.whenStable();
    return new TestPage(fixture);
  }

  get text(): string {
    return this.element.textContent ?? '';
  }

  /** The texts of the errors next to the fields. */
  get fieldErrors(): string[] {
    return [...this.element.querySelectorAll('mat-error')].map((error) => error.textContent ?? '');
  }

  async useLanguage(locale: Locale): Promise<void> {
    await TestBed.inject(LanguageService).use(locale);
    await this.settle();
  }

  type(selector: string, value: string): void {
    const input = this.element.querySelector<HTMLInputElement>(selector);
    if (!input) {
      throw new Error(`There is no ${selector}.`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async click(text: string): Promise<void> {
    const button = [...this.element.querySelectorAll('button')].find(
      (element) => element.textContent?.trim() === text,
    );
    if (!button) {
      throw new Error(`There is no button "${text}".`);
    }
    button.click();
    await this.settle();
  }

  /** Answers the only open request and returns its body. */
  async answer(url: string, body: object | null, status = 200): Promise<unknown> {
    const test = this.http.expectOne({ url, method: 'POST' });
    test.flush(body, { status, statusText: 'test' });
    await this.settle();
    return test.request.body;
  }

  private async settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    this.fixture.detectChanges();
  }

  private get element(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }
}
