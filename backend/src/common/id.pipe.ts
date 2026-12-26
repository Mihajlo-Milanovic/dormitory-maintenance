import { z } from '@dormitory/shared';
import { Injectable, type PipeTransform } from '@nestjs/common';
import { AppError } from './app-error.js';

const idSchema = z.guid();

/** For an id in the address. Anything that is not a UUID cannot exist in the database. */
@Injectable()
export class IdPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    const result = idSchema.safeParse(value);
    if (!result.success) {
      throw new AppError('NOT_FOUND');
    }
    return result.data;
  }
}
