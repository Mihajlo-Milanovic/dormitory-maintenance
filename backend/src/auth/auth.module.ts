import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { MailModule } from '../mail/mail.module.js';
import { AccessGuard } from './access.guard.js';
import { AttemptLimiter } from './attempt-limiter.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { EmailChangeService } from './email-change.service.js';
import { EmailTokenService } from './email-token.service.js';
import { OriginGuard } from './origin.guard.js';
import { PasswordResetService } from './password-reset.service.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

@Module({
  imports: [MailModule],
  controllers: [AuthController],
  providers: [
    AttemptLimiter,
    AuthService,
    EmailChangeService,
    EmailTokenService,
    PasswordResetService,
    PasswordService,
    SessionService,
    // Both run before every endpoint of the application, in this order.
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
  ],
  exports: [EmailChangeService, EmailTokenService, SessionService],
})
export class AuthModule {}
