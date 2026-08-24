import { Module } from '@nestjs/common';
import { ListController } from './list.controller';
import { ListService } from './list.service';
import { PlaybackModule } from '../playback/playback.module';
import { FavModule } from '../fav/fav.module';

@Module({
  imports: [PlaybackModule, FavModule],
  exports: [],
  controllers: [ListController],
  providers: [ListService],
})
export class ListModule {}
