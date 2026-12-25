import {
  Controller,
  Post,
  Body,
  Inject,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import appConfig from 'src/config/app.config';
import {
  ListItemRenameDto,
  ListItemDislikeDto,
  ListItemFlattenDirDto,
} from './dto';
import { ListItemService } from './list-item.service';

@Controller('list-item')
export class ListItemController {
  constructor(
    @Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>,
    private listItemService: ListItemService,
  ) {}
  @Post('rename')
  async rename(@Body() body: ListItemRenameDto) {
    let newRelativePath = '';
    try {
      newRelativePath = await this.listItemService.rename(body);
    } catch {
      return new HttpException('rename error', HttpStatus.BAD_REQUEST);
    }
    return {
      ok: true,
      oldPath: body.path,
      newPath: newRelativePath,
      message: `Renamed to ${body.newName}`,
    };
  }

  @Post('dislike')
  dislike(@Body() body: ListItemDislikeDto) {
    try {
      const result = this.listItemService.dislike(body);

      return {
        ok: true,
        result,
      };
    } catch {
      // 保留原有语义：失败时返回 ok: false，由调用方决定提示方式
    }

    return {
      ok: false,
      result: null,
    };
  }

  @Post('flatten-dir')
  async flattenDir(@Body() body: ListItemFlattenDirDto) {
    try {
      const ok = await this.listItemService.flattenDir(body);

      return {
        ok,
        message: ok
          ? `Successfully flattened directory ${body.dirPath}`
          : 'failed',
      };
    } catch (e) {
      return {
        ok: false,
        message: e,
      };
    }
  }
}
