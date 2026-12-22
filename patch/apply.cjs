// Deleted Wiki 简体中文补丁安装器（独立运行版，通过游戏自带 Electron 的 Node 运行）
'use strict';
process.noAsar = true;
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const acorn = require('./acorn.js');
const asar = require('./asar.cjs');

const ORIG_SHA = '8a87c1158f175ca729946bb47de42d3fd93f86e59e3229ed5089a4e7a3c4db3f';
const PATCHED_SHA = '7f27f17772090f9e0129f5cae19cc2f9ca6237f6888ca3e7443301aed95488ab';
const GAME_FOLDER = 'Deleted Wiki Clean Up the Lost Files';
const REL_BUNDLE = ['dist', 'assets', 'index-B_C8AeyK.js'];
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dict.json'), 'utf8'));

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function findGameDir() {
  const candidates = [];
  if (process.argv[2]) candidates.push(process.argv[2]);
  if (process.env.GAME_DIR) candidates.push(process.env.GAME_DIR);
  // Steam registry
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
    } catch (_) { /* ignore */ }
  }
  for (const d of ['C', 'D', 'E', 'F', 'G', 'H']) {
    candidates.push(`${d}:\\Steam\\steamapps\\common\\${GAME_FOLDER}`);
    candidates.push(`${d}:\\Program Files (x86)\\Steam\\steamapps\\common\\${GAME_FOLDER}`);
    candidates.push(`${d}:\\Program Files\\Steam\\steamapps\\common\\${GAME_FOLDER}`);
  }
  for (const c of candidates) {
    try {
      if (c && fs.existsSync(path.join(c, 'Deleted Wiki.exe')) && fs.existsSync(path.join(c, 'resources', 'app.asar'))) return path.resolve(c);
    } catch (_) { /* ignore */ }
  }
  return null;
}

function isKeyPosition(node, parent) {
  if (!parent) return false;
  if (parent.type === 'Property' && parent.key === node && !parent.computed) return true;
  if (parent.type === 'MethodDefinition' && parent.key === node && !parent.computed) return true;
  if (parent.type === 'PropertyDefinition' && parent.key === node && !parent.computed) return true;
  if (parent.type === 'MemberExpression' && parent.property === node && !parent.computed) return true;
  if (parent.type === 'ImportSpecifier' && (parent.imported === node || parent.local === node)) return true;
  if (parent.type === 'ExportSpecifier' && (parent.local === node || parent.exported === node)) return true;
  if ((parent.type === 'ImportDeclaration' || parent.type === 'ExportNamedDeclaration' || parent.type === 'ExportAllDeclaration') && parent.source === node) return true;
  if (parent.type === 'LabeledStatement' || parent.type === 'BreakStatement' || parent.type === 'ContinueStatement') return true;
  if (parent.type === 'ExpressionStatement' && typeof parent.directive === 'string') return true;
  return false;
}

function escapeRaw(t) {
  return t.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${').replace(/\r/g, '\\r');
}

function translateBundle(code) {
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
  const reps = [];
  const used = new Set();
  const skippedQuasi = [];
  function visit(node, parent) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'Literal' && typeof node.value === 'string' && !isKeyPosition(node, parent)) {
      const s = node.value;
      if (Object.prototype.hasOwnProperty.call(dict, s)) {
        reps.push({ start: node.start, end: node.end, text: JSON.stringify(dict[s]), kind: 'lit', s });
        used.add(s);
      }
    } else if (node.type === 'TemplateLiteral') {
      let pattern = '';
      for (let i = 0; i < node.quasis.length; i++) {
        pattern += node.quasis[i].value.cooked;
        if (i < node.expressions.length) pattern += '${}';
      }
      if (Object.prototype.hasOwnProperty.call(dict, pattern)) {
        const parts = dict[pattern].split('${}');
        if (parts.length === node.quasis.length) {
          for (let i = 0; i < parts.length; i++) {
            const q = node.quasis[i];
            if (q.start === q.end && parts[i] === '') continue;
            reps.push({ start: q.start, end: q.end, text: escapeRaw(parts[i]), kind: 'tpl', s: pattern });
          }
          used.add(pattern);
        } else {
          skippedQuasi.push({ s: pattern.slice(0, 80), expected: node.quasis.length, got: parts.length });
        }
      }
    }
    for (const k of Object.keys(node)) {
      if (k === 'type' || k === 'start' || k === 'end') continue;
      const v = node[k];
      if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string') visit(c, node); }
      else if (v && typeof v.type === 'string') visit(v, node);
    }
  }
  visit(ast, null);
  reps.sort((a, b) => b.start - a.start);
  for (let i = 1; i < reps.length; i++) {
    if (reps[i].end > reps[i - 1].start) throw new Error('overlapping replacements at ' + reps[i].start + ' / ' + reps[i - 1].start);
  }
  let out = code;
  for (const r of reps) out = out.slice(0, r.start) + r.text + out.slice(r.end);

  // Keep English menu keys for dispatch, display Chinese labels.
  const menuEn = ['File', 'Edit', 'View', 'Favorites', 'Tools', 'Theme', 'Help'];
  const menuZh = {};
  for (const en of menuEn) menuZh[en] = dict[en] || en;
  const menuPatched = [];
  const zZre = /const zZ=\[[^\]]*\](?=;)/;
  if (zZre.test(out)) { out = out.replace(zZre, 'const zZ=' + JSON.stringify(menuEn)); menuPatched.push('zZ'); }
  const loopRe = /for\(const v of zZ\)\{const O=v\.toLowerCase\(\),D=Ko\("cn-menu",v,`[^`]*`\);/;
  if (loopRe.test(out)) {
    out = out.replace(loopRe, 'for(const v of zZ){const O=v.toLowerCase(),L=' + JSON.stringify(menuZh) + '[v]||v,D=Ko("cn-menu",L,`${L} 菜单`);');
    menuPatched.push('loop');
  }
  if (menuPatched.length !== 2) throw new Error('menu patch incomplete: ' + menuPatched.join(','));

  // Date internals: keep parsing compatible; display dates converted later.
  const datePatched = [];
  const S9re = /const S9=\[[^\]]*\];/;
  if (S9re.test(out)) { out = out.replace(S9re, 'const S9=' + JSON.stringify(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']) + ';'); datePatched.push('S9'); }
  const newMy = String.raw`function My(t){const M=/^(\d{1,2}) ([A-Za-z]{3}|\d{1,2}月) (\d{4}), (\d{2}):(\d{2}) (AM|PM|上午|下午)$/.exec(t);if(!M)throw new Error("[finale] not a wiki stamp: "+t);const E=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];let n=/月$/.test(M[2])?parseInt(M[2],10)-1:E.indexOf(M[2]);if(n<0||n>11)throw new Error("[finale] not a wiki stamp: "+t);const i=Number(M[4])%12+((M[6]==="PM"||M[6]==="下午")?12:0);return new Date(Number(M[3]),n,Number(M[1]),i,Number(M[5])).getTime()}function ote()`;
  const MyRe = /function My\(t\)\{[\s\S]*?\}function ote\(\)/;
  if (MyRe.test(out)) { out = out.replace(MyRe, newMy); datePatched.push('My'); }
  if (datePatched.length !== 2) throw new Error('date patch incomplete: ' + datePatched.join(','));

  // Pluralization: do not append English -s after Chinese nouns.
  const pluralPatched = [];
  const gxOld = 'function gx(t,e,n=`${e}s`){return t===1?e:n}';
  const gxNew = 'function gx(t,e,n=`${e}s`){return t===1?e:(/[\\u4e00-\\u9fff]/.test(e)?e:n)}';
  if (out.includes(gxOld)) { out = out.replace(gxOld, gxNew); pluralPatched.push('gx'); }
  let suffixN = 0;
  out = out.replace(/\?"":"s"/g, () => { suffixN++; return '?"":""'; });
  out = out.replace(/\?"item":"items"/g, () => { suffixN++; return '?"件物品":"件物品"'; });
  if (suffixN) pluralPatched.push('suffix:' + suffixN);

  const polishPatched = [];
  const pvOld = 'function PV(t){return t>0?`${t}s`:"none"}';
  const pvNew = 'function PV(t){return t>0?`${t}秒`:"无"}';
  if (out.includes(pvOld)) { out = out.replace(pvOld, pvNew); polishPatched.push('PV'); }
  const iconOld = '`${e.iconScale}x 个图标 · ${e.display}`';
  const iconNew = '`${e.iconScale}x 个图标 · ${{"auto":"自动","desktop":"普通","deck":"大（Steam Deck）"}[e.display]||e.display}`';
  if (out.includes(iconOld)) { out = out.replace(iconOld, iconNew); polishPatched.push('iconScale'); }
  const talkN = (out.match(/\(talk\)/g) || []).length;
  if (talkN) { out = out.replace(/\(talk\)/g, '（讨论）'); polishPatched.push('talk:' + talkN); }
  const ach1 = 'name:"Category:Restored"';
  if (out.includes(ach1)) { out = out.replaceAll(ach1, 'name:"分类:已恢复"'); polishPatched.push('achCategory'); }
  const ach2 = 'name:"// ==UserScript=="';
  if (out.includes(ach2)) { out = out.replaceAll(ach2, 'name:"// ==用户脚本=="'); polishPatched.push('achUserScript'); }
  let dateDisplayN = 0;
  const monthZh = { Jan: '1', Feb: '2', Mar: '3', Apr: '4', May: '5', Jun: '6', Jul: '7', Aug: '8', Sep: '9', Oct: '10', Nov: '11', Dec: '12' };
  out = out.replace(/(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})(?:, (\d{2}):(\d{2}) (AM|PM))?/g, (m, d, mon, y, hh, mm, ap) => {
    dateDisplayN++;
    let r = `${d} ${monthZh[mon]}月 ${y}`;
    if (hh) { const H = Number(hh); const h12 = H % 12 === 0 ? 12 : H % 12; r += `, ${String(h12).padStart(2, '0')}:${mm} ${ap === 'AM' ? '上午' : '下午'}`; }
    return r;
  });
  if (dateDisplayN) polishPatched.push('dates:' + dateDisplayN);
  acorn.parse(out, { ecmaVersion: 'latest', sourceType: 'module' });
  return { out, used, reps, skippedQuasi, menuPatched, datePatched, pluralPatched, polishPatched };
}

function main() {
  const gameDir = findGameDir();
  if (!gameDir) {
    console.error('未找到游戏目录。请把游戏文件夹（包含 Deleted Wiki.exe）拖到 安装汉化.bat 上，或手动输入完整路径。');
    process.exitCode = 1;
    return;
  }
  const asarPath = path.join(gameDir, 'resources', 'app.asar');
  const backupPath = path.join(gameDir, 'resources', 'app.asar.orig');
  const exePath = path.join(gameDir, 'Deleted Wiki.exe');
  console.log('游戏目录：' + gameDir);
  if (!fs.existsSync(asarPath)) { console.error('找不到 resources/app.asar，请确认游戏目录正确。'); process.exitCode = 1; return; }
  const curSha = sha256(asarPath);
  if (curSha === PATCHED_SHA) {
    console.log('检测到已经安装过本汉化补丁，无需重复安装。');
    return;
  }
  if (curSha !== ORIG_SHA) {
    console.error('当前 app.asar 与受支持的 1.0.24 原版不一致。');
    console.error('可能游戏已更新、或已安装其他模组。请先在 Steam 中验证游戏文件完整性后再试。');
    console.log('当前 SHA-256: ' + curSha);
    process.exitCode = 2;
    return;
  }
  try {
    if (fs.existsSync(backupPath)) {
      const bsha = sha256(backupPath);
      if (bsha !== ORIG_SHA) {
        fs.copyFileSync(backupPath, backupPath + '.bak');
      }
    }
    fs.copyFileSync(asarPath, backupPath);
    console.log('原版备份：' + backupPath);
  } catch (e) {
    throw new Error('备份原版 app.asar 失败：' + e.message + '（请确认游戏已关闭）');
  }
  // Extract
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deletedwiki-zh-'));
  const tmpAsar = tmpDir + '.zh.asar';
  try {
    console.log('正在解包游戏界面资源……');
    asar.extract(asarPath, tmpDir);
    const relBundle = REL_BUNDLE;
    const bundlePath = path.join(tmpDir, ...relBundle);
    if (!fs.existsSync(bundlePath)) throw new Error('未找到界面脚本：' + relBundle.join('/'));
    const srcCode = fs.readFileSync(bundlePath, 'utf8');
    console.log('正在翻译文本（约需几秒）……');
    const res = translateBundle(srcCode);
    fs.writeFileSync(bundlePath, res.out, 'utf8');
    const htmlPath = path.join(tmpDir, 'dist', 'index.html');
    let html = fs.readFileSync(htmlPath, 'utf8');
    html = html.replace('<html lang="en">', '<html lang="zh-CN">')
      .replace('<title>Deleted Wiki: Clean Up the Lost Files</title>', '<title>被删的维基：清理失落的文件</title>')
      .replace('aria-label="Clique Games logo reveal. Press Escape to skip."', 'aria-label="Clique Games 标志展示。按 Escape 跳过。"');
    fs.writeFileSync(htmlPath, html, 'utf8');
    console.log('正在重新打包 app.asar……');
    const packInfo = asar.pack(tmpAsar, tmpDir, tmpDir + '.header.json');
    const newSha = sha256(tmpAsar);
    if (newSha !== PATCHED_SHA) {
      throw new Error('补丁结果校验失败（版本或翻译数据不匹配）：' + newSha + '，期望 ' + PATCHED_SHA);
    }
    fs.copyFileSync(tmpAsar, asarPath);
    const finalSha = sha256(asarPath);
    if (finalSha !== PATCHED_SHA) throw new Error('写入后的 app.asar 校验失败：' + finalSha);
    console.log('安装成功！汉化已应用到：' + asarPath);
    console.log('统计：翻译 ' + Object.keys(dict).length + ' 条，替换 ' + res.reps.length + ' 处；打包大小 ' + packInfo.totalBytes + ' 字节。');
    console.log('接下来直接从 Steam 启动游戏即可。若要还原英文，请运行“还原原版.bat”。');
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
    for (const f of [tmpDir + '.header.json', tmpDir + '.meta.json', tmpAsar]) { try { fs.rmSync(f, { force: true }); } catch (_) {} }
  }
}

try { main(); } catch (e) { console.error('[失败] ' + (e && e.message ? e.message : e)); if (process.env.DEBUG) console.error(e && e.stack); process.exitCode = 1; }
