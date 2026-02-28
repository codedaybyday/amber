const fs = require('fs').promises;
const path = require('path');

class FileOrganizer {
    constructor(options = {}) {
        this.options = {
            // 是否删除空目录
            removeEmptyDirs: true,
            // 是否打平单文件目录
            flattenSingleFileDirs: true,
            // 是否合并同名目录
            mergeSameNameDirs: true,
            // 是否处理嵌套冗余（a/b/c 这样的深层嵌套）
            flattenDeepNesting: true,
            // 最大嵌套深度（超过此深度才处理）
            maxNestingDepth: 3,
            // 是否处理空文件
            removeEmptyFiles: false,
            // 是否处理点文件（.gitignore等）
            preserveDotFiles: true,
            // 是否处理符号链接
            followSymlinks: false,
            // 冲突处理策略: 'rename', 'skip', 'overwrite'
            conflictStrategy: 'rename',
            // 日志级别
            verbose: true,
            ...options
        };
        
        this.stats = {
            moved: 0,
            deleted: 0,
            merged: 0,
            skipped: 0,
            errors: 0
        };
    }

    async organize(dirPath) {
        console.log(`开始整理目录: ${dirPath}`);
        console.log('配置选项:', this.options);
        
        try {
            await fs.access(dirPath);
            await this.processDirectory(dirPath);
            this.printSummary();
        } catch (error) {
            console.error('整理过程中发生错误:', error.message);
        }
    }

    async processDirectory(currentPath, depth = 0) {
        try {
            const items = await fs.readdir(currentPath);
            
            // 过滤点文件
            let filteredItems = items;
            if (this.options.preserveDotFiles) {
                filteredItems = items.filter(item => !item.startsWith('.'));
            }
            
            if (filteredItems.length === 0) {
                // 处理空目录
                if (this.options.removeEmptyDirs && depth > 0) {
                    await this.removeEmptyDirectory(currentPath);
                }
                return;
            }
            
            // 获取每个项目的详细信息
            const itemInfos = await this.getItemInfos(currentPath, filteredItems);
            
            // 分离目录和文件
            const directories = itemInfos.filter(item => item.isDirectory);
            const files = itemInfos.filter(item => !item.isDirectory);
            
            // 1. 处理深层嵌套
            if (this.options.flattenDeepNesting && depth >= this.options.maxNestingDepth) {
                await this.handleDeepNesting(currentPath, directories, files);
            }
            
            // 2. 递归处理子目录（后序遍历）
            for (const dir of directories) {
                await this.processDirectory(dir.fullPath, depth + 1);
            }
            
            // 3. 重新读取当前目录内容（因为子目录处理可能改变了结构）
            const updatedItems = await fs.readdir(currentPath);
            const updatedFiltered = this.options.preserveDotFiles 
                ? updatedItems.filter(item => !item.startsWith('.'))
                : updatedItems;
            
            const updatedInfos = await this.getItemInfos(currentPath, updatedFiltered);
            const updatedDirs = updatedInfos.filter(item => item.isDirectory);
            const updatedFiles = updatedInfos.filter(item => !item.isDirectory);
            
            // 4. 处理单文件目录
            if (this.options.flattenSingleFileDirs) {
                await this.handleSingleFileDirectory(currentPath, updatedDirs, updatedFiles);
            }
            
            // 5. 处理同名目录合并
            if (this.options.mergeSameNameDirs) {
                await this.mergeIdenticalDirectories(currentPath, updatedDirs);
            }
            
            // 6. 处理空文件
            if (this.options.removeEmptyFiles) {
                await this.removeEmptyFiles(currentPath, updatedFiles);
            }
            
        } catch (error) {
            console.error(`处理目录 ${currentPath} 时出错:`, error.message);
            this.stats.errors++;
        }
    }

    async getItemInfos(dirPath, items) {
        const infos = await Promise.all(
            items.map(async (item) => {
                const fullPath = path.join(dirPath, item);
                try {
                    const stat = this.options.followSymlinks 
                        ? await fs.stat(fullPath) 
                        : await fs.lstat(fullPath);
                    
                    return {
                        name: item,
                        fullPath,
                        isDirectory: stat.isDirectory(),
                        isFile: stat.isFile(),
                        isSymbolicLink: stat.isSymbolicLink(),
                        size: stat.size,
                        birthtime: stat.birthtime,
                        mode: stat.mode
                    };
                } catch (error) {
                    console.error(`无法读取 ${fullPath}:`, error.message);
                    return null;
                }
            })
        );
        
        return infos.filter(info => info !== null);
    }

    /**
     * 处理深层嵌套目录
     * 例如: a/b/c/file.txt -> a/file.txt (如果b和c都是单目录)
     */
    async handleDeepNesting(currentPath, directories, files) {
        if (directories.length === 1 && files.length === 0) {
            // 当前目录只有一个子目录且没有文件
            const subDir = directories[0];
            const subItems = await fs.readdir(subDir.fullPath);
            
            if (subItems.length > 0) {
                // 将子目录中的所有内容移动到当前目录
                for (const item of subItems) {
                    const sourcePath = path.join(subDir.fullPath, item);
                    const targetPath = path.join(currentPath, item);
                    
                    await this.moveWithConflictHandling(sourcePath, targetPath);
                }
                
                // 删除空的子目录
                await this.removeEmptyDirectory(subDir.fullPath);
                
                if (this.options.verbose) {
                    console.log(`打平深层嵌套: ${subDir.fullPath} -> ${currentPath}`);
                }
            }
        }
    }

    /**
     * 处理单文件目录
     */
    async handleSingleFileDirectory(currentPath, directories, files) {
        // 情况1: 当前目录只有一个文件
        if (directories.length === 0 && files.length === 1) {
            await this.flattenSingleFile(currentPath, files[0]);
        }
        
        // 情况2: 检查是否有子目录处理完后变成单文件目录
        for (const dir of directories) {
            const subItems = await fs.readdir(dir.fullPath);
            const subFiles = subItems.filter(item => !item.startsWith('.'));
            
            if (subFiles.length === 1) {
                const subFilePath = path.join(dir.fullPath, subFiles[0]);
                const stat = await fs.stat(subFilePath);
                
                if (stat.isFile()) {
                    await this.flattenSingleFile(dir.fullPath, {
                        name: subFiles[0],
                        fullPath: subFilePath
                    });
                }
            }
        }
    }

    /**
     * 将单文件目录中的文件上移
     */
    async flattenSingleFile(dirPath, file) {
        const parentDir = path.dirname(dirPath);
        const targetPath = path.join(parentDir, file.name);
        
        try {
            const moved = await this.moveWithConflictHandling(file.fullPath, targetPath);
            
            if (moved) {
                // 删除空目录
                await this.removeEmptyDirectory(dirPath);
                this.stats.moved++;
            }
        } catch (error) {
            console.error(`打平文件失败 ${file.fullPath}:`, error.message);
        }
    }

    /**
     * 合并同名目录
     * 例如: 如果有 a/ 和 a(1)/，将它们合并
     */
    async mergeIdenticalDirectories(currentPath, directories) {
        // 按名称分组（忽略大小写和编号）
        const dirGroups = new Map();
        
        for (const dir of directories) {
            // 移除常见的编号后缀，如 (1), -copy, 副本 等
            const baseName = dir.name.replace(/\s*[\(\（]\d+[\)\）]|\s*-\s*copy|\s*副本\s*/gi, '').trim();
            
            if (!dirGroups.has(baseName)) {
                dirGroups.set(baseName, []);
            }
            dirGroups.get(baseName).push(dir);
        }
        
        // 合并同名目录组
        for (const [baseName, group] of dirGroups) {
            if (group.length > 1) {
                // 保留第一个目录，将其它目录内容合并到第一个
                const targetDir = group[0];
                
                for (let i = 1; i < group.length; i++) {
                    const sourceDir = group[i];
                    await this.mergeDirectories(sourceDir.fullPath, targetDir.fullPath);
                    await this.removeEmptyDirectory(sourceDir.fullPath);
                    
                    if (this.options.verbose) {
                        console.log(`合并目录: ${sourceDir.name} -> ${targetDir.name}`);
                    }
                    this.stats.merged++;
                }
            }
        }
    }

    /**
     * 合并两个目录的内容
     */
    async mergeDirectories(sourcePath, targetPath) {
        const items = await fs.readdir(sourcePath);
        
        for (const item of items) {
            if (this.options.preserveDotFiles && item.startsWith('.')) continue;
            
            const sourceItem = path.join(sourcePath, item);
            const targetItem = path.join(targetPath, item);
            
            await this.moveWithConflictHandling(sourceItem, targetItem);
        }
    }

    /**
     * 处理移动时的命名冲突
     */
    async moveWithConflictHandling(sourcePath, targetPath) {
        try {
            // 检查目标是否存在
            await fs.access(targetPath);
            
            // 目标已存在，根据策略处理
            switch (this.options.conflictStrategy) {
                case 'skip':
                    console.log(`跳过: ${sourcePath} -> ${targetPath} (已存在)`);
                    this.stats.skipped++;
                    return false;
                    
                case 'overwrite':
                    // 删除目标文件
                    const stat = await fs.lstat(targetPath);
                    if (stat.isDirectory()) {
                        await fs.rmdir(targetPath, { recursive: true });
                    } else {
                        await fs.unlink(targetPath);
                    }
                    await fs.rename(sourcePath, targetPath);
                    return true;
                    
                case 'rename':
                default:
                    // 生成新文件名
                    const ext = path.extname(targetPath);
                    const dir = path.dirname(targetPath);
                    const baseName = path.basename(targetPath, ext);
                    
                    let counter = 1;
                    let newPath;
                    do {
                        newPath = path.join(dir, `${baseName} (${counter})${ext}`);
                        try {
                            await fs.access(newPath);
                            counter++;
                        } catch {
                            break;
                        }
                    } while (true);
                    
                    await fs.rename(sourcePath, newPath);
                    console.log(`重命名: ${sourcePath} -> ${newPath}`);
                    return true;
            }
        } catch {
            // 目标不存在，直接移动
            await fs.rename(sourcePath, targetPath);
            return true;
        }
    }

    /**
     * 删除空目录
     */
    async removeEmptyDirectory(dirPath) {
        try {
            const items = await fs.readdir(dirPath);
            const visibleItems = items.filter(item => !item.startsWith('.'));
            
            if (visibleItems.length === 0) {
                await fs.rmdir(dirPath);
                this.stats.deleted++;
                if (this.options.verbose) {
                    console.log(`删除空目录: ${dirPath}`);
                }
            }
        } catch (error) {
            // 目录可能已被删除
        }
    }

    /**
     * 删除空文件
     */
    async removeEmptyFiles(currentPath, files) {
        for (const file of files) {
            if (file.size === 0) {
                try {
                    await fs.unlink(file.fullPath);
                    this.stats.deleted++;
                    if (this.options.verbose) {
                        console.log(`删除空文件: ${file.fullPath}`);
                    }
                } catch (error) {
                    console.error(`删除空文件失败 ${file.fullPath}:`, error.message);
                }
            }
        }
    }

    /**
     * 打印统计信息
     */
    printSummary() {
        console.log('\n=== 整理完成 ===');
        console.log(`移动文件: ${this.stats.moved}`);
        console.log(`合并目录: ${this.stats.merged}`);
        console.log(`删除项目: ${this.stats.deleted}`);
        console.log(`跳过项目: ${this.stats.skipped}`);
        console.log(`错误数量: ${this.stats.errors}`);
    }
}

// 使用示例
async function main() {
    const targetDir = process.argv[2] || process.cwd();
    
    // 创建整理器实例，自定义配置
    const organizer = new FileOrganizer({
        removeEmptyDirs: true,
        flattenSingleFileDirs: true,
        mergeSameNameDirs: true,
        flattenDeepNesting: true,
        maxNestingDepth: 3,
        removeEmptyFiles: false,
        preserveDotFiles: true,
        conflictStrategy: 'rename', // 'rename', 'skip', 'overwrite'
        verbose: true
    });
    
    await organizer.organize(targetDir);
}

if (require.main === module) {
    main().catch(console.error);
}

module.exports = FileOrganizer;