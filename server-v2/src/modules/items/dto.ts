// const { type, dir: dirQuery, offset, limit, sortBy, sortOrder, mode } = req.query
import { IsOptional, IsString, IsInt } from 'class-validator';

export class ItemsQueryDto {
  @IsOptional()
  @IsString()
  declare type?: 'all' | 'image' | 'video';
  // @IsOptional()
  @IsString()
  declare dir: string;
  @IsInt()
  declare offset: number;
  @IsInt()
  declare limit: number;
  @IsString()
  declare sortBy?: 'name' | 'size' | 'date';
  @IsString()
  declare sortOrder: 'asc' | 'desc';
  @IsString()
  declare mode: 'folder' | 'flat';
}
