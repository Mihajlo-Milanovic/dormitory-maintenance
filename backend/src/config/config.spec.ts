import { describe, expect, test } from 'vitest';
import { readCommandConfig, readServerConfig } from './config.js';

const command = {
  DATABASE_URL: 'postgresql://user:secret-value@localhost:5432/dormitory',
  APP_URL: 'http://localhost:4200',
};
const server = {
  ...command,
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
  MAIL_FROM: 'dormitory@localhost',
};

describe('settings for the server', () => {
  test('uses default values for settings that are not required', () => {
    expect(readServerConfig(server)).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      SMTP_PORT: 1025,
      LOGIN_LIMIT_EMAIL: 5,
      LOGIN_LIMIT_ADDRESS: 300,
      ADDRESS_BLOCK_MINUTES: 5,
      REPORT_LIMIT_DAY: 30,
    });
  });

  test('treats an empty value as not set', () => {
    const config = readServerConfig({ ...server, TRUSTED_PROXY: '', SMTP_USER: '', PORT: '' });

    expect(config).toMatchObject({ PORT: 3000 });
    expect(config.TRUSTED_PROXY).toBeUndefined();
    expect(config.SMTP_USER).toBeUndefined();
  });

  test.each(['DATABASE_URL', 'APP_URL', 'SMTP_HOST', 'SMTP_PORT', 'MAIL_FROM'])(
    'requires %s',
    (name) => {
      expect(() => readServerConfig({ ...server, [name]: undefined })).toThrow(`${name}: REQUIRED`);
    },
  );

  test.each([
    ['PORT', 'abc'],
    ['LOGIN_LIMIT_EMAIL', '0'],
    ['TRUSTED_PROXY', 'proxy'],
    ['APP_URL', 'http://localhost:4200/app'],
    ['APP_URL', 'ftp://localhost'],
    ['DATABASE_URL', 'mysql://localhost/dormitory'],
  ])('refuses %s=%s', (name, value) => {
    expect(() => readServerConfig({ ...server, [name]: value })).toThrow(`${name}: INVALID_VALUE`);
  });

  test('removes a slash at the end of APP_URL', () => {
    expect(readServerConfig({ ...server, APP_URL: 'http://localhost:4200/' }).APP_URL).toBe(
      'http://localhost:4200',
    );
  });

  test('requires https in production', () => {
    const production = { ...server, NODE_ENV: 'production' };

    expect(() => readServerConfig(production)).toThrow('APP_URL: must start with https://');
    expect(readServerConfig({ ...production, APP_URL: 'https://dorm.example' }).APP_URL).toBe(
      'https://dorm.example',
    );
  });

  test('does not show values in the message, because they can contain passwords', () => {
    expect(() => readServerConfig({ ...server, SMTP_PORT: 'secret-value' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('secret-value') as string }),
    );
  });
});

test('commands work without email settings', () => {
  expect(readCommandConfig(command)).toEqual({ ...command, NODE_ENV: 'development' });
});
