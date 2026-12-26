import type { Category, Role } from '@dormitory/shared';
import { Injectable } from '@nestjs/common';
import { EmailTokenService, type CreatedLink } from '../auth/email-token.service.js';
import { AppError } from '../common/app-error.js';
import { isUniqueViolation } from '../common/unique-violation.js';
import type { Prisma, User } from '../generated/prisma/client.js';

export interface NewAccount {
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  /** Only for janitors. */
  specializations?: readonly Category[];
}

/** Saves an account together with its activation link. Sending the link is up to the caller. */
@Injectable()
export class AccountCreator {
  constructor(private readonly tokens: EmailTokenService) {}

  async create(
    tx: Prisma.TransactionClient,
    account: NewAccount,
  ): Promise<{ user: User; link: CreatedLink }> {
    const user = await this.save(tx, account);
    return { user, link: await this.tokens.create(tx, user.id, 'activation') };
  }

  private async save(tx: Prisma.TransactionClient, account: NewAccount): Promise<User> {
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
