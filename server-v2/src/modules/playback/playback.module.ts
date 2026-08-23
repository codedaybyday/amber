import { Module } from '@nestjs/common';
import { PlaybackSevice } from './playback.service';

@Module({
  exports: [PlaybackSevice],
  providers: [PlaybackSevice]
})
export class PlaybackModule {};