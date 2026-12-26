import { canAdd, type Account, type AccountResult } from '@dormitory/shared';
import { Injectable, Logger } from '@nestjs/common';
import { EmailTokenService } from '../auth/email-token.service.js';
import { SessionService } from '../auth/session.service.js';
import { AppError } from '../common/app-error.js';
import { Clock } from '../common/clock.js';
import type { Prisma, User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AccountsService } from './accounts.service.js';
import { lockManaged } from './managed-accounts.js';

@Injectable()
export class DeactivationService {
  private readonly logger = new Logger(DeactivationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly tokens: EmailTokenService,
    private readonly sessions: SessionService,
    private readonly accounts: AccountsService,
  ) {}

  async deactivate(caller: User, id: string): Promise<Account> {
    if (caller.id === id && caller.role === 'admin') {
      throw new AppError('CANNOT_DEACTIVATE_SELF');
    }

    const changed = await this.prisma.$transaction(async (tx) => {
      if (caller.role === 'admin') {
        await lockAdministrators(tx, caller);
      }
      const user = await lockManaged(tx, caller, id);
      if (user.deactivatedAt) {
        return false;
      }
      await tx.user.update({ where: { id }, data: { deactivatedAt: this.clock.now() } });
      await this.tokens.invalidateAll(tx, id);
      await this.sessions.endAll(tx, id);
      return true;
    });

    if (changed) {
      this.logger.log(`Account ${id} was deactivated by ${caller.id}.`);
    }
    return this.accounts.get(caller, id);
  }

  async reactivate(caller: User, id: string): Promise<AccountResult> {
    const { user, link, changed } = await this.prisma.$transaction(async (tx) => {
      const before = await lockManaged(tx, caller, id);
      if (!canAdd(caller.role, before.role)) {
        throw new AppError('FORBIDDEN');
      }
      if (!before.deactivatedAt) {
        return { user: before, link: undefined, changed: false };
      }
      const user = await tx.user.update({ where: { id }, data: { deactivatedAt: null } });
      // Deactivation ended the earlier link.
      const link = user.activatedAt ? undefined : await this.tokens.create(tx, id, 'activation');
      return { user, link, changed: true };
    });

    if (changed) {
      this.logger.log(`Account ${id} was reactivated by ${caller.id}.`);
    }
    return this.accounts.sendLink(caller, user, link);
  }
}

/**
 * Administrators are deactivated one after the other. Otherwise two of them could deactivate each
 * other at the same moment, and nobody would be left. The order prevents two requests from waiting
 * for each other.
 */
async function lockAdministrators(tx: Prisma.TransactionClient, caller: User): Promise<void> {
  await tx.$queryRaw`SELECT 1 FROM "User" WHERE role = 'admin' ORDER BY id FOR UPDATE`;
  const { deactivatedAt } = await tx.user.findUniqueOrThrow({ where: { id: caller.id } });
  if (deactivatedAt) {
    throw new AppError('NOT_LOGGED_IN');
  }
}
