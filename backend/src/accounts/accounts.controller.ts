import {
  accountQuerySchema,
  createAccountSchema,
  IMPORT_MAX_BYTES,
  MANAGER_ROLES,
  moveStudentSchema,
  reactivateSchema,
  updateAccountSchema,
  type Account,
  type AccountList,
  type AccountQuery,
  type AccountResult,
  type CreateAccount,
  type ImportResult,
  type MoveStudent,
  type Reactivate,
  type UpdateAccount,
} from '@dormitory/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Access } from '../auth/access.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { AppError } from '../common/app-error.js';
import { IdPipe } from '../common/id.pipe.js';
import type { User } from '../generated/prisma/client.js';
import { AccountsService } from './accounts.service.js';
import { DeactivationService } from './deactivation.service.js';
import { ImportService } from './import/import.service.js';
import { TooLargeFilter } from './import/too-large.filter.js';

/** The role is checked here, and the group of the managed account in the services. */
@Controller('accounts')
@Access(MANAGER_ROLES)
export class AccountsController {
  constructor(
    private readonly accounts: AccountsService,
    private readonly deactivation: DeactivationService,
    private readonly imports: ImportService,
  ) {}

  @Get()
  list(
    @CurrentUser() caller: User,
    @Query({ schema: accountQuerySchema }) query: AccountQuery,
  ): Promise<AccountList> {
    return this.accounts.list(caller, query);
  }

  @Get(':id')
  get(@CurrentUser() caller: User, @Param('id', IdPipe) id: string): Promise<Account> {
    return this.accounts.get(caller, id);
  }

  @Post()
  create(
    @CurrentUser() caller: User,
    @Body({ schema: createAccountSchema }) data: CreateAccount,
  ): Promise<AccountResult> {
    return this.accounts.create(caller, data);
  }

  /** The file is kept in memory and never written to the disk. */
  @Post('import')
  @Access(['dorm_manager'])
  @UseFilters(TooLargeFilter)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: IMPORT_MAX_BYTES } }))
  import(
    @CurrentUser() caller: User,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ): Promise<ImportResult> {
    if (!file) {
      throw new AppError('VALIDATION_FAILED', [{ field: 'file', code: 'REQUIRED' }]);
    }
    return this.imports.import(caller, file.buffer);
  }

  @Patch(':id')
  update(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: updateAccountSchema }) data: UpdateAccount,
  ): Promise<AccountResult> {
    return this.accounts.update(caller, id, data);
  }

  @Post(':id/deactivate')
  @HttpCode(200)
  deactivate(@CurrentUser() caller: User, @Param('id', IdPipe) id: string): Promise<Account> {
    return this.deactivation.deactivate(caller, id);
  }

  @Post(':id/reactivate')
  @HttpCode(200)
  reactivate(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: reactivateSchema }) { roomId }: Reactivate,
  ): Promise<AccountResult> {
    return this.deactivation.reactivate(caller, id, roomId);
  }

  @Post(':id/room')
  @HttpCode(200)
  @Access(['dorm_manager'])
  move(
    @CurrentUser() caller: User,
    @Param('id', IdPipe) id: string,
    @Body({ schema: moveStudentSchema }) { roomId }: MoveStudent,
  ): Promise<Account> {
    return this.accounts.move(caller, id, roomId);
  }
}
