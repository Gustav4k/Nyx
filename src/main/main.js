// Nyx — processo principal: janelas (painel, ilha dinâmica, mascote), bandeja, atalhos, IA/Claude Code e cuidado do PC.
const { app, powerMonitor, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, globalShortcut, shell, Notification, dialog, session, clipboard, desktopCapturer, net: net2 } = require('electron'); // net2: "net" já é o módulo de soquetes do Node
const path = require('path'), fs = require('fs'), os = require('os'), net = require('net');
const store = require('./store'), sys = require('./system'), ai = require('./ai'), cc = require('./claude');
const quick = require('./quick'), NyxJokes = require('../ui/jokes.js');
const { okMid, trustedUrl, pngFromUrl } = require('./safe');
const logins = require('./logins');
const weather = require('./weather'), updater = require('./updater'), voice = require('./voice'), sense = require('./sense'), tts = require('./tts');

// identidade na barra de tarefas (igual à dos atalhos do instalador). Diferente do appId da instalação: o Windows guardava o
// ícone do Electron para a identidade antiga e não largava mais.
const AUMID = 'Gustav4k.Nyx';
app.setAppUserModelId(AUMID);
if (process.env.NYX_PROFILE) app.setPath('userData', process.env.NYX_PROFILE); // testes: perfil separado, nunca os dados reais
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

const UI = path.join(__dirname, '..', 'ui');
const ICON = path.join(__dirname, '..', '..', 'assets', 'icon.png');
// ícone da barra de tarefas: o Nyx.exe é o electron.exe original (o antivírus o reconhece), então o ícone vem daqui, não do executável
const ICO = app.isPackaged ? path.join(process.resourcesPath, 'nyx.ico') : path.join(__dirname, '..', '..', 'assets', 'icon.ico');
const taskbarIcon = w => { try { w.setAppDetails({ appId: AUMID, appIconPath: ICO, appIconIndex: 0, ...(app.isPackaged && { relaunchCommand: `"${process.execPath}"`, relaunchDisplayName: 'Nyx' }) }); } catch {} };
const PRELOAD = path.join(__dirname, 'preload.js');
const BOOT = process.argv.includes('--boot');
const TEST = process.env.NYX_TEST === '1';

let tray = null;
// o que muda durante o uso e é visto por mais de um módulo
const state = { panel: null, island: null, mascot: null, senses: null, quitting: false, mapJob: null, lastMap: null, junkJob: null, lastClip: null, lastRing: null };
const S = () => store.get().settings;
const wins = () => [state.panel, state.island, state.mascot].filter(w => w && !w.isDestroyed());
const send = (ev, data) => { for (const w of wins()) w.webContents.send('nyx:' + ev, data); };
const live = { stats: null, drives: [], weather: null, media: null, fullscreen: false, idle: 0, perf: null, sec: null, junk: null, tips: [], score: null, agent: { state: 'idle' }, scan: null, update: null, ccWarn: null };

// ---------- janelas ----------
const secure = { preload: PRELOAD, contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, webviewTag: false };

function createPanel(show) {
  if (show) tts.warm(tts.pick(S().voice.ttsVoice, S().lang), S().voice.ttsRate); // o "ouvir" já encontra a voz pronta
  if (state.panel && !state.panel.isDestroyed()) { if (show) { state.panel.show(); state.panel.focus(); } return state.panel; }
  const glass = S().theme.glass;
  state.panel = new BrowserWindow({
    width: 1240, height: 800, minWidth: 980, minHeight: 640, ...(process.env.NYX_PROFILE && process.env.NYX_SMALL && { width: 980, height: 640 }), // teste das telas: a menor janela show: false, frame: false, icon: ICO, title: 'Nyx',
    backgroundColor: glass ? '#00000000' : '#070b16', backgroundMaterial: glass ? 'acrylic' : 'none',
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#dfe8ff', height: 44 },
    webPreferences: secure,
  });
  taskbarIcon(state.panel);
  state.panel.loadFile(path.join(UI, 'panel.html'));
  state.panel.once('ready-to-show', () => { if (show) state.panel.show(); });
  state.panel.on('close', e => { if (!state.quitting) { e.preventDefault(); state.panel.hide(); unloadPanelLater(); } }); // fecha para a bandeja; sair é pelo menu da bandeja
  return state.panel;
}
// painel fechado há 1 min e sem tarefa rodando: sai da memória (é a parte que mais gasta RAM); reabre em ~1 s
let unloadT = null;
function unloadPanelLater() {
  clearTimeout(unloadT);
  unloadT = setTimeout(function tryUnload() {
    if (!state.panel || state.panel.isDestroyed() || state.panel.isVisible()) return;
    if (Object.keys(running).length || sys.workBusy()) { unloadT = setTimeout(tryUnload, 30000); return; } // resposta chegando ou disco sendo medido: espera terminar
    state.panel.destroy(); state.panel = null;
  }, 60000);
}
const showPanel = (route) => { createPanel(true); if (route) state.panel.webContents.send('nyx:route', route); };

const ISLAND_W = 760, ISLAND_H = 340; // folga em volta da ilha aberta (600 px) para a sombra e o brilho não serem cortados na borda da janela
function placeIsland() {
  if (!state.island) return;
  // posição escolhida em Ajustes → Ilha: em cima (na borda da tela) ou embaixo (acima da barra de tarefas), à esquerda, no meio ou à direita
  const pos = S().island.pos || 'top', bottom = pos.startsWith('bottom'), d = bottom ? screen.getPrimaryDisplay().workArea : screen.getPrimaryDisplay().bounds;
  const x = pos.endsWith('left') ? d.x : pos.endsWith('right') ? d.x + d.width - ISLAND_W : d.x + (d.width - ISLAND_W) / 2;
  const y = bottom ? d.y + d.height - ISLAND_H - S().island.y : d.y + S().island.y;
  state.island.setBounds({ x: Math.round(x), y: Math.round(y), width: ISLAND_W, height: ISLAND_H });
}
function createIsland() {
  if (state.island && !state.island.isDestroyed()) return;
  state.island = new BrowserWindow({
    width: ISLAND_W, height: ISLAND_H, frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, show: false, focusable: true, title: 'Nyx Island', icon: ICO,
    webPreferences: { ...secure, backgroundThrottling: false },
  });
  taskbarIcon(state.island);
  state.island.setAlwaysOnTop(true, 'screen-saver');
  state.island.setIgnoreMouseEvents(true, { forward: true });
  placeIsland();
  state.island.loadFile(path.join(UI, 'island.html'));
  state.island.once('ready-to-show', () => syncVisibility());
}
// O mascote abre a partir da ilha (window.open) e divide o processo dela: duas janelas transparentes, uma memória só.
let mascotOpening = false;
function createMascot() {
  if ((state.mascot && !state.mascot.isDestroyed()) || mascotOpening) return;
  const wa = screen.getPrimaryDisplay().workArea;
  const opts = { ...wa, frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, hasShadow: false, alwaysOnTop: true, show: false, focusable: true, title: 'Nyx Mascote', icon: ICO,
    webPreferences: { ...secure, backgroundThrottling: false } }; // sem repetir aqui, a janela aberta pela ilha ficava sem o preload (sem ponte com o Nyx)
  const setup = w => {
    state.mascot = w; mascotOpening = false; taskbarIcon(w);
    w.setBounds(wa); w.setAlwaysOnTop(true, 'floating'); w.setIgnoreMouseEvents(true, { forward: true }); w.setSkipTaskbar(true);
    w.on('closed', () => { if (state.mascot === w) state.mascot = null; });
  };
  if (state.island && !state.island.isDestroyed()) {
    mascotOpening = true;
    const wc = state.island.webContents;
    wc.setWindowOpenHandler(({ url }) => url.endsWith('/mascot.html') && mascotOpening ? { action: 'allow', overrideBrowserWindowOptions: opts } : { action: 'deny' });
    // a trava global de navegação barra a 1ª carga da janela nova: o principal carrega a página (carga feita por ele não passa pela trava)
    wc.once('did-create-window', w => { setup(w); w.webContents.once('did-finish-load', () => syncVisibility()); w.loadFile(path.join(UI, 'mascot.html')); });
    const open = () => wc.executeJavaScript("window.open('mascot.html', 'nyx-mascot'); 0").catch(() => { mascotOpening = false; });
    if (wc.isLoading()) wc.once('did-finish-load', open); else open();
    return;
  }
  const w = new BrowserWindow({ ...opts, webPreferences: { ...secure, backgroundThrottling: false } }); // sem ilha: janela própria
  setup(w);
  w.loadFile(path.join(UI, 'mascot.html'));
  w.once('ready-to-show', () => syncVisibility());
}
function syncVisibility() {
  const fs_ = live.fullscreen;
  for (const [w, on] of [[state.island, S().island.enabled && !(fs_ && S().island.hideFullscreen)], [state.mascot, S().mascot.enabled && !fs_]]) {
    if (!w || w.isDestroyed()) continue;
    if (on && !w.isVisible()) { w.showInactive(); w.setSkipTaskbar(true); } else if (!on && w.isVisible()) w.hide(); // o Windows às vezes devolve a janela transparente à barra ao mostrar
  }
}
function applyWindows() {
  if (S().island.enabled) createIsland(); else if (state.island) { state.island.destroy(); state.island = null; }
  if (S().mascot.enabled) createMascot(); else if (state.mascot) { state.mascot.destroy(); state.mascot = null; }
  placeIsland(); syncVisibility(); buildTray();
}

const { tr } = require('../ui/i18n.js');
const L = t => tr(t, S().lang);
// ---------- bandeja ----------
function buildTray() {
  const img = nativeImage.createFromPath(ICON).resize({ width: 32, height: 32 });
  if (!tray) { tray = new Tray(img); tray.setToolTip('Nyx'); tray.on('click', () => showPanel()); }
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: L('Abrir o Nyx'), click: () => showPanel() },
    { label: L('Conversar'), click: () => showPanel('chat') },
    ...(S().perms.seeScreen ? [{ label: L('Explicar a tela'), click: () => explainScreen() }] : []),
    { type: 'separator' },
    { label: L('Ilha dinâmica'), type: 'checkbox', checked: S().island.enabled, click: m => { store.setSetting('island.enabled', m.checked); afterSetting('island.enabled'); } },
    { label: L('Mascote'), type: 'checkbox', checked: S().mascot.enabled, click: m => { store.setSetting('mascot.enabled', m.checked); afterSetting('mascot.enabled'); } },
    { type: 'separator' },
    { label: L('Procurar atualização'), click: () => checkUpdates(true) },
    { label: L('Sair'), click: () => { state.quitting = true; app.quit(); } },
  ]));
}

// ---------- atalhos e inicialização ----------
function registerKeys() {
  globalShortcut.unregisterAll();
  const tryReg = (acc, fn) => { try { if (acc) globalShortcut.register(acc, fn); } catch {} };
  tryReg(S().hotkeys.panel, () => (state.panel?.isVisible() && state.panel.isFocused() ? state.panel.hide() : showPanel()));
  if (S().perms.seeScreen) tryReg(S().hotkeys.screen, () => explainScreen());
  if (S().logins.enabled) tryReg(S().hotkeys.fill, () => fillHotkey().catch(() => {}));
  if (S().voice.enabled && S().perms.mic) tryReg(S().voice.hotkey, () => state.mascot ? state.mascot.webContents.send('nyx:voice') : state.island?.webContents.send('nyx:voice'));
}
function applyStartup() {
  if (!app.isPackaged || process.env.NYX_PROFILE) return; // em desenvolvimento e nos testes não registra nada para abrir com o Windows
  app.setLoginItemSettings({ openAtLogin: S().startup, path: process.execPath, args: ['--boot'] });
}

function afterSetting(key) {
  const top = key.split('.')[0];
  if (top === 'island' || top === 'mascot') applyWindows();
  if (top === 'hotkeys' || top === 'voice' || key === 'perms.mic' || key === 'perms.seeScreen' || key === 'logins.enabled') registerKeys();
  if (key === 'perms.seeScreen') buildTray();
  if (key === 'startup') applyStartup();
  if (key === 'lang') { // ouvido e voz acompanham o idioma
    const l = S().lang; if (S().voice.lang !== 'auto') store.setSetting('voice.lang', l); // "Detectar" continua detectando
    if (S().voice.ttsVoice !== 'hana') store.setSetting('voice.ttsVoice', tts.pick(S().voice.ttsVoice, l) || S().voice.ttsVoice); // a Hana existe em todos os idiomas
    buildTray();
  }
  if (key === 'theme.glass' && state.panel && !state.panel.isDestroyed()) { const g = S().theme.glass; state.panel.setBackgroundMaterial(g ? 'acrylic' : 'none'); state.panel.setBackgroundColor(g ? '#00000000' : '#070b16'); }
  if (top === 'weather') refreshWeather();
  send('settings', publicSettings());
}
const publicSettings = () => ({ ...S(), secrets: store.maskedSecrets(), version: app.getVersion(), encrypted: store.canEncrypt(), providers: Object.fromEntries(Object.entries(ai.PROVIDERS).map(([k, v]) => [k, { name: v.name, key: v.key }])) });

// ---------- dados ao vivo ----------
async function refreshWeather() { try { live.weather = await weather.forecast(); send('weather', live.weather); } catch (e) { console.warn('clima', e.message); logError('Clima', e.message); } }
async function refreshDrives() { try { live.drives = await sys.drives(); send('drives', live.drives); } catch {} }
function recompute() {
  live.tips = sys.insights({ st: live.stats, drv: live.drives, perf: live.perf, sec: live.sec, junk: live.junk });
  if (live.scan?.found?.length) live.tips.unshift({ level: 'bad', title: live.scan.found.length + ' ameaça(s) na última varredura', detail: 'Veja em Segurança.', action: { go: 'security' } });
  live.score = sys.score({ st: live.stats, tips: live.tips });
  send('tips', { tips: live.tips, score: live.score });
}
function agent(state, label = '', extra = {}) { live.agent = { state, label, ...extra, at: Date.now() }; send('agent', live.agent); }
function notify(title, body, route) {
  title = L(title); body = L(body);
  send('toast', { title, body, route });
  if (S().perms.notifications && !(state.panel?.isVisible() && state.panel.isFocused()) && Notification.isSupported()) {
    const n = new Notification({ title, body, icon: ICO, silent: true });
    n.on('click', () => showPanel(route)); n.show();
  }
}

// ---------- atualizações ----------
// Falha de rede logo ao ligar o PC é comum: tenta de novo em 15 s, 1 min e 5 min em vez de esperar o próximo ciclo.
let updTry = 0, updLast = 0;
async function checkUpdates(manual) {
  updLast = Date.now();
  try {
    const u = await updater.check();
    live.update = u;
    send('update', { available: u, current: app.getVersion(), checkedAt: Date.now() });
    if (u && (manual || S().updates.dismissed !== u.version)) {
      showPanel(); setTimeout(() => state.panel?.webContents.send('nyx:updatePrompt', u), 600);
      notify('Nova versão do Nyx: ' + u.version, 'Veja o que há de novo.', 'settings:updates');
    } else if (manual) notify('Você já está na versão mais nova', 'Nyx ' + app.getVersion());
    updTry = 0; return u;
  } catch (e) {
    if (manual) notify('Não consegui procurar atualização', e.message);
    else if (updTry < 3) setTimeout(() => S().updates.auto && checkUpdates(false), [15e3, 60e3, 300e3][updTry++]);
    return null;
  }
}

// ---------- API para as telas (uma porta só, com lista do que existe) ----------
const lastFiles = new Set(); // só caminhos que o próprio Nyx mostrou podem ir para a lixeira / ser abertos
const OPEN_OK = /^(ms-settings:[a-z-]+|windowsdefender:\/\/[a-z]+|https:\/\/(www\.7-zip\.org|www\.bleachbit\.org|www\.bcuninstaller\.com|claude\.ai|github\.com|code\.claude\.com|console\.anthropic\.com|platform\.openai\.com|aistudio\.google\.com|console\.groq\.com|openrouter\.ai|platform\.deepseek\.com|console\.mistral\.ai|console\.x\.ai|ollama\.com|build\.nvidia\.com|api\.together\.ai|fireworks\.ai|cloud\.cerebras\.ai|cloud\.sambanova\.ai|www\.perplexity\.ai|dashboard\.cohere\.com|huggingface\.co|platform\.moonshot\.ai|lmstudio\.ai)(\/[^\s]*)?)$/;
const RUNNABLE = /\.(exe|com|bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|msi|msp|scr|lnk|url|hta|cpl|jar|reg|pif|appref-ms|application|gadget|inf|scf|sh|py|pyw)$/i;
// anexos e arquivos criados que aparecem nas conversas (inclusive as guardadas) podem ser abertos de novo depois de reiniciar
const chatFile = p => typeof p === 'string' && path.isAbsolute(p) && (lastFiles.has(p) || (() => {
  const d = store.get(), has = m => m.files?.some(f => f.path === p);
  return CHATS.some(c => d.chats[c].some(has)) || d.archive.some(a => a.msgs.some(has));
})());
function saveSkills(names, plugins) {
  store.get().skills = { list: cc.skillInfo(names, plugins), at: Date.now() }; store.save(); send('skills', store.get().skills);
}
// Conectores da conta claude.ai: a lista só existe no site, então o Nyx mostra a própria página, numa janela isolada.
// O login fica nessa janela (partição própria); o Nyx não lê nada dela. Fora do claude.ai e do login, os links abrem no navegador.
let conWin = null;
const CON_OK = /^https:\/\/([a-z0-9-]+\.)*(claude\.ai|anthropic\.com|accounts\.google\.com|google\.com|gstatic\.com|appleid\.apple\.com)(\/|$)/i;
function showAccountConnectors() {
  if (conWin && !conWin.isDestroyed()) { conWin.show(); conWin.focus(); return; }
  conWin = new BrowserWindow({ width: 1100, height: 780, title: 'Conectores · claude.ai', icon: ICO, autoHideMenuBar: true, backgroundColor: '#0b1020',
    webPreferences: { partition: 'persist:claudeai', sandbox: true, contextIsolation: true, nodeIntegration: false } });
  const guard = (e, url) => { if (!CON_OK.test(url)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } };
  conWin.webContents.on('will-navigate', guard);
  // login com Google/Apple abre uma janelinha própria: deixa abrir (mesma partição, mesma trava); o resto vai para o navegador
  const popups = wc => wc.setWindowOpenHandler(({ url }) => CON_OK.test(url) ? { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: { partition: 'persist:claudeai', sandbox: true, contextIsolation: true, nodeIntegration: false } } } : (/^https:\/\//.test(url) && shell.openExternal(url), { action: 'deny' }));
  popups(conWin.webContents);
  conWin.webContents.on('did-create-window', w => { w.webContents.on('will-navigate', guard); popups(w.webContents); });
  conWin.webContents.session.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'clipboard-sanitized-write'));
  conWin.on('closed', () => { conWin = null; });
  taskbarIcon(conWin);
  conWin.loadURL('https://claude.ai/settings/connectors');
}
// ---------- logins (gerenciador de senhas): só pelo atalho, nada fica vigiando a tela ----------
const loginToast = body => send('toast', { title: L('Login'), body: L(body) });
async function fillHotkey() {
  const f = await logins.probe();
  if (!f || !f.kind) { loginToast('Clique num campo de e-mail ou senha e use o atalho de novo.'); return; }
  if (f.proc.toLowerCase() === path.basename(process.execPath, '.exe').toLowerCase()) return; // campos do próprio Nyx
  const hit = logins.find(store.get().logins, f.title, f.proc);
  if (!hit) { showPanel('settings:logins'); setTimeout(() => send('loginDraft', logins.guess(f.title, f.proc)), 600); return; } // sem login: abre para salvar
  const val = f.kind === 'pass' ? hit.pass : hit.user;
  if (!val) { loginToast('Este login guarda só o e-mail.'); return; }
  if (f.kind === 'pass' && S().logins.hello) {
    const r = await logins.hello(L('O Nyx vai digitar a senha de ' + hit.name));
    if (r !== 'Verified' && r !== 'unavailable') { loginToast('Cancelado: a senha não foi digitada.'); return; }
  }
  if (!(await logins.fill(f.kind, val))) loginToast('Não consegui preencher este campo. Clique nele e use o atalho de novo.');
}
// vírus no PC: as senhas saem do cofre na hora (pedido do usuário). Fica o e-mail de cada login.
function wipeLoginPasswords(why) {
  const d = store.get(), n = d.logins.filter(l => l.pass).length;
  if (!n) return;
  for (const l of d.logins) delete l.pass;
  store.flush(); send('logins', loginList());
  notify(L('Senhas apagadas por segurança'), L(why) + ' ' + L('Apaguei as senhas guardadas no Nyx; os e-mails ficaram.'), 'settings:logins');
}
async function checkThreats() {
  const times = await sys.threatTimes(), d = store.get(), newest = times.sort().at(-1) || '';
  if (!d.threatSeen) { d.threatSeen = newest || new Date().toISOString(); store.save(); return; } // 1ª vez: só marca onde parou
  if (newest && newest > d.threatSeen) { d.threatSeen = newest; store.save(); wipeLoginPasswords('O antivírus do Windows detectou uma ameaça.'); }
}
const loginList = () => store.get().logins.map(({ id, name, match, user, pass }) => ({ id, name, match, user, hasPass: !!pass }));
const clip = (v, n) => String(v ?? '').trim().slice(0, n);

// servidores MCP do app Claude para desktop (só os nomes; o resto da configuração não sai do arquivo)
function desktopMcp() {
  try { const j = JSON.parse(fs.readFileSync(path.join(app.getPath('appData'), 'Claude', 'claude_desktop_config.json'), 'utf8')); return Object.keys(j.mcpServers || {}).map(name => ({ name, target: 'app Claude', status: 'configurado no app Claude' })); } catch { return []; }
}
// o Claude Code entra com chave/proxy em vez da conta claude.ai? Então os conectores da conta (Gmail, Drive…) não chegam nele
function ccUsesKey() {
  try { const e = JSON.parse(fs.readFileSync(path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'settings.json'), 'utf8')).env || {}; return !!(e.ANTHROPIC_AUTH_TOKEN || e.ANTHROPIC_API_KEY || e.ANTHROPIC_BASE_URL); } catch { return false; }
}
const DESKTOPS = () => [app.getPath('desktop'), path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'Desktop')];
const cleanupAllowed = () => { if (!S().perms.cleanup) throw new Error('Limpeza está desligada em Ajustes → Permissões.'); };

// ---------- módulos ----------
// cada um recebe o que usa daqui e devolve o que os outros usam (a ordem importa: quem vem depois usa quem veio antes)
const { mascotTip, cleanTools, snoozes, MDIR, readMIndex, writeMIndex, mFile, pngUrl, fromPngUrl, syncShadowTheme } = require('./main-extras')({ S, live, L, state, send, notify, showPanel });
const { problems, WHERE, logError, diagnose, testBrain, ollamaPull, askDownload, claudeLogin, checkCcProxy, runQuick, intent, doAction, startScan } = require('./main-checks')({ send, S, L, live, state, showPanel, agent, wipeLoginPasswords, notify, recompute });
const { running, snapshot, archiveChat, readKit, CHATS, chatSend } = require('./main-chat')({ S, live, send, L, runQuick, checkCcProxy, lastFiles, agent, saveSkills, logAction, logError, state, notify, problems });
const { locateUser, closeShot, explainScreen, fromShot, askShot, backupExport, backupImport } = require('./main-screen')({ afterSetting, S, running, notify, secure, UI, showPanel, chatSend, L, state, MDIR, CHATS, cleanTools });
const { API } = require('./main-api')({ publicSettings, live, afterSetting, notify, S, syncShadowTheme, send, problems, refreshWeather, chatSend, fromShot, askShot, closeShot, backupExport, backupImport, running, CHATS, archiveChat, intent, L, doAction, state, recompute, undoAction, snapshot, testBrain, ollamaPull, diagnose, claudeLogin, cleanupAllowed, startScan, refreshDrives, agent, lastFiles, chatFile, RUNNABLE, DESKTOPS, OPEN_OK, saveSkills, showAccountConnectors, UI, readMIndex, fromPngUrl, MDIR, mFile, writeMIndex, pngUrl, mascotTip, cleanTools, snoozes, loginList, clip, checkCcProxy, ccUsesKey, desktopMcp, checkUpdates, askDownload, showPanel, locateUser });

// ---------- histórico de ações ----------
function logAction(what, detail, undo) {
  const d = store.get();
  d.actions.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), what, detail: problems.redact(detail), ...(undo && { undo }) });
  d.actions.length = Math.min(d.actions.length, 200);
  store.save(); send('actions', d.actions);
}
const ACTION_LOG = {
  'perf:kill': ([, name], n) => n && ['Encerrou um programa', name],
  'perf:startup': ([, on], r) => r?.ok && [on ? 'Ligou na inicialização' : 'Desligou da inicialização', r.name, { type: 'startup', sub: r.sub, name: r.name, on: !on }],
  'perf:plan': ([id]) => ['Mudou o plano de energia', id],
  'startup:desktopSet': ([file, on]) => [on ? 'Ligou na inicialização' : 'Desligou da inicialização', path.basename(file), { type: 'desktop', file, on: !on }],
  'junk:clean': ([ids]) => ['Limpou o lixo', (ids || []).join(', ')],
  'file:trash': ([p]) => ['Mandou para a Lixeira', p],
  'sec:disinfect': ([paths]) => ['Tratou ameaças', (paths || []).join(', ')],
  'fix:install': ([id], r) => r === 'ok' && ['Instalou um programa', id],
  'fix:restart': () => ['Mandou reiniciar o PC', ''],
  'fix:storagesense': () => ['Ligou a limpeza automática do Windows', ''],
  'fix:onedrive': () => ['Deixou o OneDrive só na nuvem', ''],
  'fix:compress': ([dir]) => ['Comprimiu uma pasta', dir, { type: 'compress', dir }],
  'mascot:remove': ([id]) => ['Apagou uma imagem do mascote', id],
  'chat:wipe': () => ['Apagou as conversas', ''],
  'backup:import': (_, r) => r && ['Restaurou um backup', ''],
};
async function undoAction(id) {
  const a = store.get().actions.find(x => x.id === id), u = a?.undo;
  if (!u) throw new Error('Esta ação não dá para desfazer.');
  if (u.type === 'startup') { if (!S().perms.startupEdit) throw new Error('Mexer na inicialização está desligado em Permissões.'); await sys.approve(u.sub, u.name, u.on); }
  else if (u.type === 'desktop') { if (!S().perms.startupEdit) throw new Error('Mexer na inicialização está desligado em Permissões.'); await sys.setDesktopStartup(DESKTOPS(), u.file, u.on); }
  else if (u.type === 'compress') { cleanupAllowed(); await require('./fixes').uncompressFolder(u.dir); }
  delete a.undo; store.save(); logAction('Desfez uma ação', a.what + (a.detail ? ': ' + a.detail : ''));
  return true;
}

const trusted = e => trustedUrl(e.senderFrame?.url || '', UI);
ipcMain.handle('nyx', async (e, ch, ...args) => {
  if (!trusted(e)) throw new Error('origem não permitida');
  const fn = Object.hasOwn(API, ch) ? API[ch] : null; if (!fn) throw new Error('canal desconhecido: ' + ch);
  try {
    const result = await fn(e, ...args);
    const entry = Object.hasOwn(ACTION_LOG, ch) && ACTION_LOG[ch](args, result); if (entry) logAction(...entry);
    return result;
  }
  catch (err) { const g = String(ch).split(':')[0]; if (g !== 'errors') logError(WHERE[g] || 'Nyx', err.message); throw err; }
});

// ---------- partida ----------
app.on('web-contents-created', (_e, wc) => {
  if (wc.session === session.fromPartition('persist:claudeai')) return; // janela de conectores do claude.ai: tem a sua própria trava (CON_OK)
  wc.on('will-navigate', (ev, url) => { if (url !== wc.getURL()) ev.preventDefault(); }); // só recarregar a própria página (troca de idioma)
  wc.setWindowOpenHandler(({ url }) => { if (OPEN_OK.test(url)) shell.openExternal(url); return { action: 'deny' }; });
});
app.on('second-instance', () => showPanel());
app.on('window-all-closed', e => e.preventDefault?.());
app.on('before-quit', () => { state.quitting = true; state.senses?.stop(); tts.stop(); sys.cancelScan(); sys.cancelWork(); try { store.flush(); } catch {} });

app.whenReady().then(async () => {
  store.load();
  locateUser();
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media' && S().perms.mic && (wc === state.mascot?.webContents || wc === state.island?.webContents || wc === state.panel?.webContents)));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === 'media' && S().perms.mic);
  buildTray();
  applyWindows();
  registerKeys();
  applyStartup();
  readKit();
  if (!BOOT || !S().onboarded) createPanel(true);
  screen.on('display-metrics-changed', () => { placeIsland(); if (state.mascot) state.mascot.setBounds(screen.getPrimaryDisplay().workArea); });

  setInterval(() => { live.stats = sys.stats(); send('stats', live.stats); }, 1000);
  if (!TEST) state.senses = sense.start(s => {
    const fsChanged = s.fullscreen !== live.fullscreen;
    live.fullscreen = s.fullscreen; live.idle = s.idle; live.media = s.media;
    send('sense', { media: s.media, idle: s.idle, fullscreen: s.fullscreen });
    if (fsChanged) syncVisibility();
  });
  refreshWeather(); setInterval(refreshWeather, 15 * 60000);
  refreshDrives(); setInterval(refreshDrives, 60000);
  setTimeout(recompute, 2500); // nota de saúde já nos primeiros segundos
  setInterval(recompute, 30000);
  if (!TEST) {
    setTimeout(() => S().updates.auto && checkUpdates(false), 3000);
    setInterval(() => S().updates.auto && checkUpdates(false), 10 * 60000); // 6 consultas/hora: bem abaixo do limite de 60/h do GitHub sem login
    const soon = () => S().updates.auto && Date.now() - updLast > 2 * 60000 && checkUpdates(false); // ao acordar o PC ou voltar à rede
    powerMonitor.on('resume', () => setTimeout(soon, 5000));
    app.on('browser-window-focus', soon);
    // o Nyx dá uma olhada geral sozinho pouco depois de ligar (só lê; não muda nada)
    setTimeout(async () => {
      try { live.sec = await sys.securityReport(); } catch {}
      checkThreats().catch(() => {}); setInterval(() => checkThreats().catch(() => {}), 10 * 60000); // vírus novo → senhas fora do cofre
      try { live.perf = await sys.perfReport(); } catch {}
      recompute();
      const bad = live.tips.filter(t => t.level !== 'info');
      if (bad.length) send('mascotSay', `Dei uma olhada no PC: ${bad.length} coisa(s) para ver. Me toque para abrir.`);
    }, 45000);
  }
});
