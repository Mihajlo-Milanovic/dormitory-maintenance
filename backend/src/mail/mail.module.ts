import { Module } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { CONFIG, type ServerConfig } from '../config/config.js';
import { DIRECT_MAIL, DIRECT_TIMEOUT_MS, MailService, POOLED_MAIL } from './mail.service.js';

function serverOptions(config: ServerConfig) {
  return {
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    // Port 465 is encrypted from the start. On other ports encryption starts if the server has it.
    secure: config.SMTP_PORT === 465,
    ...(config.SMTP_USER && { auth: { user: config.SMTP_USER, pass: config.SMTP_PASS ?? '' } }),
    connectionTimeout: DIRECT_TIMEOUT_MS,
    greetingTimeout: DIRECT_TIMEOUT_MS,
  };
}

@Module({
  providers: [
    MailService,
    {
      provide: DIRECT_MAIL,
      inject: [CONFIG],
      useFactory: (config: ServerConfig) =>
        createTransport({ ...serverOptions(config), socketTimeout: DIRECT_TIMEOUT_MS }),
    },
    {
      provide: POOLED_MAIL,
      inject: [CONFIG],
      useFactory: (config: ServerConfig) =>
        createTransport({ ...serverOptions(config), pool: true, maxConnections: 5 }),
    },
  ],
  exports: [MailService],
})
export class MailModule {}
