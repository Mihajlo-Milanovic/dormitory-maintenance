export const appTimeFormats = [
  'dd.MM.yyyy HH:mm a',
  'dd.MM.yyyy HH:mm',
  'dd.MM.yyyy a',
  'dd.MM.yyyy',
  'dd.MM.yy HH:mm a',
  'dd.MM.yy HH:mm',
  'dd.MM.yy a',
  'dd.MM.yy',
] as const;

export type AppTimeFormat = (typeof appTimeFormats)[number];
