// Nyx no Android: Início, Conversar, Proteção, Espaço e Recursos (+ Ajustes e Como usar na engrenagem).
// Sem ilha nem mascote (só existem no PC). Tudo o que é guardado passa pelo plugin nativo Vault (cifrado no Keystore).
const APP_VERSION = '1.1.2';
const REPO = 'Gustav4k/Nyx';
const CAP = window.Capacitor;
const native = !!CAP?.isNativePlatform?.();
// shortcut: fora do celular (teste no navegador) o "cofre" é o localStorage, sem cifra, e Device devolve dados de exemplo; no aparelho é sempre o nativo
const Vault = native ? CAP.registerPlugin('Vault') : {
  get: async ({ key }) => ({ value: localStorage.getItem('v:' + key) }),
  set: async ({ key, value }) => { localStorage.setItem('v:' + key, value); },
  remove: async ({ key }) => { localStorage.removeItem('v:' + key); },
  alarm: async a => { console.log('alarme (teste)', a); },
  open: async ({ url }) => { window.open(url, '_blank', 'noopener'); },
};
const Device = native ? CAP.registerPlugin('Device') : {
  storage: async () => ({ total: 128e9, free: 41e9, appCache: 3e6, files: true }),
  askFiles: async () => {},
  scanJunk: async () => ({ apk: [{ path: '/storage/emulated/0/Download/app-antigo.apk', size: 48e6, mtime: Date.now() - 9e9 }], temp: [{ path: '/storage/emulated/0/Download/x.tmp', size: 2e5, mtime: Date.now() }], thumbs: [], big: [{ path: '/storage/emulated/0/Movies/video.mp4', size: 1.2e9, mtime: Date.now() }], old: [], empty: [{ path: '/storage/emulated/0/Pasta vazia', size: 0, mtime: Date.now() }], appCache: 3e6, scanned: 1234 }),
  deleteFiles: async ({ paths }) => ({ freed: 1e6, ok: paths.length, fail: 0 }),
  clearCache: async () => ({ freed: 3e6 }),
  security: async () => ({ total: 42, av: [{ pkg: 'com.kms.free', name: 'Kaspersky' }], device: { lock: true, devOptions: true, adb: false, patch: '2026-09-01', android: '16', sdk: 36 }, apps: [{ pkg: 'com.exemplo.lanterna', name: 'Lanterna Turbo', installer: '', sideloaded: true, risks: ['accessibility', 'overlay'], installed: Date.now() - 864e5 }, { pkg: 'com.whatsapp', name: 'WhatsApp', installer: 'com.android.vending', sideloaded: false, risks: ['notifications'], installed: 0 }] }),
  openSystem: async o => console.log('abrir', o),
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
  anthropic: { name: 'Anthropic (Claude)', anthropic: true, model: 'claude-haiku-5-5', url: 'https://console.anthropic.com/settings/keys' },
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
const DEF = { lang: 'pt', provider: 'groq', model: '', city: 'Brasília', lat: -15.78, lon: -47.93, theme: { accent: '#4c8dff', base: 'midnight', glass: false, radius: 18, font: 'segoe', scale: 1, motion: 1, particles: true, blur: true } };
let S = DEF;
const ST = { route: 'home' };
const T = s => NyxI18n.tr(s, S.lang);

function toast(title, body) {
  const el = h('div', { class: 'toast', role: 'status' }, h('b', {}, title), body ? h('span', {}, body) : null);
  $('#toasts').append(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 4200);
}
// pergunta de confirmação (folha que sobe de baixo)
function ask(title, body, okLabel = 'Confirmar', danger = false) {
  return new Promise(res => {
    const close = v => { m.remove(); res(v); };
    const m = h('div', { class: 'mmodal', role: 'dialog', 'aria-modal': 'true', onclick: e => { if (e.target === m) close(false); } },
      h('div', { class: 'box' }, h('h3', {}, title), body ? h('p', {}, body) : null,
        h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => close(false) }, 'Cancelar'), h('button', { class: 'btn ' + (danger ? 'danger' : 'pri'), onclick: () => close(true) }, okLabel))));
    document.body.append(m);
  });
}
async function saveSettings(patch) { S = { ...S, ...patch, theme: { ...S.theme, ...(patch.theme || {}) } }; await vset('settings', S); applyTheme(S); }

// ---------- fundo animado (o mesmo do PC: aurora + estrelas, meia resolução) ----------
function startBg() {
  const c = $('#bg'), x = c.getContext('2d');
  const stars = Array.from({ length: 55 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + .3, p: Math.random() * 6 }));
  const rs = () => { c.width = innerWidth / 2; c.height = innerHeight / 2; };
  rs(); addEventListener('resize', rs);
  function draw(t) {
    if (!document.hidden) {
      const w = c.width, hh = c.height, acc = S.theme.accent, k = (S.theme.motion || 0) * t / 1000;
      x.clearRect(0, 0, w, hh);
      const blobs = [[.15 + .08 * Math.sin(k * .21), .15 + .1 * Math.cos(k * .17), .7, acc], [.85 + .06 * Math.cos(k * .13), .35 + .12 * Math.sin(k * .19), .6, '#1830ff'], [.5 + .1 * Math.sin(k * .11), .95 + .05 * Math.cos(k * .23), .7, '#0a2a7a']];
      x.globalCompositeOperation = 'lighter';
      for (const [bx, by, br, col] of blobs) { const g = x.createRadialGradient(bx * w, by * hh, 0, bx * w, by * hh, br * Math.max(w, hh)); g.addColorStop(0, col + '33'); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fillRect(0, 0, w, hh); }
      x.globalCompositeOperation = 'source-over';
      if (S.theme.particles) for (const s of stars) { x.globalAlpha = .25 + .35 * (0.5 + 0.5 * Math.sin(s.p + k * 1.3)); x.fillStyle = '#cfe0ff'; x.beginPath(); x.arc(s.x * w, ((s.y + k * .004) % 1) * hh, s.r, 0, 7); x.fill(); }
      x.globalAlpha = 1;
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
const gauge = (id, cls = '') => h('div', { class: 'gauge ' + cls }, h('svg', { viewBox: '0 0 170 170', html: `<circle class="tr" cx="85" cy="85" r="70"/><circle class="v" id="${id}v" cx="85" cy="85" r="70" stroke-dasharray="439.8" stroke-dashoffset="439.8"/>` }),
  h('div', { class: 'lbl' }, h('b', { id: id + 'n' }, '–'), h('span', { id: id + 'l' }, '')));
function setGauge(id, pct, label) {
  const v = $('#' + id + 'v'); if (!v) return;
  requestAnimationFrame(() => { v.style.transition = `stroke-dashoffset ${dur(1300)}ms cubic-bezier(.2,.8,.2,1)`; v.style.strokeDashoffset = 439.8 * (1 - Math.max(0, Math.min(100, pct)) / 100); });
  tween(0, pct, 1300, x => { const b = $('#' + id + 'n'); if (b) b.textContent = Math.round(x); });
  $('#' + id + 'l').textContent = label;
}
const growBar = (el, pct) => requestAnimationFrame(() => requestAnimationFrame(() => { el.style.width = Math.max(0, Math.min(100, pct)) + '%'; }));

// ---------- IA ----------
// Limites de tempo: antes não havia nenhum, e um pedido pendurado deixava a conversa "pensando" para sempre.
// shortcut: o fetch nativo do Capacitor não aceita cancelar; o pedido que estourou o tempo é só ignorado
const withTimeout = (promise, ms, msg) => Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);
// modelos rápidos conhecidos por serviço (o 1º que existir na conta); se nenhum existir, escolhe pelo nome
const FAST = {
  groq: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-20b'],
  cerebras: ['llama-3.3-70b', 'llama3.1-8b', 'gpt-oss-120b'],
  gemini: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'],
  openrouter: ['google/gemini-2.5-flash', 'openai/gpt-4o-mini', 'meta-llama/llama-3.3-70b-instruct'],
  openai: ['gpt-4o-mini', 'gpt-4.1-mini'],
  deepseek: ['deepseek-chat'], mistral: ['mistral-small-latest', 'mistral-large-latest'], xai: ['grok-3-mini', 'grok-3'],
  nvidia: ['meta/llama-3.3-70b-instruct', 'meta/llama-3.1-8b-instruct'], together: ['meta-llama/Llama-3.3-70B-Instruct-Turbo'],
  fireworks: ['accounts/fireworks/models/llama-v3p3-70b-instruct'], sambanova: ['Meta-Llama-3.3-70B-Instruct'], moonshot: ['kimi-latest', 'moonshot-v1-8k'],
};
const SLOW = /thinking|reason|preview|exp|r1|o1|o3|deep-research|vision|guard|tts|embed|compound|agent|search|allam/i; // compound (Groq) é um agente que pesquisa na web: lento para conversa
const modelCache = {};
async function pickModel(id, key) {
  const p = PROV[id];
  if (S.model && S.provider === id) return S.model;
  if (p.model) return p.model;
  if (p.models) return p.models[0];
  if (modelCache[id]) return modelCache[id];
  const saved = await vget('model:' + id, null); // guardado por 1 dia: não pergunta a lista de modelos a cada mensagem
  if (saved && Date.now() - saved.at < 864e5) return (modelCache[id] = saved.model);
  const r = await withTimeout(fetch(p.base + '/models', { headers: { Authorization: 'Bearer ' + key } }), 15000, T('{} não respondeu. Confira a internet ou troque a IA em Ajustes.').replace('{}', p.name));
  if (r.status === 401 || r.status === 403) throw new Error(T('Chave inválida. Confira em Ajustes.'));
  if (!r.ok) throw new Error(p.name + ' ' + T('respondeu') + ' ' + r.status);
  const list = ((await r.json()).data || []).map(m => String(m.id)).filter(m => CHAT_MODEL.test(m) && !NOT_CHAT.test(m));
  if (!list.length) throw new Error(T('Nenhum modelo de conversa encontrado. Escreva um em Ajustes.'));
  const model = (FAST[id] || []).find(m => list.includes(m)) || list.filter(m => !SLOW.test(m)).sort().find(m => /flash|mini|small|instant|turbo|8b|70b|haiku|chat/i.test(m)) || list.filter(m => !SLOW.test(m))[0] || list[0];
  await vset('model:' + id, { model, at: Date.now() });
  return (modelCache[id] = model);
}
async function askAI(history) {
  const id = S.provider, p = PROV[id], key = await vget('key:' + id, '');
  if (!p) throw new Error(T('Escolha uma IA em Ajustes.'));
  if (!key) throw new Error(T('Falta a chave de API. Vá em Ajustes.'));
  const system = `Você é o Nyx, um assistente pessoal no celular. Hoje é ${new Date().toLocaleString(LOC())}. Responda no idioma do usuário (${S.lang}), de forma curta, clara e amigável.`;
  const model = await pickModel(id, key);
  const slow = T('{} demorou demais para responder (mais de 60 s). Tente de novo ou escolha outra IA em Ajustes; Groq e Cerebras costumam responder em 1 a 2 s.').replace('{}', p.name);
  if (p.anthropic) { // sem SDK aqui: a página do celular não tem empacotador; HTTP direto
    const r = await withTimeout(fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model, max_tokens: 1500, system, messages: history }) }), 60000, slow);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 401 ? T('Chave inválida. Confira em Ajustes.') : 'Anthropic: ' + (j.error?.message || r.status));
    if (j.stop_reason === 'refusal') return T('(O modelo recusou este pedido.)');
    return (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  }
  const r = await withTimeout(fetch(p.base + '/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, max_tokens: 1500, messages: [{ role: 'system', content: system }, ...history] }) }), 60000, slow);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 404 || /model/i.test(j.error?.message || '')) { delete modelCache[id]; await Vault.remove({ key: 'model:' + id }).catch(() => {}); } // modelo saiu de linha: escolhe outro na próxima
    throw new Error(r.status === 401 ? T('Chave inválida. Confira em Ajustes.') : p.name + ': ' + String(j.error?.message || r.status).slice(0, 200));
  }
  return j.choices?.[0]?.message?.content || '';
}

// ---------- clima (Open-Meteo, grátis e sem chave) ----------
let WX = null;
async function loadWeather() {
  const u = new URL('https://api.open-meteo.com/v1/forecast');
  u.search = new URLSearchParams({ latitude: S.lat, longitude: S.lon, timezone: 'auto', forecast_days: '5', current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day', daily: 'temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max' }).toString();
  const r = await fetch(u); if (!r.ok) throw new Error('clima ' + r.status);
  WX = await r.json(); WX.at = Date.now(); return WX;
}

// ---------- proteção (verificação de segurança do celular) ----------
const RISK = { accessibility: 'Acessibilidade (pode ler e tocar na tela)', admin: 'Administrador do aparelho', notifications: 'Lê suas notificações', sms: 'Lê ou envia SMS', overlay: 'Desenha sobre outros apps', installs: 'Pode instalar apps' };
const DANGER = ['accessibility', 'admin', 'sms', 'notifications', 'overlay'];
function analyze(r) {
  const out = [], now = Date.now();
  let score = 100;
  const d = r.device;
  if (!d.lock) { score -= 25; out.push({ lvl: 'bad', t: 'Sem bloqueio de tela', s: 'Qualquer pessoa que pegar o celular entra. Coloque PIN, senha ou digital.', act: ['Abrir segurança', () => Device.openSystem({ what: 'security' })] }); }
  if (d.adb) { score -= 15; out.push({ lvl: 'bad', t: 'Depuração USB ligada', s: 'Um computador conectado pode controlar o celular. Desligue se não for desenvolvedor.', act: ['Abrir opções', () => Device.openSystem({ what: 'dev' })] }); }
  else if (d.devOptions) { score -= 3; out.push({ lvl: 'warn', t: 'Opções do desenvolvedor ligadas', s: 'Não é perigoso sozinho, mas desligue se não usa.', act: ['Abrir opções', () => Device.openSystem({ what: 'dev' })] }); }
  const patch = Date.parse(d.patch || ''), age = patch ? (now - patch) / 864e5 : 0;
  if (age > 180) { score -= 10; out.push({ lvl: 'warn', t: 'Atualização de segurança antiga', s: T('Último patch: {}. Procure atualizações do sistema.').replace('{}', d.patch) }); }
  const apps = r.apps.map(a => ({ ...a, lvl: a.sideloaded && a.risks.some(x => DANGER.includes(x)) ? 'bad' : a.risks.some(x => ['accessibility', 'admin', 'sms'].includes(x)) || (a.sideloaded && a.risks.includes('installs')) ? 'warn' : a.sideloaded ? 'info' : 'ok' })).filter(a => a.lvl !== 'ok');
  const bad = apps.filter(a => a.lvl === 'bad').length, warn = apps.filter(a => a.lvl === 'warn').length;
  score -= Math.min(45, bad * 15) + Math.min(15, warn * 4);
  return { score: Math.max(0, Math.round(score)), device: out, apps: apps.sort((a, b) => ['bad', 'warn', 'info'].indexOf(a.lvl) - ['bad', 'warn', 'info'].indexOf(b.lvl)), bad: bad + out.filter(x => x.lvl === 'bad').length, warn: warn + out.filter(x => x.lvl === 'warn').length, av: r.av, total: r.total, at: now };
}
const scoreLabel = s => s >= 85 ? 'Ótimo' : s >= 65 ? 'Bom' : s >= 45 ? 'Precisa de atenção' : 'Crítico';

// ---------- telas ----------
const VIEWS = {};
VIEWS.home = async v => {
  const hr = new Date().getHours(), greet = hr < 5 ? 'Boa madrugada' : hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
  const sec = await vget('sec', null);
  const sum = !sec ? 'Faça uma verificação de segurança e uma limpeza para eu cuidar do seu celular.' : sec.bad ? T('Achei {} ponto(s) importante(s) na última verificação.').replace('{}', sec.bad) : 'Seu celular está protegido. Continuo de olho por aqui.';
  const g = h('div', { class: 'grid stagger' });
  g.append(h('div', { class: 'card mhero' }, h('h2', { html: `${esc(T(greet))}, <em>${esc(T('tudo certo?'))}</em>` }), h('p', {}, T(sum)),
    h('div', { class: 'quick' },
      h('button', { class: 'btn pri', html: icon('shield', 16) + esc(T('Verificar')), onclick: () => go('security', true) }),
      h('button', { class: 'btn', html: icon('disk', 16) + esc(T('Limpar')), onclick: () => go('space', true) }),
      h('button', { class: 'btn', html: icon('chat', 16) + esc(T('Conversar')), onclick: () => go('chat') }),
      h('button', { class: 'btn', html: icon('grid', 16) + esc(T('Recursos')), onclick: () => go('tools') }))));
  const two = h('div', { class: 'two' },
    h('div', { class: 'card' }, h('h3', {}, 'Proteção'), gauge('hs', 'mini-gauge')),
    h('div', { class: 'card' }, h('h3', {}, 'Espaço'), gauge('hd', 'mini-gauge')));
  const wx = h('div', { class: 'card', id: 'mwx' }, h('h3', {}, 'Clima'), h('div', { class: 'shimmer' }));
  const day = h('div', { class: 'card', id: 'mday' });
  g.append(two, day, wx); v.append(g);
  setGauge('hs', sec?.score ?? 0, sec ? T(scoreLabel(sec.score)) : T('Toque em Verificar'));
  Device.storage().then(s => setGauge('hd', (s.total - s.free) / s.total * 100, T('{} livres').replace('{}', bytes(s.free)))).catch(() => {});
  paintDay(day);
  (WX && Date.now() - WX.at < 15 * 60e3 ? Promise.resolve(WX) : loadWeather()).then(w => paintWx(wx, w)).catch(() => wx.replaceChildren(h('h3', {}, 'Clima'), h('span', { class: 'muted' }, 'Sem conexão com o serviço de clima.')));
};
function paintWx(el, w) {
  const c = w.current, [, label] = WMO(c.weather_code);
  el.replaceChildren(h('h3', {}, 'Clima', h('span', { class: 'grow' }), h('button', { class: 'btn sm ghost', translate: 'no', onclick: () => openSettings('weather') }, S.city)),
    h('div', { class: 'wxnow' }, h('span', { html: wxIcon(c.weather_code, !!c.is_day, 54) }), h('span', { class: 't num' }, Math.round(c.temperature_2m) + '°'),
      h('div', { style: { minWidth: 0 } }, h('b', { class: 'ell', style: { display: 'block' } }, label), h('span', { class: 'muted', style: { fontSize: '12.5px' } }, T('Sensação {}°').replace('{}', Math.round(c.apparent_temperature)) + ' · ' + c.relative_humidity_2m + '%'))),
    h('div', { class: 'wxdays' }, ...w.daily.time.map((d, i) => h('div', {}, h('span', { class: 'muted' }, new Date(d + 'T12:00').toLocaleDateString(LOC(), { weekday: 'short' }).replace('.', '')), h('span', { html: wxIcon(w.daily.weather_code[i], true, 22) }), h('b', { class: 'num' }, Math.round(w.daily.temperature_2m_max[i]) + '°'), h('span', { class: 'muted num' }, Math.round(w.daily.temperature_2m_min[i]) + '°')))));
}
async function paintDay(el) {
  const t = await toolsApi.load(), now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
  const hm = ms => new Date(ms).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' });
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  const rems = t.reminders.filter(r => !r.done && r.at > Date.now() && r.at <= end.getTime()).sort((a, b) => a.at - b.at), open = t.todos.filter(x => !x.done);
  const al = t.alarms.map(a => { const [hh, mm] = a.time.split(':').map(Number); return { a, d: (hh * 60 + mm - nowM + 1440) % 1440 }; }).sort((x, y) => x.d - y.d)[0];
  const chip = (ic, label, value, sub) => h('button', { class: 'daychip', onclick: () => go('tools') }, h('span', { class: 'di', html: icon(ic, 18) }), h('div', { style: { minWidth: 0 } }, h('span', { class: 'muted' }, label), h('b', { class: 'ell' }, value), h('span', { class: 'muted ell' }, sub)));
  el.replaceChildren(h('h3', {}, 'Seu dia'), h('div', { class: 'daygrid' },
    chip('clock', 'Próximo alarme', al ? al.a.time : '—', al ? al.a.label || T('No relógio') : T('Nenhum')),
    chip('bell', 'Lembretes hoje', String(rems.length), rems[0] ? hm(rems[0].at) + ' · ' + rems[0].text : T('Nada pendente')),
    chip('check', 'Tarefas abertas', String(open.length), open[0]?.text || T('Tudo feito!')),
    chip('timer', 'Timer', t.timer ? hm(t.timer.endsAt) : '—', t.timer ? t.timer.label || T('Termina') : T('Parado'))));
}

VIEWS.security = async (v, autostart) => {
  const last = await vget('sec', null);
  const head = h('div', { class: 'card' }, h('h3', {}, 'Proteção do celular'), gauge('sg'),
    h('p', { class: 'muted', style: { margin: '6px 0 10px', fontSize: '12.5px', textAlign: 'center' } }, 'O Nyx confere bloqueio de tela, depuração USB, atualizações e os apps com acessos perigosos (acessibilidade, administrador, SMS, notificações, sobreposição), principalmente os instalados fora da loja. Não substitui o antivírus.'),
    h('button', { class: 'btn pri', style: { width: '100%' }, html: icon('shield', 16) + esc(T('Verificar agora')), onclick: () => run() }));
  const body = h('div', { class: 'grid stagger' });
  v.append(h('div', { class: 'grid' }, head), h('div', { style: { height: '12px' } }), body);
  const paint = r => {
    setGauge('sg', r.score, T(scoreLabel(r.score)));
    const cards = [];
    if (r.av?.length) cards.push(h('div', { class: 'card' }, h('h3', {}, 'Antivírus'), ...r.av.map(a => h('div', { class: 'finding' }, h('i', { class: 'dot' }), h('div', {}, h('b', { translate: 'no' }, a.name), h('span', {}, 'Instalado. Para procurar vírus de verdade, faça uma varredura completa nele.'),
      h('div', { class: 'row' }, h('button', { class: 'btn sm pri', onclick: () => Device.openSystem({ what: 'launch', pkg: a.pkg }).catch(e => toast(a.name, e.message)) }, T('Abrir {}').replace('{}', a.name))))))));
    else cards.push(h('div', { class: 'card' }, h('h3', {}, 'Antivírus'), h('div', { class: 'finding' }, h('i', { class: 'dot warn' }), h('div', {}, h('b', {}, 'Nenhum antivírus encontrado'), h('span', {}, 'O Google Play Protect já vem no Android; um antivírus como o Kaspersky faz varreduras completas.')))));
    cards.push(h('div', { class: 'card' }, h('h3', {}, 'Aparelho'), h('div', { class: 'list' }, ...(r.device.length ? r.device.map(f => h('div', { class: 'finding' }, h('i', { class: 'dot ' + f.lvl }), h('div', {}, h('b', {}, f.t), h('span', {}, f.s), f.act ? h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: f.act[1] }, f.act[0])) : null)))
      : [h('div', { class: 'finding' }, h('i', { class: 'dot' }), h('div', {}, h('b', {}, 'Tudo certo'), h('span', {}, 'Bloqueio de tela ligado, depuração USB desligada e sistema em dia.')))]))));
    cards.push(h('div', { class: 'card' }, h('h3', {}, 'Apps', h('span', { class: 'grow' }), h('span', { class: 'pill' }, T('{} verificados').replace('{}', r.total))),
      h('div', { class: 'list' }, ...(r.apps.length ? r.apps.map(a => h('div', { class: 'finding' }, h('i', { class: 'dot ' + (a.lvl === 'info' ? 'warn' : a.lvl) }),
        h('div', {}, h('b', { translate: 'no' }, a.name), h('span', {}, a.lvl === 'bad' ? T('Instalado fora da loja e com acessos perigosos. Se você não reconhece, desinstale.') : a.sideloaded ? T('Instalado fora da loja oficial.') : T('Tem acessos sensíveis. Confira se você reconhece.')),
          a.risks.length ? h('div', { class: 'chips' }, ...a.risks.map(x => h('span', { class: 'pill ' + (DANGER.includes(x) ? 'warn' : '') }, T(RISK[x] || x)))) : null,
          h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => Device.openSystem({ what: 'app', pkg: a.pkg }) }, 'Ver ou desinstalar')))))
        : [h('div', { class: 'finding' }, h('i', { class: 'dot' }), h('div', {}, h('b', {}, 'Nenhum app suspeito'), h('span', {}, 'Nenhum app de fora da loja com acessos perigosos.')))]))));
    body.replaceChildren(...cards);
  };
  async function run() {
    body.replaceChildren(h('div', { class: 'card scanning' }, h('div', { class: 'radar' }), h('span', { class: 'muted' }, 'Verificando o celular…')));
    try {
      const [r] = await Promise.all([Device.security(), new Promise(res => setTimeout(res, 1200))]);
      const a = analyze(r); await vset('sec', { score: a.score, bad: a.bad, warn: a.warn, at: a.at }); paint(a);
      toast(T('Verificação concluída'), a.bad ? T('{} ponto(s) importante(s)').replace('{}', a.bad) : T('Nada grave encontrado.'));
    } catch (e) { body.replaceChildren(h('div', { class: 'card' }, h('b', {}, 'Não consegui verificar'), h('p', { class: 'muted' }, e.message))); }
  }
  if (last) setGauge('sg', last.score, T(scoreLabel(last.score)) + ' · ' + new Date(last.at).toLocaleDateString(LOC()));
  if (autostart || !last) run();
};

const JUNK = [['apk', 'Instaladores (.apk)', 'Arquivos de instalação que já não servem depois de instalar.', true], ['temp', 'Temporários e registros', 'Downloads incompletos, .tmp e .log.', true], ['thumbs', 'Miniaturas', 'Prévias de fotos; o Android refaz quando precisar.', true], ['empty', 'Pastas vazias', 'Pastas sem nada dentro.', true], ['old', 'Downloads antigos', 'Na pasta Download há mais de 90 dias. Confira antes.', false], ['big', 'Arquivos grandes', 'Acima de 100 MB (vídeos, backups). Confira antes.', false]];
VIEWS.space = async (v, autostart) => {
  const s = await Device.storage();
  const usedPct = (s.total - s.free) / s.total * 100;
  const top = h('div', { class: 'card' }, h('h3', {}, 'Armazenamento'), gauge('dg'),
    h('div', { class: 'row', style: { justifyContent: 'space-between', fontSize: '13px' } }, h('span', { class: 'muted' }, T('{} usados').replace('{}', bytes(s.total - s.free))), h('span', { class: 'muted' }, T('{} no total').replace('{}', bytes(s.total)))),
    h('div', { class: 'bar', style: { margin: '8px 0 12px' } }, h('i', { id: 'dbar', class: usedPct > 90 ? 'bad' : usedPct > 80 ? 'warn' : '' })),
    h('button', { class: 'btn pri', style: { width: '100%' }, html: icon('disk', 16) + esc(T('Procurar lixo')), onclick: () => scan() }));
  const body = h('div', { class: 'grid stagger' });
  const extra = h('div', { class: 'card' }, h('h3', {}, 'Outros'),
    h('div', { class: 'list' },
      h('div', { class: 'finding' }, h('i', { class: 'dot' }), h('div', {}, h('b', {}, 'Cache do Nyx'), h('span', {}, bytes(s.appCache)), h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: async () => { const r = await Device.clearCache(); toast(T('Cache limpo'), bytes(r.freed)); } }, 'Limpar')))),
      h('div', { class: 'finding' }, h('i', { class: 'dot' }), h('div', {}, h('b', {}, 'Cache dos outros apps'), h('span', {}, 'O Android só deixa limpar pela tela dele: Armazenamento → Apps → Limpar cache.'), h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => Device.openSystem({ what: 'storage' }) }, 'Abrir armazenamento'))))));
  v.append(h('div', { class: 'grid' }, top), h('div', { style: { height: '12px' } }), body, h('div', { style: { height: '12px' } }), h('div', { class: 'grid' }, extra));
  setGauge('dg', usedPct, T('{} livres').replace('{}', bytes(s.free))); growBar($('#dbar'), usedPct);
  async function scan() {
    const st = await Device.storage();
    if (!st.files) {
      body.replaceChildren(h('div', { class: 'card' }, h('h3', {}, 'Permissão'), h('p', { style: { marginTop: 0 } }, 'Para achar o lixo, o Nyx precisa do acesso a todos os arquivos. Ele só lê nomes e tamanhos e nunca apaga nada sem você confirmar.'),
        h('button', { class: 'btn pri', onclick: () => { Device.askFiles(); waitFiles = true; } }, 'Permitir acesso aos arquivos')));
      return;
    }
    body.replaceChildren(h('div', { class: 'card scanning' }, h('div', { class: 'radar' }), h('span', { class: 'muted' }, 'Procurando lixo…')));
    let r; try { [r] = await Promise.all([Device.scanJunk(), new Promise(res => setTimeout(res, 900))]); } catch (e) { body.replaceChildren(h('div', { class: 'card' }, h('b', {}, 'Não consegui procurar'), h('p', { class: 'muted' }, e.message))); return; }
    const sel = new Set();
    JUNK.forEach(([k, , , on]) => { if (on) r[k].forEach(f => sel.add(f.path)); });
    const total = () => JUNK.reduce((a, [k]) => a + r[k].filter(f => sel.has(f.path)).reduce((b, f) => b + f.size, 0), 0);
    const cleanB = h('button', { class: 'btn pri', style: { width: '100%' } });
    const paintBtn = () => { cleanB.textContent = T('Limpar selecionados ({})').replace('{}', bytes(total())); cleanB.disabled = !sel.size; };
    const groups = JUNK.filter(([k]) => r[k].length).map(([k, label, desc]) => {
      const sum = r[k].reduce((a, f) => a + f.size, 0), files = h('div', { class: 'files', hidden: true });
      const all = h('input', { type: 'checkbox', 'aria-label': T(label) }); all.checked = r[k].every(f => sel.has(f.path));
      const boxes = r[k].slice(0, 200).map(f => { const c = h('input', { type: 'checkbox' }); c.checked = sel.has(f.path); c.onchange = () => { c.checked ? sel.add(f.path) : sel.delete(f.path); all.checked = r[k].every(x => sel.has(x.path)); paintBtn(); }; return h('label', { translate: 'no' }, c, h('span', {}, f.path.replace(/^\/storage\/emulated\/0\//, '')), h('span', { class: 'num' }, bytes(f.size))); });
      all.onchange = () => { r[k].forEach(f => all.checked ? sel.add(f.path) : sel.delete(f.path)); boxes.forEach(b => { b.firstChild.checked = all.checked; }); paintBtn(); };
      files.append(...boxes);
      return h('div', {}, h('div', { class: 'jgroup' }, all, h('div', { style: { minWidth: 0 } }, h('b', {}, T(label) + ' · ' + r[k].length), h('span', { class: 'muted' }, T(desc))),
        h('button', { class: 'btn sm ghost', onclick: e => { files.hidden = !files.hidden; e.currentTarget.textContent = T(files.hidden ? 'Ver' : 'Ocultar'); } }, T('Ver'))), files);
    });
    cleanB.onclick = async () => {
      const paths = [...sel], size = bytes(total());
      if (!await ask(T('Apagar {} item(ns)?').replace('{}', paths.length), T('Vai liberar {}. Arquivos apagados não voltam.').replace('{}', size), T('Apagar'), true)) return;
      cleanB.disabled = true;
      const d = await Device.deleteFiles({ paths });
      toast(T('Limpeza concluída'), T('{} liberados').replace('{}', bytes(d.freed)) + (d.fail ? ' · ' + T('{} não puderam ser apagados').replace('{}', d.fail) : ''));
      go('space');
    };
    paintBtn();
    body.replaceChildren(h('div', { class: 'card' }, h('h3', {}, 'Lixo encontrado', h('span', { class: 'grow' }), h('span', { class: 'pill' }, T('{} arquivos vistos').replace('{}', r.scanned))),
      groups.length ? h('div', { class: 'list' }, ...groups) : h('div', { class: 'finding' }, h('i', { class: 'dot' }), h('div', {}, h('b', {}, 'Nada para limpar'), h('span', {}, 'Seu armazenamento está limpo.'))),
      groups.length ? h('div', { style: { marginTop: '12px' } }, cleanB) : null));
  }
  let waitFiles = false;
  document.addEventListener('visibilitychange', function back() { if (!document.hidden && waitFiles && ST.route === 'space') { waitFiles = false; document.removeEventListener('visibilitychange', back); scan(); } });
  if (autostart) scan();
};

let chat = [];
VIEWS.chat = async v => {
  v.classList.add('chat');
  const list = h('div', { class: 'msgs' }), thinkTxt = h('span', {}, T('Nyx está pensando…')), stopB = h('button', { class: 'btn sm ghost' }, T('Parar'));
  const typing = h('div', { class: 'typing', hidden: true }, h('i'), h('i'), h('i'), thinkTxt, stopB);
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
    const t0 = Date.now(), tick = setInterval(() => { thinkTxt.textContent = T('Nyx está pensando…') + ' ' + Math.round((Date.now() - t0) / 1000) + ' s'; }, 1000);
    thinkTxt.textContent = T('Nyx está pensando…');
    const stopped = new Promise((_, rej) => { stopB.onclick = () => rej(new Error(T('Parado. Pode mandar de novo.'))); });
    try { chat.push({ role: 'assistant', content: await Promise.race([askAI(chat.filter(m => !m.err).slice(-20).map(({ role, content }) => ({ role, content }))), stopped]) }); }
    catch (e) { chat.push({ role: 'assistant', content: e.message || String(e), err: true }); }
    clearInterval(tick); stopB.onclick = null;
    sendB.disabled = false; typing.hidden = true; chat = chat.slice(-60); await vset('chat', chat); paint();
  };
  const newB = h('button', { class: 'btn sm ghost', style: { justifySelf: 'start', margin: '0 14px 6px' }, onclick: async () => { chat = []; await vset('chat', chat); paint(); } }, T('Nova conversa'));
  v.append(list, h('div', {}, typing, chat.length ? newB : null), h('div', { class: 'composer' }, box, sendB));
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

// ---------- ajustes ----------
function opt(title, desc, ctrl, inline) { return h('div', { class: 'opt' + (inline ? ' inline' : '') }, h('div', { class: 'l' }, h('b', {}, T(title)), desc ? h('span', {}, T(desc)) : null), h('div', { class: 'c' }, ctrl)); }
function segOf(items, cur, pick) {
  const box = h('div', { class: 'seg' });
  for (const [val, label] of items) { const b = h('button', { class: val === cur ? 'on' : '', translate: 'no' }, label); b.onclick = () => { box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); pick(val); }; box.append(b); }
  return box;
}
const swOf = (on, pick) => { const b = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(on) }); b.onclick = () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); pick(v); }; return b; };
function newer(a, b) { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; }
async function checkUpdate() {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  const j = await r.json(), ver = String(j.tag_name || '').replace(/^v/, ''), apk = (j.assets || []).find(a => /\.apk$/i.test(a.name));
  return { ver, newer: !!ver && newer(ver, APP_VERSION) && !!apk, url: apk?.browser_download_url };
}
const SECTIONS = [['ai', 'Inteligência', 'chat'], ['look', 'Aparência', 'eye'], ['weather', 'Clima', 'cloud'], ['updates', 'Atualizações', 'download'], ['help', 'Como usar', 'help']];
let SUB = null;
function openSettings(sub) { SUB = sub || null; go('settings'); }
VIEWS.settings = async v => {
  if (!SUB) {
    v.append(h('div', { class: 'sections stagger' }, ...SECTIONS.map(([id, label, ic]) => h('button', { onclick: () => openSettings(id), html: icon(ic, 19) + `<span>${esc(T(label))}</span>` + icon('play', 12) }))));
    return;
  }
  $('#title').textContent = T(SECTIONS.find(x => x[0] === SUB)[1]);
  const back = h('button', { class: 'btn sm ghost', style: { marginBottom: '10px' }, onclick: () => openSettings(null) }, '‹ ' + T('Ajustes'));
  const box = h('div', { class: 'stagger', style: { display: 'grid', gap: '10px' } });
  v.append(back, box);
  if (SUB === 'ai') {
    const keyIn = h('input', { class: 'field', type: 'password', autocomplete: 'off', placeholder: T('Cole a chave aqui'), 'aria-label': T('Chave de API') });
    const keyState = h('span', { class: 'pill' }), keyLink = h('button', { class: 'btn sm ghost' }, T('Onde pego a chave?'));
    const paintKey = async () => { const has = !!(await vget('key:' + S.provider, '')); keyState.className = 'pill' + (has ? ' ok' : ' warn'); keyState.textContent = T(has ? 'Chave guardada' : 'Sem chave'); };
    keyLink.onclick = () => Vault.open({ url: PROV[S.provider].url });
    const saveKey = h('button', { class: 'btn pri', onclick: async () => { const k = keyIn.value.trim(); if (!k) return; await vset('key:' + S.provider, k.slice(0, 400)); keyIn.value = ''; paintKey(); toast(T('Chave guardada'), PROV[S.provider].name); } }, T('Salvar'));
    const model = h('input', { class: 'field', value: S.model, placeholder: T('Automático'), maxlength: 120, 'aria-label': T('Modelo') });
    model.onchange = () => saveSettings({ model: model.value.trim() });
    box.append(opt('Inteligência', 'A IA que responde no celular. Groq e Cerebras são grátis e as mais rápidas.', segOf(Object.entries(PROV).map(([id, p]) => [id, p.name]), S.provider, async id => { await saveSettings({ provider: id, model: '' }); model.value = ''; paintKey(); })),
      opt('Chave de API', 'Fica cifrada no cofre do Android e só vai para a IA escolhida.', h('div', { style: { display: 'grid', gap: '8px' } }, h('div', { class: 'row' }, keyIn, saveKey), h('div', { class: 'row wrap' }, keyState, keyLink))),
      opt('Modelo', 'Vazio = o Nyx escolhe um rápido sozinho.', model));
    paintKey();
  } else if (SUB === 'look') {
    const accents = ['#4c8dff', '#8b5cf6', '#ec4899', '#ef4444', '#f59e0b', '#22c55e', '#14b8a6', '#94a3b8'];
    const colors = h('div', { class: 'row wrap' }, ...accents.map(c => h('button', { 'aria-label': c, style: { width: '36px', height: '36px', borderRadius: '50%', border: c === S.theme.accent ? '3px solid #fff' : '0', background: c, transition: 'transform .2s' }, onclick: e => { colors.querySelectorAll('button').forEach(b => { b.style.border = '0'; }); e.currentTarget.style.border = '3px solid #fff'; saveSettings({ theme: { accent: c } }); } })));
    box.append(opt('Idioma', null, segOf([['pt', 'Português'], ['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano']], S.lang, l => saveSettings({ lang: l }))),
      opt('Cor de destaque', null, colors),
      opt('Fundo', null, segOf([['midnight', T('Meia-noite')], ['black', T('Preto')], ['navy', T('Marinho')], ['graphite', T('Grafite')]], S.theme.base, b => saveSettings({ theme: { base: b } }))),
      opt('Partículas no fundo', 'Estrelinhas animadas atrás das telas.', swOf(S.theme.particles, v => saveSettings({ theme: { particles: v } })), true),
      opt('Animações', 'Transições entre telas e cartões.', swOf(S.theme.motion > 0, v => saveSettings({ theme: { motion: v ? 1 : 0 } })), true));
  } else if (SUB === 'weather') {
    const q = h('input', { class: 'field', placeholder: T('Procurar cidade…'), value: '', 'aria-label': T('Cidade') }), res = h('div', { class: 'list' });
    const search = async () => {
      if (q.value.trim().length < 2) return;
      try { const r = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name: q.value.trim().slice(0, 80), count: '6', language: S.lang }))).json();
        res.replaceChildren(...(r.results || []).map(c => h('button', { class: 'item', style: { textAlign: 'left', color: 'inherit', cursor: 'pointer' }, translate: 'no', onclick: async () => { await saveSettings({ city: c.name, lat: c.latitude, lon: c.longitude }); WX = null; toast(T('Cidade salva'), c.name); openSettings(null); } }, h('span', { html: icon('cloud', 16) }), h('div', { style: { minWidth: 0 } }, h('div', { class: 't' }, c.name), h('div', { class: 'd' }, [c.admin1, c.country].filter(Boolean).join(', '))), h('span'))));
        if (!r.results?.length) res.replaceChildren(h('div', { class: 'muted' }, T('Nenhuma cidade encontrada.')));
      } catch (e) { toast(T('Clima'), e.message); }
    };
    q.onkeydown = e => { if (e.key === 'Enter') search(); };
    box.append(opt('Cidade', T('Agora: {}').replace('{}', S.city), h('div', { style: { display: 'grid', gap: '8px' } }, h('div', { class: 'row' }, q, h('button', { class: 'btn pri', onclick: search }, T('Procurar'))), res)));
  } else if (SUB === 'updates') {
    const upd = h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, T('Versão') + ' ' + APP_VERSION));
    const updB = h('button', { class: 'btn', onclick: async () => {
      updB.disabled = true;
      try { const u = await checkUpdate(); upd.querySelector('.res')?.remove();
        upd.append(u.newer ? h('button', { class: 'btn pri res', onclick: () => Vault.open({ url: u.url }) }, T('Baixar') + ' ' + u.ver) : h('span', { class: 'pill ok res' }, T('Você está na versão mais nova'))); }
      catch (e) { toast(T('Atualizações'), e.message); }
      updB.disabled = false;
    } }, T('Procurar'));
    upd.append(updB);
    box.append(opt('Atualizações', 'Procura uma versão nova do Nyx para Android no GitHub.', upd));
  } else if (SUB === 'help') {
    const { items, labels } = NyxHelp(S.lang, 'android');
    box.append(h('p', { class: 'muted', style: { margin: 0 }, translate: 'no' }, labels[3]), ...items.map(([ic, title, how, works]) => h('details', { class: 'card', translate: 'no' },
      h('summary', { style: { cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 600 }, html: icon(ic, 17) + esc(title) }),
      h('p', { style: { margin: '10px 0 6px', lineHeight: 1.55 } }, how), h('p', { class: 'muted', style: { margin: 0, lineHeight: 1.55 } }, h('b', {}, labels[1] + ': '), works))));
  }
};

// ---------- navegação ----------
const TABS = [['home', 'Início', 'home'], ['chat', 'Conversar', 'chat'], ['security', 'Proteção', 'shield'], ['space', 'Espaço', 'disk'], ['tools', 'Recursos', 'grid']];
function moveInk() {
  const b = $(`#tabs button[data-r="${ST.route}"]`), ink = $('#ink');
  if (!b) { ink.style.opacity = '0'; return; }
  ink.style.opacity = '1'; ink.style.width = b.offsetWidth + 'px'; ink.style.transform = `translateX(${b.offsetLeft}px)`;
}
function go(r, autostart) {
  ST.route = r; sessionStorage.setItem('nyxRoute', r);
  const v = $('#view'); v.className = ''; v.replaceChildren(); v.scrollTop = 0;
  $('#title').textContent = r === 'settings' ? T('Ajustes') : T(TABS.find(t => t[0] === r)[1]);
  $('#tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.r === r));
  $('#gear').classList.toggle('on', r === 'settings');
  moveInk();
  Promise.resolve(VIEWS[r](v, autostart)).catch(e => v.append(h('div', { class: 'card' }, h('b', {}, T('Algo deu errado')), h('p', { class: 'muted' }, e.message))));
  void v.offsetWidth; v.classList.add('enter');
}
(async () => {
  S = { ...DEF, ...(await vget('settings', {})) }; S.theme = { ...DEF.theme, ...(S.theme || {}) };
  if (!PROV[S.provider]) S.provider = DEF.provider;
  applyTheme(S);
  $('#ver').textContent = 'v' + APP_VERSION; $('#logo').innerHTML = icon('ghost', 20); $('#gear').innerHTML = icon('gear', 20);
  $('#gear').onclick = () => openSettings(null);
  chat = (await vget('chat', [])).slice(-60);
  for (const [id, label, ic] of TABS) $('#tabs').append(h('button', { 'data-r': id, onclick: () => go(id), html: icon(ic, 21) + `<span>${esc(label)}</span>` }));
  addEventListener('resize', moveInk);
  startBg();
  const saved = sessionStorage.getItem('nyxRoute');
  go(VIEWS[saved] ? saved : 'home');
  checkUpdate().then(u => { if (u.newer) toast(T('Nova versão do Nyx'), u.ver + ' · ' + T('Ajustes → Atualizações')); }).catch(() => {});
})();
