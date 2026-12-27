import { Catch, PayloadTooLargeException, type ArgumentsHost } from '@nestjs/common';
import type { ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { AppError } from '../../common/app-error.js';

/** The upload stops reading a file that is too large. The answer is like for any other bad file. */
@Catch(PayloadTooLargeException)
export class TooLargeFilter implements ExceptionFilter {
  catch(_: PayloadTooLargeException, host: ArgumentsHost): void {
    const error = new AppError('IMPORT_INVALID', [
      { row: null, column: null, code: 'FILE_TOO_LARGE' },
    ]);
    host.switchToHttp().getResponse<Response>().status(error.status).json(error.body);
  }
}
