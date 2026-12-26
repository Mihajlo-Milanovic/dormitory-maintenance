import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { emailLink } from './email-link';

function open(address: string | null) {
  const fragment = new BehaviorSubject(address);
  TestBed.configureTestingModule({
    providers: [{ provide: ActivatedRoute, useValue: { fragment } }],
  });
  return { fragment, link: TestBed.runInInjectionContext(emailLink) };
}

test.each([null, '', 'other=1', 'token='])('%j has no link', (address) => {
  expect(open(address).link.invalid()).toBe(true);
});

test('a refused link stays invalid until another one is opened', () => {
  const { fragment, link } = open('token=first-_1');
  expect(link.token()).toBe('first-_1');
  expect(link.invalid()).toBe(false);

  link.refuse('first-_1');
  expect(link.invalid()).toBe(true);

  fragment.next('token=second');
  expect(link.invalid()).toBe(false);
});
