import { Controller, Post, Body, Res, Get, Req } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
/**
 * 一会是 express 一会是 nest 是否合理？
 * 登录接口种 httpOnly cookie，使用 @Res({passthrough:true}) 属于合理、常规工程写法。
 * 优点：简单直接，保留 Nest 拦截器、返回处理；
 * 代价：绑定 express；
 * 约束：只在 controller 使用，不传给 service，永远带上 passthrough:true。
 */
import { type Response, type Request } from 'express';
import { AuthService } from './auth.service';

export const AUTH_COOKIE = 'tv_token';
@Controller('auth')
export class AuthController {
  constructor(private authServide: AuthService) {}

  @Public()
  @Post('login')
  login(
    @Body('password') password: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!this.authServide.passwordMatches(password)) {
      return { error: { code: 'INVALID_PASSWORD', message: '密码错误' } };
    }
    const token = this.authServide.getToken();
    res.cookie(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return { ok: true };
  }

  @Public()
  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });
    return { ok: true };
  }

  // 首次加载的时候会检查是否登录，若没有跳转到登录页面
  @Public()
  @Get('check')
  check(@Req() req: Request) {
    const token = req.cookies?.[AUTH_COOKIE] as string | undefined;
    const authenticated = this.authServide.check(token);

    return { authenticated };
  }
}
