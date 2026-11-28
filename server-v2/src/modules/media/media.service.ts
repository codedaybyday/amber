import path from 'path';
import { Injectable, Inject } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import appConfig from 'src/config/app.config';
import crypto from 'crypto';
import sharp from 'sharp';
import fs, { constants as fsConstants } from 'fs-extra';
import ffmpegStatic from 'ffmpeg-static';
import { execFile } from 'child_process';
// eslint-disable-next-line
let FFMPEG_PATH = ffmpegStatic || null;

@Injectable()
export class MediaService {
  constructor(
    @Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>,
  ) {
    /** Ensure thumb directory exists */
    (async () => {
      try {
        await fs.mkdir(cfg.thumbDir, { recursive: true });
      } catch (e: any) {
        console.log('mkdir error:', e);
        /* ignore */
      }
    })();
  }
  /**
   * Compute thumbnail cache path for a file.
   * @param {string} absPath
   * @param {number} mtimeMs
   * @returns {string}
   */
  thumbPathFor(absPath: string, mtimeMs: number) {
    const h = crypto
      .createHash('sha1')
      .update(absPath + '|' + String(mtimeMs))
      .digest('hex');
    return path.join(this.cfg.thumbDir, h + '.jpg');
  }

  /**
   * Generate a JPEG thumbnail from an image.
   * @param {string} absPath
   * @param {string} outPath
   * @returns {Promise<void>}
   */
  private async generateImageThumb(absPath: string, outPath: string) {
    const outDir = path.dirname(outPath);
    const baseName = path.basename(outPath);
    const tmpPath = path.join(outDir, `tmp_${baseName}`);
    await sharp(absPath)
      .resize({ width: 640 })
      .jpeg({ quality: 80 })
      .toFile(tmpPath);

    const tmpStat = await fs.stat(tmpPath);

    if (tmpStat.size <= 0) {
      throw new Error('thumb write error');
    }
    await fs.rename(tmpPath, outPath);
  }

  /**
   * Generate a JPEG thumbnail from a video (first frame at ~1s).
   * @param {string} absPath
   * @param {string} outPath
   * @returns {Promise<void>}
   */
  private async generateVideoThumb(absPath: string, outPath: string) {
    const ff = await this.ensureFfmpeg();
    const outDir = path.dirname(outPath);
    const baseName = path.basename(outPath);
    const tmpPath = path.join(outDir, `tmp_${baseName}`);

    if (!ff || typeof ff !== 'string') {
      throw new Error('ffmpeg binary not available or invalid path');
    }

    return new Promise<void>((resolve: () => void, reject) => {
      const args = [
        '-ss',
        '00:00:01',
        '-i',
        absPath,
        '-frames:v',
        '1',
        '-q:v',
        '2',
        '-vf',
        'scale=640:-1',
        '-y',
        tmpPath,
      ];
      execFile(ff, args, { windowsHide: true }, (err, _stdout, stderr) => {
        if (err) {
          const errMsg = stderr || err.message;
          reject(new Error(`ffmpeg error: ${errMsg}`));
          return;
        }
        void (async () => {
          const tmpStat = await fs.stat(tmpPath);

          if (tmpStat.size <= 0) {
            throw new Error('thumb write error');
          }
          await fs.rename(tmpPath, outPath);
          resolve();
        })().catch(reject);
      });
    });
  }

  /**
   * Ensure ffmpeg binary is available. Tries bundled ffmpeg-static first,
   * then falls back to system ffmpeg.
   * @returns {Promise<string>}
   */
  private async ensureFfmpeg() {
    if (
      FFMPEG_PATH &&
      typeof FFMPEG_PATH === 'string' &&
      FFMPEG_PATH.length > 0
    ) {
      try {
        await fs.access(FFMPEG_PATH, fsConstants.F_OK);
        try {
          await fs.chmod(FFMPEG_PATH, 0o755);
          // eslint-disable-next-line
        } catch (e: any) {
          /* ignore */
        }
        return FFMPEG_PATH;
      } catch (e: any) {
        console.warn('[ffmpeg] Bundled ffmpeg not accessible:', String(e));
        FFMPEG_PATH = null;
      }
    }

    return new Promise<void>((resolve: () => void, reject) => {
      execFile('which', ['ffmpeg'], (err, stdout, stderr) => {
        if (!err) {
          const p = String(stdout || '').trim();
          if (p && p.length > 0) {
            console.log('[ffmpeg] Using system ffmpeg:', p);
            FFMPEG_PATH = p;
            resolve();
          }
        }
        const errMsg = stderr || err?.message || 'ffmpeg not found';
        reject(new Error(`FFmpeg binary not available: ${errMsg}`));
      });
    });
  }

  async thumb(type: 'image' | 'video', abs: string, outPath: string) {
    if (['image', 'video'].includes(type)) {
      // 关键：确保输出父目录存在
      await fs.ensureDir(path.dirname(outPath));
    }
    if (type === 'image') {
      return await this.generateImageThumb(abs, outPath);
    }

    if (type === 'video') {
      return await this.generateVideoThumb(abs, outPath);
    }

    return null;
  }
}
