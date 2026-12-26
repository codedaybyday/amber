import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { createProxyMiddleware } from 'http-proxy-middleware';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { AuthService } from './modules/auth/auth.service';

export const AUTH_COOKIE = 'tv_token';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());
  // !! 注意要在启动服务之前设置
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true, // 自动把http原始参数转成DTO实例
    }),
  );

  // Protect raw media static files before serving them.
  // (ServeStaticModule/express.static does not go through Nest guards.)
  const authService = app.get(AuthService);
  const configService = app.get(ConfigService);
  const mediaRoot = configService.get<string>('app.mediaRoot');
  if (!mediaRoot) {
    throw new Error('MEDIA_ROOT is not configured');
  }
  app.use('/media-files', (req: Request, res: Response, next: NextFunction) => {
    const token = (req.cookies as Record<string, unknown> | undefined)?.[
      AUTH_COOKIE
    ];
    if (typeof token !== 'string' || !authService.check(token)) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: '未登录' });
    }
    next();
  });
  app.use(
    '/media-files',
    express.static(mediaRoot, {
      setHeaders(res) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      },
    }),
  );

  // 开发环境把页面请求反代到 Vite；生产环境由 ServeStaticModule 直出 amber-web/dist
  if (process.env.NODE_ENV !== 'production') {
    const clientUrl = process.env.DEV_CLIENT_URL ?? 'http://127.0.0.1:5173';
    app.use(
      '/',
      createProxyMiddleware({
        target: clientUrl,
        changeOrigin: true,
        ws: true,
        pathFilter: (path) => {
          if (path.startsWith('/media-files')) {
            return false;
          }

          return !path.startsWith('/api');
        },
      }),
    );
  }

  await app.listen(process.env.PORT ?? 4000);
}
bootstrap();
