// Tela Segurança.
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

