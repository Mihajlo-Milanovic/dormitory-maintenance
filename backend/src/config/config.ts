import { z } from '@dormitory/shared';

const positive = (defaultValue: number) => z.coerce.number().int().min(1).default(defaultValue);

/** An address without a path, such as https://dorm.example. */
const origin = z.url({ protocol: /^https?$/ }).refine((value) => {
  const url = new URL(value);
  return url.pathname === '/' && !url.search && !url.hash && !url.username;
});

const commandSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  APP_URL: origin.transform((value) => new URL(value).origin),
});

const serverSchema = commandSchema.extend({
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  TRUSTED_PROXY: z.union([z.ipv4(), z.ipv6()]).optional(),

  SMTP_HOST: z.string(),
  // Text first, because a missing value would otherwise be converted and reported as wrong.
  SMTP_PORT: z.string().pipe(z.coerce.number<string>().int().min(1).max(65535)),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string(),

  LOGIN_LIMIT_EMAIL: positive(5),
  LOGIN_LIMIT_ADDRESS: positive(300),
  LOGIN_LIMIT_MINUTES: positive(15),
  LOGIN_DELAY_SECONDS: positive(60),
  LINK_LIMIT_EMAIL: positive(3),
  LINK_LIMIT_ADDRESS: positive(100),
  EMAIL_CHANGE_LIMIT: positive(3),
  LINK_LIMIT_MINUTES: positive(60),
  ADDRESS_BLOCK_MINUTES: positive(5),

  REPORT_LIMIT_DAY: positive(30),
});

/** Settings for commands. They work before email is set up. */
export type CommandConfig = z.infer<typeof commandSchema>;

/** Settings for the server. */
export type ServerConfig = z.infer<typeof serverSchema>;

/** Injects the settings of the server. */
export const CONFIG = Symbol('CONFIG');

type Environment = Record<string, string | undefined>;

export function readCommandConfig(env: Environment): CommandConfig {
  return read(commandSchema, env);
}

export function readServerConfig(env: Environment): ServerConfig {
  return read(serverSchema, env);
}

function read<Config extends CommandConfig>(schema: z.ZodType<Config>, env: Environment): Config {
  // An empty line in .env means that the setting is not used.
  const filled = Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''));
  const result = schema.safeParse(filled);

  // Only names are listed. Values can contain passwords.
  const problems = result.success
    ? []
    : result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  if (
    result.success &&
    result.data.NODE_ENV === 'production' &&
    !result.data.APP_URL.startsWith('https://')
  ) {
    problems.push('APP_URL: must start with https:// in production');
  }

  if (!result.success || problems.length > 0) {
    throw new Error(`Wrong settings. Compare .env with .env.example.\n${problems.join('\n')}`);
  }
  return result.data;
}
