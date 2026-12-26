import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import ipaddr from 'ipaddr.js';
import { AppError } from '../common/app-error.js';
import { Clock } from '../common/clock.js';
import { CONFIG, type ServerConfig } from '../config/config.js';

const MINUTE = 60 * 1000;
const FIRST_DELAY_SECONDS = 5;

export type Limits = Pick<
  ServerConfig,
  | 'LOGIN_LIMIT_EMAIL'
  | 'LOGIN_LIMIT_ADDRESS'
  | 'LOGIN_LIMIT_MINUTES'
  | 'LOGIN_DELAY_SECONDS'
  | 'LINK_LIMIT_EMAIL'
  | 'LINK_LIMIT_ADDRESS'
  | 'EMAIL_CHANGE_LIMIT'
  | 'LINK_LIMIT_MINUTES'
  | 'ADDRESS_BLOCK_MINUTES'
>;

/**
 * Slows down guessing of passwords and sending of many emails. The counters are in memory, so they
 * work for one running server and start from zero after a restart.
 */
@Injectable()
export class AttemptLimiter implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AttemptLimiter.name);
  private readonly loginsByEmail: RecentTimes;
  private readonly loginsByAddress: RecentTimes;
  private readonly linksByEmail: RecentTimes;
  private readonly linksByAddress: RecentTimes;
  private readonly emailChanges: RecentTimes;
  /** When the block of each address ends, separately for logins and links. */
  private readonly blockedUntil = new Map<string, number>();
  private cleaning?: NodeJS.Timeout;

  constructor(
    private readonly clock: Clock,
    @Inject(CONFIG) private readonly limits: Limits,
  ) {
    this.loginsByEmail = new RecentTimes(limits.LOGIN_LIMIT_MINUTES * MINUTE);
    this.loginsByAddress = new RecentTimes(limits.LOGIN_LIMIT_MINUTES * MINUTE);
    this.linksByEmail = new RecentTimes(limits.LINK_LIMIT_MINUTES * MINUTE);
    this.linksByAddress = new RecentTimes(limits.LINK_LIMIT_MINUTES * MINUTE);
    this.emailChanges = new RecentTimes(limits.LINK_LIMIT_MINUTES * MINUTE);
  }

  onModuleInit(): void {
    this.cleaning = setInterval(() => this.removeOld(), MINUTE).unref();
  }

  onModuleDestroy(): void {
    clearInterval(this.cleaning);
  }

  /**
   * Counts an attempt to log in as a failure before the password is checked, so many attempts sent
   * at once cannot pass the limit. Call `succeeded` if the password was right.
   */
  countLogin(email: string, address: string | undefined): { succeeded: () => void } {
    const now = this.clock.now().getTime();
    const network = networkOf(address);

    this.refuseBlocked('login', network, now);
    this.refuseDelayed(email, now);
    this.countAddress('login', network, now);
    this.loginsByEmail.add(email, now);

    return {
      succeeded: () => {
        this.loginsByEmail.clear(email);
        this.loginsByAddress.remove(network, now);
      },
    };
  }

  /**
   * Counts a request for an activation or password reset link. False means that this email has had
   * enough links. The answer to the user must stay the same, only without sending the email.
   */
  countLink(email: string, address: string | undefined): boolean {
    const now = this.clock.now().getTime();
    const network = networkOf(address);

    this.refuseBlocked('link', network, now);
    this.countAddress('link', network, now);

    if (this.linksByEmail.get(email, now).length >= this.limits.LINK_LIMIT_EMAIL) {
      return false;
    }
    this.linksByEmail.add(email, now);
    return true;
  }

  /** Counts a request to change the email address of an account. */
  countEmailChange(userId: string): void {
    const now = this.clock.now().getTime();
    const times = this.emailChanges.get(userId, now);

    const oldest = times[0];
    if (oldest !== undefined && times.length >= this.limits.EMAIL_CHANGE_LIMIT) {
      refuse(oldest + this.emailChanges.keptFor, now);
    }
    this.emailChanges.add(userId, now);
  }

  /** For tests. */
  reset(): void {
    this.blockedUntil.clear();
    for (const times of this.all()) {
      times.clearAll();
    }
  }

  /** Runs every minute, so that old counters do not fill the memory. */
  removeOld(): void {
    const now = this.clock.now().getTime();
    for (const [key, until] of this.blockedUntil) {
      if (until <= now) {
        this.blockedUntil.delete(key);
      }
    }
    for (const times of this.all()) {
      times.removeOld(now);
    }
  }

  /** The number of counters in memory. */
  get size(): number {
    return this.all().reduce((sum, times) => sum + times.size, this.blockedUntil.size);
  }

  private all(): RecentTimes[] {
    return [
      this.loginsByEmail,
      this.loginsByAddress,
      this.linksByEmail,
      this.linksByAddress,
      this.emailChanges,
    ];
  }

  private refuseBlocked(action: 'login' | 'link', network: string, now: number): void {
    const until = this.blockedUntil.get(`${action} ${network}`);
    if (until !== undefined && until > now) {
      refuse(until, now);
    }
  }

  private refuseDelayed(email: string, now: number): void {
    const times = this.loginsByEmail.get(email, now);
    const last = times.at(-1);
    const tooMany = times.length - this.limits.LOGIN_LIMIT_EMAIL;
    if (last === undefined || tooMany < 0) {
      return;
    }

    // 5, 10, 20, 40 seconds and so on
    const delay = Math.min(FIRST_DELAY_SECONDS * 2 ** tooMany, this.limits.LOGIN_DELAY_SECONDS);
    if (last + delay * 1000 > now) {
      refuse(last + delay * 1000, now);
    }
  }

  private countAddress(action: 'login' | 'link', network: string, now: number): void {
    const [times, limit] =
      action === 'login'
        ? [this.loginsByAddress, this.limits.LOGIN_LIMIT_ADDRESS]
        : [this.linksByAddress, this.limits.LINK_LIMIT_ADDRESS];

    if (times.get(network, now).length >= limit) {
      const until = now + this.limits.ADDRESS_BLOCK_MINUTES * MINUTE;
      this.blockedUntil.set(`${action} ${network}`, until);
      times.clear(network); // the count starts from zero after the block
      this.logger.warn(
        `Too many attempts (${action}) from ${network}. ` +
          `Blocked for ${this.limits.ADDRESS_BLOCK_MINUTES} minutes.`,
      );
      refuse(until, now);
    }
    times.add(network, now);
  }
}

function refuse(until: number, now: number): never {
  throw new AppError('TOO_MANY_ATTEMPTS', { retryAfterSeconds: Math.ceil((until - now) / 1000) });
}

/** IPv6 addresses are counted by their first 64 bits, because one device can have many. */
function networkOf(address: string | undefined): string {
  if (!address || !ipaddr.isValid(address)) {
    return 'unknown';
  }
  const parsed = ipaddr.process(address); // also turns ::ffff:10.0.0.1 into 10.0.0.1
  return parsed instanceof ipaddr.IPv6
    ? `${parsed.parts
        .slice(0, 4)
        .map((part) => part.toString(16))
        .join(':')}::/64`
    : parsed.toString();
}

/** When something happened, for each email or address. Forgets everything older than `keptFor`. */
class RecentTimes {
  private readonly times = new Map<string, number[]>();

  constructor(readonly keptFor: number) {}

  get size(): number {
    return this.times.size;
  }

  get(key: string, now: number): readonly number[] {
    const recent = (this.times.get(key) ?? []).filter((time) => time + this.keptFor > now);
    if (recent.length > 0) {
      this.times.set(key, recent);
    } else {
      this.times.delete(key);
    }
    return recent;
  }

  add(key: string, time: number): void {
    this.times.set(key, [...(this.times.get(key) ?? []), time]);
  }

  /** Removes one entry with that time. */
  remove(key: string, time: number): void {
    const times = this.times.get(key) ?? [];
    const index = times.indexOf(time);
    if (index !== -1) {
      this.times.set(key, times.toSpliced(index, 1));
    }
  }

  clear(key: string): void {
    this.times.delete(key);
  }

  clearAll(): void {
    this.times.clear();
  }

  removeOld(now: number): void {
    for (const key of [...this.times.keys()]) {
      this.get(key, now);
    }
  }
}
