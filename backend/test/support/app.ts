import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { setupApp } from '../../src/app.setup.js';
import { AttemptLimiter } from '../../src/auth/attempt-limiter.js';
import { Clock } from '../../src/common/clock.js';
import { readServerConfig, type ServerConfig } from '../../src/config/config.js';
import { loadEnv } from '../../src/config/load-env.js';
import { DIRECT_MAIL, MailService, POOLED_MAIL } from '../../src/mail/mail.service.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { emptyTables, testDatabaseUrl } from './database.js';
import { TestMail } from './mail.js';

/** Shows the real time until a test moves it. */
export class TestClock extends Clock {
  private offset = 0;

  override now(): Date {
    return new Date(Date.now() + this.offset);
  }

  advance({ minutes = 0, days = 0 }: { minutes?: number; days?: number }): void {
    this.offset += (days * 24 * 60 + minutes) * 60_000;
  }

  reset(): void {
    this.offset = 0;
  }
}

export interface TestApp {
  nest: NestExpressApplication;
  config: ServerConfig;
  clock: TestClock;
  mail: TestMail;
  /** Sends a request to an address under /api. */
  request(path: string, init?: RequestInit): Promise<Response>;
  /** Sends JSON as the pages of the application do. `headers` can add a cookie or replace Origin. */
  post(path: string, body?: unknown, headers?: Record<string, string>): Promise<Response>;
  patch(path: string, body?: unknown, headers?: Record<string, string>): Promise<Response>;
  put(path: string, body?: unknown, headers?: Record<string, string>): Promise<Response>;
}

export async function startTestApp(settings: Record<string, string> = {}): Promise<TestApp> {
  loadEnv();
  // Settings from .env are not used, so that the tests give the same result everywhere.
  const config = readServerConfig({
    NODE_ENV: 'test',
    DATABASE_URL: testDatabaseUrl(),
    APP_URL: 'http://localhost:4200',
    SMTP_HOST: 'localhost',
    SMTP_PORT: '1025',
    MAIL_FROM: 'dormitory@localhost',
    ...settings,
  });
  const clock = new TestClock();
  const mail = new TestMail();

  const module = await Test.createTestingModule({ imports: [AppModule.register(config)] })
    .overrideProvider(Clock)
    .useValue(clock)
    .overrideProvider(DIRECT_MAIL)
    .useValue(mail)
    .overrideProvider(POOLED_MAIL)
    .useValue(mail)
    .compile();
  const nest = module.createNestApplication<NestExpressApplication>({ logger: false });
  setupApp(nest, config);
  await nest.listen(0, '127.0.0.1');
  const address = await nest.getUrl();
  const request: TestApp['request'] = (path, init) => fetch(`${address}/api${path}`, init);
  const send =
    (method: string): TestApp['post'] =>
    (path, body, headers) =>
      request(path, {
        method,
        headers: { Origin: config.APP_URL, 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body ?? {}),
      });

  return {
    nest,
    config,
    clock,
    mail,
    request,
    post: send('POST'),
    patch: send('PATCH'),
    put: send('PUT'),
  };
}

/** Starts the application once, and before each test removes everything the last one left. */
export function useTestApp(settings?: Record<string, string>): () => TestApp {
  let app: TestApp | undefined;

  beforeAll(async () => {
    app = await startTestApp(settings);
  });
  beforeEach(async () => {
    const { nest, clock, mail } = current();
    await nest.get(MailService).finishBackground();
    clock.reset();
    mail.reset();
    nest.get(AttemptLimiter).reset();
    await emptyTables(nest.get(PrismaService));
  });
  afterAll(async () => {
    await app?.nest.close();
  });

  function current(): TestApp {
    if (!app) {
      throw new Error('The application has not started yet.');
    }
    return app;
  }
  return current;
}
