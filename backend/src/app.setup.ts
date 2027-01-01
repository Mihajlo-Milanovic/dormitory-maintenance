import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { SessionService } from './auth/session.service.js';
import { ErrorFilter, toValidationError } from './common/error.filter.js';
import type { ServerConfig } from './config/config.js';
import { LiveAdapter } from './notifications/live.adapter.js';

/** Settings of the web server. The API tests use them too. */
export function setupApp(app: NestExpressApplication, config: ServerConfig): void {
  app.disable('x-powered-by');
  // Without a proxy, a forwarded header could be faked by anyone, so it is ignored.
  app.set('trust proxy', config.TRUSTED_PROXY ?? false);
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(new StandardSchemaValidationPipe({ exceptionFactory: toValidationError }));
  app.useGlobalFilters(new ErrorFilter());
  app.useWebSocketAdapter(new LiveAdapter(app, app.get(SessionService), config));
}
