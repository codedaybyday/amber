#!/usr/bin/env node

import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

console.log('🔍 Validating project environment...\n');

const checks = [
  {
    name: 'Node.js version',
    check: () => {
      const version = process.version;
      const major = parseInt(version.slice(1));
      return major >= 16 ? { ok: true, msg: version } : { ok: false, msg: `${version} (requires >= 16)` };
    }
  },
  {
    name: 'pnpm installed',
    check: () => {
      try {
        require.resolve('pnpm');
        return { ok: true, msg: 'Available' };
      } catch {
        return { ok: false, msg: 'Not found in node_modules' };
      }
    }
  },
  {
    name: 'Server package.json',
    check: () => {
      const exists = existsSync(path.join(projectRoot, 'server/package.json'));
      return { ok: exists, msg: exists ? '✓' : '✗ Missing' };
    }
  },
  {
    name: 'Client package.json',
    check: () => {
      const exists = existsSync(path.join(projectRoot, 'client/package.json'));
      return { ok: exists, msg: exists ? '✓' : '✗ Missing' };
    }
  },
  {
    name: 'FFmpeg available',
    check: () => {
      try {
        require.resolve('ffmpeg-static');
        return { ok: true, msg: 'Bundled (ffmpeg-static)' };
      } catch {
        return { ok: false, msg: 'Not installed' };
      }
    }
  },
  {
    name: 'Sharp installed',
    check: () => {
      try {
        require.resolve('sharp');
        return { ok: true, msg: 'Available' };
      } catch {
        return { ok: false, msg: 'Not installed' };
      }
    }
  },
];

let passed = 0;
let failed = 0;

for (const { name, check } of checks) {
  const result = check();
  const icon = result.ok ? '✅' : '❌';
  const status = result.ok ? 'OK' : 'FAIL';
  console.log(`${icon} ${name.padEnd(30)} [${status}] ${result.msg}`);

  if (result.ok) passed++;
  else failed++;
}

console.log(`\n📊 Summary: ${passed} passed, ${failed} failed\n`);

if (failed > 0) {
  console.log('⚠️  Some checks failed. Run `pnpm install -w` to install dependencies.\n');
  process.exit(1);
}

console.log('✨ All checks passed! You can start development.\n');
console.log('Next steps:');
console.log('  1. Copy .env.example to .env and update MEDIA_ROOT');
console.log('  2. Run: pnpm install -w');
console.log('  3. Run: pnpm run dev');
console.log('');
