import path from 'path';
import fs from 'fs/promises';

/** Supported image extensions */
export const imageExts = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.bmp',
  '.svg',
]);

/** Supported video extensions */
export const videoExts = new Set([
  '.mp4',
  '.mkv',
  '.webm',
  '.mov',
  '.avi',
  '.m4v',
]);

interface ScanDirResult {
  id: string;
  name: string;
  relativePath: string;
  url: string;
  type: string;
  ext: string;
  size: number;
  mtime: number;
}
/**
 * Recursively scan a directory for media files.
 * Skips hidden directories (names starting with '.') and non-media files.
 * @param {string} dir - Directory to scan
 * @param {string} [base] - Base directory for relative path calculation
 * @returns {Promise<Array<object>>}
 */
export async function scanDir(
  dir: string,
  base = dir,
): Promise<ScanDirResult[]> {
  const results: ScanDirResult[] = [];

  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const ent of entries) {
    const absolute = path.join(dir, ent.name);

    if (ent.isDirectory()) {
      // Skip hidden directories (e.g. .XDM, .beta, .logs, .DS_Store)
      if (ent.name.startsWith('.')) continue;
      const nested = await scanDir(absolute, base);
      results.push(...nested);
    } else if (ent.isFile()) {
      // Pre-filter by extension before any further processing
      const ext = path.extname(ent.name).toLowerCase();
      const type = imageExts.has(ext)
        ? 'image'
        : videoExts.has(ext)
          ? 'video'
          : 'other';
      if (type === 'other') continue;

      const rel = path.relative(base, absolute);
      const normalizedRel = rel.split(path.sep).join('/');
      if (normalizedRel.includes('扫码')) continue;

      // ! /media-files/是新路由
      const urlPath =
        '/media-files/' +
        normalizedRel.split('/').map(encodeURIComponent).join('/');

      const stat = await fs.stat(absolute);

      results.push({
        id: Buffer.from(absolute).toString('base64'),
        name: ent.name,
        relativePath: normalizedRel,
        url: urlPath,
        type,
        ext,
        size: stat.size,
        mtime: stat.mtimeMs,
      });
    }
  }

  return results;
}

// In-memory cache
let cachedFiles: ScanDirResult[] | null = null;
let cacheAt = 0;

/**
 * Get cached file list, refreshing if TTL has expired.
 * @returns {Promise<Array<object>>}
 */
export async function getCachedFiles(
  mediaRoot: string,
  fileCacheTTL: number,
): Promise<any[]> {
  const now = Date.now();
  if (!cachedFiles || now - cacheAt > fileCacheTTL) {
    cachedFiles = await scanDir(mediaRoot);
    cachedFiles.sort((a: ScanDirResult, b: ScanDirResult) => {
      return a.name.localeCompare(b.name);
    });
    cacheAt = now;
  }
  return cachedFiles;
}

/**
 * Clear the file cache (call after mutations like rename/delete).
 */
export function clearFileCache() {
  cachedFiles = null;
  cacheAt = 0;
}

/**
 * Resolve and validate a relative path against MEDIA_ROOT.
 * Throws if the resolved path escapes MEDIA_ROOT.
 *
 * @param {string} rel - Relative path (may be URI-encoded)
 * @returns {string} Absolute path
 */
export function safeResolveRel(mediaRoot: string, rel: string) {
  if (!mediaRoot || typeof mediaRoot !== 'string') {
    throw new Error('invalid media root');
  }
  if (!rel || typeof rel !== 'string') throw new Error('missing path');

  const root = path.resolve(mediaRoot);
  // NOTE: Callers pass already-decoded paths (from req.body JSON or locally constructed).
  // Calling decodeURIComponent here would corrupt paths containing literal %XX sequences.
  const abs = path.resolve(root, rel);
  const relative = path.relative(root, abs);

  // Allow the root itself (empty relative) and any descendant path.
  if (
    relative !== '' &&
    (relative.startsWith('..') || path.isAbsolute(relative))
  ) {
    throw new Error('invalid path');
  }

  return abs;
}
