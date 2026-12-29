// Tela Conectores.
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

