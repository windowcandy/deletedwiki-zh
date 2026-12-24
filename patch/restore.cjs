// Deleted Wiki 还原原版（通过游戏自带 Electron 的 Node 运行）
'use strict';
process.noAsar = true;
const fs = require('fs');
const path = require('path');
const locate = require('./locate.cjs');
const asar = require('./asar.cjs');

function main() {
  const platform = process.platform;
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const extra = [];
  if (args[0]) extra.push(args[0]);
  const found = locate.findGame(platform, extra);
  if (!found) {
    if (platform === 'darwin') {
      console.error('未找到 Deleted Wiki.app。请把 Deleted Wiki.app 拖到 还原原版.command 上，');
      console.error('或在终端中运行：bash 还原原版.command "/Applications/Deleted Wiki.app"');
    } else {
      console.error('未找到游戏目录。请把游戏文件夹（包含 Deleted Wiki.exe）拖到 还原原版.bat 上，或手动输入完整路径。');
    }
    process.exitCode = 1;
    return;
  }
  const { asarPath, appPath, gameDir } = found;
  const backupPath = asarPath + '.orig';
  const curSha = locate.sha256(asarPath);

  console.log('平台：' + (platform === 'darwin' ? 'macOS' : 'Windows'));
  console.log(platform === 'darwin' ? '游戏 App：' + appPath : '游戏目录：' + gameDir);
  console.log('界面资源：' + asarPath);

  if (platform === 'win32') {
    if (curSha === locate.WIN_ORIG_SHA) {
      console.log('当前已经是原版 app.asar，无需还原。');
      return;
    }
    const knownPatched = curSha === locate.WIN_PATCHED_SHA || (locate.WIN_LEGACY_PATCHED_SHAS || []).includes(curSha);
    if (!knownPatched) {
      console.error('当前 app.asar 不是本补丁安装后的版本（游戏可能已更新，或安装过其他修改）。');
      console.error('为避免用旧备份覆盖新版，已拒绝还原。请使用 Steam 验证游戏文件完整性。');
      process.exitCode = 1;
      return;
    }
    if (!fs.existsSync(backupPath)) {
      console.error('找不到原版备份 app.asar.orig。');
      console.error('请在 Steam 中右键游戏 → 属性 → 已安装文件 → 验证游戏文件完整性，或重新安装游戏。');
      process.exitCode = 1;
      return;
    }
    const bsha = locate.sha256(backupPath);
    if (bsha !== locate.WIN_ORIG_SHA) {
      console.error('原版备份校验失败，未进行还原。请使用 Steam 验证游戏文件完整性。');
      process.exitCode = 1;
      return;
    }
    fs.copyFileSync(backupPath, asarPath);
    const finalSha = locate.sha256(asarPath);
    if (finalSha !== locate.WIN_ORIG_SHA) {
      console.error('还原后校验失败：' + finalSha);
      process.exitCode = 1;
      return;
    }
    console.log('已还原为原版 app.asar：' + asarPath);
    return;
  }

  // macOS: backup may have a different hash from Windows. Verify metadata if present.
  if (!fs.existsSync(backupPath)) {
    console.error('找不到原版备份 app.asar.orig。');
    console.error('请在 Steam 中右键游戏 → 属性 → 已安装文件 → 验证游戏文件完整性，或重新安装游戏。');
    process.exitCode = 1;
    return;
  }
  const bsha = locate.sha256(backupPath);
  let meta = null;
  try { meta = JSON.parse(fs.readFileSync(backupPath + '.json', 'utf8')); } catch (_) { /* legacy/no metadata */ }
  if (meta && meta.originalSha256 && meta.originalSha256 !== bsha) {
    console.error('原版备份与备份记录不一致，未进行还原。请使用 Steam 验证游戏文件完整性。');
    process.exitCode = 1;
    return;
  }
  if (curSha === bsha) {
    console.log('当前已经是备份中的原版 app.asar，无需还原。');
    return;
  }
  let currentIsPatched = false;
  if (meta && meta.patchedSha256) {
    currentIsPatched = curSha === meta.patchedSha256;
  } else {
    try {
      const curHtml = asar.readFile(asarPath, 'dist/index.html');
      currentIsPatched = locate.isPatchedHtml(curHtml ? curHtml.toString('utf8') : '');
    } catch (_) {
      currentIsPatched = false;
    }
  }
  if (!currentIsPatched) {
    console.error('当前 app.asar 不是本补丁安装后的版本（游戏可能已更新，或安装过其他修改）。');
    console.error('为避免用旧备份覆盖新版，已拒绝还原。请使用 Steam 验证游戏文件完整性。');
    process.exitCode = 1;
    return;
  }
  fs.copyFileSync(backupPath, asarPath);
  const finalSha = locate.sha256(asarPath);
  if (finalSha !== bsha) {
    console.error('还原后校验失败：' + finalSha);
    process.exitCode = 1;
    return;
  }
  console.log('已还原为原版 app.asar：' + asarPath);
  const signed = locate.signMacApp(appPath);
  if (!signed.ok) {
    console.error('[失败] 还原成功，但重新签名失败：' + signed.error);
    console.error('请在 Steam 中验证游戏文件完整性，或重装游戏。');
    process.exitCode = 2;
    return;
  }
  console.log('已重新签名 App（ad-hoc）。');
}

try { main(); } catch (e) { console.error('[失败] ' + (e && e.message ? e.message : e)); if (process.env.DEBUG) console.error(e && e.stack); process.exitCode = 1; }
