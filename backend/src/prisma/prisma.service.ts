import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { CONFIG, type ServerConfig } from '../config/config.js';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnApplicationShutdown {
  constructor(@Inject(CONFIG) config: Pick<ServerConfig, 'DATABASE_URL'>) {
    super({
      adapter: new PrismaPg({
        connectionString: config.DATABASE_URL,
        connectionTimeoutMillis: 5000,
      }),
    });
  }

  /** The last step, so that open requests and emails can still be finished. */
  async onApplicationShutdown(): Promise<void> {
    await this.$disconnect();
  }
}
