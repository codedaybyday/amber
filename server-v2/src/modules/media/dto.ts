import {  } from '@nestjs/common';
import { IsOptional, IsString, IsInt } from 'class-validator';


export class ThumbQueryDto {
  @IsString()
  declare path: string;
  @IsString()
  declare p: string;
  @IsString()
  declare id: string
}