export const CATEGORIES = ['plumbing', 'electrical', 'furniture', 'heating', 'other'] as const;

export type Category = (typeof CATEGORIES)[number];
