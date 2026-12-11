// Nyx no Android: Conversar, Recursos, Ajustes e Como usar. Sem ilha nem mascote (só existem no PC).
// Tudo o que é guardado (ajustes, conversa, recursos e chaves) passa pelo plugin nativo Vault, cifrado com o Keystore do Android.
const APP_VERSION = '1.1.0';
const REPO = 'Gustav4k/Nyx';
const CAP = window.Capacitor;
const native = !!CAP?.isNativePlatform?.();
// shortcut: fora do celular (teste no navegador) o "cofre" é o localStorage, sem cifra; no aparelho é sempre o Keystore
const Vault = native ? CAP.registerPlugin('Vault') : {
  get: async ({ key }) => ({ value: localStorage.getItem('v:' + key) }),
  set: async ({ key, value }) => { localStorage.setItem('v:' + key, value); },
  remove: async ({ key }) => { localStorage.removeItem('v:' + key); },
  alarm: async a => { console.log('alarme (teste)', a); },
  open: async ({ url }) => { window.open(url, '_blank', 'noopener'); },
};
const Notif = native ? CAP.registerPlugin('LocalNotifications') : null;
const vget = async (k, def) => { try { const { value } = await Vault.get({ key: k }); return value == null ? def : JSON.parse(value); } catch { return def; } };
const vset = (k, v) => Vault.set({ key: k, value: JSON.stringify(v) });
window.nyx = { call: async n => { if (n === 'reload') location.reload(); }, on() {} }; // o common.js do PC pede "reload" ao trocar o idioma

// ---------- provedores (mesma lista do PC, sem os que rodam no próprio PC) ----------
const PROV = {
  groq: { name: 'Groq', base: 'https://api.groq.com/openai/v1', url: 'https://console.groq.com/keys' },
  cerebras: { name: 'Cerebras', base: 'https://api.cerebras.ai/v1', url: 'https://cloud.cerebras.ai' },
  gemini: { name: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai', url: 'https://aistudio.google.com/apikey' },
  openrouter: { name: 'OpenRouter', base: 'https://openrouter.ai/api/v1', url: 'https://openrouter.ai/keys' },
  anthropic: { name: 'Anthropic (Claude)', anthropic: true, model: 'claude-opus-5-5', url: 'https://console.anthropic.com/settings/keys' },
  openai: { name: 'OpenAI', base: 'https://api.openai.com/v1', url: 'https://platform.openai.com/api-keys' },
  deepseek: { name: 'DeepSeek', base: 'https://api.deepseek.com/v1', url: 'https://platform.deepseek.com/api_keys' },
  mistral: { name: 'Mistral', base: 'https://api.mistral.ai/v1', url: 'https://console.mistral.ai/api-keys' },
  xai: { name: 'xAI (Grok)', base: 'https://api.x.ai/v1', url: 'https://console.x.ai' },
  nvidia: { name: 'NVIDIA NIM', base: 'https://integrate.api.nvidia.com/v1', url: 'https://build.nvidia.com/settings/api-keys' },
  together: { name: 'Together AI', base: 'https://api.together.xyz/v1', url: 'https://api.together.ai/settings/api-keys' },
  fireworks: { name: 'Fireworks AI', base: 'https://api.fireworks.ai/inference/v1', url: 'https://fireworks.ai/account/api-keys' },
  sambanova: { name: 'SambaNova', base: 'https://api.sambanova.ai/v1', url: 'https://cloud.sambanova.ai/apis' },
  perplexity: { name: 'Perplexity', base: 'https://api.perplexity.ai', models: ['sonar', 'sonar-pro'], url: 'https://www.perplexity.ai/settings/api' },
  moonshot: { name: 'Moonshot (Kimi)', base: 'https://api.moonshot.ai/v1', url: 'https://platform.moonshot.ai/console/api-keys' },
};
const CHAT_MODEL = /gpt|claude|gemini|llama|mixtral|mistral|deepseek|grok|qwen|gemma|phi|command|nemotron|kimi|moonshot|glm|sonar|oss/i;
const NOT_CHAT = /embed|whisper|tts|audio|image|dall|moderation|rerank|transcri|guard|realtime|search/i;
const DEF = { lang: 'pt', provider: 'groq', model: '', theme: { accent: '#4c8dff', base: 'midnight', glass: false, radius: 18, font: 'segoe', scale: 1, motion: 1, particles: false, blur: true } };
let S = DEF;
const ST = { route: 'chat' };
const T = s => NyxI18n.tr(s, S.lang);

function toast(title, body) {
  const el = h('div', { class: 'toast', role: 'status' }, h('b', {}, title), body ? h('span', {}, body) : null);
  $('#toasts').append(el); setTimeout(() => el.remove(), 4200);
}
async function saveSettings(patch) { S = { ...S, ...patch, theme: { ...S.theme, ...(patch.theme || {}) } }; await vset('settings', S); applyTheme(S); }

// ---------- IA ----------
const modelCache = {};
async function pickModel(id, key) {
  const p = PROV[id];
  if (S.model && S.provider === id) return S.model;
  if (p.model) return p.model;
  if (p.models) return p.models[0];
  if (modelCache[id]) return modelCache[id];
  const r = await fetch(p.base + '/models', { headers: { Authorization: 'Bearer ' + key } });
  if (r.status === 401 || r.status === 403) throw new Error(T('Chave inválida. Confira em Ajustes.'));
  if (!r.ok) throw new Error(p.name + ' ' + T('respondeu') + ' ' + r.status);
  const list = ((await r.json()).data || []).map(m => String(m.id)).filter(m => CHAT_MODEL.test(m) && !NOT_CHAT.test(m)).sort();
  if (!list.length) throw new Error(T('Nenhum modelo de conversa encontrado. Escreva um em Ajustes.'));
  return (modelCache[id] = list.find(m => /mini|flash|small|instant|8b|haiku/i.test(m)) || list[0]);
}
async function askAI(history) {
  const id = S.provider, p = PROV[id], key = await vget('key:' + id, '');
  if (!p) throw new Error(T('Escolha uma IA em Ajustes.'));
  if (!key) throw new Error(T('Falta a chave de API. Vá em Ajustes.'));
  const system = `Você é o Nyx, um assistente pessoal no celular. Hoje é ${new Date().toLocaleString(LOC())}. Responda no idioma do usuário (${S.lang}), de forma curta, clara e amigável.`;
  const model = await pickModel(id, key);
  if (p.anthropic) { // sem SDK aqui: a página do celular não tem empacotador; HTTP direto
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model, max_tokens: 4096, system, messages: history }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 401 ? T('Chave inválida. Confira em Ajustes.') : 'Anthropic: ' + (j.error?.message || r.status));
    if (j.stop_reason === 'refusal') return T('(O modelo recusou este pedido.)');
    return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  }
  const r = await fetch(p.base + '/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, ...history] }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 401 ? T('Chave inválida. Confira em Ajustes.') : p.name + ': ' + String(j.error?.message || r.status).slice(0, 200));
  return j.choices?.[0]?.message?.content || '';
}

// ---------- telas ----------
const VIEWS = {};
let chat = [];
VIEWS.chat = async v => {
  v.classList.add('chat');
  const list = h('div', { class: 'msgs' }), typing = h('div', { class: 'typing', hidden: true }, T('Nyx está pensando…'));
  const paint = () => {
    list.replaceChildren(...(chat.length ? chat.map(m => h('div', { class: 'msg' + (m.role === 'user' ? ' user' : '') }, h('div', { class: 'bub' + (m.err ? ' err' : ''), html: m.role === 'user' ? esc(m.content).replace(/\n/g, '<br>') : md(m.content) })))
      : [h('div', { class: 'empty', html: icon('chat', 34) + '<div>' + esc(T('Pergunte qualquer coisa ao Nyx.')) + '</div>' })]));
    list.scrollTop = list.scrollHeight;
  };
  const box = h('textarea', { class: 'field', rows: 1, placeholder: T('Escreva para o Nyx…'), maxlength: 8000, 'aria-label': T('Mensagem') });
  box.oninput = () => { box.style.height = 'auto'; box.style.height = Math.min(140, box.scrollHeight) + 'px'; };
  const sendB = h('button', { class: 'btn pri', 'aria-label': T('Enviar'), html: icon('send', 18) });
  sendB.onclick = async () => {
    const text = box.value.trim(); if (!text || sendB.disabled) return;
    box.value = ''; box.oninput(); chat.push({ role: 'user', content: text }); paint();
    sendB.disabled = true; typing.hidden = false;
    try { chat.push({ role: 'assistant', content: await askAI(chat.filter(m => !m.err).slice(-20).map(({ role, content }) => ({ role, content }))) }); }
    catch (e) { chat.push({ role: 'assistant', content: e.message || String(e), err: true }); }
    sendB.disabled = false; typing.hidden = true; chat = chat.slice(-60); await vset('chat', chat); paint();
  };
  $('#title').append(h('button', { class: 'btn sm ghost', style: { marginLeft: '10px' }, onclick: async () => { chat = []; await vset('chat', chat); paint(); } }, T('Nova conversa')));
  v.append(h('div', { style: { display: 'grid', gridTemplateRows: 'minmax(0,1fr) auto', minHeight: 0 } }, list, typing), h('div', { class: 'composer' }, box, sendB));
  paint();
};

let TOOLS = null;
const NOTIF_TIMER = 9001;
async function notifOk() { if (!Notif) return false; let p = await Notif.checkPermissions(); if (p.display !== 'granted') p = await Notif.requestPermissions(); return p.display === 'granted'; }
async function scheduleReminders() {
  if (!Notif) return;
  const pend = (await Notif.getPending()).notifications.filter(n => n.id >= 1000 && n.id < 2000);
  if (pend.length) await Notif.cancel({ notifications: pend.map(n => ({ id: n.id })) });
  const due = TOOLS.reminders.filter(r => !r.done && r.at > Date.now()).slice(0, 900);
  if (due.length && await notifOk()) await Notif.schedule({ notifications: due.map((r, i) => ({ id: 1000 + i, title: T('Lembrete'), body: r.text, schedule: { at: new Date(r.at), allowWhileIdle: true } })) });
}
const toolsApi = {
  platform: 'android',
  load: async () => {
    TOOLS = { alarms: [], reminders: [], notes: '', todos: [], timer: null, ...(await vget('tools', {})) };
    if (TOOLS.timer && TOOLS.timer.endsAt < Date.now()) TOOLS.timer = null;
    TOOLS.reminders.forEach(r => { if (r.at <= Date.now()) r.done = true; });
    return TOOLS;
  },
  save: async patch => { Object.assign(TOOLS, patch); await vset('tools', TOOLS); if ('reminders' in patch) await scheduleReminders().catch(e => toast(T('Lembrete'), e.message)); return TOOLS; },
  timer: async (sec, label) => {
    if (Notif) await Notif.cancel({ notifications: [{ id: NOTIF_TIMER }] }).catch(() => {});
    TOOLS.timer = sec > 0 ? { endsAt: Date.now() + sec * 1000, label: String(label || '').slice(0, 40) } : null;
    if (TOOLS.timer && await notifOk()) await Notif.schedule({ notifications: [{ id: NOTIF_TIMER, title: TOOLS.timer.label || T('Timer'), body: T('Acabou o tempo'), schedule: { at: new Date(TOOLS.timer.endsAt), allowWhileIdle: true } }] });
    await vset('tools', TOOLS); return TOOLS.timer;
  },
  timerStop: () => toolsApi.timer(0),
  systemAlarm: a => { const [hour, minute] = a.time.split(':').map(Number); return Vault.alarm({ hour, minute, days: a.days.map(d => d + 1), label: a.label || 'Nyx' }); }, // Calendar: domingo = 1
};
VIEWS.tools = v => NyxTools.render(v, toolsApi);

function opt(title, desc, ctrl) { return h('div', { class: 'opt' }, h('div', { class: 'l' }, h('b', {}, T(title)), desc ? h('span', {}, T(desc)) : null), h('div', { class: 'c' }, ctrl)); }
function segOf(items, cur, pick) {
  const box = h('div', { class: 'seg' });
  for (const [val, label] of items) { const b = h('button', { class: val === cur ? 'on' : '', translate: 'no' }, label); b.onclick = () => { box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); pick(val); }; box.append(b); }
  return box;
}
function newer(a, b) { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; }
async function checkUpdate() {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  const j = await r.json(), ver = String(j.tag_name || '').replace(/^v/, ''), apk = (j.assets || []).find(a => /\.apk$/i.test(a.name));
  return { ver, newer: !!ver && newer(ver, APP_VERSION) && !!apk, url: apk?.browser_download_url };
}
VIEWS.settings = async v => {
  const keyIn = h('input', { class: 'field', type: 'password', autocomplete: 'off', placeholder: T('Cole a chave aqui'), 'aria-label': T('Chave de API') });
  const keyState = h('span', { class: 'pill' }), keyLink = h('button', { class: 'btn sm ghost' }, T('Onde pego a chave?'));
  const paintKey = async () => { const has = !!(await vget('key:' + S.provider, '')); keyState.className = 'pill' + (has ? ' ok' : ' warn'); keyState.textContent = T(has ? 'Chave guardada' : 'Sem chave'); };
  keyLink.onclick = () => Vault.open({ url: PROV[S.provider].url });
  const saveKey = h('button', { class: 'btn pri', onclick: async () => { const k = keyIn.value.trim(); if (!k) return; await vset('key:' + S.provider, k.slice(0, 400)); keyIn.value = ''; paintKey(); toast(T('Chave guardada'), PROV[S.provider].name); } }, T('Salvar'));
  const model = h('input', { class: 'field', value: S.model, placeholder: T('Automático'), maxlength: 120, 'aria-label': T('Modelo') });
  model.onchange = () => saveSettings({ model: model.value.trim() });
  const upd = h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, T('Versão') + ' ' + APP_VERSION));
  const updB = h('button', { class: 'btn', onclick: async () => {
    updB.disabled = true;
    try { const u = await checkUpdate(); upd.querySelector('.res')?.remove();
      upd.append(u.newer ? h('button', { class: 'btn pri res', onclick: () => Vault.open({ url: u.url }) }, T('Baixar') + ' ' + u.ver) : h('span', { class: 'pill ok res' }, T('Você está na versão mais nova'))); }
    catch (e) { toast(T('Atualizações'), e.message); }
    updB.disabled = false;
  } }, T('Procurar'));
  upd.append(updB);
  const accents = ['#4c8dff', '#8b5cf6', '#ec4899', '#ef4444', '#f59e0b', '#22c55e', '#14b8a6', '#94a3b8'];
  const colors = h('div', { class: 'row wrap' }, ...accents.map(c => h('button', { 'aria-label': c, style: { width: '34px', height: '34px', borderRadius: '50%', border: c === S.theme.accent ? '3px solid #fff' : '0', background: c }, onclick: () => saveSettings({ theme: { accent: c } }).then(() => go('settings')) })));
  v.append(h('div', { style: { display: 'grid', gap: '10px' } },
    opt('Inteligência', 'A IA que responde no celular. Groq e Cerebras são grátis e as mais rápidas.', segOf(Object.entries(PROV).map(([id, p]) => [id, p.name]), S.provider, async id => { await saveSettings({ provider: id, model: '' }); model.value = ''; paintKey(); })),
    opt('Chave de API', 'Fica cifrada no cofre do Android e só vai para a IA escolhida.', h('div', { style: { display: 'grid', gap: '8px' } }, h('div', { class: 'row' }, keyIn, saveKey), h('div', { class: 'row wrap' }, keyState, keyLink))),
    opt('Modelo', 'Vazio = o Nyx escolhe um rápido sozinho.', model),
    opt('Idioma', null, segOf([['pt', 'Português'], ['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano']], S.lang, l => saveSettings({ lang: l }))),
    opt('Cor de destaque', null, colors),
    opt('Atualizações', 'Procura uma versão nova do Nyx para Android no GitHub.', upd)));
  paintKey();
};
VIEWS.help = v => {
  const { items, labels } = NyxHelp(S.lang, 'android');
  v.append(h('p', { class: 'muted', style: { margin: '0 0 10px' }, translate: 'no' }, labels[3]), h('div', { style: { display: 'grid', gap: '10px' }, translate: 'no' }, ...items.map(([ic, title, how, works]) => h('details', { class: 'card' },
    h('summary', { style: { cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 600 }, html: icon(ic, 17) + esc(title) }),
    h('p', { style: { margin: '10px 0 6px', lineHeight: 1.55 } }, how), h('p', { class: 'muted', style: { margin: 0, lineHeight: 1.55 } }, h('b', {}, labels[1] + ': '), works)))));
};

const TABS = [['chat', 'Conversar', 'chat'], ['tools', 'Recursos', 'grid'], ['settings', 'Ajustes', 'gear'], ['help', 'Como usar', 'eye']];
function go(r) {
  ST.route = r; sessionStorage.setItem('nyxRoute', r);
  const v = $('#view'); v.className = ''; v.replaceChildren(); v.scrollTop = 0;
  $('#title').replaceChildren(T(TABS.find(t => t[0] === r)[1]));
  $('#tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.r === r));
  VIEWS[r](v);
}
(async () => {
  S = { ...DEF, ...(await vget('settings', {})) }; S.theme = { ...DEF.theme, ...(S.theme || {}) };
  if (!PROV[S.provider]) S.provider = DEF.provider;
  applyTheme(S);
  chat = (await vget('chat', [])).slice(-60);
  for (const [id, label, ic] of TABS) $('#tabs').append(h('button', { 'data-r': id, onclick: () => go(id), html: icon(ic, 21) + `<span>${esc(label)}</span>` }));
  go(sessionStorage.getItem('nyxRoute') || 'chat');
  checkUpdate().then(u => { if (u.newer) toast(T('Nova versão do Nyx'), u.ver + ' · ' + T('Ajustes → Atualizações')); }).catch(() => {});
})();
