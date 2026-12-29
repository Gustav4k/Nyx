// Cofre do Nyx: TUDO (ajustes, chaves de API, conversas, histórico) fica num só arquivo cifrado com o DPAPI do Windows
// (safeStorage). Só o seu usuário do Windows neste PC consegue abrir. Gravação atômica (tmp + rename) para não perder dados.
const { app, safeStorage } = require('electron');
const fs = require('fs'), path = require('path');

const DEFAULTS = {
  settings: {
    theme: { accent: '#4c8dff', base: 'midnight', glass: true, radius: 18, font: 'segoe', scale: 1, motion: 1, particles: true, blur: true },
    island: { enabled: true, hideFullscreen: true, clock24: true, seconds: false, weather: true, music: true, stats: true, y: 8, width: 1, pos: 'top' },
    mascot: { enabled: true, color: '#f4f6ff', size: 1, talk: true, wander: true, followMouse: true, sleepAtNight: true, tts: false, name: 'Nyx', kind: 'ghost', face: 'smile', eyes: 'round', hat: 'none', blush: false, texture: 'matte', tricks: true, swear: true, image: '', imageMode: 'cut', persona: 'tsun' },
    extras: { clipboard: false, breaks: false, breakMin: 45 },
    weather: { city: 'Brasília', lat: -15.7797, lon: -47.9297, unit: 'C' },
    ai: { provider: 'claude-code', model: '', effort: 'medium', persona: '', ccModel: 'haiku', customUrl: '', turbo: '' }, // turbo: serviço rápido para a conversa do dia a dia (o Claude Code fica com as tarefas)
    claude: { permissionMode: 'auto', cwd: '', model: '', keepSession: true },
    perms: { seeScreen: false, runPrograms: false, cleanup: true, startupEdit: true, killProcess: true, antivirus: true, aiSeesSystem: false, mic: true, notifications: true, claudeCode: true },
    voice: { enabled: true, hotkey: 'Alt+N', model: 'whisper-base', lang: 'pt', ttsEngine: 'neural', ttsVoice: 'jeff', ttsRate: 1 },
    hotkeys: { panel: 'Alt+Shift+N', fill: 'Alt+Shift+L', screen: 'Alt+Shift+E' },
    logins: { enabled: true, offerSave: true, hello: true }, // gerenciador de logins
    lang: 'pt', // idioma da interface, das respostas e da voz
    startup: true,
    updates: { auto: true, dismissed: '' },
    onboarded: false,
  },
  secrets: {},
  geoPending: false, // instalação nova: falta descobrir a cidade do clima
  errors: [], // últimos erros, para Ajustes → Erros
  actions: [], // o que o Nyx fez no PC, para Ajustes → Histórico (com desfazer quando dá)
  personaLines: {}, // falas próprias do mascote, por situação
  chats: { nyx: [], claude: [], cowork: [] },
  sessions: { nyx: '', claude: '' },
  archive: [], // conversas anteriores: { id, chat, title, at, msgs, session }
  history: { disk: [], scans: [] },
  connectors: { list: [], at: 0 },
  skills: { list: [], at: 0 },
  tools: { alarms: [], reminders: [], notes: '', todos: [], timer: null, clips: [] }, // aba Recursos (fica no cofre cifrado)
  logins: [], // { id, name, match, user, pass? } — senha só existe aqui, no cofre cifrado; a tela nunca recebe a senha
  loginsNever: [], // sites/apps em que não perguntar de novo
  threatSeen: '', // última detecção do antivírus já tratada // skills do Claude Code: { name, desc }
};

// Regras de cada ajuste que a interface pode mudar: tipo igual ao padrão + limites. Nada fora da lista é aceito.
const ENUMS = {
  'theme.base': ['midnight', 'black', 'navy', 'graphite', 'shadow'],
  'theme.font': ['segoe', 'bahnschrift', 'mono', 'serif', 'trebuchet'],
  'ai.provider': ['claude-code', 'anthropic', 'openai', 'gemini', 'groq', 'openrouter', 'deepseek', 'mistral', 'xai', 'nvidia', 'together', 'fireworks', 'cerebras', 'sambanova', 'perplexity', 'cohere', 'huggingface', 'moonshot', 'lmstudio', 'ollama', 'custom'],
  'ai.turbo': ['', 'anthropic', 'openai', 'gemini', 'groq', 'openrouter', 'deepseek', 'mistral', 'xai', 'nvidia', 'together', 'fireworks', 'cerebras', 'sambanova', 'perplexity', 'cohere', 'huggingface', 'moonshot', 'lmstudio', 'ollama', 'custom'],
  'ai.effort': ['low', 'medium', 'high', 'xhigh', 'max'],
  'claude.permissionMode': ['auto', 'acceptEdits', 'plan', 'bypassPermissions', 'default'],
  'voice.model': ['whisper-base', 'whisper-small'],
  'voice.lang': ['pt', 'en', 'es', 'fr', 'de', 'it', 'auto'],
  'mascot.kind': ['ghost', 'robot', 'cat', 'blob', 'bunny', 'bear', 'alien', 'jelly', 'wraith', 'picture'],
  'mascot.face': ['smile', 'grin', 'cat', 'calm', 'tongue', 'kawaii', 'wow'],
  'mascot.eyes': ['round', 'happy', 'big', 'sleepy', 'star'],
  'island.pos': ['top', 'top-left', 'top-right', 'bottom', 'bottom-left', 'bottom-right'],
  'mascot.imageMode': ['cut', 'oval', 'full'],
  'mascot.persona': ['tsun', 'cute', 'dark'],
  'mascot.texture': ['matte', 'chrome', 'plastic', 'pearl', 'glass', 'velvet', 'holo', 'gold'],
  'mascot.hat': ['none', 'crown', 'tophat', 'halo', 'headphones', 'bow', 'party', 'glasses', 'flower'],
  lang: ['pt', 'en', 'es', 'fr', 'de', 'it'],
  'ai.ccModel': ['haiku', 'sonnet', 'opus'],
  'voice.ttsEngine': ['neural', 'windows'],
  'voice.ttsVoice': ['faber', 'cadu', 'jeff', 'ryan', 'davefx', 'tom', 'thorsten', 'paola', 'hana'],
  'weather.unit': ['C', 'F'],
};
const RANGES = { 'theme.radius': [4, 32], 'theme.scale': [0.85, 1.25], 'theme.motion': [0, 2], 'island.y': [0, 60], 'island.width': [0.8, 1.4], 'mascot.size': [0.6, 1.8], 'voice.ttsRate': [0.7, 1.4], 'extras.breakMin': [15, 120], 'weather.lat': [-90, 90], 'weather.lon': [-180, 180] };
const COLOR = /^#[0-9a-f]{6}$/i;

let data = null, timer = null, canEncrypt = false;
const file = () => path.join(app.getPath('userData'), 'nyx.vault');

function merge(def, val) {
  if (Array.isArray(def)) return Array.isArray(val) ? val : def.slice(); // cópia: nunca mexer na lista padrão
  if (def && typeof def === 'object') {
    const out = {};
    for (const k of Object.keys(def)) out[k] = merge(def[k], val?.[k]);
    if (val && typeof val === 'object') for (const k of Object.keys(val)) if (!(k in out)) out[k] = val[k];
    return out;
  }
  return typeof val === typeof def ? val : def;
}

// Primeira abertura (ou depois de "apagar tudo"): o Nyx começa no idioma do Windows. Sem tradução para ele, inglês.
const VOICE_OF = { pt: 'jeff', en: 'ryan', es: 'davefx', fr: 'tom', de: 'thorsten', it: 'paola' };
function systemLang() {
  let tag = ''; try { tag = String(app.getPreferredSystemLanguages()[0] || ''); } catch {}
  const code = tag.slice(0, 2).toLowerCase();
  return Object.hasOwn(VOICE_OF, code) ? code : tag ? 'en' : 'pt';
}
function localize(d, raw) {
  if (raw?.settings?.lang) return d; // quem já usa mantém o idioma escolhido
  const l = systemLang();
  d.geoPending = true;
  d.settings.lang = l; d.settings.voice.lang = l; d.settings.voice.ttsVoice = VOICE_OF[l];
  return d;
}

function load() {
  canEncrypt = safeStorage.isEncryptionAvailable();
  let raw = {};
  if (fs.existsSync(file())) {
    try { raw = JSON.parse(safeStorage.decryptString(fs.readFileSync(file()))); }
    catch (e) { // arquivo ilegível: guarda uma cópia em vez de apagar e começa do zero
      try { fs.renameSync(file(), file() + '.bad-' + Date.now()); } catch {}
      console.error('cofre ilegível', e);
    }
  }
  data = localize(merge(DEFAULTS, raw), raw);
  data.secrets = raw.secrets && typeof raw.secrets === 'object' ? raw.secrets : {};
  return data;
}

function flush() {
  clearTimeout(timer); timer = null;
  if (!canEncrypt) return; // sem cifra disponível nada vai para o disco em texto puro
  const tmp = file() + '.tmp';
  fs.writeFileSync(tmp, safeStorage.encryptString(JSON.stringify(data)));
  fs.renameSync(tmp, file());
}
const save = () => { if (!timer) timer = setTimeout(() => { try { flush(); } catch (e) { console.error('salvar', e); } }, 300); };

const get = () => data;
function setSetting(key, value) {
  if (typeof key !== 'string' || !/^[a-zA-Z]+(\.[a-zA-Z]+)?$/.test(key)) throw new Error('ajuste inválido');
  const parts = key.split('.');
  let def = DEFAULTS.settings, cur = data.settings;
  for (let i = 0; i < parts.length - 1; i++) { def = def && Object.hasOwn(def, parts[i]) ? def[parts[i]] : null; cur = cur?.[parts[i]]; }
  const last = parts.at(-1);
  if (!def || !Object.hasOwn(def, last) || typeof def[last] === 'object') throw new Error('ajuste desconhecido: ' + key);
  if (typeof value !== typeof def[last]) throw new Error('tipo errado para ' + key);
  if (typeof value === 'string') {
    value = value.slice(0, key === 'ai.persona' ? 2000 : 400);
    if (key === 'mascot.image' && value && !/^[a-z0-9]{4,16}$/.test(value)) throw new Error('imagem inválida');
    if (ENUMS[key] && !ENUMS[key].includes(value)) throw new Error('valor inválido para ' + key);
    if ((key === 'theme.accent' || key === 'mascot.color') && !COLOR.test(value)) throw new Error('cor inválida');
    // a chave da API vai para este endereço: só HTTPS (ou HTTP no próprio PC)
    if (key === 'ai.customUrl' && value && !/^(https:\/\/[a-z0-9.-]+(:\d+)?|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?)(\/[^\s]*)?$/i.test(value)) throw new Error('Use um endereço https:// (ou http://localhost)');
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('número inválido');
    const r = RANGES[key]; if (r) value = Math.min(r[1], Math.max(r[0], value));
  }
  cur[last] = value; save();
  return value;
}

// Segredos: a interface só fica sabendo se existe e os 4 últimos caracteres.
const SECRET_NAMES = /^(anthropic|openai|gemini|groq|openrouter|deepseek|mistral|xai|ollama|custom|nvidia|together|fireworks|cerebras|sambanova|perplexity|cohere|huggingface|moonshot|lmstudio)$/;
function setSecret(name, value) {
  if (!SECRET_NAMES.test(name)) throw new Error('chave desconhecida');
  if (value == null || value === '') delete data.secrets[name];
  else {
    value = String(value).trim();
    if (value.length > 400 || /\s/.test(value)) throw new Error('chave com formato inválido');
    data.secrets[name] = value;
  }
  save();
}
const secret = name => data.secrets[name] || '';
const maskedSecrets = () => Object.fromEntries(Object.entries(data.secrets).map(([k, v]) => [k, '••••' + v.slice(-4)]));

function wipe() { data = localize(merge(DEFAULTS, {}), {}); data.secrets = {}; flush(); }

module.exports = { load, get, save, flush, setSetting, setSecret, secret, maskedSecrets, wipe, DEFAULTS, ENUMS, canEncrypt: () => canEncrypt };
