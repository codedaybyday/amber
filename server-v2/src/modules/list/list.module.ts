import { Module } from '@nestjs/common';
import { ListController } from './list.controller';
import { ListService } from './list.service';
import { PlaybackModule } from '../playback/playback.module';
import { FavoritesModule } from '../favorites/favorites.module';

@Module({
  imports: [PlaybackModule, FavoritesModule],
  exports: [],
  controllers: [ListController],
  providers: [ListService],
})
export class ListModule {}
