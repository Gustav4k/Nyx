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
// Recorte automático do fundo: pega a cor do fundo na borda da imagem e apaga o que é ligado à borda e parecido com ela.
// ok = false quando o fundo não é uniforme (nesse caso usa-se a moldura oval).
function autoCut(src) {
  const w = src.width, h = src.height, g = src.getContext('2d'), d = g.getImageData(0, 0, w, h), px = d.data, n = w * h;
  const at = (x, y) => (y * w + x) * 4, ring = [];
  for (let x = 0; x < w; x += 3) ring.push(at(x, 0), at(x, h - 1)); for (let y = 0; y < h; y += 3) ring.push(at(0, y), at(w - 1, y));
  const med = c => { const v = ring.map(i => px[i + c]).sort((a, b) => a - b); return v[v.length >> 1]; };
  const bg = [med(0), med(1), med(2)], tol = 48 * 48;
  const near = i => { const dr = px[i] - bg[0], dg = px[i + 1] - bg[1], db = px[i + 2] - bg[2]; return dr * dr + dg * dg + db * db <= tol; };
  const seen = new Uint8Array(n), stack = new Int32Array(n); let sp = 0, seeds = 0, cnt = 0;
  const push = p => { if (!seen[p] && near(p * 4)) { seen[p] = 1; stack[sp++] = p; cnt++; return 1; } return 0; };
  for (let x = 0; x < w; x++) { seeds += push(x) + push((h - 1) * w + x); } for (let y = 1; y < h - 1; y++) { seeds += push(y * w) + push(y * w + w - 1); }
  while (sp) { const p = stack[--sp], x = p % w, y = (p / w) | 0; if (x > 0) push(p - 1); if (x < w - 1) push(p + 1); if (y > 0) push(p - w); if (y < h - 1) push(p + w); }
  const frac = cnt / n, ok = frac > 0.1 && frac < 0.88 && seeds > (2 * (w + h)) * 0.55;
  const out = document.createElement('canvas'); out.width = w; out.height = h; const o = out.getContext('2d'), od = o.createImageData(w, h);
  for (let p = 0; p < n; p++) {
    const i = p * 4; od.data[i] = px[i]; od.data[i + 1] = px[i + 1]; od.data[i + 2] = px[i + 2]; od.data[i + 3] = 255;
    if (seen[p]) od.data[i + 3] = 0;
    else { const x = p % w, y = (p / w) | 0; if ((x > 0 && seen[p - 1]) || (x < w - 1 && seen[p + 1]) || (y > 0 && seen[p - w]) || (y < h - 1 && seen[p + w])) od.data[i + 3] = 150; } // borda suave
  }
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
