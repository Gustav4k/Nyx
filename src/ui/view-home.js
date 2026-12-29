// Tela Início.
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

