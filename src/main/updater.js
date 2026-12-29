// Atualizações pelo GitHub (releases de Gustav4k/Nyx). Só instala o que bate com o SHA-256 publicado pelo GitHub.
const { app, net } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const { spawn } = require('child_process');

const REPO = 'Gustav4k/Nyx';
const ASSET = /^Nyx-Setup-\d+\.\d+\.\d+\.exe$/;
// Chave pública (PEM) do autor. Com ela preenchida, só instala release assinada (arquivo .sig), mesmo que a conta do GitHub
// seja invadida. Vazia: vale só o SHA-256. Gerar e assinar: scripts/sign-release.js.
const PUBLIC_KEY = '';
const message = (version, sha256) => Buffer.from('nyx ' + version + ' ' + sha256); // a versão entra para não reaproveitar assinatura antiga
const verifySig = (version, sha256, sig, key) => { try { return crypto.verify(null, message(version, sha256), key, Buffer.from(String(sig).trim(), 'base64')); } catch { return false; } };

const parse = v => String(v).replace(/^v/, '').split(/[.-]/).map(n => parseInt(n, 10) || 0);
function newer(a, b) { const x = parse(a), y = parse(b); for (let i = 0; i < 4; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; }

let latest = null;
async function check() {
  const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: 'no-store', headers: { 'User-Agent': 'Nyx-updater', Accept: 'application/vnd.github+json', 'Cache-Control': 'no-cache' } });
  if (r.status === 404) return (latest = null);
  if (!r.ok) throw new Error('GitHub respondeu ' + r.status);
  const j = await r.json();
  const asset = (j.assets || []).find(a => ASSET.test(a.name));
  const version = String(j.tag_name || '').replace(/^v/, '');
  latest = asset && newer(version, app.getVersion()) ? {
    version, notes: String(j.body || '').slice(0, 20000), date: j.published_at, name: String(j.name || 'v' + version).slice(0, 120),
    size: asset.size, url: asset.browser_download_url, sigUrl: (j.assets || []).find(a => a.name === asset.name + '.sig')?.browser_download_url || '', sha256: String(asset.digest || '').replace(/^sha256:/, ''),
  } : null;
  return latest;
}

let downloading = null;
function download(onProgress) {
  if (!latest) return Promise.reject(new Error('Nenhuma atualização disponível.'));
  if (!/^[0-9a-f]{64}$/.test(latest.sha256)) return Promise.reject(new Error('Esta versão não tem assinatura SHA-256 do GitHub; por segurança não vou instalar.'));
  if (!/^https:\/\/github\.com\/Gustav4k\/Nyx\/releases\/download\//.test(latest.url)) return Promise.reject(new Error('endereço inesperado'));
  return downloading ||= (async () => {
    const dest = path.join(os.tmpdir(), `Nyx-Setup-${latest.version}.exe`);
    const r = await net.fetch(latest.url);
    if (!r.ok) throw new Error('download ' + r.status);
    const total = +r.headers.get('content-length') || latest.size, hash = crypto.createHash('sha256');
    const out = fs.createWriteStream(dest);
    const reader = r.body.getReader(); let got = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      hash.update(value); got += value.length;
      if (!out.write(value)) await new Promise(res => out.once('drain', res));
      onProgress(got / total);
    }
    await new Promise((res, rej) => out.end(err => err ? rej(err) : res()));
    if (hash.digest('hex') !== latest.sha256) { fs.rmSync(dest, { force: true }); throw new Error('O arquivo baixado não confere com o publicado. Nada foi instalado.'); }
    if (PUBLIC_KEY) {
      const s = latest.sigUrl && await net.fetch(latest.sigUrl);
      if (!s?.ok || !verifySig(latest.version, latest.sha256, await s.text(), PUBLIC_KEY)) { fs.rmSync(dest, { force: true }); throw new Error('A assinatura desta versão não confere. Nada foi instalado.'); }
    }
    return dest;
  })().finally(() => { downloading = null; });
}

// instala em silêncio e abre o Nyx novo (--force-run); este fecha
function install(file) {
  spawn(file, ['/S', '--force-run'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  setTimeout(() => app.exit(0), 400);
}

module.exports = { check, download, install, newer, verifySig, message, current: () => latest };
