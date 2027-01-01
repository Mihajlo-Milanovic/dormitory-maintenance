import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { TestPage } from '../../../testing/page';
import { provideTestTranslations } from '../../../testing/translations';
import { testDormManager, testJanitor, testManager, testUser } from '../../../testing/users';
import { LanguageService } from '../../core/language.service';
import { SessionActions } from '../../core/session/session.actions';
import { initialNotificationsState } from '../../state/notifications/notifications.reducer';
import { Shell } from './shell';

test.each([
  [testUser, ['Home', 'My reports', 'Settings']],
  [testManager, ['Home', 'My reports', 'All reports', 'Supply requests', 'Accounts', 'Settings']],
  [testJanitor, ['Home', 'My reports', 'Jobs', 'Settings']],
  [testDormManager, ['Home', 'My reports', 'Accounts', 'Rooms', 'Settings']],
])('shows the menu of the role and logs out', async (user, menu) => {
  TestBed.configureTestingModule({
    providers: [
      provideTestTranslations(),
      provideRouter([]),
      provideMockStore({
        initialState: {
          session: { user, status: 'ready' },
          notifications: initialNotificationsState,
        },
      }),
    ],
  });
  await TestBed.inject(LanguageService).use('en');
  const dispatch = vi.spyOn(TestBed.inject(MockStore), 'dispatch');
  const fixture = TestBed.createComponent(Shell);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;

  const links = [...element.querySelectorAll('nav a')];
  expect(links.map((link) => link.textContent?.trim())).toEqual(menu);

  const button = element.querySelector('button');
  expect(button?.textContent).toContain('Log out');
  button?.click();
  expect(dispatch).toHaveBeenCalledExactlyOnceWith(SessionActions.logOut());
});

test.each([
  [0, '', 'Notifications'],
  [1, '1', 'Notifications, 1 unread'],
  [120, '99+', 'Notifications, 120 unread'],
])('the header shows %i unread notifications', async (unread, text, label) => {
  const list = { items: [], total: 200, unread };
  const page = await TestPage.open(Shell, [], testUser, {
    notifications: { ...initialNotificationsState, list },
  });

  expect(page.controls).toContain(text);
  expect(page.count(`header a[aria-label="${label}"]`)).toBe(1);
});
