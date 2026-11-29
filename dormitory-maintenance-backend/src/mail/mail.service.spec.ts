import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MailService } from './mail.service.js';

describe('MailService', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.SMTP_HOST = 'smtp.example.test';
    process.env.FRONTEND_URL = 'https://dorm.example';
    process.env.MAIL_FROM = 'noreply@example.test';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('places the activation token in a URL fragment', async () => {
    const service = new MailService();
    const sendMail = vi.fn().mockResolvedValue({});
    (service as any).transporter = { sendMail };

    await service.sendActivationEmail({ email: 'student@dorm.edu', name: 'Student' }, 'abc123');

    expect(sendMail).toHaveBeenCalledTimes(1);
    const message = sendMail.mock.calls[0][0];
    expect(message.to).toBe('student@dorm.edu');
    expect(message.from).toBe('noreply@example.test');
    expect(message.subject).toContain('Activate');
    expect(message.text).toContain(
      'https://dorm.example/auth/activate#token=abc123',
    );
    expect(message.html).toContain('https://dorm.example/auth/activate#token=abc123');
  });

  it('places the password-reset token in a URL fragment', async () => {
    const service = new MailService();
    const sendMail = vi.fn().mockResolvedValue({});
    (service as any).transporter = { sendMail };

    await service.sendPasswordResetEmail({ email: 'student@dorm.edu', name: 'Student' }, 'xyz789');

    const message = sendMail.mock.calls[0][0];
    expect(message.text).toContain(
      'https://dorm.example/auth/reset-password#token=xyz789',
    );
  });

  it('refuses to send in production when SMTP is not configured', async () => {
    delete process.env.SMTP_HOST;
    process.env.NODE_ENV = 'production';
    const service = new MailService();

    await expect(
      service.sendActivationEmail({ email: 'student@dorm.edu', name: 'Student' }, 'abc123'),
    ).rejects.toThrow('SMTP_HOST is not configured');
  });
});
