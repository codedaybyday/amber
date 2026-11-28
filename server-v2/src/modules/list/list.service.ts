import path from 'path';
import { Inject, Injectable } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { ListQueryDto } from './dto';
import {
  getCachedFiles,
  safeResolveRel,
} from '../../common/utils/media-scan.util';
import appConfig from '../../config/app.config';
import { PlaybackService } from '../playback/playback.service';
import { FavoritesService } from '../favorites/favorites.service';
import { PrismaService } from '../prisma/prisma.service';

type FileItem = {
  relativePath: string;
  name: string;
  size?: number;
  mtime?: number;
  type: 'image' | 'video';
};

type FolderItem = {
  id: string;
  name: string;
  relativePath: string;
  count: number;
  thumb: string;
  type: 'folder';
  isDir: true;
  size: number;
  isFavorite?: boolean;
};

type MediaListItem = FileItem & {
  isDir: boolean;
  thumb: string;
  playCount: number;
  isFavorite?: boolean;
  url?: string;
};

type ListViewInput = {
  files: FileItem[];
  normalizedDir: string;
  type: ListQueryDto['type'];
  mode: ListQueryDto['mode'];
  playStatsMap: Map<string, { playCount: number }>;
  thumbPrefix: string;
  /** flat模式每个文件注入额外字段 */
  getFlatExtra?: (f: FileItem) => Partial<MediaListItem>;
};

const thumbPrefix = '/api/media/thumb';

@Injectable()
export class ListService {
  constructor(
    @Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>,
    private favoritesService: FavoritesService,
    private prismaService: PrismaService,
    private playbackService: PlaybackService,
  ) {}

  /** 路径归一化公共逻辑 */
  private normalizeDirQuery(dirQuery: string | undefined | null): string {
    if (!dirQuery) return '';
    return String(dirQuery)
      .replace(/^[/\\]+/, '')
      .replace(/\\/g, '/');
  }

  /** map原始文件记录 → 返回前端文件项 */
  private mapFileItem(
    f: FileItem,
    playStatsMap: Map<string, { playCount: number }>,
    baseThumbPath: string,
    extra?: Partial<MediaListItem>,
  ): MediaListItem {
    return {
      ...f,
      isDir: false,
      thumb: `${baseThumbPath}?path=${encodeURIComponent(f.relativePath)}`,
      playCount: playStatsMap.get(f.relativePath)?.playCount ?? 0,
      ...extra,
    };
  }

  /** sort通用 */
  private sortItems(
    items: Array<MediaListItem | FolderItem>,
    sortBy: ListQueryDto['sortBy'],
    sortOrder: ListQueryDto['sortOrder'],
  ) {
    const copy = [...items];
    const multiplier = sortOrder === 'asc' ? 1 : -1;

    copy.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortBy === 'size') cmp = (a.size || 0) - (b.size || 0);
      else if (sortBy === 'date')
        cmp = ((a as FileItem).mtime || 0) - ((b as FileItem).mtime || 0);

      if (cmp === 0) cmp = a.name.localeCompare(b.name);
      return multiplier * cmp;
    });
    return copy;
  }

  /** 构建folder对象 */
  private buildFolderItem(
    relPath: string,
    sample: FileItem,
    count: number,
    allFiles: FileItem[],
    baseThumbPath: string,
  ): FolderItem {
    const abs = safeResolveRel(this.cfg.mediaRoot!, relPath);
    const id = Buffer.from(abs).toString('base64');
    const thumb = `${baseThumbPath}?path=${encodeURIComponent(sample.relativePath)}`;

    let totalSize = 0;
    const prefix = relPath + '/';
    for (const f of allFiles) {
      if (f.relativePath === relPath || f.relativePath.startsWith(prefix)) {
        totalSize += f.size || 0;
      }
    }

    return {
      id,
      name: path.basename(relPath),
      relativePath: relPath,
      count,
      thumb,
      type: 'folder',
      isDir: true,
      size: totalSize,
    };
  }

  /** 构建目录视图（非flat模式） */
  private buildDirectoryView(
    input: Omit<ListViewInput, 'mode' | 'getFlatExtra'>,
  ): { folders: FolderItem[]; directFiles: MediaListItem[] } {
    const { files, normalizedDir, type, playStatsMap, thumbPrefix } = input;
    const directFiles: MediaListItem[] = [];
    const buckets = new Map<string, { count: number; sample: FileItem }>();

    for (const f of files) {
      if (normalizedDir) {
        if (
          !(
            f.relativePath === normalizedDir ||
            f.relativePath.startsWith(normalizedDir + '/')
          )
        )
          continue;
        const rest = f.relativePath.slice(normalizedDir.length);
        const parts = rest.split('/').filter(Boolean);
        if (parts.length === 0) continue;

        if (parts.length === 1 && (type === 'all' || f.type === type)) {
          directFiles.push(this.mapFileItem(f, playStatsMap, thumbPrefix));
        }
        if (parts.length > 1) {
          const bucket = parts[0];
          if (type !== 'all' && f.type !== type) continue;
          if (!buckets.has(bucket))
            buckets.set(bucket, { count: 0, sample: f });
          buckets.get(bucket)!.count++;
        }
      } else {
        const parts = f.relativePath.split('/').filter(Boolean);
        if (parts.length === 0) continue;
        if (parts.length === 1 && (type === 'all' || f.type === type)) {
          directFiles.push(this.mapFileItem(f, playStatsMap, thumbPrefix));
        }
        if (parts.length > 1) {
          const bucket = parts[0];
          if (type !== 'all' && f.type !== type) continue;
          if (!buckets.has(bucket))
            buckets.set(bucket, { count: 0, sample: f });
          buckets.get(bucket)!.count++;
        }
      }
    }

    const folders: FolderItem[] = Array.from(buckets.entries()).map(
      ([name, info]) => {
        const rel = normalizedDir ? `${normalizedDir}/${name}` : name;
        return this.buildFolderItem(
          rel,
          info.sample,
          info.count,
          files,
          thumbPrefix,
        );
      },
    );

    return { folders, directFiles };
  }

  /** 统一生成列表items：flat / directory模式入口 */
  private buildViewItems(
    input: ListViewInput,
  ): Array<MediaListItem | FolderItem> {
    const {
      files,
      normalizedDir,
      type,
      mode,
      playStatsMap,
      thumbPrefix,
      getFlatExtra,
    } = input;
    if (mode === 'flat') {
      return files
        .filter((f) => {
          if (type === 'image' || type === 'video') {
            if (f.type !== type) return false;
          }
          if (normalizedDir) {
            return (
              f.relativePath === normalizedDir ||
              f.relativePath.startsWith(normalizedDir + '/')
            );
          }
          return true;
        })
        .map((f) =>
          this.mapFileItem(f, playStatsMap, thumbPrefix, getFlatExtra?.(f)),
        );
    } else {
      const { folders, directFiles } = this.buildDirectoryView(input);
      return [...folders, ...directFiles];
    }
  }

  /** 统一分页 */
  private applyPagination<T>(items: T[], offset: number, limit: number) {
    const paginated = items.slice(offset, offset + limit);
    const hasMore = offset + paginated.length < items.length;
    return {
      items: paginated,
      total: items.length,
      offset,
      limit,
      hasMore,
    };
  }

  /** 公共前置：读取缓存 + 归一路径 */
  private async prepareCommon(queryDto: ListQueryDto) {
    const {
      dir: dirQuery,
      offset,
      limit,
      sortBy,
      sortOrder,
      type,
      mode,
    } = queryDto;
    const { mediaRoot, fileCacheTTL } = this.cfg;
    const normalizedDir = this.normalizeDirQuery(dirQuery);
    const files = (await getCachedFiles(
      mediaRoot!,
      fileCacheTTL,
    )) as FileItem[];
    const playStatsMap = await this.playbackService.getCachedPlayStats();
    return {
      queryDto,
      normalizedDir,
      files,
      playStatsMap,
      offset,
      limit,
      sortBy,
      sortOrder,
      type,
      mode,
    };
  }

  async testdb() {
    // 测试
    // Create a new user with a post
    const user = await this.prismaService.prisma.user.create({
      data: {
        name: 'Alice',
        email: 'alice@prisma.io',
        posts: {
          create: {
            title: 'Hello World',
            content: 'This is my first post!',
            published: true,
          },
        },
      },
      include: {
        posts: true,
      },
    });
    console.log('Created user:', user);

    // Fetch all users with their posts
    const allUsers = await this.prismaService.prisma.user.findMany({
      include: {
        posts: true,
      },
    });
    console.log('All users:', JSON.stringify(allUsers, null, 2));
  }

  async getList(queryDto: ListQueryDto) {
    const {
      normalizedDir,
      files,
      playStatsMap,
      offset,
      limit,
      sortBy,
      sortOrder,
      type,
      mode,
    } = await this.prepareCommon(queryDto);

    let allItems = this.buildViewItems({
      files,
      normalizedDir,
      type,
      mode,
      playStatsMap,
      thumbPrefix,
    });

    allItems = this.sortItems(allItems, sortBy, sortOrder);
    return this.applyPagination(allItems, offset, limit);
  }

  async getFavorites(queryDto: ListQueryDto) {
    const {
      normalizedDir,
      files,
      playStatsMap,
      offset,
      limit,
      sortBy,
      sortOrder,
      type,
      mode,
    } = await this.prepareCommon(queryDto);
    const metadata = await this.favoritesService.getCachedMetadata();

    let allItems: Array<MediaListItem | FolderItem> = [];

    if (
      this.favoritesService.isDirFavorite(normalizedDir, metadata?.favorites)
    ) {
      // 进入收藏文件夹，服用通用视图，后打isFavorite标记
      allItems = this.buildViewItems({
        files,
        normalizedDir,
        type,
        mode,
        playStatsMap,
        thumbPrefix,
        getFlatExtra: (f) => ({
          isFavorite: metadata.favorites.has(f.relativePath),
        }),
      });
      // 给目录打上isFavorite
      for (const item of allItems) {
        if (item.isDir) {
          item.isFavorite = metadata.favorites.has(item.relativePath);
        }
      }
    } else {
      // 只展示被收藏的条目，这部分是favorites独有业务逻辑，无法消除
      const favoriteFilesMap = new Map<string, FileItem>();
      const favoriteFoldersMap = new Map<string, FileItem[]>();

      for (const favPath of metadata?.favorites ?? []) {
        let shouldInclude = true;
        if (normalizedDir) {
          const prefix = normalizedDir + '/';
          if (favPath === normalizedDir) shouldInclude = false;
          else if (favPath.startsWith(prefix)) {
            const rest = favPath.slice(prefix.length);
            const parts = rest.split('/');
            if (parts.length > 1) shouldInclude = false;
          } else {
            shouldInclude = false;
          }
        }
        if (!shouldInclude) continue;

        const directFile = files.find((f) => f.relativePath === favPath);
        if (directFile) {
          if (type === 'all' || directFile.type === type) {
            favoriteFilesMap.set(favPath, directFile);
          }
        } else {
          const filesUnderPath = files.filter((f) =>
            f.relativePath.startsWith(favPath + '/'),
          );
          if (filesUnderPath.length > 0) {
            const filtered = filesUnderPath.filter(
              (f) => type === 'all' || f.type === type,
            );
            if (filtered.length > 0) {
              favoriteFoldersMap.set(favPath, filtered);
            }
          }
        }
      }

      if (mode === 'flat') {
        allItems = Array.from(favoriteFilesMap.values()).map((f) =>
          this.mapFileItem(f, playStatsMap, thumbPrefix, {
            isFavorite: true,
            url:
              '/media/' +
              f.relativePath.split('/').map(encodeURIComponent).join('/'),
          }),
        );
      } else {
        const folders: FolderItem[] = Array.from(
          favoriteFoldersMap.entries(),
        ).map(([folderPath, filesInFolder]) => {
          const abs = safeResolveRel(this.cfg.mediaRoot!, folderPath);
          const id = Buffer.from(abs).toString('base64');
          const sample = filesInFolder[0];
          const thumb = `${thumbPrefix}?path=${encodeURIComponent(sample.relativePath)}`;
          return {
            id,
            name: path.basename(folderPath),
            relativePath: folderPath,
            count: filesInFolder.length,
            thumb,
            type: 'folder',
            isDir: true,
            size: filesInFolder.reduce((sum, f) => sum + (f.size || 0), 0),
            isFavorite: true,
          };
        });

        const favFiles = Array.from(favoriteFilesMap.values()).map((f) =>
          this.mapFileItem(f, playStatsMap, thumbPrefix, {
            isFavorite: true,
            url:
              '/media/' +
              f.relativePath.split('/').map(encodeURIComponent).join('/'),
          }),
        );
        allItems = [...folders, ...favFiles];
      }
    }

    allItems = this.sortItems(allItems, sortBy, sortOrder);
    return this.applyPagination(allItems, offset, limit);
  }
}
