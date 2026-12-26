import { execFileSync } from 'node:child_process';
import { loadEnv } from '../../src/config/load-env.js';
import { testDatabaseUrl } from './database.js';

/** Runs once before all API tests. */
export default function setup(): void {
  loadEnv();
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    stdio: 'pipe',
  });
}
