import { Injectable } from '@nestjs/common';

/** Every rule that depends on time uses this, so that tests can move the time. */
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}
