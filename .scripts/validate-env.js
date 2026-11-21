#!/usr/bin/env node
/**
 * 项目环境自检脚本（CommonJS，`node .scripts/validate-env.js` 直接可运行）
 */

const { existsSync } = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const serverDir = path.join(projectRoot, 'server-v2');

function resolveFromServer(pkg) {
  try {
    require.resolve(pkg, { paths: [serverDir] });
    return true;
  } catch {
    return false;
  }
}

console.log('🔍 Validating project environment...\n');

const checks = [
  {
    name: 'Node.js version (>= 18)',
    check: () => {
      const major = parseInt(process.version.slice(1), 10);
      return major >= 18
        ? { ok: true, msg: process.version }
        : { ok: false, msg: `${process.version} (requires >= 18)` };
    },
  },
  {
    name: 'pnpm installed',
    check: () => {
      try {
        const v = execSync('pnpm --version', { encoding: 'utf-8' }).trim();
        return { ok: true, msg: v };
      } catch {
        return { ok: false, msg: 'Not found in PATH' };
      }
    },
  },
  {
    name: 'server-v2/package.json',
    check: () => {
      const exists = existsSync(path.join(serverDir, 'package.json'));
      return { ok: exists, msg: exists ? '✓' : '✗ Missing' };
    },
  },
  {
    name: 'server-v2/.env',
    check: () => {
      const exists = existsSync(path.join(serverDir, '.env'));
      return {
        ok: exists,
        msg: exists ? '✓' : '✗ Missing（cp server-v2/.env.example server-v2/.env）',
      };
    },
  },
  {
    name: 'client/package.json',
    check: () => {
      const exists = existsSync(path.join(projectRoot, 'client', 'package.json'));
      return { ok: exists, msg: exists ? '✓' : '✗ Missing' };
    },
  },
  {
    name: 'FFmpeg (ffmpeg-static)',
    check: () =>
      resolveFromServer('ffmpeg-static')
        ? { ok: true, msg: 'Bundled (ffmpeg-static)' }
        : { ok: false, msg: 'Not installed in server-v2' },
  },
  {
    name: 'Sharp',
    check: () =>
      resolveFromServer('sharp')
        ? { ok: true, msg: 'Available' }
        : { ok: false, msg: 'Not installed in server-v2' },
  },
  {
    name: 'Prisma client generated',
    check: () => {
      const generated = path.join(serverDir, 'generated', 'prisma', 'client.ts');
      const exists = existsSync(generated);
      return {
        ok: exists,
        msg: exists ? '✓' : '✗ Missing（pnpm -C server-v2 exec prisma generate）',
      };
    },
  },
];

let passed = 0;
let failed = 0;

for (const { name, check } of checks) {
  const result = check();
  const icon = result.ok ? '✅' : '❌';
  console.log(`${icon} ${name.padEnd(34)} [${result.ok ? 'OK' : 'FAIL'}] ${result.msg}`);
  if (result.ok) passed++;
  else failed++;
}

console.log(`\n📊 Summary: ${passed} passed, ${failed} failed\n`);

if (failed > 0) {
  console.log('⚠️  存在未通过项，先处理上面的提示，再运行：pnpm install -w\n');
  process.exit(1);
}

console.log('✨ All checks passed! You can start development.\n');
console.log('Next steps:');
console.log('  1. cp server-v2/.env.example server-v2/.env，填写 MEDIA_ROOT / ACCESS_PASSWORD / DATABASE_URL');
console.log('  2. pnpm install -w');
console.log('  3. pnpm run dev   → 前端 :5173，后端 :4000');
console.log('');
