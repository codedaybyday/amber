# FFmpeg 安装指南

MP4 检查工具需要 FFmpeg 和 ffprobe。按照下面的步骤安装。

## macOS

### 方法 1：使用 Homebrew（推荐）

```bash
# 安装 Homebrew（如果未安装）
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# 安装 FFmpeg
brew install ffmpeg

# 验证安装
ffmpeg -version
ffprobe -version
```

### 方法 2：直接下载

从 https://ffmpeg.org/download.html 下载 macOS 版本，按照说明安装。

## Linux（Ubuntu/Debian）

```bash
# 更新包列表
sudo apt update

# 安装 FFmpeg
sudo apt install ffmpeg

# 验证安装
ffmpeg -version
ffprobe -version
```

## Linux（Fedora/RHEL）

```bash
sudo yum install ffmpeg

# 或使用 dnf
sudo dnf install ffmpeg
```

## Windows

### 方法 1：使用 Chocolatey

```bash
# 安装 Chocolatey（如果未安装）
# 以管理员身份运行 PowerShell，执行：
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# 安装 FFmpeg
choco install ffmpeg -y

# 验证安装
ffmpeg -version
ffprobe -version
```

### 方法 2：下载预编译版本

从 https://ffmpeg.org/download.html 下载 Windows 版本，解压后添加到系统 PATH。

## 验证安装

运行以下命令检查是否安装成功：

```bash
ffmpeg -version
ffprobe -version
which ffmpeg
which ffprobe
```

如果输出版本信息，说明安装成功。

## 可选：完整功能编译

如果预编译版本功能不完整，可以自行编译：

```bash
# macOS
brew install ffmpeg --with-options-here

# Linux - 从源码编译（需要开发工具）
git clone https://git.ffmpeg.org/ffmpeg.git ffmpeg
cd ffmpeg
./configure --enable-gpl --enable-libx264 --enable-libx265
make
sudo make install
```

## 故障排查

### 问题：ffmpeg: command not found

**解决**:
```bash
# macOS
brew install ffmpeg

# Ubuntu
sudo apt install ffmpeg

# 或检查 PATH
echo $PATH
which ffmpeg
```

### 问题：ffmpeg 已安装但 ffprobe 未找到

**解决**:
```bash
# 通常 ffprobe 与 ffmpeg 一起安装
# 如果缺失，重新安装
brew reinstall ffmpeg  # macOS
sudo apt reinstall ffmpeg  # Ubuntu
```

### 问题：MP4 检查工具仍然找不到 ffmpeg

**解决**:
```bash
# 检查 which 命令是否有效
which ffmpeg

# 如果无效，手动指定路径到脚本中
# 编辑 server/check-mp4.js，修改 getFfmpegPath 函数

# 或在命令前指定完整路径
/usr/local/bin/ffmpeg -version
```

## 验证 MP4 检查工具

安装 FFmpeg 后，运行测试脚本：

```bash
cd server
node test-mp4-checker.js
```

如果显示 "✅ 所有测试通过"，说明工具可以使用了。

## 使用工具

安装完成后，就可以使用 MP4 检查工具：

```bash
# 检查单个视频
node check-mp4.js /path/to/video.mp4

# 批量转换
node check-mp4.js /path/to/videos --convert --delete-all --preset fast
```

详细用法请参考 `MP4_CHECKER_USAGE.md`
