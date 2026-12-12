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
  const body = Nyx3D.create($('#body3d'), { accent: accentOf(S), tint: S.mascot.color, kind: S.mascot.kind, look: S.mascot });
  // Sombra: o mascote sombrio e ranzinza. Mesmo corpo de comportamento (arrastar, balão, jogos), mas as reações são o oposto do
  // fantasminha: não gosta de carinho, foge do mouse, resmunga, e no pega-pega é ele quem caça.
  // personalidade: a Sombra é sempre ranzinza; o mascote de imagem usa a escolhida em Ajustes (padrão: tsundere); os 3D são fofinhos
  const PERSONA = S.mascot.kind === 'wraith' ? 'dark' : S.mascot.kind === 'picture' ? (S.mascot.persona || 'tsun') : 'cute';
  const DARK = PERSONA === 'dark', TSUN = PERSONA === 'tsun', SW = DARK && S.mascot.swear !== false; // SW: palavrões ligados
  document.body.classList.toggle('dark', DARK); document.body.classList.toggle('tsun', TSUN);
  const C = await nyx.call('persona:get').catch(() => ({})); // falas escritas por você (Ajustes → Mascote); vazio = as da personalidade
  const own = (k, d) => C[k]?.length ? C[k] : d;
  // efeitos (Z do cochilo, corações, confete) na altura da cabeça de verdade
  const placeFx = () => { const r = body.bodyRect(); ghost.style.setProperty('--head', (r.top * 100).toFixed(1) + '%'); ghost.style.setProperty('--headR', ((1 - r.right) * 100 + 4).toFixed(1) + '%'); };
  requestAnimationFrame(placeFx); addEventListener('resize', placeFx);

  // ---------- movimento (mola criticamente amortecida: suave a 60 fps, sem trancos) ----------
  const W = () => innerWidth, H = () => innerHeight;
  const gw = () => ghost.offsetWidth, gh = () => ghost.offsetHeight;
  const saved = JSON.parse(localStorage.getItem('nyx-pos') || 'null');
  const p = { x: saved ? saved.x : W() - gw() - 40, y: saved ? saved.y : H() - gh() - 10, vx: 0, vy: 0 };
  const home = { x: p.x, y: p.y };
  let hunt = null, hoverT = 0, anger = [], dozing = false, chase = null, game = null, lastPlay = Date.now(), thrown = false, nextTrick = performance.now() + 30000, drag = [], target = { ...home }, dragging = null, mouse = { x: -1, y: -1 }, nextWander = performance.now() + 25000, lastFrame = performance.now();
  const keepIn = q => { q.x = clamp(q.x, 0, W() - gw()); q.y = clamp(q.y, 0, H() - gh()); return q; };
  keepIn(p);

  function frame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
    if (thrown) {
      p.vy += 2600 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const maxX = W() - gw(), maxY = H() - gh();
      if (p.x < 0 || p.x > maxX) { p.x = clamp(p.x, 0, maxX); p.vx *= -0.6; body.bump(0.4); }
      if (p.y < 0) { p.y = 0; p.vy *= -0.5; }
      if (p.y > maxY) { p.y = maxY; p.vy *= -0.5; p.vx *= 0.8; body.bump(Math.min(1, Math.abs(p.vy) / 900)); if (Math.abs(p.vy) < 140) { p.vy = 0; if (Math.abs(p.vx) < 40) land(); } }
    } else if (!dragging) {
      const k = DARK ? 12 : 26, c = 2 * Math.sqrt(k); // mola criticamente amortecida (a Sombra desliza mais devagar)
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
    if (hunt) { // a Sombra caça o cursor
      if (now > hunt.until) { hunt = null; target = { ...home }; body.setMood('idle'); say(pick(T_HUNT_END), { ms: 2500 }); }
      else if (mouse.x >= 0) {
        target = keepIn({ x: mouse.x - gw() / 2, y: mouse.y - gh() * 0.55 });
        if (Math.hypot(p.x + gw() / 2 - mouse.x, p.y + gh() * 0.55 - mouse.y) < 70) { hunt = null; body.setMood('alert'); body.trick('loom'); say(tx('Te peguei. Agora me deixa em paz.'), { ms: 3500 }); setTimeout(() => { body.mood === 'alert' && body.setMood('idle'); target = { ...home }; }, 2600); }
      }
    }
    if (DARK && hoverT && now - hoverT > 2300 && !dragging && !thrown && !hunt && !bubble.classList.contains('on')) { hoverT = 0; flee(); } // cursor parado em cima dele: ele se afasta
    if (chase) {
      if (now > chase.until) { chase = null; target = { ...home }; body.setMood('idle'); body.trick('wave'); say(tx('Ganhei! Você não me pegou. 😄'), { ms: 3500 }); }
      else if (mouse.x >= 0) {
        const cx = p.x + gw() / 2, cy = p.y + gh() / 2, dx = cx - mouse.x, dy = cy - mouse.y, d = Math.hypot(dx, dy) || 1;
        if (d < 260) target = keepIn({ x: p.x + dx / d * 220 + (Math.random() - 0.5) * 120, y: p.y + dy / d * 160 }); // corre para longe
        if ((p.x <= 1 || p.x >= W() - gw() - 1) && d < 200) target = keepIn({ x: W() / 2 - gw() / 2 + (Math.random() - 0.5) * W() * 0.5, y: Math.random() * (H() - gh()) }); // encurralado: escapa pelo meio
      }
    }
    if (S.mascot.tricks && !dragging && !thrown && !chase && !hunt && !bubble.classList.contains('on') && now > nextTrick && body.mood === 'idle' && !body.busy) idleTrick(now);
    if (S.mascot.wander && !dragging && !thrown && !hunt && !bubble.classList.contains('on') && now > nextWander && body.mood !== 'sleep') {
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
    if (dragging && !(e.buttons & 1)) { endDrag(); return; } // o botão já foi solto (a soltura se perdeu): larga o mascote em vez de ele grudar na setinha
    if (dragging) { p.x = e.clientX - dragging.dx; p.y = e.clientY - dragging.dy; keepIn(p); ghost.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, 0)`; dragging.moved ||= Math.hypot(e.clientX - dragging.sx, e.clientY - dragging.sy) > 5; drag.push([performance.now(), p.x, p.y]); if (drag.length > 6) drag.shift(); return; }
    if (hitGhost(e.clientX, e.clientY) && !e.buttons) pet(e);
    if (DARK) hoverT = hitGhost(e.clientX, e.clientY) && !e.buttons ? (hoverT || performance.now()) : 0;
    setCapture(hitGhost(e.clientX, e.clientY) || (bubble.classList.contains('on') && inside(bubble, e.clientX, e.clientY, 6)));
  });
  ghost.addEventListener('mousedown', e => {
    if (e.button !== 0 || !hitGhost(e.clientX, e.clientY)) return;
    dragging = { dx: e.clientX - p.x, dy: e.clientY - p.y, sx: e.clientX, sy: e.clientY, moved: false }; drag = []; thrown = false;
    ghost.classList.add('drag'); p.vx = p.vy = 0;
  });
  addEventListener('mouseup', () => endDrag());
  addEventListener('blur', () => { if (dragging) endDrag(true); }); // trocou de janela no meio do arrasto
  addEventListener('mouseleave', () => { if (dragging) endDrag(true); });
  function endDrag(quiet) {
    if (!dragging) return;
    if (quiet) dragging.moved = true; // nunca vira clique (não abre o balão)
    const moved = dragging.moved; dragging = null; ghost.classList.remove('drag');
    // soltou com velocidade: sai voando e quica nas bordas
    const a = drag[0], b = drag.at(-1), dt = a && b ? (b[0] - a[0]) / 1000 : 0;
    if (moved && !quiet && dt > 0.01 && performance.now() - b[0] < 80) {
      const vx = (b[1] - a[1]) / dt, vy = (b[2] - a[2]) / dt;
      if (Math.hypot(vx, vy) > 900) { thrown = true; p.vx = clamp(vx, -4000, 4000); p.vy = clamp(vy, -4000, 4000); body.setMood('alert'); say(pick(T_THROW), { ms: 2500 }); return; }
    }
    if (moved) { home.x = p.x; home.y = p.y; target = { ...home }; localStorage.setItem('nyx-pos', JSON.stringify(home)); body.bump(0.6); }
    else if (chase) { chase = null; target = { ...home }; body.setMood('done'); body.trick('dizzy'); hearts(); say(tx('Ah, me pegou! Você é rápido!'), { ms: 3500 }); setTimeout(() => body.mood === 'done' && body.setMood('idle'), 2500); }
    else toggleAsk();
  }
  function land() {
    thrown = false; p.vx = p.vy = 0; home.x = p.x; home.y = p.y; target = { ...home }; localStorage.setItem('nyx-pos', JSON.stringify(home));
    body.setMood(DARK ? 'alert' : 'idle'); body.trick(DARK ? 'rattle' : 'dizzy'); say(pick(T_LAND), { ms: 3000 });
    if (DARK) { angerMarks(); setTimeout(() => body.mood === 'alert' && body.setMood('idle'), 1800); }
  }
  // carinho: passar o mouse de um lado para o outro em cima dele
  let petSum = 0, petLast = 0, petX = null, petCool = 0;
  function pet(e) {
    const now = performance.now();
    if (now - petLast > 600) petSum = 0;
    if (petX != null) petSum += Math.abs(e.clientX - petX);
    petX = e.clientX; petLast = now;
    if (DARK && petSum > 450 && now > petCool && body.mood !== 'sleep') { // não gosta: fica bravo e, se insistir, ele some dali
      petSum = 0; petCool = now + 4000; lastPlay = Date.now();
      anger = anger.filter(t => now - t < 60000); anger.push(now);
      if (anger.length >= 3) { anger = []; flee(); return; }
      body.setMood('alert'); body.trick('rattle'); angerMarks(); say(pick(T_PET), { ms: 3000 });
      setTimeout(() => body.mood === 'alert' && body.setMood('idle'), 1700);
    } else if (!DARK && petSum > 700 && now > petCool && body.mood !== 'sleep') {
      petSum = 0; petCool = now + 6000; lastPlay = Date.now();
      body.setMood('done'); body.trick('love'); hearts(); say(pick(T_PET), { ms: 3000 });
      setTimeout(() => body.mood === 'done' && body.setMood('idle'), 2400);
    } else if (petSum > (DARK ? 450 : 700) && body.mood === 'sleep') { petSum = 0; body.setMood(DARK ? 'alert' : 'idle'); $('#zzz').classList.remove('on'); body.trick(DARK ? 'rattle' : 'jump'); say(pick(own('wake', [L_WAKE])), { ms: 2500 }); if (DARK) setTimeout(() => body.setMood('idle'), 1700); }
  }
  // rodinha do mouse em cima dele: cócegas
  let tickCool = 0;
  ghost.addEventListener('wheel', e => { if (!hitGhost(e.clientX, e.clientY) || performance.now() < tickCool) return; tickCool = performance.now() + 1500; lastPlay = Date.now(); if (DARK) { body.setMood('alert'); body.trick('rattle'); angerMarks(); setTimeout(() => body.mood === 'alert' && body.setMood('idle'), 1300); } else { body.trick('tickle'); body.bump(0.5); } say(pick(T_TICKLE), { ms: 2000 }); }, { passive: true });
  // truques: sem repetir o mesmo seguido; mortal e comemoração soltam confete, o susto faz "Bu!"
  const TRICKS = DARK ? ['loom', 'glare', 'turn', 'sigh'] : TSUN ? ['jump', 'spin', 'hmph', 'stomp', 'wave'] : ['jump', 'flip', 'spin', 'dance', 'boo', 'tada', 'wave'];
  let lastTrick = '';
  const nextTrickName = () => { let n; do n = pick(TRICKS); while (n === lastTrick); return (lastTrick = n); };
  function doTrick(n, talkAfter) {
    body.trick(n);
    if (TSUN && (n === 'hmph' || n === 'stomp')) { // emburrada: vira o rosto ou bate o pé
      if (n === 'stomp') { body.setMood('alert'); setTimeout(() => body.mood === 'alert' && body.setMood('idle'), 1000); }
      say(pick(own('trick', T_HMPH)), { ms: 2200 }); return;
    }
    if (DARK) { // truques da Sombra: olhar fulminante, crescer em cima de você, virar as costas, suspirar
      if (n === 'glare' || n === 'loom') { body.setMood('alert'); setTimeout(() => body.mood === 'alert' && body.setMood('idle'), 1600); }
      if (talkAfter) setTimeout(() => say(pick(T_TRICK), { ms: 2500 }), 700); else if (n === 'sigh' && Math.random() < 0.5) setTimeout(() => say(pick(T_MUTTER), { ms: 2500 }), 900);
      return;
    }
    if (n === 'boo') { setTimeout(() => { body.setMood('alert'); say(tx('Bu! 👻'), { ms: 1800 }); setTimeout(() => body.mood === 'alert' && body.setMood('idle'), 700); }, 500); return; }
    if (n === 'flip' || n === 'tada') setTimeout(confetti, n === 'flip' ? 750 : 900);
    if (talkAfter) setTimeout(() => say(pick(T_TRICK), { ms: 2500 }), n === 'dance' ? 600 : 1000);
  }
  function confetti() {
    const colors = ['#ff6fa5', '#ffd166', '#4c8dff', '#3ddc84', '#b388ff'];
    for (let i = 0; i < 18; i++) {
      const el = h('span', { class: 'confetti', style: { left: 20 + Math.random() * 60 + '%', background: colors[i % colors.length], animationDelay: Math.random() * 0.15 + 's' } });
      el.style.setProperty('--dx', (Math.random() - 0.5) * 140 + 'px'); el.style.setProperty('--rot', Math.random() * 720 - 360 + 'deg');
      $('#hearts').append(el); setTimeout(() => el.remove(), 1800);
    }
  }
  function hearts() {
    for (let i = 0; i < 6; i++) {
      const el = h('span', { class: 'heart', style: { left: 30 + Math.random() * 40 + '%', animationDelay: i * 0.12 + 's' } }, '♥');
      $('#hearts').append(el); setTimeout(() => el.remove(), 2200);
    }
  }
  // truques sozinho, de vez em quando (e dançando quando há música tocando)
  let musicOn = false;
  function idleTrick(now) {
    nextTrick = now + (musicOn ? 14000 : 45000 + Math.random() * 55000);
    const name = TSUN && !musicOn ? pick(['hmph', 'stomp', 'jump', 'spin', 'look', 'wave']) : DARK ? (musicOn ? pick(['sigh', 'glare']) : pick(['sigh', 'glare', 'turn', 'loom', 'look'])) : musicOn ? 'dance' : pick(['jump', 'flip', 'spin', 'wave', 'dance', 'look', 'boo', 'tada']);
    if (name === 'look') { let i = 0; const lk = setInterval(() => { body.look(i % 2 ? 0.9 : -0.9, 0.2); if (++i > 3) { clearInterval(lk); body.look(0, 0); } }, 450); return; }
    doTrick(name, false);
    if ((name === 'dance' || (DARK && musicOn)) && musicOn && Math.random() < 0.3) say(pick(T_MUSIC), { ms: 2500 });
  }
  // dicas do dia a dia (alarme, lembretes, tarefas, clima, pausas): no máximo uma a cada ~15 min
  let nextTip = performance.now() + 4 * 60000;
  setInterval(async () => {
    if (!S.mascot.talk || bubble.classList.contains('on') || body.mood === 'sleep' || performance.now() < nextTip) return;
    nextTip = performance.now() + (12 + Math.random() * 8) * 60000;
    if (C.idle?.length && Math.random() < 0.5) { body.trick(DARK ? 'glare' : 'wave'); return say(pick(C.idle), { ms: 8000 }); }
    try { const tip = Math.random() < 0.35 ? null : await nyx.call('mascot:tip', DARK ? 'dark' : TSUN ? 'tsun' : ''); if (tip) { body.trick(DARK ? 'glare' : 'wave'); say(tip, { ms: 8000 }); } else if (S.mascot.tricks) { body.trick(DARK ? 'sigh' : 'nod'); say(tx(DARK ? 'Quer ouvir uma piada? Não? Vou contar assim mesmo.' : 'Quer ouvir uma piada?') + ' ' + joke(), { ms: 10000 }); } } catch {} // sem dica: às vezes conta uma piada
  }, 30000);
  // botões de brincadeira no balão
  $('#bfun').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.dataset.fun; lastPlay = Date.now();
    if (DARK && k === 'chase') { close(); hunt = { until: performance.now() + 15000 }; body.setMood('alert'); body.trick('loom'); say(tx('Corre. Eu vou te pegar.'), { ms: 2500 }); return; }
    if (k === 'trick') { if (TSUN) { say(pick(own('trick', [tx('N-não é por você que eu estou fazendo isso, baka!')])), { ms: 2500 }); setTimeout(() => doTrick(nextTrickName(), false), 900); } else { const n = nextTrickName(); doTrick(n, true); } }
    else if (k === 'joke') { body.trick(DARK ? 'sigh' : 'nod'); say((TSUN ? tx('Quer ouvir uma piada?') + ' ' : '') + joke(), { ms: 9000 }); }
    else if (k === 'coin') { body.trick(DARK ? 'glare' : 'spin'); setTimeout(() => say(Math.random() < 0.5 ? L_HEADS : L_TAILS, { ms: 3000 }), 900); }
    else if (k === 'chase') { close(); chase = { until: performance.now() + 20000 }; body.setMood('alert'); body.trick('jump'); say(tx('Tenta me pegar! Você tem 20 segundos!'), { ms: 3000 }); setTimeout(() => body.mood === 'alert' && body.setMood('idle'), 1500); }
    else if (k === 'rps') { game = { kind: 'rps' }; say(tx(DARK ? 'Escolhe logo:' : 'Pedra, papel ou tesoura? Escolha:'), { ask: true, ms: 0, html: false }); showRps(); }
    else if (k === 'guess') { game = { kind: 'guess', n: 1 + Math.floor(Math.random() * 10), tries: 0 }; body.trick(DARK ? 'glare' : 'nod'); say(tx(DARK ? 'Pensei num número de 1 a 10. Tente me impressionar.' : 'Pensei num número de 1 a 10. Escreva aqui embaixo o seu palpite!'), { ask: true, ms: 0 }); setTimeout(() => input.focus(), 30); }
    else if (k === 'dice') { body.trick(DARK ? 'sigh' : 'jump'); setTimeout(() => say(L_DICE.replace('{}', 1 + Math.floor(Math.random() * 6)), { ms: 3000 }), 700); }
  });
  ghost.addEventListener('dblclick', () => nyx.call('panel:show'));
  ghost.addEventListener('contextmenu', e => { e.preventDefault(); nyx.call('panel:show', 'settings:mascot'); });

  // ---------- balão ----------
  let hideTimer = null, lastReplyChat = null;
  function placeBubble() {
    // colado na cabeça e na lateral do corpo visível (o canvas tem folga em cima para os pulos)
    const bw = bubble.offsetWidth, bh = bubble.offsetHeight, left = p.x + gw() / 2 > W() / 2, r = body.bodyRect();
    const headY = p.y + gh() * r.top, sideX = left ? p.x + gw() * r.left : p.x + gw() * r.right;
    let x = left ? sideX - bw + 6 : sideX - 6, y = headY - bh * 0.55;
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
    if (DARK) body.trick('glare'); else body.bump(0.8);
    if (body.mood === 'sleep') { body.setMood('idle'); $('#zzz').classList.remove('on'); } // clicar acorda
    say(greeting(), { ask: true, ms: 0 });
    nyx.call('focus', true).then(() => setTimeout(() => input.focus(), 30));
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const TSMAP = {"Hehe, que carinho bom!": "N-não é como se eu tivesse gostado disso, baka!", "Aaah, eu adoro isso!": "T-tá bom, mas só mais um pouquinho… quer dizer, PARE!", "Você é o melhor!": "N-não pense que eu gosto de você! Só… não é horrível.", "Mais um pouquinho, vai!": "B-baka! Não precisa parar tão rápido… quer dizer, pare!", "Hihi! Cócegas não!": "Kyaa!? B-baka! Isso faz cócegas!", "Para, para! Hahaha!": "P-para com isso, idiota! Hahaha… n-não ri de mim!", "Ei, isso faz cócegas!": "I-idiota! Quem te deu permissão para encostar aí?!", "Uaaaaau!": "KYAAAA!!", "Lá vou eu!": "B-BAKA! Me solta!", "Socorrooo!": "M-me coloca no chão agora, seu idiota!", "Ufa… tô tonto!": "T-tonta… não foi por sua culpa… foi sim, baka!", "De novo! De novo!": "N-não vá achando que eu quis de novo, hein!", "Pousei! Nota 10?": "Hmph! Pousei perfeitamente. Não que eu precise da sua nota.", "Essa música é boa!": "N-não é como se eu gostasse dessa música ou algo assim!", "Bora dançar!": "Hmph… só vou dançar porque estou entediada!", "♪ ♫": "♪ …n-não olha!", "Tcharam!": "Hmph! Viu? Fácil demais.", "Gostou?": "N-não precisa elogiar! …mas pode, se quiser.", "Treinei muito esse!": "N-não treinei por você, baka!", "Deu cara!": "Deu cara. N-não é como se eu torcesse por isso!", "Deu coroa!": "Deu coroa. Hmph, sorte sua.", "Tirei {} no dado!": "Tirei {}. N-não que eu me importe com o resultado!", "Opa! Voltei.": "H-hã? Eu não estava dormindo! Só descansando os olhos!", "Ainda acordado?": "Ainda acordado? N-não é como se eu me preocupasse!", "Bom dia!": "Hmph, bom dia.", "Boa tarde!": "Hmph, boa tarde.", "Boa noite!": "Hmph, boa noite.", "Em que posso ajudar?": "O-o que você quer, baka?", "Ganhei! Você não me pegou. 😄": "Hmph! Claro que você não me pegou, baka!", "Ah, me pegou! Você é rápido!": "A-ah! M-me solta! Não era para você me pegar!", "Tenta me pegar! Você tem 20 segundos!": "Hmph! Tente me pegar, se for capaz! São 20 segundos, baka!", "Pedra, papel ou tesoura? Escolha:": "Vou ganhar de você, baka! Escolha:", "Pensei num número de 1 a 10. Escreva aqui embaixo o seu palpite!": "Pensei num número de 1 a 10. N-não vai acertar, baka! Escreva o palpite:", "Acertou! Era {}.": "A-acertou?! Era {}… foi sorte, baka!", "Não foi dessa vez! Era {}.": "Haha! Errou! Era {}, baka!", "Mais alto! Tenta de novo.": "Mais alto, idiota! Tenta de novo.", "Mais baixo! Tenta de novo.": "Mais baixo, idiota! Tenta de novo.", "Empate!": "E-empate?! Hmph, foi só azar!", "Você ganhou!": "V-você ganhou?! Isso não conta! …de novo!", "Eu ganhei!": "Eu ganhei! Claro que ganhei, baka!", "Tô com saudade! Faz carinho em mim? 🥺": "N-não é como se eu estivesse com saudade! Só… você sumiu, baka.", "Ei, vamos brincar? Clique em mim!": "Ei, baka! N-não é que eu queira brincar… mas clica em mim.", "Psiu! Tô aqui se precisar.": "H-hmph! Só estou aqui porque não tinha mais nada para fazer!", "Aaaah… (bocejo) Vou tirar um cochilo.": "Hmph… não é como se eu estivesse com sono. Vou só fechar os olhos um pouquinho.", "Quer ouvir uma piada?": "Hmph! Escuta bem, só vou contar uma vez:"}; // tsundere: cada fala fofa vira uma fala de tsundere
  const tx = t => NyxI18n.tr(TSUN ? (TSMAP[t] || t) : t, S.lang);
  const T_PET = own('pet', (DARK ? ['Tira esse mouse de cima de mim.', 'Não me toque.', 'Eu não sou um bichinho de estimação.', 'Para. Agora.', ...(SW ? ['Porra, tira esse mouse de cima de mim!', 'Que saco! Para de me encostar, caramba!', 'Tira essa mão, caralho!', 'Para de me tocar, porra! Eu não sou brinquedo!'] : [])] : ['Hehe, que carinho bom!', 'Aaah, eu adoro isso!', 'Você é o melhor!', 'Mais um pouquinho, vai!']).map(tx));
  const T_TICKLE = own('tickle', (DARK ? ['Isso NÃO tem graça.', 'Se fizer de novo, eu assombro o seu PC.', 'Rodinha de novo? Sério?', ...(SW ? ['Que merda é essa de rodinha?!', 'Para com essa porra, caramba!', 'Foda-se essa rodinha, para!', 'Que porra de brincadeira idiota é essa?!'] : [])] : ['Hihi! Cócegas não!', 'Para, para! Hahaha!', 'Ei, isso faz cócegas!']).map(tx));
  const T_THROW = own('throw', (DARK ? ['ME SOLTA!!', 'Você vai pagar por isso!', 'Que falta de respeito!', ...(SW ? ['ME SOLTA, PORRA!!', 'Que merda! Me põe no chão!', 'ME SOLTA, CARALHO!!', 'Filho da puta, me põe no chão!'] : [])] : ['Uaaaaau!', 'Lá vou eu!', 'Socorrooo!']).map(tx));
  const T_LAND = own('land', (DARK ? ['Você vai se arrepender disso.', 'Anotei o seu nome.', 'Esse foi o último aviso.', ...(SW ? ['Que droga! Você vai se arrepender.', 'Caramba, vai pro inferno!', 'Vai se foder. Você vai se arrepender!', 'Puta merda, que tontura do caralho.'] : [])] : ['Ufa… tô tonto!', 'De novo! De novo!', 'Pousei! Nota 10?']).map(tx));
  const T_MUSIC = own('music', (DARK ? ['Que barulho horrível.', 'Dá para abaixar isso?', 'Prefiro o silêncio.', ...(SW ? ['Que porcaria de música é essa?', 'Abaixa essa merda!', 'Que merda de música do caralho é essa?', 'Desliga essa porra agora!'] : [])] : ['Essa música é boa!', 'Bora dançar!', '♪ ♫']).map(tx));
  const T_TRICK = own('trick', (DARK ? ['Eu não sou palhaço.', 'Não vou fazer gracinha.', 'Pede para o outro mascote.', ...(SW ? ['Vai à merda, eu não sou palhaço.', 'Não vou fazer gracinha, porra.', 'Foda-se, eu não sou palhaço.', 'Vai se foder, não vou fazer gracinha.'] : [])] : ['Tcharam!', 'Gostou?', 'Treinei muito esse!']).map(tx));
  const T_HMPH = ['Hmph!', 'Tch.', 'B-baka.', 'Não me olhe assim!'].map(tx);
  const T_MUTTER = ['Hmpf.', 'Tudo é tão cansativo…', 'Por que eu ainda estou aqui?', 'Silêncio. Finalmente. Quase.', ...(SW ? ['Que merda de vida… quer dizer, de morte.', 'Puta que pariu, que dia longo.', 'Droga.', 'Puta que pariu, que vida de merda.', 'Cacete, que saco de existência.'] : [])].map(tx);
  const T_FLEE = ['Chegou perto demais.', 'Some daqui.', 'Eu disse para não encostar.', ...(SW ? ['Porra, chegou perto demais!', 'Sai fora, caralho.', 'Sai de perto, caralho!', 'Eu disse para não encostar, porra!'] : [])].map(tx);
  const T_HUNT_END = ['Cansei dessa brincadeira.', 'Você foi sorte. Por hoje.', ...(SW ? ['Cansei dessa merda.', 'Cansei dessa porra toda.'] : [])].map(tx);
  const joke = () => C.joke?.length ? pick(C.joke) : NyxJokes.next(S.lang, DARK); // 30 piadas por idioma (12 sombrias), sem repetir até contar todas
  const L_HEADS = tx(DARK ? 'Cara. Satisfeito? Agora vai embora.' : 'Deu cara!'), L_TAILS = tx(DARK ? 'Coroa. Que emoção.' : 'Deu coroa!'), L_DICE = tx(DARK ? 'Tirei {}. E daí?' : 'Tirei {} no dado!'), L_WAKE = tx(DARK ? 'Quem ousou me acordar?' : 'Opa! Voltei.');
  const greeting = () => { const h = new Date().getHours(); if (C.greeting?.length) return pick(C.greeting); if (DARK) return tx(pick(['O que você quer?', 'Fala logo.', 'Estou ocupado assombrando.', 'Hmpf. Pode falar.', ...(SW ? ['Que porra você quer?', 'Fala logo, caramba.', 'Que caralho você quer?', 'Fala logo, porra.'] : [])])); return tx(h < 5 ? 'Ainda acordado?' : h < 12 ? 'Bom dia!' : h < 18 ? 'Boa tarde!' : 'Boa noite!') + ' ' + tx('Em que posso ajudar?'); }; // cada pedaço traduzido (a frase inteira não estava no dicionário)
  // marcas de raiva (no lugar dos corações) e fuga do cursor
  function angerMarks() {
    for (let i = 0; i < 4; i++) {
      const el = h('span', { class: 'heart angry', style: { left: 25 + Math.random() * 50 + '%', animationDelay: i * 0.1 + 's' } }, '💢');
      $('#hearts').append(el); setTimeout(() => el.remove(), 2000);
    }
  }
  function flee() {
    body.setMood('alert'); body.trick('glare'); say(pick(T_FLEE), { ms: 2600 });
    target = keepIn({ x: p.x + gw() / 2 < W() / 2 ? W() - gw() - 30 - Math.random() * 220 : 20 + Math.random() * 220, y: H() - gh() - Math.random() * 180 });
    home.x = target.x; home.y = target.y; localStorage.setItem('nyx-pos', JSON.stringify(home));
    setTimeout(() => body.mood === 'alert' && body.setMood('idle'), 1500);
  }
  if (DARK) $('#bfun [data-fun=chase]').textContent = tx('Fugir!'); // no pega-pega da Sombra, quem caça é ela
  $('#bform').addEventListener('submit', e => {
    e.preventDefault(); const t = input.value.trim(); if (!t) return; input.value = ''; lastPlay = Date.now();
    if (game?.kind === 'guess' && /^\d{1,2}$/.test(t)) { // adivinhar o número
      const g = +t; game.tries++;
      if (g === game.n) { body.setMood('done'); body.trick(DARK ? 'sigh' : 'dance'); if (!DARK) hearts(); say(tx(DARK ? 'Acertou. O mínimo que se espera.' : 'Acertou! Era {}.').replace('{}', g) + ' ' + tx('Tentativas: {}').replace('{}', game.tries), { ask: true, ms: 0 }); game = null; setTimeout(() => body.mood === 'done' && body.setMood('idle'), 3000); }
      else if (game.tries >= 4) { body.trick(DARK ? 'glare' : 'nod'); say(tx(DARK ? 'Era {}. Previsível.' : 'Não foi dessa vez! Era {}.').replace('{}', game.n), { ask: true, ms: 0 }); game = null; }
      else { body.trick(DARK ? 'sigh' : 'tickle'); say(tx(DARK ? (g < game.n ? 'Mais alto. Presta atenção.' : 'Mais baixo. Tá difícil?') : (g < game.n ? 'Mais alto! Tenta de novo.' : 'Mais baixo! Tenta de novo.')), { ask: true, ms: 0 }); }
      return;
    }
    game = null; ask(t, 'mascot');
  });
  // pedra, papel e tesoura: três botões dentro do balão
  function showRps() {
    const ICON = { rock: '✊', paper: '✋', scissors: '✌️' }, NAME = { rock: tx('Pedra'), paper: tx('Papel'), scissors: tx('Tesoura') };
    const row = h('div', { class: 'rps' }, ...Object.keys(ICON).map(k => h('button', { type: 'button', title: NAME[k], 'aria-label': NAME[k], onclick: () => {
      const me = ['rock', 'paper', 'scissors'][Math.floor(Math.random() * 3)], win = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
      const res = k === me ? tx(DARK ? 'Empate. Que sem graça.' : 'Empate!') : win[k] === me ? tx(DARK ? 'Você ganhou. Foi sorte.' : 'Você ganhou!') : tx(DARK ? 'Eu ganhei. Óbvio.' : 'Eu ganhei!');
      if (DARK) body.trick(win[k] === me ? 'glare' : k === me ? 'sigh' : 'loom'); else { body.trick(win[me] === k ? 'dance' : k === me ? 'nod' : 'tickle'); if (win[k] === me) hearts(); }
      say(`${ICON[k]} × ${ICON[me]} — ${NAME[me]}. ${res}`, { ask: true, ms: 0 }); game = null; lastPlay = Date.now();
    } }, ICON[k])));
    btext.append(row); placeBubble();
  }
  // saudade: muito tempo sem brincar (com você por perto), ele pede atenção — no máximo a cada 2 h
  setInterval(() => {
    if (!S.mascot.tricks || !S.mascot.talk || body.mood !== 'idle' || bubble.classList.contains('on')) return;
    if (Date.now() - lastPlay > 2 * 3600e3) { lastPlay = Date.now(); body.trick(DARK ? 'sigh' : 'wave'); say(pick(own('idle', DARK ? [tx('Finalmente, silêncio… Você ainda existe?'), tx('Sumiu, hein? Não que eu tenha sentido falta.'), tx('Ah, você de novo.')] : [tx('Tô com saudade! Faz carinho em mim? 🥺'), tx('Ei, vamos brincar? Clique em mim!'), tx('Psiu! Tô aqui se precisar.')])), { ms: 7000 }); }
  }, 60000);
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
    if (rec || chase || game || thrown || ['thinking', 'working', 'scanning', 'talking', 'listening'].includes(body.mood)) return; // não dorme no meio de uma brincadeira
    const h = new Date().getHours(), night = S.mascot.sleepAtNight && (h >= 0 && h < 6);
    const sleepy = s.idle > 300000 || (night && s.idle > 60000);
    $('#zzz').classList.toggle('on', sleepy);
    if (sleepy && body.mood !== 'sleep' && !dozing) { dozing = true; setTimeout(() => { dozing = false; }, 1500); say(pick(own('sleep', [tx(DARK ? 'Vou dormir. Não me incomode.' : 'Aaaah… (bocejo) Vou tirar um cochilo.')])), { ms: 3000 }); body.trick(DARK ? 'sigh' : 'nod'); setTimeout(() => body.setMood('sleep'), 1200); target = { ...home }; chase = null; }
    else if (!sleepy && body.mood === 'sleep') { body.setMood('idle'); body.bump(1); say(pick(own('wake', [tx(DARK ? 'Voltou. Que pena.' : 'Opa! Voltei.')])), { ms: 2500 }); }
  });

  nyx.on('sense', s => { const on = s.media?.status === 'Playing'; if (on && !musicOn && S.mascot.tricks) nextTrick = performance.now() + 2000; musicOn = on; });
  nyx.on('mascotJoke', () => { body.trick('nod'); });
  nyx.on('tools', () => { if (body.mood === 'idle') body.trick('nod'); });
  nyx.on('settings', s => { S = s; applyTheme(s); setSize(); body.setAccent(accentOf(s)); body.setTint(s.mascot.color); keepIn(home); keepIn(target); });
  addEventListener('resize', () => { keepIn(home); target = { ...home }; });
  setTimeout(() => { body.bump(1); say(greeting(), { ms: 4000 }); }, 1200);
})();
