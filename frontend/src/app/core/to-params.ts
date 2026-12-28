type Value = string | number | boolean | readonly string[] | undefined;

/**
 * A query as text for an address. Values that are missing, empty or the same as in `defaults` are
 * left out, and lists are separated by commas.
 */
export function toParams<Query extends object>(
  query: Query,
  defaults: Partial<Query>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries<Value>(query as Record<string, Value>)
      .filter(([name, value]) => value !== defaults[name as keyof Query])
      .map(([name, value]) => [name, String(value ?? '')] as const)
      .filter(([, text]) => text !== ''),
  );
}
