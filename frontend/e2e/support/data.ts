import { Client, type QueryResultRow } from 'pg';

/** Runs one query in the database of the browser tests. Any other database is refused. */
export async function query<Row extends QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<Row[]> {
  const url = process.env['DATABASE_URL_E2E'] ?? '';
  if (!URL.canParse(url) || !new URL(url).pathname.endsWith('_e2e')) {
    throw new Error('DATABASE_URL_E2E must name a database that ends in _e2e.');
  }

  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query<Row>(text, values)).rows;
  } finally {
    await client.end();
  }
}
