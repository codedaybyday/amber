import { IsString, IsOptional } from 'class-validator';

export class ListItemRenameDto {
  @IsString()
  declare path: string;
  @IsString()
  declare newName: string;
}

export class ListItemDislikeDto {
  @IsString()
  @IsOptional()
  declare id: string;
  @IsString()
  @IsOptional()
  declare ids: string[];
  @IsString()
  @IsOptional()
  declare path: string;
  @IsString()
  @IsOptional()
  declare paths: string[];
}

export class ListItemFlattenDirDto {
  @IsString()
  declare dirPath: string;
}
