import path from 'path'
import fs from 'fs/promises'
import { existsSync } from 'fs'
import { config } from '../config.js'

/**
 * Move a file or directory to the trash directory.
 * Handles cross-device moves via copy+delete fallback.
 *
 * @param {string} absPath - Absolute path to the file/directory
 * @returns {Promise<string>} Final destination path in trash
 */
export async function moveToTrash(absPath: string) {
  const rel = path.relative(config.mediaRoot, absPath)
  const dest = path.join(config.mediaTrash, rel)
  await fs.mkdir(path.dirname(dest), { recursive: true })

  let finalDest = dest
  if (existsSync(finalDest)) {
    const ts = Date.now()
    const ext = path.extname(finalDest)
    finalDest = finalDest.replace(new RegExp(`${ext}$`), `.${ts}${ext}`)
  }

  try {
    await fs.rename(absPath, finalDest)
  } catch (err) {
    // Cross-device fallback
    if ((err as any).code === 'EXDEV') {
      const stat = await fs.stat(absPath)
      if (stat.isDirectory()) {
        await fs.cp(absPath, finalDest, { recursive: true })
        await fs.rm(absPath, { recursive: true })
      } else {
        await fs.copyFile(absPath, finalDest)
        await fs.unlink(absPath)
      }
    } else {
      throw err
    }
  }

  return finalDest
}

/**
 * Ensure trash directory exists.
 * @returns {Promise<void>}
 */
export async function ensureTrashDir() {
  try {
    await fs.mkdir(config.mediaTrash, { recursive: true })
  } catch (e) {
    /* ignore */
  }
}
