import fs from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'
import { execFile } from 'child_process'
import ffmpegStatic from 'ffmpeg-static'

/**
 * Batch AVI to MP4 converter tool
 * 递归扫描目录，将所有 AVI 文件转码为 MP4 并替换原文件
 */

let FFMPEG_PATH = ffmpegStatic || null

async function ensureFfmpeg() {
  if (FFMPEG_PATH && typeof FFMPEG_PATH === 'string' && FFMPEG_PATH.length > 0) {
    try {
      await fs.access(FFMPEG_PATH)
      try {
        await fs.chmod(FFMPEG_PATH, 0o755)
      } catch (e) {
        // Ignore chmod errors
      }
      console.log('[ffmpeg] Using bundled ffmpeg:', FFMPEG_PATH)
      return FFMPEG_PATH
    } catch (e) {
      console.warn('[ffmpeg] Bundled ffmpeg not accessible:', String(e))
      FFMPEG_PATH = null
    }
  }

  // Try system ffmpeg
  return new Promise((resolve, reject) => {
    execFile('which', ['ffmpeg'], (err, stdout, stderr) => {
      if (!err) {
        const p = String(stdout || '').trim()
        if (p && p.length > 0) {
          console.log('[ffmpeg] Using system ffmpeg:', p)
          FFMPEG_PATH = p
          return resolve(FFMPEG_PATH)
        }
      }
      const errMsg = stderr || String(err) || 'ffmpeg not found'
      reject(new Error(`FFmpeg binary not available: ${errMsg}`))
    })
  })
}

/**
 * 递归扫描目录找出所有 AVI 文件
 * @param {string} dir - 要扫描的目录
 * @returns {Promise<string[]>} - AVI 文件的绝对路径数组
 */
async function findAviFiles(dir) {
  const aviFiles = []

  async function scan(currentDir) {
    try {
      const entries = await fs.readdir(currentDir, { withFileTypes: true })

      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name)

        if (entry.isDirectory()) {
          // 递归扫描子目录
          await scan(fullPath)
        } else if (entry.isFile()) {
          // 检查是否为 AVI 文件
          const ext = path.extname(entry.name).toLowerCase()
          if (ext === '.avi') {
            aviFiles.push(fullPath)
          }
        }
      }
    } catch (err) {
      console.error(`[Error] Failed to scan directory ${currentDir}:`, err.message)
    }
  }

  await scan(dir)
  return aviFiles
}

/**
 * 将单个 AVI 文件转码为 MP4
 * @param {string} aviPath - AVI 文件的绝对路径
 * @param {string} mp4Path - 输出 MP4 文件的绝对路径
 * @returns {Promise<boolean>} - 转码是否成功
 */
async function transcodeAviToMp4(aviPath, mp4Path) {
  return new Promise((resolve) => {
    const ff = FFMPEG_PATH
    if (!ff || typeof ff !== 'string') {
      console.error(`[Error] FFmpeg not available for ${path.basename(aviPath)}`)
      return resolve(false)
    }

    const args = [
      '-i', aviPath,
      '-c:v', 'libx264',
      '-preset', 'fast', // 加快速度
      '-crf', '23',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-y',
      mp4Path
    ]

    const startTime = Date.now()
    console.log(`[Converting] ${path.basename(aviPath)} → ${path.basename(mp4Path)}`)

    execFile(ff, args, { windowsHide: true, timeout: 3600000 }, (err, stdout, stderr) => {
      if (err) {
        console.error(`[Error] Failed to convert ${path.basename(aviPath)}:`, stderr || String(err))
        return resolve(false)
      }

      const duration = ((Date.now() - startTime) / 1000).toFixed(2)
      console.log(`[✓ Done] ${path.basename(aviPath)} (${duration}s)`)
      resolve(true)
    })
  })
}

/**
 * 批量转码并替换 AVI 文件
 * @param {string} rootDir - 根目录路径
 * @param {object} options - 选项
 * @returns {Promise<object>} - 转码结果统计
 */
async function batchConvertAvi(rootDir, options = {}) {
  const {
    dryRun = false, // 仅列出要转码的文件，不实际转码
    parallel = 1, // 并行转码数量
    skipExisting = true, // 如果 MP4 已存在则跳过
  } = options

  console.log('\n╔════════════════════════════════════════╗')
  console.log('║   Batch AVI to MP4 Converter           ║')
  console.log('╚════════════════════════════════════════╝\n')

  // 验证目录
  if (!existsSync(rootDir)) {
    console.error(`[Error] Directory not found: ${rootDir}`)
    return { success: false, total: 0, converted: 0, skipped: 0, failed: 0 }
  }

  // 确保 FFmpeg 可用
  try {
    await ensureFfmpeg()
  } catch (err) {
    console.error(`[Error] ${err.message}`)
    return { success: false, total: 0, converted: 0, skipped: 0, failed: 0 }
  }

  // 找出所有 AVI 文件
  console.log(`[Scanning] Searching for AVI files in: ${rootDir}`)
  const aviFiles = await findAviFiles(rootDir)

  if (aviFiles.length === 0) {
    console.log('[Info] No AVI files found.')
    return { success: true, total: 0, converted: 0, skipped: 0, failed: 0 }
  }

  console.log(`[Found] ${aviFiles.length} AVI file(s) to process\n`)

  // 列出要转码的文件
  for (let i = 0; i < aviFiles.length; i++) {
    console.log(`  ${i + 1}. ${aviFiles[i]}`)
  }
  console.log()

  if (dryRun) {
    console.log('[DryRun] No files were converted.')
    return { success: true, total: aviFiles.length, converted: 0, skipped: 0, failed: 0 }
  }

  // 转码统计
  let converted = 0
  let skipped = 0
  let failed = 0

  // 按并行度进行转码
  console.log(`[Starting] Converting with parallel jobs: ${parallel}\n`)

  for (let i = 0; i < aviFiles.length; i += parallel) {
    const batch = aviFiles.slice(i, Math.min(i + parallel, aviFiles.length))
    const promises = batch.map(async (aviPath) => {
      const ext = path.extname(aviPath)
      const mp4Path = aviPath.slice(0, -ext.length) + '.mp4'

      // 检查 MP4 是否已存在
      if (skipExisting && existsSync(mp4Path)) {
        console.log(`[Skipped] ${path.basename(aviPath)} (MP4 already exists)`)
        skipped++
        return
      }

      // 执行转码
      const success = await transcodeAviToMp4(aviPath, mp4Path)

      if (!success) {
        failed++
        return
      }

      // 转码成功，删除原 AVI 文件
      try {
        await fs.unlink(aviPath)
        console.log(`[Deleted] Original AVI file removed: ${path.basename(aviPath)}`)
        converted++
      } catch (err) {
        console.error(`[Error] Failed to delete ${path.basename(aviPath)}:`, err.message)
        failed++
        // 尝试删除已生成的 MP4（转码成功但删除原文件失败）
        try {
          await fs.unlink(mp4Path)
          console.log(`[Cleanup] Removed incomplete MP4 file`)
        } catch (e) {
          // Ignore cleanup errors
        }
      }
    })

    await Promise.all(promises)
  }

  // 输出统计
  console.log('\n╔════════════════════════════════════════╗')
  console.log('║          Conversion Complete            ║')
  console.log('╚════════════════════════════════════════╝')
  console.log(`Total:     ${aviFiles.length}`)
  console.log(`Converted: ${converted}`)
  console.log(`Skipped:   ${skipped}`)
  console.log(`Failed:    ${failed}`)
  console.log(`Success:   ${converted === aviFiles.length ? '✓ Yes' : '✗ No'}\n`)

  return {
    success: failed === 0,
    total: aviFiles.length,
    converted,
    skipped,
    failed,
  }
}

/**
 * CLI 入口
 */
async function main() {
  const args = process.argv.slice(2)

  if (args.length === 0) {
    console.log('Usage: node batch-convert-avi.js <directory> [options]')
    console.log('\nOptions:')
    console.log('  --dry-run       Only list files, do not convert')
    console.log('  --parallel N    Number of parallel conversions (default: 1)')
    console.log('  --force         Overwrite existing MP4 files')
    console.log('\nExample:')
    console.log('  node batch-convert-avi.js /path/to/media')
    console.log('  node batch-convert-avi.js /path/to/media --dry-run')
    console.log('  node batch-convert-avi.js /path/to/media --parallel 2')
    process.exit(1)
  }

  const rootDir = path.resolve(args[0])
  const options = {
    dryRun: args.includes('--dry-run'),
    skipExisting: !args.includes('--force'),
    parallel: 1,
  }

  // 解析 --parallel 参数
  const parallelIdx = args.indexOf('--parallel')
  if (parallelIdx !== -1 && args[parallelIdx + 1]) {
    const num = parseInt(args[parallelIdx + 1])
    if (!isNaN(num) && num > 0) {
      options.parallel = Math.min(num, 8) // 最多 8 并行
    }
  }

  const result = await batchConvertAvi(rootDir, options)
  process.exit(result.success ? 0 : 1)
}

// 如果直接运行此脚本
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(err => {
    console.error('[Fatal Error]', err)
    process.exit(1)
  })
}

// 导出函数供其他模块使用
export { batchConvertAvi, findAviFiles, transcodeAviToMp4, ensureFfmpeg }
