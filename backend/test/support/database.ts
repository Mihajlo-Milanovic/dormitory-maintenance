import type { PrismaClient } from '../../src/generated/prisma/client.js';

/** The database of the API tests. Any other database is refused, because the tests empty it. */
export function testDatabaseUrl(): string {
  const url = process.env.DATABASE_URL_TEST ?? '';
  if (!URL.canParse(url) || !new URL(url).pathname.endsWith('_test')) {
    throw new Error('DATABASE_URL_TEST must name a database that ends in _test.');
  }
  return url;
}

export async function emptyTables(prisma: PrismaClient): Promise<void> {
  const [database] = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  if (!database?.name.endsWith('_test')) {
    throw new Error('Only a database that ends in _test can be emptied.');
  }

  const tables = await prisma.$queryRaw<{ name: string }[]>`
    SELECT quote_ident(tablename) AS name FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length > 0) {
    await prisma.$executeRawUnsafe(
      `TRUNCATE ${tables.map(({ name }) => name).join(', ')} RESTART IDENTITY CASCADE`,
    );
  }
}
