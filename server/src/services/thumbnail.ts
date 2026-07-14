import path from 'path'
import fs from 'fs/promises'
import { existsSync, constants as fsConstants } from 'fs'
import crypto from 'crypto'
import sharp from 'sharp'
import ffmpegStatic from 'ffmpeg-static'
import { execFile } from 'child_process'
import { config } from '../config.js'
import { imageExts, videoExts, safeResolveRel } from './scanner.js'

/** Ensure thumb directory exists */
;(async () => {
  try {
    await fs.mkdir(config.thumbDir, { recursive: true })
  } catch (e: any) {
    /* ignore */
  }
})()

let FFMPEG_PATH = ffmpegStatic || null

/**
 * Ensure ffmpeg binary is available. Tries bundled ffmpeg-static first,
 * then falls back to system ffmpeg.
 * @returns {Promise<string>}
 */
export async function ensureFfmpeg() {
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
  })
}

/**
 * Compute thumbnail cache path for a file.
 * @param {string} absPath
 * @param {number} mtimeMs
 * @returns {string}
 */
export function thumbPathFor(absPath: string, mtimeMs: number) {
  const h = crypto
    .createHash('sha1')
    .update(absPath + '|' + String(mtimeMs))
    .digest('hex')
  return path.join(config.thumbDir, h + '.jpg')
}

/**
 * Generate a JPEG thumbnail from an image.
 * @param {string} absPath
 * @param {string} outPath
 * @returns {Promise<void>}
 */
export async function generateImageThumb(absPath: string, outPath: string) {
  await sharp(absPath).resize({ width: 640 }).jpeg({ quality: 80 }).toFile(outPath)
}

/**
 * Generate a JPEG thumbnail from a video (first frame at ~1s).
 * @param {string} absPath
 * @param {string} outPath
 * @returns {Promise<void>}
 */
export async function generateVideoThumb(absPath: string, outPath: string) {
  const ff = await ensureFfmpeg()

  if (!ff || typeof ff !== 'string') {
    throw new Error('ffmpeg binary not available or invalid path')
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
        const errMsg = stderr || String(err)
        return reject(new Error(`ffmpeg error: ${errMsg}`))
      }
      resolve()
    })
  })
}

/**
 * Serve a thumbnail — generates and caches on first request.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function serveThumb(req: any, res: any) {
  const rel = req.query.path || req.query.p || req.query.id
  if (!rel) {
    return res.status(400).json({ error: { code: 'MISSING_PATH', message: 'missing path parameter' } })
  }

  const abs = safeResolveRel(String(rel))
  const stat = await fs.stat(abs)
  if (!stat.isFile()) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'not a file' } })
  }

  const thumbP = thumbPathFor(abs, stat.mtimeMs)
  if (existsSync(thumbP)) {
    res.setHeader('Cache-Control', 'public, max-age=86400')
    return res.sendFile(thumbP)
  }

  const ext = path.extname(abs).toLowerCase()
  if (imageExts.has(ext)) {
    await generateImageThumb(abs, thumbP)
  } else if (videoExts.has(ext)) {
    await generateVideoThumb(abs, thumbP)
  } else {
    return res.status(400).json({ error: { code: 'UNSUPPORTED_TYPE', message: 'unsupported file type' } })
  }

  res.setHeader('Cache-Control', 'public, max-age=86400')
  res.sendFile(thumbP)
}
