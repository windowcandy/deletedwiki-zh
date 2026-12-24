// Deleted Wiki 简体中文补丁安装器（独立运行版，通过游戏自带 Electron 的 Node 运行）
// 支持 Windows 与 macOS；macOS 采用内容适配 + 自动重签。
'use strict';
process.noAsar = true;
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const acorn = require('./acorn.js');
const asar = require('./asar.cjs');
const locate = require('./locate.cjs');
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dict.json'), 'utf8'));

const ARGS = process.argv.slice(2);
const POSITIONAL = ARGS.filter((a) => !a.startsWith('--'));
const FORCE = ARGS.includes('--force');
const DRY_RUN = ARGS.includes('--dry-run') || ARGS.includes('--check');
const PATCH_ID = 'v1.0.24-zh.4';

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function createWorkDir(asarPath) {
  const bases = [
    os.tmpdir(),
    path.join(path.dirname(asarPath), '.deletedwiki-zh-tmp'),
    path.join(os.homedir(), '.deletedwiki-zh-tmp'),
  ];
  let lastErr = null;
  for (const base of bases) {
    try {
      fs.mkdirSync(base, { recursive: true });
      return fs.mkdtempSync(path.join(base, 'work-'));
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error('无法创建临时目录：' + (lastErr && lastErr.message ? lastErr.message : lastErr)
    + '（可尝试设置环境变量 TEMP 指向可写目录）');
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

const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MENU_EN = ['File', 'Edit', 'View', 'Favorites', 'Tools', 'Theme', 'Help'];
const DATE_LITERAL_RE = /^\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}/;

function translateBundle(code, opts = {}) {
  const strict = !!opts.strict;
  const warnings = [];
  const menuEn = MENU_EN;
  const menuZh = {};
  for (const en of menuEn) menuZh[en] = dict[en] || en;
  const zZre = /const zZ=\[[^\]]*\](?=;)/;
  const loopRe = /for\(const v of zZ\)\{const O=v\.toLowerCase\(\),D=Ko\("cn-menu",v,`[^`]*`\);/;
  const canMenu = zZre.test(code) && loopRe.test(code);
  if (!canMenu) {
    if (strict) throw new Error('menu patch incomplete: zZ/loop not found');
    warnings.push('未找到菜单结构，菜单标签保留英文（版本差异，不影响其他翻译）');
  }

  const S9re = /const S9=\[[^\]]*\];/;
  const MyRe = /function My\(t\)\{[\s\S]*?\}function ote\(\)/;
  const canDate = S9re.test(code) && MyRe.test(code);
  if (!canDate) {
    if (strict) throw new Error('date patch incomplete: S9/My not found');
    warnings.push('未找到日期解析结构，跳过日期内部补丁（月份名保留英文）');
  }

  const skipLiterals = new Set();
  // Route prefixes are protocol values with fixed-length slicing in the game
  // (item: -> slice(5), article: -> slice(8)). Never localize them.
  const routePrefixes = new Set(['item:', 'article:', 'item:${}', 'article:${}']);
  if (!canMenu) for (const m of menuEn) skipLiterals.add(m);
  if (!canDate) for (const m of [...locate.MONTHS_EN_SHORT, ...MONTHS_FULL]) skipLiterals.add(m);

  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
  const reps = [];
  const used = new Set();
  const skippedQuasi = [];
  function visit(node, parent) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'Literal' && typeof node.value === 'string' && !isKeyPosition(node, parent)) {
      const s = node.value;
      if (!routePrefixes.has(s) && !skipLiterals.has(s) && !(!canDate && DATE_LITERAL_RE.test(s)) && Object.prototype.hasOwnProperty.call(dict, s)) {
        reps.push({ start: node.start, end: node.end, text: JSON.stringify(dict[s]), kind: 'lit', s });
        used.add(s);
      }
    } else if (node.type === 'TemplateLiteral') {
      let pattern = '';
      for (let i = 0; i < node.quasis.length; i++) {
        pattern += node.quasis[i].value.cooked;
        if (i < node.expressions.length) pattern += '${}';
      }
      if (!routePrefixes.has(pattern) && !(!canDate && DATE_LITERAL_RE.test(pattern)) && Object.prototype.hasOwnProperty.call(dict, pattern)) {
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
  const menuPatched = [];
  if (canMenu) {
    out = out.replace(zZre, 'const zZ=' + JSON.stringify(menuEn));
    menuPatched.push('zZ');
    out = out.replace(loopRe, 'for(const v of zZ){const O=v.toLowerCase(),L=' + JSON.stringify(menuZh) + '[v]||v,D=Ko("cn-menu",L,`${L} 菜单`);');
    menuPatched.push('loop');
  }

  // Date internals: keep parsing compatible; display dates converted later.
  const datePatched = [];
  if (canDate) {
    out = out.replace(S9re, 'const S9=' + JSON.stringify(locate.MONTHS_EN_SHORT) + ';');
    datePatched.push('S9');
    const newMy = String.raw`function My(t){const M=/^(\d{1,2}) ([A-Za-z]{3}|\d{1,2}月) (\d{4}), (\d{2}):(\d{2}) (AM|PM|上午|下午)$/.exec(t);if(!M)throw new Error("[finale] not a wiki stamp: "+t);const E=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];let n=/月$/.test(M[2])?parseInt(M[2],10)-1:E.indexOf(M[2]);if(n<0||n>11)throw new Error("[finale] not a wiki stamp: "+t);const i=Number(M[4])%12+((M[6]==="PM"||M[6]==="下午")?12:0);return new Date(Number(M[3]),n,Number(M[1]),i,Number(M[5])).getTime()}function ote()`;
    out = out.replace(MyRe, newMy);
    datePatched.push('My');
  }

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
  if (canDate) {
    const monthZh = { Jan: '1', Feb: '2', Mar: '3', Apr: '4', May: '5', Jun: '6', Jul: '7', Aug: '8', Sep: '9', Oct: '10', Nov: '11', Dec: '12' };
    out = out.replace(/(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})(?:, (\d{2}):(\d{2}) (AM|PM))?/g, (m, d, mon, y, hh, mm, ap) => {
      dateDisplayN++;
      let r = `${d} ${monthZh[mon]}月 ${y}`;
      if (hh) { const H = Number(hh); const h12 = H % 12 === 0 ? 12 : H % 12; r += `, ${String(h12).padStart(2, '0')}:${mm} ${ap === 'AM' ? '上午' : '下午'}`; }
      return r;
    });
    if (dateDisplayN) polishPatched.push('dates:' + dateDisplayN);
  }
  acorn.parse(out, { ecmaVersion: 'latest', sourceType: 'module' });
  return { out, used, reps, skippedQuasi, menuPatched, datePatched, pluralPatched, polishPatched, canMenu, canDate, warnings };
}

function patchHtml(html) {
  let out = html;
  const changed = [];
  if (out.includes('<html lang="en">')) {
    out = out.replace('<html lang="en">', '<html lang="zh-CN">');
    changed.push('lang');
  } else {
    const m = out.match(/<html\b[^>]*>/i);
    if (m && !/\blang=["']zh-CN["']/i.test(m[0])) {
      const tag = m[0];
      const newTag = /\blang=["'][^"']*["']/i.test(tag)
        ? tag.replace(/\blang=["'][^"']*["']/i, 'lang="zh-CN"')
        : tag.replace(/>$/, ' lang="zh-CN">');
      if (newTag !== tag) { out = out.replace(tag, newTag); changed.push('lang'); }
    }
  }
  if (out.includes('<title>Deleted Wiki: Clean Up the Lost Files</title>')) {
    out = out.replace('<title>Deleted Wiki: Clean Up the Lost Files</title>', '<title>' + locate.ZH_TITLE + '</title>');
    changed.push('title');
  } else {
    const m = out.match(/<title>[^<]*<\/title>/i);
    if (m && !m[0].includes(locate.ZH_TITLE)) {
      out = out.replace(m[0], '<title>' + locate.ZH_TITLE + '</title>');
      changed.push('title');
    }
  }
  if (out.includes('aria-label="Clique Games logo reveal. Press Escape to skip."')) {
    out = out.replace('aria-label="Clique Games logo reveal. Press Escape to skip."', 'aria-label="Clique Games 标志展示。按 Escape 跳过。"');
    changed.push('aria');
  } else if (out.includes('Clique Games logo reveal. Press Escape to skip.')) {
    out = out.replace(/Clique Games logo reveal\. Press Escape to skip\./g, 'Clique Games 标志展示。按 Escape 跳过。');
    changed.push('aria');
  }
  return { html: out, changed };
}

function readHtmlFromAsar(asarPath) {
  try {
    const buf = asar.readFile(asarPath, 'dist/index.html');
    return buf ? buf.toString('utf8') : '';
  } catch (_) { return ''; }
}

function backupOriginal(asarPath, backupPath, curSha, platform, appPath, newSha, version) {
  try {
    if (fs.existsSync(backupPath)) {
      const bsha = sha256(backupPath);
      if (bsha !== curSha) fs.copyFileSync(backupPath, backupPath + '.bak');
    }
    if (!fs.existsSync(backupPath) || sha256(backupPath) !== curSha) {
      fs.copyFileSync(asarPath, backupPath);
    }
    const meta = {
      patch: PATCH_ID,
      platform,
      appPath: appPath || null,
      appVersion: version || null,
      originalSha256: curSha,
      patchedSha256: newSha,
      createdAt: new Date().toISOString(),
    };
    fs.writeFileSync(backupPath + '.json', JSON.stringify(meta, null, 2) + '\n', 'utf8');
    console.log('原版备份：' + backupPath);
  } catch (e) {
    throw new Error('备份原版 app.asar 失败：' + e.message + '（请确认游戏已关闭且目录可写）');
  }
}

function main() {
  const platform = process.platform;
  const extra = [];
  if (POSITIONAL[0]) extra.push(POSITIONAL[0]);
  const found = locate.findGame(platform, extra);
  if (!found) {
    if (platform === 'darwin') {
      console.error('未找到 Deleted Wiki.app。请把 Deleted Wiki.app 拖到 安装汉化.command 上，');
      console.error('或在终端中运行：bash 安装汉化.command "/Applications/Deleted Wiki.app"');
    } else {
      console.error('未找到游戏目录。请把游戏文件夹（包含 Deleted Wiki.exe）拖到 安装汉化.bat 上，或手动输入完整路径。');
    }
    process.exitCode = 1;
    return;
  }
  const { asarPath, appPath, gameDir } = found;
  const backupPath = asarPath + '.orig';
  const strict = platform === 'win32';
  const version = platform === 'darwin' ? locate.appVersion(appPath) : '';

  console.log('平台：' + (platform === 'darwin' ? 'macOS' : 'Windows'));
  console.log(platform === 'darwin' ? '游戏 App：' + appPath : '游戏目录：' + gameDir);
  if (version) console.log('游戏版本：' + version);
  console.log('界面资源：' + asarPath);
  if (!fs.existsSync(asarPath)) { console.error('找不到 app.asar，请确认游戏目录正确。'); process.exitCode = 1; return; }

  const curSha = sha256(asarPath);
  if (strict && curSha === locate.WIN_PATCHED_SHA) {
    console.log('检测到已经安装过本汉化补丁，无需重复安装。');
    return;
  }
  if (strict && (locate.WIN_LEGACY_PATCHED_SHAS || []).includes(curSha)) {
    console.log('检测到旧版本汉化补丁（v1.0.24-zh.2 或更早）。');
    console.log('请先运行“还原原版.bat”，或在 Steam 中验证游戏文件完整性后，再重新安装本版。');
    console.log('当前 SHA-256: ' + curSha);
    process.exitCode = 3;
    return;
  }
  if (strict && curSha !== locate.WIN_ORIG_SHA) {
    console.error('当前 app.asar 与受支持的 Windows 1.0.24 原版不一致。');
    console.error('可能游戏已更新、或已安装其他模组。请先在 Steam 中验证游戏文件完整性后再试。');
    console.log('当前 SHA-256: ' + curSha);
    process.exitCode = 2;
    return;
  }
  if (!strict) {
    const curHtml = readHtmlFromAsar(asarPath);
    if (locate.isPatchedHtml(curHtml)) {
      console.log('检测到当前已安装中文补丁，无需重复安装。');
      return;
    }
    if (curSha === locate.WIN_ORIG_SHA || curSha === locate.WIN_PATCHED_SHA) {
      console.log('提示：检测到的 app.asar 哈希与 Windows 版相同。');
    } else {
      console.log('检测到 macOS 版；本安装器按界面内容适配，不要求特定整包哈希。');
    }
    try {
      const plist = fs.readFileSync(path.join(appPath, 'Contents', 'Info.plist'), 'latin1');
      if (plist.includes('ElectronAsarIntegrity')) {
        console.log('提示：检测到 ElectronAsarIntegrity 字段；如启动后出现异常，请先还原并反馈。');
      }
    } catch (_) { /* ignore */ }
  }

  const tmpDir = createWorkDir(asarPath);
  const tmpParent = path.dirname(tmpDir);
  const tmpAsar = tmpDir + '.zh.asar';
  try {
    console.log('正在解包游戏界面资源……');
    asar.extract(asarPath, tmpDir);
    const bundle = locate.findMainBundle(tmpDir);
    if (!bundle) throw new Error('未找到界面脚本 dist/assets/index-*.js');
    console.log('界面脚本：' + bundle.rel + '（' + bundle.size + ' 字节）');
    const srcCode = fs.readFileSync(bundle.file, 'utf8');
    console.log('正在翻译文本（约需几秒）……');
    const res = translateBundle(srcCode, { strict });
    if (res.warnings.length) for (const w of res.warnings) console.warn('[提示] ' + w);
    const total = Object.keys(dict).length;
    const usedCount = res.used.size;
    console.log('词条统计：匹配 ' + usedCount + ' / ' + total + ' 条，替换 ' + res.reps.length + ' 处。');
    if (!strict && !FORCE && usedCount < Math.floor(total * 0.85)) {
      throw new Error('匹配到的词条过少（' + usedCount + ' / ' + total + '），可能不是受支持的游戏版本。若确认要尝试，请加 --force；也可先运行 --dry-run 查看。');
    }
    fs.writeFileSync(bundle.file, res.out, 'utf8');
    if (res.skippedQuasi.length) console.warn('[提示] 有 ' + res.skippedQuasi.length + ' 条模板占位符数量不匹配，已跳过。');
    const htmlPath = path.join(tmpDir, 'dist', 'index.html');
    let html = fs.readFileSync(htmlPath, 'utf8');
    const hp = patchHtml(html);
    html = hp.html;
    fs.writeFileSync(htmlPath, html, 'utf8');
    if (hp.changed.length < 3) console.log('提示：index.html 仅修改了 ' + (hp.changed.join(', ') || '无') + '，其余项可能已不同。');

    console.log('正在重新打包 app.asar……');
    const packInfo = asar.pack(tmpAsar, tmpDir, tmpDir + '.header.json');
    const newSha = sha256(tmpAsar);
    if (strict && newSha !== locate.WIN_PATCHED_SHA) {
      throw new Error('补丁结果校验失败（版本或翻译数据不匹配）：' + newSha + '，期望 ' + locate.WIN_PATCHED_SHA);
    }
    if (DRY_RUN) {
      console.log('试运行完成：未写入游戏文件。');
      console.log('结果 SHA-256: ' + newSha + '；打包大小 ' + packInfo.totalBytes + ' 字节。');
      return;
    }
    backupOriginal(asarPath, backupPath, curSha, platform, appPath, newSha, version);
    fs.copyFileSync(tmpAsar, asarPath);
    const finalSha = sha256(asarPath);
    if (finalSha !== newSha) throw new Error('写入后的 app.asar 校验失败：' + finalSha);
    if (platform === 'darwin') {
      const signed = locate.signMacApp(appPath);
      if (!signed.ok) {
        console.error('[失败] 重新签名失败：' + signed.error);
        console.error('正在还原原版 app.asar，避免游戏无法启动……');
        try {
          fs.copyFileSync(backupPath, asarPath);
          const s2 = locate.signMacApp(appPath);
          if (s2.ok) console.error('已还原原版并重新签名。请把上面的错误信息反馈给作者。');
          else console.error('已还原原版 app.asar，但原版也需要重新签名；请在 Steam 中验证游戏文件完整性。');
        } catch (e) { console.error('自动还原失败：' + e.message + '；请在 Steam 中验证游戏文件完整性。'); }
        process.exitCode = 3;
        return;
      }
      console.log('已重新签名 App（ad-hoc）。');
    }
    console.log('安装成功！汉化已应用到：' + asarPath);
    console.log('统计：翻译 ' + total + ' 条，替换 ' + res.reps.length + ' 处；打包大小 ' + packInfo.totalBytes + ' 字节。');
    console.log('本次补丁结果 SHA-256: ' + newSha);
    console.log(platform === 'darwin'
      ? '接下来直接从 Steam 启动游戏即可。若要还原英文，请运行 还原原版.command。'
      : '接下来直接从 Steam 启动游戏即可。若要还原英文，请运行 还原原版.bat。');
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
    for (const f of [tmpDir + '.header.json', tmpDir + '.meta.json', tmpAsar]) { try { fs.rmSync(f, { force: true }); } catch (_) {} }
    if (path.basename(tmpParent) === '.deletedwiki-zh-tmp') { try { fs.rmdirSync(tmpParent); } catch (_) {} }
  }
}

try { main(); } catch (e) { console.error('[失败] ' + (e && e.message ? e.message : e)); if (process.env.DEBUG) console.error(e && e.stack); process.exitCode = 1; }
