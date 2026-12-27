import {
  MANAGED_ROLES,
  type Account,
  type AccountList,
  type AccountQuery,
  type AccountResult,
  type CreateAccount,
  type UpdateAccount,
} from '@dormitory/shared';
import { Injectable, Logger } from '@nestjs/common';
import { activationMail } from '../auth/activation-mail.js';
import { EmailTokenService, type CreatedLink } from '../auth/email-token.service.js';
import { AppError } from '../common/app-error.js';
import { isUniqueViolation } from '../common/unique-violation.js';
import type { Prisma, User } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RoomAssignmentsService } from '../rooms/room-assignments.service.js';
import { AccountCreator } from './account-creator.js';
import { lockManaged, managedBy } from './managed-accounts.js';
import { ACCOUNT_DETAILS, toAccount, WITH_STATUS, WITH_UNSENT_EMAIL } from './to-account.js';

/** Accounts of others. The caller is whoever sent the request. */
@Injectable()
export class AccountsService {
  private readonly logger = new Logger(AccountsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly creator: AccountCreator,
    private readonly tokens: EmailTokenService,
    private readonly assignments: RoomAssignmentsService,
    private readonly mail: MailService,
  ) {}

  async list(caller: User, query: AccountQuery): Promise<AccountList> {
    const where = { AND: [managedBy(caller), ...filters(query)] };
    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        include: ACCOUNT_DETAILS,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items: users.map(toAccount), total };
  }

  async get(caller: User, id: string): Promise<Account> {
    const user = await this.prisma.user.findFirst({
      where: { AND: [{ id }, managedBy(caller)] },
      include: ACCOUNT_DETAILS,
    });
    if (!user) {
      throw new AppError('NOT_FOUND');
    }
    return toAccount(user);
  }

  async create(caller: User, data: CreateAccount): Promise<AccountResult> {
    if (!MANAGED_ROLES[caller.role].includes(data.role)) {
      throw new AppError('FORBIDDEN');
    }
    const { user, link } = await this.prisma.$transaction((tx) => this.creator.create(tx, data));
    this.logger.log(`Account ${user.id} was created by ${caller.id}.`);
    return this.sendLink(caller, user, link);
  }

  /** Only for students. The answer for everyone else is that the account does not exist. */
  async move(caller: User, id: string, roomId: string): Promise<Account> {
    await this.prisma.$transaction(async (tx) => {
      const { role } = await lockManaged(tx, caller, id);
      if (role !== 'student') {
        throw new AppError('NOT_FOUND');
      }
      await this.assignments.move(tx, id, roomId);
    });
    return this.get(caller, id);
  }

  async update(caller: User, id: string, data: UpdateAccount): Promise<AccountResult> {
    const { specializations, ...fields } = data;

    const { user, link, corrected } = await this.prisma.$transaction(async (tx) => {
      const before = await lockManaged(tx, caller, id);
      if (specializations && before.role !== 'janitor') {
        throw new AppError('VALIDATION_FAILED', [
          { field: 'specializations', code: 'INVALID_VALUE' },
        ]);
      }
      const corrected = fields.email !== undefined && fields.email !== before.email;
      if (corrected && before.activatedAt) {
        throw new AppError('ACCOUNT_ALREADY_ACTIVATED');
      }

      const user = await save(tx, id, {
        ...fields,
        ...(specializations && {
          specializations: {
            deleteMany: {},
            create: specializations.map((category) => ({ category })),
          },
        }),
      });
      if (corrected) {
        await this.tokens.invalidateAll(tx, id);
      }
      // A deactivated account gets its link when it is reactivated.
      const link =
        corrected && !user.deactivatedAt
          ? await this.tokens.create(tx, id, 'activation')
          : undefined;
      return { user, link, corrected };
    });

    if (corrected) {
      this.logger.log(`The email of account ${id} was corrected by ${caller.id}.`);
    }
    return this.sendLink(caller, user, link);
  }

  /** Sends an activation link, if there is one. Everything is already saved, so it can fail. */
  async sendLink(caller: User, user: User, link: CreatedLink | undefined): Promise<AccountResult> {
    const emailSent = link ? await this.mail.sendNow(activationMail(user, link)) : null;
    return { account: await this.get(caller, user.id), emailSent };
  }
}

function filters({ search, role, status, emailNotSent }: AccountQuery): Prisma.UserWhereInput[] {
  const words = search?.split(/\s+/).filter(Boolean) ?? [];
  return [
    ...words.map((word) => {
      const text = { contains: word, mode: 'insensitive' } as const;
      return { OR: [{ firstName: text }, { lastName: text }, { email: text }] };
    }),
    // Added to the filter by group, so another role finds nothing.
    ...(role ? [{ role }] : []),
    ...(status ? [WITH_STATUS[status]] : []),
    ...(emailNotSent === undefined
      ? []
      : [emailNotSent ? WITH_UNSENT_EMAIL : { NOT: WITH_UNSENT_EMAIL }]),
  ];
}

async function save(
  tx: Prisma.TransactionClient,
  id: string,
  data: Prisma.UserUpdateInput,
): Promise<User> {
  try {
    return await tx.user.update({ where: { id }, data });
  } catch (error) {
    throw isUniqueViolation(error) ? new AppError('EMAIL_IN_USE') : error;
  }
}
