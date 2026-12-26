import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { setupApp } from '../../src/app.setup.js';
import { Clock } from '../../src/common/clock.js';
import { readServerConfig, type ServerConfig } from '../../src/config/config.js';
import { loadEnv } from '../../src/config/load-env.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { emptyTables, testDatabaseUrl } from './database.js';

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
  /** Sends a request to an address under /api. */
  request(path: string, init?: RequestInit): Promise<Response>;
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

  const module = await Test.createTestingModule({ imports: [AppModule.register(config)] })
    .overrideProvider(Clock)
    .useValue(clock)
    .compile();
  const nest = module.createNestApplication<NestExpressApplication>({ logger: false });
  setupApp(nest, config);
  await nest.listen(0, '127.0.0.1');
  const address = await nest.getUrl();

  return {
    nest,
    config,
    clock,
    request: (path, init) => fetch(`${address}/api${path}`, init),
  };
}

/** Starts the application once for a test file and empties the tables before each test. */
export function useTestApp(): () => TestApp {
  let app: TestApp | undefined;

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    app?.clock.reset();
    await emptyTables(current().nest.get(PrismaService));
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
