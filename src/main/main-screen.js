// Cidade do clima, explicar a tela e backup.
const store = require('./store'), sys = require('./system'), ai = require('./ai'), cc = require('./claude');
const weather = require('./weather'), updater = require('./updater'), voice = require('./voice'), sense = require('./sense'), tts = require('./tts');
const { app, powerMonitor, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, globalShortcut, shell, Notification, dialog, session, clipboard, desktopCapturer, net: net2 } = require('electron'); // net2: "net" já é o módulo de soquetes do Node
const path = require('path'), fs = require('fs'), os = require('os'), net = require('net');
const logins = require('./logins');

module.exports = ({ afterSetting, S, running, notify, secure, UI, showPanel, chatSend, L, state, MDIR, CHATS, cleanTools }) => {
// ---------- cidade do clima numa instalação nova ----------
async function locateUser() {
  if (!store.get().geoPending) return;
  const found = await require('./geo').locate({ search: weather.searchCity, region: app.getLocaleCountryCode() });
  const d = store.get();
  if (!found || !d.geoPending) return;
  d.geoPending = false;
  if (JSON.stringify(d.settings.weather) === JSON.stringify(store.DEFAULTS.settings.weather)) { Object.assign(d.settings.weather, found); afterSetting('weather.city'); } // se você já escolheu a cidade, ela vale
  store.save();
}

// ---------- explicar a tela ----------
// Só quando você pede (atalho ou menu da bandeja) e com a permissão ligada. A imagem fica só na memória: vai para a IA escolhida e é descartada.
let grabbing = false, shot = null; // shot: { win, img } enquanto você escolhe a área
async function grabScreen(d) { // a tela onde está o mouse, na resolução real
  const size = { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) };
  const found = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size });
  const img = (found.find(s => s.display_id === String(d.id)) || found[0])?.thumbnail;
  if (!img || img.isEmpty()) throw new Error('Não consegui capturar a tela.');
  return img;
}
// recorta a área escolhida (frações 0..1) e reduz ao tamanho aceito pelas APIs de visão
function cropPng(img, r) {
  const { width: W, height: H } = img.getSize(), f = v => Math.min(1, Math.max(0, Number(v) || 0));
  const x = Math.floor(f(r?.x) * W), y = Math.floor(f(r?.y) * H), w = Math.min(W - x, Math.round(f(r?.w) * W)), h = Math.min(H - y, Math.round(f(r?.h) * H));
  if (w < 8 || h < 8) throw new Error('Área pequena demais.');
  let out = img.crop({ x, y, width: w, height: h });
  const k = 1568 / Math.max(w, h); if (k < 1) out = out.resize({ width: Math.round(w * k), height: Math.round(h * k) });
  let png = out.toPNG();
  while (png.length > 3.6e6) { out = out.resize({ width: Math.round(out.getSize().width * 0.8) }); png = out.toPNG(); }
  return png;
}
function closeShot() { const s = shot; shot = null; if (s && !s.win.isDestroyed()) s.win.destroy(); } // a foto sai da memória junto
async function explainScreen() {
  if (grabbing || !S().perms.seeScreen) return;
  if (shot) return shot.win.focus();
  if (running.nyx) return notify('Nyx', 'Espere a resposta anterior terminar (ou toque em parar).', 'chat');
  grabbing = true;
  try {
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const img = await grabScreen(d); // antes de abrir a janela de seleção, para ela não aparecer na foto
    const win = new BrowserWindow({ ...d.bounds, frame: false, show: false, resizable: false, movable: false, minimizable: false, maximizable: false, skipTaskbar: true, alwaysOnTop: true, backgroundColor: '#000000', webPreferences: secure });
    win.setAlwaysOnTop(true, 'screen-saver'); win.setBounds(d.bounds);
    shot = { win, img };
    win.on('closed', () => { if (shot?.win === win) shot = null; });
    win.once('ready-to-show', () => { win.show(); win.focus(); });
    await win.loadFile(path.join(UI, 'shot.html'));
  } catch (e) { closeShot(); notify('Nyx', e.message, 'chat'); } finally { grabbing = false; }
}
const fromShot = e => { if (!shot || e.sender !== shot.win.webContents) throw new Error('origem não permitida'); return shot; };
async function askShot(e, rect, question) {
  const png = cropPng(fromShot(e).img, rect);
  closeShot(); showPanel('chat');
  try { await chatSend({ chat: 'nyx', text: String(question || '').trim().slice(0, 2000) || L('Explique o que está na tela agora.') }, png); }
  catch (err) { notify('Nyx', err.message, 'chat'); }
  return true;
}

// ---------- backup ----------
const BACKUP_FILTER = () => [{ name: L('Backup do Nyx'), extensions: ['nyxbackup'] }];
const dialogParent = () => state.panel && !state.panel.isDestroyed() ? state.panel : undefined;
async function backupExport(password) {
  const d = store.get();
  // o arquivo leva chaves e senhas: com o Windows Hello ligado, só a pessoa dona do PC pode gerar
  if (S().logins.hello && (d.logins.some(l => l.pass) || Object.keys(d.secrets).length)) {
    const r = await logins.hello(L('O Nyx vai criar um backup com as suas chaves e senhas'));
    if (r !== 'Verified' && r !== 'unavailable') throw new Error('Cancelado: o backup não foi criado.');
  }
  const bk = require('./backup'), file = bk.seal(bk.collect(d, MDIR()), password);
  const r = await dialog.showSaveDialog(dialogParent(), { title: L('Salvar o backup'), defaultPath: path.join(app.getPath('documents'), 'nyx-' + new Date().toISOString().slice(0, 10) + '.nyxbackup'), filters: BACKUP_FILTER() });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, file);
  return path.basename(r.filePath);
}
async function backupImport(password) {
  const r = await dialog.showOpenDialog(dialogParent(), { title: L('Restaurar um backup'), properties: ['openFile'], filters: BACKUP_FILTER() });
  if (r.canceled || !r.filePaths[0]) return null;
  const bk = require('./backup');
  if (fs.statSync(r.filePaths[0]).size > bk.MAX_FILE) throw new Error('Este arquivo não é um backup do Nyx.');
  const data = bk.open(fs.readFileSync(r.filePaths[0]), password); // senha errada: para aqui, sem mudar nada
  for (const c of CHATS) running[c]?.stop();
  bk.apply(data, { store, cleanTools, mascotDir: MDIR() });
  setTimeout(() => { app.relaunch(); state.quitting = true; app.quit(); }, 1200); // reabre já com tudo restaurado
  return true;
}

return { locateUser, closeShot, explainScreen, fromShot, askShot, backupExport, backupImport };
};
