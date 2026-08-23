import { Controller, Get, Query } from '@nestjs/common';
import { ItemsService } from './items.service';
import { ItemsQueryDto } from './dto';

@Controller('items')
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Get()
  getItems(@Query() queryDto: ItemsQueryDto): any {
    // 从 query 中取出参数
    // const {type, dir, offset, limit, sortOrder, sortBy} = query;
    return this.itemsService.getItems(queryDto);
  }
}
