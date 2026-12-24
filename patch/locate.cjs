'use strict';
// Cross-platform game and bundle discovery for the Deleted Wiki zh patch.
process.noAsar = true;
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const GAME_FOLDER = 'Deleted Wiki Clean Up the Lost Files';
const WIN_ORIG_SHA = '8a87c1158f175ca729946bb47de42d3fd93f86e59e3229ed5089a4e7a3c4db3f';
const WIN_PATCHED_SHA = '32a7858d587bb2086802369c41a2a98d42a772ef5d4f8f8d81c49b56711c0fab';
// Older Windows patch releases that can be restored with app.asar.orig.
const WIN_LEGACY_PATCHED_SHAS = [
  '7f27f17772090f9e0129f5cae19cc2f9ca6237f6888ca3e7443301aed95488ab',
  '929903f9793fcda3bdd81f74258abd52923ba392470d75b40ef15775fcc714b8',
];
const ZH_TITLE = '被删的维基：清理失落的文件';
const MONTHS_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function exists(p) {
  try { return !!p && fs.existsSync(p); } catch (_) { return false; }
}

function expandPath(raw) {
  if (!raw) return '';
  let p = String(raw).trim();
  if (!p) return '';
  if (p === '~') return os.homedir();
  if (p.startsWith('~/') || p.startsWith('~\\')) p = path.join(os.homedir(), p.slice(2));
  return path.resolve(p);
}

function readDir(dir) {
  try { return fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return []; }
}

function resolveWin(raw) {
  const p = expandPath(raw);
  if (!p) return null;
  try {
    const st = fs.statSync(p);
    if (st.isFile()) {
      if (/^app\.asar$/i.test(path.basename(p))) {
        // ...\<game>\resources\app.asar
        const resources = path.dirname(p);
        const gameDir = path.dirname(resources);
        if (path.basename(resources).toLowerCase() === 'resources') {
          return { platform: 'win32', gameDir, asarPath: p };
        }
      }
      if (/^Deleted Wiki\.exe$/i.test(path.basename(p))) {
        const gameDir = path.dirname(p);
        const asarPath = path.join(gameDir, 'resources', 'app.asar');
        if (exists(asarPath)) return { platform: 'win32', gameDir, asarPath };
      }
      return null;
    }
    if (st.isDirectory()) {
      const asarPath = path.join(p, 'resources', 'app.asar');
      if (exists(asarPath)) return { platform: 'win32', gameDir: p, asarPath };
    }
  } catch (_) { /* ignore */ }
  return null;
}

function macAppsInDir(dir) {
  const out = [];
  for (const e of readDir(dir)) {
    if (!e.isDirectory()) continue;
    const p = path.join(dir, e.name);
    if (/\.app$/i.test(e.name)) { out.push(p); continue; }
    if (/deleted\s*wiki/i.test(e.name)) {
      for (const c of readDir(p)) {
        if (c.isDirectory() && /\.app$/i.test(c.name)) out.push(path.join(p, c.name));
      }
    }
  }
  return out;
}

function readSteamLibraries() {
  const libs = [];
  const defaultSteam = path.join(os.homedir(), 'Library', 'Application Support', 'Steam');
  libs.push(defaultSteam);
  for (const vdf of [
    path.join(defaultSteam, 'steamapps', 'libraryfolders.vdf'),
    path.join(defaultSteam, 'config', 'libraryfolders.vdf'),
  ]) {
    if (!exists(vdf)) continue;
    try {
      const txt = fs.readFileSync(vdf, 'utf8');
      for (const mm of txt.matchAll(/"path"\s+"([^"]+)"/g)) {
        let lib = mm[1].replace(/\\\\/g, '\\');
        if (lib.startsWith('~/')) lib = path.join(os.homedir(), lib.slice(2));
        if (lib) libs.push(lib);
      }
    } catch (_) { /* ignore */ }
  }
  return libs;
}

function collectMacCandidates() {
  const out = [];
  out.push('/Applications/Deleted Wiki.app');
  out.push(path.join(os.homedir(), 'Applications', 'Deleted Wiki.app'));
  for (const lib of readSteamLibraries()) {
    const common = path.join(lib, 'steamapps', 'common');
    if (!exists(common)) continue;
    for (const e of readDir(common)) {
      if (!e.isDirectory()) continue;
      const p = path.join(common, e.name);
      if (/\.app$/i.test(e.name)) { if (/deleted/i.test(e.name)) out.push(p); continue; }
      if (/deleted\s*wiki/i.test(e.name)) {
        for (const c of readDir(p)) {
          if (c.isDirectory() && /\.app$/i.test(c.name)) out.push(path.join(p, c.name));
        }
      }
    }
  }
  // Spotlight fallback (macOS only); ignore failures/timeouts.
  try {
    const res = execFileSync('/usr/bin/mdfind', ['kMDItemFSName == "Deleted Wiki.app"'], {
      encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'],
    });
    for (const line of res.split(/\r?\n/)) if (line.trim()) out.push(line.trim());
  } catch (_) { /* ignore */ }
  return out;
}

function resolveMac(raw) {
  const p = expandPath(raw);
  if (!p) return null;
  const apps = [];
  try {
    const st = fs.statSync(p);
    if (st.isFile()) {
      // .../Deleted Wiki.app/Contents/Resources/app.asar
      if (/^app\.asar$/i.test(path.basename(p))) {
        const resources = path.dirname(p);
        const contents = path.dirname(resources);
        if (path.basename(resources) === 'Resources' && path.basename(contents) === 'Contents') {
          apps.push(path.dirname(contents));
        }
      }
    } else if (st.isDirectory()) {
      if (/\.app$/i.test(p)) apps.push(p);
      if (exists(path.join(p, 'Contents', 'Resources', 'app.asar'))) apps.push(p);
      if (path.basename(p) === 'Contents') apps.push(path.dirname(p));
      if (path.basename(p) === 'Resources' && path.basename(path.dirname(p)) === 'Contents') {
        apps.push(path.dirname(path.dirname(p)));
      }
      for (const e of readDir(p)) {
        if (e.isDirectory() && /\.app$/i.test(e.name)) apps.push(path.join(p, e.name));
      }
    }
  } catch (_) { /* ignore */ }

  for (const app of apps) {
    const asarPath = path.join(app, 'Contents', 'Resources', 'app.asar');
    if (!exists(asarPath)) continue;
    if (!exists(path.join(app, 'Contents', 'Info.plist'))) continue;
    return {
      platform: 'darwin',
      appPath: path.resolve(app),
      gameDir: path.resolve(path.dirname(app)),
      asarPath: path.resolve(asarPath),
    };
  }
  return null;
}

function findGame(platform = process.platform, extra = []) {
  const raw = [];
  for (const x of extra) if (x) raw.push(x);
  if (process.env.GAME_APP) raw.push(process.env.GAME_APP);
  if (process.env.GAME_DIR) raw.push(process.env.GAME_DIR);

  for (const r of raw) {
    const found = platform === 'darwin' ? resolveMac(r) : resolveWin(r);
    if (found) return found;
  }

  if (platform === 'darwin') {
    for (const app of collectMacCandidates()) {
      const found = resolveMac(app);
      if (found) return found;
    }
    return null;
  }

  // Windows: registry + common drive guesses.
  const winCandidates = [];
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
        winCandidates.push(path.join(steam, 'steamapps', 'common', GAME_FOLDER));
        const vdf = path.join(steam, 'steamapps', 'libraryfolders.vdf');
        if (exists(vdf)) {
          try {
            const txt = fs.readFileSync(vdf, 'utf8');
            for (const mm of txt.matchAll(/"path"\s+"([^"]+)"/g)) {
              winCandidates.push(path.join(mm[1].replace(/\\\\/g, '\\'), 'steamapps', 'common', GAME_FOLDER));
            }
          } catch (_) { /* ignore */ }
        }
      }
    } catch (_) { /* ignore */ }
  }
  for (const d of ['C', 'D', 'E', 'F', 'G', 'H']) {
    winCandidates.push(`${d}:\\Steam\\steamapps\\common\\${GAME_FOLDER}`);
    winCandidates.push(`${d}:\\Program Files (x86)\\Steam\\steamapps\\common\\${GAME_FOLDER}`);
    winCandidates.push(`${d}:\\Program Files\\Steam\\steamapps\\common\\${GAME_FOLDER}`);
  }
  for (const c of winCandidates) {
    const found = resolveWin(c);
    if (found) return found;
  }
  return null;
}

function findMainBundle(extractedDir) {
  const assetsDir = path.join(extractedDir, 'dist', 'assets');
  const preferred = path.join(assetsDir, 'index-B_C8AeyK.js');
  if (exists(preferred)) {
    return { rel: 'dist/assets/index-B_C8AeyK.js', file: preferred, size: fs.statSync(preferred).size };
  }
  let files = readDir(assetsDir)
    .filter((e) => e.isFile() && /\.js$/i.test(e.name))
    .map((e) => {
      const file = path.join(assetsDir, e.name);
      return { rel: `dist/assets/${e.name}`, file, size: fs.statSync(file).size, name: e.name };
    });
  if (!files.length) return null;
  const indexFiles = files.filter((f) => /^index-.*\.js$/i.test(f.name));
  files = (indexFiles.length ? indexFiles : files).sort((a, b) => b.size - a.size);
  if (files[0].size < 50000) return null;
  return { rel: files[0].rel, file: files[0].file, size: files[0].size };
}

function isPatchedHtml(html) {
  if (!html) return false;
  return html.includes('lang="zh-CN"') || html.includes(ZH_TITLE);
}

function appVersion(appPath) {
  if (!appPath) return '';
  const plist = path.join(appPath, 'Contents', 'Info.plist');
  try {
    const out = execFileSync('/usr/bin/plutil', ['-extract', 'CFBundleShortVersionString', 'raw', '-o', '-', plist], {
      encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.trim();
  } catch (_) {
    try {
      const out = execFileSync('defaults', ['read', path.join(appPath, 'Contents', 'Info'), 'CFBundleShortVersionString'], {
        encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'],
      });
      return out.trim();
    } catch (_) { return ''; }
  }
}

function signMacApp(appPath) {
  if (process.platform !== 'darwin' || !appPath) return { ok: true, skipped: true };
  const attempts = [
    ['--force', '--deep', '--preserve-metadata=entitlements,flags,runtime', '--sign', '-', appPath],
    ['--force', '--deep', '--sign', '-', appPath],
  ];
  let lastErr = '';
  for (const args of attempts) {
    try {
      execFileSync('/usr/bin/codesign', args, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
      return { ok: true, method: args.join(' ') };
    } catch (e) {
      lastErr = (e && (e.stderr || e.message)) ? String(e.stderr || e.message).trim() : 'codesign failed';
    }
  }
  return { ok: false, error: lastErr };
}

module.exports = {
  GAME_FOLDER, WIN_ORIG_SHA, WIN_PATCHED_SHA, WIN_LEGACY_PATCHED_SHAS, ZH_TITLE, MONTHS_EN_SHORT,
  sha256, exists, expandPath, findGame, resolveWin, resolveMac,
  findMainBundle, isPatchedHtml, appVersion, signMacApp,
};
