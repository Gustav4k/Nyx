// Recursos do dia: dicas do mascote, área de transferência, pausas, alarmes, lembretes e imagens do mascote.
const store = require('./store'), sys = require('./system'), ai = require('./ai'), cc = require('./claude');
const { tr } = require('../ui/i18n.js');
const { app, powerMonitor, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, globalShortcut, shell, Notification, dialog, session, clipboard, desktopCapturer, net: net2 } = require('electron'); // net2: "net" já é o módulo de soquetes do Node
const path = require('path'), fs = require('fs'), os = require('os'), net = require('net');
const { okMid, trustedUrl, pngFromUrl } = require('./safe');

module.exports = ({ S, live, L, state, send, notify, showPanel }) => {
// ---------- dicas do mascote (o que está para acontecer no seu dia) ----------
function mascotTip(who) { // who: 'dark' (Sombra), 'tsun' (tsundere) ou '': as mesmas dicas, com o jeito de cada uma
  const dark = who === 'dark', tsun = who === 'tsun';
  const t = store.get().tools, now = new Date(), lang = S().lang, out = [];
  const hm = ms => new Date(ms).toLocaleTimeString(lang === 'pt' ? 'pt-BR' : lang, { hour: '2-digit', minute: '2-digit' });
  const rem = t.reminders.filter(r => !r.done && r.at > Date.now() && r.at - Date.now() < 3600e3).sort((a, b) => a.at - b.at)[0];
  const tt = (a, b, c) => tr(tsun && c ? c : dark ? b : a, lang);
  if (rem) out.push(tt('Daqui a {} min: {}', 'Daqui a {} min: {}. Eu avisei.', 'Daqui a {} min: {}. N-não é como se eu me importasse, só não esquece, baka!').replace('{}', Math.max(1, Math.round((rem.at - Date.now()) / 60000))).replace('{}', rem.text));
  const open = t.todos.filter(x => !x.done).length;
  if (open) out.push(tt('Você tem {} tarefa(s) aberta(s). Bora riscar uma?', 'Você tem {} tarefa(s) aberta(s). Procrastinando, né?', 'Você tem {} tarefa(s) aberta(s). Faz logo, baka! N-não que eu me preocupe!').replace('{}', open));
  const nowHM = now.getHours() * 60 + now.getMinutes();
  const al = t.alarms.filter(a => a.on && (!a.days.length || a.days.includes(now.getDay()))).map(a => { const [h, m] = a.time.split(':').map(Number); return { a, d: h * 60 + m - nowHM }; }).filter(x => x.d > 0 && x.d < 12 * 60).sort((x, y) => x.d - y.d)[0];
  if (al) out.push(tt('Seu alarme está marcado para {}.', 'O alarme toca às {}. Boa sorte acordando.', 'O alarme toca às {}. Hmph, não me culpe se você dormir!').replace('{}', al.a.time));
  const w = live.weather;
  const rain = w?.daily?.precipitation_probability_max?.[0];
  if (rain >= 60 && now.getHours() < 18) out.push(tt('Chance de chuva hoje: {}%. Leve guarda-chuva!', 'Vai chover ({}%). Finalmente, um clima decente.', 'Vai chover ({}%). Leva guarda-chuva, baka! N-não quero que você fique doente!').replace('{}', rain));
  if (w?.current?.temperature_2m >= 31) out.push(L(tsun ? 'Tá um calor… b-beba água, baka!' : dark ? 'Calor. Detesto.' : 'Tá quente hoje! Lembre de beber água.'));
  if ((live.stats?.cpu || 0) > 85) out.push(L(tsun ? 'O PC está sofrendo! Não que eu me preocupe com ele!' : dark ? 'O PC está sofrendo. Como eu.' : 'O PC está trabalhando pesado agora. Quer que eu veja o que está pesando?'));
  const hr = now.getHours();
  if (hr === 12 || hr === 13) out.push(L(tsun ? 'Já almoçou? N-não que eu tenha preparado nada para você!' : dark ? 'Hora de almoçar. Vai logo e me deixa em paz.' : 'Já almoçou? Uma pausa faz bem.'));
  if (hr >= 23 || hr < 2) out.push(L(tsun ? 'Já é tarde, baka! Vai dormir… n-não que eu me importe!' : dark ? 'Já é tarde. Vá dormir e me deixe em paz.' : 'Já está tarde. Que tal descansar um pouco?'));
  if (t.timer) out.push(tt('Seu timer termina às {}.', 'O timer acaba às {}. Não vou ficar de olho por você.', 'O timer acaba às {}. Hmph, estou de olho. P-por acaso!').replace('{}', hm(t.timer.endsAt)));
  return out.length ? out[Math.floor(Math.random() * out.length)] : null;
}

// ---------- histórico da área de transferência (opcional, cifrado) e pausas saudáveis ----------
let activeMin = 0;
const looksSecret = x => !/\s/.test(x) && x.length >= 8 && x.length <= 128 && /[a-z]/.test(x) && /[A-Z0-9]/.test(x) && /[^a-zA-Z]/.test(x) && !/^https?:/i.test(x); // parece senha/chave: não guarda
setInterval(() => {
  try {
    if (!store.get() || !S().extras.clipboard) { state.lastClip = null; return; }
    const x = clipboard.readText(); if (state.lastClip === null) { state.lastClip = x; return; } // não pega o que já estava copiado ao ligar
    if (!x || x === state.lastClip) return; state.lastClip = x;
    if (x.length > 5000 || looksSecret(x.trim())) return;
    const c = store.get().tools; c.clips = [{ text: x, at: Date.now() }, ...(c.clips || []).filter(k => k.text !== x)].slice(0, 30);
    store.save(); send('tools', c);
  } catch {}
}, 1500);
setInterval(() => {
  if (!store.get()) return;
  if (live.idle > 5 * 60000) { activeMin = 0; return; } // longe do PC: isso já conta como pausa
  if (live.idle < 2 * 60000) activeMin++;
  if (S().extras.breaks && activeMin >= S().extras.breakMin) {
    activeMin = 0;
    const msg = L('Hora de uma pausa: levante, alongue e beba um copo de água.');
    notify('Pausa', msg, 'tools'); send('mascotSay', msg);
  }
}, 60000);

// ---------- Recursos: alarmes, lembretes e timer ----------
const str = (v, n) => String(v ?? '').slice(0, n), arr = (v, n) => Array.isArray(v) ? v.slice(0, n) : [];
function cleanTools(p) { // tudo o que a tela manda é conferido antes de ir para o cofre
  const o = {};
  if ('alarms' in p) o.alarms = arr(p.alarms, 50).filter(a => /^([01]\d|2[0-3]):[0-5]\d$/.test(a?.time)).map(a => ({ id: str(a.id, 24), time: a.time, days: [...new Set(arr(a.days, 7).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))], label: str(a.label, 60), on: a.on !== false, last: str(a.last, 20) }));
  if ('reminders' in p) o.reminders = arr(p.reminders, 200).filter(r => Number.isFinite(r?.at)).map(r => ({ id: str(r.id, 24), at: r.at, text: str(r.text, 200), done: !!r.done }));
  if ('todos' in p) o.todos = arr(p.todos, 300).map(t => ({ id: str(t?.id, 24), text: str(t?.text, 200), done: !!t?.done })).filter(t => t.text);
  if ('notes' in p) o.notes = str(p.notes, 20000);
  return o;
}
const snoozes = []; // shortcut: soneca fica só na memória; se o Nyx fechar durante a soneca ela se perde
function ring(title, body) {
  state.lastRing = { title, body };
  notify(title, body || '', 'tools');
  if (S().island.enabled && state.island && !state.island.isDestroyed()) send('ring', { title: L(title), body });
  else { showPanel('tools'); setTimeout(() => send('ring', { title: L(title), body }), 1500); }
}
function toolsTick() {
  if (!store.get()) return; // cofre ainda não carregou
  const t = store.get().tools, now = new Date(), hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, key = now.toDateString() + ' ' + hm;
  let dirty = false;
  for (const a of t.alarms) if (a.on && a.time === hm && a.last !== key && (!a.days.length || a.days.includes(now.getDay()))) {
    a.last = key; if (!a.days.length) a.on = false; dirty = true; ring(a.label || 'Alarme', a.time);
  }
  for (const r of t.reminders) if (!r.done && r.at <= Date.now()) { r.done = true; dirty = true; notify('Lembrete', r.text, 'tools'); }
  if (t.timer && t.timer.endsAt <= Date.now()) { const l = t.timer.label; t.timer = null; dirty = true; ring(l || 'Timer', 'Acabou o tempo'); }
  for (let i = snoozes.length - 1; i >= 0; i--) if (snoozes[i].at <= Date.now()) { const z = snoozes.splice(i, 1)[0]; ring(z.title, z.body); }
  if (dirty) { store.save(); send('tools', t); }
}
setInterval(() => { try { toolsTick(); } catch (e) { console.error('recursos', e); } }, 5000);

// ---------- mascotes de imagem: a imagem fica na pasta de dados do Nyx (nada vai para o repositório nem para o instalador) ----------
const MDIR = () => path.join(app.getPath('userData'), 'mascots');
const readMIndex = () => { try { const j = JSON.parse(fs.readFileSync(path.join(MDIR(), 'index.json'), 'utf8')); return Array.isArray(j) ? j.filter(x => okMid(x?.id)).map(x => ({ id: x.id, name: String(x.name || '').slice(0, 40), mode: ['cut', 'oval', 'full'].includes(x.mode) ? x.mode : 'full' })) : []; } catch { return []; } };
const writeMIndex = l => { fs.mkdirSync(MDIR(), { recursive: true }); fs.writeFileSync(path.join(MDIR(), 'index.json'), JSON.stringify(l)); };
const mFile = (id, cut) => path.join(MDIR(), id + (cut ? '.cut' : '') + '.png');
const pngUrl = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const fromPngUrl = u => { const b = pngFromUrl(u); if (nativeImage.createFromBuffer(b).isEmpty()) throw new Error('imagem inválida'); return b; };

// Sombra: escolher o mascote sombrio grava também o fundo "cinza morto" e o vermelho apagado (só se ainda estiverem no padrão);
// trocar de mascote desfaz isso (só o que ainda for o tema da Sombra), para os Ajustes mostrarem o que está valendo
function syncShadowTheme(oldKind) {
  const kind = S().mascot.kind, t = S().theme;
  if (kind === 'wraith' && oldKind !== 'wraith') {
    if (t.base === 'midnight') store.setSetting('theme.base', 'shadow');
    if (String(t.accent).toLowerCase() === '#4c8dff') store.setSetting('theme.accent', '#9b2f39');
  } else if (kind !== 'wraith' && oldKind === 'wraith') {
    if (t.base === 'shadow') store.setSetting('theme.base', 'midnight');
    if (String(t.accent).toLowerCase() === '#9b2f39') store.setSetting('theme.accent', '#4c8dff');
  }
}

return { mascotTip, cleanTools, snoozes, MDIR, readMIndex, writeMIndex, mFile, pngUrl, fromPngUrl, syncShadowTheme };
};
