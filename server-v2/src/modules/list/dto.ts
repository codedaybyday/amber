import { IsOptional, IsString, IsInt, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

export class ListQueryDto {
  @IsOptional()
  @IsString()
  @IsIn(['all', 'image', 'video'])
  type?: 'all' | 'image' | 'video';
  
  @IsOptional()
  @IsString()
  dir!: string;
  
  @Type(() => Number)
  @IsInt()
  offset!: number;
  
  @Type(() => Number)
  @IsInt()
  limit!: number;
  
  @IsOptional()
  @IsString()
  @IsIn(['name', 'size', 'date'])
  sortBy?: 'name' | 'size' | 'date';
  
  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sortOrder!: 'asc' | 'desc';

  @IsString()
  @IsIn(['folder', 'flat'])
  mode!: 'folder' | 'flat';
}
