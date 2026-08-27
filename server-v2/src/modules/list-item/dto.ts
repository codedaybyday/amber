import { IsString, IsOptional, IsArray } from 'class-validator';

export class ListItemRenameDto {
  @IsString()
  declare path: string;
  @IsString()
  declare newName: string;
}

export class ListItemDislikeDto {
  @IsString()
  @IsOptional()
  id!: string;

  @IsArray()
  @IsOptional()
  ids!: string[];

  @IsString()
  @IsOptional()
  path!: string;

  @IsArray()
  @IsOptional()
  paths!: string[];
}

export class ListItemFlattenDirDto {
  @IsString()
  dirPath!: string;
}
