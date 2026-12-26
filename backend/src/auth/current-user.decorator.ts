import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { User } from '../generated/prisma/client.js';
import type { RequestWithUser } from './access.guard.js';

/** The logged-in user. Works only on endpoints that are not public. */
export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext): User => {
  const { user } = context.switchToHttp().getRequest<RequestWithUser>();
  if (!user) {
    throw new Error('CurrentUser is used on a public endpoint.');
  }
  return user;
});
