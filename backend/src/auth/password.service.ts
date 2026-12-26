import { Injectable } from '@nestjs/common';
import { argon2id, hash, verify, type HashOptions } from 'argon2';
import { randomToken } from './random-token.js';

const OPTIONS: HashOptions = { type: argon2id, memoryCost: 19 * 1024, timeCost: 2, parallelism: 1 };

@Injectable()
export class PasswordService {
  private unusedHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return hash(password, OPTIONS);
  }

  /**
   * Without a saved hash the answer is always false, but it takes about as long. Otherwise the
   * time would show whether an account exists.
   */
  async check(savedHash: string | null | undefined, password: string): Promise<boolean> {
    if (!savedHash) {
      this.unusedHash ??= this.hash(randomToken());
      await verify(await this.unusedHash, password);
      return false;
    }
    return verify(savedHash, password);
  }
}
