import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import { ActivationTokenPurpose } from './activation-token-purpose.js';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private mailService: MailService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.active) {
      return null;
    }
    const isPasswordValid = await argon2.verify(user.passwordHash, pass);
    if (!isPasswordValid) {
      return null;
    }
    const { passwordHash: _passwordHash, ...result } = user;
    return result;
  }

  async login(user: { id: string; email: string; role: string; name: string }) {
    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload, {
      expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any,
    });

    const family = crypto.randomUUID();
    const refreshTokenString = crypto.randomBytes(40).toString('hex');
    const tokenHash = await argon2.hash(refreshTokenString);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        family,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken: `${family}.${refreshTokenString}`,
      user,
    };
  }

  async refreshTokens(rawRefreshToken: string) {
    if (!rawRefreshToken || !rawRefreshToken.includes('.')) {
      throw new UnauthorizedException('Invalid refresh token format');
    }
    const [family, tokenString] = rawRefreshToken.split('.');

    const storedTokens = await this.prisma.refreshToken.findMany({
      where: { family, revokedAt: null },
      include: { user: true },
    });

    if (storedTokens.length === 0) {
      await this.prisma.refreshToken.updateMany({
        where: { family },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Invalid or reused refresh token');
    }

    let validTokenRecord: any = null;
    for (const record of storedTokens) {
      const match = await argon2.verify(record.tokenHash, tokenString);
      if (match) {
        validTokenRecord = record;
        break;
      }
    }

    if (!validTokenRecord) {
      await this.prisma.refreshToken.updateMany({
        where: { family },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    if (new Date() > validTokenRecord.expiresAt) {
      throw new UnauthorizedException('Refresh token expired');
    }

    await this.prisma.refreshToken.update({
      where: { id: validTokenRecord.id },
      data: { revokedAt: new Date() },
    });

    const user = validTokenRecord.user;
    if (!user.active) {
      throw new UnauthorizedException('User is inactive');
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload, {
      expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as any,
    });

    const newRefreshTokenString = crypto.randomBytes(40).toString('hex');
    const newTokenHash = await argon2.hash(newRefreshTokenString);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: newTokenHash,
        family,
        expiresAt,
      },
    });

    const { passwordHash: _passwordHash, ...userResult } = user;

    return {
      accessToken,
      refreshToken: `${family}.${newRefreshTokenString}`,
      user: userResult,
    };
  }

  async logout(rawRefreshToken: string) {
    if (!rawRefreshToken || !rawRefreshToken.includes('.')) {
      return { success: true };
    }
    const [family, tokenString] = rawRefreshToken.split('.');
    const storedTokens = await this.prisma.refreshToken.findMany({
      where: { family, revokedAt: null },
    });

    for (const record of storedTokens) {
      const match = await argon2.verify(record.tokenHash, tokenString);
      if (match) {
        await this.prisma.refreshToken.update({
          where: { id: record.id },
          data: { revokedAt: new Date() },
        });
        break;
      }
    }

    return { success: true };
  }

  private async findValidToken(token: string, purpose: ActivationTokenPurpose) {
    const candidates = await this.prisma.activationToken.findMany({
      where: {
        type: purpose,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    for (const record of candidates) {
      if (await argon2.verify(record.tokenHash, token)) {
        return record;
      }
    }
    return null;
  }

  private async createEmailToken(
    userId: string,
    purpose: ActivationTokenPurpose,
    expiresInHours: number,
  ): Promise<string> {
    const tokenString = crypto.randomBytes(32).toString('hex');
    const tokenHash = await argon2.hash(tokenString);
    const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

    await this.prisma.activationToken.create({
      data: { userId, tokenHash, type: purpose, expiresAt },
    });

    return tokenString;
  }

  async activateAccount(token: string, newPassword: string) {
    const validRecord = await this.findValidToken(token, ActivationTokenPurpose.INVITE);
    if (!validRecord) {
      throw new BadRequestException('Invalid or expired activation token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: validRecord.userId },
      select: { activatedAt: true, email: true, name: true },
    });
    if (!user || user.activatedAt) {
      throw new BadRequestException('Invalid or expired activation token');
    }

    const passwordHash = await argon2.hash(newPassword);
    const activatedAt = new Date();

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: validRecord.userId },
        data: { passwordHash, activatedAt, active: true },
      }),
      this.prisma.activationToken.update({
        where: { id: validRecord.id },
        data: { usedAt: activatedAt },
      }),
      this.prisma.auditLog.create({
        data: {
          actorId: validRecord.userId,
          action: 'ACTIVATE_USER',
          targetUserId: validRecord.userId,
          newValue: JSON.stringify({ activatedAt: activatedAt.toISOString() }),
        },
      }),
    ]);

    return { message: 'Account successfully activated' };
  }

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true },
    });
    const genericMessage = 'If the email exists, reset instructions were sent';

    // Always do the same amount of work so the response cannot be used to
    // enumerate registered addresses.
    if (!user) {
      await argon2.hash(crypto.randomBytes(32).toString('hex'));
      return { message: genericMessage };
    }

    const token = await this.createEmailToken(
      user.id,
      ActivationTokenPurpose.PASSWORD_RESET,
      1,
    );
    try {
      await this.mailService.sendPasswordResetEmail(
        { email: user.email, name: user.name },
        token,
      );
    } catch {
      // Do not reveal whether the address exists or whether mail failed.
    }

    return { message: genericMessage };
  }

  async confirmPasswordReset(token: string, newPassword: string) {
    const validRecord = await this.findValidToken(
      token,
      ActivationTokenPurpose.PASSWORD_RESET,
    );
    if (!validRecord) {
      throw new BadRequestException('Invalid or expired password reset token');
    }

    const passwordHash = await argon2.hash(newPassword);
    const changedAt = new Date();

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: validRecord.userId },
        data: { passwordHash },
      }),
      this.prisma.activationToken.update({
        where: { id: validRecord.id },
        data: { usedAt: changedAt },
      }),
      // A password reset ends every existing session, including refresh tokens.
      this.prisma.refreshToken.updateMany({
        where: { userId: validRecord.userId, revokedAt: null },
        data: { revokedAt: changedAt },
      }),
      this.prisma.auditLog.create({
        data: {
          actorId: validRecord.userId,
          action: 'PASSWORD_RESET',
          targetUserId: validRecord.userId,
          newValue: JSON.stringify({ at: changedAt.toISOString() }),
        },
      }),
    ]);

    return { message: 'Password successfully reset' };
  }
}
