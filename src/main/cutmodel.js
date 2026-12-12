// Modelo do recorte por IA: U²-Net pequeno (u2netp, licença Apache-2.0), distribuído junto com o Nyx e conferido pelo SHA-256
// antes de ir para a tela. Roda no próprio PC; nenhuma imagem sai da máquina.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const FILE = path.join(__dirname, '..', '..', 'assets', 'u2netp.onnx');
const SHA = '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8';

function model() {
  const b = fs.readFileSync(FILE);
  if (crypto.createHash('sha256').update(b).digest('hex') !== SHA) throw new Error('o modelo de recorte está diferente do original; não vou usar');
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
}
module.exports = { model, SHA, FILE };
