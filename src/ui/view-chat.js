// Tela Conversar.
// ============ CHAT ============
const SUGS = { nyx: ['Por que meu PC está lento?', 'O que está ocupando mais espaço?', 'Meu PC tem vírus?', 'Me dá uma dica de produtividade no Windows', 'Que música está tocando?', 'Me conta algo curioso'],
  claude: ['Organize minha pasta Downloads por tipo de arquivo (me mostre o plano antes)', 'Liste os 10 maiores arquivos da minha pasta de usuário', 'Crie um script que faça backup da pasta Documentos', 'Explique o que é cada programa que inicia com o Windows'],
  cowork: ['Organize os arquivos da minha área de trabalho em pastas', 'Faça uma planilha com os gastos deste mês', 'Resuma os PDFs desta pasta em um documento', 'Monte um relatório com os arquivos que eu anexar'] };
VIEWS.chat = v => {
  v.classList.add('flush');
  const tab = ST.chatTab, isCC = tab === 'claude' || S.ai.provider === 'claude-code';
  const brain = tab === 'cowork' ? 'Abre no app Claude' : tab === 'claude' ? 'Claude Code · ' + modeName(S.claude.permissionMode) : 'Cérebro: ' + (S.providers[S.ai.provider]?.name || S.ai.provider);
  const tabs = h('div', { class: 'seg' }, ...[['nyx', 'Nyx'], ['claude', 'Claude Code'], ['cowork', 'Claude Cowork']].map(([id, l]) => h('button', { class: tab === id ? 'on' : '', onclick: () => { ST.chatTab = id; go('chat'); } }, l)));
  const head = h('div', { class: 'chat-head' }, tabs, h('span', { class: 'pill', style: { cursor: 'pointer' }, onclick: () => tab !== 'cowork' && go(tab === 'claude' ? 'settings:claude' : 'settings:ai'), html: icon(tab === 'claude' ? 'terminal' : 'spark', 13) + esc(brain) }),
    h('span', { class: 'sp' }), h('button', { class: 'btn sm', html: icon('chat', 14) + 'Conversas', title: 'Conversas anteriores', onclick: showHistory }),
    h('button', { class: 'btn sm', html: icon('plus', 14) + 'Nova conversa', onclick: () => { if (!ST.chats[tab].length) return; nyx.call('chat:clear', tab).then(() => toast('Conversa guardada', 'Ela fica em “Conversas” se quiser voltar.')).catch(e => toast('Nova conversa', e.message)); } }));
  const sub = h('div', { class: 'chat-sub' });
  if (tab === 'claude') {
    sub.append(h('button', { class: 'pill', style: { border: 0, cursor: 'pointer' }, html: icon('folder', 13) + esc(S.claude.cwd || ST.home), title: 'Pasta onde o Claude Code trabalha', onclick: async () => { const p = await nyx.call('pick:folder', 'Pasta de trabalho do Claude Code'); if (p) { await set('claude.cwd', p); go('chat'); } } }));
    sub.append(h('button', { class: 'pill', style: { border: 0, cursor: 'pointer' }, html: icon('spark', 13) + 'Skills' + (ST.skills?.list.length ? ` (${ST.skills.list.length})` : ''), title: 'Suas skills do Claude Code', onclick: showSkills }));
    if (S.claude.permissionMode === 'bypassPermissions') sub.append(h('span', { class: 'pill bad' }, 'Liberdade total: ele age sem perguntar'));
  }
  if (tab === 'cowork') sub.append(h('button', { class: 'pill', style: { border: 0, cursor: 'pointer' }, html: icon('plug', 13) + 'Meus conectores', title: 'Os conectores da sua conta, que o Cowork usa', onclick: () => nyx.call('cowork:connectors') }));
  if (tab === 'nyx' && S.ai.provider === 'claude-code') { // rapidez do Nyx, trocável no meio da conversa (vale a partir da próxima mensagem)
    const sp = seg('ai.ccModel', [['haiku', 'Rápido'], ['sonnet', 'Equilibrado'], ['opus', 'Máximo']]); sp.title = 'Rápido responde em poucos segundos; Máximo pensa melhor, mas demora mais.';
    sub.append(sp);
  }
  if (isCC && ST.live.ccWarn) sub.append(h('div', { class: 'banner', style: { margin: 0, width: '100%' } }, h('span', { html: icon('bolt', 16) }), h('span', {}, ST.live.ccWarn)));
  const msgs = h('div', { class: 'msgs', id: 'msgs' });
  const ta = h('textarea', { rows: 1, id: 'cin', maxlength: 20000, placeholder: tab === 'claude' ? 'Peça uma tarefa ao Claude Code…' : tab === 'cowork' ? 'Peça uma tarefa ao Claude Cowork…' : 'Pergunte qualquer coisa ao Nyx…', 'aria-label': 'Mensagem' });
  const mic = h('button', { class: 'cbtn', id: 'cmic', title: 'Falar', html: icon('mic', 18) });
  const sendB = h('button', { class: 'cbtn send', id: 'csend', title: 'Enviar', html: icon('send', 18) });
  const clip = h('button', { class: 'cbtn', id: 'cclip', title: 'Anexar arquivos', 'aria-label': 'Anexar arquivos', html: icon('clip', 18) });
  const chips = h('div', { class: 'chips', translate: 'no' });
  ST.attach = [];
  const paintChips = () => chips.replaceChildren(...ST.attach.map(p => h('span', { class: 'chip', title: p }, h('span', { class: 'ell' }, basename(p)), h('button', { 'aria-label': 'Tirar anexo', html: icon('x', 12), onclick: () => { ST.attach = ST.attach.filter(x => x !== p); paintChips(); } }))));
  const addFiles = ps => { for (const p of ps) if (p && !ST.attach.includes(p) && ST.attach.length < 10) ST.attach.push(p); paintChips(); };
  clip.onclick = async () => addFiles(await nyx.call('pick:files'));
  const comp = h('div', { class: 'composer' }, chips, h('div', { class: 'cbox' }, clip, ta, mic, sendB));
  v.append(h('div', { class: 'chat' }, head, sub, msgs, comp));
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(200, ta.scrollHeight) + 'px'; };
  ta.addEventListener('input', grow);
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendB.click(); } });
  let editing = 0; // "at" da mensagem sendo editada
  const editBar = h('div', { class: 'edit-bar', hidden: true }, h('span', {}, 'Editando: ao enviar, esta mensagem e o que veio depois serão substituídos.'), h('button', { class: 'btn sm ghost', onclick: () => stopEdit(true) }, 'Cancelar edição'));
  comp.prepend(editBar);
  const stopEdit = clear => { editing = 0; editBar.hidden = true; if (clear) { ta.value = ''; ST.attach = []; paintChips(); grow(); } };
  ST.edit = m => {
    if (ST.stream[tab]) return toast('Conversa', 'Espere a resposta terminar (ou toque em parar).');
    editing = m.at; editBar.hidden = false; ta.value = m.text; ST.attach = (m.files || []).map(f => f.path); paintChips(); grow(); ta.focus();
  };
  ta.addEventListener('keydown', e => { if (e.key === 'Escape' && editing) stopEdit(true); });
  sendB.onclick = async () => {
    if (ST.stream[tab]) return nyx.call('chat:stop', tab);
    const t = ta.value.trim(), f = ST.attach, at = editing; if (!t && !f.length) return;
    stopEdit(); ta.value = ''; grow(); ST.attach = []; paintChips();
    if (!await sendChat(t, f, at) && at) { ST.edit({ at, text: t, files: f.map(path => ({ path })) }); } // não enviou: o texto volta
  };
  const chatEl = v.lastChild; // arrastar arquivos para a conversa também anexa
  chatEl.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); chatEl.classList.add('drop'); } });
  chatEl.addEventListener('dragleave', e => { if (!chatEl.contains(e.relatedTarget)) chatEl.classList.remove('drop'); });
  chatEl.addEventListener('drop', e => { e.preventDefault(); chatEl.classList.remove('drop'); addFiles([...e.dataTransfer.files].map(f => nyx.pathOf(f))); });
  mic.onclick = () => voiceInto(ta, mic, () => sendB.click());
  msgs.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) nyx.call('action', b.dataset.act).catch(err => toast('Erro', err.message)); const s = e.target.closest('.sug'); if (s) sendChat(s.textContent); });
  renderMsgs(); paintSend();
  setTimeout(() => ta.focus(), 50);
};
const modeName = m => ({ auto: 'modo auto', acceptEdits: 'só edita arquivos', plan: 'só planeja', bypassPermissions: 'liberdade total', default: 'padrão' }[m] || m);
function renderMsgs() {
  const el = $('#msgs'); if (!el) return;
  const tab = ST.chatTab, list = ST.chats[tab];
  for (const g of ST.view3d) g.destroy(); ST.view3d = [];
  el.replaceChildren();
  if (!list.length && !ST.stream[tab]) {
    const stage = h('div', { class: 'stage' }, h('canvas'));
    el.append(h('div', { class: 'chat-empty' }, stage,
      h('h2', {}, tab === 'claude' ? 'Mande uma tarefa para o Claude Code' : tab === 'cowork' ? 'Mande uma tarefa para o Claude Cowork' : 'Oi! Eu sou o Nyx.'),
      h('p', { class: 'muted', style: { margin: 0, maxWidth: '560px' } }, tab === 'claude' ? 'Ele trabalha na pasta escolhida acima, com as permissões que você definiu, e usa os conectores do seu Claude Code.' : tab === 'cowork' ? 'O Nyx abre o Cowork no app Claude com o seu pedido já escrito; você confere e envia por lá. Anexe arquivos para o Cowork receber as pastas deles.' : 'Pergunte o que quiser: sobre o seu PC, dúvidas do dia a dia, ideias… Eu também consigo agir no PC (sempre perguntando antes).'),
      h('div', { class: 'sugs' }, ...SUGS[tab].map(s => h('button', { class: 'sug' }, s)))));
    const n3 = Nyx3D.create(stage.firstChild, { accent: accentOf(S), tint: S.mascot.color, kind: S.mascot.kind, look: S.mascot });
    ST.view3d.push(n3);
    el.addEventListener('mousemove', e => { const r = stage.getBoundingClientRect(); n3.look((e.clientX - r.left - r.width / 2) / 400, -(e.clientY - r.top - r.height / 2) / 300); });
    return;
  }
  for (const m of list) el.append(msgEl(m, tab));
  const s = ST.stream[tab]; if (s) el.append(s.el);
  el.scrollTop = el.scrollHeight;
}
const msgBtn = (ic, label, title, fn) => h('button', { class: 'hear', title, 'aria-label': title, html: icon(ic, 12) + label, onclick: fn });
const copyBtn = text => msgBtn('copy', 'copiar', 'Copiar mensagem', () => nyx.call('clip:write', text).then(() => toast('Copiado')).catch(e => toast('Erro', e.message)));
function msgEl(m, tab) {
  if (m.role === 'user') return h('div', { class: 'msg user' }, h('div', { style: { minWidth: 0, display: 'grid', justifyItems: 'end', gap: '6px' } }, h('div', { class: 'bub', translate: 'no' }, m.text), fileCards(m.files),
    h('div', { class: 'meta' }, copyBtn(m.text), msgBtn('edit', 'editar', 'Editar mensagem', () => ST.edit?.(m)))));
  const bub = h('div', { class: 'bub' + (m.error ? ' err' : ''), translate: 'no' });
  bub.append(h('div', { html: md(m.text) }));
  if (m.files?.length) bub.append(fileCards(m.files));
  const meta = [];
  if (m.model) meta.push(m.model[0].toUpperCase() + m.model.slice(1)); // qual modelo respondeu (escolhido pela dificuldade)
  if (m.cost) meta.push('US$ ' + m.cost.toFixed(4));
  if (m.denials?.length) meta.push('Bloqueado: ' + m.denials.slice(0, 3).join('; '));
  if (m.at) meta.push(new Date(m.at).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' }));
  const hear = h('button', { class: 'hear', title: 'Ouvir', 'aria-label': 'Ouvir a resposta', html: icon('play', 12) + 'ouvir' });
  hear.onclick = () => { hear.classList.add('on'); NyxVoice.speak(m.text, true, { onEnd: () => hear.classList.remove('on') }).catch(e => { hear.classList.remove('on'); toast('Voz', e.message); }); };
  return h('div', { class: 'msg' + (tab === 'claude' ? ' cc' : '') }, h('div', { class: 'av', html: icon(tab === 'claude' ? 'terminal' : 'ghost', 18) }), h('div', { style: { minWidth: 0 } }, bub, h('div', { class: 'meta' }, ...meta.map(x => h('span', {}, x)), m.text ? copyBtn(m.text.replace(/\s*\[\[acao:[a-z_]+\]\]/g, '')) : null, m.text && !m.error ? hear : null)));
}
// arquivos anexados ou criados: miniatura do Windows (imagem, PDF, vídeo, PPTX…), abrir e mostrar na pasta
function fileCards(files) {
  if (!files?.length) return '';
  return h('div', { class: 'files', translate: 'no' }, ...files.map(f => {
    const th = h('div', { class: 'fthumb', html: icon('file', 26) });
    nyx.call('file:thumb', f.path).then(u => { if (u) th.replaceChildren(h('img', { src: u, alt: '' })); });
    const open = () => nyx.call('file:open', f.path).then(r => { if (r && r !== 'pasta') toast('Não abriu', r); }).catch(e => toast('Arquivo', e.message));
    return h('div', { class: 'fcard', title: f.path },
      h('button', { class: 'fopen', 'aria-label': f.name, onclick: open }, th),
      h('div', { class: 'fmeta' }, h('b', { class: 'ell' }, f.name), h('span', { class: 'muted' }, bytes(f.size)), h('span', { class: 'sp' }),
        h('button', { class: 'btn sm ghost', title: 'Mostrar na pasta', 'aria-label': 'Mostrar na pasta', html: icon('folder', 14), onclick: () => nyx.call('file:show', f.path) })));
  }));
}
// conversas anteriores: abrir uma traz tudo de volta (a atual vai para a lista)
let histBox = null;
// Skills do Claude Code: ver o que cada uma faz e usar com um toque (o pedido fica pronto no campo da aba Claude Code)
async function showSkills() {
  const box = h('div', { class: 'list hist' }), q = h('input', { class: 'field', placeholder: 'Procurar skill…', 'aria-label': 'Procurar skill' });
  const paint = () => {
    const t = q.value.toLowerCase().trim(), items = (ST.skills?.list || []).filter(s => !t || (s.name + ' ' + s.desc).toLowerCase().includes(t));
    if (!items.length) { box.replaceChildren(h('div', { class: 'empty' }, h('span', { html: icon('spark', 28) }), ST.skills?.list.length ? 'Nenhuma skill com esse nome.' : 'Procurando as suas skills…')); return; }
    box.replaceChildren(...items.map(s => h('div', { class: 'item', style: { cursor: 'pointer' }, onclick: () => {
      box.closest('.modal')?._close?.(null); ST.chatTab = 'claude'; go('chat');
      const ta = $('#cin'); if (ta) { ta.value = `Use a skill "${s.name}" para: `; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); ta.dispatchEvent(new Event('input')); }
    } }, h('span', { html: icon('spark', 16) }), h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell', translate: 'no' }, s.name), s.desc ? h('div', { class: 'd', translate: 'no', style: { whiteSpace: 'normal' } }, s.desc) : null))));
  };
  q.oninput = paint; paint();
  const refresh = () => nyx.call('skills:refresh').then(r => { ST.skills = r; paint(); }).catch(e => toast('Skills', e.message));
  if (!ST.skills?.list.length || Date.now() - ST.skills.at > 6 * 3600e3) refresh();
  modal({ title: 'Suas skills', ic: 'spark', wide: true, body: h('div', { class: 'sec' }, h('p', { class: 'muted', style: { margin: 0 } }, 'As skills que o seu Claude Code tem. Toque em uma para pedir uma tarefa com ela na aba Claude Code.'), q, box), buttons: [{ label: 'Atualizar lista', value: 'r', kind: 'ghost' }, { label: 'Fechar', value: null, kind: 'ghost' }] }).then(v => { if (v === 'r') { refresh(); showSkills(); } });
}
async function showHistory() {
  const list = await nyx.call('chat:history');
  const box = h('div', { class: 'list hist' });
  const paint = items => {
    if (!items.length) { box.replaceChildren(h('div', { class: 'empty' }, h('span', { html: icon('chat', 28) }), 'Nenhuma conversa guardada ainda. Ao tocar em “Nova conversa”, a atual aparece aqui.')); return; }
    box.replaceChildren(...items.map(c => {
      const row = h('div', { class: 'item', style: { cursor: 'pointer' } }, h('span', { class: 'pill' + (c.chat !== 'nyx' ? ' warn' : '') }, { claude: 'Claude Code', cowork: 'Claude Cowork' }[c.chat] || 'Nyx'),
        h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell', translate: 'no' }, c.title), h('div', { class: 'd' }, `${new Date(c.at).toLocaleString(LOC(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${c.count} mensagens`)),
        h('button', { class: 'btn sm ghost', title: 'Apagar', 'aria-label': 'Apagar conversa', html: icon('trash', 14), onclick: async e => {
          e.stopPropagation();
          if (!await confirmDo('Apagar esta conversa?', h('p', {}, c.title), 'Apagar', true)) return;
          await nyx.call('chat:delete', c.id); list.splice(list.indexOf(c), 1); row.classList.add('leave'); setTimeout(() => paint(list), dur(450));
        } }));
      row.onclick = async () => { try { const chat = await nyx.call('chat:open', c.id); histBox?._close?.(null); ST.chatTab = chat; go('chat'); } catch (e) { toast('Conversa', e.message); } };
      return row;
    }));
  };
  const q = h('input', { class: 'field', placeholder: 'Procurar nas conversas…', 'aria-label': 'Procurar nas conversas' });
  q.oninput = () => { const t = q.value.toLowerCase().trim(); paint(list.filter(c => !t || c.title.toLowerCase().includes(t))); };
  paint(list);
  const p = modal({ title: 'Conversas anteriores', ic: 'chat', wide: true, body: h('div', { class: 'sec' }, list.length > 6 ? q : null, box), buttons: [{ label: 'Fechar', value: null, kind: 'ghost' }] });
  histBox = box.closest('.modal');
  await p; histBox = null;
}
function paintSend() { const b = $('#csend'); if (!b) return; const busy = !!ST.stream[ST.chatTab]; b.innerHTML = icon(busy ? 'stop' : 'send', 18); b.title = busy ? 'Parar' : 'Enviar'; }
async function sendChat(text, files, replace) {
  const tab = ST.chatTab;
  try { await nyx.call('chat:send', { chat: tab, text, via: 'panel', files, replace }); return true; }
  catch (e) { toast('Não enviei', e.message); return false; }
}
function onChat(ev) {
  const list = ST.chats[ev.chat];
  if (ev.type === 'user') { list.push({ role: 'user', text: ev.text, at: ev.at || Date.now(), files: ev.files?.length ? ev.files : undefined }); if (ST.route === 'chat' && ST.chatTab === ev.chat) { if (list.length === 1) renderMsgs(); else { $('#msgs').append(msgEl(list.at(-1), ev.chat)); $('#msgs').scrollTop = 1e9; } } }
  else if (ev.type === 'start') {
    // em vez dos comandos, uma frase que muda conforme o que a IA está fazendo ("Pensando…", "Gerando o PDF…")
    const label = h('span', {}, 'Pensando…'), body = h('div'), tools = h('div', { class: 'stat', role: 'status' }, h('span', { class: 'dots' }, h('i'), h('i'), h('i')), label);
    const el = h('div', { class: 'msg' + (ev.chat === 'claude' ? ' cc' : '') }, h('div', { class: 'av', html: icon(ev.chat === 'claude' ? 'terminal' : 'ghost', 18) }), h('div', { style: { minWidth: 0 } }, h('div', { class: 'bub' }, tools, body)));
    ST.stream[ev.chat] = { el, body, tools, label, text: '', raf: 0 };
    if (ST.route === 'chat' && ST.chatTab === ev.chat) { $('#msgs').append(el); $('#msgs').scrollTop = 1e9; }
    paintSend();
  } else if (ev.type === 'delta' || ev.type === 'tool') {
    const s = ST.stream[ev.chat]; if (!s) return;
    const say = t => { if (s.label.textContent !== t) { s.label.textContent = t; s.label.classList.remove('swap'); void s.label.offsetWidth; s.label.classList.add('swap'); } };
    if (ev.type === 'tool') say(ev.label || 'Trabalhando…');
    else { s.text += ev.text; say('Escrevendo…'); }
    // junta vários pedaços num só quadro (texto longo não trava a tela)
    if (!s.raf) s.raf = requestAnimationFrame(() => { s.raf = 0; if (s.text) { s.body.innerHTML = md(s.text); s.body.classList.add('typing'); } const m = $('#msgs'); if (m && m.scrollHeight - m.scrollTop - m.clientHeight < 160) m.scrollTop = 1e9; });
  } else if (ev.type === 'done') {
    const s = ST.stream[ev.chat]; delete ST.stream[ev.chat];
    list.push(ev.msg);
    if (s) { cancelAnimationFrame(s.raf); if (s.el.isConnected) s.el.replaceWith(msgEl(ev.msg, ev.chat)); }
    else if (ST.route === 'chat' && ST.chatTab === ev.chat) renderMsgs();
    if ($('#msgs')) $('#msgs').scrollTop = 1e9;
    paintSend();
    if (ST.route !== 'chat') toast(ev.chat === 'claude' ? 'Claude Code respondeu' : 'Nyx respondeu', ev.msg.text.slice(0, 90), 'chat');
  } else if (ev.type === 'quick' && ev.via === 'panel') toast('Nyx', ev.text);
}
async function voiceInto(ta, btn, then) {
  if (!S.voice.enabled || !S.perms.mic) return toast('Voz desligada', 'Ligue em Ajustes → Voz e Permissões.');
  if (btn._rec) return btn._rec.stop();
  try {
    btn.classList.add('rec');
    btn._rec = await NyxVoice.record();
    const pcm = await btn._rec.done; btn._rec = null; btn.classList.remove('rec');
    if (!pcm.length) return toast('Não ouvi nada');
    btn.innerHTML = '<span class="loader"></span>';
    const text = await NyxVoice.transcribe(pcm, S.voice.lang === 'auto' ? null : S.voice.lang);
    btn.innerHTML = icon('mic', 18);
    if (text) { ta.value = (ta.value ? ta.value + ' ' : '') + text; ta.dispatchEvent(new Event('input')); then?.(); }
  } catch (e) { btn._rec = null; btn.classList.remove('rec'); btn.innerHTML = icon('mic', 18); toast('Voz', e.message); }
}

