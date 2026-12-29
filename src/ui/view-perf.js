// Tela Desempenho.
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

