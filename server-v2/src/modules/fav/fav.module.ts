import { Module } from '@nestjs/common';
import { FavService } from './fav.service';

@Module({
  exports: [FavService],
  providers: [FavService]
})
export class FavModule {};