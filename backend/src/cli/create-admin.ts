import { emailSchema, nameSchema, z } from '@dormitory/shared';
import { parseArgs } from 'node:util';
import { AccountCreator, type NewAccount } from '../accounts/account-creator.js';
import { EmailTokenService, type CreatedLink } from '../auth/email-token.service.js';
import { AppError } from '../common/app-error.js';
import { Clock } from '../common/clock.js';
import { lockUser } from '../common/user-lock.js';
import { readCommandConfig } from '../config/config.js';
import { loadEnv } from '../config/load-env.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RoomAssignmentsService } from '../rooms/room-assignments.service.js';

const USAGE =
  'npm run create-admin -w backend -- --first-name <name> --last-name <name> --email <email>';

const argumentsSchema = z.object({
  'first-name': nameSchema,
  'last-name': nameSchema,
  email: emailSchema,
});

/**
 * Creates an administrator and prints the activation link. It sends no email, so it also works
 * before email is set up. Returns the exit code.
 */
export async function createAdmin(
  args: string[],
  env: Record<string, string | undefined>,
  print: (line: string) => void,
): Promise<number> {
  const account = readArguments(args, print);
  if (!account) {
    return 1;
  }

  const config = readCommandConfig(env);
  const clock = new Clock();
  const tokens = new EmailTokenService(clock, config);
  const creator = new AccountCreator(tokens, new RoomAssignmentsService(clock));
  const prisma = new PrismaService(config);
  try {
    const link = await prisma.$transaction(async (tx) => {
      const created = await createOrRenew(tx, account, creator, tokens);
      // Printing the link counts as sending it.
      await tx.emailToken.update({ where: { id: created.id }, data: { sentAt: clock.now() } });
      return created;
    });
    print(`Open this link within 72 hours to activate the account of ${account.email}:`);
    print(link.url);
    return 0;
  } catch (error) {
    if (error instanceof AppError && error.code === 'EMAIL_IN_USE') {
      print(`Nothing was changed. Another account already uses ${account.email}.`);
      return 1;
    }
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

async function createOrRenew(
  tx: Prisma.TransactionClient,
  account: NewAccount,
  creator: AccountCreator,
  tokens: EmailTokenService,
): Promise<CreatedLink> {
  const existing = await tx.user.findUnique({ where: { email: account.email } });
  if (!existing) {
    return (await creator.create(tx, account)).link;
  }

  const user = await lockUser(tx, existing.id);
  if (user.role !== 'admin' || user.activatedAt || user.deactivatedAt) {
    throw new AppError('EMAIL_IN_USE');
  }
  return tokens.create(tx, user.id, 'activation');
}

function readArguments(args: string[], print: (line: string) => void): NewAccount | undefined {
  let values: unknown;
  try {
    const option = { type: 'string' } as const;
    values = parseArgs({
      args,
      options: { 'first-name': option, 'last-name': option, email: option },
    }).values;
  } catch (error) {
    print(error instanceof Error ? error.message : String(error));
    print(`Usage: ${USAGE}`);
    return undefined;
  }

  const result = argumentsSchema.safeParse(values);
  if (!result.success) {
    for (const issue of result.error.issues) {
      print(`--${issue.path.join('.')}: ${issue.message}`);
    }
    print(`Usage: ${USAGE}`);
    return undefined;
  }
  const { 'first-name': firstName, 'last-name': lastName, email } = result.data;
  return { firstName, lastName, email, role: 'admin' };
}

if (import.meta.main) {
  try {
    loadEnv();
    process.exitCode = await createAdmin(process.argv.slice(2), process.env, (line) =>
      console.log(line),
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
