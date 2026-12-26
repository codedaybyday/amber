import { Module } from '@nestjs/common';
import { PlaybackService } from './playback.service';

@Module({
  exports: [PlaybackService],
  providers: [PlaybackService],
})
export class PlaybackModule {}
