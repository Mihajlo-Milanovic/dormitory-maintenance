import type { Me } from '@dormitory/shared';
import { Controller, Get } from '@nestjs/common';
import { Access } from '../auth/access.decorator.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { User } from '../generated/prisma/client.js';
import { toMe } from '../auth/to-me.js';

@Controller('me')
@Access('logged-in')
export class MeController {
  @Get()
  read(@CurrentUser() user: User): Me {
    return toMe(user);
  }
}
