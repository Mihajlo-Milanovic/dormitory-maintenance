import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../common/app-error.js';
import { ACCESS_RULE, type AccessRule } from './access.decorator.js';

/** Runs before every endpoint. */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const rule = this.reflector.getAllAndOverride<AccessRule | undefined>(ACCESS_RULE, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (rule === undefined) {
      throw new AppError('FORBIDDEN');
    }
    if (rule === 'public') {
      return true;
    }
    // There is no login yet, so nobody can pass the other rules.
    throw new AppError('NOT_LOGGED_IN');
  }
}
