import { defineConfig } from 'prisma/config';
import { loadEnv } from './src/config/load-env.js';

loadEnv();

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Generating the client works without a database, so a missing address is not an error here.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
