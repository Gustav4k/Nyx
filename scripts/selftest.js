// Autoteste do Nyx (sem Electron): cofre/ajustes, comparação de versões, markdown seguro e dicas.
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), Module = require('module');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nyx-test-'));
// "electron" falso: cifra = inverter bytes (só para provar que o arquivo em disco não é texto puro)
const fake = {
  app: { getPath: () => tmp, getVersion: () => '1.0.0' },
  safeStorage: { isEncryptionAvailable: () => true, encryptString: s => Buffer.from(s).reverse(), decryptString: b => Buffer.from(b).reverse().toString() },
  net: {},
};
const orig = Module._load;
Module._load = function (req, ...a) { return req === 'electron' ? fake : orig.call(this, req, ...a); };

let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

// ---- cofre e ajustes ----
const store = require('../src/main/store');
store.load();
t('logins: digitação, site e busca', () => {
  const lg = require('../src/main/logins');
  assert.deepStrictEqual(lg.guess('Fazer login – Contas do Google - Google Chrome', 'chrome'), { name: 'Contas do Google', match: 'google' });
  assert.strictEqual(lg.find([{ id: 1, match: 'netflix' }, { id: 2, match: 'google, gmail' }], 'Gmail - Mozilla Firefox', 'firefox').id, 2);
  assert.strictEqual(lg.find([{ id: 1, match: 'netflix' }], 'Bloco de notas', 'notepad'), null);
  assert.strictEqual(store.get().settings.logins.enabled, true);
  assert.ok(Array.isArray(store.get().logins));
});
t('ajuste válido', () => assert.strictEqual(store.setSetting('theme.base', 'black'), 'black'));
t('enum inválido', () => assert.throws(() => store.setSetting('theme.base', 'pink')));
t('tipo errado', () => assert.throws(() => store.setSetting('island.enabled', 'sim')));
t('chave desconhecida', () => assert.throws(() => store.setSetting('theme.nada', 1)));
t('protótipo bloqueado', () => { for (const k of ['constructor.name', 'toString', 'theme.constructor', '__proto__.x']) assert.throws(() => store.setSetting(k, 'x'), k); });
t('faixa é limitada', () => assert.strictEqual(store.setSetting('theme.motion', 99), 2));
t('cor validada', () => { assert.throws(() => store.setSetting('theme.accent', 'red;}')); assert.strictEqual(store.setSetting('theme.accent', '#123abc'), '#123abc'); });
t('segredo com nome fora da lista', () => assert.throws(() => store.setSecret('evil', 'x')));
t('segredo mascarado', () => { store.setSecret('openai', 'sk-test-ABCD1234'); assert.deepStrictEqual(store.maskedSecrets(), { openai: '••••1234' }); });
t('cofre em disco não é texto puro', () => { store.flush(); const raw = fs.readFileSync(path.join(tmp, 'nyx.vault')); assert.ok(!raw.toString().includes('sk-test-ABCD1234')); });
t('endereço de outra IA só https ou localhost', () => {
  for (const ok of ['https://api.together.xyz/v1', 'http://localhost:1234/v1', 'http://127.0.0.1:11434/v1', '']) assert.strictEqual(store.setSetting('ai.customUrl', ok), ok);
  for (const bad of ['http://api.exemplo.com/v1', 'http://localhost.evil.com/v1', 'https://user@evil.com', 'javascript:alert(1)', 'ftp://x']) assert.throws(() => store.setSetting('ai.customUrl', bad), bad);
});
t('lista padrão não é alterada pelo uso', () => { store.wipe(); store.get().chats.nyx.push({ role: 'user', text: 'x' }); store.wipe(); assert.strictEqual(store.get().chats.nyx.length, 0); assert.strictEqual(store.DEFAULTS.chats.nyx.length, 0); });
t('apagar tudo limpa segredos', () => { store.wipe(); assert.deepStrictEqual(store.maskedSecrets(), {}); assert.strictEqual(store.get().settings.theme.base, 'midnight'); });

// ---- versões ----
const { newer } = require('../src/main/updater');
t('versões', () => { assert.ok(newer('1.0.1', '1.0.0')); assert.ok(newer('v1.10.0', '1.9.9')); assert.ok(!newer('1.0.0', '1.0.0')); assert.ok(!newer('0.9.9', '1.0.0')); });

// ---- markdown das telas: escapa HTML, ações só da lista, links viram texto ----
const ctx = vm.createContext({ document: { documentElement: { style: { setProperty() {} }, classList: { toggle() {} } } }, performance: { now: () => 0 }, requestAnimationFrame: () => 0 });
vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/ui/common.js'), 'utf8') + ';globalThis.md=md;', ctx);
t('md escapa HTML', () => { const h = ctx.md('<img src=x onerror=alert(1)> **oi**'); assert.ok(!/<img/.test(h)); assert.ok(h.includes('&lt;img')); assert.ok(h.includes('<b>oi</b>')); });
t('md só aceita ações conhecidas', () => { assert.ok(ctx.md('[[acao:scan_quick]]').includes('data-act="scan_quick"')); assert.strictEqual(ctx.md('[[acao:rm_rf]]'), ''); });
t('md não cria links', () => { const h = ctx.md('[clique](https://mal.example/x) e `<script>`'); assert.ok(!/<a /.test(h)); assert.ok(h.includes('&lt;script&gt;')); });
t('md em bloco de código escapa', () => assert.ok(ctx.md('```html\n<b>x</b>\n```').includes('&lt;b&gt;')));

// ---- dicas e nota de saúde ----
const sys = require('../src/main/system');
t('dicas com disco cheio', () => {
  const tips = sys.insights({ st: { cpu: 10, ram: 50, uptime: 3600 }, drv: [{ id: 'C:', size: 100e9, free: 3e9 }], perf: null, sec: null, junk: null });
  assert.ok(tips.some(x => x.level === 'bad'), JSON.stringify(tips));
  const s = sys.score({ st: { cpu: 10, ram: 50 }, tips });
  assert.ok(s >= 0 && s <= 100 && s < 100);
});

t('tradução: 5 línguas em toda frase, começos de frase e nomes próprios intactos', () => {
  const i18n = require('../src/ui/i18n.js');
  for (const l of i18n.LANGS) assert.strictEqual(Object.keys(i18n.DICT[l]).length, Object.keys(i18n.DICT.en).length, l);
  for (const l of i18n.LANGS) for (const [k, v] of Object.entries(i18n.DICT[l])) assert.ok(typeof v === 'string' && v.trim(), l + ': ' + k);
  assert.strictEqual(i18n.tr('Chave de API de OpenAI', 'fr'), "Clé d'API de OpenAI");
  assert.strictEqual(i18n.tr('São Paulo', 'en'), 'São Paulo');
  assert.strictEqual(i18n.tr('Achei 1 problema(s) importante(s) e 2 ponto(s) de atenção. Veja as ideias abaixo.', 'en'), 'I found 1 important issue(s) and 2 thing(s) to watch. See the ideas below.');
  assert.strictEqual(i18n.tr('Cérebro: Claude Code (sua conta)', 'en'), 'Brain: Claude Code (your account)');
  for (const l of i18n.LANGS) for (const [k, v] of Object.entries(i18n.DICT[l])) if (k.includes('{}')) assert.strictEqual(v.split('{}').length, k.split('{}').length, l + ' perdeu um {}: ' + k);
  assert.strictEqual(i18n.tr('Cancelar', 'pt'), 'Cancelar');
});
t('tarefas com ferramentas vs. conversa', () => {
  const { isTask, isImageOnly } = require('../src/main/task');
  for (const s of ['Crie uma apresentação em pptx sobre Brasília', 'faça um PDF com a minha agenda', 'Gere uma imagem de um fantasma azul', 'leia este arquivo e resuma', 'make a video of the sunset', 'Monte uma planilha de gastos', 'desenhe um logo para o Nyx']) assert.ok(isTask(s), s);
  for (const s of ['o que é um pdf?', 'qual arquivo ocupa mais espaço?', 'bom dia, tudo bem?', 'como deixo o PC mais rápido?', 'toca a próxima música']) assert.ok(!isTask(s), s);
  assert.ok(isImageOnly('Gere uma imagem de um gato'));
  assert.ok(!isImageOnly('crie uma apresentação com imagens'));
});
t('modelo pela dificuldade e status sem comando cru', () => {
  const { level, MODEL_OF, friendly } = require('../src/main/task');
  assert.strictEqual(level('Crie um PDF com 5 curiosidades sobre Brasília'), 'easy');
  assert.strictEqual(level('Gere uma imagem de um gato'), 'medium');
  assert.strictEqual(level('Crie uma apresentação em pptx sobre Brasília'), 'medium');
  assert.strictEqual(level('faça um relatório completo e detalhado'), 'hard');
  assert.strictEqual(level('corrija o bug do login', { chat: 'claude' }), 'medium');
  assert.strictEqual(level('leia', { files: 3 }), 'hard');
  assert.deepStrictEqual(MODEL_OF.easy, ['haiku', 'low']);
  assert.strictEqual(friendly('PowerShell', 'python gerar.py', 'crie um pdf'), 'Gerando o PDF…');
  assert.strictEqual(friendly('Bash', 'pip install --user reportlab', ''), 'Instalando o que falta…');
  for (const [n, d] of [['Bash', 'rm -rf C:\\segredo'], ['Write', 'C:\\x\\senha.txt'], ['mcp__x__send_message', 'oi']]) assert.ok(!/segredo|senha|rm |oi/.test(friendly(n, d, '')), n);
  const i18n = require('../src/ui/i18n.js'), src = require('fs').readFileSync(require.resolve('../src/main/task'), 'utf8');
  for (const m of src.matchAll(/'([A-ZÁÉÍÓÚ][^']*…)'/g)) assert.notStrictEqual(i18n.tr(m[1], 'en'), m[1], 'sem tradução: ' + m[1]);
});
t('montagem: tipo do pedido, temas iguais ao montador e texto sempre escapado', () => {
  const make = require('../src/main/make');
  assert.strictEqual(make.kindOf('Crie uma apresentação sobre o Pantanal'), 'pptx');
  assert.strictEqual(make.kindOf('faça um PDF com dicas de estudo'), 'pdf');
  assert.strictEqual(make.kindOf('desenhe um fantasminha azul'), 'svg');
  assert.strictEqual(make.kindOf('crie uma apresentação no Google Slides'), null);
  assert.strictEqual(make.kindOf('monte uma planilha de gastos'), null);
  const d = make.deckParts('```html\n<html><body><style>.a{color:red} @import url(http://x);</style><section class="slide"><h1>T</h1><script>alert(1)</script><aside class="notes">Nota <b>um</b></aside></section><section class="slide"><iframe src="file:///c:/"></iframe><img data-photo="cat"></section></body></html>');
  assert.strictEqual(d.sections.length, 2);
  assert.ok(!/script|iframe|@import/i.test(d.sections.join('') + d.style), 'html da IA não foi limpo');
  assert.deepStrictEqual(d.notes, ['Nota um', '']);
  assert.throws(() => make.deckParts('sem slides'));
  const html = make.docHtml({ title: '<script>x</script>', theme: 'aurora', blocks: [{ type: 'p', text: '<img src=x onerror=alert(1)> **ok**' }, { type: 'table', header: ['<b>'], rows: [['"q"']] }] });
  assert.ok(!/<script>|<img/.test(html) && html.includes('<b>ok</b>') && html.includes("default-src 'none'"));
});
t('voz por idioma: escolhida se for do idioma, senão a do idioma', () => {
  const tts = require('../src/main/tts');
  assert.strictEqual(tts.pick('cadu', 'pt'), 'cadu');
  assert.strictEqual(tts.pick('cadu', 'fr'), 'tom');
  assert.strictEqual(tts.pick('tom', 'pt'), 'jeff'); // de volta ao português: o Jeff (padrão)
  assert.strictEqual(tts.pick('faber', 'xx'), null);
  for (const v of Object.values(tts.VOICES)) assert.ok(/^[0-9a-f]{64}$/.test(v.onnx) && /^[0-9a-f]{64}$/.test(v.json));
  assert.ok(!/```|https?:/.test(tts.clean('oi ```x``` veja https://a.b/c **bom**')));
});
t('idioma e mascote só aceitam valores conhecidos', () => {
  assert.strictEqual(store.setSetting('lang', 'de'), 'de');
  assert.throws(() => store.setSetting('lang', 'xx'));
  assert.strictEqual(store.setSetting('mascot.kind', 'cat'), 'cat');
  assert.throws(() => store.setSetting('mascot.kind', '__proto__'));
});

t('comandos rápidos (timer, alarme, lembrete, contas, conversões)', () => {
  const q = require('../src/main/quick'), now = new Date(2026, 11, 11, 10, 0);
  assert.deepStrictEqual(q.parse('timer 10 min', now), { kind: 'timer', secs: 600 });
  assert.strictEqual(q.parse('alarme para as 6h acordar cedo', now).time, '06:00');
  assert.strictEqual(q.parse('wake me up at 7 pm', now).time, '19:00');
  assert.strictEqual(q.parse('alarme 25:00', now), null);
  assert.strictEqual(q.parse('me lembre em 20 min de beber água', now).at, now.getTime() + 1200e3);
  assert.strictEqual(new Date(q.parse('lembrete 9h reunião', now).at).getDate(), 12); // 9h já passou: amanhã
  assert.strictEqual(q.parse('= 2+3*4', now).result, 14);
  assert.strictEqual(q.parse('15% de 80', now).result, 12);
  assert.strictEqual(Math.round(q.parse('30 c para f', now).result), 86);
  assert.strictEqual(q.parse('1/0', now), null);
  assert.strictEqual(q.parse('oi tudo bem', now), null);
  assert.strictEqual(q.calc('process.exit()'), null); // nada de código: só números e operadores
});

t('IPC: id de mascote, origem da chamada e PNG conferidos', () => {
  const { okMid, trustedUrl, pngFromUrl, MAX_SIDE } = require('../src/main/safe'), { pathToFileURL } = require('url');
  for (const ok of ['ruiva001', 'abcd', 'a1b2c3d4e5f6g7h8']) assert.ok(okMid(ok), ok);
  for (const bad of ['', 'abc', '../x', 'a.png', 'ABCDEF', 'a/b', 'x'.repeat(17), null, 5, ['abcd']]) assert.ok(!okMid(bad), String(bad));
  const ui = path.resolve(__dirname, '../src/ui'), at = f => pathToFileURL(path.join(ui, f)).href;
  assert.ok(trustedUrl(at('panel.html'), ui));
  for (const bad of ['https://evil.com/src/ui/panel.html', 'file:///C:/tmp/' + ui.replace(/\\/g, '/') + '/a.html', pathToFileURL(ui).href + '/../main/x.html', pathToFileURL(ui + '-falso/a.html').href, '']) assert.ok(!trustedUrl(bad, ui), bad);
  const png = (w, h) => { const b = Buffer.alloc(40); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(0x0d0a1a0a, 4); b.write('IHDR', 12, 'latin1'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return 'data:image/png;base64,' + b.toString('base64'); };
  assert.ok(Buffer.isBuffer(pngFromUrl(png(100, 100))));
  for (const bad of [png(MAX_SIDE + 1, 10), png(10, 0), png(100000, 100000), 'data:image/jpeg;base64,AAAA', 'data:image/png;base64,AAAA', 'data:image/png;base64,<x>', null]) assert.throws(() => pngFromUrl(bad), String(bad).slice(0, 40));
});
t('falas próprias: só situações conhecidas, limpas e com limite', () => {
  const { clean, MAX_LINES, MAX_LEN } = require('../src/main/persona');
  const out = clean({ greeting: ['  Oi!  ', '', 7, 'a\nb\u202e'], pet: Array(500).fill('x'.repeat(999)), trick: 'não é lista', invented: ['x'], __proto__: { land: ['y'] } });
  assert.deepStrictEqual(Object.keys(out), ['greeting', 'pet']);
  assert.deepStrictEqual(out.greeting, ['Oi!', 'a b']);
  assert.strictEqual(out.pet.length, MAX_LINES); assert.strictEqual(out.pet[0].length, MAX_LEN);
  assert.deepStrictEqual(clean(null), {}); assert.deepStrictEqual(clean('x'), {});
});
t('modelo do recorte é o original e ver a tela começa desligado', () => {
  assert.ok(require('../src/main/cutmodel').model().byteLength > 4e6);
  assert.strictEqual(store.DEFAULTS.settings.perms.seeScreen, false);
  assert.strictEqual(store.DEFAULTS.settings.hotkeys.screen, 'Alt+Shift+E');
});

t('primeira abertura no idioma do Windows; quem já usa mantém o seu', () => {
  const as = tag => { fake.app.getPreferredSystemLanguages = () => [tag]; };
  for (const [tag, lang, voice] of [['de-DE', 'de', 'thorsten'], ['en-US', 'en', 'ryan'], ['es-MX', 'es', 'davefx'], ['pt-PT', 'pt', 'jeff'], ['ja-JP', 'en', 'ryan']]) {
    as(tag); store.wipe();
    const s = store.get().settings; assert.deepStrictEqual([s.lang, s.voice.lang, s.voice.ttsVoice], [lang, lang, voice], tag);
  }
  as('fr-FR'); store.wipe(); as('it-IT'); store.load(); assert.strictEqual(store.get().settings.lang, 'fr');
  delete fake.app.getPreferredSystemLanguages;
});

t('backup: só abre com a senha, e não traz permissões nem lixo', () => {
  const bk = require('../src/main/backup'), dir = path.join(tmp, 'mascots');
  store.wipe();
  store.setSetting('theme.base', 'black'); store.setSecret('openai', 'sk-teste-12345678'); store.get().chats.nyx.push({ role: 'user', text: 'oi', at: 1, files: [{ path: 'C:/x' }] });
  store.get().logins.push({ id: 'a', name: 'Site', match: 'site', user: 'eu@x.com', pass: 'segredo' });
  assert.throws(() => bk.seal({}, 'curta'));
  const file = bk.seal(bk.collect(store.get(), dir), 'senha-bem-longa');
  assert.ok(!file.includes('sk-teste') && !file.includes('segredo'));
  assert.throws(() => bk.open(file, 'senha-errada!'), /Senha errada/);
  const bad = Buffer.from(file); bad[60] ^= 1; assert.throws(() => bk.open(bad, 'senha-bem-longa'));
  assert.throws(() => bk.open(Buffer.from('qualquer coisa que não é backup, bem comprida mesmo'), 'senha-bem-longa'), /não é um backup/);
  const data = bk.open(file, 'senha-bem-longa');
  data.settings.perms.seeScreen = true; data.settings.claude.permissionMode = 'bypassPermissions'; data.settings.ai.customUrl = 'http://evil.com'; data.settings.theme.accent = 'red;}';
  data.mascots = [{ id: '../../x', orig: 'AAAA' }];
  store.wipe();
  bk.apply(data, { store, cleanTools: x => ({ notes: String(x.notes || '') }), mascotDir: dir });
  const d = store.get();
  assert.strictEqual(d.settings.theme.base, 'black'); assert.strictEqual(store.secret('openai'), 'sk-teste-12345678');
  assert.strictEqual(d.logins[0].pass, 'segredo'); assert.strictEqual(d.chats.nyx[0].text, 'oi'); assert.ok(!d.chats.nyx[0].files);
  assert.strictEqual(d.settings.perms.seeScreen, false); assert.strictEqual(d.settings.claude.permissionMode, 'auto');
  assert.strictEqual(d.settings.ai.customUrl, ''); assert.strictEqual(d.settings.theme.accent, '#4c8dff');
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')), []);
  store.wipe();
});

(async () => { // cidade do clima: IP só vale com o fuso do PC; senão, a cidade do fuso
  const { locate } = require('../src/main/geo');
  const ip = j => async () => ({ ok: true, json: async () => j }), search = async n => [{ name: n, lat: 1, lon: 2 }];
  const berlin = { city: 'Berlin', latitude: '52.5', longitude: '13.4', country_code: 'DE', timezone: 'Europe/Berlin' };
  assert.deepStrictEqual(await locate({ search, region: 'DE', tz: 'Europe/Berlin', fetch: ip(berlin) }), { city: 'Berlin', lat: 52.5, lon: 13.4, unit: 'C' });
  assert.deepStrictEqual(await locate({ search, region: 'US', tz: 'America/New_York', fetch: ip(berlin) }), { city: 'New York', lat: 1, lon: 2, unit: 'F' });
  assert.strictEqual((await locate({ search, region: 'BR', tz: 'America/Sao_Paulo', fetch: async () => { throw new Error('sem rede'); } })).city, 'Sao Paulo');
  assert.strictEqual(await locate({ search: async () => [], region: 'BR', tz: 'UTC', fetch: ip({}) }), null);
  n++; console.log('ok - cidade do clima pelo IP, conferida pelo fuso horário');
})().catch(e => { console.error(e); process.exit(1); });

t('dicas de memória e espaço: só ações conhecidas, endereços permitidos e pastas seguras', () => {
  const tips = require('../src/ui/tips.js'), fixes = require('../src/main/fixes'), src = fs.readFileSync(path.join(__dirname, '../src/main/main.js'), 'utf8');
  const ok = new RegExp(src.match(/const OPEN_OK = \/(.+)\/;\r?\n/)[1]), DO = ['close', 'startup', 'restart', 'junk', 'storagesense', 'compress', 'onedrive'];
  for (const [, title, , act, url] of [...tips.RAM, ...tips.DISK]) {
    if (act.startsWith('do:')) assert.ok(DO.includes(act.slice(3)), title);
    else if (act.startsWith('install:')) { assert.ok(fixes.INSTALLABLE.has(act.slice(8)), title); assert.ok(ok.test(url), title + ' ' + url); }
    else if (act) assert.ok(ok.test(act), title);
  }
  assert.throws(() => fixes.install('Evil.Package'));
  assert.ok(!ok.test('https://github.com.evil.com/x') && !ok.test('https://evil.com/'));
  const home = 'C:\\Users\\ana', env = { SystemRoot: 'C:\\Windows', ProgramFiles: 'C:\\Program Files', ProgramData: 'C:\\ProgramData', OneDrive: home + '\\OneDrive' };
  for (const good of [home + '\\Videos', 'D:\\Jogos']) assert.ok(fixes.compressible(good, env, home), good);
  for (const bad of ['C:\\', home, 'C:\\Users', 'C:\\Windows\\System32', 'C:\\Program Files\\X', home + '\\AppData\\Local', home + '\\OneDrive\\Fotos', home + '\\Videos\\..\\AppData', '\\\\servidor\\pasta', 'relativa', 'D:\\a*', null]) assert.ok(!fixes.compressible(bad, env, home), String(bad));
});

t('erros: cada um vira explicação com conserto, e chave não fica guardada', () => {
  const { explain, redact, KINDS } = require('../src/ui/errors.js');
  for (const [msg, id] of [['fetch failed', 'net'], ['net::ERR_CONNECTION_REFUSED', 'local'], ['fetch failed (ECONNREFUSED)', 'local'], ['net::ERR_CERT_AUTHORITY_INVALID', 'cert'], ['Groq respondeu 401: nope', 'key'], ['OpenAI respondeu 429: rate limit', 'quota'], ['Groq respondeu 503', 'server'], ['model xyz does not exist', 'model'], ['Invalid API key · Please run /login', 'login'], ['Não achei o Claude Code neste PC.', 'nocc'], ['Limpeza está desligada em Ajustes → Permissões.', 'perm'], ['coisa estranha', 'other']]) assert.strictEqual(explain(msg).id, id, msg);
  for (const k of KINDS) assert.ok(k.title && k.what && k.fix, k.id);
  const { oddKey } = require('../src/ui/errors.js');
  assert.strictEqual(explain('NVIDIA NIM respondeu 401: {"detail":"Invalid JWT serialization: Missing dot delimiter(s)"}').id, 'keyformat');
  assert.ok(oddKey('nvidia', 'abc123') && !oddKey('nvidia', ' nvapi-abc') && !oddKey('gemini', 'x') && !oddKey('__proto__', 'x'));
  const r = redact('401 Bearer abcdefgh12345 key=sk-proj-ABCDEF123456 AIzaSyABCDEFGHIJKL https://ana:senha@x.com');
  assert.ok(!/abcdefgh12345|ABCDEF123456|AIzaSyABCD|senha@/.test(r), r);
});

setTimeout(() => { // o salvamento é atrasado 300 ms: espera ele antes de apagar a pasta de teste
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${n} testes passaram.`);
}, 500);
