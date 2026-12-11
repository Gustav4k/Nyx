// Voz do Nyx: Piper (voz neural) rodando no próprio PC. Motor e vozes são baixados uma vez, de versões fixas,
// e conferidos pelo SHA-256 antes de usar. Nada do que o Nyx fala sai da máquina.
const { app, net } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { spawn } = require('child_process');
const { run } = require('./win');

const ENGINE = { url: 'https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip', sha: 'f3c58906402b24f3a96d92145f58acba6d86c9b5db896d207f78dc80811efcea' };
const REV = '3aa81dc90fa03bbac332095ba85e1f705d495d13'; // rhasspy/piper-voices
// id: [idioma, caminho no repositório, sha256 do .onnx, sha256 do .onnx.json]
const V = (lang, f, onnx, json) => ({ lang, f, onnx, json });
const VOICES = {
  jeff: V('pt', 'pt/pt_BR/jeff/medium/pt_BR-jeff-medium', '82ddcdb01a0342f078bd89ce2815eda27185818d15e15f06fb9a72ac3bce94e1', '8dc6e33760a02bc217ae83f8a8ede973c08b0e46c240f48f7f9fb9f0dbe45e0b'),
  faber: V('pt', 'pt/pt_BR/faber/medium/pt_BR-faber-medium', '75e913eb463db0b6ac7ddf68d3e4c9ac19ace36dc3b710a81039b448352b8ffc', '6b6801319e5a70aa4d75c63343515f55d1cd671ecd1ac511586bc16216812261'),
  cadu: V('pt', 'pt/pt_BR/cadu/medium/pt_BR-cadu-medium', 'd5a662e3f606d5a49dd29ba9ce90c304ae45dd9543f8b0c773bcb0de282499de', '28c27ae86debf5e304176c5be533bbb3a483e456f42272eeb7dbfede48dae741'),
  ryan: V('en', 'en/en_US/ryan/medium/en_US-ryan-medium', '33b53106e049f68a51f014e4fa10bf5a04e0f7d6668692dc05228cc4554c1d71', 'd29061675e660113d51f81650e922134d94cab750271f9ce2bcb05121f925a60'),
  davefx: V('es', 'es/es_ES/davefx/medium/es_ES-davefx-medium', 'd2c9224e122321aac3c33343957fff4d0f465226cb74c66b0f520ca3f8c0dd07', '7d82d069eccca0f87963bd23c33166fe1ef6d24a6b231543931bfe692397f256'),
  tom: V('fr', 'fr/fr_FR/tom/medium/fr_FR-tom-medium', 'bf65074ccdeeeeaa832e75edb1c0a513c01c9a972bdf085ff8a6e71ea234fd41', '2f7f885ad5a0aad802e3cc24e4f57239febdcb142b4876de5d238094674361cc'),
  thorsten: V('de', 'de/de_DE/thorsten/medium/de_DE-thorsten-medium', 'fd270eb3d1ebf91d763f8a0f949b1b1bebdfefaea18c3aaf8577dd34536e064f', 'e5bb7410dcbbcc0be6f4544f6bc66612b315ab5cb3099ec44bb46d860bc7cca9'),
  paola: V('it', 'it/it_IT/paola/medium/it_IT-paola-medium', 'f9b8658aa8c01f8280aa88488f6e7643a639b6225a81514c40440a01f6364a20', '10e46e8534dd2d4051f1534ba6542f189f854454acea44a6d45ff464a83260fa'),
};
// voz a usar: a escolhida, se for do idioma; senão a primeira do idioma; null = idioma sem voz natural
const pick = (v, lang) => VOICES[v]?.lang === lang ? v : Object.keys(VOICES).find(k => VOICES[k].lang === lang) || null; // "hana" não tem modelo: usa a 1ª do idioma (ver voice.js)
const RATE = 22050;
const root = () => path.join(app.getPath('userData'), 'tts');
const exe = () => path.join(root(), 'engine', 'piper', 'piper.exe');
const model = v => path.join(root(), path.basename(VOICES[v].f) + '.onnx');
const hash = file => new Promise((res, rej) => { const h = crypto.createHash('sha256'); fs.createReadStream(file).on('data', d => h.update(d)).on('end', () => res(h.digest('hex'))).on('error', rej); });

async function fetchTo(url, dest, sha, onProgress) {
  const r = await net.fetch(url);
  if (!r.ok) throw new Error('download da voz ' + r.status);
  const total = +r.headers.get('content-length') || 0, tmp = dest + '.part', out = fs.createWriteStream(tmp), h = crypto.createHash('sha256');
  let got = 0, step = 0;
  for await (const chunk of r.body) { h.update(chunk); out.write(chunk); got += chunk.length; const k = total ? Math.floor(got / total * 100) : 0; if (k > step) { step = k; onProgress?.(got / total); } }
  await new Promise(res => out.end(res));
  if (h.digest('hex') !== sha) { fs.rmSync(tmp, { force: true }); throw new Error('arquivo de voz diferente do publicado; não vou usar'); }
  fs.renameSync(tmp, dest);
}

// motor completo = exe + dicionário de pronúncia (uma extração pela metade deixava o exe sem o espeak-ng-data e a voz muda para sempre)
const engineOk = () => fs.existsSync(exe()) && fs.existsSync(path.join(path.dirname(exe()), 'espeak-ng-data', 'phontab'));
const have = v => !!VOICES[v] && engineOk() && fs.existsSync(model(v)) && fs.existsSync(model(v) + '.json');

// Baixa o que falta (motor ~22 MB, cada voz ~63 MB). onProgress recebe 0..1.
let installing = null;
function install(v, onProgress) {
  if (!VOICES[v]) return Promise.reject(new Error('voz desconhecida'));
  installing ||= (async () => {
    fs.mkdirSync(root(), { recursive: true });
    const steps = [];
    if (!engineOk()) steps.push(async p => {
      eng?.p.kill(); fs.rmSync(path.join(root(), 'engine'), { recursive: true, force: true }); // refaz do zero
      const zip = path.join(root(), 'engine.zip');
      await fetchTo(ENGINE.url, zip, ENGINE.sha, p);
      const dest = path.join(root(), 'engine'); fs.mkdirSync(dest, { recursive: true });
      await run('tar', ['-xf', zip, '-C', dest], { timeout: 120000 }); // tar do próprio Windows (sem PowerShell)
      fs.rmSync(zip, { force: true });
      if (!engineOk()) throw new Error('não consegui instalar o motor de voz');
    });
    if (!fs.existsSync(model(v))) steps.push(p => fetchTo(`https://huggingface.co/rhasspy/piper-voices/resolve/${REV}/${VOICES[v].f}.onnx`, model(v), VOICES[v].onnx, p));
    if (!fs.existsSync(model(v) + '.json')) steps.push(async p => {
      const f = model(v) + '.json';
      await fetchTo(`https://huggingface.co/rhasspy/piper-voices/resolve/${REV}/${VOICES[v].f}.onnx.json`, f, VOICES[v].json, p);
      // as vozes novas trazem ditongos de 2 caracteres que o motor nativo recusa (e não usa): tira só esses
      const j = JSON.parse(fs.readFileSync(f, 'utf8'));
      for (const k of Object.keys(j.phoneme_id_map)) if ([...k].length > 1) delete j.phoneme_id_map[k];
      fs.writeFileSync(f, JSON.stringify(j));
    });
    for (let i = 0; i < steps.length; i++) await steps[i](x => onProgress?.((i + x) / steps.length));
    onProgress?.(1);
  })().finally(() => { installing = null; });
  return installing;
}

// Texto falável: sem código, links, marcações e botões de ação.
function clean(text) {
  return String(text || '').replace(/```[\s\S]*?```/g, ' ').replace(/\[\[acao:[a-z_]+\]\]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'link').replace(/[*_`#>|~]/g, '').replace(/^\s*[-•]\s+/gm, '').replace(/\s+/g, ' ').trim().slice(0, 600);
}

// Motor de voz sempre aberto: abrir o Piper e carregar a voz custa ~0,8 s; com ele aberto cada frase sai em ~0,1 s.
// Ele recebe uma frase por linha e devolve, também por linha, o caminho do WAV que gerou. Fecha sozinho depois de 10 min parado.
let eng = null;
function engine(v, rate) {
  const ls = String(+(1 / rate).toFixed(2));
  if (eng && !eng.dead && eng.v === v && eng.ls === ls) return eng;
  eng?.p.kill();
  const dir = path.join(root(), 'out'); fs.mkdirSync(dir, { recursive: true });
  const p = spawn(exe(), ['--model', model(v), '--output_dir', dir, '--length_scale', ls, '--sentence_silence', '0.15'], { windowsHide: true, cwd: path.dirname(exe()) });
  const me = { v, ls, p, wait: [], buf: '', dead: false, idle: null };
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', d => { me.buf += d; let i; while ((i = me.buf.indexOf('\n')) >= 0) { const line = me.buf.slice(0, i).trim(); me.buf = me.buf.slice(i + 1); if (line) me.wait.shift()?.res(line); } });
  p.stderr.on('data', () => {}); // o Piper escreve o log no stderr: lido e descartado para o buffer não encher
  const die = () => { me.dead = true; clearTimeout(me.idle); me.wait.splice(0).forEach(w => w.rej(new Error('o motor de voz falhou'))); if (eng === me) eng = null; };
  p.on('error', die); p.on('close', die);
  return (eng = me);
}
const rest = me => { clearTimeout(me.idle); me.idle = setTimeout(() => me.p.kill(), 10 * 60e3); };
function pcmOf(file) { // WAV → PCM: acha o bloco "data" em vez de supor 44 bytes de cabeçalho
  const b = fs.readFileSync(file); fs.rm(file, () => {});
  const i = b.indexOf('data', 12);
  if (i < 0) throw new Error('áudio inválido');
  return { pcm: b.subarray(i + 8, i + 8 + b.readUInt32LE(i + 4)), rate: b.readUInt32LE(24) || RATE };
}
// liga o motor antes de precisar (ao abrir o painel), para o "ouvir" responder na hora
function warm(v, rate = 1) { if (v && have(v)) try { rest(engine(v, rate)); } catch {} }

// Gera a fala (PCM 16 bits, 22050 Hz, mono). Uma de cada vez.
let chain = Promise.resolve();
function say(text, v, rate = 1) {
  const t = clean(text);
  if (!t) return Promise.resolve(null);
  const job = chain.then(() => new Promise((res, rej) => {
    if (!have(v)) return rej(new Error('voz não instalada'));
    const me = engine(v, rate);
    const kill = setTimeout(() => { me.p.kill(); }, 30000); // travou: mata e a próxima frase abre outro
    me.wait.push({ res: f => { clearTimeout(kill); rest(me); try { res(pcmOf(f)); } catch (e) { rej(e); } }, rej: e => { clearTimeout(kill); rej(e); } });
    me.p.stdin.write(t + '\n');
  }));
  chain = job.catch(() => {});
  return job;
}

const stop = () => eng?.p.kill();
module.exports = { install, have, say, warm, stop, clean, pick, VOICES };
