import fs from 'fs-extra';
import {
  Controller,
  Post,
  Body,
  Inject,
  HttpException,
  HttpStatus,
  Get,
} from '@nestjs/common';
import { FavoritesService } from './favorites.service';
import { FavoriteDto } from './dto';
import { type ConfigType } from '@nestjs/config';
import appConfig from 'src/config/app.config';
import { safeResolveRel } from '../../common/utils/media-scan.util';

@Controller('favorites')
export class FavoriteController {
  constructor(
    private favService: FavoritesService,
    @Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>,
  ) {}
  // 添加收藏
  @Post()
  async addOrRemove(@Body() body: FavoriteDto) {
    const { path: relativePath, isFavorite } = body;

    const abs = safeResolveRel(this.cfg.mediaRoot!, String(relativePath));
    const stat = await fs.stat(abs);

    if (!stat.isFile() && !stat.isDirectory()) {
      return new HttpException(
        'path is neither a file nor directory',
        HttpStatus.BAD_REQUEST,
      );
    }

    const metadata = await this.favService.getCachedMetadata();
    const pathKey = String(relativePath);

    if (isFavorite) {
      metadata!.favorites.add(pathKey);
    } else {
      metadata!.favorites.delete(pathKey);
    }

    await this.favService.saveMetadata(metadata);

    return {
      ok: true,
      path: relativePath,
      isFavorite,
      message: isFavorite ? 'Added to favorites' : 'Removed from favorites',
    };
  }
}
