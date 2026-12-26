import {
  activateSchema,
  activationLinkSchema,
  emailChangeConfirmSchema,
  loginSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
  type ActivateRequest,
  type ActivationLinkRequest,
  type EmailChangeConfirm,
  type LoginRequest,
  type Me,
  type PasswordReset,
  type PasswordResetRequest,
} from '@dormitory/shared';
import { Body, Controller, HttpCode, Ip, Post, Req, Res } from '@nestjs/common';
import type { Response } from 'express';
import { toMe } from './to-me.js';
import type { User } from '../generated/prisma/client.js';
import { Access } from './access.decorator.js';
import type { RequestWithUser } from './access.guard.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './current-user.decorator.js';
import { EmailChangeService } from './email-change.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { SESSION_COOKIE, SessionService } from './session.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
    private readonly emailChange: EmailChangeService,
    private readonly sessions: SessionService,
  ) {}

  @Post('login')
  @HttpCode(200)
  @Access('public')
  async login(
    @Body({ schema: loginSchema }) body: LoginRequest,
    @Ip() address: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Me> {
    const { user, token } = await this.auth.login(body, address);
    this.sessions.sendCookie(response, token);
    return toMe(user);
  }

  @Post('logout')
  @HttpCode(204)
  @Access('logged-in')
  async logout(
    @CurrentUser() user: User,
    @Req() request: RequestWithUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessions.end(user.id, String(request.cookies[SESSION_COOKIE]));
    this.sessions.clearCookie(response);
  }

  @Post('activate')
  @HttpCode(204)
  @Access('public')
  async activate(@Body({ schema: activateSchema }) body: ActivateRequest): Promise<void> {
    await this.auth.activate(body);
  }

  @Post('activation-link')
  @HttpCode(204)
  @Access('public')
  requestActivationLink(
    @Body({ schema: activationLinkSchema }) { email }: ActivationLinkRequest,
    @Ip() address: string | undefined,
  ): void {
    this.auth.requestActivationLink(email, address);
  }

  @Post('password-reset/request')
  @HttpCode(204)
  @Access('public')
  requestPasswordReset(
    @Body({ schema: passwordResetRequestSchema }) { email }: PasswordResetRequest,
    @Ip() address: string | undefined,
  ): void {
    this.passwordReset.request(email, address);
  }

  @Post('password-reset/confirm')
  @HttpCode(204)
  @Access('public')
  async confirmPasswordReset(
    @Body({ schema: passwordResetSchema }) body: PasswordReset,
  ): Promise<void> {
    await this.passwordReset.confirm(body);
  }

  /** Public, because the link is often opened on another device. */
  @Post('email-change/confirm')
  @HttpCode(204)
  @Access('public')
  async confirmEmailChange(
    @Body({ schema: emailChangeConfirmSchema }) body: EmailChangeConfirm,
    @Ip() address: string | undefined,
  ): Promise<void> {
    await this.emailChange.confirm(body, address);
  }
}
