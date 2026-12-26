import path from 'path';
import { Test } from '@nestjs/testing';
import { ListService } from './list.service';
import { ListQueryDto } from './dto';
import { getCachedFiles } from '../../common/utils/media-scan.util';
import appConfig from '../../config/app.config';
import { FavoritesService } from '../favorites/favorites.service';
import { PlaybackService } from '../playback/playback.service';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('../../common/utils/media-scan.util', () => ({
  getCachedFiles: jest.fn(),
  safeResolveRel: (root: string, rel: string) => path.resolve(root, rel),
}));

// 隔离 Prisma 生成产物（Jest 不解析其 ESM .js 后缀），本用例不涉及数据库
jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

const scannedFiles = [
  {
    id: 'video-id',
    name: 'fav-video.mp4',
    relativePath: 'fav-video.mp4',
    url: '/media-files/fav-video.mp4',
    type: 'video',
    ext: '.mp4',
    size: 100,
    mtime: 1,
  },
  {
    id: 'folder-video-id',
    name: 'clip.mp4',
    relativePath: 'fav-folder/clip.mp4',
    url: '/media-files/fav-folder/clip.mp4',
    type: 'video',
    ext: '.mp4',
    size: 200,
    mtime: 2,
  },
];

describe('ListService.getFavorites', () => {
  let service: ListService;

  beforeEach(async () => {
    jest.mocked(getCachedFiles).mockResolvedValue(scannedFiles);

    const moduleRef = await Test.createTestingModule({
      providers: [
        ListService,
        {
          provide: appConfig.KEY,
          useValue: { mediaRoot: '/media', fileCacheTTL: 300000 },
        },
        {
          provide: FavoritesService,
          useValue: {
            getCachedMetadata: jest.fn().mockResolvedValue({
              favorites: new Set(['fav-video.mp4', 'fav-folder']),
            }),
            isDirFavorite: jest.fn().mockReturnValue(false),
          },
        },
        {
          provide: PlaybackService,
          useValue: {
            getCachedPlayStats: jest.fn().mockResolvedValue(new Map()),
          },
        },
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();

    service = moduleRef.get(ListService);
  });

  const query = (mode: 'flat' | 'folder'): ListQueryDto => ({
    type: 'all',
    dir: '',
    offset: 0,
    limit: 50,
    sortBy: 'name',
    sortOrder: 'asc',
    mode,
  });

  it('flat 模式下收藏视频返回 /media-files 媒体地址', async () => {
    const result = await service.getFavorites(query('flat'));

    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      relativePath: 'fav-video.mp4',
      url: '/media-files/fav-video.mp4',
      isFavorite: true,
    });
  });

  it('folder 模式下收藏视频与文件夹均不使用失效的 /media/ 地址', async () => {
    const result = await service.getFavorites(query('folder'));

    expect(result.items).toHaveLength(2);
    const fileItems = result.items.filter(
      (item) => !('isDir' in item && item.isDir),
    );
    expect(fileItems).toHaveLength(1);
    expect(fileItems[0]).toMatchObject({
      relativePath: 'fav-video.mp4',
      url: '/media-files/fav-video.mp4',
      isFavorite: true,
    });
    expect(result.items.find((item) => item.isDir)).toMatchObject({
      relativePath: 'fav-folder',
      isFavorite: true,
    });
  });
});
