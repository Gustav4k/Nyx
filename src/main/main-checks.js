// Erros, diagnóstico, comandos rápidos, ações e varredura.
const store = require('./store'), sys = require('./system'), ai = require('./ai'), cc = require('./claude');
const { app, powerMonitor, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, globalShortcut, shell, Notification, dialog, session, clipboard, desktopCapturer, net: net2 } = require('electron'); // net2: "net" já é o módulo de soquetes do Node
const path = require('path'), fs = require('fs'), os = require('os'), net = require('net');
const quick = require('./quick'), NyxJokes = require('../ui/jokes.js');
const { tr } = require('../ui/i18n.js');

module.exports = ({ send, S, L, live, state, showPanel, agent, wipeLoginPasswords, notify, recompute }) => {
// ---------- erros ----------
const problems = require('../ui/errors.js');
const WHERE = { chat: 'Conversa', weather: 'Clima', update: 'Atualização', tts: 'Voz', voice: 'Voz', mascot: 'Mascote', backup: 'Backup', fix: 'Ajustes automáticos', disk: 'Espaço', junk: 'Espaço', file: 'Espaço', perf: 'Desempenho', sec: 'Segurança', ai: 'Inteligência', logins: 'Senhas', skills: 'Claude Code' };
function logError(where, message) {
  const d = store.get(), detail = problems.redact(message), last = d.errors[0];
  if (!detail || /^(Cancelado|Espere a resposta)/.test(detail)) return;
  if (last && last.where === where && last.detail === detail) { last.at = Date.now(); last.n++; }
  else { d.errors.unshift({ at: Date.now(), where, detail, n: 1 }); d.errors.length = Math.min(d.errors.length, 50); }
  store.save(); send('errors', d.errors);
}
// "o que está errado agora": internet, a IA escolhida e a das respostas instantâneas
async function diagnose() {
  const out = [], check = async (title, fn) => { try { out.push({ ok: true, title, detail: (await fn()) || 'Funcionando' }); } catch (e) { out.push({ ok: false, title, detail: problems.redact(e.message) }); } };
  await check('Internet', async () => { await net2.fetch('https://api.github.com/zen', { signal: AbortSignal.timeout(8000) }); });
  const brains = [...new Set([S().ai.provider, S().ai.turbo].filter(Boolean))];
  for (const id of brains) await check(ai.PROVIDERS[id].name, async () => {
    if (id !== 'claude-code') { await ai.listModels(id); return; }
    if (!S().perms.claudeCode) throw new Error('O uso do Claude Code está desligado em Ajustes → Permissões.');
    if (!cc.findClaude()) throw new Error('Não achei o Claude Code neste PC.');
    const w = await checkCcProxy(); if (w) throw new Error(w);
  });
  return out;
}
// "a chave funciona?": uma pergunta mínima ao serviço (listar modelos não basta, há listas públicas)
async function testBrain(id) {
  const p = ai.PROVIDERS[id]; if (!p) throw new Error('provedor inválido');
  if (id === 'claude-code') { if (!cc.findClaude()) throw new Error('Não achei o Claude Code neste PC.'); const w = await checkCcProxy(); if (w) throw new Error(w); return true; }
  try { await ai.chat({ provider: id, system: 'Responda só: ok', messages: [{ role: 'user', content: 'ok' }], onDelta: () => {}, signal: AbortSignal.timeout(30000) }); }
  catch (e) { throw new Error(p.name + ': ' + problems.redact(e.message)); }
  return true;
}
async function ollamaPull() {
  const r = await net2.fetch('http://127.0.0.1:11434/api/pull', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'llama3.2', stream: false }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('Ollama: ' + (j.error || r.status));
  return true;
}
// nada grande é baixado sem você ver o tamanho e aceitar
async function askDownload(what, size) {
  const r = await dialog.showMessageBox({ type: 'question', title: 'Nyx', message: L(what) + ' (' + size + ')', detail: L('É baixado uma vez e fica no seu PC.'), buttons: [L('Baixar'), L('Cancelar')], defaultId: 0, cancelId: 1, noLink: true });
  if (r.response !== 0) throw new Error('Cancelado: nada foi baixado.');
}
function claudeLogin() { // abre um terminal com o login oficial do Claude Code
  const exe = cc.findClaude(); if (!exe) throw new Error('Não achei o Claude Code neste PC.');
  require('child_process').spawn(exe.cmd, [...exe.pre, 'auth', 'login'], { detached: true, stdio: 'ignore', env: cc.cleanEnv() }).unref();
  return true;
}

// O settings.json do Claude Code pode apontar para um servidor local (proxy). Se ele não responder, avisa em vez de ficar preso.
async function checkCcProxy() {
  let url = '';
  try { url = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude', 'settings.json'), 'utf8')).env?.ANTHROPIC_BASE_URL || ''; } catch {}
  const m = url.match(/^https?:\/\/(127\.0\.0\.1|localhost):(\d+)/);
  if (!m) { live.ccWarn = null; return null; }
  const ok = await new Promise(res => { const s = net.connect(+m[2], m[1]); s.setTimeout(1500); s.on('connect', () => { s.destroy(); res(true); }); s.on('error', () => res(false)); s.on('timeout', () => { s.destroy(); res(false); }); });
  live.ccWarn = ok ? null : `O seu Claude Code está configurado para usar ${url} (em ~/.claude/settings.json), mas nada responde nesse endereço. Ligue esse serviço, ou tire ANTHROPIC_BASE_URL e ANTHROPIC_AUTH_TOKEN do settings.json e faça login de novo (num terminal: claude auth login). Enquanto isso, escolha outro cérebro em Ajustes → Inteligência.`;
  send('ccWarn', live.ccWarn);
  return live.ccWarn;
}

// Comandos rápidos (voz/ilha) que não precisam de IA
// comandos rápidos (src/main/quick.js): timer, alarme, lembrete, nota, tarefa, contas e conversões, sem IA
function runQuick(text) {
  if (/^(?:(?:me )?conta(?:r)?|fala|diz|tell me|tell)?\s*(?:uma |a )?(?:outra )?(?:piada|joke)s?(?:\s+(?:por favor|pra mim|para mim|please))?[?!.]*$/i.test(text.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) { send('mascotJoke'); return NyxJokes.next(S().lang); }
  const q = quick.parse(text); if (!q) return null;
  const t = store.get().tools, lang = S().lang, uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const hm = ms => new Date(ms).toLocaleTimeString(lang === 'pt' ? 'pt-BR' : lang, { hour: '2-digit', minute: '2-digit' });
  const dur = sec => sec >= 3600 ? quick.fmt(sec / 3600, lang) + ' h' : sec >= 60 ? quick.fmt(sec / 60, lang) + ' min' : sec + ' s';
  let r;
  if (q.kind === 'timer') { if (q.secs < 1 || q.secs > 36000) return null; t.timer = { endsAt: Date.now() + q.secs * 1000, label: q.label || '' }; r = tr('Timer de {} ligado.', lang).replace('{}', dur(q.secs)); }
  else if (q.kind === 'alarm') { if (t.alarms.length >= 50) return L('Você já tem 50 alarmes. Apague algum em Recursos.'); t.alarms.push({ id: uid(), time: q.time, days: [], label: q.label, on: true, last: '' }); r = tr('Alarme criado para {}.', lang).replace('{}', q.time); }
  else if (q.kind === 'reminder') { t.reminders.push({ id: uid(), at: q.at, text: q.text, done: false }); r = tr('Vou te lembrar às {}.', lang).replace('{}', hm(q.at)); }
  else if (q.kind === 'note') { t.notes = (t.notes ? t.notes.replace(/\s+$/, '') + '\n' : '') + q.text; t.notes = t.notes.slice(-20000); r = L('Anotado nas suas notas.'); }
  else if (q.kind === 'todo') { if (t.todos.length >= 300) return null; t.todos.push({ id: uid(), text: q.text, done: false }); r = L('Tarefa adicionada.'); }
  else if (q.kind === 'calc') return q.expr + ' = ' + quick.fmt(q.result, lang);
  else if (q.kind === 'convert') return quick.fmt(q.value, lang) + ' ' + q.from + ' = ' + quick.fmt(q.result, lang, 2) + ' ' + q.to;
  store.save(); send('tools', t);
  return r;
}
function intent(text) {
  const qr = runQuick(text); if (qr) return qr;
  const t = text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const music = live.media?.title;
  if (/\b(pausa|pause|pausar|parar a musica|continua(r)? a musica|play)\b/.test(t) && music) { state.senses?.cmd('toggle'); return 'Feito.'; }
  if (/\b(proxima|pula(r)?|avanca(r)?)\b.*\b(musica|faixa)?/.test(t) && /musica|faixa|proxima/.test(t) && music) { state.senses?.cmd('next'); return 'Próxima!'; }
  if (/\b(anterior|volta(r)? a musica)\b/.test(t) && music) { state.senses?.cmd('prev'); return 'Voltei.'; }
  if (/\b(abre|abrir|mostra|mostrar)\b.*\b(painel|nyx|app)\b/.test(t)) { showPanel(); return 'Abrindo o painel.'; }
  if (/\b(que horas|horas sao)\b/.test(t)) return new Date().toLocaleTimeString(S().lang === 'pt' ? 'pt-BR' : S().lang, { hour: '2-digit', minute: '2-digit' });
  if (/\b(varre|escane|procura|verifica)\w*\b.*\bvirus\b/.test(t)) { doAction('scan_quick'); return 'Começando uma varredura rápida.'; }
  if (/\b(tocando|que musica)\b/.test(t)) return music ? `Tocando ${live.media.title}${live.media.artist ? ' — ' + live.media.artist : ''}.` : 'Nada tocando agora.';
  return null;
}

function doAction(a) {
  switch (a) {
    case 'scan_quick': return startScan('quick');
    case 'scan_full': showPanel('security'); return null;
    case 'space': case 'clean': showPanel('space'); return null;
    case 'perf': showPanel('perf'); return null;
    case 'security': showPanel('security'); return null;
    case 'panel': showPanel(); return null;
    case 'update': showPanel('settings:updates'); return null;
    case 'errors': showPanel('settings:errors'); return null;
    case 'connectors': showPanel('connectors'); return null;
    case 'music_toggle': state.senses?.cmd('toggle'); return null;
    case 'music_next': state.senses?.cmd('next'); return null;
  }
  throw new Error('ação desconhecida');
}

async function startScan(kind, folder) {
  if (!S().perms.antivirus) throw new Error('Varreduras estão desligadas em Ajustes → Permissões.');
  if (kind === 'folder' && !(typeof folder === 'string' && fs.existsSync(folder))) throw new Error('pasta inválida');
  agent('scanning', 'Procurando vírus…');
  send('scan', { running: true, kind, pct: 0 });
  try {
    const r = await sys.virusScan(kind, folder, p => { send('scan', { running: true, kind, ...p }); });
    if (r.found.length) wipeLoginPasswords('A varredura achou ameaças no PC.');
    live.scan = { ...r, at: Date.now() };
    const h = store.get().history.scans; h.push({ at: Date.now(), kind, found: r.found.length, engine: r.engine }); if (h.length > 50) h.shift(); store.save();
    send('scan', { running: false, result: live.scan });
    notify(r.found.length ? '⚠ Ameaças encontradas' : 'Nenhum vírus encontrado', `${r.engine}: ${r.objects} objetos verificados em ${r.secs}s.`, 'security');
    agent(r.found.length ? 'alert' : 'done', r.found.length ? r.found.length + ' ameaça(s)!' : 'PC limpo!');
    recompute();
    return live.scan;
  } catch (e) {
    send('scan', { running: false, error: e.message }); agent('idle');
    throw e;
  }
}

return { problems, WHERE, logError, diagnose, testBrain, ollamaPull, askDownload, claudeLogin, checkCcProxy, runQuick, intent, doAction, startScan };
};
