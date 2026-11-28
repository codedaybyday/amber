import path from 'path';
import fs from 'fs-extra';
import appConfig from '../../config/app.config';

/**
 * Move a file or directory to the trash directory.
 * Handles cross-device moves via copy+delete fallback.
 *
 * @param {string} absPath - Absolute path to the file/directory
 * @returns {Promise<string>} Final destination path in trash
 */
export async function moveToTrash(absPath: string) {
  // ! 这里要执行一下，要放在运行时，如果在文件的最开头会获取后不到，因为那会还没有注入到 ConfigModule
  const cfg = appConfig();
  console.log('from', cfg.mediaRoot);
  const rel = path.relative(cfg.mediaRoot!, absPath);
  const dest = path.join(cfg.mediaTrash, rel);
  await fs.mkdir(path.dirname(dest), { recursive: true });

  let finalDest = dest;
  if (fs.existsSync(finalDest)) {
    const ts = Date.now();
    const ext = path.extname(finalDest);
    finalDest = finalDest.replace(new RegExp(`${ext}$`), `.${ts}${ext}`);
  }

  try {
    console.log('moveToTrash', absPath, finalDest);
    await fs.rename(absPath, finalDest);
  } catch (err: unknown) {
    // Cross-device fallback
    if ((err as NodeJS.ErrnoException).code! === 'EXDEV') {
      const stat = await fs.stat(absPath);
      if (stat.isDirectory()) {
        await fs.copy(absPath, finalDest);
        await fs.rm(absPath, { recursive: true });
      } else {
        await fs.copyFile(absPath, finalDest);
        await fs.unlink(absPath);
      }
    } else {
      throw err;
    }
  }

  return finalDest;
}

/**
 * Ensure trash directory exists.
 * @returns {Promise<void>}
 */
export async function ensureTrashDir() {
  const cfg = appConfig();
  try {
    await fs.mkdir(cfg.mediaTrash, { recursive: true });
  } catch (e) {
    console.log('[ensureTrashDir]:', e);
    /* ignore */
  }
}
