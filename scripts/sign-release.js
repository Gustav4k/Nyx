// Assina o instalador de uma release. A chave privada fica FORA do repositório, na sua pasta pessoal.
//   node scripts/sign-release.js --gerar                      cria a chave (uma vez só) e mostra a pública para colar no updater.js
//   node scripts/sign-release.js caminho\Nyx-Setup-X.Y.Z.exe  grava o .exe.sig, para anexar à release junto do instalador
// Guarde uma cópia da chave privada: sem ela não dá para publicar atualizações que o app aceite.
'use strict';
const crypto = require('crypto'), fs = require('fs'), path = require('path'), os = require('os');
const { message } = (() => { const m = require('module'), o = m._load; m._load = (r, ...a) => r === 'electron' ? { app: {}, net: {} } : o(r, ...a); return require('../src/main/updater'); })();
const dir = path.join(os.homedir(), '.nyx-signing'), file = path.join(dir, 'private.pem');
const arg = process.argv[2];
if (arg === '--gerar') {
  if (fs.existsSync(file)) { console.error('Já existe uma chave em ' + file + '. Não vou sobrescrever.'); process.exit(1); }
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', { publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, privateKey, { mode: 0o600 });
  console.log('Chave privada em ' + file + '. Cole esta pública em PUBLIC_KEY (src/main/updater.js):\n' + publicKey);
} else {
  const version = /Nyx-Setup-(\d+\.\d+\.\d+)\.exe$/.exec(arg || '')?.[1];
  if (!version) { console.error('Uso: node scripts/sign-release.js --gerar | <Nyx-Setup-X.Y.Z.exe>'); process.exit(1); }
  const sha = crypto.createHash('sha256').update(fs.readFileSync(arg)).digest('hex');
  fs.writeFileSync(arg + '.sig', crypto.sign(null, message(version, sha), fs.readFileSync(file, 'utf8')).toString('base64'));
  console.log('ok: ' + arg + '.sig');
}
