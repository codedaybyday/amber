import { Controller, Get, Query } from '@nestjs/common';
import { ListService } from './list.service';
import { ListQueryDto } from './dto';

@Controller('list')
export class ListController {
  constructor(private readonly listService: ListService) {}

  @Get()
  getList(@Query() queryDto: ListQueryDto): any {
    // 从 query 中取出参数
    // const {type, dir, offset, limit, sortOrder, sortBy} = query;
    return this.listService.getList(queryDto);
  }
  
  @Get('favorites')
  getFavorites(@Query() queryDto: ListQueryDto) {
    return this.listService.getFavorites(queryDto);
  }
}
