import fs from 'fs-extra';
import { Injectable, Inject } from '@nestjs/common';
import appConfig from 'src/config/app.config';
import { type ConfigType } from '@nestjs/config';

type Metadata = { favorites: Set<string> };
type CachedMetadata = Metadata | null;

@Injectable()
export class FavoritesService {
  declare cachedMetadata?: CachedMetadata;
  constructor(
    @Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>,
  ) {
    this.cachedMetadata = null;
  }

  async getCachedMetadata(): Promise<Metadata> {
    if (!this.cachedMetadata) {
      this.cachedMetadata = await this.loadMetadata();
    }
    return this.cachedMetadata;
  }

  /**
   * Load metadata from disk.
   * @returns {Promise<{ favorites: Set<string> }>}
   */
  async loadMetadata(): Promise<Metadata> {
    try {
      if (fs.existsSync(this.cfg.metadataFile)) {
        const content = await fs.readFile(this.cfg.metadataFile, 'utf-8');
        const data = JSON.parse(content) as { favorites?: string[] };
        return { favorites: new Set(data.favorites ?? []) };
      }
    } catch (e) {
      console.warn(
        'Failed to load metadata:',
        (e as NodeJS.ErrnoException).message,
      );
    }
    return { favorites: new Set<string>() };
  }
  /**
   * Save metadata to disk.
   * @param {{ favorites: Set<string> }} metadata
   * @returns {Promise<void>}
   */
  async saveMetadata(metadata: Metadata): Promise<void> {
    try {
      const data = {
        favorites: Array.from(metadata.favorites),
      };

      console.log('metadataFile', this.cfg.metadataFile);
      await fs.writeFile(this.cfg.metadataFile, JSON.stringify(data, null, 2));
    } catch (e) {
      console.error('Failed to save metadata:', (e as Error).message);
    }
  }

  /**
   * Clear the metadata cache (e.g. for testing).
   */
  clearMetadataCache() {
    this.cachedMetadata = null;
  }

  isDirFavorite(normalized: string, favorites?: Set<string>) {
    if (!normalized || !favorites) return false;
    if (favorites.has(normalized)) return true;
    const parts = normalized.split('/');
    for (let i = parts.length - 1; i >= 0; i--) {
      const ancestor = parts.slice(0, i + 1).join('/');
      if (favorites.has(ancestor)) return true;
    }
    return false;
  }
}
