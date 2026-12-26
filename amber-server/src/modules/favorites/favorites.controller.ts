import fs from 'fs-extra';
import {
  BadRequestException,
  Controller,
  Post,
  Body,
  Inject,
  NotFoundException,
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

  @Post()
  async addOrRemove(@Body() body: FavoriteDto) {
    const { path: relativePath, isFavorite } = body;

    const abs = safeResolveRel(this.cfg.mediaRoot!, String(relativePath));
    let stat: fs.Stats;
    try {
      stat = await fs.stat(abs);
    } catch {
      throw new NotFoundException('path not found');
    }

    if (!stat.isFile() && !stat.isDirectory()) {
      throw new BadRequestException('path is neither a file nor directory');
    }

    const metadata = await this.favService.getCachedMetadata();
    const pathKey = String(relativePath);

    if (isFavorite) {
      metadata.favorites.add(pathKey);
    } else {
      metadata.favorites.delete(pathKey);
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
