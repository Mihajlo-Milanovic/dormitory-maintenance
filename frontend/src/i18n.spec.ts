import {
  CATEGORIES,
  ERROR_CODES,
  ESTIMATE_UNITS,
  FIELD_ERROR_CODES,
  IMPORT_ERROR_CODES,
  NOTIFICATION_TYPES,
  PAUSE_REASONS,
  REPORT_ACTIONS,
  REPORT_EVENT_TYPES,
  REPORT_STATUSES,
  SEVERITIES,
  SUPPLY_STATUSES,
} from '@dormitory/shared';
import en from '../public/i18n/en.json';
import sr from '../public/i18n/sr.json';

type Texts = { [key: string]: string | Texts };

/** `{ a: { b: 'text' } }` becomes `{ 'a.b': 'text' }`. */
function flatten(texts: Texts, prefix = ''): Record<string, string> {
  return Object.fromEntries(
    Object.entries(texts).flatMap(([key, value]) =>
      typeof value === 'string'
        ? [[prefix + key, value]]
        : Object.entries(flatten(value, `${prefix}${key}.`)),
    ),
  );
}

/** Names of the variables in a text, also inside plural forms. */
function variables(text: string): string[] {
  const names = new Set<string>();

  function readMessage(start: number): number {
    let position = start;
    while (position < text.length && text[position] !== '}') {
      position = text[position] === '{' ? readVariable(position + 1) : position + 1;
    }
    return position + 1;
  }
  function readVariable(start: number): number {
    const name = /^\s*(\w+)\s*/.exec(text.slice(start));
    if (!name?.[1]) {
      throw new Error(`Wrong variable in: ${text}`);
    }
    names.add(name[1]);
    let position = start + name[0].length;
    // Each plural form is another message in braces.
    while (position < text.length && text[position] !== '}') {
      position = text[position] === '{' ? readMessage(position + 1) : position + 1;
    }
    return position + 1;
  }

  readMessage(0);
  return [...names].sort();
}

const english = flatten(en);
const serbian = flatten(sr);

test('variables are found inside plural forms too', () => {
  expect(variables('{a} and {b, plural, one {# of {c}} other {#}}')).toEqual(['a', 'b', 'c']);
});

test('both languages have the same texts', () => {
  expect(Object.keys(serbian).sort()).toEqual(Object.keys(english).sort());
});

test('no text is empty', () => {
  const empty = [english, serbian].flatMap((texts) =>
    Object.keys(texts).filter((key) => !texts[key]?.trim()),
  );

  expect(empty).toEqual([]);
});

test.each(Object.keys(english))('%s uses the same variables in both languages', (key) => {
  expect(variables(serbian[key] ?? '')).toEqual(variables(english[key] ?? ''));
});

test('every code and list from the server has a text', () => {
  const keys = [
    ...ERROR_CODES.map((code) => `errors.${code}`),
    ...FIELD_ERROR_CODES.map((code) => `fieldErrors.${code}`),
    ...IMPORT_ERROR_CODES.map((code) => `importErrors.${code}`),
    ...CATEGORIES.map((category) => `categories.${category}`),
    ...SEVERITIES.map((severity) => `reports.severities.${severity}`),
    ...REPORT_STATUSES.map((status) => `reports.statuses.${status}`),
    ...REPORT_ACTIONS.map((action) => `reports.actions.${action}`),
    ...REPORT_EVENT_TYPES.map((type) => `reports.events.${type}`),
    ...PAUSE_REASONS.map((reason) => `reports.pauseReasons.${reason}`),
    ...SUPPLY_STATUSES.map((status) => `reports.supplyStatuses.${status}`),
    ...NOTIFICATION_TYPES.map((type) => `notifications.types.${type}`),
    ...ESTIMATE_UNITS.map((unit) => `estimates.${unit}`),
    ...ESTIMATE_UNITS.map((unit) => `reports.estimateUnits.${unit}`),
  ];

  expect(keys.filter((key) => !(key in english))).toEqual([]);
});
