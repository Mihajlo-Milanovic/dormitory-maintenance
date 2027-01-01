import type { Account, AccountResult, Role } from '@dormitory/shared';
import { Injectable, Logger } from '@nestjs/common';
import { EmailTokenService } from '../auth/email-token.service.js';
import { SessionService } from '../auth/session.service.js';
import { AppError } from '../common/app-error.js';
import { Clock } from '../common/clock.js';
import type { Prisma, User } from '../generated/prisma/client.js';
import { JobHandoverService } from '../maintenance/job-handover.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RoomAssignmentsService } from '../rooms/room-assignments.service.js';
import { AccountsService } from './accounts.service.js';
import { lockManaged } from './managed-accounts.js';

/** Handing over many jobs takes longer than the usual limit for a transaction. */
const TIMEOUT_MS = 30_000;

@Injectable()
export class DeactivationService {
  private readonly logger = new Logger(DeactivationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly tokens: EmailTokenService,
    private readonly sessions: SessionService,
    private readonly assignments: RoomAssignmentsService,
    private readonly jobs: JobHandoverService,
    private readonly accounts: AccountsService,
  ) {}

  async deactivate(caller: User, id: string): Promise<Account> {
    if (caller.id === id && caller.role === 'admin') {
      throw new AppError('CANNOT_DEACTIVATE_SELF');
    }

    const notify = await this.prisma.$transaction(
      async (tx) => {
        if (caller.role === 'admin') {
          await lockAdministrators(tx, caller);
        }
        if (caller.role === 'janitor_supervisor') {
          await this.jobs.lockJanitors(tx);
        }
        const user = await lockManaged(tx, caller, id);
        if (user.deactivatedAt) {
          return undefined;
        }
        await tx.user.update({ where: { id }, data: { deactivatedAt: this.clock.now() } });
        await this.tokens.invalidateAll(tx, id);
        await this.sessions.endAll(tx, id);
        await this.assignments.close(tx, id);
        // Last, so that the janitor is no longer among those who can get a job.
        return this.jobs.handOver(tx, id, caller);
      },
      { timeout: TIMEOUT_MS },
    );

    if (notify) {
      this.logger.log(`Account ${id} was deactivated by ${caller.id}.`);
      await notify();
    }
    return this.accounts.get(caller, id);
  }

  /** A student needs a room, because the bed was given up. */
  async reactivate(caller: User, id: string, roomId?: string): Promise<AccountResult> {
    const { user, link, changed } = await this.prisma.$transaction(async (tx) => {
      const before = await lockManaged(tx, caller, id);
      checkRoom(before.role, roomId);
      if (!before.deactivatedAt) {
        return { user: before, link: undefined, changed: false };
      }
      const user = await tx.user.update({ where: { id }, data: { deactivatedAt: null } });
      if (roomId) {
        await this.assignments.assign(tx, id, roomId);
      }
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

function checkRoom(role: Role, roomId: string | undefined): void {
  const needed = role === 'student';
  if (needed !== (roomId !== undefined)) {
    const code = needed ? 'REQUIRED' : 'INVALID_VALUE';
    throw new AppError('VALIDATION_FAILED', [{ field: 'roomId', code }]);
  }
}

/**
 * Administrators are deactivated one after the other. Otherwise two of them could deactivate each
 * other at the same moment, and nobody would be left. The order prevents two requests from waiting
 * for each other.
 */
async function lockAdministrators(tx: Prisma.TransactionClient, caller: User): Promise<void> {
  await tx.$queryRaw`SELECT 1 FROM "User" WHERE role = 'admin' ORDER BY id FOR NO KEY UPDATE`;
  const { deactivatedAt } = await tx.user.findUniqueOrThrow({ where: { id: caller.id } });
  if (deactivatedAt) {
    throw new AppError('NOT_LOGGED_IN');
  }
}
