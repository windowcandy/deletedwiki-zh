// Minimal Electron ASAR reader/writer (no external deps).
const fs = require('fs');
const path = require('path');

function readHeader(archive) {
  const fd = fs.openSync(archive, 'r');
  const head = Buffer.alloc(16);
  fs.readSync(fd, head, 0, 16, 0);
  const first = head.readUInt32LE(0);
  const headerPickleSize = head.readUInt32LE(4);
  const payloadSize = head.readUInt32LE(8);
  const stringLen = head.readUInt32LE(12);
  if (first !== 4) throw new Error(`unexpected asar prefix ${first}`);
  const total = 8 + headerPickleSize;
  const buf = Buffer.alloc(total);
  fs.readSync(fd, buf, 0, total, 0);
  const json = buf.toString('utf8', 16, 16 + stringLen);
  const header = JSON.parse(json);
  fs.closeSync(fd);
  return { header, dataStart: total, meta: { headerPickleSize, payloadSize, stringLen } };
}

function walk(header, fn, prefix = '') {
  for (const [name, entry] of Object.entries(header.files)) {
    const rel = prefix ? `${prefix}/${name}` : name;
    fn(rel, entry);
    if (entry.files) walk(entry, fn, rel);
  }
}

function extract(archive, outDir) {
  const { header, dataStart, meta } = readHeader(archive);
  const data = fs.readFileSync(archive);
  let files = 0, unpacked = 0, links = 0, bytes = 0;
  walk(header, (rel, entry) => {
    const dest = path.join(outDir, ...rel.split('/'));
    if (entry.files) { fs.mkdirSync(dest, { recursive: true }); return; }
    if (entry.link) { links++; fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, entry.link); return; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (entry.unpacked) { unpacked++; return; }
    const off = dataStart + Number(entry.offset);
    const slice = data.subarray(off, off + entry.size);
    fs.writeFileSync(dest, slice);
    files++; bytes += entry.size;
  });
  fs.writeFileSync(outDir + '.header.json', JSON.stringify(header));
  return { files, unpacked, links, packedBytes: bytes, dataStart, meta };
}

function findEntry(header, rel) {
  const parts = rel.split('/').filter(Boolean);
  let cur = header;
  for (const part of parts) {
    if (!cur || !cur.files || !Object.prototype.hasOwnProperty.call(cur.files, part)) return null;
    cur = cur.files[part];
  }
  return cur && !cur.files ? cur : null;
}

function readFile(archive, rel) {
  const { header, dataStart } = readHeader(archive);
  const entry = findEntry(header, rel);
  if (!entry) return null;
  if (entry.link) return Buffer.from(entry.link, 'utf8');
  if (entry.unpacked) {
    const p = path.join(archive + '.unpacked', ...rel.split('/'));
    return fs.readFileSync(p);
  }
  const fd = fs.openSync(archive, 'r');
  try {
    const buf = Buffer.alloc(entry.size);
    fs.readSync(fd, buf, 0, entry.size, dataStart + Number(entry.offset));
    return buf;
  } finally {
    fs.closeSync(fd);
  }
}

function pack(archive, srcDir, headerJsonPath) {
  const header = JSON.parse(fs.readFileSync(headerJsonPath, 'utf8'));
  const chunks = [];
  let offset = 0;
  walk(header, (rel, entry) => {
    if (entry.files) return;
    if (entry.unpacked || entry.link) return; // not stored in packed data
    const src = path.join(srcDir, ...rel.split('/'));
    if (!fs.existsSync(src)) throw new Error(`missing packed source file: ${rel}`);
    const buf = fs.readFileSync(src);
    entry.size = buf.length;
    entry.offset = String(offset);
    chunks.push(buf);
    offset += buf.length;
  });
  const json = JSON.stringify(header);
  const strBuf = Buffer.from(json, 'utf8');
  const payloadContent = 4 + strBuf.length;
  const pad = (4 - (payloadContent % 4)) % 4;
  const payloadSize = payloadContent + pad;
  const headerPickleSize = payloadSize + 4;
  const totalHeader = 8 + headerPickleSize;
  const prefix = Buffer.alloc(16);
  prefix.writeUInt32LE(4, 0);
  prefix.writeUInt32LE(headerPickleSize, 4);
  prefix.writeUInt32LE(payloadSize, 8);
  prefix.writeUInt32LE(strBuf.length, 12);
  const padBuf = Buffer.alloc(pad);
  const data = Buffer.concat(chunks);
  const out = Buffer.concat([prefix, strBuf, padBuf, data]);
  fs.writeFileSync(archive, out);
  return { archive, entries: chunks.length, dataStart: totalHeader, dataBytes: data.length, totalBytes: out.length };
}

module.exports = { readHeader, walk, extract, pack, readFile };

if (require.main === module) {
  const [cmd, a, b, c] = process.argv.slice(2);
  if (cmd === 'info') {
    const { header, dataStart, meta } = readHeader(a);
    const stats = { dirs: 0, files: 0, unpacked: 0, links: 0, packedBytes: 0 };
    walk(header, (rel, e) => {
      if (e.files) stats.dirs++;
      else if (e.link) stats.links++;
      else if (e.unpacked) stats.unpacked++;
      else { stats.files++; stats.packedBytes += e.size; }
    });
    console.log(JSON.stringify({ archive: a, dataStart, meta, ...stats }, null, 2));
  } else if (cmd === 'extract') {
    console.log(JSON.stringify(extract(a, b)));
  } else if (cmd === 'pack') {
    console.log(JSON.stringify(pack(a, b, c || (b + '.header.json'))));
  } else {
    console.error('usage: asar.cjs info|extract|pack ...');
    process.exit(1);
  }
}
