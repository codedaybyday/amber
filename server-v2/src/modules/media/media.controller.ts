import fs from 'fs-extra';
import path from 'path';
import { Controller, Get, Query, HttpException, HttpStatus, Inject, Res } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { type Response } from 'express';
import { ThumbQueryDto } from './dto';
import appConfig from '../../config/app.config';
import { safeResolveRel, imageExts, videoExts } from '../../utils/scanner';
import { MediaService } from './media.service';

@Controller('media')
export class MediaController {
  constructor(@Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>, private mediaService: MediaService) {}
  @Get('thumb')
  async thumb(@Query() thumbQuery: ThumbQueryDto, @Res() res: Response) {
    const rel = thumbQuery.path || thumbQuery.p || thumbQuery.id;
    if (!rel) {
      throw new HttpException('missing path parameter', HttpStatus.BAD_REQUEST);
    }

    const abs = safeResolveRel(this.cfg.mediaRoot!, rel);
    const stat = await fs.stat(abs)
    if (!stat.isFile()) {
      throw new HttpException('NOT_FOUND', HttpStatus.NOT_FOUND);
    }

    const thumbP = this.mediaService.thumbPathFor(abs, stat.mtimeMs);
    if (fs.existsSync(thumbP)) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(thumbP);
    }

    const ext = path.extname(abs).toLowerCase();
    if (imageExts.has(ext)) {
      await this.mediaService.thumb('image', abs, thumbP)
    } else if (videoExts.has(ext)) {
      await this.mediaService.thumb('video', abs, thumbP)
    } else {
      throw new HttpException('unsupported file type', HttpStatus.BAD_REQUEST);
    }

    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(thumbP);
  }
}