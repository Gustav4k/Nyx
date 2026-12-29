// Painel do Nyx: início, chat próprio + Claude Code, segurança, espaço, desempenho, conectores e ajustes (tudo personalizável).
'use strict';
const ST = { route: 'home', sub: null, chatTab: 'nyx', hist: { cpu: [], ram: [] }, lastStats: 0, map: null, mapPath: null, mapIdx: null, dups: null, scan: { running: false }, stream: {}, view3d: [] };
let S = null;
const set = async (key, val, quiet) => { try { const v = await nyx.call('settings:set', key, val); if (!quiet) flashSaved(); return v; } catch (e) { toast('Não salvei', e.message); throw e; } };

// ---------- avisos e janelas por cima ----------
function toast(title, body, route) {
  const el = h('div', { class: 'toast', role: 'status' }, h('b', {}, title), body ? h('span', {}, body) : null);
  el.onclick = () => { if (route) go(route); kill(); };
  const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), dur(380)); };
  $('#toasts').append(el); setTimeout(kill, 5200);
}
function modal({ title, ic, body, buttons = [{ label: 'OK', value: true, kind: 'pri' }], dismiss = true, wide }) {
  return new Promise(res => {
    const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', style: wide ? { width: 'min(720px,100%)' } : null },
      h('h2', { html: (ic ? icon(ic, 22) : '') + esc(title) }), h('div', { class: 'body' }, body), h('div', { class: 'foot' }));
    const scrim = h('div', { class: 'scrim' }, box);
    const close = v => { scrim.classList.remove('on'); removeEventListener('keydown', key); setTimeout(() => scrim.remove(), dur(320)); res(v); };
    const key = e => { if (e.key === 'Escape' && dismiss) close(null); };
    for (const b of buttons) box.lastChild.append(h('button', { class: 'btn ' + (b.kind || ''), onclick: () => close(b.value) }, b.label));
    if (dismiss) scrim.addEventListener('mousedown', e => { if (e.target === scrim) close(null); });
    addEventListener('keydown', key);
    $('#modals').append(scrim); requestAnimationFrame(() => scrim.classList.add('on'));
    box.querySelector('.btn.pri, .btn.danger')?.focus();
    box._close = close;
  });
}
const confirmDo = (title, body, ok = 'Confirmar', danger = false) => modal({ title, ic: danger ? 'trash' : 'check', body, buttons: [{ label: 'Cancelar', value: false, kind: 'ghost' }, { label: ok, value: true, kind: danger ? 'danger' : 'pri' }] });
let savedT = null;
function flashSaved() { const s = $('#savedFlag'); if (!s) return; s.classList.add('on'); clearTimeout(savedT); savedT = setTimeout(() => s.classList.remove('on'), 1200); }

// ---------- fundo animado (aurora + estrelas), a 60 fps e em meia resolução ----------
function startBg() {
  const c = $('#bg'), x = c.getContext('2d');
  const stars = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + .3, p: Math.random() * 6 }));
  const rs = () => { c.width = innerWidth / 2; c.height = innerHeight / 2; };
  rs(); addEventListener('resize', rs);
  function draw(t) {
    if (!document.hidden) {
      const w = c.width, hh = c.height, acc = accentOf(S), k = (S.theme.motion || 0) * t / 1000;
      x.clearRect(0, 0, w, hh);
      const blobs = [[.15 + .08 * Math.sin(k * .21), .2 + .1 * Math.cos(k * .17), .55, acc], [.85 + .06 * Math.cos(k * .13), .3 + .12 * Math.sin(k * .19), .5, isShadow(S) ? '#2b2d37' : '#1830ff'], [.55 + .1 * Math.sin(k * .11), .95 + .05 * Math.cos(k * .23), .6, isShadow(S) ? '#16171d' : '#0a2a7a'], [.4 + .1 * Math.cos(k * .09), .55 + .08 * Math.sin(k * .14), .35, acc]];
      x.globalCompositeOperation = 'lighter';
      for (const [bx, by, br, col] of blobs) {
        const g = x.createRadialGradient(bx * w, by * hh, 0, bx * w, by * hh, br * Math.max(w, hh));
        g.addColorStop(0, col + '33'); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fillRect(0, 0, w, hh);
      }
      x.globalCompositeOperation = 'source-over';
      if (S.theme.particles) for (const s of stars) { x.globalAlpha = .25 + .35 * (0.5 + 0.5 * Math.sin(s.p + k * 1.3)); x.fillStyle = isShadow(S) ? '#b9bcc8' : '#cfe0ff'; x.beginPath(); x.arc(s.x * w, ((s.y + k * .004) % 1) * hh, s.r, 0, 7); x.fill(); }
      x.globalAlpha = 1;
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

// inclinação 3D dos cartões seguindo o mouse
function startTilt() {
  let cur = null;
  addEventListener('mousemove', e => {
    const card = e.target.closest?.('.card.tilt');
    if (cur && cur !== card) { cur.style.setProperty('--rx', '0deg'); cur.style.setProperty('--ry', '0deg'); }
    cur = card; if (!card || !S.theme.motion) return;
    const r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    const amt = Math.min(6, 2400 / Math.max(r.width, 300));
    card.style.setProperty('--rx', ((0.5 - py) * amt).toFixed(2) + 'deg'); card.style.setProperty('--ry', ((px - 0.5) * amt).toFixed(2) + 'deg');
    card.style.setProperty('--mx', px * 100 + '%'); card.style.setProperty('--my', py * 100 + '%');
  });
}

// ---------- navegação ----------
const ROUTES = [['home', 'Início', 'home'], ['chat', 'Conversar', 'chat'], ['security', 'Segurança', 'shield'], ['space', 'Espaço', 'disk'], ['perf', 'Desempenho', 'bolt'], ['tools', 'Recursos', 'grid'], ['connectors', 'Conectores', 'plug'], ['settings', 'Ajustes', 'gear']];
const VIEWS = {
  tools(v) { NyxTools.render(v, { load: () => nyx.call('tools:get'), save: p => nyx.call('tools:save', p), timer: (s, l) => nyx.call('tools:timer', s, l), timerStop: () => nyx.call('tools:timer', 0), pc: { get: k => get(k), set: (k, v) => set(k, v), clipCopy: i => nyx.call('clip:copy', i), clipClear: () => nyx.call('clip:clear') } }); },
};
function buildMenu() {
  for (const [id, label, ic] of ROUTES) $('#menu').append(h('button', { 'data-r': id, onclick: () => go(id), html: icon(ic, 19) + `<span>${label}</span><i class="badge"></i>` }));
}
function moveInk() {
  const b = $(`#menu button[data-r="${ST.route}"]`); if (!b) return;
  $$('#menu button').forEach(x => x.classList.toggle('on', x === b));
  $('#menuInk').style.transform = `translateY(${b.offsetTop}px)`; $('#menuInk').style.height = b.offsetHeight + 'px';
}
function go(route) {
  const [r, sub] = String(route).split(':');
  if (!VIEWS[r]) return;
  for (const g of ST.view3d) g.destroy(); ST.view3d = [];
  ST.route = r; ST.sub = sub || null;
  const v = $('#view'); v.className = ''; v.replaceChildren(); v.scrollTop = 0;
  $('#title').textContent = ROUTES.find(x => x[0] === r)[1];
  VIEWS[r](v);
  void v.offsetWidth; v.classList.add('enter');
  moveInk();
}

// ---------- agente (chip do topo) ----------
function paintAgent(a) {
  const busy = ['thinking', 'working', 'scanning'].includes(a.state);
  $('#agentChip').classList.toggle('busy', busy);
  $('#agentText').textContent = busy ? a.label : a.state === 'alert' ? a.label : a.state === 'done' ? (a.label || 'Pronto') : 'Tudo tranquilo';
}

