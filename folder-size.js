const fs = require('fs').promises;
const path = require('path');

/**
 * 格式化文件大小
 * @param {number} bytes - 字节数
 * @returns {string} - 格式化后的大小字符串
 */
function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + units[i];
}

/**
 * 递归计算目录大小
 * @param {string} dirPath - 目录路径
 * @returns {Promise<number>} - 目录总大小（字节）
 */
async function getDirectorySize(dirPath) {
  let totalSize = 0;
  
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      
      if (entry.isDirectory()) {
        // 递归计算子目录大小
        totalSize += await getDirectorySize(fullPath);
      } else if (entry.isFile()) {
        // 获取文件大小
        try {
          const stats = await fs.stat(fullPath);
          totalSize += stats.size;
        } catch (error) {
          console.error(`  无法读取文件大小: ${fullPath}`, error.message);
        }
      }
    }
  } catch (error) {
    console.error(`无法读取目录: ${dirPath}`, error.message);
  }
  
  return totalSize;
}

/**
 * 统计指定目录下每个子目录的大小
 * @param {string} targetDir - 目标目录路径
 */
async function analyzeDirectorySizes(targetDir) {
  try {
    console.log(`\n📊 开始分析目录: ${targetDir}\n`);
    
    // 确保目标目录存在
    await fs.access(targetDir);
    
    // 读取目标目录的第一层内容
    const entries = await fs.readdir(targetDir, { withFileTypes: true });
    
    // 筛选出第一层的子目录
    const subDirs = entries
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name);
    
    if (subDirs.length === 0) {
      console.log('⚠️ 目标目录下没有子文件夹');
      return;
    }
    
    console.log(`📁 找到 ${subDirs.length} 个子文件夹\n`);
    
    // 存储每个文件夹的大小信息
    const folderSizes = [];
    
    // 计算每个子目录的大小
    for (const dirName of subDirs) {
      const dirPath = path.join(targetDir, dirName);
      
      process.stdout.write(`  正在计算: ${dirName}...`);
      
      try {
        const size = await getDirectorySize(dirPath);
        folderSizes.push({
          name: dirName,
          path: dirPath,
          size: size
        });
        
        process.stdout.write(` ${formatFileSize(size)}\n`);
      } catch (error) {
        process.stdout.write(` ❌ 计算失败\n`);
        console.error(`    错误: ${error.message}`);
      }
    }
    
    // 按大小排序（从大到小）
    folderSizes.sort((a, b) => b.size - a.size);
    
    // 计算总大小
    const totalSize = folderSizes.reduce((sum, folder) => sum + folder.size, 0);
    
    // 打印统计结果
    console.log('\n' + '='.repeat(60));
    console.log('📈 统计结果（按大小排序）:');
    console.log('='.repeat(60));
    
    // 找出最长的文件夹名，用于对齐
    const maxNameLength = Math.max(...folderSizes.map(f => f.name.length), 8);
    
    // 打印表头
    console.log(`  ${'文件夹'.padEnd(maxNameLength)} | 大小        | 占比`);
    console.log(`  ${'-'.repeat(maxNameLength)}-|------------|------`);
    
    // 打印每个文件夹的信息
    for (const folder of folderSizes) {
      const percentage = totalSize > 0 ? ((folder.size / totalSize) * 100).toFixed(2) : '0.00';
      console.log(`  ${folder.name.padEnd(maxNameLength)} | ${formatFileSize(folder.size).padEnd(10)} | ${percentage.padStart(6)}%`);
    }
    
    console.log('='.repeat(60));
    console.log(`📊 总计: ${formatFileSize(totalSize)}`);
    console.log(`📁 共 ${folderSizes.length} 个文件夹\n`);
    
    // 显示最大的几个文件夹
    if (folderSizes.length > 0) {
      console.log('🏆 最大的3个文件夹:');
      folderSizes.slice(0, 3).forEach((folder, index) => {
        console.log(`   ${index + 1}. ${folder.name} - ${formatFileSize(folder.size)}`);
      });
    }
    
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.error(`❌ 错误：目标目录 "${targetDir}" 不存在`);
    } else {
      console.error('❌ 执行过程中出错:', error);
    }
  }
}

/**
 * 导出CSV格式的统计结果
 * @param {string} targetDir - 目标目录路径
 * @param {string} outputFile - 输出文件路径
 */
async function exportToCSV(targetDir, outputFile = './folder-sizes.csv') {
  try {
    await fs.access(targetDir);
    
    const entries = await fs.readdir(targetDir, { withFileTypes: true });
    const subDirs = entries.filter(entry => entry.isDirectory()).map(entry => entry.name);
    
    const folderSizes = [];
    
    for (const dirName of subDirs) {
      const dirPath = path.join(targetDir, dirName);
      const size = await getDirectorySize(dirPath);
      folderSizes.push({
        name: dirName,
        size: size,
        sizeFormatted: formatFileSize(size)
      });
    }
    
    folderSizes.sort((a, b) => b.size - a.size);
    
    // 创建CSV内容
    let csvContent = '文件夹名称,大小(字节),大小(格式化)\n';
    folderSizes.forEach(folder => {
      csvContent += `"${folder.name}",${folder.size},${folder.sizeFormatted}\n`;
    });
    
    await fs.writeFile(outputFile, csvContent);
    console.log(`✅ CSV文件已导出到: ${outputFile}`);
    
  } catch (error) {
    console.error('❌ 导出CSV失败:', error.message);
  }
}

// 解析命令行参数
const args = process.argv.slice(2);
let targetDir = './a'; // 默认目录
let exportCSV = false;

if (args.includes('--csv')) {
  exportCSV = true;
  args.splice(args.indexOf('--csv'), 1);
}

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
📊 文件夹大小统计工具

用法:
  node folder-size.js [目录路径] [选项]

选项:
  --csv     导出CSV格式的统计结果
  --help, -h 显示帮助信息

示例:
  node folder-size.js
  node folder-size.js ./a
  node folder-size.js /path/to/directory --csv
  `);
  process.exit(0);
}

if (args.length > 0 && !args[0].startsWith('--')) {
  targetDir = args[0];
}

// 执行主函数
analyzeDirectorySizes(targetDir).catch(console.error);

// 如果需要导出CSV
if (exportCSV) {
  exportToCSV(targetDir).catch(console.error);
}