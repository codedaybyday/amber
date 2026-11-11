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
  app.use(
    '/',
    createProxyMiddleware({
      target: 'http://192.168.1.101:5173',
      changeOrigin: true,
      pathFilter: (path) => {
        if (path.startsWith('/media-files')) {
          return false;
        }

        return !path.startsWith('/api');
      },
    }),
  );
  await app.listen(process.env.PORT ?? 4000);
}
bootstrap();
