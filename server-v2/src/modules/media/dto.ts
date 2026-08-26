import {} from '@nestjs/common';
import { IsOptional, IsString, IsInt } from 'class-validator';

export class ThumbQueryDto {
  @IsString()
  path!: string;

  @IsOptional()
  @IsString()
  p?: string;

  @IsOptional()
  @IsString()
  id?: string;
}
