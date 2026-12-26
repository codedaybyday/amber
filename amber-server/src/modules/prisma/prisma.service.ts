import {
  Injectable,
  Inject,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import appConfig from 'src/config/app.config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../../generated/prisma/client';

@Injectable()
export class PrismaService implements OnModuleDestroy, OnModuleInit {
  declare prisma: PrismaClient;
  constructor(
    @Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>,
  ) {
    const adapter = new PrismaPg(this.cfg.DATABASE_URL!);
    this.prisma = new PrismaClient({ adapter });
  }

  async onModuleDestroy() {
    await this.prisma.$disconnect();
  }

  async onModuleInit() {
    await this.prisma.$connect();
  }
}
