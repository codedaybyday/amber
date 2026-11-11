#!/usr/bin/env node
import fs from 'fs/promises';
import { existsSync, constants as fsConstants } from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import ffmpegStatic from 'ffmpeg-static';

/**
 * MP4 浏览器兼容性检测 / 转换脚本
 *
 * 浏览器友好的 MP4 要求：
 * - 视频编码 H.264 (AVC)
 * - 音频编码 AAC / MP3 / AC3
 * - moov 原子位于 mdat 之前（faststart），否则无法边下边播
 *
 * 用法：node mp4-checker.js <目录> [选项]
 */

const execFileAsync = promisify(execFile);

const COMPATIBLE_VIDEO_CODECS = new Set(['h264']);
const COMPATIBLE_AUDIO_CODECS = new Set(['aac', 'mp3', 'ac3']);

/** 码率/预设等编码参数默认值 */
const DEFAULTS = {
  preset: 'medium',
  videoBitrate: '2M',
  audioBitrate: '128k',
  parallel: 1,
  keepBackup: true,
};

let FFMPEG_PATH = ffmpegStatic || null;
let FFPROBE_PATH = null;

/**
 * 定位 ffmpeg 可执行文件：优先 ffmpeg-static，回退系统 ffmpeg
 * @returns {Promise<string>}
 */
export async function ensureFfmpeg() {
  if (FFMPEG_PATH) {
    try {
      await fs.access(FFMPEG_PATH, fsConstants.X_OK);
      return FFMPEG_PATH;
    } catch {
      FFMPEG_PATH = null;
    }
  }

  try {
    const { stdout } = await execFileAsync('which', ['ffmpeg']);
    const p = String(stdout || '').trim();
    if (p) FFMPEG_PATH = p;
  } catch {
    /* ignore */
  }

  if (!FFMPEG_PATH) throw new Error('FFmpeg binary not available (未找到 ffmpeg)');
  return FFMPEG_PATH;
}

/**
 * 定位 ffprobe。ffmpeg-static 只带 ffmpeg，需单独探测同目录或系统 PATH。
 * @param {string} ffmpegPath
 * @returns {Promise<string|null>} 找不到返回 null，调用方回退解析 ffmpeg 输出
 */
export async function ensureFfprobe(ffmpegPath) {
  if (FFPROBE_PATH) return FFPROBE_PATH;

  const candidates = [
    path.join(path.dirname(ffmpegPath), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe'),
  ];
  for (const c of candidates) {
    try {
      await fs.access(c, fsConstants.X_OK);
      FFPROBE_PATH = c;
      return FFPROBE_PATH;
    } catch {
      /* ignore */
    }
  }

  try {
    const { stdout } = await execFileAsync('which', ['ffprobe']);
    const p = String(stdout || '').trim();
    if (p) FFPROBE_PATH = p;
  } catch {
    /* ignore */
  }

  return FFPROBE_PATH;
}

/**
 * 规范化编码名（统一小写，合并 h264/avc1/avc 等别名）
 * @param {string | null | undefined} codecName
 * @returns {string}
 */
export function normalizeCodecName(codecName) {
  const name = String(codecName || '')
    .toLowerCase()
    .trim();
  if (name.includes('h264') || name.includes('avc')) return 'h264';
  if (name.includes('h265') || name.includes('hevc')) return 'h265';
  if (name.includes('mpeg2')) return 'mpeg2';
  if (name.includes('vp9')) return 'vp9';
  if (name.includes('av1')) return 'av1';
  if (name.includes('aac')) return 'aac';
  if (name.includes('mp3') || name.includes('mpeg audio')) return 'mp3';
  if (name.includes('ac3')) return 'ac3';
  if (name.includes('vorbis') || name.includes('opus')) return 'vorbis';
  return name;
}

/**
 * 用 ffprobe 读取轨道信息
 * @param {string} filePath
 * @returns {Promise<{ video: object | null, audio: object | null }>}
 */
async function probeWithFfprobe(ffprobePath, filePath) {
  const { stdout } = await execFileAsync(
    ffprobePath,
    [
      '-v',
      'error',
      '-show_entries',
      'stream=codec_type,codec_name,width,height,r_frame_rate',
      '-of',
      'json',
      filePath,
    ],
    { maxBuffer: 1024 * 1024 * 4 }
  );
  const data = JSON.parse(stdout);
  const streams = Array.isArray(data.streams) ? data.streams : [];
  return {
    video: streams.find((s) => s.codec_type === 'video') || null,
    audio: streams.find((s) => s.codec_type === 'audio') || null,
  };
}

/**
 * ffprobe 不可用时，解析 ffmpeg -i 写在 stderr 的轨道信息
 * @param {string} filePath
 * @returns {Promise<{ video: object | null, audio: object | null }>}
 */
async function probeViaFfmpeg(ffmpegPath, filePath) {
  let stderr = '';
  try {
    // ffmpeg -i 无输出文件会以非 0 退出，轨道信息在 stderr 里
    const res = await execFileAsync(ffmpegPath, ['-hide_banner', '-i', filePath], {
      maxBuffer: 1024 * 1024 * 4,
    });
    stderr = String(res.stderr || '');
  } catch (err) {
    stderr = String(err.stderr || err.message || '');
  }

  let video = null;
  let audio = null;
  const re = /Stream #\d+:\d+.*?: (Video|Audio): ([a-z0-9_]+)/gi;
  let m;
  while ((m = re.exec(stderr)) !== null) {
    const kind = m[1].toLowerCase();
    if (kind === 'video' && !video) {
      const size = stderr.slice(m.index).match(/(\d{2,5})x(\d{2,5})/);
      video = {
        codec_name: m[2],
        width: size ? Number(size[1]) : undefined,
        height: size ? Number(size[2]) : undefined,
      };
    } else if (kind === 'audio' && !audio) {
      audio = { codec_name: m[2] };
    }
  }

  if (!video && !audio) throw new Error('无法解析媒体信息（ffprobe 与 ffmpeg 均失败）');
  return { video, audio };
}

/**
 * 读取媒体轨道信息
 * @param {string} filePath
 * @returns {Promise<{ video: object | null, audio: object | null }>}
 */
export async function getMediaInfo(filePath) {
  const ffmpegPath = await ensureFfmpeg();
  const ffprobePath = await ensureFfprobe(ffmpegPath);
  return ffprobePath
    ? probeWithFfprobe(ffprobePath, filePath)
    : probeViaFfmpeg(ffmpegPath, filePath);
}

/**
 * 读取 MP4 顶层 box 顺序
 * @param {string} filePath
 * @returns {Promise<string[]>} 顶层 box 的 type 序列
 */
async function readTopLevelBoxes(filePath) {
  const handle = await fs.open(filePath, 'r');
  try {
    const { size } = await handle.stat();
    const boxes = [];
    const header = Buffer.alloc(16);
    let offset = 0;

    while (offset < size && boxes.length < 32) {
      const { bytesRead } = await handle.read(header, 0, 16, offset);
      if (bytesRead < 8) break;

      const type = header.toString('ascii', 4, 8);
      let boxSize = header.readUInt32BE(0);

      if (boxSize === 1) {
        // 64 位长度扩展
        if (bytesRead < 16) break;
        boxSize = Number(header.readBigUInt64BE(8));
      } else if (boxSize === 0) {
        // 长度写 0 表示延伸到文件末尾
        boxSize = size - offset;
      }

      if (boxSize < 8) break;
      boxes.push(type);
      offset += boxSize;
    }

    return boxes;
  } finally {
    await handle.close();
  }
}

/**
 * 检查 moov 是否位于 mdat 之前（faststart）
 * @param {string} filePath
 * @returns {Promise<boolean>} true 表示已 faststart
 */
export async function hasFaststart(filePath) {
  try {
    const boxes = await readTopLevelBoxes(filePath);
    const moovIdx = boxes.indexOf('moov');
    const mdatIdx = boxes.indexOf('mdat');
    if (moovIdx === -1) return false;
    if (mdatIdx === -1) return true;
    return moovIdx < mdatIdx;
  } catch {
    return true; // 读不出来就不折腾
  }
}

/**
 * 检测单个 MP4 是否浏览器兼容
 * @param {string} filePath
 * @returns {Promise<object>} 检测报告
 */
export async function checkFile(filePath) {
  const info = await getMediaInfo(filePath);
  const video = info.video;
  const audio = info.audio;

  const reasons = [];
  const warnings = [];

  if (!video) reasons.push('无视频轨道');

  const videoCodec = video ? normalizeCodecName(video.codec_name) : null;
  const audioCodec = audio ? normalizeCodecName(audio.codec_name) : null;

  const videoOk = videoCodec ? COMPATIBLE_VIDEO_CODECS.has(videoCodec) : false;
  const audioOk = !audio || COMPATIBLE_AUDIO_CODECS.has(audioCodec);

  if (!videoOk) reasons.push(`视频编码 ${videoCodec || '未知'} → 需要 H.264`);
  if (audio && !audioOk) reasons.push(`音频编码 ${audioCodec} → 需要 AAC/MP3`);

  const faststart = await hasFaststart(filePath);
  if (!faststart) warnings.push('moov 位于 mdat 之后，无法边下边播');

  return {
    filePath,
    name: path.basename(filePath),
    ok: reasons.length === 0,
    faststart,
    needsFix: reasons.length > 0 || !faststart,
    needsReencode: reasons.length > 0,
    video: video
      ? {
          codec: videoCodec,
          ok: videoOk,
          width: video.width,
          height: video.height,
          frameRate: video.r_frame_rate,
        }
      : null,
    audio: audio ? { codec: audioCodec, ok: audioOk } : null,
    reasons,
    warnings,
  };
}

/**
 * 调用 ffmpeg 转码 / 重封装
 * @param {string} inputPath
 * @param {string} outputPath
 * @param {object} options
 * @param {boolean} [options.copy] - true 时只 -c copy 重封装，不重新编码
 * @returns {Promise<void>}
 */
export async function runFfmpeg(inputPath, outputPath, options = {}) {
  const {
    videoBitrate = DEFAULTS.videoBitrate,
    audioBitrate = DEFAULTS.audioBitrate,
    preset = DEFAULTS.preset,
    copy = false,
    onProgress = null,
  } = options;

  const ffmpegPath = await ensureFfmpeg();

  // 编码已兼容时只需重排 moov，-c copy 无损且快得多
  const args = copy
    ? ['-hide_banner', '-i', inputPath, '-c', 'copy', '-movflags', '+faststart', '-y', outputPath]
    : [
        '-hide_banner',
        '-i',
        inputPath,
        '-c:v',
        'libx264',
        '-b:v',
        videoBitrate,
        '-preset',
        preset,
        '-c:a',
        'aac',
        '-b:a',
        audioBitrate,
        '-movflags',
        '+faststart',
        '-y',
        outputPath,
      ];

  await new Promise((resolve, reject) => {
    const proc = execFile(
      ffmpegPath,
      args,
      { windowsHide: true, maxBuffer: 1024 * 1024 * 8 },
      (err, _stdout, stderr) => {
        if (err) {
          const tail = String(stderr || err)
            .trim()
            .split('\n')
            .slice(-3)
            .join(' ');
          return reject(new Error(tail));
        }
        resolve();
      }
    );

    if (onProgress && proc.stderr) {
      proc.stderr.on('data', (data) => {
        const m = String(data).match(/time=(\d+):(\d+):(\d+)/);
        if (m) onProgress(Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]));
      });
    }
  });
}

/**
 * 生成不冲突的路径（a.mp4 → a-1.mp4 → a-2.mp4）
 * @param {string} target
 * @returns {Promise<string>}
 */
async function uniquePath(target) {
  if (!existsSync(target)) return target;
  const ext = path.extname(target);
  const base = target.slice(0, -ext.length);
  for (let i = 1; i < 1000; i++) {
    const candidate = `${base}-${i}${ext}`;
    if (!existsSync(candidate)) return candidate;
  }
  return `${base}-${Date.now()}${ext}`;
}

/**
 * 转换单个文件并原地替换
 * @param {object} report - checkFile() 的结果
 * @param {object} options
 * @param {boolean} [options.keepBackup] - true 时原文件保留为 .backup.mp4
 * @returns {Promise<{ mode: 'reencode'|'remux', backup: string|null }>}
 */
export async function convertFile(report, options = {}) {
  const { keepBackup = DEFAULTS.keepBackup, onProgress = null } = options;
  const filePath = report.filePath;
  const mode = report.needsReencode ? 'reencode' : 'remux';

  const ext = path.extname(filePath);
  const dir = path.dirname(filePath);
  const base = path.basename(filePath, ext);
  // 临时文件加 . 前缀，避免转换中途被其他扫描任务当成正常文件
  const tempPath = path.join(dir, `.${base}.converting${ext}`);

  try {
    await runFfmpeg(filePath, tempPath, {
      ...options,
      copy: mode === 'remux',
      onProgress,
    });

    if (keepBackup) {
      const backupPath = await uniquePath(path.join(dir, `${base}.backup${ext}`));
      await fs.rename(filePath, backupPath);
      await fs.rename(tempPath, filePath);
      return { mode, backup: backupPath };
    }

    // 不保留备份：POSIX rename 原子覆盖；Windows 不允许覆盖目标，需先删
    if (process.platform === 'win32') await fs.unlink(filePath);
    await fs.rename(tempPath, filePath);
    return { mode, backup: null };
  } catch (err) {
    if (existsSync(tempPath)) await fs.unlink(tempPath).catch(() => {});
    throw err;
  }
}

/**
 * 递归收集目录下的 MP4 文件（跳过隐藏目录）
 * @param {string} dir
 * @returns {Promise<string[]>}
 */
export async function findMp4Files(dir) {
  const results = [];

  async function scan(current) {
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch (err) {
      console.error(`[Error] 无法读取目录 ${current}: ${err.message}`);
      return;
    }

    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith('.')) continue;
        await scan(full);
      } else if (entry.isFile() && path.extname(entry.name).toLowerCase() === '.mp4') {
        results.push(full);
      }
    }
  }

  await scan(dir);
  return results;
}

/**
 * 人类可读的字节数
 * @param {number} bytes
 * @returns {string}
 */
function formatSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(i === 0 ? 0 : 1)}${units[i]}`;
}

/**
 * 人类可读的时长（秒 → HH:MM:SS）
 * @param {number} sec
 * @returns {string}
 */
function formatDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * 打印帮助信息
 */
function printUsage() {
  console.log(`
用法: node mp4-checker.js <目录> [选项]

递归检测目录下的 MP4 是否浏览器兼容，并就地转换不兼容的文件。
兼容条件：H.264 视频 + AAC/MP3/AC3 音频 + moov 位于文件前部。

选项:
  --check                 只检测并打印报告，不做任何转换
  --dry-run               同 --check（列出将要处理的文件清单）
  --no-backup             转换成功后删除原文件（默认保留为 *.backup.mp4）
  --parallel N            并发转码数（默认 1，最大 8）
  --preset <name>         x264 preset（默认 medium，可选 ultrafast…veryslow）
  --video-bitrate <b>     视频码率（默认 2M）
  --audio-bitrate <b>     音频码率（默认 128k）
  -y, --yes               跳过交互确认
  -h, --help              显示本帮助

示例:
  node mp4-checker.js ~/Movies --check
  node mp4-checker.js ~/Movies
  node mp4-checker.js ~/Movies --parallel 2 --preset fast
  node mp4-checker.js ~/Movies -y --no-backup

退出码: 0 = 全部正常，1 = 存在失败或无法检测的文件
`);
}

/**
 * 解析命令行参数
 * @param {string[]} argv
 * @returns {object}
 */
export function parseArgs(argv) {
  const options = {
    dir: null,
    checkOnly: false,
    keepBackup: DEFAULTS.keepBackup,
    parallel: DEFAULTS.parallel,
    preset: DEFAULTS.preset,
    videoBitrate: DEFAULTS.videoBitrate,
    audioBitrate: DEFAULTS.audioBitrate,
    yes: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case '-h':
      case '--help':
        options.help = true;
        break;
      case '--check':
      case '--dry-run':
        options.checkOnly = true;
        break;
      case '--no-backup':
        options.keepBackup = false;
        break;
      case '-y':
      case '--yes':
        options.yes = true;
        break;
      case '--parallel':
      case '--preset':
      case '--video-bitrate':
      case '--audio-bitrate': {
        const value = argv[i + 1];
        if (!value || value.startsWith('-')) throw new Error(`${arg} 缺少参数值`);
        i++;
        if (arg === '--parallel') {
          const n = parseInt(value, 10);
          if (Number.isNaN(n) || n < 1) throw new Error('--parallel 需要正整数');
          options.parallel = Math.min(n, 8);
        } else if (arg === '--preset') {
          options.preset = value;
        } else if (arg === '--video-bitrate') {
          options.videoBitrate = value;
        } else {
          options.audioBitrate = value;
        }
        break;
      }
      default:
        if (arg.startsWith('-')) throw new Error(`未知选项: ${arg}`);
        if (options.dir) throw new Error('只能指定一个目录');
        options.dir = arg;
    }
  }

  return options;
}

/**
 * CLI 主流程
 * @param {string[]} argv
 * @returns {Promise<number>} 退出码
 */
export async function main(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (err) {
    console.error(`[Error] ${err.message}\n`);
    printUsage();
    return 1;
  }

  if (options.help) {
    printUsage();
    return 0;
  }
  if (!options.dir) {
    printUsage();
    return 1;
  }

  const rootDir = path.resolve(options.dir);
  if (!existsSync(rootDir) || !(await fs.stat(rootDir)).isDirectory()) {
    console.error(`[Error] 目录不存在: ${rootDir}`);
    return 1;
  }

  console.log('\n╔════════════════════════════════════════╗');
  console.log('║      MP4 兼容性检测 / 转换工具         ║');
  console.log('╚════════════════════════════════════════╝');
  console.log(`目录: ${rootDir}`);

  const ffmpegPath = await ensureFfmpeg();
  const ffprobePath = await ensureFfprobe(ffmpegPath);
  console.log(`ffmpeg:  ${ffmpegPath}`);
  console.log(`ffprobe: ${ffprobePath || '不可用，回退解析 ffmpeg 输出'}`);

  console.log('\n[扫描] 递归查找 MP4 文件…');
  const files = await findMp4Files(rootDir);
  if (files.length === 0) {
    console.log('[Info] 未找到 MP4 文件。\n');
    return 0;
  }
  console.log(`[Found] ${files.length} 个 MP4 文件\n`);

  // ── 检测 ────────────────────────────────────────────────
  const reports = [];
  let probeFailed = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const rel = path.relative(rootDir, file);
    try {
      const report = await checkFile(file);
      reports.push({ ...report, rel });

      const tag = !report.needsFix ? '✓' : report.needsReencode ? '✗' : '!';
      const detail = report.reasons.length
        ? report.reasons.join('; ')
        : report.faststart
          ? ''
          : 'moov 位置错误';
      console.log(`  [${tag}] ${rel}${detail ? ` — ${detail}` : ''}`);
    } catch (err) {
      probeFailed++;
      console.log(`  [?] ${rel} — ${err.message}`);
    }

    if ((i + 1) % 100 === 0 && i + 1 < files.length) {
      console.log(`  ... 已检测 ${i + 1}/${files.length}`);
    }
  }

  const needFix = reports.filter((r) => r.needsFix);
  const reencodeCount = needFix.filter((r) => r.needsReencode).length;

  console.log('\n────────────────────────────────────────');
  console.log(`总计:     ${files.length}`);
  console.log(`已兼容:   ${reports.length - needFix.length}`);
  console.log(
    `需处理:   ${needFix.length}（重新编码 ${reencodeCount} / 重排 moov ${needFix.length - reencodeCount}）`
  );
  console.log(`检测失败: ${probeFailed}`);
  console.log('────────────────────────────────────────');

  if (needFix.length === 0) {
    console.log('\n[Done] 所有文件均已兼容，无需转换。\n');
    return probeFailed > 0 ? 1 : 0;
  }

  if (options.checkOnly) {
    console.log('\n[--check] 未做任何转换。去掉 --check 即可开始处理。\n');
    return 0;
  }

  // ── 转换前检查 ──────────────────────────────────────────
  let totalSize = 0;
  for (const r of needFix) {
    try {
      totalSize += (await fs.stat(r.filePath)).size;
    } catch {
      /* ignore */
    }
  }

  console.log(`\n[计划] ${needFix.length} 个文件，原始体积合计 ${formatSize(totalSize)}`);
  console.log(
    `  转码参数: libx264 -b:v ${options.videoBitrate} -preset ${options.preset} -c:a aac -b:a ${options.audioBitrate}`
  );
  console.log(`  原文件:   ${options.keepBackup ? '保留为 *.backup.mp4' : '转换成功后删除'}`);
  console.log(`  并发:     ${options.parallel}`);

  // 磁盘空间预检：转码输出与源文件同量级，留 20% 余量
  if (reencodeCount > 0) {
    try {
      const stat = await fs.statfs(rootDir);
      const free = stat.bavail * stat.bsize;
      const needed = Math.ceil(totalSize * 1.2);
      if (free < needed) {
        console.error(
          `\n[Error] 磁盘可用空间不足：可用 ${formatSize(free)}，预计至少需要 ${formatSize(needed)}`
        );
        return 1;
      }
      console.log(`  磁盘可用: ${formatSize(free)}`);
    } catch {
      /* statfs 不可用则跳过检查 */
    }
  }

  // ── 交互确认 ────────────────────────────────────────────
  if (!options.yes && process.stdin.isTTY) {
    const answer = await new Promise((resolve) => {
      process.stdout.write('\n确认开始处理？(y/N) ');
      process.stdin.once('data', (d) => resolve(String(d).trim().toLowerCase()));
    });
    if (answer !== 'y' && answer !== 'yes') {
      console.log('\n[Aborted] 已取消。\n');
      return 0;
    }
  }

  // ── 转换 ────────────────────────────────────────────────
  const showProgress = Boolean(process.stdout.isTTY) && options.parallel === 1;
  console.log(`\n[开始]\n`);

  let converted = 0;
  let failed = 0;

  for (let i = 0; i < needFix.length; i += options.parallel) {
    const batch = needFix.slice(i, i + options.parallel);
    await Promise.all(
      batch.map(async (report, idx) => {
        const index = i + idx + 1;
        const label = `[${index}/${needFix.length}] ${report.rel}`;
        const started = Date.now();
        const progressLabel = showProgress ? `\r  ⏳ ${label} — ${formatDuration(0)}   ` : '';

        try {
          if (showProgress) process.stdout.write(progressLabel);
          const result = await convertFile(report, {
            keepBackup: options.keepBackup,
            preset: options.preset,
            videoBitrate: options.videoBitrate,
            audioBitrate: options.audioBitrate,
            onProgress: showProgress
              ? (sec) => {
                  process.stdout.write(`\r  ⏳ ${label} — ${formatDuration(sec)}   `);
                }
              : null,
          });

          const secs = ((Date.now() - started) / 1000).toFixed(1);
          const modeLabel = result.mode === 'remux' ? '重排 moov' : '重新编码';
          const backupLabel = result.backup ? `，备份 ${path.basename(result.backup)}` : '';
          console.log(
            `${showProgress ? '\r' : '  '}✓ ${label} — ${modeLabel} ${secs}s${backupLabel}`
          );
          converted++;
        } catch (err) {
          if (showProgress) process.stdout.write('\r');
          console.error(`  ✗ ${label} — ${err.message}`);
          failed++;
        }
      })
    );
  }

  console.log('\n────────────────────────────────────────');
  console.log(`处理成功: ${converted}`);
  console.log(`处理失败: ${failed}`);
  console.log('────────────────────────────────────────');
  if (options.keepBackup && converted > 0) {
    console.log('提示: 播放确认无误后，可自行删除 *.backup.mp4');
  }
  console.log('');

  return failed === 0 && probeFailed === 0 ? 0 : 1;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main()
    .then((code) => process.exit(code))
    .catch((err) => {
      console.error('[Fatal Error]', err);
      process.exit(1);
    });
}
