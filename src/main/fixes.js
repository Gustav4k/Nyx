// Ajustes que o Nyx faz sozinho (sempre depois de você confirmar na tela). Só ferramentas do próprio Windows: reg, attrib,
// compact, shutdown e winget; nada de PowerShell.
const fs = require('fs'), path = require('path'), os = require('os');
const { execFile } = require('child_process');
const win = require('./win');
const tips = require('../ui/tips.js');

const POLICY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\StorageSense\\Parameters\\StoragePolicy';
// ligado, todo mês (2048 = 30 dias), limpa temporários e a Lixeira com mais de 30 dias; Downloads e OneDrive ficam como estão
const SENSE = { '01': 1, 2048: 30, '04': 1, '08': 1, 256: 30, 32: 0, 512: 0 };
async function storageSense() { for (const [k, v] of Object.entries(SENSE)) await win.regSet(POLICY, k, 'REG_DWORD', String(v)); return true; }

const free = async dir => { const s = await fs.promises.statfs(path.parse(dir).root); return s.bavail * s.bsize; };
const inside = (dir, base) => !!base && (path.resolve(dir).toLowerCase() + path.sep).startsWith(path.resolve(base).toLowerCase() + path.sep);
// pastas que não podem ser comprimidas: raiz do disco, Windows, programas, AppData, a pasta pessoal inteira e o OneDrive
// (no OneDrive, comprimir baixaria da nuvem tudo o que está só lá)
function compressible(dir, env = process.env, home = os.homedir()) {
  if (typeof dir !== 'string' || !path.isAbsolute(dir) || /^\\\\/.test(dir) || /[*?"<>|]/.test(dir)) return false;
  const d = path.resolve(dir);
  if (d === path.parse(d).root || d.toLowerCase() === path.resolve(home).toLowerCase() || inside(home, d)) return false;
  return ![env.SystemRoot, env.ProgramFiles, env['ProgramFiles(x86)'], env.ProgramData, path.join(home, 'AppData'), env.OneDrive].some(b => inside(d, b));
}
// compressão transparente do próprio Windows: os arquivos continuam abrindo normalmente (desfaz com compact /u)
async function compressFolder(dir) {
  if (!compressible(dir) || !fs.statSync(dir).isDirectory()) throw new Error('Essa pasta não dá para comprimir: escolha uma pasta sua, fora do Windows e do OneDrive.');
  const before = await free(dir);
  await win.run('compact', ['/c', '/s:' + path.resolve(dir), '/i', '/q', '/exe:xpress8k'], { timeout: 3600e3 });
  return Math.max(0, (await free(dir)) - before);
}
// desfaz a compressão (a pasta volta a ocupar o tamanho de antes)
async function uncompressFolder(dir) {
  if (!compressible(dir) || !fs.statSync(dir).isDirectory()) throw new Error('pasta inválida');
  await win.run('compact', ['/u', '/s:' + path.resolve(dir), '/i', '/q', '/exe'], { timeout: 3600e3 });
  return true;
}
// OneDrive "somente na nuvem": o Windows só solta o que já foi enviado; o que falta enviar fica no PC
async function oneDriveFree(env = process.env) {
  const dir = env.OneDrive;
  if (!dir || !fs.existsSync(dir)) throw new Error('Não achei o OneDrive neste PC.');
  const before = await free(dir);
  await win.run('attrib', ['+U', '-P', path.join(dir, '*'), '/s', '/d'], { timeout: 600e3 });
  return Math.max(0, (await free(dir)) - before);
}

const restart = () => win.run('shutdown', ['/r', '/t', '60']);
const cancelRestart = () => win.run('shutdown', ['/a']);

// instala pelo winget (repositório oficial, que confere o arquivo) e só o que está na lista das dicas
const INSTALLABLE = new Set([...tips.RAM, ...tips.DISK].map(x => x[3]).filter(a => a.startsWith('install:')).map(a => a.slice(8)).concat('Ollama.Ollama')); // Ollama: assistente de IA sem chave
const WINGET = () => path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WindowsApps', 'winget.exe');
function install(id) {
  if (!INSTALLABLE.has(id)) throw new Error('programa fora da lista');
  if (!fs.existsSync(WINGET())) return Promise.resolve('sem-winget');
  return new Promise((res, rej) => execFile(WINGET(), ['install', '-e', '--id', id, '--source', 'winget', '--silent', '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity'],
    { windowsHide: true, timeout: 900e3, maxBuffer: 16 << 20 }, e => e ? rej(new Error('Não consegui instalar. Use o site oficial do programa.')) : res('ok')));
}
module.exports = { storageSense, compressible, compressFolder, uncompressFolder, oneDriveFree, restart, cancelRestart, install, INSTALLABLE };
