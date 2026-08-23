import { Module } from '@nestjs/common';
import { ItemsController } from './items.controller';
import { ItemsService } from './items.service';
import { PlaybackModule } from '../playback/playback.module';

@Module({
  imports: [PlaybackModule],
  exports: [],
  controllers: [ItemsController],
  providers: [ItemsService],
})
export class ItemsModule {}
