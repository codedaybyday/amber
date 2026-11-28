import fs from 'fs-extra';
import path from 'path';
// import { fileURLToPath } from 'url'
import { Injectable } from '@nestjs/common';

/** Per-video playback statistics */
export interface PlayStats {
  playCount: number;
  /** 1-second granularity heatmap: heatmap[i] = times second i was watched */
  heatmap: number[];
}

@Injectable()
export class PlaybackService {
  declare cachedStats: Map<string, PlayStats> | null;
  declare PLAYBACK_FILE: string;
  constructor() {
    this.cachedStats = null;
    // ! 需要优化，收敛到常量
    // this.__dirname = path.dirname(fileURLToPath(import.meta.url))
    this.PLAYBACK_FILE = path.join(__dirname, '..', '..', '.playback.json');
  }

  /**
   * Load playback stats from disk.
   */
  async loadPlayStats(): Promise<Map<string, PlayStats>> {
    try {
      if (fs.existsSync(this.PLAYBACK_FILE)) {
        const content = await fs.readFile(this.PLAYBACK_FILE, {
          encoding: 'utf-8',
        });
        // eslint-disable-next-line
        const data = JSON.parse(content);
        const map = new Map<string, PlayStats>();
        for (const [key, value] of Object.entries(data)) {
          const v = value;
          map.set(key, {
            // eslint-disable-next-line
            playCount: v.playCount ?? 0,
            // eslint-disable-next-line
            heatmap: Array.isArray(v.heatmap) ? v.heatmap : [],
          });
        }
        return map;
      }
    } catch (e: any) {
      // eslint-disable-next-line
      console.warn('Failed to load playback stats:', e.message);
    }
    return new Map();
  }

  async getCachedPlayStats(): Promise<Map<string, PlayStats>> {
    if (!this.cachedStats) {
      this.cachedStats = await this.loadPlayStats();
    }
    return this.cachedStats!;
  }
}
