// Backup do Nyx num arquivo protegido por senha (scrypt + AES-256-GCM). Ao restaurar, nada do arquivo entra sem conferência,
// e permissões e o modo do Claude Code NÃO vêm do backup: quem libera isso é você, neste PC.
const crypto = require('crypto'), zlib = require('zlib'), fs = require('fs'), path = require('path');
const { okMid, pngFromUrl } = require('./safe');

const MAGIC = Buffer.from('NYXBK1'), MIN_PASSWORD = 8, MAX_FILE = 200e6;
const key = (password, salt) => crypto.scryptSync(String(password), salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });

function seal(obj, password) {
  if (String(password || '').length < MIN_PASSWORD) throw new Error('A senha do backup precisa de pelo menos 8 caracteres.');
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(password, salt), iv);
  const body = Buffer.concat([c.update(zlib.gzipSync(JSON.stringify(obj))), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body]);
}
function open(buf, password) {
  if (!Buffer.isBuffer(buf) || buf.length < 50 || buf.length > MAX_FILE || !buf.subarray(0, 6).equals(MAGIC)) throw new Error('Este arquivo não é um backup do Nyx.');
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', key(password, buf.subarray(6, 22)), buf.subarray(22, 34)); d.setAuthTag(buf.subarray(34, 50));
    return JSON.parse(zlib.gunzipSync(Buffer.concat([d.update(buf.subarray(50)), d.final()]), { maxOutputLength: 400e6 }));
  } catch { throw new Error('Senha errada ou arquivo danificado.'); }
}

const b64 = f => { try { return fs.readFileSync(f).toString('base64'); } catch { return null; } };
function collect(data, mascotDir) { // tudo o que é seu: ajustes, chaves, conversas, recursos, logins, falas e imagens do mascote
  let index = []; try { index = JSON.parse(fs.readFileSync(path.join(mascotDir, 'index.json'), 'utf8')); } catch {}
  const mascots = (Array.isArray(index) ? index : []).filter(x => okMid(x?.id)).map(x => ({ id: x.id, name: x.name, mode: x.mode, orig: b64(path.join(mascotDir, x.id + '.png')), cut: b64(path.join(mascotDir, x.id + '.cut.png')) })).filter(x => x.orig);
  const { settings, secrets, chats, archive, tools, logins, loginsNever, personaLines } = data;
  return { v: 1, at: Date.now(), settings, secrets, chats, archive, tools, logins, loginsNever, personaLines, mascots };
}

const list = (v, n) => Array.isArray(v) ? v.slice(-n) : [];
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const msg = m => m && (m.role === 'user' || m.role === 'assistant') ? { role: m.role, text: str(m.text, 100000), at: Number(m.at) || 0, id: str(m.id, 40), model: str(m.model, 60), tools: [] } : null; // sem caminhos de arquivo do outro PC
const msgs = v => list(v, 300).map(msg).filter(Boolean);
const NOT_RESTORED = k => k.startsWith('perms.') || k.startsWith('updates.') || k === 'claude.permissionMode' || k === 'claude.cwd' || k === 'mascot.image' || k === 'onboarded';

// Aplica um backup já decifrado. store = o cofre; cleanTools = a mesma conferência da tela de Recursos.
function apply(b, { store, cleanTools, mascotDir }) {
  if (!b || b.v !== 1 || typeof b.settings !== 'object' || !b.settings) throw new Error('Este backup é de uma versão que não sei ler.');
  const keep = JSON.parse(JSON.stringify(store.get().settings));
  store.wipe();
  const d = store.get();
  d.geoPending = false;
  d.settings.perms = keep.perms; d.settings.claude.permissionMode = keep.claude.permissionMode; d.settings.claude.cwd = keep.claude.cwd; d.settings.updates = keep.updates; d.settings.onboarded = true;
  for (const [top, def] of Object.entries(store.DEFAULTS.settings)) {
    const keys = def && typeof def === 'object' ? Object.keys(def).map(k => [top + '.' + k, b.settings[top]?.[k]]) : [[top, b.settings[top]]];
    for (const [k, v] of keys) if (v !== undefined && !NOT_RESTORED(k)) try { store.setSetting(k, v); } catch {} // valor inválido: fica o padrão
  }
  for (const [name, value] of Object.entries(b.secrets || {})) try { store.setSecret(name, value); } catch {}
  for (const c of Object.keys(d.chats)) d.chats[c] = msgs(b.chats?.[c]);
  d.archive = list(b.archive, 500).filter(a => a && Object.hasOwn(d.chats, a.chat)).map(a => ({ id: str(a.id, 40), chat: a.chat, title: str(a.title, 200), at: Number(a.at) || 0, msgs: msgs(a.msgs), session: '' }));
  Object.assign(d.tools, cleanTools(b.tools || {}));
  d.logins = list(b.logins, 500).map(l => ({ id: str(l?.id, 40), name: str(l?.name, 60), match: str(l?.match, 120), user: str(l?.user, 200), ...(str(l?.pass, 400) && { pass: str(l.pass, 400) }) })).filter(l => l.id && l.name && l.match && l.user);
  d.loginsNever = list(b.loginsNever, 500).map(x => str(x, 200)).filter(Boolean);
  d.personaLines = require('./persona').clean(b.personaLines);

  const index = [];
  fs.rmSync(mascotDir, { recursive: true, force: true }); fs.mkdirSync(mascotDir, { recursive: true });
  for (const m of list(b.mascots, 24)) {
    try {
      if (!okMid(m?.id)) continue;
      const orig = pngFromUrl('data:image/png;base64,' + m.orig), cut = m.cut ? pngFromUrl('data:image/png;base64,' + m.cut) : null;
      fs.writeFileSync(path.join(mascotDir, m.id + '.png'), orig); if (cut) fs.writeFileSync(path.join(mascotDir, m.id + '.cut.png'), cut);
      index.push({ id: m.id, name: str(m.name, 40), mode: ['cut', 'oval', 'full'].includes(m.mode) && (m.mode !== 'cut' || cut) ? m.mode : 'full' });
    } catch {} // imagem ruim: pula só ela
  }
  fs.writeFileSync(path.join(mascotDir, 'index.json'), JSON.stringify(index));
  const img = b.settings.mascot?.image; if (index.some(x => x.id === img)) store.setSetting('mascot.image', img);
  store.flush();
}
module.exports = { seal, open, collect, apply, MIN_PASSWORD, MAX_FILE };
