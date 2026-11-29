import { BadRequestException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { describe, expect, it, vi } from 'vitest';
import { ActivationTokenPurpose } from './activation-token-purpose.js';
import { AuthService } from './auth.service.js';

function createService() {
  const prisma = {
    activationToken: {
      findMany: vi.fn(),
      create: vi.fn().mockResolvedValue({}),
      update: vi.fn().mockResolvedValue({}),
    },
    user: {
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
    },
    refreshToken: {
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    auditLog: {
      create: vi.fn().mockResolvedValue({}),
    },
    $transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
  };
  const jwtService = { sign: vi.fn() };
  const mailService = {
    sendActivationEmail: vi.fn().mockResolvedValue(undefined),
    sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
  };

  return {
    service: new AuthService(prisma as any, jwtService as any, mailService as any),
    prisma,
    mailService,
  };
}

describe('AuthService token purposes', () => {
  it('rejects a password-reset token at the activation endpoint', async () => {
    const { service, prisma } = createService();
    const resetToken = 'reset-token';
    const tokenHash = await argon2.hash(resetToken);
    prisma.activationToken.findMany.mockImplementation(({ where }: any) =>
      where.type === ActivationTokenPurpose.PASSWORD_RESET
        ? [{ id: 'token-1', userId: 'u1', tokenHash }]
        : [],
    );

    await expect(service.activateAccount(resetToken, 'password123')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.activationToken.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ type: ActivationTokenPurpose.INVITE }),
      }),
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('rejects an invitation token at the password-reset confirmation endpoint', async () => {
    const { service, prisma } = createService();
    const inviteToken = 'invite-token';
    const tokenHash = await argon2.hash(inviteToken);
    prisma.activationToken.findMany.mockImplementation(({ where }: any) =>
      where.type === ActivationTokenPurpose.INVITE
        ? [{ id: 'token-1', userId: 'u1', tokenHash }]
        : [],
    );

    await expect(
      service.confirmPasswordReset(inviteToken, 'password123'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('activates once, audits the activation, and refuses a second activation', async () => {
    const { service, prisma } = createService();
    const inviteToken = 'invite-token';
    const tokenHash = await argon2.hash(inviteToken);
    prisma.activationToken.findMany.mockResolvedValue([
      { id: 'token-1', userId: 'u1', tokenHash },
    ]);
    prisma.user.findUnique.mockResolvedValue({
      activatedAt: null,
      email: 'student@dorm.edu',
      name: 'Student',
    });

    await expect(service.activateAccount(inviteToken, 'password123')).resolves.toEqual({
      message: 'Account successfully activated',
    });
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'u1' },
        data: expect.objectContaining({ active: true }),
      }),
    );
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'ACTIVATE_USER', actorId: 'u1' }),
      }),
    );

    prisma.user.findUnique.mockResolvedValue({
      activatedAt: new Date(),
      email: 'student@dorm.edu',
      name: 'Student',
    });
    await expect(service.activateAccount(inviteToken, 'password123')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('emails a reset link without exposing a token in the response', async () => {
    const { service, prisma, mailService } = createService();
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'student@dorm.edu',
      name: 'Student',
    });

    const response = await service.requestPasswordReset('student@dorm.edu');

    expect(response).toEqual({
      message: 'If the email exists, reset instructions were sent',
    });
    expect(response).not.toHaveProperty('token');
    expect(prisma.activationToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: ActivationTokenPurpose.PASSWORD_RESET }),
      }),
    );
    expect(mailService.sendPasswordResetEmail).toHaveBeenCalledWith(
      { email: 'student@dorm.edu', name: 'Student' },
      expect.any(String),
    );
  });
});
