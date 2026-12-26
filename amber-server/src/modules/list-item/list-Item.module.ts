import { Module } from '@nestjs/common';
import { ListItemController } from './list-item.controller';
import { ListItemService } from './list-item.service';
import { MediaModule } from '../media/media.module';
import { FavoritesModule } from '../favorites/favorites.module';

@Module({
  imports: [FavoritesModule, MediaModule],
  controllers: [ListItemController],
  providers: [ListItemService],
})
export class ListItemModule {}
