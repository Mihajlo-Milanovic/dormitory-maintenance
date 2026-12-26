import { expect, test } from 'vitest';
import { startTestApp, useTestApp } from './support/app.js';

const app = useTestApp();

test('answers when the server and the database work', async () => {
  const response = await app().request('/health');

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('answers 503 when the database cannot be reached', async () => {
  const broken = await startTestApp({ DATABASE_URL: 'postgresql://user@127.0.0.1:1/none_test' });
  try {
    const response = await broken.request('/health');

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: 'DATABASE_UNAVAILABLE' });
  } finally {
    await broken.nest.close();
  }
});

test('an unknown address answers with a code', async () => {
  const response = await app().request('/unknown');

  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ code: 'NOT_FOUND' });
});
