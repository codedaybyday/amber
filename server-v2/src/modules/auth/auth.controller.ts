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
  login(@Body() body: any, @Res({ passthrough: true }) res: Response) {
    console.log('login');
    if (!this.authServide.passwordMatches(body.password!)) {
      return { error: { code: 'INVALID_PASSWORD', message: '密码错误' } };
    }
    const token = this.authServide.getToken();
    console.log('token', token);
    // 种入 cookie
    res.cookie(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
    });

    return { ok: true };
  }

  @Public()
  @Get('check')
  check(@Req() req: Request) {
    console.log('check', req.cookies?.[AUTH_COOKIE]);
    const token = req.cookies?.[AUTH_COOKIE] as string | undefined;
    let authenticated = this.authServide.check(token);

    return authenticated;
  }
}
