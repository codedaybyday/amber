import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs/promises';
import { existsSync, constants as fsConstants } from 'fs';
import ffmpegStatic from 'ffmpeg-static';

const execFileAsync = promisify(execFile);

/**
 * MP4 兼容性检测和转换模块
 * 
 * 浏览器兼容的 MP4 要求：
 * - 视频编码：H.264 (AVC)
 * - 音频编码：AAC 或 MP3
 * - moov 原子应在文件开头以支持快速启动
 */

class MP4Checker {
  constructor(ffmpegPath) {
    this.ffmpegPath = ffmpegPath;
    this.compatibleVideoCodecs = new Set(['h264', 'avc1', 'avc']);
    this.compatibleAudioCodecs = new Set(['aac', 'mp3', 'ac3']);
  }

  /**
   * 获取 FFmpeg 路径（优先使用依赖中的二进制文件）
   */
  static async getFFmpegPath() {
    // 首先尝试使用 ffmpeg-static
    if (ffmpegStatic && typeof ffmpegStatic === 'string' && ffmpegStatic.length > 0) {
      try {
        await fs.access(ffmpegStatic, fsConstants.F_OK);
        // 确保可执行
        try {
          await fs.chmod(ffmpegStatic, 0o755);
        } catch (e) {
          // 忽略 chmod 错误
        }
        console.log('[mp4-checker] Using bundled ffmpeg:', ffmpegStatic);
        return ffmpegStatic;
      } catch (err) {
        console.warn('[mp4-checker] Bundled ffmpeg not accessible');
      }
    }

    // 回退到系统 ffmpeg
    return new Promise((resolve, reject) => {
      execFile('which', ['ffmpeg'], (err, stdout, stderr) => {
        if (!err) {
          const p = String(stdout || '').trim();
          if (p && p.length > 0) {
            console.log('[mp4-checker] Using system ffmpeg:', p);
            return resolve(p);
          }
        }
        reject(new Error('FFmpeg binary not available'));
      });
    });
  }

  /**
   * 使用 ffprobe 获取媒体信息
   */
  async getMediaInfo(filePath) {
    try {
      const ffprobePath = this.ffmpegPath.replace('ffmpeg', 'ffprobe');
      
      const { stdout } = await execFileAsync(ffprobePath, [
        '-v', 'error',
        '-select_streams', 'v:0',
        '-select_streams', 'a:0',
        '-show_entries', 'stream=codec_name,codec_type,width,height,r_frame_rate',
        '-of', 'json',
        filePath
      ]);

      const data = JSON.parse(stdout);
      return {
        streams: data.streams || [],
        video: data.streams?.find(s => s.codec_type === 'video'),
        audio: data.streams?.find(s => s.codec_type === 'audio')
      };
    } catch (err) {
      console.error('[mp4-checker] ffprobe error:', err.message);
      throw new Error(`Failed to get media info: ${err.message}`);
    }
  }

  /**
   * 规范化编码名称
   */
  normalizeCodecName(codecName) {
    const name = String(codecName || '').toLowerCase().trim();
    if (name.includes('h264') || name === 'avc1' || name.includes('avc')) return 'h264';
    if (name.includes('h265') || name.includes('hevc')) return 'h265';
    if (name.includes('mpeg2')) return 'mpeg2';
    if (name === 'aac' || name.includes('aac')) return 'aac';
    if (name === 'mp3') return 'mp3';
    if (name.includes('vorbis')) return 'vorbis';
    return name;
  }

  /**
   * 检测 MP4 文件是否兼容浏览器
   */
  async checkCompatibility(filePath) {
    try {
      console.log(`[mp4-checker] Checking: ${path.basename(filePath)}`);
      
      const mediaInfo = await this.getMediaInfo(filePath);
      const video = mediaInfo.video;
      const audio = mediaInfo.audio;

      if (!video) {
        throw new Error('No video track found');
      }

      const videoCodec = this.normalizeCodecName(video.codec_name);
      const audioCodec = audio ? this.normalizeCodecName(audio.codec_name) : null;

      const isVideoCompatible = this.compatibleVideoCodecs.has(videoCodec);
      const isAudioCompatible = !audio || this.compatibleAudioCodecs.has(audioCodec);
      const isCompatible = isVideoCompatible && isAudioCompatible;

      const reasons = [];
      if (!isVideoCompatible) reasons.push(`Video: ${videoCodec} → need H.264`);
      if (audio && !isAudioCompatible) reasons.push(`Audio: ${audioCodec} → need AAC/MP3`);

      return {
        filePath,
        isCompatible,
        video: {
          codec: videoCodec,
          isCompatible: isVideoCompatible,
          width: video.width,
          height: video.height,
          frameRate: video.r_frame_rate,
          reason: !isVideoCompatible ? `Unsupported video codec: ${videoCodec}` : null
        },
        audio: audio ? {
          codec: audioCodec,
          isCompatible: isAudioCompatible,
          reason: !isAudioCompatible ? `Unsupported audio codec: ${audioCodec}` : null
        } : {
          codec: null,
          isCompatible: true,
          reason: 'No audio stream'
        },
        reasons
      };
    } catch (err) {
      console.error('[mp4-checker] checkCompatibility error:', err.message);
      throw err;
    }
  }

  /**
   * 转换 MP4 为浏览器兼容格式
   */
  async convertToCompatible(inputPath, outputPath, options = {}) {
    const {
      videoCodec = 'libx264',
      audioCodec = 'aac',
      videoBitrate = '2M',
      preset = 'medium',
      onProgress = null
    } = options;

    try {
      console.log(`[mp4-checker] Converting: ${path.basename(inputPath)}`);
      console.log(`[mp4-checker] Preset: ${preset}, Bitrate: ${videoBitrate}`);

      const args = [
        '-i', inputPath,
        '-c:v', videoCodec,
        '-b:v', videoBitrate,
        '-preset', preset,
        '-c:a', audioCodec,
        '-b:a', '128k',
        '-movflags', 'faststart',
        '-y',
        outputPath
      ];

      return new Promise((resolve, reject) => {
        const proc = execFile(this.ffmpegPath, args, (err, stdout, stderr) => {
          if (err) {
            console.error('[mp4-checker] Conversion error:', stderr);
            reject(new Error(`Conversion failed: ${stderr}`));
          } else {
            console.log(`[mp4-checker] Conversion completed`);
            resolve({
              success: true,
              inputPath,
              outputPath,
              message: 'Conversion completed successfully'
            });
          }
        });

        if (onProgress && proc.stderr) {
          proc.stderr.on('data', (data) => {
            const match = String(data).match(/frame=\s*(\d+)/);
            if (match) {
              onProgress({ frame: parseInt(match[1]) });
            }
          });
        }
      });
    } catch (err) {
      console.error('[mp4-checker] convertToCompatible error:', err.message);
      throw err;
    }
  }

  /**
   * 检测并自动转换不兼容的 MP4
   */
  async checkAndConvert(filePath, options = {}) {
    try {
      const compatibility = await this.checkCompatibility(filePath);

      if (compatibility.isCompatible) {
        console.log(`[mp4-checker] File is compatible, no conversion needed`);
        return {
          status: 'compatible',
          filePath,
          compatibility,
          converted: false
        };
      }

      console.log(`[mp4-checker] File is incompatible, converting...`);
      console.log(`[mp4-checker] Reasons: ${compatibility.reasons.join(', ')}`);

      const ext = path.extname(filePath);
      const dir = path.dirname(filePath);
      const name = path.basename(filePath, ext);
      
      const tempPath = path.join(dir, `${name}.converting${ext}`);
      const backupPath = path.join(dir, `${name}.backup${ext}`);

      try {
        await this.convertToCompatible(filePath, tempPath, options);
        await fs.rename(filePath, backupPath);
        await fs.rename(tempPath, filePath);

        console.log(`[mp4-checker] Conversion successful`);

        return {
          status: 'converted',
          filePath,
          originalCompatibility: compatibility,
          backup: backupPath,
          converted: true,
          message: `Converted to browser-compatible format. Original backed up to ${path.basename(backupPath)}`
        };
      } catch (err) {
        if (existsSync(tempPath)) {
          await fs.unlink(tempPath);
        }
        throw err;
      }
    } catch (err) {
      console.error('[mp4-checker] checkAndConvert error:', err.message);
      throw err;
    }
  }

  /**
   * 批量检测目录中的 MP4 文件
   */
  async checkDirectory(dirPath) {
    try {
      console.log(`[mp4-checker] Scanning directory: ${dirPath}`);
      
      const results = [];
      const files = await fs.readdir(dirPath, { withFileTypes: true });

      for (const file of files) {
        if (file.isFile() && file.name.toLowerCase().endsWith('.mp4')) {
          const filePath = path.join(dirPath, file.name);
          try {
            const compatibility = await this.checkCompatibility(filePath);
            results.push({
              file: file.name,
              ...compatibility
            });
          } catch (err) {
            results.push({
              file: file.name,
              error: err.message
            });
          }
        }
      }

      return results;
    } catch (err) {
      console.error('[mp4-checker] checkDirectory error:', err.message);
      throw err;
    }
  }

  /**
   * 批量转换目录中的不兼容 MP4 文件
   */
  async convertDirectory(dirPath, options = {}) {
    try {
      const results = await this.checkDirectory(dirPath);
      const incompatible = results.filter(r => !r.isCompatible && !r.error);

      if (incompatible.length === 0) {
        console.log('[mp4-checker] No incompatible files found');
        return { total: 0, converted: 0, failed: 0, results: [] };
      }

      console.log(`[mp4-checker] Found ${incompatible.length} incompatible files`);

      let converted = 0;
      let failed = 0;
      const convertResults = [];

      for (const result of incompatible) {
        const filePath = path.join(dirPath, result.file);
        console.log(`[mp4-checker] Converting ${result.file}...`);

        try {
          const convertResult = await this.checkAndConvert(filePath, options);
          converted++;
          convertResults.push({
            file: result.file,
            status: 'success',
            ...convertResult
          });
        } catch (err) {
          failed++;
          convertResults.push({
            file: result.file,
            status: 'failed',
            error: err.message
          });
        }
      }

      return {
        total: incompatible.length,
        converted,
        failed,
        results: convertResults
      };
    } catch (err) {
      console.error('[mp4-checker] convertDirectory error:', err.message);
      throw err;
    }
  }
}

export default MP4Checker;
