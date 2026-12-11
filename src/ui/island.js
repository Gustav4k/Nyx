// Ilha dinâmica: pílula no topo da tela com hora, clima, música e o que o Nyx está fazendo. Passe o mouse para expandir.
'use strict';
(async () => {
  const boot = await nyx.call('boot');
  let S = boot.settings, media = boot.live.media, wx = boot.live.weather, act = null, updateOn = !!boot.live.update;
  applyTheme(S);
  const pill = $('#pill');
  const ava = Nyx3D.create($('#ava'), { accent: S.theme.accent, tint: S.mascot.color, kind: S.mascot.kind, look: S.mascot });
  $('#bprev').innerHTML = icon('prev', 15); $('#bnext').innerHTML = icon('next', 15);
  $('#xmic').innerHTML = icon('mic', 16); $('#xopen').innerHTML = icon('ghost', 17); $('#xoff').innerHTML = icon('power', 16);

  // ---------- relógio ----------
  function clock() {
    const d = new Date(), o = { hour: '2-digit', minute: '2-digit', hour12: !S.island.clock24 };
    if (S.island.seconds) o.second = '2-digit';
    const t = d.toLocaleTimeString(LOC(), o);
    $('#ctime').textContent = t; $('#xtime').textContent = d.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit', hour12: !S.island.clock24 });
    $('#xdate').textContent = d.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' });
  }
  clock(); setInterval(clock, 1000);

  // ---------- clima ----------
  function paintWx() {
    const c = wx?.current;
    $('#cwx').innerHTML = S.island.weather && c ? wxIcon(c.weather_code, !!c.is_day, 18) + `<span>${Math.round(c.temperature_2m)}°</span>` : '';
    $('#xwx').innerHTML = c ? wxIcon(c.weather_code, !!c.is_day, 40) + `<span class="t">${Math.round(c.temperature_2m)}°</span><span class="d"><span class="ell">${esc(wx.city)}</span><span class="ell">${esc(WMO(c.weather_code)[1])} · ${Math.round(wx.daily.temperature_2m_max[0])}° / ${Math.round(wx.daily.temperature_2m_min[0])}°</span></span>` : '<span class="d">Clima indisponível</span>';
  }
  paintWx();
  nyx.on('weather', w => { wx = w; paintWx(); });

  // ---------- música ----------
  let mAt = performance.now();
  function paintMedia() {
    const on = S.island.music && media && media.title;
    const playing = media?.status === 'Playing';
    $('#cmusic').classList.toggle('off', !on || !!act);
    $('#cmusic').classList.toggle('paused', !playing);
    $('#ctitle').textContent = on ? media.title : '';
    $('#xmedia').classList.toggle('off', !on);
    if (!on) return;
    $('#xtitle').textContent = media.title; $('#xartist').textContent = media.artist || media.album || appName(media.app);
    $('#xart').style.backgroundImage = media.art && /^data:image\/(png|jpe?g|webp|gif|bmp);base64,/.test(media.art) ? `url("${media.art}")` : '';
    $('#bplay').innerHTML = icon(playing ? 'pause' : 'play', 15);
  }
  const appName = id => String(id || '').replace(/!.*$/, '').replace(/\.exe$/i, '').split(/[\\.]/).pop();
  function tickBar() {
    if (media?.dur > 0) {
      const extra = media.status === 'Playing' ? (media.age || 0) + (performance.now() - mAt) / 1000 : 0;
      $('#xbar').style.width = clamp(((media.pos || 0) + extra) / media.dur * 100, 0, 100) + '%';
    } else $('#xbar').style.width = '0%';
    requestAnimationFrame(tickBar);
  }
  requestAnimationFrame(tickBar);
  paintMedia();
  $('#bplay').onclick = () => nyx.call('media:cmd', 'toggle');
  $('#bnext').onclick = () => nyx.call('media:cmd', 'next');
  $('#bprev').onclick = () => nyx.call('media:cmd', 'prev');
  nyx.on('sense', s => { media = s.media; mAt = performance.now(); paintMedia(); });

  // ---------- CPU/RAM ----------
  const ring = (el, v) => { el.querySelector('.v').style.strokeDashoffset = 94.25 * (1 - v / 100); el.querySelector('b').textContent = v + '%'; el.querySelector('.v').style.stroke = v > 85 ? '#ff6b6b' : ''; };
  nyx.on('stats', s => { if (pill.classList.contains('open')) { ring($('#rcpu'), s.cpu); ring($('#rram'), s.ram); } });
  $('.x-stats').style.display = S.island.stats ? '' : 'none';

  // ---------- atividade ao vivo (Claude Code, varreduras, limpeza) ----------
  function paintAct() {
    $('#cact').classList.toggle('off', !act);
    $('#cactl').textContent = act?.label || '';
    $('#xact').classList.toggle('on', !!act);
    $('#xactl').textContent = act?.label || '';
    $('#xactbar').style.width = act?.pct != null ? act.pct + '%' : '0%';
    paintMedia();
  }
  nyx.on('agent', a => {
    ava.setMood(a.state === 'idle' ? 'idle' : a.state);
    act = ['thinking', 'working', 'scanning'].includes(a.state) ? { label: a.label || 'Trabalhando…', pct: act?.pct } : null;
    paintAct();
  });
  nyx.on('scan', s => { if (s.running) { act = { label: `Varrendo vírus · ${s.pct || 0}% · ${s.objects || 0} itens`, pct: s.pct || 0 }; paintAct(); } });

  // ---------- avisos que "caem" na ilha ----------
  let toastTimer = null;
  function toast(t) {
    if (pill.classList.contains('open')) return;
    $('#ttitle').textContent = t.title; $('#tbody').textContent = t.body || '';
    pill.classList.add('toast'); ava.bump(0.6);
    clearTimeout(toastTimer); toastTimer = setTimeout(() => pill.classList.remove('toast'), 4500);
    pill.dataset.route = t.route || '';
  }
  nyx.on('toast', toast);
  // alarme/timer tocando: a pílula fica com Soneca e Parar até alguém responder
  nyx.on('ring', r => {
    if (!r) { Ringer.stop(); pill.classList.remove('ringing'); return; }
    pill.classList.remove('open', 'toast'); $('#rtitle').textContent = r.title + (r.body ? ' · ' + r.body : ''); pill.classList.add('ringing'); Ringer.start();
  });
  $('#rsnooze').onclick = e => { e.stopPropagation(); Ringer.stop(); pill.classList.remove('ringing'); nyx.call('ring:stop', true); };
  $('#rstop').onclick = e => { e.stopPropagation(); Ringer.stop(); pill.classList.remove('ringing'); nyx.call('ring:stop', false); };
  nyx.on('update', u => { updateOn = !!u.available; $('#cdot').classList.toggle('on', updateOn); });
  $('#cdot').classList.toggle('on', updateOn);

  // ---------- expandir com o mouse ----------
  let over = false, closeTimer = null, pinned = false;
  function open() { clearTimeout(closeTimer); if (pill.classList.contains('ringing')) return; if (!pill.classList.contains('open')) { pill.classList.remove('toast'); pill.classList.add('open'); ava.bump(0.4); } }
  function close() { if (pinned) return; pill.classList.remove('open'); nyx.call('focus', false); }
  addEventListener('mousemove', e => {
    const r = pill.getBoundingClientRect(), inside = e.clientX >= r.left - 4 && e.clientX <= r.right + 4 && e.clientY >= r.top && e.clientY <= r.bottom + 6;
    if (inside !== over) {
      over = inside; nyx.call('mouse', inside);
      if (inside) { clearTimeout(closeTimer); closeTimer = setTimeout(open, 140); }
      else { clearTimeout(closeTimer); closeTimer = setTimeout(close, 450); }
    }
  });
  addEventListener('mouseleave', () => { over = false; nyx.call('mouse', false); clearTimeout(closeTimer); closeTimer = setTimeout(close, 450); });
  pill.addEventListener('click', e => { if (pill.classList.contains('toast') && pill.dataset.route) nyx.call('panel:show', pill.dataset.route); });
  $('#xinput').addEventListener('focus', () => { pinned = true; nyx.call('focus', true); });
  $('#xinput').addEventListener('blur', () => { pinned = false; if (!over) closeTimer = setTimeout(close, 450); });
  $('#xopen').onclick = () => nyx.call('panel:show', 'chat');
  // desligar pede um segundo toque (evita sumir por engano)
  let offT = 0;
  $('#xoff').onclick = () => {
    const b = $('#xoff');
    if (!b.classList.contains('arm')) { b.classList.add('arm'); b.title = 'Toque de novo para desligar'; clearTimeout(offT); offT = setTimeout(() => { b.classList.remove('arm'); b.title = 'Desligar a ilha'; }, 2500); return; }
    nyx.call('island:off');
  };
  addEventListener('keydown', e => { if (e.key === 'Escape') { $('#xinput').blur(); pinned = false; close(); } });

  // ---------- pergunta rápida pela ilha ----------
  const reply = $('#xreply');
  let liveText = '';
  $('#xask').addEventListener('submit', async e => {
    e.preventDefault();
    const t = $('#xinput').value.trim(); if (!t) return;
    $('#xinput').value = '';
    reply.classList.add('on'); reply.textContent = '…';
    try { const r = await nyx.call('chat:quick', t, 'island'); if (r?.quick) reply.textContent = r.quick; } catch (err) { reply.textContent = err.message; }
  });
  nyx.on('chat', ev => {
    if (ev.via !== 'island') return;
    if (ev.type === 'start') liveText = '';
    if (ev.type === 'delta') { liveText += ev.text; reply.innerHTML = md(liveText); reply.scrollTop = 1e6; }
    if (ev.type === 'done') { reply.innerHTML = md(ev.msg.text); if (!S.mascot.enabled) NyxVoice.speak(ev.msg.text, S.mascot.tts, { onStart: () => ava.setMood('talking'), onEnd: () => ava.setMood('idle'), onLevel: l => ava.level(l * 0.3) }).catch(() => {}); }
  });
  reply.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) nyx.call('action', b.dataset.act); });
  $('#xmic').onclick = async () => {
    const m = $('#xmic');
    if (m._rec) return m._rec.stop();
    try {
      m.classList.add('rec'); ava.setMood('listening');
      m._rec = await NyxVoice.record(l => ava.level(l));
      const pcm = await m._rec.done; m._rec = null; m.classList.remove('rec'); ava.level(0); ava.setMood('thinking');
      reply.classList.add('on'); reply.textContent = 'Entendendo…';
      const text = await NyxVoice.transcribe(pcm, S.voice.lang === 'auto' ? null : S.voice.lang);
      if (!text) { reply.textContent = 'Não ouvi nada.'; ava.setMood('idle'); return; }
      $('#xinput').value = text; $('#xask').requestSubmit();
    } catch (err) { m._rec = null; m.classList.remove('rec'); ava.setMood('idle'); reply.classList.add('on'); reply.textContent = 'Voz: ' + err.message; }
  };
  nyx.on('voiceProgress', p => { reply.classList.add('on'); reply.textContent = `Baixando o ouvido do Nyx: ${Math.round(p * 100)}%`; });
  // sem mascote, o atalho de voz cai aqui
  nyx.on('voice', () => { if (!S.mascot.enabled) { open(); pinned = true; $('#xmic').click(); } });

  const applyPos = () => { const p = S.island.pos || 'top'; document.body.classList.toggle('at-bottom', p.startsWith('bottom')); document.body.classList.toggle('al-left', p.endsWith('left')); document.body.classList.toggle('al-right', p.endsWith('right')); };
  applyPos();
  nyx.on('settings', s => { S = s; applyTheme(s); applyPos(); ava.setAccent(s.theme.accent); ava.setTint(s.mascot.color); $('.x-stats').style.display = s.island.stats ? '' : 'none'; clock(); paintWx(); paintMedia(); });
})();
