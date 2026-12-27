import { LocalDatePipe } from './local-date.pipe';

test.each([
  ['en', '26 December 2026'],
  ['sr', '26. decembar 2026.'],
] as const)('a date in %s', (locale, text) => {
  expect(new LocalDatePipe().transform('2026-12-26T12:00:00.000Z', locale)).toBe(text);
});
