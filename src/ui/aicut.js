// Recorte do fundo por IA (U²-Net pequeno, no próprio PC). smartCut(canvas) devolve { canvas, ok, ai }: se a IA não puder rodar,
// cai no recorte por cores (autoCut). O worker (assets/cut.js) só faz a inferência; aqui ficam o preparo da imagem e o acabamento.
'use strict';
const NyxCut = (() => {
  const SIZE = 320;
  let worker = null, ready = null, n = 0, idle = null;
  const jobs = new Map();
  const call = (msg, transfer = []) => new Promise((res, rej) => { const id = ++n; jobs.set(id, { res, rej }); worker.postMessage({ ...msg, id }, transfer); });
  function reset(why) { clearTimeout(idle); worker?.terminate(); worker = null; ready = null; for (const j of jobs.values()) j.rej(new Error(why)); jobs.clear(); }
  function init() {
    return ready ||= (async () => {
      const m = await window.nyx.call('cut:model');
      worker = new Worker('../../assets/cut.js');
      worker.onmessage = ({ data }) => { const j = jobs.get(data.id); if (!j) return; jobs.delete(data.id); data.err ? j.rej(new Error(data.err)) : j.res(data.out); };
      worker.onerror = e => reset(e.message || 'o recorte parou');
      await call({ type: 'init', wasm: m.wasm, model: m.model }, [m.wasm, m.model]);
    })().catch(e => { reset(String(e.message || e)); throw e; });
  }
  const sleepSoon = () => { clearTimeout(idle); idle = setTimeout(() => reset('parado'), 60e3); }; // libera ~40 MB quando não está em uso

  // entrada do modelo: imagem esticada para SIZE×SIZE, dividida pelo maior valor e normalizada (como o modelo foi treinado)
  function prepare(src) {
    const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, SIZE, SIZE);
    const px = g.getImageData(0, 0, SIZE, SIZE).data, N = SIZE * SIZE, out = new Float32Array(3 * N), M = [0.485, 0.456, 0.406], S = [0.229, 0.224, 0.225];
    let mx = 1; for (let i = 0; i < N; i++) mx = Math.max(mx, px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) out[k * N + i] = (px[i * 4 + k] / mx - M[k]) / S[k];
    return out;
  }
  // máscara 0..1 (SIZE×SIZE) → tira pedaços soltos pequenos (pontinhos de fundo que o modelo achou que eram personagem)
  function tidy(m) {
    let lo = Infinity, hi = -Infinity; for (const v of m) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const N = SIZE * SIZE, out = new Float32Array(N), r = hi - lo || 1; for (let i = 0; i < N; i++) out[i] = (m[i] - lo) / r;
    const lab = new Int32Array(N), sizes = [0]; let L = 0;
    for (let s = 0; s < N; s++) {
      if (lab[s] || out[s] < 0.5) continue;
      L++; let cnt = 0; const st = [s]; lab[s] = L;
      while (st.length) { const c = st.pop(); cnt++; const x = c % SIZE;
        for (const nb of [x > 0 ? c - 1 : -1, x < SIZE - 1 ? c + 1 : -1, c >= SIZE ? c - SIZE : -1, c < N - SIZE ? c + SIZE : -1]) if (nb >= 0 && !lab[nb] && out[nb] >= 0.5) { lab[nb] = L; st.push(nb); } }
      sizes[L] = cnt;
    }
    const big = Math.max(0, ...sizes); let fg = 0;
    for (let i = 0; i < N; i++) { if (lab[i] && sizes[lab[i]] < big * 0.02) out[i] = 0; if (out[i] >= 0.5) fg++; }
    return { m: out, frac: fg / N };
  }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const smooth = (t, lo, hi) => { t = Math.min(1, Math.max(0, (t - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
  // A IA pequena perde mechas finas de cabelo e partes translúcidas. O recorte por cores (autoCut) nunca perde o corpo, mas deixa sobras de fundo.
  // Junta os dois: o que a IA mantém fica; o que o autoCut mantém e a IA descartou só volta se NÃO for fundo liso da cor do fundo
  // (cores do fundo aprendidas onde os dois concordam) e se encostar no personagem. Assim o cabelo volta e o painel atrás não.
  function rescue(src, ai, W, H) {
    const k = Math.min(1, 520 / Math.max(W, H)), w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k)), N = w * h;
    const small = c => { const s = mk(w, h), g = s.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
    const px = small(src), A = small(ai.alpha), C = small(autoCutOf(src));
    if (!C) return null;
    const lum = new Float32Array(N); for (let i = 0; i < N; i++) lum[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
    const flat = i => { const x = i % w, y = (i / w) | 0; return (Math.abs(lum[x < w - 1 ? i + 1 : i] - lum[x > 0 ? i - 1 : i]) + Math.abs(lum[y < h - 1 ? i + w : i] - lum[y > 0 ? i - w : i])) < 28; };
    const bins = new Map(); let tot = 0;
    for (let i = 0; i < N; i++) if (A[i * 4 + 3] < 13 && C[i * 4 + 3] < 26) { const key = (px[i * 4] >> 4 << 8) | (px[i * 4 + 1] >> 4 << 4) | (px[i * 4 + 2] >> 4); const e = bins.get(key) || [0, 0, 0, 0]; e[0]++; e[1] += px[i * 4]; e[2] += px[i * 4 + 1]; e[3] += px[i * 4 + 2]; bins.set(key, e); tot++; }
    const pal = [...bins.values()].filter(e => e[0] >= Math.max(6, tot * 0.015)).map(e => [e[1] / e[0], e[2] / e[0], e[3] / e[0]]);
    const near = i => pal.some(p => (px[i * 4] - p[0]) ** 2 + (px[i * 4 + 1] - p[1]) ** 2 + (px[i * 4 + 2] - p[2]) ** 2 < 900);
    const cand = new Uint8Array(N); let any = 0;
    const solid = i => { const x = i % w, y = (i / w) | 0; return C[i * 4 + 3] > 128 && (x === 0 || C[(i - 1) * 4 + 3] > 128) && (x === w - 1 || C[(i + 1) * 4 + 3] > 128) && (y === 0 || C[(i - w) * 4 + 3] > 128) && (y === h - 1 || C[(i + w) * 4 + 3] > 128); }; // 1 px para dentro: tira o fio claro que o autoCut deixa na borda
    for (let i = 0; i < N; i++) if (A[i * 4 + 3] < 128 && solid(i) && !(near(i) && flat(i))) { cand[i] = 1; any++; }
    // só voltam os pedaços que encostam (até 3 px) no que a IA manteve
    const fg = new Uint8Array(N); for (let i = 0; i < N; i++) fg[i] = A[i * 4 + 3] > 128 ? 1 : 0;
    const dil = (src, r) => { const t = new Uint8Array(N), o = new Uint8Array(N);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let d = -r; d <= r && !v; d++) { const xx = x + d; if (xx >= 0 && xx < w && src[y * w + xx]) v = 1; } t[y * w + x] = v; }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let d = -r; d <= r && !v; d++) { const yy = y + d; if (yy >= 0 && yy < h && t[yy * w + x]) v = 1; } o[y * w + x] = v; }
      return o; };
    const nearFg = dil(fg, 3), lab = new Int32Array(N), keep = new Uint8Array(N);
    for (let s0 = 0; s0 < N; s0++) {
      if (!cand[s0] || lab[s0]) continue;
      const st = [s0], comp = []; lab[s0] = 1; let touch = false;
      while (st.length) { const c = st.pop(); comp.push(c); if (nearFg[c]) touch = true; const x = c % w, y = (c / w) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const nb = yy * w + xx; if (cand[nb] && !lab[nb]) { lab[nb] = 1; st.push(nb); } } }
      if (touch && comp.length >= 4) for (const c of comp) keep[c] = 1;
    }
    // furos totalmente cercados pelo personagem (mechas lisas da cor do fundo, brilhos): preenche os pequenos
    const all = new Uint8Array(N); for (let i = 0; i < N; i++) all[i] = fg[i] | keep[i];
    const seen = new Uint8Array(N), add = new Uint8Array(N); let adds = 0;
    for (let s0 = 0; s0 < N; s0++) {
      if (all[s0] || seen[s0]) continue;
      const st = [s0], comp = []; seen[s0] = 1; let edge = false;
      while (st.length) { const c = st.pop(); comp.push(c); const x = c % w, y = (c / w) | 0; if (!x || !y || x === w - 1 || y === h - 1) edge = true;
        for (const nb of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) if (nb >= 0 && nb < N && !all[nb] && !seen[nb]) { seen[nb] = 1; st.push(nb); } }
      if (!edge && comp.length < N * 0.006) { for (const c of comp) add[c] = 1; adds += comp.length; }
    }
    if (!any && !adds) return null;
    const rc = mk(w, h), rg = rc.getContext('2d'), ri = rg.createImageData(w, h);
    for (let i = 0; i < N; i++) { ri.data[i * 4] = add[i] ? 255 : 0; ri.data[i * 4 + 1] = ri.data[i * 4 + 2] = 255; ri.data[i * 4 + 3] = keep[i] || add[i] ? 255 : 0; }
    rg.putImageData(ri, 0, 0);
    return rc;
  }
  const autoCutOf = src => { try { const r = autoCut(src); return r.ok ? r.canvas : null; } catch { return null; } };

  async function cut(src) {
    await init();
    let raw;
    try { raw = await call({ type: 'run', size: SIZE, input: prepare(src) }); } finally { sleepSoon(); }
    const { m, frac } = tidy(raw), W = src.width, H = src.height;
    // máscara da IA → alpha em tamanho total (esticada com suavização; borda macia)
    const mc = mk(SIZE, SIZE), mg = mc.getContext('2d'), mi = mg.createImageData(SIZE, SIZE);
    for (let i = 0; i < SIZE * SIZE; i++) { mi.data[i * 4] = mi.data[i * 4 + 1] = mi.data[i * 4 + 2] = 255; mi.data[i * 4 + 3] = Math.round(m[i] * 255); }
    mg.putImageData(mi, 0, 0);
    const big = mk(W, H), bg = big.getContext('2d', { willReadFrequently: true }); bg.imageSmoothingQuality = 'high'; bg.drawImage(mc, 0, 0, W, H);
    const al = bg.getImageData(0, 0, W, H).data, ai = { alpha: big };
    let resc = null; try { resc = rescue(src, ai, W, H); } catch (e) { console.warn('resgate do recorte:', e.message); }
    let rd = null;
    if (resc) { const rb = mk(W, H), rbg = rb.getContext('2d', { willReadFrequently: true }); rbg.imageSmoothingQuality = 'high'; rbg.drawImage(resc, 0, 0, W, H); rd = rbg.getImageData(0, 0, W, H).data; }
    const cc = resc ? autoCutOf(src) : null, cd = cc ? (() => { const t = mk(W, H).getContext('2d', { willReadFrequently: true }); t.drawImage(cc, 0, 0); return t.getImageData(0, 0, W, H).data; })() : null;
    const out = mk(W, H), og = out.getContext('2d', { willReadFrequently: true }); og.drawImage(src, 0, 0);
    const px = og.getImageData(0, 0, W, H), d = px.data;
    for (let i = 0; i < W * H; i++) {
      let t = smooth(al[i * 4 + 3] / 255, 0.12, 0.5);
      if (rd && cd) { const ra = rd[i * 4 + 3] / 255; t = Math.max(t, ra * (rd[i * 4] > 127 ? 1 : cd[i * 4 + 3] / 255)); }
      d[i * 4 + 3] = Math.round(t * d[i * 4 + 3]);
    }
    og.putImageData(px, 0, 0);
    return { canvas: out, ok: frac > 0.04 && frac < 0.97, ai: true };
  }
  return { cut };
})();

// IA primeiro; se não der (modelo ausente, erro do runtime), o recorte por cores
async function smartCut(src) {
  try { return await NyxCut.cut(src); } catch (e) { console.warn('recorte por IA indisponível:', e.message); return { ...autoCut(src), ai: false }; }
}
