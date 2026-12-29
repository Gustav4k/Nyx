// Tela Ajustes.
// ============ AJUSTES ============
const SECTIONS = [['help', 'Como usar', 'help'], ['look', 'Aparência', 'eye'], ['island', 'Ilha dinâmica', 'spark'], ['mascot', 'Mascote', 'ghost'], ['ai', 'Inteligência', 'chat'], ['claude', 'Claude Code', 'terminal'], ['perms', 'Permissões', 'shield'], ['logins', 'Senhas e logins', 'lock'], ['voice', 'Voz', 'mic'], ['keys', 'Atalhos', 'keyboard'], ['weather', 'Clima', 'cloud'], ['system', 'Sistema', 'cpu'], ['updates', 'Atualizações', 'download'], ['errors', 'Erros', 'alert'], ['history', 'Histórico', 'clock'], ['data', 'Dados e privacidade', 'eyeoff']];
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
      h('button', { class: 'btn sm ghost', 'aria-label': 'Apagar', html: icon('trash', 13), onclick: async () => { if (await confirmDo('Apagar esta imagem?', h('p', { translate: 'no' }, x.name), 'Apagar', true)) { await nyx.call('mascot:remove', x.id); paint(); } } })))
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
// onde pegar a chave de cada serviço
const KEY_URL = { anthropic: 'https://console.anthropic.com/settings/keys', openai: 'https://platform.openai.com/api-keys', gemini: 'https://aistudio.google.com/apikey', groq: 'https://console.groq.com/keys', openrouter: 'https://openrouter.ai/keys', deepseek: 'https://platform.deepseek.com/api_keys', mistral: 'https://console.mistral.ai/api-keys', xai: 'https://console.x.ai', nvidia: 'https://build.nvidia.com/settings/api-keys', together: 'https://api.together.ai/settings/api-keys', fireworks: 'https://fireworks.ai/account/api-keys', cerebras: 'https://cloud.cerebras.ai', sambanova: 'https://cloud.sambanova.ai/apis', perplexity: 'https://www.perplexity.ai/settings/api', cohere: 'https://dashboard.cohere.com/api-keys', huggingface: 'https://huggingface.co/settings/tokens', moonshot: 'https://platform.moonshot.ai/console/api-keys', lmstudio: 'https://lmstudio.ai' };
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
          need ? h('div', { class: 'row wrap', style: { gap: '8px' } }, keyIn, h('button', { class: 'btn pri', onclick: async () => { try { await nyx.call('secret:set', id, keyIn.value.trim()); keyIn.value = ''; checkKey(id); } catch (e) { toast('Chave', e.message); } } }, 'Salvar'),
            KEY_URL[id] ? h('button', { class: 'btn sm ghost', onclick: () => nyx.call('open:url', KEY_URL[id]) }, 'Onde pego a chave?') : null) : null,
          id && !need ? h('span', { class: 'pill ok' }, 'Ligado: a conversa simples responde em menos de 1 s') : null);
      };
      paint(); nyx.on('settings', () => { if (box.isConnected) paint(); });
      return opt('Respostas instantâneas', 'O Claude Code pode levar vários segundos para responder. Com uma chave grátis da Groq ou da Cerebras, as conversas do dia a dia respondem na hora; tarefas, arquivos e ferramentas continuam no Claude Code.', box, true);
    };
    const paintKey = () => {
      const id = S.ai.provider, p = S.providers[id];
      keyBox.replaceChildren();
      if (id === 'claude-code') { keyBox.append(opt('Usando o Claude Code', 'O Nyx conversa pelo Claude Code instalado no PC, com o seu login. Para tarefas com ferramentas e conectores, use a aba "Claude Code" do chat.', h('span'), true), opt('Rapidez das respostas', 'Rápido responde em poucos segundos; Máximo pensa melhor, mas demora mais.', seg('ai.ccModel', [['haiku', 'Rápido'], ['sonnet', 'Equilibrado'], ['opus', 'Máximo']])), turboOpt()); return; }
      if (id === 'custom') keyBox.append(opt('Endereço da API', 'Qualquer serviço no formato da OpenAI (chat completions). Ex.: https://api.together.xyz/v1 ou http://localhost:1234/v1. A chave é opcional para servidores no seu PC.', textField('ai.customUrl', 'https://…/v1', { mono: true }), true));
      if (p.key) {
        const inp = h('input', { class: 'field mono', type: 'password', placeholder: S.secrets[id] ? 'Chave salva (' + S.secrets[id] + ') — cole outra para trocar' : 'Cole a chave aqui', autocomplete: 'off', spellcheck: 'false' });
        keyBox.append(opt('Chave de API de ' + p.name, 'Guardada cifrada pelo Windows neste PC. Nunca aparece de novo na tela.', h('div', { class: 'keyrow' }, inp,
          h('button', { class: 'btn pri', onclick: async () => { if (!inp.value.trim()) return; try { await nyx.call('secret:set', id, inp.value.trim()); inp.value = ''; checkKey(id); } catch (e) { toast('Chave', e.message); } } }, 'Salvar'),
          S.secrets[id] ? h('button', { class: 'btn danger', onclick: async () => { if (await confirmDo('Apagar a chave?', 'O Nyx deixa de usar ' + p.name + ' até você colar outra.', 'Apagar', true)) nyx.call('secret:set', id, ''); } }, 'Apagar') : h('span')), true),
          KEY_URL[id] ? h('div', {}, h('button', { class: 'btn sm ghost', onclick: () => nyx.call('open:url', KEY_URL[id]) }, 'Onde pego a chave?')) : null);
      }
      const model = h('input', { class: 'field mono', value: S.ai.model, placeholder: id === 'anthropic' ? 'claude-opus-5-5 (padrão)' : 'vazio = escolho um sozinho', list: 'mlist' });
      const dl = h('datalist', { id: 'mlist' });
      model.onchange = () => set('ai.model', model.value.trim());
      keyBox.append(opt('Modelo', 'Deixe vazio para o Nyx escolher.', h('div', { class: 'keyrow' }, model, dl, h('button', { class: 'btn', onclick: async e => { const bt = e.currentTarget; bt.disabled = true; try { const l = await nyx.call('ai:models', id); dl.replaceChildren(...l.map(m => h('option', { value: m }))); toast(l.length + ' modelos', 'Toque no campo para escolher.'); } catch (err) { toast('Modelos', err.message); } bt.disabled = false; } }, 'Listar modelos')), true));
      if (id === 'anthropic') keyBox.append(opt('Esforço de raciocínio', 'Mais esforço = respostas mais pensadas e mais lentas.', seg('ai.effort', [['low', 'Baixo'], ['medium', 'Médio'], ['high', 'Alto'], ['xhigh', 'Muito alto']])));
    };
    b.append(opt('Assistente de configuração', 'Passo a passo para quem não sabe qual IA escolher: testa na hora e mostra o que falta.', h('button', { class: 'btn', onclick: aiWizard }, 'Abrir o assistente')),
      opt('Cérebro do Nyx', 'Quem responde no chat do Nyx, no balão do fantasma e na ilha. Pode trocar quando quiser.', h('div', { class: 'sec' }, provs, h('p', { class: 'ai-note' }, h('b', {}, 'IAs permitidas: '), 'Claude Code (sua conta), Anthropic (Claude), OpenAI (ChatGPT), Google Gemini, Groq, OpenRouter, DeepSeek, Mistral, xAI (Grok), NVIDIA NIM, Together AI, Fireworks AI, Cerebras, SambaNova, Perplexity, Cohere, Hugging Face, Moonshot (Kimi), LM Studio e Ollama. Em “Outra IA” vale qualquer serviço compatível com a OpenAI, como vLLM. Não funcionam serviços com formato próprio, sem esse padrão.')), true), keyBox,
      opt('Personalidade', 'Como o Nyx deve falar e agir com você (ex.: "fale curto e com humor", "me chame de chefe").', textField('ai.persona', 'Escreva aqui…', { area: true }), true),
      opt('O Nyx pode ver dados do PC', 'Uso de CPU/RAM, discos, música e alertas vão junto com suas perguntas para a IA escolhida.', h('div', { class: 'row wrap' }, previewBtn(), sw('perms.aiSeesSystem'))));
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
      opt('IA pode ver dados do PC', 'Uso de CPU/RAM, discos, música e alertas vão junto com as perguntas.', h('div', { class: 'row wrap' }, previewBtn(), sw('perms.aiSeesSystem'))),
      opt('Rodar programas em tarefas', 'Ligado, a IA pode rodar Python, Node e outros programas no seu usuário para criar Word, Excel, gráficos e vídeos. Desligado, ela só escreve arquivos. Não há isolamento: ligue só se confiar no pedido.', sw('perms.runPrograms')),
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

