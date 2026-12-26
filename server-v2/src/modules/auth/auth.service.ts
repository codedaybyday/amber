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
    if (
      typeof password !== 'string' ||
      typeof this.cfg.accessPassword !== 'string'
    ) {
      return false;
    }
    return this._passwordMatches(password, this.cfg.accessPassword);
  }

  getToken() {
    return jwt.sign({ sub: 'owner' }, this.cfg.sessionSecret, {
      expiresIn: '7d',
    });
  }

  check(token?: string) {
    if (!token || typeof token !== 'string') {
      return false;
    }
    try {
      jwt.verify(token, this.cfg.sessionSecret);
      return true;
    } catch {
      return false;
    }
  }
}
