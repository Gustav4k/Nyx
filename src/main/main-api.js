// A porta das telas: só os canais desta lista existem (quem confere a origem é o main.js).
const store = require('./store'), sys = require('./system'), ai = require('./ai'), cc = require('./claude');
const path = require('path'), fs = require('fs'), os = require('os'), net = require('net');
const weather = require('./weather'), updater = require('./updater'), voice = require('./voice'), sense = require('./sense'), tts = require('./tts');
const { app, powerMonitor, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, globalShortcut, shell, Notification, dialog, session, clipboard, desktopCapturer, net: net2 } = require('electron'); // net2: "net" já é o módulo de soquetes do Node
const { okMid, trustedUrl, pngFromUrl } = require('./safe');

module.exports = ({ publicSettings, live, afterSetting, notify, S, syncShadowTheme, send, problems, refreshWeather, chatSend, fromShot, askShot, closeShot, backupExport, backupImport, running, CHATS, archiveChat, intent, L, doAction, state, recompute, undoAction, snapshot, testBrain, ollamaPull, diagnose, claudeLogin, cleanupAllowed, startScan, refreshDrives, agent, lastFiles, chatFile, RUNNABLE, DESKTOPS, OPEN_OK, saveSkills, showAccountConnectors, UI, readMIndex, fromPngUrl, MDIR, mFile, writeMIndex, pngUrl, mascotTip, cleanTools, snoozes, loginList, clip, checkCcProxy, ccUsesKey, desktopMcp, checkUpdates, askDownload, showPanel, locateUser }) => {
const API = {
  boot: () => ({ settings: publicSettings(), live, chats: store.get().chats, connectors: store.get().connectors, skills: store.get().skills, history: store.get().history, platform: process.platform, user: os.userInfo().username, home: os.homedir() }),
  'island:off': () => { store.setSetting('island.enabled', false); afterSetting('island.enabled'); notify('Ilha desligada', 'Para ligar de novo: Ajustes → Ilha dinâmica, ou o ícone do Nyx perto do relógio.'); },
  'settings:set': (e, key, value) => {
    const oldKind = S().mascot.kind;
    const v = store.setSetting(key, value);
    if (key === 'mascot.kind') syncShadowTheme(oldKind);
    // um idioma só: escolher a língua na Voz também troca o app (e a ilha e o mascote), e vice-versa; "Detectar" vale só para a voz
    if (key === 'voice.lang' && v !== 'auto' && S().lang !== v) { store.setSetting('lang', v); afterSetting('lang'); }
    afterSetting(key); return v;
  },
  // vários de uma vez (ex.: "Surpreenda-me" do mascote): as telas recebem um aviso só, com tudo já trocado
  'settings:many': (e, pairs) => {
    if (!Array.isArray(pairs) || !pairs.length || pairs.length > 20) throw new Error('ajustes inválidos');
    const oldKind = S().mascot.kind;
    const tops = new Map(); for (const [k, v] of pairs) { store.setSetting(String(k), v); tops.set(String(k).split('.')[0], String(k)); }
    if (pairs.some(([k]) => k === 'mascot.kind')) { syncShadowTheme(oldKind); tops.set('theme', 'theme.base'); }
    for (const k of tops.values()) afterSetting(k); return true;
  },
  'secret:set': (e, name, value) => {
    store.setSecret(name, value); send('settings', publicSettings());
    if (problems.oddKey(name, value)) notify('Confira a chave', 'Ela não começa como as chaves desse serviço. Veja se copiou a certa, inteira.', 'settings:ai');
    return true;
  },
  'ai:models': (e, provider) => ai.listModels(provider),
  'weather:search': (e, q) => weather.searchCity(q),
  'weather:refresh': () => refreshWeather().then(() => live.weather),
  'chat:send': (e, m) => chatSend(m || {}),
  'shot:get': e => ({ url: fromShot(e).img.toDataURL(), lang: S().lang }),
  'shot:ask': (e, rect, question) => askShot(e, rect, question),
  'shot:cancel': e => { fromShot(e); closeShot(); return true; },
  'backup:export': (e, password) => backupExport(password),
  'backup:import': (e, password) => backupImport(password),
  'chat:stop': (e, chat) => { running[chat]?.stop(); return true; },
  'chat:clear': (e, chat) => { // "nova conversa": a atual vai para as conversas anteriores
    if (!CHATS.includes(chat)) return;
    if (running[chat]) throw new Error('Espere a resposta terminar (ou toque em parar).');
    archiveChat(chat); store.get().chats[chat] = []; store.get().sessions[chat] = ''; if (chat === 'nyx') store.get().sessions.nyxTask = ''; store.save(); send('chatCleared', chat);
  },
  'chat:history': () => store.get().archive.map(({ id, chat, title, at, msgs }) => ({ id, chat, title, at, count: msgs.length })),
  'chat:open': (e, id) => {
    const d = store.get(), i = d.archive.findIndex(x => x.id === id); if (i < 0) throw new Error('conversa não encontrada');
    const c = d.archive[i]; if (running[c.chat]) throw new Error('Espere a resposta terminar (ou toque em parar).');
    d.archive.splice(i, 1); archiveChat(c.chat);
    d.chats[c.chat] = c.msgs; d.sessions[c.chat] = c.session || ''; if (c.chat === 'nyx') d.sessions.nyxTask = ''; store.save();
    send('chatLoaded', { chat: c.chat, msgs: c.msgs }); return c.chat;
  },
  'chat:delete': (e, id) => { const d = store.get(); d.archive = d.archive.filter(x => x.id !== id); store.save(); return true; },
  'chat:wipe': () => { const d = store.get(); for (const c of CHATS) { running[c]?.stop(); d.chats[c] = []; d.sessions[c] = ''; send('chatCleared', c); } d.sessions.nyxTask = ''; d.archive = []; store.save(); return true; },
  'chat:quick': async (e, text, via) => { let r = intent(String(text || '')); if (r) r = L(r); if (r) { send('chat', { chat: 'nyx', type: 'quick', text: r, via }); return { quick: r }; } return chatSend({ chat: 'nyx', text, via }); },
  action: (e, a) => doAction(a),
  'media:cmd': (e, c) => state.senses?.cmd(c),
  'perf:report': async () => { live.perf = await sys.perfReport(); recompute(); return live.perf; },
  'perf:kill': (e, ids, name) => { if (!S().perms.killProcess) throw new Error('Encerrar programas está desligado em Permissões.'); return sys.killProcs(ids, name); },
  'perf:startup': (e, key, on) => { if (!S().perms.startupEdit) throw new Error('Mexer na inicialização está desligado em Permissões.'); return sys.setStartup(key, on); },
  'perf:plan': (e, id) => sys.setPlan(id),
  'actions:list': () => store.get().actions,
  'actions:clear': () => { store.get().actions = []; store.save(); return []; },
  'actions:undo': (e, id) => undoAction(String(id)),
  'ai:preview': () => ({ provider: ai.PROVIDERS[S().ai.provider]?.name || S().ai.provider, on: S().perms.aiSeesSystem, text: snapshot(true) }),
  'ai:test': (e, id) => testBrain(String(id)),
  'ollama:pull': () => ollamaPull(),
  'errors:list': () => store.get().errors,
  'errors:clear': () => { store.get().errors = []; store.save(); return []; },
  'errors:diagnose': () => diagnose(),
  'errors:login': () => claudeLogin(),
  'fix:install': (e, id) => require('./fixes').install(id),
  'fix:restart': () => require('./fixes').restart().then(() => true),
  'fix:restart-cancel': () => require('./fixes').cancelRestart().then(() => true),
  'fix:storagesense': () => { cleanupAllowed(); return require('./fixes').storageSense(); },
  'fix:onedrive': () => { cleanupAllowed(); return require('./fixes').oneDriveFree(); },
  'fix:compress': (e, dir) => { cleanupAllowed(); return require('./fixes').compressFolder(dir); },
  'sec:report': async () => { live.sec = await sys.securityReport(); recompute(); return live.sec; },
  'sec:scan': (e, kind, folder) => startScan(kind, folder),
  'sec:cancel': () => sys.cancelScan(),
  'sec:disinfect': (e, paths) => sys.disinfect((paths || []).filter(p => live.scan?.found.some(f => f.path === p))),
  'sec:engine': () => sys.avEngine(),
  'disk:drives': () => refreshDrives().then(() => live.drives),
  'disk:map': async (e, root) => {
    if (typeof root !== 'string' || !fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error('pasta inválida');
    agent('scanning', 'Medindo o disco…');
    // o mapa fica guardado aqui: o painel pode sair da memória no meio do caminho e, ao voltar, pede o estado em 'disk:state'
    state.mapJob = { files: 0, bytes: 0, at: path.resolve(root) };
    try {
      const r = await sys.work({ op: 'map', root: path.resolve(root) }, p => { Object.assign(state.mapJob, p); send('diskProgress', p); });
      state.lastMap = r; state.mapJob = null; send('mapDone', r);
      r.big.forEach(f => lastFiles.add(f.path));
      const h = store.get().history.disk; h.push({ at: Date.now(), root: r.root, bytes: r.bytes, top: r.dirs.filter(([p]) => path.dirname(p) === r.root).sort((a, b) => b[1] - a[1]).slice(0, 30) });
      if (h.length > 30) h.shift(); store.save();
      agent('done', 'Mapa pronto'); return r;
    } catch (e) { send('mapDone', null); throw e; }
    finally { state.mapJob = null; setTimeout(() => agent('idle'), 3000); }
  },
  'disk:dups': async (e, root) => {
    if (typeof root !== 'string' || !fs.existsSync(root)) throw new Error('pasta inválida');
    agent('scanning', 'Procurando duplicados…');
    try { const r = await sys.work({ op: 'dups', root }, p => send('diskProgress', p)); r.groups.forEach(g => g.paths.forEach(p => lastFiles.add(p))); return r; }
    finally { agent('idle'); }
  },
  'disk:state': () => ({ busy: state.mapJob, map: state.lastMap }),
  'disk:cancel': () => sys.cancelWork(),
  // a limpeza também guarda o estado aqui: o painel pode sair da memória no meio e, ao voltar, pede 'junk:state'
  'junk:scan': async () => {
    state.junkJob = 'Medindo o lixo…';
    try { live.junk = await sys.junkScan(p => send('diskProgress', p)); recompute(); send('junkDone', { junk: live.junk }); return live.junk; }
    catch (e) { send('junkDone', { error: e.message }); throw e; } finally { state.junkJob = null; }
  },
  'junk:state': () => ({ busy: state.junkJob, junk: live.junk }),
  'junk:clean': async (e, ids) => {
    if (!S().perms.cleanup) throw new Error('Limpeza está desligada em Ajustes → Permissões.');
    agent('working', 'Limpando…'); state.junkJob = 'Limpando…';
    try {
      const r = await sys.junkClean((ids || []).filter(x => typeof x === 'string'), p => send('diskProgress', p), f => shell.trashItem(f));
      refreshDrives(); agent('done', 'Limpo!');
      live.junk = await sys.junkScan(() => {}).catch(() => live.junk); recompute(); // já mede de novo, para a tela mostrar o que sobrou
      send('junkDone', { junk: live.junk, clean: r }); return r;
    } catch (e) { send('junkDone', { error: e.message }); throw e; }
    finally { state.junkJob = null; setTimeout(() => agent('idle'), 3000); }
  },
  'file:trash': async (e, p) => { if (!S().perms.cleanup) throw new Error('Limpeza desligada em Permissões.'); if (!lastFiles.has(p)) throw new Error('arquivo fora da lista'); await shell.trashItem(p); lastFiles.delete(p); return true; },
  'file:show': (e, p) => { if (chatFile(p) || live.scan?.found.some(f => f.path === p) || (typeof p === 'string' && fs.existsSync(p) && fs.statSync(p).isDirectory())) shell.showItemInFolder(p); },
  'pick:files': async e => { const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: L('Anexar arquivos'), properties: ['openFile', 'multiSelections'] }); return r.canceled ? [] : r.filePaths.slice(0, 10); },
  'file:open': (e, p) => {
    if (!chatFile(p)) throw new Error('arquivo fora da lista');
    if (RUNNABLE.test(p)) { shell.showItemInFolder(p); return 'pasta'; } // programa/script não abre direto: mostra na pasta
    return shell.openPath(p);
  },
  'file:thumb': async (e, p) => { // miniatura do próprio Windows (serve para imagem, PDF, vídeo, PPTX…)
    if (!chatFile(p) || !fs.existsSync(p)) return null;
    try { const im = await nativeImage.createThumbnailFromPath(p, { width: 480, height: 320 }); return im.isEmpty() ? null : im.toDataURL(); } catch { return null; }
  },
  'startup:desktop': () => sys.desktopApps(DESKTOPS()),
  'startup:desktopSet': (e, file, on) => { if (!S().perms.startupEdit) throw new Error('Mexer na inicialização está desligado em Permissões.'); return sys.setDesktopStartup(DESKTOPS(), file, !!on); },
  'open:url': (e, url) => { if (typeof url === 'string' && OPEN_OK.test(url)) shell.openExternal(url); else throw new Error('endereço não permitido'); },
  'open:taskmgr': () => require('child_process').spawn('taskmgr.exe', ['/0', '/startup'], { detached: true, stdio: 'ignore' }).unref(),
  'open:av': () => { const e = sys.avEngine(); if (e?.ui && fs.existsSync(e.ui)) shell.openPath(e.ui); else shell.openExternal('windowsdefender://threat'); },
  'pick:folder': async (e, title) => { const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: title || 'Escolha uma pasta', properties: ['openDirectory'] }); return r.canceled ? null : r.filePaths[0]; },
  'skills:refresh': async () => { const r = await cc.skillList(); if (!r) throw new Error(L('Não consegui ler as skills do Claude Code.')); saveSkills(r.skills, r.plugins); return store.get().skills; },
  'cowork:connectors': () => { showAccountConnectors(); return true; },
  reload: e => { const f = ['panel.html', 'island.html', 'mascot.html'].find(n => e.sender.getURL().endsWith('/' + n)); if (f) e.sender.loadFile(path.join(UI, f)); return true; },
  'tools:get': () => store.get().tools,
  'mascot:pick': async () => { // abre o seletor de arquivo e devolve a imagem (a tela decodifica, recorta e manda salvar)
    const r = await dialog.showOpenDialog(state.panel && !state.panel.isDestroyed() ? state.panel : undefined, { title: L('Escolher a imagem do mascote'), properties: ['openFile'], filters: [{ name: L('Imagens'), extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const f = r.filePaths[0], ext = path.extname(f).slice(1).toLowerCase(), mime = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', webp: 'webp', gif: 'gif', bmp: 'bmp' }[ext];
    if (!mime) throw new Error('Formato não suportado.');
    if (fs.statSync(f).size > 15e6) throw new Error('A imagem é grande demais (máximo 15 MB).');
    return { name: path.basename(f, path.extname(f)).slice(0, 40), url: `data:image/${mime};base64,` + fs.readFileSync(f).toString('base64') };
  },
  'mascot:save': (e, m) => { // m: { name, orig: dataURL png, cut: dataURL png | null, mode }
    const list = readMIndex(); if (list.length >= 24) throw new Error('Você já tem 24 imagens. Apague alguma.');
    const orig = fromPngUrl(m?.orig), cut = m?.cut ? fromPngUrl(m.cut) : null;
    const id = Math.random().toString(36).slice(2, 10).padEnd(8, '0'); fs.mkdirSync(MDIR(), { recursive: true });
    fs.writeFileSync(mFile(id), orig); if (cut) fs.writeFileSync(mFile(id, true), cut);
    const mode = cut && m.mode === 'cut' ? 'cut' : m.mode === 'full' ? 'full' : 'oval';
    list.push({ id, name: String(m.name || 'Imagem').slice(0, 40), mode }); writeMIndex(list); return { id, mode };
  },
  'mascot:list': () => readMIndex().map(x => { // miniaturas pequenas para a galeria
    try { const f = x.mode === 'cut' && fs.existsSync(mFile(x.id, true)) ? mFile(x.id, true) : mFile(x.id); return { ...x, hasCut: fs.existsSync(mFile(x.id, true)), thumb: 'data:image/png;base64,' + nativeImage.createFromPath(f).resize({ height: 120 }).toPNG().toString('base64') }; } catch { return { ...x, hasCut: false, thumb: '' }; }
  }),
  'mascot:data': (e, id) => { // a imagem, no modo escolhido (recortada ou inteira)
    const x = readMIndex().find(i => i.id === id); if (!x) throw new Error('imagem não encontrada');
    const f = x.mode === 'cut' && fs.existsSync(mFile(id, true)) ? mFile(id, true) : mFile(id);
    return { url: pngUrl(f), mode: x.mode };
  },
  'mascot:mode': (e, id, mode) => {
    if (!['cut', 'oval', 'full'].includes(mode)) throw new Error('modo inválido');
    const list = readMIndex(), x = list.find(i => i.id === id); if (!x) throw new Error('imagem não encontrada');
    if (mode === 'cut' && !fs.existsSync(mFile(id, true))) throw new Error('Esta imagem não tem recorte.');
    x.mode = mode; writeMIndex(list); return mode;
  },
  'mascot:orig': (e, id) => { // para o editor de recorte: imagem original e o recorte atual
    if (!okMid(id) || !readMIndex().some(i => i.id === id)) throw new Error('imagem não encontrada');
    return { orig: pngUrl(mFile(id)), cut: fs.existsSync(mFile(id, true)) ? pngUrl(mFile(id, true)) : null };
  },
  'mascot:recut': (e, id, url) => {
    const list = readMIndex(), x = list.find(i => i.id === id); if (!x) throw new Error('imagem não encontrada');
    fs.writeFileSync(mFile(id, true), fromPngUrl(url)); x.mode = 'cut'; writeMIndex(list);
    if (S().mascot.image === id) { for (const v of ['', id]) { store.setSetting('mascot.image', v); afterSetting('mascot.image'); } store.setSetting('mascot.imageMode', 'cut'); afterSetting('mascot.imageMode'); } // recarrega o mascote com o recorte novo
    return true;
  },
  'mascot:remove': (e, id) => {
    if (!okMid(id)) throw new Error('imagem inválida');
    writeMIndex(readMIndex().filter(i => i.id !== id)); for (const f of [mFile(id), mFile(id, true)]) fs.rmSync(f, { force: true });
    if (S().mascot.image === id) { store.setSetting('mascot.image', ''); afterSetting('mascot.image'); }
    return true;
  },
  'persona:get': () => require('./persona').clean(store.get().personaLines),
  'persona:save': (e, lines) => {
    const d = store.get(); d.personaLines = require('./persona').clean(lines); store.save();
    if (state.mascot && !state.mascot.isDestroyed()) state.mascot.webContents.reload(); // o mascote lê as falas ao abrir
    return d.personaLines;
  },
  'mascot:tip': (e, who) => mascotTip(['dark', 'tsun'].includes(who) ? who : ''),
  'clip:write': (e, text) => { state.lastClip = String(text || '').slice(0, 100000); clipboard.writeText(state.lastClip); return true; },
  'clip:copy': (e, i) => { const c = store.get().tools.clips?.[i]; if (!c) throw new Error('item não encontrado'); state.lastClip = c.text; clipboard.writeText(c.text); return true; },
  'clip:clear': () => { store.get().tools.clips = []; store.save(); send('tools', store.get().tools); return true; },
  'tools:save': (e, p) => { const t = store.get().tools; Object.assign(t, cleanTools(p)); store.save(); return t; },
  'tools:timer': (e, sec, label) => { sec = Math.round(+sec || 0); const t = store.get().tools; t.timer = sec > 0 && sec <= 36000 ? { endsAt: Date.now() + sec * 1000, label: String(label || '').slice(0, 40) } : null; store.save(); return t.timer; },
  'ring:stop': (e, snooze) => { send('ring', null); if (snooze && state.lastRing) snoozes.push({ at: Date.now() + 300e3, ...state.lastRing }); state.lastRing = null; },
  'logins:list': () => loginList(),
  'logins:save': (e, o = {}) => {
    const d = store.get(), name = clip(o.name, 60), match = clip(o.match, 120).toLowerCase(), user = clip(o.user, 200);
    if (!name || !match || !user) throw new Error(L('Preencha o nome, onde usar e o e-mail ou usuário.'));
    let l = d.logins.find(x => x.id === o.id);
    if (!l) { l = { id: Date.now().toString(36) }; d.logins.push(l); }
    Object.assign(l, { name, match, user });
    if (o.onlyEmail) delete l.pass;
    else if (typeof o.pass === 'string' && o.pass) { if (o.pass.length > 400) throw new Error(L('Senha longa demais.')); l.pass = o.pass; }
    d.loginsNever = d.loginsNever.filter(n => n !== name.toLowerCase());
    store.flush(); send('logins', loginList()); return loginList();
  },
  'logins:delete': (e, id) => { const d = store.get(); d.logins = d.logins.filter(x => x.id !== id); store.flush(); send('logins', loginList()); return loginList(); },
  'cc:info': async () => ({ exe: cc.findClaude()?.cmd || null, version: await cc.version(), warn: await checkCcProxy(), apiLogin: ccUsesKey() }),
  'connectors:refresh': async () => {
    const r = await cc.mcpList(), have = new Set(r.list.map(x => x.name)), list = [...r.list, ...desktopMcp().filter(x => !have.has(x.name))];
    if (list.length || !store.get().connectors.list.length) { store.get().connectors = { list, at: Date.now(), from: 'claude mcp list + app Claude', raw: r.text }; store.save(); }
    send('connectors', store.get().connectors); return { ...store.get().connectors, raw: r.text, apiLogin: ccUsesKey() };
  },
  'update:check': () => checkUpdates(true),
  'update:later': () => { if (live.update) store.setSetting('updates.dismissed', live.update.version); return true; },
  'update:install': async () => { const file = await updater.download(p => send('updateProgress', p)); send('updateProgress', 1); updater.install(file); return true; },
  'voice:model': async e => { if (!voice.have(S().voice.model)) await askDownload('Baixar o reconhecimento de voz', S().voice.model === 'whisper-small' ? '~250 MB' : '~75 MB'); const r = await voice.files(S().voice.model, p => send('voiceProgress', p)); return { ...r, wasm: voice.wasm() }; },
  'cut:model': () => ({ wasm: voice.wasm(), model: require('./cutmodel').model() }), // recorte por IA: o mesmo runtime da voz + o modelo do recorte
  'voice:have': () => voice.have(S().voice.model),
  'tts:say': async (e, text, slow) => { // baixa a voz na 1ª vez (avisando o progresso) e devolve o áudio
    const v = tts.pick(S().voice.ttsVoice, S().lang);
    if (!v) throw new Error('sem voz neste idioma');
    if (!tts.have(v)) { await askDownload('Baixar a voz do Nyx', '~85 MB'); await tts.install(v, p => send('ttsProgress', p)); }
    const k = Math.min(1.6, Math.max(1, +slow || 1)); // Hana sem voz feminina do Windows: fala mais devagar para tocar mais rápido (mais aguda) sem acelerar
    return tts.say(String(text || '').slice(0, 2000), v, S().voice.ttsRate / k);
  },
  'tts:have': () => tts.have(tts.pick(S().voice.ttsVoice, S().lang)),
  'tts:install': () => { const v = tts.pick(S().voice.ttsVoice, S().lang); return v ? tts.install(v, p => send('ttsProgress', p)) : Promise.reject(new Error('sem voz neste idioma')); },
  'tts:voices': () => Object.fromEntries(Object.entries(tts.VOICES).map(([k, x]) => [k, x.lang])),
  mouse: (e, on) => { const w = BrowserWindow.fromWebContents(e.sender); if (w === state.island || w === state.mascot) w.setIgnoreMouseEvents(!on, { forward: true }); },
  focus: (e, on) => { const w = BrowserWindow.fromWebContents(e.sender); if (w === state.island || w === state.mascot) { if (on) w.focus(); else w.blur(); } },
  'panel:show': (e, route) => showPanel(route),
  'data:wipe': () => { store.wipe(); setTimeout(locateUser, 500); for (const k of Object.keys(live)) if (Array.isArray(live[k])) live[k] = []; send('settings', publicSettings()); send('chatCleared', 'nyx'); send('chatCleared', 'claude'); return true; },
  quit: () => { state.quitting = true; app.quit(); },
};

return { API };
};
