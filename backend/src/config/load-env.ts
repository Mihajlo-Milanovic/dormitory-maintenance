import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** Reads the `.env` in the root of the repository, if there is one. Values already set win. */
export function loadEnv(): void {
  const file = resolve(import.meta.dirname, '../../../.env');
  if (existsSync(file)) {
    process.loadEnvFile(file);
  }
}
