// Tela Espaço (e os cartões de dicas).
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

