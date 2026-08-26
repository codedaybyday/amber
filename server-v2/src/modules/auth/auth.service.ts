import { Injectable, Inject } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';
import jwt from 'jsonwebtoken';
import appConfig from '../../config/app.config';

@Injectable()
export class AuthService {
  constructor(
    @Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>,
  ) {}

  private _passwordMatches(input: string, expected: string): boolean {
    const a = Buffer.from(input);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }

  passwordMatches(password?: string) {
    if (!this._passwordMatches(password!, this.cfg.accessPassword!)) {
      return false;
    }

    return true;
    // const token = jwt.sign({}, this.cfg.sessionSecret)
    // res.cookie(AUTH_COOKIE, token, { httpOnly: true, sameSite: 'lax', path: '/' })
    // res.json({ ok: true })
  }

  getToken() {
    return jwt.sign({}, this.cfg.sessionSecret);
  }

  check(token?: string) {
    if (!token) {
      return false;
    }
    try {
      jwt.verify(token, this.cfg.sessionSecret);
      return {
        authenticated: true
      };
    } catch {
      return {
        authenticated: false
      };
    }
  }
}
