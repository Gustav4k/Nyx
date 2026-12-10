// Mascote: o fantasma 3D espelhado do Nyx passeando pela área de trabalho. A janela cobre a área de trabalho, é transparente e
// deixa os cliques passarem; só "pega" o mouse quando ele está em cima do fantasma ou do balão.
'use strict';
(async () => {
  const boot = await nyx.call('boot');
  let S = boot.settings;
  applyTheme(S);
  const ghost = $('#ghost'), bubble = $('#bubble'), btext = $('#btext'), input = $('#binput');
  $('#bmic').innerHTML = icon('mic', 16); $('#bsend').innerHTML = icon('send', 16);
  const setSize = () => document.documentElement.style.setProperty('--ms', S.mascot.size);
  setSize();
  const body = Nyx3D.create($('#body3d'), { accent: S.theme.accent, tint: S.mascot.color, kind: S.mascot.kind, look: S.mascot });

  // ---------- movimento (mola criticamente amortecida: suave a 60 fps, sem trancos) ----------
  const W = () => innerWidth, H = () => innerHeight;
  const gw = () => ghost.offsetWidth, gh = () => ghost.offsetHeight;
  const saved = JSON.parse(localStorage.getItem('nyx-pos') || 'null');
  const p = { x: saved ? saved.x : W() - gw() - 40, y: saved ? saved.y : H() - gh() - 10, vx: 0, vy: 0 };
  const home = { x: p.x, y: p.y };
  let target = { ...home }, dragging = null, mouse = { x: -1, y: -1 }, nextWander = performance.now() + 25000, lastFrame = performance.now();
  const keepIn = q => { q.x = clamp(q.x, 0, W() - gw()); q.y = clamp(q.y, 0, H() - gh()); return q; };
  keepIn(p);

  function frame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
    if (!dragging) {
      const k = 26, c = 2 * Math.sqrt(k); // mola criticamente amortecida
      p.vx += ((target.x - p.x) * k - p.vx * c) * dt; p.vy += ((target.y - p.y) * k - p.vy * c) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    ghost.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0)`;
    body.face(clamp(p.vx / 900, -0.6, 0.6));
    if (S.mascot.followMouse && mouse.x >= 0) {
      const cx = p.x + gw() / 2, cy = p.y + gh() * 0.35;
      body.look((mouse.x - cx) / (W() / 2.2), -(mouse.y - cy) / (H() / 2.2));
    }
    if (bubble.classList.contains('on')) placeBubble();
    if (S.mascot.wander && !dragging && !bubble.classList.contains('on') && now > nextWander && body.mood !== 'sleep') {
      nextWander = now + 20000 + Math.random() * 30000;
      target = Math.random() < 0.35 ? { ...home } : keepIn({ x: Math.random() * (W() - gw()), y: H() - gh() - Math.random() * Math.min(260, H() * 0.3) });
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- mouse: só captura em cima do fantasma/balão ----------
  let capturing = false;
  const inside = (el, x, y, pad = 0) => { const r = el.getBoundingClientRect(); return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad; };
  const hitGhost = (x, y) => { const r = ghost.getBoundingClientRect(); return x > r.left + r.width * 0.18 && x < r.right - r.width * 0.18 && y > r.top + r.height * 0.12 && y < r.bottom - r.height * 0.08; };
  function setCapture(on) { if (on !== capturing) { capturing = on; nyx.call('mouse', on); } }
  addEventListener('mousemove', e => {
    mouse = { x: e.clientX, y: e.clientY };
    if (dragging) { p.x = e.clientX - dragging.dx; p.y = e.clientY - dragging.dy; keepIn(p); dragging.moved ||= Math.hypot(e.clientX - dragging.sx, e.clientY - dragging.sy) > 5; return; }
    setCapture(hitGhost(e.clientX, e.clientY) || (bubble.classList.contains('on') && inside(bubble, e.clientX, e.clientY, 6)));
  });
  ghost.addEventListener('mousedown', e => {
    if (e.button !== 0 || !hitGhost(e.clientX, e.clientY)) return;
    dragging = { dx: e.clientX - p.x, dy: e.clientY - p.y, sx: e.clientX, sy: e.clientY, moved: false };
    ghost.classList.add('drag'); p.vx = p.vy = 0;
  });
  addEventListener('mouseup', () => {
    if (!dragging) return;
    const moved = dragging.moved; dragging = null; ghost.classList.remove('drag');
    if (moved) { home.x = p.x; home.y = p.y; target = { ...home }; localStorage.setItem('nyx-pos', JSON.stringify(home)); body.bump(0.6); }
    else toggleAsk();
  });
  ghost.addEventListener('dblclick', () => nyx.call('panel:show'));
  ghost.addEventListener('contextmenu', e => { e.preventDefault(); nyx.call('panel:show', 'settings:mascot'); });

  // ---------- balão ----------
  let hideTimer = null, lastReplyChat = null;
  function placeBubble() {
    const bw = bubble.offsetWidth, bh = bubble.offsetHeight, left = p.x + gw() / 2 > W() / 2;
    let x = left ? p.x - bw + gw() * 0.2 : p.x + gw() * 0.8, y = p.y - bh * 0.35;
    x = clamp(x, 8, W() - bw - 8); y = clamp(y, 8, H() - bh - 8);
    bubble.style.left = x + 'px'; bubble.style.top = y + 'px';
    bubble.style.setProperty('--ox', left ? '100%' : '0%');
  }
  function say(text, { ask = false, reply = false, ms = 7000, html = false, typing = false } = {}) {
    if (!S.mascot.talk && !ask) return;
    clearTimeout(hideTimer);
    if (html) btext.innerHTML = text; else btext.textContent = text;
    btext.classList.toggle('typing', typing);
    bubble.classList.toggle('ask', ask); bubble.classList.toggle('reply', reply);
    bubble.classList.add('on'); placeBubble();
    if (ms) hideTimer = setTimeout(close, ms);
  }
  function close() {
    bubble.classList.remove('on', 'ask', 'reply'); clearTimeout(hideTimer);
    nyx.call('focus', false); setCapture(false);
  }
  function toggleAsk() {
    if (bubble.classList.contains('on') && bubble.classList.contains('ask')) return close();
    body.bump(0.8);
    say(greeting(), { ask: true, ms: 0 });
    nyx.call('focus', true).then(() => setTimeout(() => input.focus(), 30));
  }
  const greeting = () => { const h = new Date().getHours(); return (h < 5 ? 'Ainda acordado? ' : h < 12 ? 'Bom dia! ' : h < 18 ? 'Boa tarde! ' : 'Boa noite! ') + 'Em que posso ajudar?'; };
  $('#bform').addEventListener('submit', e => { e.preventDefault(); const t = input.value.trim(); if (!t) return; input.value = ''; ask(t, 'mascot'); });
  $('#bclose').onclick = close;
  $('#bopen').onclick = () => { nyx.call('panel:show', 'chat'); close(); };
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  btext.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) nyx.call('action', b.dataset.act).catch(err => say(err.message)); });

  // fala em voz alta (voz neural local); a boca e o corpo acompanham o volume
  function talk(t) {
    NyxVoice.speak(t, S.mascot.tts, { onStart: () => body.setMood('talking'), onEnd: () => { body.level(0); if (body.mood === 'talking') body.setMood('idle'); }, onLevel: l => body.level(l * 0.35) })
      .catch(e => say('Voz: ' + e.message, { ms: 5000 }));
  }
  nyx.on('ttsProgress', p => { if (p < 1) say(`Baixando a minha voz… ${Math.round(p * 100)}%`, { ms: 0 }); });
  async function ask(text, via) {
    say('…', { ms: 0, typing: true });
    try {
      const r = await nyx.call('chat:quick', text, via);
      if (r?.quick) { say(r.quick, { ms: 5000 }); talk(r.quick); }
    } catch (e) { say(e.message, { ms: 6000 }); }
  }

  // ---------- voz ----------
  let rec = null;
  async function listen() {
    if (!S.voice.enabled || !S.perms.mic) return say('O comando de voz está desligado nos ajustes.');
    if (rec) return rec.stop();
    try {
      body.setMood('listening'); $('#ears').classList.add('on'); $('#bmic').classList.add('rec');
      say('Ouvindo…', { ms: 0 });
      rec = await NyxVoice.record(l => body.level(l));
      const pcm = await rec.done;
      rec = null; body.level(0); $('#ears').classList.remove('on'); $('#bmic').classList.remove('rec');
      if (!pcm.length) { body.setMood('idle'); return say('Não ouvi nada.', { ms: 3000 }); }
      body.setMood('thinking');
      const text = await NyxVoice.transcribe(pcm, S.voice.lang === 'auto' ? null : S.voice.lang);
      if (!text) { body.setMood('idle'); return say('Não entendi, pode repetir?', { ms: 4000 }); }
      say('“' + text + '”', { ms: 0 });
      ask(text, 'voice');
    } catch (e) {
      rec = null; body.level(0); body.setMood('idle'); $('#ears').classList.remove('on'); $('#bmic').classList.remove('rec');
      say(/Permission|NotAllowed/i.test(e.message) ? 'Sem acesso ao microfone.' : 'Voz: ' + e.message, { ms: 6000 });
    }
  }
  $('#bmic').onclick = listen;
  nyx.on('voice', listen);
  NyxVoice.init && nyx.on('voiceProgress', p => { if (p < 1) say(`Baixando o ouvido do Nyx (só na 1ª vez): ${Math.round(p * 100)}%`, { ms: 0 }); });

  // ---------- reações ao que acontece ----------
  const MOOD = { idle: 'idle', thinking: 'thinking', working: 'working', scanning: 'scanning', done: 'done', alert: 'alert', error: 'error' };
  nyx.on('agent', a => { if (!rec) body.setMood(MOOD[a.state] || 'idle'); if (a.state === 'scanning' && a.label) say(a.label, { ms: 2500 }); });
  let live = '';
  nyx.on('chat', ev => {
    if (!['mascot', 'voice', 'island'].includes(ev.via)) return;
    if (ev.type === 'start') { live = ''; lastReplyChat = ev.chat; }
    if (ev.type === 'delta') { live += ev.text; body.setMood('talking'); say(md(live.slice(-700)), { html: true, ms: 0, typing: true }); }
    if (ev.type === 'tool') say(ev.label || '…', { ms: 0, typing: true });
    if (ev.type === 'quick') { say(ev.text, { ms: 5000 }); }
    if (ev.type === 'done') {
      const t = ev.msg.text || '';
      say(md(t.length > 900 ? t.slice(0, 900) + '…' : t), { html: true, reply: true, ms: Math.min(30000, 6000 + t.length * 45) });
      talk(t);
      setTimeout(() => body.mood === 'talking' && body.setMood('done'), 50);
    }
  });
  nyx.on('mascotSay', t => { body.bump(0.7); say(t, { ms: 9000 }); });
  nyx.on('toast', t => { body.bump(0.5); if (!document.hasFocus()) say(t.title + (t.body ? ' — ' + t.body : ''), { ms: 6000 }); });
  nyx.on('scan', s => { if (s.running && s.pct) body.setMood('scanning'); });

  // dorme quando você está longe do PC (ou de madrugada)
  nyx.on('sense', s => {
    if (rec || ['thinking', 'working', 'scanning', 'talking', 'listening'].includes(body.mood)) return;
    const h = new Date().getHours(), night = S.mascot.sleepAtNight && (h >= 0 && h < 6);
    const sleepy = s.idle > 300000 || (night && s.idle > 60000);
    $('#zzz').classList.toggle('on', sleepy);
    if (sleepy && body.mood !== 'sleep') { body.setMood('sleep'); target = { ...home }; }
    else if (!sleepy && body.mood === 'sleep') { body.setMood('idle'); body.bump(1); say('Opa! Voltei.', { ms: 2500 }); }
  });

  nyx.on('settings', s => { S = s; applyTheme(s); setSize(); body.setAccent(s.theme.accent); body.setTint(s.mascot.color); keepIn(home); keepIn(target); });
  addEventListener('resize', () => { keepIn(home); target = { ...home }; });
  setTimeout(() => { body.bump(1); say(greeting(), { ms: 4000 }); }, 1200);
})();
