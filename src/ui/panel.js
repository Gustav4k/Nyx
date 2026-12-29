// Atualização, primeira vez e partida do painel (carrega por último).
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
  await modal({ title: 'Prazer, eu sou o Nyx 👻', ic: 'ghost', body, buttons: [{ label: 'Personalizar agora', value: 'set', kind: 'ghost' }, { label: 'Escolher a IA', value: 'ai', kind: 'ghost' }, { label: 'Começar', value: 'go', kind: 'pri' }] }).then(v => { off(); set('onboarded', true, true); if (v === 'set') go('settings:look'); if (v === 'city') go('settings:weather'); if (v === 'ai') aiWizard(); });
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
