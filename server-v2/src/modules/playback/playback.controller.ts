import { Controller, Get } from '@nestjs/common';

@Controller('playback')
export class PlaybackController {
  // !! 暂时不迁移，该功能已经关闭
  @Get('start')
  start() {

  }
}