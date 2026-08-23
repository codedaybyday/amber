import { Module } from '@nestjs/common';
import {ConfigModule} from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import appConfig from './config/app.config';
import {envValidationSchema} from './config/env.validation';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: ['.env'],
      isGlobal: true,
      validationSchema: envValidationSchema,
      validationOptions: {
        abortEarly: true, // 校验失败直接终止启动
      },
      load: [appConfig], // 加载我们类型化配置工厂
    })
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
