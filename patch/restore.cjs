// Deleted Wiki 还原原版（通过游戏自带 Electron 的 Node 运行）
'use strict';
process.noAsar = true;
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ORIG_SHA = '8a87c1158f175ca729946bb47de42d3fd93f86e59e3229ed5089a4e7a3c4db3f';
const GAME_FOLDER = 'Deleted Wiki Clean Up the Lost Files';

function sha256(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }

function findGameDir() {
  const candidates = [];
  if (process.argv[2]) candidates.push(process.argv[2]);
  if (process.env.GAME_DIR) candidates.push(process.env.GAME_DIR);
  const regQueries = [
    ['HKCU\\Software\\Valve\\Steam', 'SteamPath'],
    ['HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam', 'InstallPath'],
    ['HKLM\\SOFTWARE\\Valve\\Steam', 'InstallPath'],
  ];
  for (const [key, val] of regQueries) {
    try {
      const out = execFileSync('reg', ['query', key, '/v', val], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const m = out.match(new RegExp(val + '\\s+REG_SZ\\s+(.+)'));
      if (m) {
        const steam = m[1].trim().replace(/\//g, '\\');
        candidates.push(path.join(steam, 'steamapps', 'common', GAME_FOLDER));
        const vdf = path.join(steam, 'steamapps', 'libraryfolders.vdf');
        if (fs.existsSync(vdf)) {
          const txt = fs.readFileSync(vdf, 'utf8');
          for (const mm of txt.matchAll(/"path"\s+"([^"]+)"/g)) {
            candidates.push(path.join(mm[1].replace(/\\\\/g, '\\'), 'steamapps', 'common', GAME_FOLDER));
          }
        }
      }
    } catch (_) {}
  }
  for (const d of ['C', 'D', 'E', 'F', 'G', 'H']) {
    candidates.push(`${d}:\\Steam\\steamapps\\common\\${GAME_FOLDER}`);
    candidates.push(`${d}:\\Program Files (x86)\\Steam\\steamapps\\common\\${GAME_FOLDER}`);
    candidates.push(`${d}:\\Program Files\\Steam\\steamapps\\common\\${GAME_FOLDER}`);
  }
  for (const c of candidates) {
    try { if (c && fs.existsSync(path.join(c, 'resources', 'app.asar'))) return path.resolve(c); } catch (_) {}
  }
  return null;
}

try {
  const gameDir = findGameDir();
  if (!gameDir) {
    console.error('未找到游戏目录。请把游戏文件夹（包含 Deleted Wiki.exe）拖到 还原原版.bat 上，或手动输入完整路径。');
    process.exitCode = 1;
  } else {
    const asarPath = path.join(gameDir, 'resources', 'app.asar');
    const backupPath = path.join(gameDir, 'resources', 'app.asar.orig');
    const curSha = sha256(asarPath);
    if (curSha === ORIG_SHA) {
      console.log('当前已经是原版 app.asar，无需还原。');
    } else if (!fs.existsSync(backupPath)) {
      console.error('找不到原版备份 app.asar.orig。');
      console.error('请在 Steam 中右键游戏 → 属性 → 已安装文件 → 验证游戏文件完整性，或重新安装游戏。');
      process.exitCode = 1;
    } else {
      const bsha = sha256(backupPath);
      if (bsha !== ORIG_SHA) {
        console.error('原版备份校验失败，未进行还原。请使用 Steam 验证游戏文件完整性。');
        process.exitCode = 1;
      } else {
        fs.copyFileSync(backupPath, asarPath);
        const finalSha = sha256(asarPath);
        if (finalSha !== ORIG_SHA) { console.error('还原后校验失败：' + finalSha); process.exitCode = 1; }
        else console.log('已还原为原版 app.asar：' + asarPath);
      }
    }
  }
} catch (e) {
  console.error('[失败] ' + (e && e.message ? e.message : e));
  process.exitCode = 1;
}
