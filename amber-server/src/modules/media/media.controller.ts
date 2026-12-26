import fs from 'fs-extra';
import path from 'path';
import {
  Controller,
  Get,
  Query,
  HttpException,
  HttpStatus,
  Inject,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { type Response } from 'express';
import { createReadStream } from 'fs-extra';
import { ThumbQueryDto } from './dto';
import appConfig from '../../config/app.config';
import {
  safeResolveRel,
  imageExts,
  videoExts,
} from '../../common/utils/media-scan.util';
import { MediaService } from './media.service';

@Controller('media')
export class MediaController {
  constructor(
    @Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>,
    private mediaService: MediaService,
  ) {}

  @Get('thumb')
  async thumb(
    @Query() thumbQuery: ThumbQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rel = thumbQuery.path || thumbQuery.p || thumbQuery.id;
    if (!rel) {
      throw new HttpException('missing path parameter', HttpStatus.BAD_REQUEST);
    }

    const abs = safeResolveRel(this.cfg.mediaRoot!, rel);
    const stat = await fs.stat(abs);
    if (!stat.isFile()) {
      throw new HttpException('NOT_FOUND', HttpStatus.NOT_FOUND);
    }

    const thumbP = this.mediaService.thumbPathFor(abs, stat.mtimeMs);
    // exists 仅做优化提示，不作为可信依据
    if (!fs.existsSync(thumbP)) {
      const ext = path.extname(abs).toLowerCase();
      console.log('not file:', thumbP);
      if (imageExts.has(ext)) {
        await this.mediaService.thumb('image', abs, thumbP);
      } else if (videoExts.has(ext)) {
        await this.mediaService.thumb('video', abs, thumbP);
      } else {
        throw new HttpException(
          'unsupported file type',
          HttpStatus.BAD_REQUEST,
        );
      }

      // ! 简单模拟等待刷盘，仅用于验证问题根源
      // 标准方案：tmp+rename
      // await new Promise(r => setTimeout(r, 30));
    }

    // 尝试打开流，捕获真实IO异常
    let readStream;
    try {
      readStream = createReadStream(thumbP);
      // eslint-disable-next-line
    } catch (e: any) {
      // 打开失败，重新生成一次缩略图
      const ext = path.extname(abs).toLowerCase();
      if (imageExts.has(ext)) {
        await this.mediaService.thumb('image', abs, thumbP);
      } else if (videoExts.has(ext)) {
        await this.mediaService.thumb('video', abs, thumbP);
      }
      readStream = createReadStream(thumbP);
    }

    res.setHeader('Cache-Control', 'public, max-age=86400');
    return new StreamableFile(readStream, { type: 'image/jpeg' });
  }
}
