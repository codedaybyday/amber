import path from 'path';
import fs from 'fs-extra';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Inject,
  NotFoundException,
} from '@nestjs/common';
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
import { ensureTrashDir, moveToTrash } from '../../common/utils/trash.util';
import { FavoritesService } from '../../modules/favorites/favorites.service';
import { MediaService } from '../media/media.service';

@Injectable()
export class ListItemService {
  constructor(
    @Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>,
    private favoritesService: FavoritesService,
    private mediaService: MediaService,
  ) {}

  private normalizeRel(absPath: string) {
    return path
      .relative(this.cfg.mediaRoot!, absPath)
      .split(path.sep)
      .join('/');
  }

  private assertNotMediaRoot(absPath: string) {
    const root = path.resolve(this.cfg.mediaRoot!);
    const abs = path.resolve(absPath);
    if (abs === root) {
      throw new BadRequestException('invalid path');
    }
  }

  private validateNewName(newName: string) {
    if (typeof newName !== 'string' || !newName.trim()) {
      throw new BadRequestException('invalid new name');
    }
    if (
      newName === '.' ||
      newName === '..' ||
      newName.includes('/') ||
      newName.includes('\\')
    ) {
      throw new BadRequestException('invalid new name');
    }
    if (newName.length > 255) {
      throw new BadRequestException('invalid new name');
    }
    return newName;
  }

  async rename(renameDto: ListItemRenameDto) {
    const { path: relativePath, newName } = renameDto;
    const safeName = this.validateNewName(newName);

    const oldAbs = safeResolveRel(this.cfg.mediaRoot!, relativePath);
    this.assertNotMediaRoot(oldAbs);
    const oldDir = path.dirname(oldAbs);
    const newAbs = path.resolve(oldDir, safeName);
    // Ensure destination stays under media root.
    safeResolveRel(
      this.cfg.mediaRoot!,
      path.relative(this.cfg.mediaRoot!, newAbs),
    );
    this.assertNotMediaRoot(newAbs);

    let oldStat: fs.Stats;
    try {
      oldStat = await fs.stat(oldAbs);
    } catch {
      throw new NotFoundException('file not found');
    }

    if (await fs.pathExists(newAbs)) {
      throw new ConflictException('target already exists');
    }

    const oldRel = this.normalizeRel(oldAbs);
    const newRel = this.normalizeRel(newAbs);

    await fs.rename(oldAbs, newAbs);

    // Keep favorites consistent for renamed file/dir.
    const metadata = await this.favoritesService.getCachedMetadata();
    let metadataChanged = false;
    if (oldStat.isDirectory()) {
      const prefix = oldRel + '/';
      for (const favPath of Array.from(metadata.favorites)) {
        if (favPath === oldRel) {
          metadata.favorites.delete(favPath);
          metadata.favorites.add(newRel);
          metadataChanged = true;
        } else if (favPath.startsWith(prefix)) {
          metadata.favorites.delete(favPath);
          metadata.favorites.add(newRel + favPath.slice(oldRel.length));
          metadataChanged = true;
        }
      }
    } else if (metadata.favorites.has(oldRel)) {
      metadata.favorites.delete(oldRel);
      metadata.favorites.add(newRel);
      metadataChanged = true;
    }

    if (metadataChanged) {
      await this.favoritesService.saveMetadata(metadata);
    }

    clearFileCache();
    return newRel;
  }

  async dislike(body: ListItemDislikeDto) {
    const { ids, id, paths, path: singlePath } = body;

    const idList = ids ?? (id ? [id] : []);
    const pathList = paths ?? (singlePath ? [singlePath] : []);

    if (idList.length === 0 && pathList.length === 0) {
      throw new BadRequestException('missing id(s) or path(s)');
    }

    await ensureTrashDir(this.cfg.mediaTrash);

    const results: {
      moved: Array<{ from: string; to: string; relativePath: string }>;
      failed: Array<{ target: string; error: string }>;
    } = { moved: [], failed: [] };
    const metadata = await this.favoritesService.getCachedMetadata();
    let metadataChanged = false;

    const processAbs = async (absInput: string) => {
      const abs = path.resolve(absInput);
      this.assertNotMediaRoot(abs);
      const stat = await fs.stat(abs);
      const relPath = this.normalizeRel(abs);

      if (!stat.isFile() && !stat.isDirectory()) {
        throw new BadRequestException('not a file or directory');
      }

      // Remove thumbnail for files (best-effort).
      if (stat.isFile()) {
        try {
          const t = this.mediaService.thumbPathFor(abs, stat.mtimeMs);
          if (await fs.pathExists(t)) await fs.unlink(t);
        } catch {
          /* ignore */
        }
      }

      if (metadata.favorites.has(relPath)) {
        metadata.favorites.delete(relPath);
        metadataChanged = true;
      }
      if (stat.isDirectory()) {
        const prefix = relPath + '/';
        for (const favPath of Array.from(metadata.favorites)) {
          if (favPath.startsWith(prefix)) {
            metadata.favorites.delete(favPath);
            metadataChanged = true;
          }
        }
      }

      const dest = await moveToTrash(abs, {
        mediaRoot: this.cfg.mediaRoot!,
        mediaTrash: this.cfg.mediaTrash,
      });
      results.moved.push({ from: abs, to: dest, relativePath: relPath });
    };

    for (const idItem of idList) {
      try {
        const decoded = Buffer.from(String(idItem), 'base64').toString('utf8');
        const resolved = path.resolve(decoded);
        const root = path.resolve(this.cfg.mediaRoot!);
        const rel = path.relative(root, resolved);
        if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
          throw new BadRequestException('invalid id');
        }
        await processAbs(resolved);
      } catch (e) {
        results.failed.push({
          target: String(idItem),
          error: (e as Error).message,
        });
      }
    }

    for (const p of pathList) {
      try {
        const abs = safeResolveRel(this.cfg.mediaRoot!, String(p));
        await processAbs(abs);
      } catch (e) {
        results.failed.push({ target: String(p), error: (e as Error).message });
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
    this.assertNotMediaRoot(subdirAbs);
    let stat: fs.Stats;
    try {
      stat = await fs.stat(subdirAbs);
    } catch {
      throw new NotFoundException('directory not found');
    }
    if (!stat.isDirectory()) {
      throw new BadRequestException('path is not a directory');
    }

    const parentAbs = path.dirname(subdirAbs);
    const parentRel = this.normalizeRel(parentAbs);
    const sourceRel = this.normalizeRel(subdirAbs);

    const entries = await fs.readdir(subdirAbs, { withFileTypes: true });
    const conflicts: string[] = [];
    for (const entry of entries) {
      const dstPath = path.join(parentAbs, entry.name);
      if (await fs.pathExists(dstPath)) {
        conflicts.push(entry.name);
      }
    }
    if (conflicts.length > 0) {
      throw new ConflictException({
        code: 'FLATTEN_CONFLICT',
        message: 'target already exists',
        conflicts,
      });
    }

    // Move contents up one level. No deletion until all moves succeed.
    for (const entry of entries) {
      const srcPath = path.join(subdirAbs, entry.name);
      const dstPath = path.join(parentAbs, entry.name);
      await fs.move(srcPath, dstPath, { overwrite: false });
    }

    // Remove now-empty source directory.
    await fs.rmdir(subdirAbs);

    // Update favorites: move paths under sourceRel to parentRel.
    const metadata = await this.favoritesService.getCachedMetadata();
    let metadataChanged = false;
    const sourcePrefix = sourceRel + '/';
    for (const favPath of Array.from(metadata.favorites)) {
      if (favPath === sourceRel) {
        metadata.favorites.delete(favPath);
        metadataChanged = true;
      } else if (favPath.startsWith(sourcePrefix)) {
        const suffix = favPath.slice(sourcePrefix.length);
        const next = parentRel ? `${parentRel}/${suffix}` : suffix;
        metadata.favorites.delete(favPath);
        metadata.favorites.add(next);
        metadataChanged = true;
      }
    }
    if (metadataChanged) {
      await this.favoritesService.saveMetadata(metadata);
    }

    clearFileCache();
    return { ok: true, moved: entries.map((e) => e.name) };
  }
}
