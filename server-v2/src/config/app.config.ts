import { registerAs } from '@nestjs/config';
import { randomBytes } from 'crypto';
import path from 'path';

export const KEY = 'app';
/**
 * 类型化配置，token: app
 * 业务中通过 @Inject('app') 获取，或者 ConfigService.get<AppConfig>
 */
export default registerAs(KEY, () => {
  return {
    // port: parseInt(process.env.APP_PORT!, 10),
    // database: {
    //   host: process.env.DB_HOST!,
    //   port: parseInt(process.env.DB_PORT!, 10),
    //   user: process.env.DB_USER!,
    //   password: process.env.DB_PASSWORD!,
    //   database: process.env.DB_DATABASE!,
    // },
    // jwt: {
    //   secret: process.env.JWT_SECRET!,
    // },
    // Auth
    accessPassword: process.env.ACCESS_PASSWORD,
    sessionSecret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),

    // Server
    port: process.env.PORT || 4000,
    nodeEnv: process.env.NODE_ENV || 'development',
    corsOrigin: process.env.CORS_ORIGIN || '*',

    // Paths
    mediaRoot: process.env.MEDIA_ROOT,
    mediaTrash: process.env.MEDIA_TRASH || path.join(__dirname, '..', '.trash'),
    clientRoot: path.join(__dirname, '..', '..', 'client', 'dist'),
    thumbDir: path.join(__dirname, '..', '.thumbs'),
    metadataFile: path.join(__dirname, '..', '.metadata.json'),

    // Cache — 5 min TTL avoids excessive rescans on large libraries (7k+ files)
    fileCacheTTL: 5 * 60 * 1000,

    // Security
    rateLimitWindow: 15 * 60 * 1000, // 15 min
    rateLimitMax: 1000,
  };
});

// 导出TS类型，给业务使用
export type AppConfig = ReturnType<typeof appConfigFactory>;
function appConfigFactory() {
  return registerAs(KEY, () => ({
    // port: parseInt(process.env.APP_PORT!, 10),
    // database: {
    //   host: process.env.DB_HOST!,
    //   port: parseInt(process.env.DB_PORT!, 10),
    //   user: process.env.DB_USER!,
    //   password: process.env.DB_PASSWORD!,
    //   database: process.env.DB_DATABASE!,
    // },
    // jwt: {
    //   secret: process.env.JWT_SECRET!,
    // },

    // Auth
    accessPassword: process.env.ACCESS_PASSWORD,
    sessionSecret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),

    // Server
    port: process.env.PORT || 4000,
    nodeEnv: process.env.NODE_ENV || 'development',
    corsOrigin: process.env.CORS_ORIGIN || '*',

    // Paths
    mediaRoot: process.env.MEDIA_ROOT,
    mediaTrash: process.env.MEDIA_TRASH || path.join(__dirname, '..', '.trash'),
    clientRoot: path.join(__dirname, '..', '..', 'client', 'dist'),
    thumbDir: path.join(__dirname, '..', '.thumbs'),
    metadataFile: path.join(__dirname, '..', '.metadata.json'),

    // Cache — 5 min TTL avoids excessive rescans on large libraries (7k+ files)
    fileCacheTTL: 5 * 60 * 1000,

    // Security
    rateLimitWindow: 15 * 60 * 1000, // 15 min
    rateLimitMax: 1000,
  }));
}