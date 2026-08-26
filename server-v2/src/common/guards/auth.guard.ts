import { Injectable,CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type Request } from 'express';
import { AuthService } from '../../modules/auth/auth.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
// ! 有重复的。需处理
export const AUTH_COOKIE = 'tv_token';

@Injectable()
export class AuthGuard implements CanActivate {
  // !! 为什么这里能注入？有点乱
  constructor(private readonly reflector: Reflector, private readonly authService: AuthService) {}
  async canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass()
    ]);

    console.log('authguard', context.getClass(), isPublic);
    // ✅静态资源：没有controller handler，直接放行（交给ServeStaticModule处理）
    if (isPublic) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request>();
    const token = req.cookies?.[AUTH_COOKIE];

    console.log('handler', context.getHandler(), token);

    if (!token) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: '未登录',
      });
    }

    const user = await this.authService.getToken();
    if (!user) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'token无效或已过期',
      });
    }

    // @ts-ignore
    req.user = user;
    return true;
  }
}