import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { AppError } from '../common/app-error.js';
import { CONFIG, type ServerConfig } from '../config/config.js';

const READING_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/** Stops other websites from sending requests in the name of a logged-in user. */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(CONFIG) private readonly config: Pick<ServerConfig, 'APP_URL'>) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (
      !READING_METHODS.includes(request.method) &&
      request.headers.origin !== this.config.APP_URL
    ) {
      throw new AppError('INVALID_ORIGIN');
    }
    return true;
  }
}
