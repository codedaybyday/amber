import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
// import { AppController } from './app.controller';
// import { AppService } from './app.service';
import appConfig from './config/app.config';
import { envValidationSchema } from './config/env.validation';
import { ListModule } from './modules/list/list.module';
import { MediaModule } from './modules/media/media.module';
import { AuthModule } from './modules/auth/auth.module';
import { PlaybackModule } from './modules/playback/playback.module';
import { FavoritesModule } from './modules/favorites/favorites.module';
import { ListItemModule } from './modules/list-item/list-Item.module';
import { AuthGuard } from './common/guards/auth.guard';
import { PrismaModule } from './modules/prisma/prisma.module';
import type { Response } from 'express';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    ConfigModule.forRoot({
      envFilePath: ['.env'],
      isGlobal: true,
      validationSchema: envValidationSchema,
      validationOptions: {
        abortEarly: true, // 校验失败直接终止启动
      },
      load: [appConfig], // 加载我们类型化配置工厂
    }),
    // media-files 媒体静态
    ServeStaticModule.forRootAsync({
      useFactory: (configService: ConfigService) => {
        const mediaDir = configService.get<string>('app.mediaRoot');
        return [
          {
            rootPath: mediaDir!,
            serveRoot: '/media-files',
            staticOptions: {
              setHeaders(res) {
                (res as Response).setHeader(
                  'Cache-Control',
                  'public, max-age=86400',
                );
              },
            },
          },
        ];
      },
      inject: [ConfigService],
      imports: [ConfigModule],
    }),
    // !! 下面不能单独提取出来作为变量
    ...(process.env.NODE_ENV === 'production'
      ? [
          ServeStaticModule.forRootAsync({
            useFactory: (configService: ConfigService) => {
              const staticDir = configService.get<string>('app.clientRoot');
              return [
                {
                  rootPath: staticDir,
                  serveRoot: '',
                  exclude: ['/api{*path}'],
                },
              ];
            },
            inject: [ConfigService],
            imports: [ConfigModule],
          }),
        ]
      : []),
    ListModule,
    MediaModule,
    PlaybackModule,
    FavoritesModule,
    ListItemModule,
  ],
  // controllers: [AppController],

  // ! 原因：Module 建立时：从providers拿到 provider（guard） 定义，该配置是来源，是实例化，存在实例 map 中
  providers: [
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
  ],
})
export class AppModule {}
