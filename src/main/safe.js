// Conferências do que chega das telas pelo IPC. Sem Electron, para o autoteste cobrir.
const path = require('path'), { pathToFileURL } = require('url');

const okMid = id => typeof id === 'string' && /^[a-z0-9]{4,16}$/.test(id); // nome de arquivo de mascote: nada de pontos ou barras

// a chamada só vale se vier de um arquivo DENTRO da pasta das telas (começo do endereço, não "contém")
function trustedUrl(url, dir) {
  const norm = u => { try { return decodeURIComponent(u).toLowerCase(); } catch { return ''; } }; // Windows não diferencia maiúsculas
  const u = norm(url), base = norm(pathToFileURL(dir + path.sep).href);
  return !!base && u.startsWith(base) && !/\/\.\.?(\/|$)/.test(u.slice(base.length - 1));
}

// data URL de PNG → bytes, conferindo tamanho, assinatura e dimensões (imagem minúscula em bytes e gigante em pixels esgotaria a memória)
const MAX_SIDE = 4096;
function pngFromUrl(u) {
  const bad = () => { throw new Error('imagem inválida'); };
  if (typeof u !== 'string' || u.length > 24e6) bad();
  const m = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(u); if (!m) bad();
  const b = Buffer.from(m[1], 'base64');
  if (b.length < 33 || b.readUInt32BE(0) !== 0x89504e47 || b.readUInt32BE(4) !== 0x0d0a1a0a || b.toString('latin1', 12, 16) !== 'IHDR') bad();
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  if (!w || !h || w > MAX_SIDE || h > MAX_SIDE) bad();
  return b;
}
module.exports = { okMid, trustedUrl, pngFromUrl, MAX_SIDE };
