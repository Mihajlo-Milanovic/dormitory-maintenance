import type { Category, Role } from '@dormitory/shared';
import { Injectable } from '@nestjs/common';
import { EmailTokenService, type CreatedLink } from '../auth/email-token.service.js';
import { AppError } from '../common/app-error.js';
import { isUniqueViolation } from '../common/unique-violation.js';
import type { Prisma, User } from '../generated/prisma/client.js';
import { RoomAssignmentsService } from '../rooms/room-assignments.service.js';

export interface NewAccount {
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  /** Only for janitors. */
  specializations?: readonly Category[];
  /** Only for students. */
  roomId?: string;
}

/** Saves an account together with its activation link. Sending the link is up to the caller. */
@Injectable()
export class AccountCreator {
  constructor(
    private readonly tokens: EmailTokenService,
    private readonly assignments: RoomAssignmentsService,
  ) {}

  async create(
    tx: Prisma.TransactionClient,
    account: NewAccount,
  ): Promise<{ user: User; link: CreatedLink }> {
    const { roomId, ...data } = account;
    if (roomId) {
      // Before the account is saved. An import does the same, so the two cannot block each other.
      await this.assignments.lockFree(tx, roomId);
    }
    const user = await this.save(tx, data);
    if (roomId) {
      await this.assignments.assign(tx, user.id, roomId);
    }
    return { user, link: await this.tokens.create(tx, user.id, 'activation') };
  }

  private async save(
    tx: Prisma.TransactionClient,
    account: Omit<NewAccount, 'roomId'>,
  ): Promise<User> {
    const { specializations = [], ...data } = account;
    try {
      return await tx.user.create({
        data: {
          ...data,
          specializations: { create: specializations.map((category) => ({ category })) },
        },
      });
    } catch (error) {
      // The email is the only unique value here.
      if (isUniqueViolation(error)) {
        throw new AppError('EMAIL_IN_USE');
      }
      throw error;
    }
  }
}
