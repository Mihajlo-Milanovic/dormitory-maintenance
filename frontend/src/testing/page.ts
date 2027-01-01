import type { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { EnvironmentProviders, Provider, ProviderToken, Type } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Locale, Me } from '@dormitory/shared';
import { Actions } from '@ngrx/effects';
import type { Action } from '@ngrx/store';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { Subject } from 'rxjs';
import type { MockInstance } from 'vitest';
import { LanguageService } from '../app/core/language.service';
import { provideTestTranslations } from './translations';

/** A page opened by a visitor or a user, in English, with a server that the test answers for. */
export class TestPage<Page> {
  readonly http = TestBed.inject(HttpTestingController);

  private constructor(
    private readonly fixture: ComponentFixture<Page>,
    /** Also has the actions sent while the page was opening. */
    readonly dispatch: MockInstance<MockStore['dispatch']>,
    /** Sends an action, as an effect would. */
    readonly actions: Subject<Action>,
  ) {}

  static async open<Page>(
    page: Type<Page>,
    providers: (Provider | EnvironmentProviders)[] = [],
    user: Me | null = null,
    state: object = {},
    inputs: Record<string, unknown> = {},
  ): Promise<TestPage<Page>> {
    const actions = new Subject<Action>();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideTestTranslations(),
        provideMockStore({ initialState: { session: { user, status: 'ready' }, ...state } }),
        { provide: Actions, useValue: new Actions(actions) },
        ...providers,
      ],
    });
    await TestBed.inject(LanguageService).use('en');
    const dispatch = vi.spyOn(TestBed.inject(MockStore), 'dispatch');
    const fixture = TestBed.createComponent(page);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    await fixture.whenStable();
    return new TestPage(fixture, dispatch, actions);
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

  /** Chooses a file, as in the window of the browser. */
  async chooseFile(file: File): Promise<void> {
    const input = this.element.querySelector<HTMLInputElement>('input[type=file]');
    if (!input) {
      throw new Error('There is no field for a file.');
    }
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await this.settle();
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

  /** Clicks a link that contains the text. */
  follow(text: string): void {
    const link = [...this.element.querySelectorAll('a')].find((element) =>
      element.textContent?.includes(text),
    );
    if (!link) {
      throw new Error(`There is no link "${text}".`);
    }
    link.click();
  }

  /** The texts of all links and buttons. */
  get controls(): string[] {
    return [...this.element.querySelectorAll('a, button')].map(
      (element) => element.textContent?.trim() ?? '',
    );
  }

  /** The addresses of all links. */
  get addresses(): string[] {
    return [...this.element.querySelectorAll('a')].map((link) => link.getAttribute('href') ?? '');
  }

  get component(): Page {
    return this.fixture.componentInstance;
  }

  setInput(name: string, value: unknown): void {
    this.fixture.componentRef.setInput(name, value);
  }

  /** How many elements there are. */
  count(selector: string): number {
    return this.element.querySelectorAll(selector).length;
  }

  inject<Service>(token: ProviderToken<Service>): Service {
    return TestBed.inject(token);
  }

  /** For the test tools of Angular Material. */
  get loader(): HarnessLoader {
    return TestbedHarnessEnvironment.loader(this.fixture);
  }

  /** Answers the only open request and returns its body. */
  async answer(url: string, body: object | null, status = 200): Promise<unknown> {
    const test = this.http.expectOne({ url, method: 'POST' });
    test.flush(body, { status, statusText: 'test' });
    await this.settle();
    return test.request.body;
  }

  async settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    this.fixture.detectChanges();
  }

  private get element(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }
}
