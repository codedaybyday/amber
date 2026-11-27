import path from 'path';
import fs from 'fs-extra';
import { Injectable, Inject, Body } from '@nestjs/common';
import appConfig from 'src/config/app.config';
import { type ConfigType } from '@nestjs/config';
import {
  ListItemRenameDto,
  ListItemDislikeDto,
  ListItemFlattenDirDto,
} from './dto';
import {
  safeResolveRel,
  clearFileCache,
} from '../../common/utils/media-scan.util';
import { ensureTrashDir } from '../../common/utils/trash.util';
import { FavoritesService } from '../../modules/favorites/favorites.service';
import { MediaService } from '../media/media.service';

@Injectable()
export class ListItemService {
  constructor(
    @Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>,
    private favoritesService: FavoritesService,
    private mediaService: MediaService,
  ) {}

  async rename(renameDto: ListItemRenameDto) {
    const { path: relativePath, newName } = renameDto;

    const oldAbs = safeResolveRel(this.cfg.mediaRoot!, relativePath);
    const oldDir = path.dirname(oldAbs);
    const newAbs = path.join(oldDir, String(newName));

    if (!newAbs.startsWith(this.cfg.mediaRoot!)) {
      throw new Error('invalid new path');
    }

    try {
      await fs.stat(oldAbs);
    } catch {
      throw new Error('file not found');
    }

    if (fs.existsSync(newAbs)) {
      throw new Error('target already exists');
    }

    await fs.rename(oldAbs, newAbs);
    clearFileCache();

    const newRelativePath = path
      .relative(this.cfg.mediaRoot!, newAbs)
      .split(path.sep)
      .join('/');

    return newRelativePath;
  }

  async dislike(@Body() body: ListItemDislikeDto) {
    const { ids, id, paths, path: singlePath } = body;

    const idList = ids || (id ? [id] : []);
    const pathList = paths || (singlePath ? [singlePath] : []);

    if (idList.length === 0 && pathList.length === 0) {
      throw new Error('missing id(s) or path(s)');
    }

    await ensureTrashDir();

    const results: {
      moved: any[];
      failed: any[];
    } = { moved: [], failed: [] };
    const metadata = await this.favoritesService.getCachedMetadata();
    let metadataChanged = false;

    const processAbs = async (abs: string) => {
      try {
        const stat = await fs.stat(abs);
        const relPath = path
          .relative(this.cfg.mediaRoot!, abs)
          .split(path.sep)
          .join('/');

        if (stat.isFile()) {
          try {
            const t = this.mediaService.thumbPathFor(abs, stat.mtimeMs);
            if (fs.existsSync(t)) await fs.unlink(t);
          } catch (e) {
            console.error('delete file failed:', e);
            /* ignore */
          }
        } else if (!stat.isDirectory()) {
          throw new Error('not a file or directory');
        }

        if (metadata!.favorites.has(relPath)) {
          metadata!.favorites.delete(relPath);
          metadataChanged = true;
        }

        if (stat.isDirectory()) {
          const prefix = relPath + '/';
          for (const favPath of metadata!.favorites) {
            if (favPath.startsWith(prefix)) {
              metadata!.favorites.delete(favPath);
              metadataChanged = true;
            }
          }
        }
        // 暂时改成硬删除
        await fs.unlink(abs);
        // const dest = await moveToTrash(abs);
        // results.moved.push({ abs, dest });
      } catch (e) {
        results.failed.push({ abs, error: String(e) });
      }
    };

    for (const idItem of idList) {
      try {
        const decoded = String(Buffer.from(String(idItem), 'base64'));
        if (!decoded.startsWith(this.cfg.mediaRoot!)) {
          results.failed.push({ id: idItem, error: 'invalid id' });
          continue;
        }
        await processAbs(decoded);
      } catch (e) {
        results.failed.push({ id: idItem, error: String(e) });
      }
    }

    for (const p of pathList) {
      try {
        const abs = safeResolveRel(this.cfg.mediaRoot!, String(p));
        await processAbs(abs);
      } catch (e) {
        results.failed.push({ path: p, error: String(e) });
      }
    }

    if (metadataChanged) {
      await this.favoritesService.saveMetadata(metadata);
    }

    clearFileCache();

    return results;
  }

  async flattenDir(body: ListItemFlattenDirDto) {
    const { dirPath } = body;

    const subdirAbs = safeResolveRel(this.cfg.mediaRoot!, dirPath);
    let stat: fs.Stats;
    try {
      stat = await fs.stat(subdirAbs);
    } catch {
      throw new Error('directory not found');
    }

    if (!stat.isDirectory()) {
      throw new Error('path is not a directory');
    }

    const parentAbs = path.dirname(subdirAbs);

    async function copyContents(src: string, dst: string) {
      const entries = await fs.readdir(src, { withFileTypes: true });
      for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const dstPath = path.join(dst, entry.name);

        if (fs.existsSync(dstPath)) {
          console.warn(`Skipping ${entry.name}: target already exists`);
          continue;
        }

        if (entry.isDirectory()) {
          await fs.mkdir(dstPath, { recursive: true });
          await copyContents(srcPath, dstPath);
        } else if (entry.isFile()) {
          await fs.copyFile(srcPath, dstPath);
        }
      }
    }

    await copyContents(subdirAbs, parentAbs);
    await fs.rm(subdirAbs, { recursive: true });
    clearFileCache();

    return true;
  }
}
