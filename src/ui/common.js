// Peças comuns das três telas: tema, formatação, texto seguro (markdown simples sem HTML de fora), clima e ícones.
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function h(tag, attrs = {}, ...kids) {
  const el = tag === 'svg' ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : document.createElement(tag); // <svg> precisa do espaço de nomes certo, senão os círculos não aparecem
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v); // className não funciona em SVG
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v; // só para SVG/markdown já tratados aqui
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bytes = (n, d = 1) => { n = +n || 0; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (n >= 1024 && i < 4) { n /= 1024; i++; } return n.toFixed(i < 2 ? 0 : d).replace('.', ',') + ' ' + u[i]; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ago = t => { const s = (Date.now() - t) / 1000; if (s < 60) return 'agora'; if (s < 3600) return Math.floor(s / 60) + ' min atrás'; if (s < 86400) return Math.floor(s / 3600) + ' h atrás'; return Math.floor(s / 86400) + ' dia(s) atrás'; };

// ---------- tema ----------
const BASES = {
  midnight: { bg: '#070b16', bg2: '#0b1224', surf: 'rgba(17,25,48,.72)', surf2: 'rgba(28,40,74,.55)', line: 'rgba(140,170,255,.13)', text: '#eaf0ff', muted: '#8f9cbf' },
  black: { bg: '#000000', bg2: '#07080b', surf: 'rgba(16,17,22,.82)', surf2: 'rgba(32,34,44,.6)', line: 'rgba(255,255,255,.09)', text: '#f2f4f8', muted: '#8b8f9c' },
  navy: { bg: '#04102e', bg2: '#071a45', surf: 'rgba(12,34,84,.6)', surf2: 'rgba(25,55,120,.45)', line: 'rgba(130,175,255,.16)', text: '#eef3ff', muted: '#93a7d6' },
  shadow: { bg: '#08090b', bg2: '#101114', surf: 'rgba(24,25,29,.8)', surf2: 'rgba(42,43,50,.6)', line: 'rgba(190,195,210,.1)', text: '#d9dbe1', muted: '#868994' }, // cinza morto (padrão da Sombra)
  graphite: { bg: '#0c0e12', bg2: '#13161c', surf: 'rgba(28,31,39,.8)', surf2: 'rgba(44,48,60,.6)', line: 'rgba(200,210,235,.1)', text: '#eceef3', muted: '#9097a8' },
};
const FONTS = { segoe: "'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif", bahnschrift: "Bahnschrift,'Segoe UI',sans-serif", mono: "'Cascadia Code','Cascadia Mono',Consolas,monospace", serif: "Georgia,'Times New Roman',serif", trebuchet: "'Trebuchet MS','Segoe UI',sans-serif" };
let SET = null;
// Tema da Sombra: com o mascote sombrio, o visual todo vira preto, cinza e vermelho apagado, a menos que você tenha escolhido outro fundo ou outra cor
const isShadow = s => s?.mascot?.kind === 'wraith';
const baseOf = s => isShadow(s) && s.theme.base === 'midnight' ? 'shadow' : s.theme.base;
const accentOf = s => isShadow(s) && String(s.theme.accent).toLowerCase() === '#4c8dff' ? '#9b2f39' : s.theme.accent;
const LOC = () => ({ en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT' })[SET?.lang] || 'pt-BR'; // datas e números no formato do idioma
function applyTheme(s) {
  // idioma: liga a tradução na 1ª vez; se mudar depois, recarrega a tela (os textos originais são em português)
  if (!SET) { if (s.lang && s.lang !== 'pt') window.NyxI18n?.live(s.lang); }
  else if (SET.lang !== s.lang || ['kind', 'face', 'eyes', 'hat', 'blush', 'texture', 'swear', 'image', 'imageMode', 'persona'].some(k => SET.mascot?.[k] !== s.mascot?.[k])) { // idioma ou mascote novo: recarrega a tela no mesmo lugar
    if (typeof ST !== 'undefined' && ST.route) sessionStorage.setItem('nyxRoute', ST.route + (ST.sub ? ':' + ST.sub : '')); // volta à mesma seção (ex.: Ajustes → Mascote)
    window.nyx.call('reload').catch(() => location.reload()); return; // o principal recarrega (a janela do mascote, aberta pela ilha, ficava em branco com location.reload)
  }
  SET = s;
  const t = s.theme, b = BASES[baseOf(s)] || BASES.midnight, r = document.documentElement.style;
  document.documentElement.classList.toggle('shadow', isShadow(s));
  r.setProperty('--bg', b.bg); r.setProperty('--bg2', b.bg2); r.setProperty('--surf', b.surf); r.setProperty('--surf2', b.surf2);
  r.setProperty('--line', b.line); r.setProperty('--text', b.text); r.setProperty('--muted', b.muted);
  r.setProperty('--acc', accentOf(s)); r.setProperty('--radius', t.radius + 'px'); r.setProperty('--font', FONTS[t.font] || FONTS.segoe);
  r.setProperty('--scale', t.scale); r.setProperty('--motion', t.motion || 0.0001);
  document.documentElement.classList.toggle('still', t.motion === 0);
  document.documentElement.classList.toggle('noblur', !t.blur);
  document.documentElement.classList.toggle('glass', !!t.glass);
}
// Recorte automático do fundo (estilo GrabCut simplificado): aprende as cores do fundo (bordas) e do personagem (centro),
// reclassifica cada pixel suavizando por vizinhança (sem atravessar contornos), mantém só o maior bloco e preenche buracos.
// ok = false quando não dá para separar (fundo não identificado): aí usa-se a moldura oval.
function autoCut(src) {
  const W = src.width, H = src.height, k = Math.min(1, 280 / Math.max(W, H)), w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k)), n = w * h;
  const sm = document.createElement('canvas'); sm.width = w; sm.height = h; const sg = sm.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(src, 0, 0, w, h);
  const px = sg.getImageData(0, 0, w, h).data, R = i => px[i * 4], G = i => px[i * 4 + 1], B = i => px[i * 4 + 2];
  const d2 = (i, c) => { const a = R(i) - c[0], b = G(i) - c[1], e = B(i) - c[2]; return a * a + b * b + e * e; };
  const kmeans = (idx, K) => {
    if (!idx.length) return [];
    const step = Math.max(1, idx.length / 3000 | 0), S = []; for (let j = 0; j < idx.length; j += step) S.push(idx[j]);
    let C = []; for (let c = 0; c < K; c++) { const i = S[(c * S.length / K) | 0]; C.push([R(i), G(i), B(i)]); }
    for (let it = 0; it < 8; it++) {
      const acc = C.map(() => [0, 0, 0, 0]);
      for (const i of S) { let b = 0, bd = 1e9; C.forEach((c, j) => { const d = d2(i, c); if (d < bd) { bd = d; b = j; } }); const a = acc[b]; a[0] += R(i); a[1] += G(i); a[2] += B(i); a[3]++; }
      C = C.map((c, j) => acc[j][3] ? [acc[j][0] / acc[j][3], acc[j][1] / acc[j][3], acc[j][2] / acc[j][3]] : c);
    }
    const cnt = C.map(() => 0); for (const i of S) { let b = 0, bd = 1e9; C.forEach((c, j) => { const d = d2(i, c); if (d < bd) { bd = d; b = j; } }); cnt[b]++; }
    return C.filter((c, j) => cnt[j] >= S.length * 0.04); // ignora grupos minúsculos (ex.: cabelo que encosta na borda)
  };
  const near = (i, C, t) => C.some(c => d2(i, c) < t * t);
  const band = Math.max(2, Math.round(0.035 * Math.min(w, h))), edge = [], top = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (x < band || x >= w - band || y < band) edge.push(y * w + x); else if (y >= h - band) top.push(y * w + x); }
  let bgC = kmeans(edge, 6); if (!bgC.length) return { canvas: src, ok: false };
  const bgSeed = new Uint8Array(n), fgSeed = new Uint8Array(n); let bgN = 0;
  for (const i of edge) if (near(i, bgC, 42)) { bgSeed[i] = 1; bgN++; }
  for (const i of top) if (near(i, bgC, 34)) { bgSeed[i] = 1; bgN++; } // embaixo só vale se for da cor do fundo: o corpo costuma tocar essa borda
  const fgIdx = []; for (let y = (h * 0.3) | 0; y < h * 0.72; y++) for (let x = (w * 0.34) | 0; x < w * 0.66; x++) { const i = y * w + x; if (!near(i, bgC, 26)) { fgSeed[i] = 1; fgIdx.push(i); } }
  if (fgIdx.length < n * 0.02 || bgN < (2 * (w + h)) * band * 0.25) return { canvas: src, ok: false };
  const bg0 = bgC.slice(); let fgC = kmeans(fgIdx, 7);
  // vizinhança: peso alto onde a cor é parecida, baixo nos contornos
  let sum = 0, cn = 0; for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const i = y * w + x; sum += d2(i, [R(i + 1), G(i + 1), B(i + 1)]) + d2(i, [R(i + w), G(i + w), B(i + w)]); cn += 2; }
  const beta = 1 / (2 * (sum / cn) + 1e-6), wR = new Float32Array(n), wD = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x < w - 1) wR[i] = Math.exp(-beta * d2(i, [R(i + 1), G(i + 1), B(i + 1)])); if (y < h - 1) wD[i] = Math.exp(-beta * d2(i, [R(i + w), G(i + w), B(i + w)])); }
  const sig = z => 1 / (1 + Math.exp(-z)), z0 = new Float32Array(n);
  let p = new Float32Array(n), q = new Float32Array(n);
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < n; i++) {
      if (bgSeed[i]) { z0[i] = -12; continue; } if (fgSeed[i]) { z0[i] = 12; continue; }
      let dB = 1e9, dF = 1e9; for (const c of bgC) { const d = d2(i, c); if (d < dB) dB = d; } for (const c of fgC) { const d = d2(i, c); if (d < dF) dF = d; }
      z0[i] = (Math.sqrt(dB) - Math.sqrt(dF)) / 14;
    }
    for (let i = 0; i < n; i++) p[i] = sig(z0[i]);
    for (let it = 0; it < 24; it++) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (bgSeed[i] || fgSeed[i]) { q[i] = p[i]; continue; }
        let s = 0; if (x > 0) s += wR[i - 1] * (2 * p[i - 1] - 1); if (x < w - 1) s += wR[i] * (2 * p[i + 1] - 1); if (y > 0) s += wD[i - w] * (2 * p[i - w] - 1); if (y < h - 1) s += wD[i] * (2 * p[i + w] - 1);
        q[i] = sig(z0[i] + 2.2 * s);
      }
      const t = p; p = q; q = t;
    }
    if (round === 3) break;
    // reaprende as cores com o que foi classificado
    const fi = [], bi = []; for (let i = 0; i < n; i++) { if (p[i] > 0.85) fi.push(i); else if (p[i] < 0.15) bi.push(i); }
    if (fi.length < n * 0.02 || bi.length < n * 0.02) break;
    fgC = kmeans(fi, 7); bgC = kmeans(bi, 7);
  }
  // segunda opinião: o fundo é liso e vai até a borda; o contorno/cabelo do personagem barra a inundação. O que a inundação não alcança fica (melhor sobrar fundo do que cortar corpo).
  const gr = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, c = [R(i), G(i), B(i)]; let g = 0; if (x > 0) g = Math.max(g, d2(i - 1, c)); if (x < w - 1) g = Math.max(g, d2(i + 1, c)); if (y > 0) g = Math.max(g, d2(i - w, c)); if (y < h - 1) g = Math.max(g, d2(i + w, c)); gr[i] = g; }
  const fl = new Uint8Array(n), fs = []; for (let i = 0; i < n; i++) if (bgSeed[i]) { fl[i] = 1; fs.push(i); }
  while (fs.length) { const c = fs.pop(), x = c % w, y = (c / w) | 0; for (const nb of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]) if (nb >= 0 && !fl[nb] && gr[nb] < 24 * 24 && near(nb, bg0, 40)) { fl[nb] = 1; fs.push(nb); } }
  for (let i = 0; i < n; i++) if (!fl[i]) p[i] = Math.max(p[i], 0.6);
  // só o maior bloco (mais blocos grandes ligados a ele), e fecha buracos pequenos dentro do personagem
  let m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = p[i] > 0.5 ? 1 : 0;
  const lab = new Int32Array(n), sizes = [0]; let L = 0;
  for (let s0 = 0; s0 < n; s0++) { if (!m[s0] || lab[s0]) continue; L++; let sz = 0; const st = [s0]; lab[s0] = L; while (st.length) { const c = st.pop(); sz++; const x = c % w, y = (c / w) | 0; for (const nb of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]) if (nb >= 0 && m[nb] && !lab[nb]) { lab[nb] = L; st.push(nb); } } sizes[L] = sz; }
  const big = Math.max(...sizes), keep = sizes.map(s => s >= big * 0.12 && s > 0);
  for (let i = 0; i < n; i++) m[i] = m[i] && keep[lab[i]] ? 1 : 0;
  const out0 = new Uint8Array(n), st2 = []; // fundo ligado à borda
  for (let i = 0; i < n; i++) { const x = i % w, y = (i / w) | 0; if (!m[i] && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) { out0[i] = 1; st2.push(i); } }
  while (st2.length) { const c = st2.pop(), x = c % w, y = (c / w) | 0; for (const nb of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]) if (nb >= 0 && !m[nb] && !out0[nb]) { out0[nb] = 1; st2.push(nb); } }
  const lab2 = new Int32Array(n); // buracos internos: só fecha os pequenos (vão grande entre braço e corpo continua vazado)
  for (let s0 = 0; s0 < n; s0++) { if (m[s0] || out0[s0] || lab2[s0]) continue; const comp = [s0]; lab2[s0] = 1; for (let a = 0; a < comp.length; a++) { const c = comp[a], x = c % w, y = (c / w) | 0; for (const nb of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1]) if (nb >= 0 && !m[nb] && !out0[nb] && !lab2[nb]) { lab2[nb] = 1; comp.push(nb); } } if (comp.length < n * 0.03) for (const c of comp) m[c] = 1; }
  let fgN = 0; for (let i = 0; i < n; i++) fgN += m[i];
  const ok = fgN > n * 0.08 && fgN < n * 0.93;
  // máscara suave: borra 1 pixel no tamanho pequeno, sobe para o tamanho real e afia a borda
  const mc = document.createElement('canvas'); mc.width = w; mc.height = h; const mg = mc.getContext('2d'), md = mg.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) { s += m[yy * w + xx]; c++; } } const v = Math.round(255 * s / c), i = (y * w + x) * 4; md.data[i] = md.data[i + 1] = md.data[i + 2] = v; md.data[i + 3] = 255; }
  mg.putImageData(md, 0, 0);
  const big2 = document.createElement('canvas'); big2.width = W; big2.height = H; const bg2 = big2.getContext('2d'); bg2.imageSmoothingQuality = 'high'; bg2.drawImage(mc, 0, 0, W, H);
  const ma = bg2.getImageData(0, 0, W, H).data, out = document.createElement('canvas'); out.width = W; out.height = H; const o = out.getContext('2d');
  o.drawImage(src, 0, 0); const od = o.getImageData(0, 0, W, H), N = W * H;
  for (let i = 0; i < N; i++) { const t = Math.min(1, Math.max(0, (ma[i * 4] / 255 - 0.3) / 0.4)); od.data[i * 4 + 3] = Math.round(255 * t * t * (3 - 2 * t)); }
  o.putImageData(od, 0, 0); return { canvas: out, ok };
}
const dur = ms => ms * (SET?.theme.motion ?? 1);

// ---------- markdown simples (escapa tudo antes; links viram texto) ----------
function md(src) {
  const blocks = String(src || '').split(/```/);
  return blocks.map((part, i) => {
    if (i % 2) { const nl = part.indexOf('\n'); const code = nl >= 0 && /^[\w+-]*$/.test(part.slice(0, nl).trim()) ? part.slice(nl + 1) : part; return '<pre><code>' + esc(code.replace(/\n$/, '')) + '</code></pre>'; }
    let s = esc(part);
    s = s.replace(/\[\[acao:([a-z_]+)\]\]/g, (_, id) => ACTION_LABEL[id] ? `<button class="act" data-act="${id}">${ACTION_LABEL[id]}</button>` : '');
    s = s.replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, '$1<i>$2</i>').replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?]|$)/g, '$1<i>$2</i>');
    s = s.replace(/\[([^\]\n]+)\]\((https?:[^)\s]+)\)/g, '$1 ($2)');
    s = s.replace(/^#{1,4} (.+)$/gm, '<b class="mdh">$1</b>');
    s = s.replace(/(^|\n)((?:[-*•] .+(?:\n|$))+)/g, (_, a, list) => a + '<ul>' + list.trim().split('\n').map(l => '<li>' + l.replace(/^[-*•] /, '') + '</li>').join('') + '</ul>');
    s = s.replace(/(^|\n)((?:\d+\. .+(?:\n|$))+)/g, (_, a, list) => a + '<ol>' + list.trim().split('\n').map(l => '<li>' + l.replace(/^\d+\. /, '') + '</li>').join('') + '</ol>');
    return s.replace(/\n{2,}/g, '<br><br>').replace(/\n/g, '<br>');
  }).join('');
}
const ACTION_LABEL = { scan_quick: 'Varredura rápida', scan_full: 'Varredura completa', space: 'Ver espaço', clean: 'Limpar lixo', perf: 'Ver desempenho', security: 'Ver segurança', panel: 'Abrir painel', update: 'Atualizações', music_toggle: 'Tocar/pausar', music_next: 'Próxima música', connectors: 'Conectores' };

// ---------- clima ----------
const WMO = c => { const r = WMO0(c); return [r[0], window.NyxI18n ? NyxI18n.tr(r[1], SET?.lang) : r[1]]; };
// códigos WMO do Open-Meteo → tipo de desenho e nome
const WMO0 = c => c === 0 ? ['clear', 'Céu limpo'] : c === 1 ? ['few', 'Poucas nuvens'] : c === 2 ? ['partly', 'Parcialmente nublado'] : c === 3 ? ['cloud', 'Nublado']
  : c <= 48 ? ['fog', 'Neblina'] : c <= 57 ? ['drizzle', 'Garoa'] : c === 61 || c === 66 ? ['rain', 'Chuva'] : c <= 67 ? ['heavy', 'Chuva forte']
  : c <= 77 ? ['snow', 'Neve'] : c === 80 ? ['showers', 'Pancadas de chuva'] : c <= 82 ? ['heavy', 'Chuva forte'] : c <= 86 ? ['snow', 'Neve']
  : c === 95 ? ['storm', 'Tempestade'] : ['hail', 'Tempestade com granizo'];
function wxIcon(code, day = true, size = 28) {
  const [k] = WMO(code);
  const sun = day ? `<g class="wx-sun"><circle cx="16" cy="16" r="6" fill="#ffd36b"/><g stroke="#ffd36b" stroke-width="2" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<line x1="16" y1="4" x2="16" y2="7" transform="rotate(${a} 16 16)"/>`).join('')}</g></g>`
    : `<path class="wx-moon" d="M20 6a10 10 0 1 0 6 14A8 8 0 0 1 20 6z" fill="#cfdcff"/>`;
  const cloud = (x = 0, y = 0, c = '#dfe7f7') => `<path class="wx-cloud" transform="translate(${x} ${y})" d="M9 24h15a5 5 0 0 0 0-10 7 7 0 0 0-13-1A5.5 5.5 0 0 0 9 24z" fill="${c}"/>`;
  const drops = `<g class="wx-rain" stroke="#7fb2ff" stroke-width="2" stroke-linecap="round"><line x1="12" y1="26" x2="11" y2="30"/><line x1="17" y1="26" x2="16" y2="30"/><line x1="22" y1="26" x2="21" y2="30"/></g>`;
  const fine = `<g class="wx-rain" stroke="#9cc3ff" stroke-width="1.3" stroke-linecap="round"><line x1="13" y1="26" x2="12.5" y2="28.5"/><line x1="19" y1="26" x2="18.5" y2="28.5"/><line x1="16" y1="29" x2="15.5" y2="31"/></g>`;
  const heavyDrops = `<g class="wx-rain" stroke="#5f9dff" stroke-width="2.2" stroke-linecap="round"><line x1="9" y1="25" x2="7.5" y2="30.5"/><line x1="13.5" y1="25" x2="12" y2="30.5"/><line x1="18" y1="25" x2="16.5" y2="30.5"/><line x1="22.5" y1="25" x2="21" y2="30.5"/><line x1="27" y1="25" x2="25.5" y2="30.5"/></g>`;
  const flakes = `<g class="wx-rain" fill="#fff"><circle cx="12" cy="28" r="1.4"/><circle cx="17" cy="30" r="1.4"/><circle cx="22" cy="28" r="1.4"/></g>`;
  const hail = `<g class="wx-rain" fill="#e8f2ff" stroke="#9fb6e0" stroke-width=".6"><circle cx="10" cy="28.5" r="1.7"/><circle cx="23" cy="29" r="1.7"/></g>`;
  const bolt = `<path class="wx-bolt" d="M17 24l-3 5h3l-2 4 5-6h-3l2-3z" fill="#ffd36b"/>`;
  const small = (g, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${g}</g>`;
  const body = k === 'clear' ? sun
    : k === 'few' ? sun + small(cloud(0, 0), 13, 13, .55)
    : k === 'partly' ? small(sun, -4, -4, .85) + cloud(2, 2)
    : k === 'cloud' ? cloud(-3, -3, '#9fb0cf') + cloud(2, 1)
    : k === 'fog' ? cloud(0, -2, '#b7c3da') + '<g class="wx-fog" stroke="#b7c3da" stroke-width="2" stroke-linecap="round"><line x1="6" y1="27" x2="26" y2="27"/><line x1="9" y1="30" x2="23" y2="30"/></g>'
    : k === 'drizzle' ? cloud(0, -3, '#cdd8ec') + fine
    : k === 'rain' ? cloud(0, -3) + drops
    : k === 'heavy' ? cloud(-2, -5, '#8e9bb8') + cloud(2, -3, '#a9b6d0') + heavyDrops
    : k === 'showers' ? small(sun, -5, -6, .8) + cloud(2, -1) + small(drops, 3, 2, .9)
    : k === 'snow' ? cloud(0, -3) + flakes
    : k === 'storm' ? cloud(0, -3, '#8e9bb8') + bolt + small(drops, -4, 0, .8)
    : cloud(0, -3, '#7d8aa8') + bolt + hail;
  return `<svg class="wx wx-${k}" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
}

// ---------- ícones (traço simples) ----------
const IC = {
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M5 3L2 6M19 3l3 3"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  timer: '<circle cx="12" cy="14" r="7"/><path d="M12 10v4M9 2h6M12 2v3"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  power: '<path d="M12 3v8"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/>',
  clip: '<path d="M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.6 1.6 0 0 1-2.3-2.3L15 7.3"/>', file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  chat: '<path d="M4 5h16v11H8l-4 4z"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  disk: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  plug: '<path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0zM12 17v5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  send: '<path d="M4 12l16-8-6 16-2-6z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  play: '<path d="M7 4l13 8-13 8z"/>', pause: '<path d="M7 4h4v16H7zM13 4h4v16h-4z"/>', next: '<path d="M5 4l10 8-10 8zM17 4h2v16h-2z"/>', prev: '<path d="M19 4L9 12l10 8zM5 4h2v16H5z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', folder: '<path d="M3 6h6l2 2h10v11H3z"/>', refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12l5 5 9-10"/>', plus: '<path d="M12 5v14M5 12h14"/>', spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
  terminal: '<path d="M4 5h16v14H4z"/><path d="M7 9l3 3-3 3M12 15h5"/>', download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  ghost: '<path d="M5 20V10a7 7 0 0 1 14 0v10l-2.3-1.6L14.3 20 12 18.4 9.7 20l-2.4-1.6z"/><circle cx="9.5" cy="10.5" r="1" fill="currentColor"/><circle cx="14.5" cy="10.5" r="1" fill="currentColor"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>', eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.8 8.4 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>', help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>', cloud: '<path d="M7 18h10.5a4.5 4.5 0 0 0 .5-9A6 6 0 0 0 6.3 10.5 4 4 0 0 0 7 18z"/>',
};
const Ringer = (() => {
  let ctx = null, iv = null, stopAt = 0;
  const beep = () => { if (Date.now() > stopAt) return stop(); const t = ctx.currentTime; for (const d of [0, 0.18, 0.36]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.14); o.connect(g).connect(ctx.destination); o.start(t + d); o.stop(t + d + 0.15); } };
  function start() { stop(); ctx = new AudioContext(); stopAt = Date.now() + 600e3; beep(); iv = setInterval(beep, 1200); }
  function stop() { clearInterval(iv); iv = null; ctx?.close().catch(() => {}); ctx = null; }
  return { start, stop, get on() { return !!iv; } };
})();
const icon = (n, s = 18) => `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;

// mola criticamente amortecida para animar números (60 fps, sem saltos)
function tween(from, to, ms, onStep, ease = t => 1 - Math.pow(1 - t, 3)) {
  const t0 = performance.now(), d = Math.max(1, dur(ms));
  return new Promise(res => { const f = now => { const k = Math.min(1, (now - t0) / d); onStep(from + (to - from) * ease(k)); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
}
