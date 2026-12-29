// Teste das telas no app de verdade (npm run test:ui): abre o Nyx num perfil temporário e, pela porta de depuração,
// confere o recorte (cores e IA) e procura texto cortado ou sobreposto em todas as telas, nos 6 idiomas.
'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
// idiomas pelos argumentos (padrão: os 6). A porta é uma livre a cada rodada: com porta fixa, o app da rodada anterior (ainda
// saindo) respondia no lugar do novo e o teste falhava à toa.
const LANGS = process.argv.length > 2 ? process.argv.slice(2) : ['pt', 'en', 'es', 'fr', 'de', 'it'];
const ROOT = path.join(__dirname, '..'), ASKED = +process.env.NYX_UIPORT || 0, profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nyx-ui-'));
let PORT = ASKED;
const freePort = () => new Promise(res => { const srv = require('net').createServer(); srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => res(port)); }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function evaluate(expression) { // roda na tela do painel e devolve o valor
  let target; // trocar de idioma ou de mascote recarrega o painel: espera ele voltar
  for (let i = 0; i < 20 && !target; i++) { if (i) await sleep(500); target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(x => x.type === 'page' && x.url.includes('panel.html')); }
  if (!target) throw new Error('painel não abriu');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('sem conexão com o app')); });
  return new Promise((res, rej) => {
    const timer = setTimeout(() => { ws.close(); rej(new Error('a tela não respondeu')); }, 150000);
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id !== 1) return; clearTimeout(timer); ws.close(); m.result?.exceptionDetails ? rej(new Error(JSON.stringify(m.result.exceptionDetails).slice(0, 600))) : res(m.result?.result?.value); };
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
  });
}

// desenho de teste: personagem vermelho sobre branco, com uma "manga" escura que encosta na borda de baixo
const DRAW = `const c = document.createElement('canvas'); c.width = 300; c.height = 400; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 400); g.fillStyle = '#c0392b'; g.beginPath(); g.arc(150, 150, 80, 0, 7); g.fill(); g.fillStyle = '#1d2440'; g.fillRect(100, 220, 100, 180);
  const alpha = (cv, x, y) => cv.getContext('2d').getImageData(x, y, 1, 1).data[3];
  const sample = r => ({ ok: r.ok, ai: !!r.ai, head: alpha(r.canvas, 150, 150), sleeve: alpha(r.canvas, 150, 396), corner: alpha(r.canvas, 5, 5), side: alpha(r.canvas, 20, 250) });`;

const SWEEP = `(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
  const check = (root, name) => {
    const probs = [];
    for (const e of root.querySelectorAll('*')) {
      const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || !e.offsetParent) continue;
      const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (own && e.tagName !== 'OPTION' && e.scrollWidth > e.clientWidth + 2 && cs.overflowX === 'visible' && cs.textOverflow !== 'ellipsis' && e.clientWidth > 0) probs.push('vaza: ' + e.textContent.trim().slice(0, 40));
      const kids = [...e.children].filter(k => k.offsetParent && k.textContent.trim() && getComputedStyle(k).position !== 'absolute');
      for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
        const a = kids[i].getBoundingClientRect(), b = kids[j].getBoundingClientRect();
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3) probs.push('cruza: ' + kids[i].textContent.trim().slice(0, 25) + ' × ' + kids[j].textContent.trim().slice(0, 25));
      }
    }
    if (root.scrollWidth > root.clientWidth + 2) probs.push('rolagem lateral');
    if (probs.length) out[name] = [...new Set(probs)].slice(0, 6);
  };
  ST.user = 'nomedeusuariobemcomprido'; // nome longo não pode vazar da saudação
  go('settings'); await wait(700);
  const all = ['home', 'chat', 'security', 'space', 'perf', 'tools', 'connectors', ...SECTIONS.map(s => 'settings:' + s[0])];
  for (const r of all) { window.__at = r; go(r); await wait(800); document.querySelectorAll('#view details').forEach(d => { d.open = true; }); await wait(100); check(document.getElementById('view'), r); }
  // editor de recorte aberto
  window.__at = 'editor';
  const id = (await nyx.call('mascot:list'))[0].id; cutEditor(id); for (let i = 0; i < 80 && !document.querySelector('.ce'); i++) await wait(250);
  const m = document.querySelector('.ce')?.closest('.modal'); if (!m) out.editor = ['não abriu']; else { await wait(600); check(m, 'editor'); [...m.querySelectorAll('.foot button')][0].click(); }
  // primeiro uso (com a cidade) e o quadro da senha do backup
  const dialog = async (name, open) => { window.__at = name; open(); await wait(900); const box = [...document.querySelectorAll('.modal')].at(-1); if (!box) { out[name] = ['não abriu']; return; } check(box, name); box._close(null); await wait(600); };
  await dialog('primeiro uso', () => onboarding());
  await dialog('assistente de IA', () => aiWizard());
  await dialog('o que vai para a IA', () => aiPreview());
  go('settings:data'); await wait(900);
  await dialog('senha do backup', () => document.querySelector('#view .opt button').closest('#view').querySelectorAll('.opt button')[0].click());
  return JSON.stringify({ telas: all.length + 5, lang: S.lang, problemas: out });
})()`;

(async () => {
  PORT ||= await freePort();
  const electron = require(path.join(ROOT, 'node_modules', 'electron'));
  // janela coberta por outra não pode ser suspensa no meio da varredura
  const app = spawn(electron, [ROOT, '--disable-features=CalculateNativeWinOcclusion', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--mute-audio', '--enable-logging', `--remote-debugging-port=${PORT}`], { env: { ...process.env, NYX_PROFILE: profile, NYX_SMALL: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  // o que o app escreveu (quedas de janela, erros): mostrado só quando algo falha
  let log = ''; for (const s of [app.stdout, app.stderr]) s.on('data', d => { log = (log + d).slice(-6000); });
  app.on('exit', code => { log += '\n[o app fechou com código ' + code + ']'; });
  let failed = 0;
  const t = async (name, fn) => { try { await fn(); console.log('ok -', name); } catch (e) { failed++; console.log('FALHOU -', name, '\n  ', e.message); } };
  try {
    for (let i = 0; ; i++) { await sleep(500); try { if (await evaluate('typeof go === "function" && typeof smartCut === "function" && !!window.nyx')) break; } catch (e) { if (i > 60) throw e; } }
    await evaluate(`nyx.call('settings:many', [['onboarded', true], ['island.enabled', false], ['mascot.enabled', false]]).then(() => 1)`);
    await sleep(2500);
    await t('recorte por cores: tira o fundo e mantém a manga que encosta na borda', async () => {
      const r = JSON.parse(await evaluate(`(() => { ${DRAW} return JSON.stringify(sample(autoCut(c))); })()`));
      assert.ok(r.ok && r.head > 250 && r.sleeve > 250 && r.corner < 5 && r.side < 5, JSON.stringify(r));
    });
    await t('recorte por IA: roda o modelo local', async () => {
      const r = JSON.parse(await evaluate(`(async () => { ${DRAW} return JSON.stringify(sample(await smartCut(c))); })()`));
      assert.ok(r.ai, 'a IA não rodou'); assert.ok(r.head > 200 && r.corner < 20, JSON.stringify(r));
    });
    await evaluate(`(async () => { ${DRAW} const u = c.toDataURL('image/png'); const s = await nyx.call('mascot:save', { name: 'Teste', orig: u, cut: u, mode: 'cut' }); await nyx.call('settings:many', [['mascot.kind', 'picture'], ['mascot.image', s.id]]); })(); 1`);
    await evaluate("Promise.allSettled([nyx.call('ai:models', 'groq'), nyx.call('open:url', 'x'), nyx.call('mascot:data', 'nada')]).then(() => 1)");
    await sleep(3500); // a troca de mascote acima recarrega o painel
    await t('conversa: editar substitui a mensagem e a resposta', async () => {
      const r = JSON.parse(await evaluate(`(async () => {
        const w = ms => new Promise(r => setTimeout(r, ms));
        go('chat'); await w(600); await nyx.call('chat:send', { chat: 'nyx', text: '= 2+2', via: 'panel' }); await w(600);
        [...document.querySelectorAll('.msg.user .meta button')][1].click();
        const ta = document.querySelector('#cin'), had = ta.value; ta.value = '= 3+3'; document.querySelector('#csend').click(); await w(900);
        const msgs = (await nyx.call('boot')).chats.nyx;
        return JSON.stringify({ had, texts: msgs.map(m => m.text), shown: document.querySelectorAll('#msgs .msg').length });
      })()`));
      assert.strictEqual(r.had, '= 2+2'); assert.strictEqual(r.texts.length, 2); assert.strictEqual(r.texts[0], '= 3+3'); assert.ok(r.texts[1].includes('6'), r.texts[1]); assert.strictEqual(r.shown, 2);
    });
    for (const lang of LANGS) {
      await evaluate(`nyx.call('settings:set', 'lang', '${lang}').then(() => 1)`).catch(() => {}); await sleep(3500);
      await t(`telas em ${lang}: nada cortado nem sobreposto`, async () => {
        const r = JSON.parse(await evaluate(SWEEP).catch(async e => { throw new Error(e.message + ' (parou em: ' + await evaluate('window.__at') + ')'); }));
        assert.strictEqual(r.lang, lang, 'a tela não trocou de idioma');
        assert.deepStrictEqual(r.problemas, {}, JSON.stringify(r.problemas, null, 1));
        console.log('   ', r.telas, 'telas');
      });
    }
  } catch (e) { failed++; console.log('FALHOU -', e.message); }
  finally {
    // encerra o app e os processos filhos (as janelas), senão eles seguem vivos depois do teste
    try { require('child_process').execFileSync('taskkill', ['/PID', String(app.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { app.kill(); }
    await sleep(1500);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
  if (failed) console.log('--- registro do app ---\n' + log.split('\n').filter(l => !/deprecat/i.test(l)).slice(-25).join('\n'));
  console.log(failed ? `\n${failed} teste(s) de tela falharam.` : '\nTelas ok.');
  process.exit(failed ? 1 : 0);
})();
