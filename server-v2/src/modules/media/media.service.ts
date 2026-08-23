import path from 'path';
import { Injectable, Inject } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import appConfig from 'src/config/app.config';
import crypto from 'crypto';
import sharp from 'sharp';
import fs, {constants as fsConstants} from 'fs-extra';
import ffmpegStatic from 'ffmpeg-static';
import { execFile } from 'child_process';

let FFMPEG_PATH = ffmpegStatic || null

@Injectable()
export class MediaService {
  constructor(@Inject(appConfig.KEY) private cfg: ConfigType<typeof appConfig>) {
    /** Ensure thumb directory exists */
    ;(async () => {
      try {
        await fs.mkdir(cfg.thumbDir, { recursive: true })
      } catch (e: any) {
        /* ignore */
      }
    })()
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
      .digest('hex')
    return path.join(this.cfg.thumbDir, h + '.jpg');
  }

  /**
   * Generate a JPEG thumbnail from an image.
   * @param {string} absPath
   * @param {string} outPath
   * @returns {Promise<void>}
   */
  private async generateImageThumb(absPath: string, outPath: string) {
    await sharp(absPath).resize({ width: 640 }).jpeg({ quality: 80 }).toFile(outPath);
  }

  /**
   * Generate a JPEG thumbnail from a video (first frame at ~1s).
   * @param {string} absPath
   * @param {string} outPath
   * @returns {Promise<void>}
   */
  private async generateVideoThumb(absPath: string, outPath: string) {
    const ff = await this.ensureFfmpeg();

    if (!ff || typeof ff !== 'string') {
      throw new Error('ffmpeg binary not available or invalid path');
    }

    return new Promise<void>((resolve: () => void, reject) => {
      const args = [
        '-ss', '00:00:01',
        '-i', absPath,
        '-frames:v', '1',
        '-q:v', '2',
        '-vf', 'scale=640:-1',
        '-y',
        outPath,
      ]
      execFile(ff, args, { windowsHide: true }, (err, _stdout, stderr) => {
        if (err) {
          const errMsg = stderr || String(err);
          return reject(new Error(`ffmpeg error: ${errMsg}`));
        }
        resolve();
      })
    })
  }

  /**
   * Ensure ffmpeg binary is available. Tries bundled ffmpeg-static first,
   * then falls back to system ffmpeg.
   * @returns {Promise<string>}
   */
  private async ensureFfmpeg() {
    if (FFMPEG_PATH && typeof FFMPEG_PATH === 'string' && FFMPEG_PATH.length > 0) {
      try {
        await fs.access(FFMPEG_PATH, fsConstants.F_OK)
        try {
          await fs.chmod(FFMPEG_PATH, 0o755)
        } catch (e: any) {
          /* ignore */
        }
        console.log('[ffmpeg] Using bundled ffmpeg:', FFMPEG_PATH)
        return FFMPEG_PATH
      } catch (e: any) {
        console.warn('[ffmpeg] Bundled ffmpeg not accessible:', String(e))
        FFMPEG_PATH = null
      }
    }

    return new Promise<void>((resolve: () => void, reject) => {
      execFile('which', ['ffmpeg'], (err, stdout, stderr) => {
        if (!err) {
          const p = String(stdout || '').trim()
          if (p && p.length > 0) {
            console.log('[ffmpeg] Using system ffmpeg:', p)
            FFMPEG_PATH = p
            resolve()
          }
        }
        const errMsg = stderr || String(err) || 'ffmpeg not found'
        reject(new Error(`FFmpeg binary not available: ${errMsg}`))
      })
    });
  }

  thumb(type: 'image' | 'video', abs: string, outPath: string) {
    if (type === 'image') {
      return this.generateImageThumb(abs, outPath);
    }

    if (type === 'video') {
      return this.generateVideoThumb(abs, outPath);
    }

    return null;
  }
}