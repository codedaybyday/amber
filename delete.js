const fs = require('fs').promises;
const path = require('path');

// 定义图片和视频文件的扩展名
const MEDIA_EXTENSIONS = new Set([
  // 图片格式
  '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg', '.ico', '.tiff', '.tif',
  // 视频格式
  '.mp4', '.avi', '.mov', '.wmv', '.flv', '.mkv', '.webm', '.m4v', '.mpg', '.mpeg', '.3gp'
]);

/**
 * 检查目录及其子目录中是否包含任何媒体文件
 * @param {string} dirPath - 要检查的目录路径
 * @returns {Promise<boolean>} - 如果包含媒体文件返回true，否则返回false
 */
async function hasMediaFiles(dirPath) {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      
      if (entry.isDirectory()) {
        // 递归检查子目录
        const hasMedia = await hasMediaFiles(fullPath);
        if (hasMedia) {
          return true;
        }
      } else if (entry.isFile()) {
        // 检查文件扩展名是否为媒体格式
        const ext = path.extname(entry.name).toLowerCase();
        if (MEDIA_EXTENSIONS.has(ext)) {
          return true;
        }
      }
    }
    
    return false;
  } catch (error) {
    console.error(`检查目录 ${dirPath} 时出错:`, error.message);
    return false; // 如果出错，假设没有媒体文件以安全删除
  }
}

/**
 * 删除指定目录下的所有第一层子目录（如果它们递归到底部都没有媒体文件）
 * @param {string} targetDir - 目标目录路径
 */
async function deleteEmptyMediaDirs(targetDir) {
  try {
    // 确保目标目录存在
    await fs.access(targetDir);
    
    // 读取目标目录的第一层内容
    const entries = await fs.readdir(targetDir, { withFileTypes: true });
    
    // 筛选出第一层的子目录
    const subDirs = entries.filter(entry => entry.isDirectory()).map(entry => entry.name);
    
    console.log(`找到 ${subDirs.length} 个第一层子目录`);
    
    let deletedCount = 0;
    
    // 检查每个子目录
    for (const dirName of subDirs) {
      const dirPath = path.join(targetDir, dirName);
      
      try {
        console.log(`检查目录: ${dirPath}`);
        
        // 检查该目录及其子目录中是否包含媒体文件
        const containsMedia = await hasMediaFiles(dirPath);
        
        if (!containsMedia) {
          console.log(`目录 ${dirPath} 中没有媒体文件，准备删除...`);
          
          // 递归删除整个目录树
          await fs.rm(dirPath, { recursive: true, force: true });
          
          console.log(`✅ 已删除目录: ${dirPath}`);
          deletedCount++;
        } else {
          console.log(`目录 ${dirPath} 中包含媒体文件，保留`);
        }
      } catch (error) {
        console.error(`处理目录 ${dirPath} 时出错:`, error.message);
      }
    }
    
    console.log(`\n操作完成！共删除了 ${deletedCount} 个目录`);
    
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.error(`错误：目标目录 "${targetDir}" 不存在`);
    } else {
      console.error('执行过程中出错:', error);
    }
  }
}

// 解析命令行参数
const args = process.argv.slice(2);
let targetDir = './a'; // 默认目录

if (args.length > 0) {
  targetDir = args[0];
}

// 执行主函数
deleteEmptyMediaDirs(targetDir).catch(console.error);