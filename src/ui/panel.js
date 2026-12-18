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

// ============ INÍCIO ============
VIEWS.home = v => {
  const L = ST.live, hr = new Date().getHours();
  const greet = hr < 5 ? 'Boa madrugada' : hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
  const g = h('div', { class: 'grid stagger' });
  const stage = h('div', { class: 'stage' }, h('div', { class: 'glow' }), h('canvas', { id: 'hero3d' }));
  const hero = h('div', { class: 'card hero tilt' },
    h('div', { class: 'txt' },
      h('h2', { html: `${greet}, <em>${esc(ST.user)}</em>` }),
      h('p', { id: 'heroSum' }, summary()),
      h('div', { class: 'quick' },
        h('button', { class: 'btn pri', html: icon('shield', 16) + 'Varredura rápida', onclick: () => { go('security'); startScan('quick'); } }),
        h('button', { class: 'btn', html: icon('disk', 16) + 'Liberar espaço', onclick: () => { go('space'); scanJunk(); } }),
        h('button', { class: 'btn', html: icon('bolt', 16) + 'Acelerar', onclick: () => go('perf') }),
        h('button', { class: 'btn', html: icon('chat', 16) + 'Conversar', onclick: () => go('chat') }))),
    stage);
  const score = h('div', { class: 'card s4 tilt' }, h('h3', {}, 'Saúde do PC'),
    h('div', { class: 'gauge' }, h('svg', { viewBox: '0 0 170 170', html: '<circle class="tr" cx="85" cy="85" r="70"/><circle class="v" id="gv" cx="85" cy="85" r="70" stroke-dasharray="439.8" stroke-dashoffset="439.8"/>' }),
      h('div', { class: 'lbl' }, h('b', { id: 'gnum' }, '–'), h('span', { id: 'glbl' }, 'calculando…'))),
    h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '6px' } }, h('button', { class: 'btn sm', html: icon('refresh', 14) + 'Analisar de novo', onclick: e => fullCheck(e.currentTarget) })));
  const live = h('div', { class: 'card s4 tilt' }, h('h3', {}, 'Agora', h('span', { class: 'grow' }), h('span', { class: 'pill', id: 'hcpu' }, 'CPU –'), h('span', { class: 'pill', id: 'hram' }, 'RAM –')), h('canvas', { class: 'spark', id: 'spark' }),
    h('div', { class: 'row muted', style: { fontSize: '12px', marginTop: '6px' } }, h('span', { html: '<span style="color:var(--acc)">●</span> CPU' }), h('span', { html: '<span style="color:#9b7bff">●</span> Memória' }), h('span', { class: 'sp' }), h('span', { id: 'hup' })));
  const disks = h('div', { class: 'card s4 tilt' }, h('h3', {}, 'Discos', h('span', { class: 'grow' }), h('button', { class: 'btn sm ghost', onclick: () => go('space') }, 'Detalhes')), h('div', { class: 'list', id: 'hdisks' }));
  const wx = h('div', { class: 'card s4 tilt', id: 'hwx' });
  const ideas = h('div', { class: 'card s8 tilt' }, h('h3', {}, h('span', { html: icon('spark', 15) }), 'Ideias do Nyx', h('span', { class: 'grow' }),
    h('button', { class: 'btn sm', html: icon('chat', 14) + 'Pedir mais à IA', onclick: () => askChat('Analise o estado do meu PC e me dê 5 ideias práticas e criativas para deixá-lo mais rápido, seguro e organizado. Seja específico ao meu caso.') })),
  h('div', { class: 'list', id: 'hideas' }));
  const music = h('div', { class: 'card s4 tilt', id: 'hmusic' });
  const day = h('div', { class: 'card s12 tilt', id: 'hday' });
  g.append(hero, score, day, live, disks, wx, ideas, music);
  v.append(g);
  const n3 = Nyx3D.create($('#hero3d'), { extras: true, accent: accentOf(S), tint: S.mascot.color, kind: S.mascot.kind, look: S.mascot });
  ST.view3d.push(n3); ST.hero = n3;
  hero.addEventListener('mousemove', e => { const r = hero.getBoundingClientRect(); n3.look((e.clientX - r.right + 150) / 300, -(e.clientY - r.top - r.height / 2) / 200); });
  hero.addEventListener('mouseleave', () => n3.look(0, 0));
  stage.addEventListener('click', () => { n3.bump(1); n3.setMood('done'); setTimeout(() => n3.setMood(ST.agent?.state === 'idle' ? 'idle' : n3.mood), 1600); });
  paintScore(); paintDisks(); paintWx(); paintIdeas(); paintMusic(); paintDay(); sparkLoop();
};
// "Seu dia": o que está marcado nos Recursos (alarme, lembretes, tarefas, timer), com atalho para lá
async function paintDay() {
  const el = $('#hday'); if (!el) return;
  const t = await nyx.call('tools:get'), now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
  const hm = ms => new Date(ms).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' });
  const al = t.alarms.filter(a => a.on).map(a => { const [hh, mm] = a.time.split(':').map(Number); let d = hh * 60 + mm - nowM, k = 0;
    while (k < 8 && (d <= 0 || (a.days.length && !a.days.includes((now.getDay() + Math.floor((nowM + d) / 1440)) % 7)))) { d += 1440; k++; } return { a, d }; }).filter(x => x.d > 0 && x.d < 8 * 1440).sort((x, y) => x.d - y.d)[0];
  const endOfDay = new Date(now); endOfDay.setHours(23, 59, 59, 999);
  const rems = t.reminders.filter(r => !r.done && r.at > Date.now() && r.at <= endOfDay.getTime()).sort((a, b) => a.at - b.at);
  const open = t.todos.filter(x => !x.done);
  const chip = (ic, label, value, sub) => h('button', { class: 'daychip', onclick: () => go('tools') }, h('span', { class: 'di', html: icon(ic, 18) }), h('div', { style: { minWidth: 0 } }, h('span', { class: 'muted' }, label), h('b', { class: 'ell' }, value), sub ? h('span', { class: 'muted ell' }, sub) : null));
  el.replaceChildren(h('h3', {}, h('span', { html: icon('clock', 15) }), 'Seu dia', h('span', { class: 'grow' }), h('button', { class: 'btn sm ghost', onclick: () => go('tools') }, 'Abrir Recursos')),
    h('div', { class: 'daygrid' },
      chip('clock', 'Próximo alarme', al ? al.a.time : '—', al ? (al.a.label || (al.d < 1440 ? 'Hoje' : 'Amanhã')) : 'Nenhum ligado'),
      chip('bell', 'Lembretes hoje', String(rems.length), rems[0] ? hm(rems[0].at) + ' · ' + rems[0].text : 'Nada pendente'),
      chip('check', 'Tarefas abertas', String(open.length), open[0]?.text || 'Tudo feito!'),
      chip('timer', 'Timer', t.timer ? hm(t.timer.endsAt) : '—', t.timer ? (t.timer.label || 'Termina') : 'Parado')));
}
function summary() {
  const t = ST.live.tips || [], bad = t.filter(x => x.level === 'bad').length, warn = t.filter(x => x.level === 'warn').length;
  if (!ST.live.sec && !ST.live.perf) return 'Estou dando uma olhada geral no seu PC. Enquanto isso, pode me perguntar qualquer coisa.';
  if (bad) return `Achei ${bad} problema(s) importante(s)${warn ? ` e ${warn} ponto(s) de atenção` : ''}. Veja as ideias abaixo.`;
  if (warn) return `Seu PC está bem, com ${warn} ponto(s) que dá para melhorar.`;
  return 'Seu PC está em ótima forma. Continuo de olho por aqui.';
}
function paintScore() {
  const s = ST.live.score, gv = $('#gv'); if (!gv || s == null) return;
  gv.style.transition = `stroke-dashoffset ${dur(1400)}ms cubic-bezier(.2,.8,.2,1)`;
  gv.style.strokeDashoffset = 439.8 * (1 - s / 100);
  const b = $('#gnum'), from = +b.textContent || 0;
  tween(from, s, 1400, v => { b.textContent = Math.round(v); });
  $('#glbl').textContent = s >= 85 ? 'Ótimo' : s >= 65 ? 'Bom' : s >= 45 ? 'Precisa de atenção' : 'Crítico';
  const hs = $('#heroSum'); if (hs) hs.textContent = summary();
}
function paintDisks() {
  const el = $('#hdisks'); if (!el) return;
  el.replaceChildren(...(ST.live.drives || []).map(d => {
    const used = d.size ? (d.size - d.free) / d.size : 0, lvl = used > .9 ? 'bad' : used > .8 ? 'warn' : '';
    const bar = h('i', { class: lvl });
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = used * 100 + '%'; }));
    return h('div', {}, h('div', { class: 'row', style: { fontSize: '13px', marginBottom: '5px' } }, h('b', {}, d.id), h('span', { class: 'muted ell' }, d.label || 'Disco local'), h('span', { class: 'sp' }), h('span', { class: 'muted num' }, `${bytes(d.free)} livres de ${bytes(d.size)}`)), h('div', { class: 'bar' }, bar));
  }));
  if (!ST.live.drives?.length) el.append(h('div', { class: 'shimmer' }));
}
function paintWx() {
  const el = $('#hwx'); if (!el) return;
  const w = ST.live.weather;
  el.replaceChildren(h('h3', {}, 'Clima', h('span', { class: 'grow' }), h('button', { class: 'btn sm ghost', onclick: () => go('settings:weather') }, w?.city || 'Cidade')));
  if (!w?.current) { el.append(h('div', { class: 'shimmer' })); return; }
  const c = w.current, [, label] = WMO(c.weather_code);
  el.append(h('div', { class: 'wxnow' }, h('span', { html: wxIcon(c.weather_code, !!c.is_day, 60) }), h('span', { class: 't num' }, Math.round(c.temperature_2m) + '°'),
    h('div', { style: { minWidth: 0 } }, h('b', { class: 'ell', style: { display: 'block' } }, label), h('span', { class: 'muted', style: { fontSize: '12.5px' } }, `Sensação ${Math.round(c.apparent_temperature)}° · Umidade ${c.relative_humidity_2m}% · Vento ${Math.round(c.wind_speed_10m)} km/h`))));
  const days = h('div', { class: 'wxdays' });
  for (let i = 1; i <= 5 && i < w.daily.time.length; i++) {
    const d = new Date(w.daily.time[i] + 'T12:00');
    days.append(h('div', { title: WMO(w.daily.weather_code[i])[1] + (w.daily.precipitation_probability_max?.[i] != null ? ` · chuva ${w.daily.precipitation_probability_max[i]}%` : '') },
      h('span', { class: 'muted' }, d.toLocaleDateString(LOC(), { weekday: 'short' }).replace('.', '')), h('span', { html: wxIcon(w.daily.weather_code[i], true, 26) }),
      h('span', { class: 'num' }, Math.round(w.daily.temperature_2m_max[i]) + '°'), h('span', { class: 'muted num' }, Math.round(w.daily.temperature_2m_min[i]) + '°')));
  }
  el.append(days);
}
function paintIdeas() {
  const el = $('#hideas'); if (!el) return;
  const tips = ST.live.tips || [];
  if (!tips.length) { el.replaceChildren(h('div', { class: 'empty' }, ST.live.sec ? 'Nada a melhorar agora. 🎉' : 'Analisando… em instantes eu trago ideias.')); return; }
  el.replaceChildren(...tips.slice(0, 7).map(t => h('div', { class: 'item' }, h('span', { class: 'lv ' + t.level }),
    h('div', { style: { minWidth: 0 } }, h('div', { class: 't' }, t.title), h('div', { class: 'd' }, t.detail || '')), tipAction(t.action))));
}
function tipAction(a) {
  if (!a) return h('span');
  if (a.go) return h('button', { class: 'btn sm', onclick: () => go(a.go) }, 'Ver');
  if (a.open) return h('button', { class: 'btn sm', onclick: () => nyx.call('open:url', a.open) }, a.label || 'Abrir');
  if (a.act?.startsWith('plan:')) return h('button', { class: 'btn sm', onclick: async () => { if (await confirmDo('Mudar plano de energia?', 'O Windows passa a usar o plano equilibrado.')) { await nyx.call('perf:plan', a.act.slice(5)).then(() => toast('Plano de energia alterado'), e => toast('Erro', e.message)); } } }, a.label);
  return h('span');
}
function paintMusic() {
  const el = $('#hmusic'); if (!el) return;
  const m = ST.live.media;
  el.replaceChildren(h('h3', {}, 'Tocando agora'));
  if (!m?.title) { el.append(h('div', { class: 'empty' }, h('span', { html: icon('play', 26) }), 'Nada tocando. Quando você ouvir algo (Spotify, YouTube, GHMusic…), aparece aqui e na ilha.')); return; }
  const art = h('div', { class: 'art' }); if (m.art && /^data:image\//.test(m.art)) art.style.backgroundImage = `url("${m.art}")`;
  const playing = m.status === 'Playing';
  el.append(h('div', { class: 'np' }, art, h('div', { style: { minWidth: 0 } }, h('b', { class: 'ell', style: { display: 'block' } }, m.title), h('span', { class: 'muted ell', style: { display: 'block' } }, m.artist || m.album || ''),
    h('div', { class: 'ctl' }, h('button', { class: 'btn sm', html: icon('prev', 14), 'aria-label': 'Anterior', onclick: () => nyx.call('media:cmd', 'prev') }),
      h('button', { class: 'btn sm pri', html: icon(playing ? 'pause' : 'play', 14), 'aria-label': 'Tocar/pausar', onclick: () => nyx.call('media:cmd', 'toggle') }),
      h('button', { class: 'btn sm', html: icon('next', 14), 'aria-label': 'Próxima', onclick: () => nyx.call('media:cmd', 'next') })))));
}
// gráfico ao vivo que desliza a 60 fps entre as leituras de 1 s
function sparkLoop() {
  const c = $('#spark'); if (!c) return;
  const x = c.getContext('2d');
  const f = now => {
    if (!c.isConnected) return;
    const w = c.clientWidth, hh = c.clientHeight, dpr = devicePixelRatio || 1;
    if (c.width !== w * dpr) { c.width = w * dpr; c.height = hh * dpr; }
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, hh);
    const N = 60, step = w / (N - 2), shift = Math.min(1, (now - ST.lastStats) / 1000) * step;
    for (const [key, col] of [['ram', '#9b7bff'], ['cpu', accentOf(S)]]) {
      const d = ST.hist[key].slice(-N); if (d.length < 2) continue;
      const pts = d.map((v, i) => [w - (d.length - 1 - i) * step - shift + step, hh - 6 - (v / 100) * (hh - 12)]);
      x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) { const [px, py] = pts[i - 1], [cx, cy] = pts[i]; x.bezierCurveTo((px + cx) / 2, py, (px + cx) / 2, cy, cx, cy); }
      x.strokeStyle = col; x.lineWidth = 2; x.stroke();
      x.lineTo(pts.at(-1)[0], hh); x.lineTo(pts[0][0], hh); x.closePath();
      const g = x.createLinearGradient(0, 0, 0, hh); g.addColorStop(0, col + '44'); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fill();
    }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
async function fullCheck(btn) {
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="loader"></span> Analisando…'; }
  await Promise.allSettled([nyx.call('sec:report').then(r => ST.live.sec = r), nyx.call('perf:report').then(r => ST.live.perf = r)]);
  if (btn?.isConnected) { btn.disabled = false; btn.innerHTML = icon('refresh', 14) + 'Analisar de novo'; }
}
function askChat(text, tab = 'nyx') { ST.chatTab = tab; go('chat'); sendChat(text); }

// ============ CHAT ============
const SUGS = { nyx: ['Por que meu PC está lento?', 'O que está ocupando mais espaço?', 'Meu PC tem vírus?', 'Me dá uma dica de produtividade no Windows', 'Que música está tocando?', 'Me conta algo curioso'],
  claude: ['Organize minha pasta Downloads por tipo de arquivo (me mostre o plano antes)', 'Liste os 10 maiores arquivos da minha pasta de usuário', 'Crie um script que faça backup da pasta Documentos', 'Explique o que é cada programa que inicia com o Windows'],
  cowork: ['Organize os arquivos da minha área de trabalho em pastas', 'Faça uma planilha com os gastos deste mês', 'Resuma os PDFs desta pasta em um documento', 'Monte um relatório com os arquivos que eu anexar'] };
VIEWS.chat = v => {
  v.classList.add('flush');
  const tab = ST.chatTab, isCC = tab === 'claude' || S.ai.provider === 'claude-code';
  const brain = tab === 'cowork' ? 'Abre no app Claude' : tab === 'claude' ? 'Claude Code · ' + modeName(S.claude.permissionMode) : 'Cérebro: ' + (S.providers[S.ai.provider]?.name || S.ai.provider);
  const tabs = h('div', { class: 'seg' }, ...[['nyx', 'Nyx'], ['claude', 'Claude Code'], ['cowork', 'Claude Cowork']].map(([id, l]) => h('button', { class: tab === id ? 'on' : '', onclick: () => { ST.chatTab = id; go('chat'); } }, l)));
  const head = h('div', { class: 'chat-head' }, tabs, h('span', { class: 'pill', style: { cursor: 'pointer' }, onclick: () => tab !== 'cowork' && go(tab === 'claude' ? 'settings:claude' : 'settings:ai'), html: icon(tab === 'claude' ? 'terminal' : 'spark', 13) + esc(brain) }),
    h('span', { class: 'sp' }), h('button', { class: 'btn sm', html: icon('chat', 14) + 'Conversas', title: 'Conversas anteriores', onclick: showHistory }),
    h('button', { class: 'btn sm', html: icon('plus', 14) + 'Nova conversa', onclick: () => { if (!ST.chats[tab].length) return; nyx.call('chat:clear', tab).then(() => toast('Conversa guardada', 'Ela fica em “Conversas” se quiser voltar.')).catch(e => toast('Nova conversa', e.message)); } }));
  const sub = h('div', { class: 'chat-sub' });
  if (tab === 'claude') {
    sub.append(h('button', { class: 'pill', style: { border: 0, cursor: 'pointer' }, html: icon('folder', 13) + esc(S.claude.cwd || ST.home), title: 'Pasta onde o Claude Code trabalha', onclick: async () => { const p = await nyx.call('pick:folder', 'Pasta de trabalho do Claude Code'); if (p) { await set('claude.cwd', p); go('chat'); } } }));
    sub.append(h('button', { class: 'pill', style: { border: 0, cursor: 'pointer' }, html: icon('spark', 13) + 'Skills' + (ST.skills?.list.length ? ` (${ST.skills.list.length})` : ''), title: 'Suas skills do Claude Code', onclick: showSkills }));
    if (S.claude.permissionMode === 'bypassPermissions') sub.append(h('span', { class: 'pill bad' }, 'Liberdade total: ele age sem perguntar'));
  }
  if (tab === 'cowork') sub.append(h('button', { class: 'pill', style: { border: 0, cursor: 'pointer' }, html: icon('plug', 13) + 'Meus conectores', title: 'Os conectores da sua conta, que o Cowork usa', onclick: () => nyx.call('cowork:connectors') }));
  if (tab === 'nyx' && S.ai.provider === 'claude-code') { // rapidez do Nyx, trocável no meio da conversa (vale a partir da próxima mensagem)
    const sp = seg('ai.ccModel', [['haiku', 'Rápido'], ['sonnet', 'Equilibrado'], ['opus', 'Máximo']]); sp.title = 'Rápido responde em poucos segundos; Máximo pensa melhor, mas demora mais.';
    sub.append(sp);
  }
  if (isCC && ST.live.ccWarn) sub.append(h('div', { class: 'banner', style: { margin: 0, width: '100%' } }, h('span', { html: icon('bolt', 16) }), h('span', {}, ST.live.ccWarn)));
  const msgs = h('div', { class: 'msgs', id: 'msgs' });
  const ta = h('textarea', { rows: 1, id: 'cin', maxlength: 20000, placeholder: tab === 'claude' ? 'Peça uma tarefa ao Claude Code…' : tab === 'cowork' ? 'Peça uma tarefa ao Claude Cowork…' : 'Pergunte qualquer coisa ao Nyx…', 'aria-label': 'Mensagem' });
  const mic = h('button', { class: 'cbtn', id: 'cmic', title: 'Falar', html: icon('mic', 18) });
  const sendB = h('button', { class: 'cbtn send', id: 'csend', title: 'Enviar', html: icon('send', 18) });
  const clip = h('button', { class: 'cbtn', id: 'cclip', title: 'Anexar arquivos', 'aria-label': 'Anexar arquivos', html: icon('clip', 18) });
  const chips = h('div', { class: 'chips', translate: 'no' });
  ST.attach = [];
  const paintChips = () => chips.replaceChildren(...ST.attach.map(p => h('span', { class: 'chip', title: p }, h('span', { class: 'ell' }, basename(p)), h('button', { 'aria-label': 'Tirar anexo', html: icon('x', 12), onclick: () => { ST.attach = ST.attach.filter(x => x !== p); paintChips(); } }))));
  const addFiles = ps => { for (const p of ps) if (p && !ST.attach.includes(p) && ST.attach.length < 10) ST.attach.push(p); paintChips(); };
  clip.onclick = async () => addFiles(await nyx.call('pick:files'));
  const comp = h('div', { class: 'composer' }, chips, h('div', { class: 'cbox' }, clip, ta, mic, sendB));
  v.append(h('div', { class: 'chat' }, head, sub, msgs, comp));
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(200, ta.scrollHeight) + 'px'; };
  ta.addEventListener('input', grow);
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendB.click(); } });
  let editing = 0; // "at" da mensagem sendo editada
  const editBar = h('div', { class: 'edit-bar', hidden: true }, h('span', {}, 'Editando: ao enviar, esta mensagem e o que veio depois serão substituídos.'), h('button', { class: 'btn sm ghost', onclick: () => stopEdit(true) }, 'Cancelar edição'));
  comp.prepend(editBar);
  const stopEdit = clear => { editing = 0; editBar.hidden = true; if (clear) { ta.value = ''; ST.attach = []; paintChips(); grow(); } };
  ST.edit = m => {
    if (ST.stream[tab]) return toast('Conversa', 'Espere a resposta terminar (ou toque em parar).');
    editing = m.at; editBar.hidden = false; ta.value = m.text; ST.attach = (m.files || []).map(f => f.path); paintChips(); grow(); ta.focus();
  };
  ta.addEventListener('keydown', e => { if (e.key === 'Escape' && editing) stopEdit(true); });
  sendB.onclick = async () => {
    if (ST.stream[tab]) return nyx.call('chat:stop', tab);
    const t = ta.value.trim(), f = ST.attach, at = editing; if (!t && !f.length) return;
    stopEdit(); ta.value = ''; grow(); ST.attach = []; paintChips();
    if (!await sendChat(t, f, at) && at) { ST.edit({ at, text: t, files: f.map(path => ({ path })) }); } // não enviou: o texto volta
  };
  const chatEl = v.lastChild; // arrastar arquivos para a conversa também anexa
  chatEl.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); chatEl.classList.add('drop'); } });
  chatEl.addEventListener('dragleave', e => { if (!chatEl.contains(e.relatedTarget)) chatEl.classList.remove('drop'); });
  chatEl.addEventListener('drop', e => { e.preventDefault(); chatEl.classList.remove('drop'); addFiles([...e.dataTransfer.files].map(f => nyx.pathOf(f))); });
  mic.onclick = () => voiceInto(ta, mic, () => sendB.click());
  msgs.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) nyx.call('action', b.dataset.act).catch(err => toast('Erro', err.message)); const s = e.target.closest('.sug'); if (s) sendChat(s.textContent); });
  renderMsgs(); paintSend();
  setTimeout(() => ta.focus(), 50);
};
const modeName = m => ({ auto: 'modo auto', acceptEdits: 'só edita arquivos', plan: 'só planeja', bypassPermissions: 'liberdade total', default: 'padrão' }[m] || m);
function renderMsgs() {
  const el = $('#msgs'); if (!el) return;
  const tab = ST.chatTab, list = ST.chats[tab];
  for (const g of ST.view3d) g.destroy(); ST.view3d = [];
  el.replaceChildren();
  if (!list.length && !ST.stream[tab]) {
    const stage = h('div', { class: 'stage' }, h('canvas'));
    el.append(h('div', { class: 'chat-empty' }, stage,
      h('h2', {}, tab === 'claude' ? 'Mande uma tarefa para o Claude Code' : tab === 'cowork' ? 'Mande uma tarefa para o Claude Cowork' : 'Oi! Eu sou o Nyx.'),
      h('p', { class: 'muted', style: { margin: 0, maxWidth: '560px' } }, tab === 'claude' ? 'Ele trabalha na pasta escolhida acima, com as permissões que você definiu, e usa os conectores do seu Claude Code.' : tab === 'cowork' ? 'O Nyx abre o Cowork no app Claude com o seu pedido já escrito; você confere e envia por lá. Anexe arquivos para o Cowork receber as pastas deles.' : 'Pergunte o que quiser: sobre o seu PC, dúvidas do dia a dia, ideias… Eu também consigo agir no PC (sempre perguntando antes).'),
      h('div', { class: 'sugs' }, ...SUGS[tab].map(s => h('button', { class: 'sug' }, s)))));
    const n3 = Nyx3D.create(stage.firstChild, { accent: accentOf(S), tint: S.mascot.color, kind: S.mascot.kind, look: S.mascot });
    ST.view3d.push(n3);
    el.addEventListener('mousemove', e => { const r = stage.getBoundingClientRect(); n3.look((e.clientX - r.left - r.width / 2) / 400, -(e.clientY - r.top - r.height / 2) / 300); });
    return;
  }
  for (const m of list) el.append(msgEl(m, tab));
  const s = ST.stream[tab]; if (s) el.append(s.el);
  el.scrollTop = el.scrollHeight;
}
const msgBtn = (ic, label, title, fn) => h('button', { class: 'hear', title, 'aria-label': title, html: icon(ic, 12) + label, onclick: fn });
const copyBtn = text => msgBtn('copy', 'copiar', 'Copiar mensagem', () => nyx.call('clip:write', text).then(() => toast('Copiado')).catch(e => toast('Erro', e.message)));
function msgEl(m, tab) {
  if (m.role === 'user') return h('div', { class: 'msg user' }, h('div', { style: { minWidth: 0, display: 'grid', justifyItems: 'end', gap: '6px' } }, h('div', { class: 'bub', translate: 'no' }, m.text), fileCards(m.files),
    h('div', { class: 'meta' }, copyBtn(m.text), msgBtn('edit', 'editar', 'Editar mensagem', () => ST.edit?.(m)))));
  const bub = h('div', { class: 'bub' + (m.error ? ' err' : ''), translate: 'no' });
  bub.append(h('div', { html: md(m.text) }));
  if (m.files?.length) bub.append(fileCards(m.files));
  const meta = [];
  if (m.model) meta.push(m.model[0].toUpperCase() + m.model.slice(1)); // qual modelo respondeu (escolhido pela dificuldade)
  if (m.cost) meta.push('US$ ' + m.cost.toFixed(4));
  if (m.denials?.length) meta.push('Bloqueado: ' + m.denials.slice(0, 3).join('; '));
  if (m.at) meta.push(new Date(m.at).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' }));
  const hear = h('button', { class: 'hear', title: 'Ouvir', 'aria-label': 'Ouvir a resposta', html: icon('play', 12) + 'ouvir' });
  hear.onclick = () => { hear.classList.add('on'); NyxVoice.speak(m.text, true, { onEnd: () => hear.classList.remove('on') }).catch(e => { hear.classList.remove('on'); toast('Voz', e.message); }); };
  return h('div', { class: 'msg' + (tab === 'claude' ? ' cc' : '') }, h('div', { class: 'av', html: icon(tab === 'claude' ? 'terminal' : 'ghost', 18) }), h('div', { style: { minWidth: 0 } }, bub, h('div', { class: 'meta' }, ...meta.map(x => h('span', {}, x)), m.text ? copyBtn(m.text.replace(/\s*\[\[acao:[a-z_]+\]\]/g, '')) : null, m.text && !m.error ? hear : null)));
}
// arquivos anexados ou criados: miniatura do Windows (imagem, PDF, vídeo, PPTX…), abrir e mostrar na pasta
function fileCards(files) {
  if (!files?.length) return '';
  return h('div', { class: 'files', translate: 'no' }, ...files.map(f => {
    const th = h('div', { class: 'fthumb', html: icon('file', 26) });
    nyx.call('file:thumb', f.path).then(u => { if (u) th.replaceChildren(h('img', { src: u, alt: '' })); });
    const open = () => nyx.call('file:open', f.path).then(r => { if (r && r !== 'pasta') toast('Não abriu', r); }).catch(e => toast('Arquivo', e.message));
    return h('div', { class: 'fcard', title: f.path },
      h('button', { class: 'fopen', 'aria-label': f.name, onclick: open }, th),
      h('div', { class: 'fmeta' }, h('b', { class: 'ell' }, f.name), h('span', { class: 'muted' }, bytes(f.size)), h('span', { class: 'sp' }),
        h('button', { class: 'btn sm ghost', title: 'Mostrar na pasta', 'aria-label': 'Mostrar na pasta', html: icon('folder', 14), onclick: () => nyx.call('file:show', f.path) })));
  }));
}
// conversas anteriores: abrir uma traz tudo de volta (a atual vai para a lista)
let histBox = null;
// Skills do Claude Code: ver o que cada uma faz e usar com um toque (o pedido fica pronto no campo da aba Claude Code)
async function showSkills() {
  const box = h('div', { class: 'list hist' }), q = h('input', { class: 'field', placeholder: 'Procurar skill…', 'aria-label': 'Procurar skill' });
  const paint = () => {
    const t = q.value.toLowerCase().trim(), items = (ST.skills?.list || []).filter(s => !t || (s.name + ' ' + s.desc).toLowerCase().includes(t));
    if (!items.length) { box.replaceChildren(h('div', { class: 'empty' }, h('span', { html: icon('spark', 28) }), ST.skills?.list.length ? 'Nenhuma skill com esse nome.' : 'Procurando as suas skills…')); return; }
    box.replaceChildren(...items.map(s => h('div', { class: 'item', style: { cursor: 'pointer' }, onclick: () => {
      box.closest('.modal')?._close?.(null); ST.chatTab = 'claude'; go('chat');
      const ta = $('#cin'); if (ta) { ta.value = `Use a skill "${s.name}" para: `; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); ta.dispatchEvent(new Event('input')); }
    } }, h('span', { html: icon('spark', 16) }), h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell', translate: 'no' }, s.name), s.desc ? h('div', { class: 'd', translate: 'no', style: { whiteSpace: 'normal' } }, s.desc) : null))));
  };
  q.oninput = paint; paint();
  const refresh = () => nyx.call('skills:refresh').then(r => { ST.skills = r; paint(); }).catch(e => toast('Skills', e.message));
  if (!ST.skills?.list.length || Date.now() - ST.skills.at > 6 * 3600e3) refresh();
  modal({ title: 'Suas skills', ic: 'spark', wide: true, body: h('div', { class: 'sec' }, h('p', { class: 'muted', style: { margin: 0 } }, 'As skills que o seu Claude Code tem. Toque em uma para pedir uma tarefa com ela na aba Claude Code.'), q, box), buttons: [{ label: 'Atualizar lista', value: 'r', kind: 'ghost' }, { label: 'Fechar', value: null, kind: 'ghost' }] }).then(v => { if (v === 'r') { refresh(); showSkills(); } });
}
async function showHistory() {
  const list = await nyx.call('chat:history');
  const box = h('div', { class: 'list hist' });
  const paint = items => {
    if (!items.length) { box.replaceChildren(h('div', { class: 'empty' }, h('span', { html: icon('chat', 28) }), 'Nenhuma conversa guardada ainda. Ao tocar em “Nova conversa”, a atual aparece aqui.')); return; }
    box.replaceChildren(...items.map(c => {
      const row = h('div', { class: 'item', style: { cursor: 'pointer' } }, h('span', { class: 'pill' + (c.chat !== 'nyx' ? ' warn' : '') }, { claude: 'Claude Code', cowork: 'Claude Cowork' }[c.chat] || 'Nyx'),
        h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell', translate: 'no' }, c.title), h('div', { class: 'd' }, `${new Date(c.at).toLocaleString(LOC(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${c.count} mensagens`)),
        h('button', { class: 'btn sm ghost', title: 'Apagar', 'aria-label': 'Apagar conversa', html: icon('trash', 14), onclick: async e => {
          e.stopPropagation();
          if (!await confirmDo('Apagar esta conversa?', h('p', {}, c.title), 'Apagar', true)) return;
          await nyx.call('chat:delete', c.id); list.splice(list.indexOf(c), 1); row.classList.add('leave'); setTimeout(() => paint(list), dur(450));
        } }));
      row.onclick = async () => { try { const chat = await nyx.call('chat:open', c.id); histBox?._close?.(null); ST.chatTab = chat; go('chat'); } catch (e) { toast('Conversa', e.message); } };
      return row;
    }));
  };
  const q = h('input', { class: 'field', placeholder: 'Procurar nas conversas…', 'aria-label': 'Procurar nas conversas' });
  q.oninput = () => { const t = q.value.toLowerCase().trim(); paint(list.filter(c => !t || c.title.toLowerCase().includes(t))); };
  paint(list);
  const p = modal({ title: 'Conversas anteriores', ic: 'chat', wide: true, body: h('div', { class: 'sec' }, list.length > 6 ? q : null, box), buttons: [{ label: 'Fechar', value: null, kind: 'ghost' }] });
  histBox = box.closest('.modal');
  await p; histBox = null;
}
function paintSend() { const b = $('#csend'); if (!b) return; const busy = !!ST.stream[ST.chatTab]; b.innerHTML = icon(busy ? 'stop' : 'send', 18); b.title = busy ? 'Parar' : 'Enviar'; }
async function sendChat(text, files, replace) {
  const tab = ST.chatTab;
  try { await nyx.call('chat:send', { chat: tab, text, via: 'panel', files, replace }); return true; }
  catch (e) { toast('Não enviei', e.message); return false; }
}
function onChat(ev) {
  const list = ST.chats[ev.chat];
  if (ev.type === 'user') { list.push({ role: 'user', text: ev.text, at: ev.at || Date.now(), files: ev.files?.length ? ev.files : undefined }); if (ST.route === 'chat' && ST.chatTab === ev.chat) { if (list.length === 1) renderMsgs(); else { $('#msgs').append(msgEl(list.at(-1), ev.chat)); $('#msgs').scrollTop = 1e9; } } }
  else if (ev.type === 'start') {
    // em vez dos comandos, uma frase que muda conforme o que a IA está fazendo ("Pensando…", "Gerando o PDF…")
    const label = h('span', {}, 'Pensando…'), body = h('div'), tools = h('div', { class: 'stat', role: 'status' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')), label);
    const el = h('div', { class: 'msg' + (ev.chat === 'claude' ? ' cc' : '') }, h('div', { class: 'av', html: icon(ev.chat === 'claude' ? 'terminal' : 'ghost', 18) }), h('div', { style: { minWidth: 0 } }, h('div', { class: 'bub' }, tools, body)));
    ST.stream[ev.chat] = { el, body, tools, label, text: '', raf: 0 };
    if (ST.route === 'chat' && ST.chatTab === ev.chat) { $('#msgs').append(el); $('#msgs').scrollTop = 1e9; }
    paintSend();
  } else if (ev.type === 'delta' || ev.type === 'tool') {
    const s = ST.stream[ev.chat]; if (!s) return;
    const say = t => { if (s.label.textContent !== t) { s.label.textContent = t; s.label.classList.remove('swap'); void s.label.offsetWidth; s.label.classList.add('swap'); } };
    if (ev.type === 'tool') say(ev.label || 'Trabalhando…');
    else { s.text += ev.text; say('Escrevendo…'); }
    // junta vários pedaços num só quadro (texto longo não trava a tela)
    if (!s.raf) s.raf = requestAnimationFrame(() => { s.raf = 0; if (s.text) { s.body.innerHTML = md(s.text); s.body.classList.add('typing'); } const m = $('#msgs'); if (m && m.scrollHeight - m.scrollTop - m.clientHeight < 160) m.scrollTop = 1e9; });
  } else if (ev.type === 'done') {
    const s = ST.stream[ev.chat]; delete ST.stream[ev.chat];
    list.push(ev.msg);
    if (s) { cancelAnimationFrame(s.raf); if (s.el.isConnected) s.el.replaceWith(msgEl(ev.msg, ev.chat)); }
    else if (ST.route === 'chat' && ST.chatTab === ev.chat) renderMsgs();
    if ($('#msgs')) $('#msgs').scrollTop = 1e9;
    paintSend();
    if (ST.route !== 'chat') toast(ev.chat === 'claude' ? 'Claude Code respondeu' : 'Nyx respondeu', ev.msg.text.slice(0, 90), 'chat');
  } else if (ev.type === 'quick' && ev.via === 'panel') toast('Nyx', ev.text);
}
async function voiceInto(ta, btn, then) {
  if (!S.voice.enabled || !S.perms.mic) return toast('Voz desligada', 'Ligue em Ajustes → Voz e Permissões.');
  if (btn._rec) return btn._rec.stop();
  try {
    btn.classList.add('rec');
    btn._rec = await NyxVoice.record();
    const pcm = await btn._rec.done; btn._rec = null; btn.classList.remove('rec');
    if (!pcm.length) return toast('Não ouvi nada');
    btn.innerHTML = '<span class="loader"></span>';
    const text = await NyxVoice.transcribe(pcm, S.voice.lang === 'auto' ? null : S.voice.lang);
    btn.innerHTML = icon('mic', 18);
    if (text) { ta.value = (ta.value ? ta.value + ' ' : '') + text; ta.dispatchEvent(new Event('input')); then?.(); }
  } catch (e) { btn._rec = null; btn.classList.remove('rec'); btn.innerHTML = icon('mic', 18); toast('Voz', e.message); }
}

// ============ SEGURANÇA ============
VIEWS.security = v => {
  const g = h('div', { class: 'grid stagger' });
  g.append(h('div', { class: 'card s12', id: 'secStatus' }), h('div', { class: 'card s7 tilt', id: 'scanCard' }), h('div', { class: 'card s5 tilt', id: 'susCard' }));
  v.append(g);
  paintSecStatus(); paintScan(); paintSus();
  if (!ST.live.sec) nyx.call('sec:report').then(r => { ST.live.sec = r; if (ST.route === 'security') { paintSecStatus(); paintSus(); } }).catch(e => toast('Segurança', e.message));
};
function paintSecStatus() {
  const el = $('#secStatus'); if (!el) return;
  const s = ST.live.sec;
  el.replaceChildren(h('h3', {}, 'Proteção', h('span', { class: 'grow' }), h('button', { class: 'btn sm', html: icon('refresh', 14) + 'Verificar de novo', onclick: async e => { e.currentTarget.disabled = true; try { ST.live.sec = await nyx.call('sec:report'); paintSecStatus(); paintSus(); } catch (err) { toast('Erro', err.message); } } })));
  if (!s) { el.append(h('div', { class: 'row' }, h('span', { class: 'loader' }), h('span', { class: 'muted' }, 'Lendo antivírus, firewall e o que inicia com o Windows…'))); return; }
  const tiles = h('div', { class: 'grid', style: { gap: '10px' } });
  const tile = (title, state, detail) => h('div', { class: 'item s3', style: { gridTemplateColumns: 'auto minmax(0,1fr)' } }, h('span', { class: 'lv ' + state }), h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell' }, title), h('div', { class: 'd' }, detail)));
  const av = s.av.find(a => a.on);
  tiles.append(
    tile('Antivírus', av ? (av.updated ? 'ok' : 'warn') : 'bad', av ? `${av.name}${av.updated ? ' · atualizado' : ' · desatualizado'}` : 'Nenhum ativo'),
    tile('Firewall', s.firewall.every(f => f.on) ? 'ok' : 'bad', s.firewall.map(f => f.name + (f.on ? ' ✓' : ' ✗')).join(' · ') || '—'),
    tile('Controle de conta (UAC)', s.uac === 0 ? 'bad' : 'ok', s.uac === 0 ? 'Desligado' : 'Ligado'),
    tile('Windows Update', s.lastUpdate && Date.now() - Date.parse(s.lastUpdate) > 45 * 864e5 ? 'warn' : 'ok', s.lastUpdate ? 'Última: ' + new Date(s.lastUpdate).toLocaleDateString(LOC()) : 'Sem informação'),
    tile('Área de Trabalho Remota', s.rdpOpen ? 'warn' : 'ok', s.rdpOpen ? 'Ligada' : 'Desligada'),
    tile('Arquivo hosts', s.hosts.length > 3 ? 'warn' : 'ok', s.hosts.length ? s.hosts.length + ' redirecionamento(s)' : 'Padrão'));
  el.append(tiles);
}
function paintScan() {
  const el = $('#scanCard'); if (!el) return;
  const sc = ST.scan, r = ST.live.scan;
  el.replaceChildren(h('h3', {}, 'Procurar vírus', h('span', { class: 'grow' }), h('span', { class: 'pill', id: 'engine' }, ST.engine?.name || '…')));
  if (sc.running) {
    el.append(h('div', { class: 'prog' }, h('div', { class: 'row' }, h('span', { class: 'loader' }), h('b', {}, sc.kind === 'full' ? 'Varredura completa' : sc.kind === 'folder' ? 'Varrendo pasta' : 'Varredura rápida'), h('span', { class: 'sp' }), h('span', { class: 'num muted' }, `${sc.pct || 0}% · ${sc.objects || 0} itens · ${sc.secs || 0}s`)),
      h('div', { class: 'bar' }, h('i', { style: { width: (sc.pct || 0) + '%' } })), h('div', { class: 'path mono ell' }, sc.last || 'Preparando…'),
      sc.found ? h('span', { class: 'pill bad' }, sc.found + ' ameaça(s) até agora') : null,
      h('div', { class: 'row' }, h('span', { class: 'sp' }), h('button', { class: 'btn sm danger', onclick: () => nyx.call('sec:cancel') }, 'Cancelar'))));
    return;
  }
  el.append(h('p', { class: 'muted', style: { marginTop: 0 } }, 'O Nyx usa o antivírus que já está no seu PC e só relata. Nada é apagado sem você mandar.'),
    h('div', { class: 'row wrap' },
      h('button', { class: 'btn pri', html: icon('shield', 16) + 'Rápida (memória, inicialização, Downloads, Área de Trabalho)', onclick: () => startScan('quick') }),
      h('button', { class: 'btn', onclick: async () => { if (await confirmDo('Varredura completa?', 'Pode levar horas e deixar o PC mais lento enquanto roda. Você pode cancelar quando quiser.', 'Começar')) startScan('full'); } }, 'Completa'),
      h('button', { class: 'btn', html: icon('folder', 15) + 'Uma pasta…', onclick: async () => { const p = await nyx.call('pick:folder', 'Pasta para varrer'); if (p) startScan('folder', p); } })));
  if (r) {
    el.append(h('div', { style: { marginTop: '16px' } }, h('div', { class: 'row' }, h('span', { class: 'lv ' + (r.found.length ? 'bad' : 'ok') }), h('b', {}, r.found.length ? `${r.found.length} ameaça(s) encontrada(s)` : 'Nenhuma ameaça encontrada'), h('span', { class: 'sp' }), h('span', { class: 'muted', style: { fontSize: '12px' } }, `${r.objects} itens · ${r.secs}s · ${ago(r.at)}`))));
    if (r.found.length) {
      el.append(h('div', { class: 'list', style: { marginTop: '10px' } }, ...r.found.slice(0, 50).map(f => h('div', { class: 'item' }, h('span', { class: 'lv bad' }), h('div', { style: { minWidth: 0 } }, h('div', { class: 't' }, f.threat), h('div', { class: 'd mono' }, f.path)), f.path ? h('button', { class: 'btn sm', onclick: () => nyx.call('file:show', f.path) }, 'Mostrar') : h('span')))),
        h('div', { class: 'row', style: { marginTop: '10px' } }, h('span', { class: 'sp' }), h('button', { class: 'btn', onclick: () => nyx.call('open:av') }, 'Abrir antivírus'),
          ST.engine?.kind === 'kaspersky' ? h('button', { class: 'btn danger', onclick: async () => { if (await confirmDo('Tratar as ameaças?', h('div', {}, 'O Kaspersky vai desinfetar estes arquivos e, se não der, apagá-los:', h('ul', {}, ...r.found.slice(0, 10).map(f => h('li', { class: 'mono' }, f.path)))), 'Tratar', true)) { const x = await nyx.call('sec:disinfect', r.found.map(f => f.path)).catch(e => toast('Erro', e.message)); if (x) toast('Pronto', 'Faça uma nova varredura para conferir.'); } } }, 'Tratar com Kaspersky') : null));
    }
  }
}
function paintSus() {
  const el = $('#susCard'); if (!el) return;
  const s = ST.live.sec;
  el.replaceChildren(h('h3', {}, 'Coisas estranhas iniciando sozinhas'));
  if (!s) { el.append(h('div', { class: 'shimmer' }), h('div', { class: 'shimmer', style: { marginTop: '8px', width: '70%' } })); return; }
  if (!s.suspicious.length) { el.append(h('div', { class: 'empty' }, h('span', { html: icon('check', 28) }), 'Nada suspeito na inicialização nem nas tarefas agendadas.')); return; }
  el.append(h('div', { class: 'list' }, ...s.suspicious.map(x => h('div', { class: 'item', style: { gridTemplateColumns: 'auto minmax(0,1fr)' } }, h('span', { class: 'lv warn' }),
    h('div', { style: { minWidth: 0 } }, h('div', { class: 't' }, `${x.kind}: ${x.name}`), h('div', { class: 'd' }, x.why), h('div', { class: 'd mono', style: { marginTop: '4px' } }, x.cmd),
      h('div', { class: 'row', style: { marginTop: '6px' } }, h('button', { class: 'btn sm', onclick: () => askChat(`Analise este item que inicia sozinho no meu PC e diga se parece perigoso e o que fazer (não mude nada ainda): ${x.kind} "${x.name}" — comando: ${x.cmd} — motivo do alerta: ${x.why}`) }, 'Perguntar ao Nyx'), h('button', { class: 'btn sm ghost', onclick: () => nyx.call('open:taskmgr') }, 'Gerenciador de Tarefas')))))));
}
async function startScan(kind, folder) {
  ST.scan = { running: true, kind, pct: 0 }; paintScan();
  try { await nyx.call('sec:scan', kind, folder); } catch (e) { if (!/cancel/i.test(e.message)) toast('Varredura', e.message); }
}

// como ganhar memória / liberar espaço (lista em tips.js): o Nyx faz o que dá para fazer, sempre confirmando antes
function tipsCard(title, list, note) {
  return h('div', { class: 'card s12' }, h('h3', {}, title), h('p', { class: 'muted', style: { marginTop: 0, fontSize: '12.5px' } }, note),
    h('div', { class: 'list' }, ...list.map(([src, t, d, act, url]) => {
      const b = act ? h('button', { class: 'btn sm' }, act.startsWith('do:') ? 'Fazer por mim' : act.startsWith('install:') ? 'Instalar' : 'Abrir ajuste') : h('span');
      if (act) b.onclick = async () => { b.disabled = true; try { await runTip(act, t, url); } catch (e) { toast('Erro', e.message); } b.disabled = false; };
      return h('div', { class: 'item' }, h('span', { class: 'pill' }, src), h('div', { style: { minWidth: 0 } }, h('div', { class: 't' }, t), h('div', { class: 'd' }, d)), b);
    })));
}
// lista com caixas de marcar; devolve o que foi marcado (nada vem marcado: na dúvida, não mexe)
async function pickList(title, note, items, ok) {
  const sel = new Set();
  const rows = items.map(it => {
    const ck = h('button', { class: 'check', type: 'button', role: 'checkbox', 'aria-checked': 'false', 'aria-label': it.name, html: icon('check', 13) });
    ck.onclick = () => { sel.has(it) ? sel.delete(it) : sel.add(it); ck.setAttribute('aria-checked', String(sel.has(it))); };
    return h('div', { class: 'item' }, ck, h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell', translate: 'no' }, it.name), h('div', { class: 'd ell', translate: 'no' }, it.detail)), h('span'));
  });
  const yes = await modal({ title, ic: 'check', wide: true, body: h('div', {}, h('p', { class: 'muted', style: { marginTop: 0 } }, note), h('div', { class: 'list', style: { maxHeight: '48vh', overflow: 'auto' } }, ...rows)),
    buttons: [{ label: 'Cancelar', value: false, kind: 'ghost' }, { label: ok, value: true, kind: 'pri' }] });
  return yes ? [...sel] : [];
}
async function runTip(act, title, url) {
  if (act.startsWith('ms-settings:')) return nyx.call('open:url', act);
  if (act.startsWith('install:')) {
    if (!await confirmDo('Instalar este programa?', h('p', {}, title + '. ', 'O Nyx baixa pelo instalador oficial do Windows (winget) e instala. Ao continuar, você aceita a licença do programa.'), 'Instalar')) return;
    toast(title, 'Instalando… pode levar alguns minutos.');
    if (await nyx.call('fix:install', act.slice(8)) === 'sem-winget') return nyx.call('open:url', url);
    return toast(title, 'Instalado. Procure por ele no menu Iniciar.');
  }
  if (act === 'do:junk') { if (ST.route !== 'space') go('space'); await scanJunk(); return $('#junkCard')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  if (act === 'do:close') {
    if (!ST.live.perf) await loadPerf();
    // peças que outros apps usam ficam fora da lista: quem não conhece fecharia sem saber o que quebra
    const PARTS = /^(msedgewebview2|powershell|pwsh|cmd|applicationframehost|textinputhost|startmenuexperiencehost|searchhost|shellexperiencehost|widgets|widgetservice|windowsterminal|openconsole)$/i;
    const heavy = (ST.live.perf?.groups || []).filter(g => !g.protected && !PARTS.test(g.name) && g.ws > 100e6).slice(0, 12).map(g => ({ name: g.name, detail: bytes(g.ws) + (g.title ? ' · ' + g.title : ''), g }));
    if (!heavy.length) return toast('Memória', 'Não há programas pesados para fechar agora.');
    const pick = await pickList('Fechar programas', 'Marque só o que você não está usando. O que não foi salvo nesses programas será perdido.', heavy, 'Fechar marcados');
    for (const p of pick) await nyx.call('perf:kill', p.g.ids, p.g.name);
    if (pick.length) { toast('Memória', 'Programas fechados.'); loadPerf(); }
    return;
  }
  if (act === 'do:startup') {
    if (!ST.live.perf) await loadPerf();
    const on = (ST.live.perf?.start || []).filter(s => s.on && s.root === 'HKCU').map(s => ({ name: s.name, detail: s.cmd, s }));
    if (!on.length) return toast('Inicialização', 'Não há nada seu para desligar.');
    const pick = await pickList('Abrem com o Windows', 'Marque o que não precisa abrir sozinho. Na dúvida, deixe como está: antivírus e drivers devem continuar ligados.', on, 'Desligar marcados');
    for (const p of pick) await nyx.call('perf:startup', p.s.key, false);
    if (pick.length) { toast('Inicialização', 'Desligado. Vale a partir da próxima vez que o PC ligar.'); loadPerf(); }
    return;
  }
  if (act === 'do:restart') {
    if (!await confirmDo('Reiniciar o PC?', 'Salve o que estiver aberto. O PC reinicia em 1 minuto e você ainda pode cancelar.', 'Reiniciar', true)) return;
    await nyx.call('fix:restart');
    if (await modal({ title: 'Reiniciando em 1 minuto', ic: 'power', body: h('p', {}, 'Salve o que estiver aberto.'), dismiss: false, buttons: [{ label: 'Cancelar o reinício', value: 'no', kind: 'pri' }] }) === 'no') await nyx.call('fix:restart-cancel');
    return;
  }
  if (act === 'do:storagesense') {
    if (!await confirmDo('Ligar a limpeza automática?', 'Todo mês o Windows vai apagar arquivos temporários e o que estiver na Lixeira há mais de 30 dias. Dá para desligar em Ajustes do Windows → Armazenamento.', 'Ligar')) return;
    await nyx.call('fix:storagesense'); return toast('Espaço', 'Limpeza automática ligada.');
  }
  if (act === 'do:onedrive') {
    if (!await confirmDo('Deixar o OneDrive só na nuvem?', 'Os arquivos já enviados saem deste PC e são baixados quando você abrir. Sem internet, eles não abrem.', 'Liberar espaço')) return;
    const got = await nyx.call('fix:onedrive'); return toast('Espaço', bytes(got) + ' liberados');
  }
  if (act === 'do:compress') {
    const dir = await nyx.call('pick:folder', 'Escolha a pasta para comprimir'); if (!dir) return;
    if (!await confirmDo('Comprimir esta pasta?', h('div', {}, h('p', { class: 'mono' }, dir), h('p', { class: 'muted' }, 'Os arquivos continuam abrindo normalmente. Pode demorar em pastas grandes.')), 'Comprimir')) return;
    toast('Espaço', 'Comprimindo… você pode continuar usando o PC.');
    const got = await nyx.call('fix:compress', dir); return toast('Espaço', bytes(got) + ' liberados');
  }
}

// ============ ESPAÇO ============
VIEWS.space = v => {
  const g = h('div', { class: 'grid stagger' });
  g.append(h('div', { class: 'card s12', id: 'spDrives' }), h('div', { class: 'card s5 tilt', id: 'junkCard' }), h('div', { class: 'card s7', id: 'mapCard' }), h('div', { class: 'card s6 tilt', id: 'bigCard' }), h('div', { class: 'card s6 tilt', id: 'dupCard' }),
    tipsCard('Como liberar mais espaço', NyxTips.DISK, 'O Nyx faz por você. Antes de mudar ou instalar qualquer coisa, ele pergunta.'));
  v.append(g);
  paintSpDrives(); paintJunk(); paintMap(); paintBig(); paintDups(); syncMap(); syncJunk();
};
function paintSpDrives() {
  const el = $('#spDrives'); if (!el) return;
  el.replaceChildren(h('h3', {}, 'Seus discos'), h('div', { class: 'grid', style: { gap: '14px' } }, ...(ST.live.drives || []).map(d => {
    const used = d.size ? (d.size - d.free) / d.size : 0, bar = h('i', { class: used > .9 ? 'bad' : used > .8 ? 'warn' : '' });
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = used * 100 + '%'; }));
    return h('div', { class: 's4', style: { minWidth: 0 } }, h('div', { class: 'row', style: { marginBottom: '6px' } }, h('b', {}, d.id), h('span', { class: 'muted ell' }, d.label || 'Disco local'), h('span', { class: 'sp' }), h('span', { class: 'num' }, Math.round(used * 100) + '%')),
      h('div', { class: 'bar' }, bar), h('div', { class: 'row', style: { marginTop: '6px', fontSize: '12.5px' } }, h('span', { class: 'muted' }, bytes(d.free) + ' livres'), h('span', { class: 'sp' }), h('button', { class: 'btn sm ghost', onclick: () => mapDisk(d.id + '\\') }, 'Mapear')));
  })));
}
function paintJunk() {
  const el = $('#junkCard'); if (!el) return;
  const j = ST.live.junk;
  el.replaceChildren(h('h3', {}, 'Lixo que dá para limpar'));
  if (ST.junkBusy) { el.append(h('div', { class: 'prog' }, h('div', { class: 'row' }, h('span', { class: 'loader' }), h('b', {}, ST.junkBusy)), h('div', { class: 'path mono ell', id: 'junkPath' }, ''))); return; }
  if (!j) { el.append(h('p', { class: 'muted', style: { marginTop: 0 } }, 'Temporários, caches, relatórios de erro, lixeira e instaladores velhos.'), h('button', { class: 'btn pri', html: icon('spark', 15) + 'Procurar lixo', onclick: scanJunk })); return; }
  ST.junkSel ||= new Set(j.filter(x => x.bytes > 0 && !['recycle', 'installers'].includes(x.id)).map(x => x.id));
  const total = () => j.filter(x => ST.junkSel.has(x.id)).reduce((n, x) => n + x.bytes, 0);
  const tot = h('b', { class: 'num' }, bytes(total()));
  el.append(h('div', { class: 'list' }, ...j.map(x => {
    const ck = h('button', { class: 'check', role: 'checkbox', 'aria-checked': String(ST.junkSel.has(x.id)), 'aria-label': x.name, html: icon('check', 13), disabled: !x.bytes });
    ck.onclick = () => { ST.junkSel.has(x.id) ? ST.junkSel.delete(x.id) : ST.junkSel.add(x.id); ck.setAttribute('aria-checked', String(ST.junkSel.has(x.id))); tot.textContent = bytes(total()); };
    return h('div', { class: 'item' }, ck, h('div', { style: { minWidth: 0 } }, h('div', { class: 't' }, x.name), h('div', { class: 'd' }, x.desc)), h('b', { class: 'num' }, x.bytes ? bytes(x.bytes) : '—'));
  })), h('div', { class: 'row', style: { marginTop: '12px' } }, h('span', { class: 'muted' }, 'Selecionado:'), tot, h('span', { class: 'sp' }), h('button', { class: 'btn sm ghost', onclick: scanJunk }, 'Medir de novo'),
    h('button', { class: 'btn pri', html: icon('trash', 15) + 'Limpar', onclick: cleanJunk })));
}
async function scanJunk() {
  ST.junkBusy = 'Medindo o lixo…'; ST.junkSel = null; paintJunk();
  try { await nyx.call('junk:scan'); } catch {} // o resultado chega por 'junkDone'
}
async function cleanJunk() {
  const j = ST.live.junk, pick = j.filter(x => ST.junkSel.has(x.id) && x.bytes);
  if (!pick.length) return toast('Nada selecionado');
  const perm = pick.filter(x => x.permanent);
  const body = h('div', {}, h('ul', {}, ...pick.map(x => h('li', {}, `${x.name} — ${bytes(x.bytes)}`))),
    perm.length ? h('p', { class: 'muted' }, `Atenção: ${perm.map(x => x.name).join(', ')} ${perm.length > 1 ? 'são apagados' : 'é apagado'} de vez (não vai para a Lixeira). Arquivos em uso são pulados.`) : null,
    pick.some(x => x.trash) ? h('p', { class: 'muted' }, 'Os instaladores vão para a Lixeira (dá para recuperar).') : null);
  if (!await confirmDo('Limpar ' + bytes(pick.reduce((n, x) => n + x.bytes, 0)) + '?', body, 'Limpar', true)) return;
  ST.junkBusy = 'Limpando…'; paintJunk();
  try { await nyx.call('junk:clean', pick.map(x => x.id)); } catch {} // o resultado chega por 'junkDone' (também se o painel tiver sido reaberto)
  ST.junkBusy = null; ST.junkSel = null; paintJunk(); nyx.call('disk:drives').then(d => { ST.live.drives = d; paintSpDrives(); });
}
// --- mapa (treemap) ---
const dirname = p => { const i = p.lastIndexOf('\\'); return i <= 2 ? p.slice(0, 3) : p.slice(0, i); };
const basename = p => p.length <= 3 ? p : p.slice(p.lastIndexOf('\\') + 1);
async function mapDisk(root) {
  ST.mapBusy = { files: 0, bytes: 0, at: root }; ST.map = null; paintMap();
  try { applyMap(await nyx.call('disk:map', root)); } catch (e) { if (!/interrompida/.test(e.message)) toast('Mapa do disco', e.message); }
  ST.mapBusy = null; paintMap(); paintBig();
}
function applyMap(r) {
  if (!r) return;
  {
    ST.map = r; ST.mapPath = r.root;
    const idx = new Map(), size = new Map(r.dirs);
    for (const [p, s] of r.dirs) { if (p === r.root) continue; const d = dirname(p); (idx.get(d) || idx.set(d, []).get(d)).push({ path: p, size: s }); }
    for (const l of idx.values()) l.sort((a, b) => b.size - a.size);
    ST.mapIdx = { idx, size };
    const prev = ST.history?.disk?.filter(x => x.root === r.root).at(-2);
    ST.mapPrev = prev ? new Map(prev.top) : null;
  }
}
// ao abrir a aba (ou o painel de novo): o mapa em andamento ou pronto vem do processo principal
// o que sobrou de uma limpeza e por quê (arquivos em uso: navegador aberto, programa usando a pasta Temp…)
function cleanReport(r) {
  const freed = r.reduce((n, x) => n + (x.freed || 0), 0), names = Object.fromEntries((ST.live.junk || []).map(j => [j.id, j.name]));
  const T = t => NyxI18n.tr(t, S.lang); // cada nome traduzido antes de juntar (a frase inteira não casa com o dicionário)
  const stuck = r.filter(x => x.failed).map(x => T((names[x.id] || x.id) + (x.id === 'browser' ? ' (feche o navegador)' : '')));
  toast('Limpeza concluída', bytes(freed) + ' liberados' + (stuck.length ? '. Ficaram arquivos em uso: ' + stuck.join(', ') + '.' : ''));
}
function syncJunk() {
  if (ST.junkBusy) return;
  nyx.call('junk:state').then(s => { if (s.junk) ST.live.junk = s.junk; if (s.busy && !ST.junkBusy) ST.junkBusy = s.busy; paintJunk(); }).catch(() => {});
}
function syncMap() {
  if (ST.map || ST.mapBusy) return;
  nyx.call('disk:state').then(s => { if (ST.map || ST.mapBusy) return; if (s.map) applyMap(s.map); else if (s.busy) ST.mapBusy = { ...s.busy }; else return; paintMap(); paintBig(); }).catch(() => {});
}
function paintMap() {
  const el = $('#mapCard'); if (!el) return;
  el.replaceChildren(h('h3', {}, 'O que ocupa espaço', h('span', { class: 'grow' }),
    h('button', { class: 'btn sm', onclick: () => mapDisk(ST.home) }, 'Minha pasta'),
    h('button', { class: 'btn sm', html: icon('folder', 14) + 'Escolher…', onclick: async () => { const p = await nyx.call('pick:folder', 'Pasta para mapear'); if (p) mapDisk(p); } })));
  if (ST.mapBusy) {
    el.append(h('div', { class: 'prog' }, h('div', { class: 'row' }, h('span', { class: 'loader' }), h('b', { id: 'mapCount', class: 'num' }, `${ST.mapBusy.files.toLocaleString(LOC())} arquivos · ${bytes(ST.mapBusy.bytes)}`), h('span', { class: 'sp' }), h('button', { class: 'btn sm danger', onclick: () => nyx.call('disk:cancel') }, 'Parar')),
      h('div', { class: 'path mono ell', id: 'mapAt' }, ST.mapBusy.at)));
    return;
  }
  if (!ST.map) { el.append(h('div', { class: 'empty' }, h('span', { html: icon('disk', 30) }), 'Escolha um disco ou pasta para ver um mapa do que está enchendo o espaço.')); return; }
  const crumbs = h('div', { class: 'crumbs' });
  let p = ST.mapPath; const chain = [];
  while (true) { chain.unshift(p); if (p === ST.map.root || p.length <= ST.map.root.length) break; p = dirname(p); }
  for (const c of chain) crumbs.append(h('button', { onclick: () => { ST.mapPath = c; paintMap(); } }, basename(c) || c), h('span', { class: 'muted' }, '›'));
  crumbs.lastChild.remove();
  const tm = h('div', { class: 'treemap' });
  el.append(crumbs, tm);
  requestAnimationFrame(() => layoutTreemap(tm));
}
function layoutTreemap(tm) {
  const { idx, size } = ST.mapIdx, here = ST.mapPath, total = size.get(here) || 0;
  const kids = (idx.get(here) || []).slice(0, 60);
  const loose = total - kids.reduce((n, k) => n + k.size, 0);
  const items = [...kids]; if (loose > total * 0.01) items.push({ path: null, size: loose, name: 'Arquivos soltos aqui' });
  const W = tm.clientWidth, H = tm.clientHeight;
  const rects = squarify(items.filter(i => i.size > 0), 0, 0, W, H);
  const hue = parseInt(accentOf(S).slice(1), 16);
  const old = new Map($$('.tm', tm).map(n => [n.dataset.p, n]));
  rects.forEach((r, i) => {
    const key = r.item.path || '__loose';
    let n = old.get(key); old.delete(key);
    const isNew = !n;
    if (!n) {
      n = h('div', { class: 'tm', 'data-p': key }, h('b'), h('span'));
      n.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0;opacity:0`;
      tm.append(n);
    }
    const l = 58 - (i % 6) * 5, hueDeg = 215 + (i * 23) % 70 - 20;
    n.style.background = `linear-gradient(160deg, hsl(${hueDeg} 75% ${l}%), hsl(${hueDeg + 15} 70% ${l - 16}%))`;
    n.firstChild.textContent = r.item.name || basename(r.item.path);
    const growth = ST.mapPrev && r.item.path ? r.item.size - (ST.mapPrev.get(r.item.path) || r.item.size) : 0;
    n.lastChild.textContent = bytes(r.item.size) + (growth > 104857600 ? ` · +${bytes(growth)}` : '');
    n.title = `${r.item.path || 'Arquivos soltos'} — ${bytes(r.item.size)}`;
    n.classList.toggle('tiny', r.w < 60 || r.h < 34);
    n.onclick = r.item.path && idx.has(r.item.path) ? () => { ST.mapPath = r.item.path; paintMap(); } : r.item.path ? () => nyx.call('file:show', r.item.path) : null;
    const apply = () => { n.style.left = r.x + 2 + 'px'; n.style.top = r.y + 2 + 'px'; n.style.width = Math.max(0, r.w - 4) + 'px'; n.style.height = Math.max(0, r.h - 4) + 'px'; n.style.opacity = 1; };
    isNew ? requestAnimationFrame(() => requestAnimationFrame(apply)) : apply();
  });
  for (const n of old.values()) { n.style.opacity = 0; setTimeout(() => n.remove(), dur(600)); }
  void hue;
}
function squarify(items, x, y, w, h) { // algoritmo "squarified treemap" (retângulos o mais quadrados possível)
  const out = [], total = items.reduce((n, i) => n + i.size, 0); if (!total) return out;
  const scale = (w * h) / total;
  let rest = items.map(i => ({ item: i, a: i.size * scale }));
  while (rest.length) {
    const short = Math.min(w, h); let row = [rest[0]], best = worst(row, short);
    for (let i = 1; i < rest.length; i++) { const nr = [...row, rest[i]], wv = worst(nr, short); if (wv > best) break; row = nr; best = wv; }
    const sum = row.reduce((n, r) => n + r.a, 0), thick = sum / short;
    let off = 0;
    for (const r of row) { const len = r.a / thick; out.push(w >= h ? { item: r.item, x, y: y + off, w: thick, h: len } : { item: r.item, x: x + off, y, w: len, h: thick }); off += len; }
    if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
    rest = rest.slice(row.length);
  }
  return out;
}
function worst(row, side) { const s = row.reduce((n, r) => n + r.a, 0), mx = Math.max(...row.map(r => r.a)), mn = Math.min(...row.map(r => r.a)); return Math.max(side * side * mx / (s * s), (s * s) / (side * side * mn)); }
function paintBig() {
  const el = $('#bigCard'); if (!el) return;
  el.replaceChildren(h('h3', {}, 'Maiores arquivos'));
  const big = ST.map?.big;
  if (!big) { el.append(h('div', { class: 'empty' }, 'Mapeie um disco ou pasta para ver os maiores arquivos.')); return; }
  el.append(h('div', { class: 'list', style: { maxHeight: '420px', overflow: 'auto' } }, ...big.slice(0, 40).map(f => {
    const row = h('div', { class: 'item' }, h('span', { class: 'pill num' }, bytes(f.size)), h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell' }, basename(f.path)), h('div', { class: 'd ell mono' }, dirname(f.path))),
      h('div', { class: 'row' }, h('button', { class: 'btn sm ghost', title: 'Mostrar na pasta', html: icon('folder', 14), onclick: () => nyx.call('file:show', f.path) }),
        h('button', { class: 'btn sm ghost', title: 'Mover para a Lixeira', html: icon('trash', 14), onclick: async () => { if (await confirmDo('Mover para a Lixeira?', h('div', {}, h('p', { class: 'mono' }, f.path), h('p', { class: 'muted' }, bytes(f.size) + ' · dá para recuperar pela Lixeira.')), 'Mover', true)) { try { await nyx.call('file:trash', f.path); row.classList.add('leave'); setTimeout(() => row.remove(), dur(450)); ST.map.big = ST.map.big.filter(x => x !== f); } catch (e) { toast('Erro', e.message); } } } })));
    return row;
  })));
}
function paintDups() {
  const el = $('#dupCard'); if (!el) return;
  el.replaceChildren(h('h3', {}, 'Arquivos duplicados', h('span', { class: 'grow' }), h('button', { class: 'btn sm', onclick: async e => { e.currentTarget.disabled = true; ST.dupBusy = true; paintDups(); try { ST.dups = await nyx.call('disk:dups', ST.home); } catch (err) { toast('Duplicados', err.message); } ST.dupBusy = false; paintDups(); } }, 'Procurar na minha pasta')));
  if (ST.dupBusy) { el.append(h('div', { class: 'prog' }, h('div', { class: 'row' }, h('span', { class: 'loader' }), h('b', {}, 'Comparando arquivos (≥ 5 MB)…')), h('div', { class: 'path mono ell', id: 'dupAt' }))); return; }
  if (!ST.dups) { el.append(h('div', { class: 'empty' }, 'Acha cópias idênticas (conferidas byte a byte) e deixa você escolher qual sobra.')); return; }
  if (!ST.dups.groups.length) { el.append(h('div', { class: 'empty' }, 'Nenhuma cópia encontrada. 👌')); return; }
  const waste = ST.dups.groups.reduce((n, g) => n + g.size * (g.paths.length - 1), 0);
  el.append(h('p', { class: 'muted', style: { marginTop: 0 } }, `${ST.dups.groups.length} grupos · ${bytes(waste)} em cópias`),
    h('div', { class: 'list', style: { maxHeight: '420px', overflow: 'auto' } }, ...ST.dups.groups.slice(0, 50).map(g => h('div', { class: 'item', style: { gridTemplateColumns: 'minmax(0,1fr)' } },
      h('div', { class: 'row' }, h('b', { class: 'ell' }, basename(g.paths[0])), h('span', { class: 'sp' }), h('span', { class: 'pill' }, `${g.paths.length}× ${bytes(g.size)}`)),
      ...g.paths.map((p, i) => { const r = h('div', { class: 'row', style: { fontSize: '12.5px' } }, h('span', { class: 'mono muted ell', style: { flex: 1 } }, p), i === 0 ? h('span', { class: 'pill ok' }, 'original') : h('button', { class: 'btn sm ghost', html: icon('trash', 13), title: 'Mover para a Lixeira', onclick: async () => { if (await confirmDo('Mover esta cópia para a Lixeira?', h('p', { class: 'mono' }, p), 'Mover', true)) { try { await nyx.call('file:trash', p); r.remove(); } catch (e) { toast('Erro', e.message); } } } })); return r; })))));
}

// ============ DESEMPENHO ============
VIEWS.perf = v => {
  const g = h('div', { class: 'grid stagger' });
  g.append(h('div', { class: 'card s8 tilt' }, h('h3', {}, 'Ao vivo', h('span', { class: 'grow' }), h('span', { class: 'pill', id: 'hcpu' }, 'CPU –'), h('span', { class: 'pill', id: 'hram' }, 'RAM –')), h('canvas', { class: 'spark', id: 'spark', style: { height: '170px' } })),
    h('div', { class: 'card s4 tilt', id: 'pInfo' }), h('div', { class: 'card s6 tilt', id: 'pStart' }), h('div', { class: 'card s6 tilt', id: 'pPlan' }), h('div', { class: 'card s12', id: 'pProcs' }),
    tipsCard('Como ter mais memória (RAM) livre', NyxTips.RAM, 'Programas que prometem “turbinar a RAM” quase nunca ajudam: o que resolve é rodar menos coisas ou instalar mais memória.'));
  v.append(g); sparkLoop();
  const p = ST.live.perf;
  paintPerf();
  if (!p || Date.now() - (ST.perfAt || 0) > 30000) loadPerf();
};
// escolher quais atalhos da área de trabalho abrem junto com o PC
async function desktopStartup() {
  const box = h('div', { class: 'list', style: { maxHeight: '52vh', overflow: 'auto' } }, h('div', { class: 'shimmer' }));
  const changed = { n: 0 };
  const m = modal({ title: 'Abrir com o PC', ic: 'power', wide: true, body: h('div', {}, h('p', { class: 'muted', style: { margin: '0 0 10px' } }, 'Ligue os apps da sua área de trabalho que devem abrir sozinhos quando o PC liga. Desligar não apaga nada.'), box), buttons: [{ label: 'Pronto', value: true, kind: 'pri' }] });
  try {
    const apps = await nyx.call('startup:desktop');
    if (!apps.length) box.replaceChildren(h('div', { class: 'empty' }, 'Nenhum atalho na área de trabalho.'));
    else box.replaceChildren(...apps.map(a => {
      const sw = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(a.on), 'aria-label': a.name });
      sw.onclick = async () => {
        const on = sw.getAttribute('aria-checked') !== 'true';
        try { await nyx.call('startup:desktopSet', a.file, on); sw.setAttribute('aria-checked', String(on)); changed.n++; toast(on ? 'Vai abrir com o Windows' : 'Não abre mais com o Windows', a.name); }
        catch (e) { toast('Erro', e.message); }
      };
      return h('div', { class: 'item', style: { gridTemplateColumns: 'minmax(0,1fr) auto' } }, h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell', translate: 'no' }, a.name), h('div', { class: 'd ell mono', title: a.file }, a.file)), sw);
    }));
  } catch (e) { box.replaceChildren(h('div', { class: 'empty' }, e.message)); }
  await m;
  if (changed.n) loadPerf();
}
async function loadPerf() { try { ST.live.perf = await nyx.call('perf:report'); ST.perfAt = Date.now(); paintPerf(); } catch (e) { toast('Desempenho', e.message); } }
function paintPerf() {
  const p = ST.live.perf, info = $('#pInfo'); if (!info) return;
  const loading = () => [h('div', { class: 'shimmer' }), h('div', { class: 'shimmer', style: { marginTop: '8px', width: '60%' } })];
  info.replaceChildren(h('h3', {}, 'Seu PC'), ...(p ? [h('div', { class: 'kv' }, h('span', {}, 'Processador'), h('span', {}, p.cpuName + (p.cores ? ` (${p.cores}n/${p.threads}t)` : ` (${p.threads} threads)`)), h('span', {}, 'Memória'), h('span', {}, bytes(p.ram)), h('span', {}, 'Sistema'), h('span', {}, p.os),
    h('span', {}, 'Ligado desde'), h('span', {}, new Date(p.boot).toLocaleString(LOC())), h('span', {}, 'Discos'), h('span', {}, p.disks.map(d => `${d.name} (${d.media ? d.media + ', ' : ''}${bytes(d.size)})`).join(' · ')))] : loading()));
  const st = $('#pStart');
  st.replaceChildren(h('h3', {}, 'Abrem com o Windows', h('span', { class: 'grow' }), p ? h('span', { class: 'pill' }, p.start.filter(s => s.on).length + ' ', 'ligados') : null,
    h('button', { class: 'btn sm', html: icon('plus', 14) + 'Da área de trabalho', title: 'Escolher apps da área de trabalho para abrir com o PC', onclick: desktopStartup })));
  if (!p) st.append(...loading());
  else st.append(h('div', { class: 'list', style: { maxHeight: '360px', overflow: 'auto' } }, ...p.start.map(s => {
    const sw = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(s.on), 'aria-label': s.name });
    sw.onclick = async () => {
      const on = sw.getAttribute('aria-checked') !== 'true';
      try {
        const r = await nyx.call('perf:startup', s.key, on);
        if (r?.admin) { if (await confirmDo('Precisa de administrador', 'Este item vale para todos os usuários. Abra o Gerenciador de Tarefas (aba Inicialização) para mudar.', 'Abrir Gerenciador')) nyx.call('open:taskmgr'); return; }
        sw.setAttribute('aria-checked', String(on)); s.on = on; toast(on ? 'Vai abrir com o Windows' : 'Não abre mais com o Windows', s.name);
      } catch (e) { toast('Erro', e.message); }
    };
    return h('div', { class: 'item' }, h('span', { class: 'pill' }, s.root === 'HKLM' ? 'todos' : 'você'), h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell' }, s.name), h('div', { class: 'd ell mono', title: s.cmd }, s.cmd)), sw);
  })));
  const pl = $('#pPlan');
  pl.replaceChildren(h('h3', {}, 'Plano de energia'));
  if (!p) pl.append(...loading());
  else {
    pl.append(h('div', { class: 'seg' }, ...[['saver', 'Economia'], ['balanced', 'Equilibrado'], ['high', 'Alto desempenho'], ['ultimate', 'Máximo']].map(([id, l]) => h('button', { class: p.planId === id ? 'on' : '', onclick: async () => { try { await nyx.call('perf:plan', id); p.planId = id; paintPerf(); toast('Plano de energia', l); } catch (e) { toast('Plano', e.message); } } }, l))),
      h('p', { class: 'muted', style: { fontSize: '12.5px' } }, 'Atual:', ` ${p.planName}. `, '“Alto desempenho” deixa o processador sempre pronto (gasta mais energia; em notebook, só na tomada).'));
    const tips = (ST.live.tips || []).filter(t => /RAM|Memória|reinic|ligado há|abrem|HDD|energia/i.test(t.title + t.detail));
    if (tips.length) pl.append(h('div', { class: 'list' }, ...tips.map(t => h('div', { class: 'item' }, h('span', { class: 'lv ' + t.level }), h('div', { style: { minWidth: 0 } }, h('div', { class: 't' }, t.title), h('div', { class: 'd' }, t.detail)), tipAction(t.action)))));
  }
  const pr = $('#pProcs');
  pr.replaceChildren(h('h3', {}, 'Quem está usando o PC', h('span', { class: 'grow' }), h('button', { class: 'btn sm', html: icon('refresh', 14) + 'Atualizar', onclick: loadPerf })));
  if (!p) { pr.append(...loading()); return; }
  const maxWs = Math.max(...p.groups.map(g => g.ws));
  const tb = h('tbody');
  for (const g of p.groups.slice(0, 25)) {
    tb.append(h('tr', {}, h('td', { title: g.title || g.name }, h('b', {}, g.name), g.ids.length > 1 ? h('span', { class: 'muted' }, ` ×${g.ids.length}`) : null),
      h('td', { class: 'num' }, h('span', { class: 'cpubar', html: `<i style="width:${Math.round(g.ws / maxWs * 100)}%"></i>` }), bytes(g.ws)),
      h('td', { class: 'num' }, g.cpu.toFixed(1) + '%'),
      h('td', { style: { textAlign: 'right' } }, g.protected ? h('span', { class: 'pill' }, 'sistema') : h('button', { class: 'btn sm ghost', onclick: async () => {
        if (!await confirmDo(`Encerrar ${g.name}?`, `Fecha ${g.ids.length} processo(s) agora. Trabalho não salvo nesse programa será perdido.`, 'Encerrar', true)) return;
        try { const n = await nyx.call('perf:kill', g.ids, g.name); toast('Encerrado', `${g.name}: ${n} processo(s)`); loadPerf(); } catch (e) { toast('Erro', e.message); }
      } }, 'Encerrar'))));
  }
  pr.append(h('table', { class: 't' }, h('colgroup', { html: '<col style="width:44%"><col style="width:26%"><col style="width:12%"><col style="width:18%">' }), h('thead', { html: '<tr><th>Programa</th><th>Memória</th><th>CPU</th><th></th></tr>' }), tb));
}

// ============ CONECTORES ============
VIEWS.connectors = v => {
  const g = h('div', { class: 'grid stagger' });
  g.append(h('div', { class: 'card s8 tilt', id: 'conList' }), h('div', { class: 'card s4 tilt', id: 'ccInfo' }));
  v.append(g); paintConnectors(); paintCcInfo();
  nyx.call('cc:info').then(i => { ST.ccInfo = i; ST.live.ccWarn = i.warn; if (ST.ccApiLogin !== i.apiLogin) { ST.ccApiLogin = i.apiLogin; paintConnectors(); } paintCcInfo(); });
};
function paintConnectors(raw) {
  const el = $('#conList'); if (!el) return;
  const c = ST.connectors;
  el.replaceChildren(h('h3', {}, 'Conectores do Claude', h('span', { class: 'grow' }), h('button', { class: 'btn sm', html: icon('refresh', 14) + 'Sincronizar', onclick: async e => { const b = e.currentTarget; b.disabled = true; b.innerHTML = '<span class="loader"></span> Sincronizando…'; try { const r = await nyx.call('connectors:refresh'); ST.connectors = r; ST.ccApiLogin = r.apiLogin; paintConnectors(r.raw); } catch (err) { toast('Conectores', err.message); b.disabled = false; } } })),
    h('p', { class: 'muted', style: { marginTop: 0 } }, 'O Nyx usa os conectores e servidores MCP que o seu Claude Code enxerga. Quando você conversa pelo Claude Code (ou usa ele como cérebro do Nyx), esses conectores ficam disponíveis automaticamente.'));
  if (ST.ccApiLogin) el.append(h('div', { class: 'banner', style: { margin: '0 0 12px' } }, h('span', { html: icon('plug', 16) }), h('div', {},
    h('div', {}, 'Os conectores da sua conta do claude.ai (Gmail, Drive, Slides…) não aparecem aqui porque o seu Claude Code entra com uma chave ou proxy, e não com a conta do claude.ai. Eles funcionam no app Claude: use a aba Claude Cowork para tarefas com eles.'),
    h('button', { class: 'btn sm', style: { marginTop: '8px' }, onclick: () => { ST.chatTab = 'cowork'; go('chat'); } }, 'Usar no Claude Cowork'))));
  if (!c.list.length) el.append(h('div', { class: 'empty' }, h('span', { html: icon('plug', 30) }), 'Nenhum conector encontrado ainda. Toque em Sincronizar, ou converse uma vez pelo Claude Code.'));
  else el.append(h('div', { class: 'list' }, ...c.list.map(x => h('div', { class: 'item' }, h('span', { class: 'lv ' + (/connected|conectad|✓|ok/i.test(x.status) ? 'ok' : /fail|erro|✗|needs/i.test(x.status) ? 'bad' : 'info') }), h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell' }, x.name), h('div', { class: 'd ell mono' }, x.target || '')), h('span', { class: 'pill' }, x.status)))),
    h('p', { class: 'muted', style: { fontSize: '12px' } }, `Fonte: ${c.from || '—'} · ${c.at ? ago(c.at) : ''}`));
  el.append(h('div', { class: 'row wrap', style: { marginTop: '10px' } }, h('button', { class: 'btn', onclick: () => nyx.call('open:url', 'https://claude.ai/settings/connectors') }, 'Gerenciar conectores no claude.ai'), h('button', { class: 'btn ghost', onclick: () => nyx.call('open:url', 'https://code.claude.com/docs/en/mcp') }, 'Como adicionar servidores MCP')));
  if (raw) el.append(h('details', { style: { marginTop: '10px' } }, h('summary', { class: 'muted' }, 'Saída do claude mcp list'), h('pre', { class: 'mono', style: { whiteSpace: 'pre-wrap', fontSize: '12px' } }, raw)));
}
function paintCcInfo() {
  const el = $('#ccInfo'); if (!el) return;
  const i = ST.ccInfo;
  el.replaceChildren(h('h3', {}, 'Claude Code'));
  if (!i) { el.append(h('div', { class: 'shimmer' })); return; }
  el.append(h('div', { class: 'kv' }, h('span', {}, 'Status'), h('span', {}, i.exe ? '✓ instalado' : '✗ não encontrado'), h('span', {}, 'Versão'), h('span', {}, i.version || '—'), h('span', {}, 'Programa'), h('span', { class: 'mono' }, i.exe || '—'), h('span', {}, 'Permissão'), h('span', {}, modeName(S.claude.permissionMode))));
  if (i.warn) el.append(h('div', { class: 'banner', style: { marginTop: '12px' } }, i.warn));
  if (!i.exe) el.append(h('p', { class: 'muted' }, 'Instale pelo PowerShell: irm https://claude.ai/install.ps1 | iex'));
  el.append(h('button', { class: 'btn sm', style: { marginTop: '12px' }, onclick: () => go('settings:claude') }, 'Ajustes do Claude Code'));
}

// ============ AJUSTES ============
const SECTIONS = [['help', 'Como usar', 'help'], ['look', 'Aparência', 'eye'], ['island', 'Ilha dinâmica', 'spark'], ['mascot', 'Mascote', 'ghost'], ['ai', 'Inteligência', 'chat'], ['claude', 'Claude Code', 'terminal'], ['perms', 'Permissões', 'shield'], ['logins', 'Senhas e logins', 'lock'], ['voice', 'Voz', 'mic'], ['keys', 'Atalhos', 'keyboard'], ['weather', 'Clima', 'cloud'], ['system', 'Sistema', 'cpu'], ['updates', 'Atualizações', 'download'], ['errors', 'Erros', 'alert'], ['data', 'Dados e privacidade', 'eyeoff']];
VIEWS.settings = v => {
  const sub = SECTIONS.some(s => s[0] === ST.sub) ? ST.sub : 'look';
  const nav = h('div', { class: 'snav' }, ...SECTIONS.map(([id, l, ic]) => h('button', { class: id === sub ? 'on' : '', onclick: () => go('settings:' + id), html: (id === 'weather' && ST.live.weather?.current ? wxIcon(ST.live.weather.current.weather_code, !!ST.live.weather.current.is_day, 18) : icon(ic, 16)) + esc(l) + (id === 'updates' && ST.live.update ? ' <span class="pill ok" style="margin-left:auto">nova</span>' : '') })));
  const body = h('div', { class: 'sec stagger' });
  v.append(h('div', { class: 'settings' }, nav, h('div', {}, h('div', { class: 'row', style: { marginBottom: '10px' } }, h('h2', { style: { margin: 0, fontSize: '18px' } }, SECTIONS.find(s => s[0] === sub)[1]), h('span', { class: 'saved', id: 'savedFlag', html: icon('check', 13) + ' salvo' })), body)));
  SET_VIEWS[sub](body);
};
const opt = (title, desc, control, col) => h('div', { class: 'opt' + (col ? ' col' : '') }, h('div', { class: 'l' }, h('b', {}, title), desc ? h('span', {}, desc) : null), h('div', { class: 'c' }, control));
const get = key => key.split('.').reduce((o, k) => o?.[k], S);
function sw(key, after) { const b = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!get(key)) }); b.onclick = async () => { const on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(on)); try { await set(key, on); after?.(on); } catch { b.setAttribute('aria-checked', String(!on)); } }; return b; }
const LANG_OPTS = [['pt', 'Português'], ['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano']];
const HANA = ['hana', 'Hana ✿ fofa (anime)'];
const VOICE_OF = { pt: [['jeff', 'Jeff'], ['faber', 'Faber'], ['cadu', 'Cadu'], HANA], en: [['ryan', 'Ryan'], HANA], es: [['davefx', 'Dave'], HANA], fr: [['tom', 'Tom'], HANA], de: [['thorsten', 'Thorsten'], HANA], it: [['paola', 'Paola'], HANA] };
// aviso quando a voz escolhida não fala o idioma: o Nyx fica mudo
function voiceWarn() {
  const el = h('p', { class: 'ai-note warn-note', role: 'status', style: { display: 'none' } }, h('b', {}, '⚠ '), 'Esta língua não tem suporte para a voz escolhida. O Nyx vai ficar mudo.');
  NyxVoice.supports(S.lang, S.voice.ttsEngine).then(ok => { el.style.display = ok ? 'none' : ''; });
  return el;
}
const MASCOT_OPTS = {
  kind: [['ghost', 'Fantasma'], ['robot', 'Robô'], ['cat', 'Gato'], ['blob', 'Gotinha'], ['bunny', 'Coelho'], ['bear', 'Urso'], ['alien', 'Alienígena'], ['jelly', 'Água-viva'], ['wraith', 'Sombra ☠'], ['picture', 'Imagem animada ✿']],
  face: [['smile', 'Sorriso'], ['grin', 'Sorrisão'], ['cat', 'Gatinho ω'], ['calm', 'Tranquilo'], ['tongue', 'Língua de fora'], ['kawaii', 'Fofo'], ['wow', 'Surpreso']],
  eyes: [['round', 'Redondos'], ['happy', 'Felizes ^ ^'], ['big', 'Grandes e brilhantes'], ['sleepy', 'Sonolentos'], ['star', 'Estrelinhas']],
  texture: [['matte', 'Fosco'], ['chrome', 'Cromado'], ['plastic', 'Plástico brilhante'], ['pearl', 'Perolado'], ['glass', 'Vidro'], ['velvet', 'Veludo'], ['holo', 'Holográfico'], ['gold', 'Ouro']],
  hat: [['none', 'Nenhum'], ['crown', 'Coroa'], ['tophat', 'Cartola'], ['halo', 'Auréola'], ['headphones', 'Fones'], ['bow', 'Laço'], ['party', 'Chapéu de festa'], ['glasses', 'Óculos'], ['flower', 'Flor']],
};
const wrapSeg = (key, options) => { const el = seg(key, options); el.style.flexWrap = 'wrap'; el.style.height = 'auto'; return el; };
// prévia ao vivo: o mascote como está agora, passando pelas reações (ao mudar algo, a tela recarrega e a prévia acompanha)
function mascotPreview() {
  // quadro quadrado e centralizado: numa tela larga e baixa a câmera mostrava só o alto da cabeça (o rosto ficava fora)
  const stage = h('div', { style: { height: '260px', position: 'relative', borderRadius: '16px', overflow: 'hidden', display: 'grid', placeItems: 'center', background: 'radial-gradient(circle at 50% 45%, rgba(120,150,255,.2), transparent 65%)' } }, h('canvas', { style: { width: '260px', height: '260px' } }));
  const label = h('span', { class: 'pill', style: { position: 'absolute', left: '12px', bottom: '12px' } }, '');
  stage.append(label);
  requestAnimationFrame(() => {
    const n3 = Nyx3D.create(stage.firstChild, { accent: accentOf(S), tint: S.mascot.color, kind: S.mascot.kind, look: S.mascot });
    ST.view3d.push(n3);
    const moods = [['idle', 'Parado'], ['done', 'Feliz'], ['talking', 'Falando'], ['listening', 'Ouvindo'], ['sleep', 'Dormindo']];
    let i = 0; const step = () => { if (!stage.isConnected) return; const [m, l] = moods[i++ % moods.length]; n3.setMood(m); label.textContent = NyxI18n.tr(l, S.lang); setTimeout(step, 2600); };
    step();
    stage.addEventListener('mousemove', e => { const r = stage.getBoundingClientRect(); n3.look((e.clientX - r.left - r.width / 2) / 200, -(e.clientY - r.top - r.height / 2) / 150); });
  });
  const surprise = h('button', { class: 'btn', html: icon('spark', 15) + 'Surpreenda-me', onclick: async () => {
    const pick = a => a[Math.floor(Math.random() * a.length)][0];
    const colors = ['#d8e6ff', '#ffffff', '#9fc0ff', '#c9b8ff', '#ffd9a8', '#b8ffe0', '#ffb3c1'];
    try { await nyx.call('settings:many', [['mascot.texture', pick(MASCOT_OPTS.texture)], ['mascot.color', colors[Math.floor(Math.random() * colors.length)]], ['mascot.blush', Math.random() < 0.5], ['mascot.hat', pick(MASCOT_OPTS.hat)],
      ['mascot.eyes', pick(MASCOT_OPTS.eyes)], ['mascot.face', pick(MASCOT_OPTS.face)], ['mascot.kind', pick(MASCOT_OPTS.kind)]]); } catch (e) { toast('Não salvei', e.message); }
  } });
  return h('div', { class: 'sec', style: { display: 'grid', gap: '10px' } }, stage, h('div', { class: 'row' }, h('span', { class: 'muted' }, 'Passe o mouse para ele olhar. Cada mudança aparece aqui na hora.'), h('span', { class: 'sp' }), surprise));
}
function seg(key, options, after) {
  const el = h('div', { class: 'seg' });
  for (const [val, label] of options) el.append(h('button', { class: get(key) === val ? 'on' : '', onclick: async e => { const b = e.currentTarget; try { await set(key, val); $$('button', el).forEach(x => x.classList.toggle('on', x === b)); after?.(val); } catch {} } }, label));
  return el;
}
function range(key, min, max, step, fmt) {
  const out = h('span', { class: 'num muted', style: { minWidth: '46px', textAlign: 'right' } }, fmt(get(key)));
  const r = h('input', { type: 'range', min, max, step, value: get(key), style: { width: '220px' }, 'aria-label': key });
  const paint = () => r.style.setProperty('--p', ((r.value - min) / (max - min) * 100) + '%');
  paint();
  let t = null;
  r.oninput = () => { paint(); out.textContent = fmt(+r.value); clearTimeout(t); t = setTimeout(() => set(key, +r.value), 120); };
  return h('div', { class: 'row' }, r, out);
}
function colorPick(key, palette) {
  const el = h('div', { class: 'swatches' });
  const hex = h('input', { class: 'field mono', value: get(key), maxlength: 7, style: { width: '100px' }, 'aria-label': 'Cor em hexadecimal' });
  const mark = () => $$('.sw', el).forEach(b => b.classList.toggle('on', !!b.dataset.c && b.dataset.c.toLowerCase() === get(key).toLowerCase()));
  for (const c of palette) el.append(h('button', { class: 'sw', 'data-c': c, style: { background: c }, title: c, 'aria-label': 'Cor ' + c, onclick: async () => { await set(key, c); hex.value = c; free.style.setProperty('--c', c); mark(); } }));
  // qualquer cor, sem digitar: abre o seletor (tom/brilho + matiz)
  const free = h('button', { class: 'sw free', title: 'Escolher qualquer cor', 'aria-label': 'Escolher qualquer cor', 'aria-expanded': 'false' });
  free.style.setProperty('--c', get(key));
  free.onclick = e => { e.stopPropagation(); openPicker(free, get(key), async (c, final) => { hex.value = c; free.style.setProperty('--c', c); if (final) { await set(key, c, true); flashSaved(); mark(); } else setLive(key, c); }); };
  hex.onchange = async () => { const v = hex.value.trim(); if (/^#[0-9a-f]{6}$/i.test(v)) { await set(key, v); free.style.setProperty('--c', v); mark(); } else { toast('Cor inválida', 'Use o formato #3366ff'); hex.value = get(key); } };
  el.append(free, hex); mark();
  return el;
}
// durante o arraste, salva no máximo ~8x por segundo (a cor já muda ao vivo no painel, na ilha e no fantasma)
let liveT = 0, liveNext = null;
function setLive(key, c) {
  if (key === 'theme.accent') { document.documentElement.style.setProperty('--acc', c); }
  liveNext = [key, c];
  if (liveT) return;
  liveT = setTimeout(() => { liveT = 0; const [k, v] = liveNext; set(k, v, true).catch(() => {}); }, 120);
}
const hsv2hex = (h, s, v) => { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return '#' + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
function hex2hsv(hx) {
  const n = parseInt(hx.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  const hh = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hh * 60, mx ? d / mx : 0, mx];
}
function openPicker(anchor, start, onPick) {
  $$('.cpick').forEach(x => x._close());
  let [H, Sa, V] = hex2hsv(start);
  const sv = h('div', { class: 'cp-sv', role: 'slider', 'aria-label': 'Tom e brilho', tabindex: 0 }, h('i', { class: 'cp-knob' }));
  const hue = h('div', { class: 'cp-hue', role: 'slider', 'aria-label': 'Matiz', tabindex: 0 }, h('i', { class: 'cp-knob' }));
  const prev = h('span', { class: 'cp-prev' }), code = h('span', { class: 'mono muted' });
  const box = h('div', { class: 'cpick', role: 'dialog', 'aria-label': 'Escolher cor' }, sv, hue, h('div', { class: 'row' }, prev, code, h('span', { class: 'sp' }), h('button', { class: 'btn sm pri', onclick: () => close(true) }, 'Pronto')));
  const paint = final => {
    const c = hsv2hex(H, Sa, V);
    sv.style.background = `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${H} 100% 50%))`;
    sv.firstChild.style.left = Sa * 100 + '%'; sv.firstChild.style.top = (1 - V) * 100 + '%'; sv.firstChild.style.background = c;
    hue.firstChild.style.left = H / 360 * 100 + '%'; hue.firstChild.style.background = `hsl(${H} 100% 50%)`;
    prev.style.background = c; code.textContent = c;
    onPick(c, final);
  };
  const drag = (area, fn) => {
    area.addEventListener('pointerdown', e => {
      area.setPointerCapture(e.pointerId); area.classList.add('drag');
      const mv = ev => { const r = area.getBoundingClientRect(); fn(clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1)); paint(false); };
      const up = () => { area.removeEventListener('pointermove', mv); area.removeEventListener('pointerup', up); area.classList.remove('drag'); paint(true); };
      area.addEventListener('pointermove', mv); area.addEventListener('pointerup', up); mv(e);
    });
  };
  drag(sv, (x, y) => { Sa = x; V = 1 - y; });
  drag(hue, x => { H = Math.min(359.9, x * 360); });
  // teclado: setas mexem a cor
  sv.onkeydown = e => { const d = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, .02], ArrowDown: [0, -.02] }[e.key]; if (d) { e.preventDefault(); Sa = clamp(Sa + d[0], 0, 1); V = clamp(V + d[1], 0, 1); paint(true); } };
  hue.onkeydown = e => { const d = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (d) { e.preventDefault(); H = (H + d + 360) % 360; paint(true); } };
  const outside = e => { if (!box.contains(e.target) && e.target !== anchor) close(true); };
  const key = e => { if (e.key === 'Escape') close(true); };
  function close() { removeEventListener('pointerdown', outside, true); removeEventListener('keydown', key); anchor.setAttribute('aria-expanded', 'false'); box.classList.add('out'); setTimeout(() => box.remove(), dur(220)); }
  box._close = close;
  anchor.setAttribute('aria-expanded', 'true');
  document.body.append(box);
  const r = anchor.getBoundingClientRect(), bw = 260, bh = 250;
  box.style.left = clamp(r.left + r.width / 2 - bw / 2, 10, innerWidth - bw - 10) + 'px';
  box.style.top = (r.bottom + 10 + bh > innerHeight ? r.top - bh - 10 : r.bottom + 10) + 'px';
  addEventListener('pointerdown', outside, true); addEventListener('keydown', key);
  paint(false); sv.focus();
}
function textField(key, ph, { area, mono } = {}) {
  const f = h(area ? 'textarea' : 'input', { class: 'field' + (mono ? ' mono' : ''), value: area ? null : get(key), placeholder: ph || '', rows: area ? 3 : null, maxlength: area ? 2000 : 400 });
  if (area) f.value = get(key);
  f.onchange = () => set(key, f.value.trim());
  return f;
}
// Mascote de imagem: galeria das imagens importadas, importar nova, modo (recortada, oval, original) e personalidade
let picBusy = false, picDrop = null; // picDrop: importador da galeria aberta (arrastar e colar só valem quando ela está na tela)
async function importPicture(f) {
  if (picBusy) return; picBusy = true;
  try {
    f ||= await nyx.call('mascot:pick'); if (!f) return;
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Não consegui abrir essa imagem.')); i.src = f.url; });
    const k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    toast('Mascote', 'Recortando o fundo…');
    const cut = await smartCut(c);
    const r = await nyx.call('mascot:save', { name: f.name, orig: c.toDataURL('image/png'), cut: cut.ok ? cut.canvas.toDataURL('image/png') : null, mode: cut.ok ? 'cut' : 'oval' });
    // o editor abre ANTES de trocar o mascote: trocar a imagem recarrega o painel e fecharia o editor
    try { await cutEditor(r.id); } catch (e) { toast('Mascote', e.message); }
    const mode = (await nyx.call('mascot:list')).find(x => x.id === r.id)?.mode || r.mode;
    await nyx.call('settings:many', [['mascot.kind', 'picture'], ['mascot.image', r.id], ['mascot.imageMode', mode]]);
    return cut.ok;
  } finally { picBusy = false; }
}
// imagem arrastada ou colada → mesmo caminho do seletor de arquivo (tipo e tamanho conferidos aqui e de novo no processo principal)
function fileToPicture(file) {
  return new Promise((res, rej) => {
    if (!file || !/^image\/(png|jpeg|webp|gif|bmp)$/.test(file.type)) return rej(new Error('Isso não parece uma imagem (PNG, JPG, WebP, GIF ou BMP).'));
    if (file.size > 15e6) return rej(new Error('A imagem é grande demais (máximo 15 MB).'));
    const r = new FileReader(); r.onerror = () => rej(new Error('Não consegui ler a imagem.')); r.onload = () => res({ name: String(file.name || 'Imagem colada').replace(/\.[a-z0-9]+$/i, '').slice(0, 40) || 'Imagem', url: r.result }); r.readAsDataURL(file);
  });
}
const picLive = () => picDrop && picDrop.isConnected;
window.addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); if (picLive()) picDrop.classList.add('drop'); } });
window.addEventListener('dragleave', e => { if (picLive() && !e.relatedTarget) picDrop.classList.remove('drop'); });
window.addEventListener('drop', async e => {
  if (e.defaultPrevented || !e.dataTransfer?.files.length) return; e.preventDefault(); // fora do chat e da galeria: não deixa o Chromium abrir o arquivo na janela
  if (!picLive()) return; picDrop.classList.remove('drop');
  try { await importPicture(await fileToPicture(e.dataTransfer.files[0])); } catch (err) { toast('Mascote', err.message); }
});
window.addEventListener('paste', async e => {
  const it = [...(e.clipboardData?.items || [])].find(x => x.kind === 'file' && x.type.startsWith('image/')); if (!it || !picLive()) return;
  e.preventDefault(); try { await importPicture(await fileToPicture(it.getAsFile())); } catch (err) { toast('Mascote', err.message); }
});
function pictureCard() {
  const grid = h('div', { class: 'picgrid' }), box = h('div', { class: 'card dropzone', style: { gridColumn: '1 / -1', minWidth: 0, display: 'grid', gap: '12px', padding: '14px' } }); // linha inteira: o .card padrão ocupa 4 colunas e numa área de 1 coluna isso espremia tudo
  const paint = async () => {
    const list = await nyx.call('mascot:list'), cur = S.mascot.image;
    grid.replaceChildren(...(list.length ? list.map(x => h('div', { class: 'pic' + (x.id === cur ? ' on' : '') },
      h('button', { class: 'thumb', 'aria-label': x.name, onclick: () => nyx.call('settings:many', [['mascot.image', x.id], ['mascot.imageMode', x.mode]]).catch(e => toast('Mascote', e.message)) }, h('img', { src: x.thumb, alt: '' })),
      h('span', { class: 'ell', translate: 'no', style: { maxWidth: '100%', fontSize: '12px' } }, x.name),
      h('button', { class: 'btn sm ghost', 'aria-label': 'Apagar', html: icon('trash', 13), onclick: async () => { await nyx.call('mascot:remove', x.id); paint(); } })))
      : [h('div', { class: 'muted' }, 'Nenhuma imagem ainda. Escolha uma abaixo.')]));
  };
  picDrop = box; paint();
  const modeSeg = h('div', { class: 'seg' }, ...[['cut', 'Recortada'], ['oval', 'Oval esfumada'], ['full', 'Original']].map(([m, l]) => {
    const b = h('button', { class: S.mascot.imageMode === m ? 'on' : '' }, l);
    b.onclick = async () => { try { if (S.mascot.image) await nyx.call('mascot:mode', S.mascot.image, m); await set('mascot.imageMode', m); } catch (e) { toast('Mascote', e.message); } };
    return b; }));
  const edt = h('button', { class: 'btn', html: icon('edit', 15) + 'Editar recorte…' });
  edt.onclick = async () => { if (!S.mascot.image) return toast('Mascote', 'Escolha uma imagem na galeria primeiro.'); edt.disabled = true; try { await cutEditor(S.mascot.image); paint(); } catch (e) { toast('Mascote', e.message); } edt.disabled = false; };
  const imp = h('button', { class: 'btn pri', html: icon('plus', 15) + 'Escolher imagem…' });
  imp.onclick = async () => { imp.disabled = true; try { const ok = await importPicture(); if (ok === false) toast('Imagem importada', 'O fundo não deu para recortar sozinho: usei a moldura oval.'); } catch (e) { toast('Mascote', e.message); } imp.disabled = false; };
  box.append(h('h3', { style: { margin: 0 } }, 'Imagem do mascote'), grid,
    h('p', { class: 'muted', style: { margin: 0, fontSize: '12.5px' } }, 'Qualquer imagem (PNG, JPG, WebP…) vira um mascote animado: respira, o cabelo balança, ela olha para o mouse, pula, gira e reage. Escolha um arquivo, arraste a imagem para este cartão ou cole com Ctrl+V. O fundo é recortado por uma IA que roda no seu PC, e as imagens ficam só nele.'),
    h('div', { class: 'row wrap' }, imp, edt), h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, 'Mostrar'), modeSeg),
    h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, 'Personalidade'), seg('mascot.persona', [['tsun', 'Tsundere'], ['cute', 'Fofinha'], ['dark', 'Sombria']])));
  return box;
}
// Falas próprias: o que o mascote diz em cada situação (em branco = as falas da personalidade)
const PERSONA_FIELDS = [['greeting', 'Ao clicar nele'], ['pet', 'Carinho'], ['tickle', 'Cócegas (rodinha do mouse)'], ['throw', 'Ao ser jogado'], ['land', 'Ao pousar'], ['trick', 'Depois de um truque'], ['music', 'Com música tocando'], ['sleep', 'Indo dormir'], ['wake', 'Acordando'], ['joke', 'Piadas'], ['idle', 'Falas soltas, de vez em quando']];
function personaCard() {
  const box = h('div', { class: 'sec', style: { gap: '10px', marginTop: '10px' } });
  nyx.call('persona:get').then(cur => {
    const fields = PERSONA_FIELDS.map(([k, label]) => { const a = h('textarea', { class: 'field', rows: 2, maxlength: 4800, placeholder: 'Uma fala por linha', 'aria-label': label }); a.value = (cur[k] || []).join('\n'); return { k, label, a }; });
    const save = async msg => { try { const saved = await nyx.call('persona:save', Object.fromEntries(fields.map(f => [f.k, f.a.value.split('\n')]))); fields.forEach(f => { f.a.value = (saved[f.k] || []).join('\n'); }); toast('Mascote', msg); } catch (e) { toast('Mascote', e.message); } };
    box.append(...fields.map(f => h('label', { class: 'sec', style: { gap: '4px' } }, h('span', { class: 'muted' }, f.label), f.a)),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn pri', onclick: () => save('Falas salvas.') }, 'Salvar falas'),
        h('button', { class: 'btn ghost', onclick: async () => { if (await confirmDo('Apagar as suas falas?', 'O mascote volta a usar as falas da personalidade.', 'Apagar', true)) { fields.forEach(f => { f.a.value = ''; }); save('Voltei às falas originais.'); } } }, 'Limpar tudo')));
  });
  return opt('Falas próprias', 'Escreva o que o mascote diz em cada situação, uma fala por linha (até 30 por caixa). Onde ficar em branco, valem as falas da personalidade.', h('details', { style: { width: '100%' } }, h('summary', { class: 'btn', style: { width: 'fit-content' } }, 'Editar falas'), box), true);
}
// Ajustes → Erros: cada falha explicada, com o conserto ao lado
function errorFixes(kind, repaint) {
  const b = (label, fn) => h('button', { class: 'btn sm', onclick: async e => { const el = e.currentTarget; el.disabled = true; try { await fn(); } catch (err) { toast('Erro', err.message); } el.disabled = false; } }, label);
  const out = [];
  if (kind.fix === 'ai') out.push(b('Abrir Inteligência', () => go('settings:ai')));
  if (kind.fix === 'perms') out.push(b('Abrir permissões', () => go('settings:perms')));
  if (kind.fix === 'login') out.push(b('Entrar no Claude', () => nyx.call('errors:login')));
  if (kind.fix === 'install-cc') out.push(b('Como instalar', () => nyx.call('open:url', 'https://code.claude.com/docs/en/setup')));
  if (kind.fix === 'newchat') out.push(b('Nova conversa', async () => { await nyx.call('chat:clear', 'nyx'); toast('Conversa', 'Comecei uma conversa nova.'); }));
  if (['ai', 'diagnose'].includes(kind.fix) && S.ai.provider !== 'claude-code') out.push(b('Usar o Claude Code', async () => { if (await confirmDo('Trocar a IA?', 'Suas próximas conversas passam a ser respondidas pelo Claude Code, na sua conta.', 'Trocar')) { await set('ai.provider', 'claude-code'); repaint(); } }));
  return out;
}
const SET_VIEWS = {
  errors(b) {
    const report = h('div', { class: 'list' }), log = h('div', { class: 'list' });
    const paint = async () => {
      const list = await nyx.call('errors:list');
      log.replaceChildren(...(list.length ? list.map(e => {
        const k = NyxErrors.explain(e.detail);
        return h('div', { class: 'item', style: { gridTemplateColumns: 'minmax(0,1fr)', gap: '6px' } },
          h('div', { class: 'row wrap' }, h('span', { class: 'pill' }, e.where), h('b', {}, k.title), h('span', { class: 'sp' }), h('span', { class: 'muted', translate: 'no', style: { fontSize: '12px' } }, new Date(e.at).toLocaleString(LOC()) + (e.n > 1 ? ' · ×' + e.n : ''))),
          h('div', { class: 'd' }, k.what),
          h('div', { class: 'mono muted', translate: 'no', style: { fontSize: '11.5px', overflowWrap: 'anywhere' } }, e.detail),
          h('div', { class: 'row wrap' }, ...errorFixes(k, paint)));
      }) : [h('div', { class: 'empty' }, 'Nenhum erro por aqui. 👌')]));
    };
    const test = h('button', { class: 'btn pri' }, 'Testar agora');
    test.onclick = async () => {
      test.disabled = true; report.replaceChildren(h('div', { class: 'shimmer' }));
      try {
        report.replaceChildren(...(await nyx.call('errors:diagnose')).map(r => {
          const k = r.ok ? null : NyxErrors.explain(r.detail);
          return h('div', { class: 'item' }, h('span', { class: 'pill ' + (r.ok ? 'ok' : '') }, r.ok ? '✓' : '✕'), h('div', { style: { minWidth: 0 } }, h('div', { class: 't' }, r.title), h('div', { class: 'd' }, r.ok ? r.detail : k.what), r.ok ? null : h('div', { class: 'mono muted', translate: 'no', style: { fontSize: '11.5px', overflowWrap: 'anywhere' } }, r.detail)), h('div', { class: 'row wrap' }, ...(r.ok ? [] : errorFixes(k, paint))));
        }));
      } catch (e) { report.replaceChildren(h('div', { class: 'empty' }, e.message)); }
      test.disabled = false;
    };
    b.append(opt('Ver o que está errado', 'Testa a internet e a IA escolhida e mostra o que falhou.', test), report,
      opt('Erros recentes', 'Os últimos erros das conversas e das outras telas, do mais novo ao mais antigo.', h('button', { class: 'btn ghost', onclick: async () => { await nyx.call('errors:clear'); paint(); } }, 'Limpar lista')), log);
    paint(); const off = nyx.on('errors', () => { if (log.isConnected) paint(); else off(); });
  },
  look(b) {
    const langSeg = seg('lang', LANG_OPTS);
    langSeg.setAttribute('translate', 'no'); // nomes das línguas sempre na própria língua
    b.append(
      opt('Idioma do Nyx', 'Muda a interface, as respostas da IA e a voz.', h('div', { class: 'sec' }, langSeg, voiceWarn()), true),
      opt('Cor de destaque', 'Usada em botões, brilhos, no 3D e na ilha.', colorPick('theme.accent', ['#4c8dff', '#2f6bff', '#00b4ff', '#22d3ee', '#7c5cff', '#a855f7', '#e2e8f0', '#3ddc84', '#ff6b6b', '#ffb547']), true),
      opt('Fundo', 'Tons escuros: escolha o que preferir.', seg('theme.base', [['midnight', 'Meia-noite'], ['black', 'Preto'], ['navy', 'Azul profundo'], ['graphite', 'Grafite'], ['shadow', 'Cinza morto']])),
      opt('Vidro (acrílico do Windows)', 'Deixa o painel translúcido sobre a área de trabalho.', sw('theme.glass')),
      opt('Desfoque nos cartões', 'Desligue se o PC for mais fraco.', sw('theme.blur')),
      opt('Partículas no fundo', 'Estrelinhas animadas atrás do painel.', sw('theme.particles')),
      opt('Fonte', null, seg('theme.font', [['segoe', 'Segoe'], ['bahnschrift', 'Bahnschrift'], ['trebuchet', 'Trebuchet'], ['serif', 'Georgia'], ['mono', 'Cascadia']])),
      opt('Tamanho do texto', null, range('theme.scale', 0.85, 1.25, 0.05, v => Math.round(v * 100) + '%')),
      opt('Arredondamento', null, range('theme.radius', 4, 32, 1, v => v + ' px')),
      opt('Velocidade das animações', '0 desliga as animações; 1 é o normal.', range('theme.motion', 0, 2, 0.1, v => v === 0 ? 'off' : v.toFixed(1) + '×')));
  },
  island(b) {
    b.append(opt('Mostrar a ilha', 'A pílula na borda da tela.', sw('island.enabled')),
      opt('Posição', 'Em cima ou embaixo (acima da barra de tarefas), à esquerda, no meio ou à direita.', wrapSeg('island.pos', [['top-left', 'Em cima, à esquerda'], ['top', 'Em cima, no meio'], ['top-right', 'Em cima, à direita'], ['bottom-left', 'Embaixo, à esquerda'], ['bottom', 'Embaixo, no meio'], ['bottom-right', 'Embaixo, à direita']]), true),
      opt('Esconder em tela cheia', 'Some durante jogos, vídeos e apresentações.', sw('island.hideFullscreen')),
      opt('Relógio 24 horas', null, sw('island.clock24')), opt('Mostrar segundos', null, sw('island.seconds')),
      opt('Clima na pílula', null, sw('island.weather')), opt('Música na pílula', null, sw('island.music')), opt('CPU e memória ao expandir', null, sw('island.stats')),
      opt('Distância da borda', null, range('island.y', 0, 60, 1, v => v + ' px')));
  },
  mascot(b) {
    b.append(opt('Mostrar o fantasma', 'O corpo 3D do Nyx na área de trabalho. Dica: arraste para mudar de lugar; clique para conversar; clique direito abre isto aqui.', sw('mascot.enabled')),
      mascotPreview(),
      opt('Qual mascote', 'Todos em 3D e com a mesma voz. A Sombra ☠ é o ranzinza: tem rosto próprio (olhos bravos), reage com raiva e deixa o Nyx todo em preto e cinza.', wrapSeg('mascot.kind', MASCOT_OPTS.kind), true),
      ...(S.mascot.kind === 'picture' ? [pictureCard()] : []),
      opt('Expressão', 'O jeito da boca. Ele ainda reage sozinho: fica feliz ao terminar, abre a boca ao ouvir e fala mexendo a boca.', wrapSeg('mascot.face', MASCOT_OPTS.face), true),
      opt('Textura', 'O material do corpo: fosco como um bonequinho, cromado, vidro, veludo…', wrapSeg('mascot.texture', MASCOT_OPTS.texture), true),
      opt('Olhos', null, wrapSeg('mascot.eyes', MASCOT_OPTS.eyes), true),
      opt('Acessório', null, wrapSeg('mascot.hat', MASCOT_OPTS.hat), true),
      opt('Bochechas rosadas', null, sw('mascot.blush')),
      opt('Cor', 'A cor do corpo (na textura Ouro, o dourado vem da própria textura).', colorPick('mascot.color', ['#d8e6ff', '#ffffff', '#9fc0ff', '#7aa7ff', '#c9b8ff', '#ffd9a8', '#b8ffe0', '#ffb3c1']), true),
      opt('Tamanho', null, range('mascot.size', 0.6, 1.8, 0.05, v => Math.round(v * 100) + '%')),
      personaCard(),
      opt('Balões de fala', 'Dicas do seu dia (alarme, lembretes, tarefas, clima), avisos e respostas em balões.', sw('mascot.talk')),
      opt('Palavrões da Sombra', 'A Sombra solta uns palavrões quando está irritada (só ela). Desligue se preferir.', sw('mascot.swear')),
      opt('Truques e brincadeiras', 'Pula, gira, acena e dança com música. Passe o mouse de um lado para o outro em cima dele para fazer carinho, use a rodinha para cócegas e arremesse arrastando rápido.', sw('mascot.tricks')),
      opt('Falar em voz alta', 'Lê as respostas em voz alta (escolha a voz em Ajustes → Voz).', sw('mascot.tts')),
      opt('Passear pela tela', null, sw('mascot.wander')), opt('Olhar para o mouse', null, sw('mascot.followMouse')), opt('Dormir de madrugada', 'Também cochila quando você fica longe do PC.', sw('mascot.sleepAtNight')));
  },
  ai(b) {
    const provs = h('div', { class: 'provs' });
    const keyBox = h('div', { class: 'sec' });
    const paintProv = () => {
      provs.replaceChildren(...Object.entries(S.providers).map(([id, p]) => h('button', { class: 'prov' + (S.ai.provider === id ? ' on' : ''), onclick: async () => { await set('ai.provider', id); await set('ai.model', '', true); paintProv(); } },
        h('b', {}, p.name), h('span', {}, id === 'claude-code' ? 'Sem chave · usa sua conta' : id === 'custom' ? (S.ai.customUrl ? S.ai.customUrl.replace(/^https?:\/\//, '').slice(0, 28) : 'Qualquer API compatível') : !p.key ? 'Local · sem chave' : S.secrets[id] ? 'Chave salva ' + S.secrets[id] : 'Precisa de chave'))));
      paintKey();
    };
    // respostas instantâneas: a conversa simples vai a um serviço rápido (o Claude Code continua com as tarefas)
    const turboOpt = () => {
      const box = h('div', { class: 'sec', style: { gap: '8px' } });
      const paint = () => {
        const id = S.ai.turbo, need = id && S.providers[id]?.key && !S.secrets[id];
        const keyIn = h('input', { class: 'field mono', type: 'password', placeholder: 'Cole a chave aqui', autocomplete: 'off', spellcheck: 'false' });
        box.replaceChildren(seg('ai.turbo', [['', 'Desligado'], ['groq', 'Groq'], ['cerebras', 'Cerebras'], ['gemini', 'Gemini'], ['openrouter', 'OpenRouter']], () => paint()),
          need ? h('div', { class: 'row wrap', style: { gap: '8px' } }, keyIn, h('button', { class: 'btn pri', onclick: async () => { try { await nyx.call('secret:set', id, keyIn.value.trim()); keyIn.value = ''; toast('Chave guardada', 'Cifrada neste PC.'); } catch (e) { toast('Chave', e.message); } } }, 'Salvar'),
            KEY_URL[id] ? h('button', { class: 'btn sm ghost', onclick: () => nyx.call('open:url', KEY_URL[id]) }, 'Onde pego a chave?') : null) : null,
          id && !need ? h('span', { class: 'pill ok' }, 'Ligado: a conversa simples responde em menos de 1 s') : null);
      };
      paint(); nyx.on('settings', () => { if (box.isConnected) paint(); });
      return opt('Respostas instantâneas', 'O Claude Code pode levar vários segundos para responder. Com uma chave grátis da Groq ou da Cerebras, as conversas do dia a dia respondem na hora; tarefas, arquivos e ferramentas continuam no Claude Code.', box, true);
    };
    const KEY_URL = { anthropic: 'https://console.anthropic.com/settings/keys', openai: 'https://platform.openai.com/api-keys', gemini: 'https://aistudio.google.com/apikey', groq: 'https://console.groq.com/keys', openrouter: 'https://openrouter.ai/keys', deepseek: 'https://platform.deepseek.com/api_keys', mistral: 'https://console.mistral.ai/api-keys', xai: 'https://console.x.ai', nvidia: 'https://build.nvidia.com/settings/api-keys', together: 'https://api.together.ai/settings/api-keys', fireworks: 'https://fireworks.ai/account/api-keys', cerebras: 'https://cloud.cerebras.ai', sambanova: 'https://cloud.sambanova.ai/apis', perplexity: 'https://www.perplexity.ai/settings/api', cohere: 'https://dashboard.cohere.com/api-keys', huggingface: 'https://huggingface.co/settings/tokens', moonshot: 'https://platform.moonshot.ai/console/api-keys', lmstudio: 'https://lmstudio.ai' };
    const paintKey = () => {
      const id = S.ai.provider, p = S.providers[id];
      keyBox.replaceChildren();
      if (id === 'claude-code') { keyBox.append(opt('Usando o Claude Code', 'O Nyx conversa pelo Claude Code instalado no PC, com o seu login. Para tarefas com ferramentas e conectores, use a aba "Claude Code" do chat.', h('span'), true), opt('Rapidez das respostas', 'Rápido responde em poucos segundos; Máximo pensa melhor, mas demora mais.', seg('ai.ccModel', [['haiku', 'Rápido'], ['sonnet', 'Equilibrado'], ['opus', 'Máximo']])), turboOpt()); return; }
      if (id === 'custom') keyBox.append(opt('Endereço da API', 'Qualquer serviço no formato da OpenAI (chat completions). Ex.: https://api.together.xyz/v1 ou http://localhost:1234/v1. A chave é opcional para servidores no seu PC.', textField('ai.customUrl', 'https://…/v1', { mono: true }), true));
      if (p.key) {
        const inp = h('input', { class: 'field mono', type: 'password', placeholder: S.secrets[id] ? 'Chave salva (' + S.secrets[id] + ') — cole outra para trocar' : 'Cole a chave aqui', autocomplete: 'off', spellcheck: 'false' });
        keyBox.append(opt('Chave de API de ' + p.name, 'Guardada cifrada pelo Windows neste PC. Nunca aparece de novo na tela.', h('div', { class: 'keyrow' }, inp,
          h('button', { class: 'btn pri', onclick: async () => { if (!inp.value.trim()) return; try { await nyx.call('secret:set', id, inp.value.trim()); inp.value = ''; toast('Chave salva', 'Cifrada neste PC.'); } catch (e) { toast('Chave', e.message); } } }, 'Salvar'),
          S.secrets[id] ? h('button', { class: 'btn danger', onclick: async () => { if (await confirmDo('Apagar a chave?', 'O Nyx deixa de usar ' + p.name + ' até você colar outra.', 'Apagar', true)) nyx.call('secret:set', id, ''); } }, 'Apagar') : h('span')), true),
          KEY_URL[id] ? h('div', {}, h('button', { class: 'btn sm ghost', onclick: () => nyx.call('open:url', KEY_URL[id]) }, 'Onde pego a chave?')) : null);
      }
      const model = h('input', { class: 'field mono', value: S.ai.model, placeholder: id === 'anthropic' ? 'claude-opus-5-5 (padrão)' : 'vazio = escolho um sozinho', list: 'mlist' });
      const dl = h('datalist', { id: 'mlist' });
      model.onchange = () => set('ai.model', model.value.trim());
      keyBox.append(opt('Modelo', 'Deixe vazio para o Nyx escolher.', h('div', { class: 'keyrow' }, model, dl, h('button', { class: 'btn', onclick: async e => { const bt = e.currentTarget; bt.disabled = true; try { const l = await nyx.call('ai:models', id); dl.replaceChildren(...l.map(m => h('option', { value: m }))); toast(l.length + ' modelos', 'Toque no campo para escolher.'); } catch (err) { toast('Modelos', err.message); } bt.disabled = false; } }, 'Listar modelos')), true));
      if (id === 'anthropic') keyBox.append(opt('Esforço de raciocínio', 'Mais esforço = respostas mais pensadas e mais lentas.', seg('ai.effort', [['low', 'Baixo'], ['medium', 'Médio'], ['high', 'Alto'], ['xhigh', 'Muito alto']])));
    };
    b.append(opt('Cérebro do Nyx', 'Quem responde no chat do Nyx, no balão do fantasma e na ilha. Pode trocar quando quiser.', h('div', { class: 'sec' }, provs, h('p', { class: 'ai-note' }, h('b', {}, 'IAs permitidas: '), 'Claude Code (sua conta), Anthropic (Claude), OpenAI (ChatGPT), Google Gemini, Groq, OpenRouter, DeepSeek, Mistral, xAI (Grok), NVIDIA NIM, Together AI, Fireworks AI, Cerebras, SambaNova, Perplexity, Cohere, Hugging Face, Moonshot (Kimi), LM Studio e Ollama. Em “Outra IA” vale qualquer serviço compatível com a OpenAI, como vLLM. Não funcionam serviços com formato próprio, sem esse padrão.')), true), keyBox,
      opt('Personalidade', 'Como o Nyx deve falar e agir com você (ex.: "fale curto e com humor", "me chame de chefe").', textField('ai.persona', 'Escreva aqui…', { area: true }), true),
      opt('O Nyx pode ver dados do PC', 'Uso de CPU/RAM, discos, música e alertas vão junto com suas perguntas para a IA escolhida.', sw('perms.aiSeesSystem')));
    paintProv();
  },
  claude(b) {
    b.append(opt('Como o Claude Code age', 'Você não está lá para aprovar cada passo, então escolha o limite.', seg('claude.permissionMode', [['auto', 'Auto (recomendado)'], ['acceptEdits', 'Só editar arquivos'], ['plan', 'Só planejar'], ['bypassPermissions', 'Liberdade total']], async v => { if (v === 'bypassPermissions') toast('Cuidado', 'Com liberdade total ele executa qualquer comando sem perguntar.'); }), true),
      opt('Pasta de trabalho', S.claude.cwd || ST.home, h('button', { class: 'btn', html: icon('folder', 15) + 'Escolher…', onclick: async () => { const p = await nyx.call('pick:folder', 'Pasta de trabalho do Claude Code'); if (p) { await set('claude.cwd', p); go('settings:claude'); } } })),
      opt('Modelo', 'Vazio = o Nyx escolhe pela dificuldade (Sonnet no normal, Opus só no difícil) para poupar seus tokens.', textField('claude.model', 'ex.: opus, sonnet, haiku', { mono: true })),
      opt('Lembrar a conversa', 'Continua a mesma sessão do Claude Code entre mensagens.', sw('claude.keepSession')),
      opt('Permitir o Claude Code', 'Desligado, o Nyx nunca chama o Claude Code.', sw('perms.claudeCode')),
      opt('Verificar instalação', null, h('button', { class: 'btn', onclick: () => go('connectors') }, 'Ver status e conectores')));
  },
  perms(b) {
    b.append(h('p', { class: 'muted', style: { margin: '0 0 6px' } }, 'Mesmo ligado, tudo que muda o PC pede a sua confirmação antes.'),
      opt('Limpar arquivos', 'Temporários, caches, lixeira e arquivos que você escolher.', sw('perms.cleanup')),
      opt('Mexer no que abre com o Windows', null, sw('perms.startupEdit')),
      opt('Encerrar programas', null, sw('perms.killProcess')),
      opt('Varreduras de antivírus', null, sw('perms.antivirus')),
      opt('Usar o Claude Code', null, sw('perms.claudeCode')),
      opt('IA pode ver dados do PC', null, sw('perms.aiSeesSystem')),
      opt('Ver a tela quando você pedir', 'Só quando você usa o atalho (Alt+Shift+E) ou "Explicar a tela" na bandeja. A imagem vai para a IA escolhida e não é guardada. Feche antes o que for sigiloso.', sw('perms.seeScreen')),
      opt('Microfone', 'Para comandos de voz (o áudio nunca sai do PC).', sw('perms.mic')),
      opt('Notificações do Windows', null, sw('perms.notifications')));
  },
  voice(b) {
    b.append(
      h('h3', { style: { margin: '14px 0 4px', fontSize: '13px', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.8px' } }, 'A voz do Nyx'),
      opt('Falar em voz alta', 'O fantasma (ou a ilha) lê as respostas. No chat, toque em “ouvir” em qualquer resposta.', sw('mascot.tts')),
      opt('Tipo de voz', 'Natural: voz neural que roda no seu PC (baixa ~85 MB uma vez, nada sai da máquina). Windows: a voz do sistema, mais robótica.', seg('voice.ttsEngine', [['neural', 'Natural'], ['windows', 'Windows']], () => go('settings:voice'))),
      opt('Voz', 'Hana: voz fofa de garota de anime, aguda e animada (usa a voz feminina do Windows no seu idioma).', seg('voice.ttsVoice', VOICE_OF[S.lang] || VOICE_OF.pt)),
      voiceWarn(),
      opt('Velocidade da fala', null, range('voice.ttsRate', 0.7, 1.4, 0.05, v => v.toFixed(2) + '×')),
      opt('Ouvir exemplo', null, h('button', { class: 'btn', html: icon('play', 15) + 'Ouvir', onclick: async e => {
        const bt = e.currentTarget; bt.disabled = true; bt.innerHTML = '<span class="loader"></span> Preparando…';
        const off = nyx.on('ttsProgress', p => { bt.innerHTML = `<span class="loader"></span> Baixando a voz ${Math.round(p * 100)}%`; });
        try { await NyxVoice.speak(NyxI18n.tr('Oi! Eu sou o Nyx. Esta é a minha voz. Posso ler as respostas para você sempre que quiser.', S.lang), true, { onStart: () => { bt.innerHTML = icon('play', 15) + 'Falando…'; }, onEnd: () => { bt.disabled = false; bt.innerHTML = icon('play', 15) + 'Ouvir'; } }); }
        catch (err) { toast('Voz', err.message); bt.disabled = false; bt.innerHTML = icon('play', 15) + 'Ouvir'; }
        off();
      } })),
      h('h3', { style: { margin: '14px 0 4px', fontSize: '13px', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.8px' } }, 'Ouvido (comandos de voz)'),
      opt('Comandos de voz', 'Fale com o fantasma ou pela ilha. Reconhecimento 100% no seu PC (Whisper).', sw('voice.enabled')),
      opt('Idioma', 'O mesmo do app: trocar aqui muda também a interface, a ilha e o mascote. "Detectar" reconhece qualquer língua na voz.', (() => { const g = seg('voice.lang', [...LANG_OPTS, ['auto', 'Detectar']]); [...g.children].slice(0, -1).forEach(b => b.setAttribute('translate', 'no')); return g; })(), true), // botões embaixo: lado a lado espremiam o texto
      opt('Precisão', 'Rápido ≈ 75 MB; Preciso ≈ 250 MB e mais lento. Baixa uma vez só.', seg('voice.model', [['whisper-base', 'Rápido'], ['whisper-small', 'Preciso']])),
      opt('Testar agora', 'Fale algo depois de tocar.', h('button', { class: 'btn', html: icon('mic', 15) + 'Testar', onclick: async e => { const bt = e.currentTarget; const ta = h('textarea'); await voiceInto(ta, bt); if (ta.value) toast('Entendi', '“' + ta.value + '”'); bt.innerHTML = icon('mic', 15) + 'Testar'; } })));
  },
  keys(b) {
    b.append(opt('Abrir/fechar o painel', null, hotkey('hotkeys.panel')), opt('Explicar a tela', 'Precisa da permissão "Ver a tela quando você pedir".', hotkey('hotkeys.screen')), opt('Falar com o Nyx (voz)', null, hotkey('voice.hotkey')),
      h('p', { class: 'muted' }, 'Toque no atalho e pressione a nova combinação (use Ctrl, Alt, Shift ou Win + uma tecla).'));
  },
  weather(b) {
    const q = h('input', { class: 'field', placeholder: 'Buscar cidade…', value: '' });
    const res = h('div', { class: 'list' });
    let t = null;
    q.oninput = () => { clearTimeout(t); t = setTimeout(async () => { const l = await nyx.call('weather:search', q.value).catch(() => []); res.replaceChildren(...l.map(c => h('button', { class: 'item', style: { gridTemplateColumns: 'minmax(0,1fr)', textAlign: 'left', cursor: 'pointer', border: 0, color: 'inherit' }, onclick: async () => { await set('weather.lat', c.lat, true); await set('weather.lon', c.lon, true); await set('weather.city', c.name); toast('Cidade do clima', c.name); go('settings:weather'); } }, h('span', {}, h('b', {}, c.name), h('span', { class: 'muted' }, ` · ${c.admin}, ${c.country}`))))); }, 300); };
    b.append(opt('Cidade', 'Agora: ' + S.weather.city, h('div', { class: 'sec', style: { width: '100%' } }, q, res), true), opt('Unidade', null, seg('weather.unit', [['C', '°C'], ['F', '°F']])));
  },
  system(b) {
    b.append(opt('Abrir com o Windows', 'O Nyx liga sozinho quando o PC liga (fica na bandeja, perto do relógio).', sw('startup')),
      opt('Versão', 'Nyx ' + S.version, h('button', { class: 'btn', onclick: () => go('settings:updates') }, 'Atualizações')),
      opt('Sair do Nyx', 'Fecha a ilha, o fantasma e tudo mais.', h('button', { class: 'btn danger', onclick: async () => { if (await confirmDo('Sair do Nyx?', 'Ele só volta quando você abrir de novo (ou quando o PC ligar).', 'Sair', true)) nyx.call('quit'); } }, 'Sair')));
  },
  updates(b) {
    const u = ST.live.update;
    const box = h('div', { class: 'sec' });
    if (u) box.append(opt('Nova versão: ' + u.version, `Publicada em ${new Date(u.date).toLocaleDateString(LOC())} · ${bytes(u.size)}`, h('button', { class: 'btn pri', html: icon('download', 15) + 'Baixar e instalar', onclick: () => updateFlow(u) })),
      h('div', { class: 'opt col' }, h('div', { class: 'l' }, h('b', {}, 'O que há de novo')), h('div', { class: 'bub', html: md(u.notes || 'Melhorias e correções.') })));
    else box.append(opt('Você está na versão mais nova', 'Nyx ' + S.version, h('span', { html: icon('check', 20), style: { color: 'var(--ok)' } })));
    b.append(box, opt('Procurar agora', 'Consulta as versões publicadas no GitHub.', h('button', { class: 'btn', html: icon('refresh', 15) + 'Procurar', onclick: async e => { const bt = e.currentTarget; bt.disabled = true; bt.innerHTML = '<span class="loader"></span> Procurando…'; await nyx.call('update:check'); go('settings:updates'); } })),
      opt('Avisar sozinho', 'Procura a cada 20 minutos e mostra o aviso quando sair versão nova.', sw('updates.auto')));
  },
  help(b) { // tudo o que o Nyx faz (src/ui/help.js); o texto já vem no idioma, por isso fica fora da tradução automática
    const { items, labels } = NyxHelp(S.lang);
    const q = h('input', { class: 'field', placeholder: labels[2], 'aria-label': labels[2], translate: 'no' }), list = h('div', { style: { display: 'grid', gap: '10px' }, translate: 'no' });
    const paint = () => { const t = q.value.toLowerCase().trim();
      list.replaceChildren(...items.filter(it => !t || it.join(' ').toLowerCase().includes(t)).map(([ic, title, how, works]) => h('details', { class: 'card', style: { padding: '12px 16px' } },
        h('summary', { style: { cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 600 }, html: icon(ic, 17) + esc(title) }),
        h('p', { style: { margin: '10px 0 6px', lineHeight: 1.55 } }, how),
        h('p', { class: 'muted', style: { margin: 0, lineHeight: 1.55 } }, h('b', {}, labels[1] + ': '), works)))); };
    q.oninput = paint; paint();
    b.append(h('p', { class: 'muted', style: { margin: '0 0 10px' }, translate: 'no' }, labels[3]), q, list);
  },
  async logins(b) {
    b.append(opt('Gerenciador de logins', 'Clique no campo de e-mail ou senha de qualquer app ou site e aperte o atalho: o Nyx preenche. Nada fica vigiando a tela; sem login salvo para o site, o atalho abre o formulário para guardar.', sw('logins.enabled')),
      opt('Windows Hello antes de digitar senha', 'Pede o PIN, a digital ou o rosto do Windows antes de preencher uma senha.', sw('logins.hello')),
      opt('Atalho para preencher', 'Com o campo de login selecionado, em qualquer app ou navegador. Depois é só apertar Enter.', hotkey('hotkeys.fill')),
      h('p', { class: 'muted', style: { margin: '4px 0 0' } }, 'Tudo fica no cofre cifrado do Nyx, neste PC. Se o Nyx detectar vírus, as senhas são apagadas na hora (os e-mails ficam).'));
    const box = h('div', { class: 'list', style: { marginTop: '14px' } }), form = h('div');
    const paint = list => box.replaceChildren(...(list.length ? list.map(l => h('div', { class: 'item' }, h('span', { html: icon('lock', 16) }),
      h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell', translate: 'no' }, l.name), h('div', { class: 'd ell', translate: 'no' }, l.user + ' · ' + l.match)),
      h('span', { class: 'pill' + (l.hasPass ? ' ok' : '') }, l.hasPass ? 'com senha' : 'só e-mail'),
      h('button', { class: 'btn sm ghost', title: 'Editar', 'aria-label': 'Editar login', html: icon('edit', 14), onclick: () => edit(l) }),
      h('button', { class: 'btn sm ghost', title: 'Apagar', 'aria-label': 'Apagar login', html: icon('trash', 14), onclick: async () => { if (await confirmDo('Apagar este login?', h('p', { translate: 'no' }, l.name + ' · ' + l.user), 'Apagar', true)) paint(await nyx.call('logins:delete', l.id)); } })))
      : [h('div', { class: 'empty' }, h('span', { html: icon('lock', 28) }), 'Nenhum login guardado ainda. Adicione um aqui, ou aperte o atalho num campo de login para salvar.')]));
    function edit(l = {}) {
      const f = k => h('input', { class: 'field', value: l[k] || '', autocomplete: 'off', spellcheck: 'false' });
      const name = f('name'), match = f('match'), user = f('user');
      const pass = h('input', { class: 'field', type: 'password', autocomplete: 'new-password', placeholder: l.hasPass ? 'Deixe vazio para manter a senha atual' : 'Opcional' });
      const only = h('input', { type: 'checkbox', checked: l.id ? !l.hasPass : false });
      const lab = (t, el) => h('label', { style: { display: 'grid', gap: '4px' } }, h('span', { class: 'muted' }, t), el);
      const sync = () => { pass.disabled = only.checked; }; only.onchange = sync; sync();
      form.replaceChildren(h('div', { class: 'card', style: { marginTop: '14px', display: 'grid', gap: '10px', padding: '16px' } },
        h('b', {}, l.id ? 'Editar login' : 'Novo login'),
        lab('Nome (ex.: Google)', name), lab('Onde usar: palavras do título da janela ou do app, separadas por vírgula (ex.: google, gmail)', match),
        lab('E-mail ou usuário', user), lab('Senha', pass),
        h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, only, h('span', {}, 'Lembrar só o e-mail (sem senha)')),
        h('div', { class: 'row' }, h('button', { class: 'btn pri', onclick: async () => {
          try { paint(await nyx.call('logins:save', { id: l.id, name: name.value, match: match.value, user: user.value, pass: pass.value, onlyEmail: only.checked })); pass.value = ''; form.replaceChildren(); toast('Login', 'Guardado no cofre do Nyx.'); } catch (e) { toast('Login', e.message); }
        } }, 'Salvar'), h('button', { class: 'btn ghost', onclick: () => { pass.value = ''; form.replaceChildren(); } }, 'Cancelar'))));
      name.focus();
    }
    b.append(h('div', { class: 'row', style: { marginTop: '14px' } }, h('button', { class: 'btn', html: icon('plus', 15) + 'Adicionar login', onclick: () => edit() })), form, box);
    ST.loginEdit = edit;
    paint(await nyx.call('logins:list'));
    if (ST.loginDraft) { edit(ST.loginDraft); ST.loginDraft = null; }
  },
  data(b) {
    // senha do backup: pedida em um quadro próprio, nunca guardada
    const askPassword = async (title, note, confirm) => {
      const a = h('input', { class: 'field', type: 'password', autocomplete: 'off', placeholder: 'Senha do backup' }), c = confirm ? h('input', { class: 'field', type: 'password', autocomplete: 'off', placeholder: 'Repita a senha' }) : null;
      const ok = await modal({ title, ic: 'lock', body: h('div', { class: 'sec', style: { gap: '8px' } }, h('p', { class: 'muted', style: { margin: 0 } }, note), a, c), buttons: [{ label: 'Cancelar', value: false, kind: 'ghost' }, { label: 'Continuar', value: true, kind: 'pri' }] });
      if (!ok) return null;
      if (a.value.length < 8) { toast('Backup', 'A senha do backup precisa de pelo menos 8 caracteres.'); return null; }
      if (c && c.value !== a.value) { toast('Backup', 'As senhas não são iguais.'); return null; }
      return a.value;
    };
    b.append(opt('Fazer backup', 'Ajustes, chaves, conversas, recursos, logins, falas e imagens do mascote num arquivo protegido por uma senha sua. Se esquecer a senha, o arquivo não abre.', h('button', { class: 'btn', onclick: async () => {
      const pw = await askPassword('Fazer backup', 'Escolha uma senha com 8 caracteres ou mais.', true); if (!pw) return;
      try { const name = await nyx.call('backup:export', pw); if (name) toast('Backup salvo', name); } catch (e) { toast('Backup', e.message); } } }, 'Fazer backup')),
      opt('Restaurar backup', 'Troca os dados atuais pelos do arquivo e reabre o Nyx. As permissões continuam como estão neste PC.', h('button', { class: 'btn', onclick: async () => {
        const pw = await askPassword('Restaurar backup', 'Os dados atuais do Nyx serão substituídos pelos do backup.', false); if (!pw) return;
        try { if (await nyx.call('backup:import', pw)) toast('Backup restaurado', 'O Nyx vai reabrir.'); } catch (e) { toast('Backup', e.message); } } }, 'Restaurar')));
    b.append(opt('Cofre cifrado', S.encrypted ? '✓ Tudo o que o Nyx guarda (ajustes, chaves, conversas, histórico) fica num arquivo cifrado com a proteção de dados do Windows (DPAPI), que só o seu usuário consegue abrir.' : '⚠ A cifra do Windows não está disponível: nada é gravado no disco.', h('span', { class: 'pill ' + (S.encrypted ? 'ok' : 'bad') }, S.encrypted ? 'cifrado' : 'sem cifra')),
      opt('Apagar conversas', null, h('button', { class: 'btn', onclick: async () => { if (await confirmDo('Apagar as conversas?', 'Todas as conversas do Nyx e do Claude Code, inclusive as anteriores, somem deste PC.', 'Apagar', true)) { await nyx.call('chat:wipe'); toast('Conversas apagadas'); } } }, 'Apagar')),
      opt('Apagar tudo', 'Volta o Nyx ao zero: ajustes, chaves, conversas e histórico.', h('button', { class: 'btn danger', onclick: async () => { if (await confirmDo('Apagar todos os dados do Nyx?', 'Não dá para desfazer. Suas chaves de API também são apagadas.', 'Apagar tudo', true)) { await nyx.call('data:wipe'); location.reload(); } } }, 'Apagar tudo')));
  },
};
function hotkey(key) {
  const b = h('button', { class: 'field hk mono' }, get(key) || '—');
  b.onclick = () => {
    b.classList.add('rec'); b.textContent = 'Pressione…';
    const on = async e => {
      e.preventDefault();
      if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;
      removeEventListener('keydown', on, true); b.classList.remove('rec');
      if (e.key === 'Escape') { b.textContent = get(key); return; }
      const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
      const k = /^Key([A-Z])$/.test(e.code) ? e.code.slice(3) : /^Digit(\d)$/.test(e.code) ? e.code.slice(5) : /^F\d{1,2}$/.test(e.key) ? e.key : e.code === 'Space' ? 'Space' : null;
      if (!mods.length || !k) { toast('Atalho inválido', 'Use pelo menos Ctrl, Alt, Shift ou Win + uma letra, número ou F1–F12.'); b.textContent = get(key); return; }
      const acc = [...mods, k].join('+');
      try { await set(key, acc); b.textContent = acc; } catch { b.textContent = get(key); }
    };
    addEventListener('keydown', on, true);
  };
  return b;
}

// ---------- atualização: aviso com novidades + baixar / depois ----------
async function updateFlow(u, prompt) {
  const prog = h('i', { style: { width: '0%' } });
  const bar = h('div', { class: 'bar', style: { display: 'none' } }, prog);
  const body = h('div', {}, h('div', { class: 'notes', html: md(u.notes || 'Melhorias e correções.') }), h('div', { style: { marginTop: '12px' } }, bar));
  const off = nyx.on('updateProgress', p => { bar.style.display = ''; prog.style.width = Math.round(p * 100) + '%'; });
  const v = await modal({ title: `Nyx ${u.version} chegou`, ic: 'download', body, wide: true, buttons: prompt ? [{ label: 'Deixar para depois', value: 'later', kind: 'ghost' }, { label: 'Baixar atualização', value: 'go', kind: 'pri' }] : [{ label: 'Cancelar', value: null, kind: 'ghost' }, { label: 'Baixar e instalar', value: 'go', kind: 'pri' }] });
  if (v === 'later' || (v == null && prompt)) { off(); await nyx.call('update:later'); toast('Tudo bem', 'Dá para atualizar quando quiser em Ajustes → Atualizações.', 'settings:updates'); return; }
  if (v !== 'go') return off();
  const wait = modal({ title: 'Baixando o Nyx ' + u.version, ic: 'download', body: h('div', {}, h('p', { class: 'muted' }, 'Conferindo a assinatura SHA-256 do GitHub. O Nyx reinicia sozinho no final.'), bar), buttons: [], dismiss: false });
  bar.style.display = '';
  try { await nyx.call('update:install'); } catch (e) { off(); $$('.scrim').forEach(s => s.querySelector('.modal')?._close?.()); document.querySelector('#modals').replaceChildren(); toast('Atualização falhou', e.message, 'settings:updates'); }
  void wait;
}

// ---------- primeira vez ----------
async function onboarding() {
  const body = h('div', {},
    h('p', {}, 'Eu sou o Nyx, seu agente pessoal. Moro aqui no painel, na ilha no topo da tela e como um fantasminha cromado na área de trabalho.'),
    h('ul', {}, h('li', {}, 'Cuido do PC: vírus (com o seu antivírus), espaço, velocidade.'), h('li', {}, 'Converso com você e mando tarefas para o Claude Code.'), h('li', {}, 'Nada é apagado ou mudado sem você confirmar.')),
    h('p', { class: 'muted' }, 'Por padrão eu penso pelo seu Claude Code (sem chave). Tudo isso dá para trocar em Ajustes.'));
  // a cidade é estimada na primeira abertura (pode chegar alguns segundos depois): confirme ou troque
  const city = h('b', { translate: 'no' }, S.weather.city);
  const change = h('button', { class: 'btn sm ghost', type: 'button', onclick: e => e.target.closest('.modal')._close('city') }, 'Trocar cidade');
  body.append(h('div', { class: 'row wrap' }, h('span', {}, 'Cidade do clima:'), city, change));
  const off = nyx.on('settings', s => { city.textContent = s.weather.city; });
  await modal({ title: 'Prazer, eu sou o Nyx 👻', ic: 'ghost', body, buttons: [{ label: 'Personalizar agora', value: 'set', kind: 'ghost' }, { label: 'Começar', value: 'go', kind: 'pri' }] }).then(v => { off(); set('onboarded', true, true); if (v === 'set') go('settings:look'); if (v === 'city') go('settings:weather'); });
}

// ---------- partida ----------
(async () => {
  const boot = await nyx.call('boot');
  S = boot.settings; Object.assign(ST, { live: boot.live, chats: boot.chats, connectors: boot.connectors, skills: boot.skills, history: boot.history, user: boot.user, home: boot.home });
  applyTheme(S);
  $('#ver').textContent = 'v' + S.version;
  buildMenu(); startBg(); startTilt();
  const brand = Nyx3D.create($('#brand3d'), { accent: accentOf(S), tint: S.mascot.color, kind: S.mascot.kind, look: S.mascot });
  ST.brand = brand;
  addEventListener('mousemove', e => brand.look((e.clientX - 40) / 600, -(e.clientY - 30) / 500));
  nyx.call('sec:engine').then(e => { ST.engine = e; const p = $('#engine'); if (p) p.textContent = e?.name || 'sem antivírus'; });
  go(sessionStorage.getItem('nyxRoute') || 'home'); sessionStorage.removeItem('nyxRoute');
  paintAgent(ST.live.agent);
  paintBadges();
  if (!S.onboarded) setTimeout(onboarding, 700);

  nyx.on('route', r => go(r));
  nyx.on('settings', s => {
    const accentChanged = accentOf(s) !== accentOf(S), tintChanged = s.mascot.color !== S.mascot.color;
    S = s; applyTheme(s);
    if (accentChanged || tintChanged) for (const g of [brand, ...ST.view3d]) { g.setAccent(accentOf(s)); g.setTint(s.mascot.color); }
  });
  nyx.on('stats', s => {
    ST.lastStats = performance.now();
    for (const k of ['cpu', 'ram']) { ST.hist[k].push(s[k]); if (ST.hist[k].length > 90) ST.hist[k].shift(); }
    $('#mcpu').style.width = s.cpu + '%'; $('#mram').style.width = s.ram + '%'; $('#mcpuv').textContent = s.cpu + '%'; $('#mramv').textContent = s.ram + '%';
    $('#mram').style.background = s.ram > 85 ? 'var(--bad)' : '';
    const hc = $('#hcpu'); if (hc) { hc.textContent = 'CPU ' + s.cpu + '%'; $('#hram').textContent = 'RAM ' + s.ram + '%'; }
    const up = $('#hup'); if (up) up.textContent = 'ligado há ' + Math.floor(s.uptime / 3600) + ' h';
    ST.live.stats = s;
  });
  nyx.on('drives', d => { ST.live.drives = d; paintDisks(); paintSpDrives(); });
  nyx.on('weather', w => { ST.live.weather = w; paintWx(); });
  nyx.on('sense', s => { const changed = s.media?.title !== ST.live.media?.title || s.media?.status !== ST.live.media?.status || (s.media?.art && !ST.live.media?.art); ST.live.media = s.media; if (changed) paintMusic(); });
  nyx.on('tips', t => { ST.live.tips = t.tips; ST.live.score = t.score; paintScore(); paintIdeas(); paintBadges(); });
  nyx.on('agent', a => { ST.agent = a; paintAgent(a); if (ST.hero) ST.hero.setMood(a.state === 'idle' ? 'idle' : a.state); brand.setMood(a.state === 'idle' ? 'idle' : a.state); });
  nyx.on('chat', onChat);
  nyx.on('loginDraft', g => { ST.loginDraft = g; if (ST.route === 'settings' && ST.sub === 'logins' && ST.loginEdit) { ST.loginEdit(g); ST.loginDraft = null; } else go('settings:logins'); });
  nyx.on('chatLoaded', c => { ST.chats[c.chat] = c.msgs; delete ST.stream[c.chat]; if (ST.route === 'chat' && ST.chatTab === c.chat) { renderMsgs(); paintSend(); } });
  nyx.on('chatCleared', c => { ST.chats[c] = []; delete ST.stream[c]; if (ST.route === 'chat' && ST.chatTab === c) { renderMsgs(); paintSend(); } });
  nyx.on('scan', s => {
    if (s.running) ST.scan = { running: true, kind: s.kind || ST.scan.kind, pct: s.pct, objects: s.objects, last: s.last, found: s.found, secs: s.secs };
    else { ST.scan = { running: false }; if (s.result) ST.live.scan = s.result; if (s.error && !/cancel/i.test(s.error)) toast('Varredura', s.error); }
    paintScan();
  });
  nyx.on('diskProgress', p => {
    if (ST.mapBusy) { Object.assign(ST.mapBusy, p); const c = $('#mapCount'); if (c && p.files != null) c.textContent = `${p.files.toLocaleString(LOC())} arquivos · ${bytes(p.bytes)}`; const a = $('#mapAt'); if (a && p.at) a.textContent = p.at; }
    const j = $('#junkPath'); if (j && p.at) j.textContent = p.at;
    const d = $('#dupAt'); if (d && p.at) d.textContent = p.at;
  });
  nyx.on('junkDone', d => { const was = ST.junkBusy; ST.junkBusy = null; if (d.junk) { ST.live.junk = d.junk; ST.junkSel = null; } if (d.clean) cleanReport(d.clean); else if (d.error && was) toast('Limpeza', d.error); paintJunk(); });
  nyx.on('mapDone', r => { if (!ST.mapBusy) return; if (r) applyMap(r); ST.mapBusy = null; paintMap(); paintBig(); }); // mapa que terminou enquanto esta tela não esperava por ele
  nyx.on('connectors', c => { ST.connectors = c; paintConnectors(); });
  nyx.on('ccWarn', w => { ST.live.ccWarn = w; });
  nyx.on('toast', t => { if (document.hasFocus()) toast(t.title, t.body, t.route); });
  nyx.on('update', u => { ST.live.update = u.available; paintBadges(); });
  nyx.on('updatePrompt', u => { ST.live.update = u; paintBadges(); updateFlow(u, true); });
})();
function paintBadges() {
  const b = $('#menu button[data-r="settings"] .badge'); if (b) b.classList.toggle('on', !!ST.live.update);
  const s = $('#menu button[data-r="security"] .badge'); if (s) { const bad = !!ST.live.scan?.found?.length || !!ST.live.sec?.suspicious?.length; s.classList.toggle('on', bad); s.classList.toggle('bad', bad); }
}

// alarme tocando com a ilha desligada: o painel mostra o aviso e toca
nyx.on('ring', async r => {
  if (!r) { Ringer.stop(); return; }
  Ringer.start();
  const v = await modal({ title: r.title, ic: 'clock', body: r.body || '', dismiss: false, buttons: [{ label: 'Soneca 5 min', value: 'snooze' }, { label: 'Parar', value: 'stop', kind: 'pri' }] });
  Ringer.stop(); nyx.call('ring:stop', v === 'snooze');
});

// algo mudou nos Recursos fora desta tela (comando rápido, alarme tocou, texto copiado): redesenha se ninguém estiver digitando
nyx.on('tools', () => {
  if (ST.route === 'tools' && !$('#view').contains(document.activeElement)) VIEWS.tools($('#view'));
  if (ST.route === 'home') paintDay?.();
});
