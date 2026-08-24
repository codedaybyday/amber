import { Module } from '@nestjs/common';
import { ListController } from './list.controller';
import { ListService } from './list.service';
import { PlaybackModule } from '../playback/playback.module';

@Module({
  imports: [PlaybackModule],
  exports: [],
  controllers: [ListController],
  providers: [ListService],
})
export class ListModule {}
