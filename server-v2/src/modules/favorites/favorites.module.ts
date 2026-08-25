import { Module } from '@nestjs/common';
import { FavoritesService } from './favorites.service';
import { FavoriteController } from './favorites.controller';

@Module({
  exports: [FavoritesService],
  controllers: [FavoriteController],
  providers: [FavoritesService],
})
export class FavoritesModule {}
