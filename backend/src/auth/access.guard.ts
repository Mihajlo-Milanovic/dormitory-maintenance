import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AppError } from '../common/app-error.js';
import type { User } from '../generated/prisma/client.js';
import { ACCESS_RULE, type AccessRule } from './access.decorator.js';
import { SESSION_COOKIE, SessionService } from './session.service.js';

export interface RequestWithUser extends Request {
  user?: User;
  cookies: Record<string, unknown>;
}

/** Runs before every endpoint. */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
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

    const user = await this.findUser(context);
    if (rule !== 'logged-in' && !rule.includes(user.role)) {
      throw new AppError('FORBIDDEN');
    }
    return true;
  }

  private async findUser(context: ExecutionContext): Promise<User> {
    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithUser>();

    const token = request.cookies[SESSION_COOKIE];
    const session = typeof token === 'string' ? await this.sessions.find(token) : undefined;
    if (typeof token !== 'string' || !session) {
      throw new AppError('NOT_LOGGED_IN');
    }

    if (session.renewed) {
      this.sessions.sendCookie(http.getResponse<Response>(), token);
    }
    request.user = session.user;
    return session.user;
  }
}
