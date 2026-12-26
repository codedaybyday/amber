import { Controller, Post, Body } from '@nestjs/common';
import {
  ListItemRenameDto,
  ListItemDislikeDto,
  ListItemFlattenDirDto,
} from './dto';
import { ListItemService } from './list-item.service';

@Controller('list-item')
export class ListItemController {
  constructor(private readonly listItemService: ListItemService) {}

  @Post('rename')
  async rename(@Body() body: ListItemRenameDto) {
    const newRelativePath = await this.listItemService.rename(body);
    return {
      ok: true,
      oldPath: body.path,
      newPath: newRelativePath,
      message: `Renamed to ${body.newName}`,
    };
  }

  @Post('dislike')
  async dislike(@Body() body: ListItemDislikeDto) {
    const result = await this.listItemService.dislike(body);
    return {
      ok: result.failed.length === 0,
      result,
    };
  }

  @Post('flatten-dir')
  async flattenDir(@Body() body: ListItemFlattenDirDto) {
    const result = await this.listItemService.flattenDir(body);
    return {
      ok: true,
      result,
      message: `Successfully flattened directory ${body.dirPath}`,
    };
  }
}
