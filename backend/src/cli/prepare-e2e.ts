import { PrismaPg } from '@prisma/adapter-pg';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { loadEnv } from '../config/load-env.js';
import { PrismaClient } from '../generated/prisma/client.js';

// Empties the database of the browser tests, applies all migrations and loads the test data.
loadEnv();

const url = process.env.DATABASE_URL_E2E ?? '';
if (!URL.canParse(url) || !new URL(url).pathname.endsWith('_e2e')) {
  console.error('DATABASE_URL_E2E must name a database that ends in _e2e, because it is emptied.');
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
await prisma.$executeRawUnsafe('DROP SCHEMA public CASCADE');
await prisma.$executeRawUnsafe('CREATE SCHEMA public');
await prisma.$disconnect();

const options = {
  cwd: resolve(import.meta.dirname, '../..'),
  env: { ...process.env, DATABASE_URL: url },
  stdio: 'inherit',
} as const;
execFileSync('npx', ['prisma', 'migrate', 'deploy'], options);
execFileSync('node', ['dist/cli/seed.js'], options);
