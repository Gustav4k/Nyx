// Teste das fronteiras: carrega o processo principal de verdade com um "electron" falso e chama os canais do IPC como as telas
// (e como um intruso) chamariam. Nada aqui chega a mexer no PC: as ações são chamadas bloqueadas ou com alvos inexistentes.
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), Module = require('module');
const { pathToFileURL } = require('url');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nyx-ipc-'));
let handle = null; const trashed = [], opened = [];
const nothing = () => {};
const fake = {
  app: { getPath: () => tmp, setPath: nothing, getVersion: () => '1.0.0', setAppUserModelId: nothing, requestSingleInstanceLock: () => true, whenReady: () => new Promise(nothing), on: nothing, quit: nothing, exit: nothing, relaunch: nothing, isPackaged: false, getAppLocale: () => 'pt-BR', getPreferredSystemLanguages: () => ['pt-BR'], getLocaleCountryCode: () => 'BR' },
  ipcMain: { handle: (_, fn) => { handle = fn; } },
  safeStorage: { isEncryptionAvailable: () => true, encryptString: s => Buffer.from(s).reverse(), decryptString: b => Buffer.from(b).reverse().toString() },
  shell: { openExternal: u => opened.push(u), openPath: p => opened.push(p), trashItem: async p => trashed.push(p), showItemInFolder: nothing },
  BrowserWindow: { fromWebContents: () => null }, net: {}, powerMonitor: { on: nothing }, session: {}, dialog: {}, clipboard: { writeText: nothing, readText: () => '' },
  globalShortcut: {}, Tray: class {}, Menu: {}, nativeImage: { createFromBuffer: () => ({ isEmpty: () => false }) }, screen: {}, Notification: { isSupported: () => false }, desktopCapturer: {},
};
const orig = Module._load;
Module._load = function (req, ...a) { return req === 'electron' ? fake : orig.call(this, req, ...a); };

const store = require('../src/main/store'); store.load();
require('../src/main/main');
assert.ok(handle, 'o processo principal não registrou o IPC');

const UI = path.resolve(__dirname, '../src/ui');
const mine = { senderFrame: { url: pathToFileURL(path.join(UI, 'panel.html')).href }, sender: {} };
const call = (ch, ...args) => handle(mine, ch, ...args);
let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log('ok -', name); };
const rejects = (p, re) => assert.rejects(p, re || Error);

(async () => {
  await t('quem não é tela do Nyx não entra', async () => {
    for (const url of ['https://evil.com/panel.html', pathToFileURL(path.join(tmp, 'panel.html')).href, '', undefined]) await rejects(handle({ senderFrame: { url }, sender: {} }, 'boot'), /origem/);
    await rejects(call('nao:existe'), /desconhecido/);
    for (const ch of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) await rejects(call(ch), /desconhecido|inválid/);
  });
  await t('permissão desligada bloqueia cada ação no PC', async () => {
    for (const k of ['killProcess', 'startupEdit', 'cleanup', 'antivirus']) store.setSetting('perms.' + k, false);
    await rejects(call('perf:kill', [999999], 'nada.exe'), /desligad/);
    await rejects(call('perf:startup', 0, false), /desligad/);
    await rejects(call('startup:desktopSet', 'x.lnk', true), /desligad/);
    await rejects(call('junk:clean', []), /desligad/);
    await rejects(call('file:trash', 'C:\\x'), /desligad/i);
    await rejects(call('sec:scan', 'quick'), /desligad/);
    for (const ch of ['fix:storagesense', 'fix:onedrive', 'fix:compress']) await rejects(async () => call(ch, tmp), /desligad/);
    assert.strictEqual(store.get().actions.length, 0, 'ação bloqueada não pode entrar no histórico');
  });
  await t('só mexe em arquivo que o próprio Nyx listou', async () => {
    store.setSetting('perms.cleanup', true);
    await rejects(call('file:trash', path.join(tmp, 'qualquer.txt')), /fora da lista/);
    await rejects(call('file:open', 'C:\\Windows\\System32\\cmd.exe'), /fora da lista/);
    assert.deepStrictEqual(trashed, []);
  });
  await t('endereços e programas fora da lista são recusados', async () => {
    for (const u of ['https://evil.com', 'file:///C:/Windows', 'javascript:alert(1)', 'ms-settings:privacy&calc', 'https://github.com.evil.com/']) await rejects(async () => call('open:url', u), /não permitido/);
    await rejects(async () => call('fix:install', 'Evil.Package'), /fora da lista/);
    await rejects(call('shot:get'), /origem/);
    assert.deepStrictEqual(opened, []);
  });
  await t('entradas hostis nos ajustes, conversas e desfazer', async () => {
    for (const k of ['__proto__.x', 'constructor.prototype', 'perms', 'theme.constructor']) await rejects(async () => call('settings:set', k, true));
    await rejects(async () => call('settings:many', Array(50).fill(['theme.base', 'black'])), /inválid/);
    await rejects(call('chat:send', { chat: '../x', text: 'oi' }), /inválida/);
    await rejects(call('actions:undo', 'nao-existe'), /desfazer/);
    await rejects(async () => call('mascot:remove', '../../x'), /inválid/);
    await rejects(async () => call('mascot:recut', '../../x', 'data:image/png;base64,AAAA'), /não encontrada|inválid/);
  });
  await t('segredos e senhas nunca voltam para a tela', async () => {
    await call('secret:set', 'openai', 'sk-segredo-ABCD1234');
    await call('logins:save', { name: 'Site', match: 'site', user: 'eu@x.com', pass: 'senha-secreta' });
    const seen = JSON.stringify([await call('boot'), await call('logins:list')]);
    assert.ok(!seen.includes('sk-segredo') && !seen.includes('senha-secreta'));
  });
  await t('histórico guarda o que foi feito, sem segredos', async () => {
    await call('chat:wipe');
    const [a] = await call('actions:list');
    assert.strictEqual(a.what, 'Apagou as conversas');
    assert.deepStrictEqual(await call('actions:clear'), []);
  });
  await t('tarefa sem permissão não roda programas; com permissão, só de fonte confiável', async () => {
    const { toolArgs } = require('../src/main/claude');
    const off = toolArgs({ trusted: true, programs: false });
    assert.ok(off.includes('--disallowedTools') && /Bash,PowerShell/.test(off.at(-1)) && !off[1].includes('Bash('));
    assert.ok(!toolArgs({ trusted: false, programs: true })[1].includes('Bash('));
    assert.ok(toolArgs({ trusted: true, programs: true })[1].includes('Bash(python:*)'));
    assert.strictEqual(store.DEFAULTS.settings.perms.runPrograms, false);
    assert.strictEqual(store.DEFAULTS.settings.perms.aiSeesSystem, false);
    assert.strictEqual(store.DEFAULTS.settings.perms.seeScreen, false);
    assert.strictEqual((await call('ai:preview')).on, false);
  });
  await t('atualização: a assinatura só vale para a versão e o arquivo certos', async () => {
    const { verifySig, message } = require('../src/main/updater');
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519'), sha = 'a'.repeat(64);
    const sig = crypto.sign(null, message('2.0.0', sha), privateKey).toString('base64');
    assert.ok(verifySig('2.0.0', sha, sig, publicKey));
    for (const bad of [['2.0.1', sha, sig], ['2.0.0', 'b'.repeat(64), sig], ['2.0.0', sha, 'AAAA'], ['2.0.0', sha, '']]) assert.ok(!verifySig(...bad, publicKey));
  });
  store.flush(); await new Promise(r => setTimeout(r, 400));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\n${n} testes de IPC passaram.`);
  process.exit(0);
})().catch(e => { console.error('FALHOU:', e); process.exit(1); });
