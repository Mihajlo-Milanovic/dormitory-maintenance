import { computed, inject, signal, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

export interface EmailLink {
  /** The part of the address after `#token=`. The browser does not send it when opening the page. */
  token: Signal<string>;
  /** There is no token, or the server has refused it. */
  invalid: Signal<boolean>;
  refuse(token: string): void;
}

/** For pages opened from an email. */
export function emailLink(): EmailLink {
  const fragment = toSignal(inject(ActivatedRoute).fragment);
  const refused = signal('');
  const token = computed(() => new URLSearchParams(fragment() ?? '').get('token') ?? '');

  return {
    token,
    // Another link opened in the same tab gets a new chance.
    invalid: computed(() => token() === refused()),
    refuse: (value) => refused.set(value),
  };
}
