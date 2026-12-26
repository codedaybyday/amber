import { IsString, IsBoolean } from 'class-validator';
export class FavoriteDto {
  @IsString()
  declare path: string;
  @IsBoolean()
  declare isFavorite: boolean;
}
