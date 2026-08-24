import path from 'path';
import { Inject, Injectable } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { ItemsQueryDto } from './dto';
import { getCachedFiles } from '../../utils/scanner';
import appConfig from '../../config/app.config';
import { PlaybackSevice } from '../playback/playback.service';

@Injectable()
export class ItemsService {
  constructor(
    @Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>,
    private playbackService: PlaybackSevice
  ) {}

  /** Add `thumb`, `isDir: false`, and `playCount` to a flat file object */
  private mapFile(f: any, playStatsMap: Map<string, any>) {
    return {
      ...f,
      isDir: false,
      thumb: `/media/thumb?path=${encodeURIComponent(f.relativePath)}`,
      playCount: playStatsMap.get(f.relativePath)?.playCount ?? 0,
    };
  }

  private sortItems(items: any[], sortBy: ItemsQueryDto['sortBy'], sortOrder: ItemsQueryDto['sortOrder']) {
    const copy = [...items]
    const multiplier = sortOrder === 'asc' ? 1 : -1

    copy.sort((a: any, b: any) => {
      let cmp = 0
      if (sortBy === 'name') cmp = a.name.localeCompare(b.name)
      else if (sortBy === 'size') cmp = (a.size || 0) - (b.size || 0)
      else if (sortBy === 'date') cmp = (a.mtime || 0) - (b.mtime || 0)  // Already updated fallback below

      // Secondary sort by name for stability
      if (cmp === 0) cmp = a.name.localeCompare(b.name)
      return multiplier * cmp
    })

    return copy
  }

  async getItems(queryDto: ItemsQueryDto) {
    const {
      type,
      dir: dirQuery,
      offset,
      limit,
      sortBy,
      sortOrder,
      mode,
    } = queryDto;
    const { mediaRoot, fileCacheTTL } = this.cfg;
    console.log('mediaRoot', mediaRoot, dirQuery);
    const files = await getCachedFiles(mediaRoot!, fileCacheTTL);
    const playStatsMap = await this.playbackService.getCachedPlayStats();
    // NOTE: Express already decodes req.query, so we must NOT call decodeURIComponent again.
    const normalized = dirQuery
      ? String(dirQuery)
          .replace(/^[/\\]+/, '')
          .replace(/\\/g, '/')
      : '';

    let allItems: any[] = [];

    if (mode === 'flat') {
      allItems = files
        .filter((f: any) => {
          if (type === 'image' || type === 'video') {
            if (f.type !== type) return false;
          }
          if (normalized) {
            return (
              f.relativePath === normalized ||
              f.relativePath.startsWith(normalized + '/')
            );
          }
          return true;
        })
        .map((f: any) => this.mapFile(f, playStatsMap));
    } else {
      const directFiles: any[] = [];
      const buckets = new Map();

      for (const f of files) {
        if (normalized) {
          if (
            !(
              f.relativePath === normalized ||
              f.relativePath.startsWith(normalized + '/')
            )
          )
            continue;
          const rest = f.relativePath.slice(normalized.length);
          const parts = rest.split('/').filter(Boolean);
          if (parts.length === 0) continue;

          if (parts.length === 1 && (type === 'all' || f.type === type)) {
            directFiles.push(this.mapFile(f, playStatsMap));
          }
          if (parts.length > 1) {
            const bucket = parts[0];
            if (type !== 'all' && f.type !== type) continue;
            if (!buckets.has(bucket))
              buckets.set(bucket, { count: 0, sample: f });
            buckets.get(bucket).count++;
          }
        } else {
          const parts = f.relativePath.split('/').filter(Boolean);
          if (parts.length === 0) continue;
          if (parts.length === 1 && (type === 'all' || f.type === type)) {
            directFiles.push(this.mapFile(f, playStatsMap));
          }
          if (parts.length > 1) {
            const bucket = parts[0];
            if (type !== 'all' && f.type !== type) continue;
            if (!buckets.has(bucket))
              buckets.set(bucket, { count: 0, sample: f });
            buckets.get(bucket).count++;
          }
        }
      }

      const folders = Array.from(buckets.entries()).map(([name, info]: any) => {
        const rel = normalized ? normalized + '/' + name : name;
        const abs = path.join(this.cfg.mediaRoot!, rel);
        const id = Buffer.from(abs).toString('base64');
        const thumb =
          '/media/thumb?path=' + encodeURIComponent(info.sample.relativePath);

        let totalSize = 0;
        const prefix = rel + '/';
        for (const f of files) {
          if (f.relativePath === rel || f.relativePath.startsWith(prefix)) {
            totalSize += f.size || 0;
          }
        }

        return {
          id,
          name,
          relativePath: rel,
          count: info.count,
          thumb,
          type: 'folder',
          isDir: true,
          size: totalSize,
        };
      });

      allItems = [...folders, ...directFiles];
    }

    allItems = this.sortItems(allItems, sortBy, sortOrder);
    const paginated = allItems.slice(offset, offset + limit);
    const hasMore = offset + paginated.length < allItems.length;

   return {
      items: paginated,
      total: allItems.length,
      offset,
      limit,
      hasMore,
    }
  }
}
