import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';
import { readServerConfig } from './config/config.js';
import { loadEnv } from './config/load-env.js';

loadEnv();

try {
  const config = readServerConfig(process.env);
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(config));
  setupApp(app, config);
  app.enableShutdownHooks();
  await app.listen(config.PORT);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
