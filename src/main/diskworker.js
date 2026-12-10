// Trabalho pesado de disco fora da janela e do processo principal: mapear tamanhos, medir/limpar lixo e achar duplicados.
const { parentPort, workerData } = require('worker_threads');
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const job = workerData;
const post = m => parentPort.postMessage(m);
let lastTick = 0;
const tick = m => { const n = Date.now(); if (n - lastTick > 150) { lastTick = n; post({ type: 'progress', ...m }); } };

function* walk(root, depthCap = Infinity) { // diretórios iterativos; não segue atalhos/junções (evita contar duas vezes e laços)
  const stack = [[root, 0]];
  while (stack.length) {
    const [dir, depth] = stack.pop();
    let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      const p = path.join(dir, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) { if (depth < depthCap) stack.push([p, depth + 1]); }
      else if (e.isFile()) yield p;
    }
  }
}
const sizeOf = p => { try { return fs.lstatSync(p).size; } catch { return 0; } };

function mapDisk(root) {
  const dirs = new Map(); // pasta -> bytes (só até 7 níveis abaixo da raiz, para caber na memória)
  const big = []; let minBig = 0, files = 0, bytes = 0;
  const rootDepth = root.split(path.sep).filter(Boolean).length;
  for (const f of walk(root)) {
    let st; try { st = fs.lstatSync(f); } catch { continue; }
    const sz = st.size; files++; bytes += sz;
    let d = path.dirname(f);
    for (;;) {
      const depth = d.split(path.sep).filter(Boolean).length - rootDepth;
      if (depth <= 7) dirs.set(d, (dirs.get(d) || 0) + sz);
      if (d.length <= root.length) break;
      const up = path.dirname(d); if (up === d) break; d = up;
    }
    if (sz > minBig || big.length < 80) {
      big.push({ path: f, size: sz, mtime: st.mtimeMs });
      if (big.length > 80) { big.sort((a, b) => b.size - a.size); big.length = 80; minBig = big[79].size; }
    }
    if ((files & 255) === 0) tick({ files, bytes, at: path.dirname(f) });
  }
  big.sort((a, b) => b.size - a.size);
  // envia só pastas com pelo menos 1 MB (o resto vira "outros" na tela)
  const out = [];
  for (const [p, s] of dirs) if (s >= 1048576 || p === root) out.push([p, s]);
  return { root, files, bytes, dirs: out, big };
}

function dirBytes(p) {
  let n = 0;
  try {
    const st = fs.lstatSync(p);
    if (st.isFile()) return st.size;
    if (!st.isDirectory()) return 0;
  } catch { return 0; }
  for (const f of walk(p)) { n += sizeOf(f); }
  return n;
}

// pastas Temp: só contam/limpam arquivos parados há um tempo (os recentes quase sempre estão em uso por um programa aberto;
// a Limpeza de Disco do Windows faz igual). Assim o tamanho prometido é o que dá para apagar de verdade.
const isOld = (st, g) => !g.minAge || Date.now() - Math.max(st.mtimeMs, st.birthtimeMs) > g.minAge; // criação também conta: um instalador que acabou de extrair arquivos com datas antigas não perde nada
function oldBytes(p, g) { let n = 0; for (const f of walk(p)) { try { const st = fs.lstatSync(f); if (isOld(st, g)) n += st.size; } catch {} } return n; }
function sizes(groups) {
  return groups.map(g => {
    let b = 0, n = 0;
    for (const p of g.paths) { b += g.minAge ? oldBytes(p, g) : dirBytes(p); tick({ at: p }); }
    for (const f of g.files || []) { b += sizeOf(f); n++; }
    return { id: g.id, bytes: b, count: n };
  });
}

// apaga o CONTEÚDO das pastas (nunca a pasta em si); arquivos em uso ficam e são pulados
// limpeza por idade: apaga arquivo por arquivo (só os antigos) e depois as pastas que ficaram vazias
function cleanOld(g) {
  let freed = 0, failed = 0;
  for (const dir of g.paths) {
    for (const f of walk(dir)) {
      let st; try { st = fs.lstatSync(f); } catch { continue; }
      if (!isOld(st, g)) continue;
      try { fs.unlinkSync(f); freed += st.size; } catch { failed++; }
      tick({ at: f, freed });
    }
    const dirs = []; const stack = [dir];
    while (stack.length) { const d = stack.pop(); let ents; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; } for (const e of ents) if (e.isDirectory() && !e.isSymbolicLink()) { const p = path.join(d, e.name); dirs.push(p); stack.push(p); } }
    for (const d of dirs.reverse()) { try { fs.rmdirSync(d); } catch {} } // só sai se estiver vazia
  }
  return { id: g.id, freed, failed };
}
function clean(groups) {
  return groups.map(g => {
    if (g.minAge) return cleanOld(g);
    let freed = 0, failed = 0;
    for (const dir of g.paths) {
      let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
      for (const e of ents) {
        const p = path.join(dir, e.name);
        if (e.isSymbolicLink()) continue;
        const before = e.isDirectory() ? dirBytes(p) : sizeOf(p);
        try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 0 }); } catch { failed++; }
        const after = fs.existsSync(p) ? (e.isDirectory() ? dirBytes(p) : sizeOf(p)) : 0;
        freed += Math.max(0, before - after);
        tick({ at: p, freed });
      }
    }
    return { id: g.id, freed, failed };
  });
}

function hashFile(p, partial) {
  const h = crypto.createHash('sha256'), fd = fs.openSync(p, 'r');
  try {
    const buf = Buffer.allocUnsafe(1 << 20); let pos = 0, n;
    while ((n = fs.readSync(fd, buf, 0, buf.length, pos)) > 0) { h.update(buf.subarray(0, n)); pos += n; if (partial && pos >= 65536) break; }
  } finally { fs.closeSync(fd); }
  return h.digest('hex');
}

function dups(root, minSize) {
  const bySize = new Map(); let files = 0;
  for (const f of walk(root)) {
    const sz = sizeOf(f); files++;
    if (sz >= minSize) { const a = bySize.get(sz); a ? a.push(f) : bySize.set(sz, [f]); }
    if ((files & 255) === 0) tick({ files, at: path.dirname(f) });
  }
  const groups = [];
  for (const [sz, list] of bySize) {
    if (list.length < 2) continue;
    const byPart = new Map();
    for (const f of list) { try { const k = hashFile(f, true); (byPart.get(k) || byPart.set(k, []).get(k)).push(f); } catch {} }
    for (const cand of byPart.values()) {
      if (cand.length < 2) continue;
      const byFull = new Map();
      for (const f of cand) { try { const k = hashFile(f, false); (byFull.get(k) || byFull.set(k, []).get(k)).push(f); tick({ at: f }); } catch {} }
      for (const same of byFull.values()) if (same.length > 1) groups.push({ size: sz, paths: same });
    }
  }
  groups.sort((a, b) => b.size * (b.paths.length - 1) - a.size * (a.paths.length - 1));
  return { files, groups: groups.slice(0, 200) };
}

try {
  let result;
  if (job.op === 'map') result = mapDisk(job.root);
  else if (job.op === 'sizes') result = sizes(job.groups);
  else if (job.op === 'clean') result = clean(job.groups);
  else if (job.op === 'dups') result = dups(job.root, job.minSize || 5 * 1048576);
  post({ type: 'done', result });
} catch (e) { post({ type: 'error', error: String(e?.message || e) }); }
