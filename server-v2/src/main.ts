import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { createProxyMiddleware } from 'http-proxy-middleware';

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
  // 开发环境把页面请求反代到 Vite；生产环境由 ServeStaticModule 直出 client/dist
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
