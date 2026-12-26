import path from 'path';
import fs from 'fs-extra';

type TrashOptions = {
  mediaRoot: string;
  mediaTrash: string;
};

/**
 * Move a file or directory to the trash directory.
 * Handles cross-device moves via copy+delete fallback.
 */
export async function moveToTrash(absPath: string, opts: TrashOptions) {
  const mediaRoot = path.resolve(opts.mediaRoot);
  const mediaTrash = path.resolve(opts.mediaTrash);
  const abs = path.resolve(absPath);
  const rel = path.relative(mediaRoot, abs);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('invalid trash source path');
  }

  const dest = path.join(mediaTrash, rel);
  await fs.mkdir(path.dirname(dest), { recursive: true });

  let finalDest = dest;
  if (await fs.pathExists(finalDest)) {
    const ts = Date.now();
    const ext = path.extname(finalDest);
    const base = ext ? finalDest.slice(0, -ext.length) : finalDest;
    finalDest = `${base}.${ts}${ext}`;
  }

  try {
    await fs.rename(abs, finalDest);
  } catch (err: unknown) {
    // Cross-device fallback
    if ((err as NodeJS.ErrnoException).code === 'EXDEV') {
      const stat = await fs.stat(abs);
      if (stat.isDirectory()) {
        await fs.copy(abs, finalDest);
        await fs.rm(abs, { recursive: true });
      } else {
        await fs.copyFile(abs, finalDest);
        await fs.unlink(abs);
      }
    } else {
      throw err;
    }
  }

  return finalDest;
}

export async function ensureTrashDir(mediaTrash: string) {
  await fs.mkdir(path.resolve(mediaTrash), { recursive: true });
}
