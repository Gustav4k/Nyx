// "Ouvido" do Nyx: Whisper rodando no próprio PC (nada de áudio sai da máquina). O modelo é baixado uma vez do Hugging Face,
// numa versão fixa, e cada arquivo é conferido pelo SHA-256 antes de ser usado.
const { app, net } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const COMMON = { 'added_tokens.json': '9715fd2243b6f06a5858b5e32950d2853f73dd5bc201aafcf76f5082a2d8acd1', 'merges.txt': '2df2990a395e35e8dfbc7511e08c12d56018d8d04691e0133e5d63b21e154dc6',
  'normalizer.json': 'bf1c507dc8724ca9cf9903640dacfb69dae2f00edee4f21ceba106a7392f26dd', 'preprocessor_config.json': 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d',
  'special_tokens_map.json': 'e67ae3a0aaa99abcd9f187138e12db1f65c16a14761c50ef10eef2c174a7a691', 'tokenizer.json': '27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566',
  'vocab.json': '50d6a919f0a0601d56a04eb583c780d18553aa388254ba3158eb6a00f13e2c1a' };
const MODELS = {
  'whisper-base': { rev: '27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c', sha: { ...COMMON, 'config.json': 'f4d0608f7d918166da7edb3e188de5ef1bfe70d9802e785d271fd88111e9cf4b',
    'generation_config.json': '61070cf8de25b1e9256e8e102ded49d8d24a8369ed36ef84fdf21549e68125a0', 'tokenizer_config.json': '2e036e4dbacfdeb7242c7d4ec4149f4a16e86026048f94d1637e3a8ee9c6a573',
    'onnx/encoder_model_quantized.onnx': '5862993336bf33acd23736071aae2b32261d3b1b2f37780194460d4ef974dd46', 'onnx/decoder_model_merged_quantized.onnx': 'fa3ef9902734ce5ae6f9ef2bdb2ba9a6c4b5785b09f4f420ce036573dc9d090b' } },
  'whisper-small': { rev: '36050c46d777d46dc4b5f43f6d90574fc38f8732', sha: { ...COMMON, 'config.json': '457854d452f17661e197d74aee12b8e74fb75ba30ebfaa7426d0d61ea1e08a18',
    'generation_config.json': 'f538b28220c6a6d6f1af1458d4141cacb4ef4963df3de98a19490440c412ddf0', 'tokenizer_config.json': '2a4c4281cf9f51ac6ccc406fdc711a087afe6530f671fa7b80953edc498275ce',
    'onnx/encoder_model_quantized.onnx': 'a43a83f3c5361cd591cfa7c36f14b43cf7cb22f47a415cc14a8d557be800fa92', 'onnx/decoder_model_merged_quantized.onnx': 'ec07c3cbb64172c39791e26ee870a65ac22b458c36722bfe2776b3dbf741e0c9' } },
};

const dir = id => path.join(app.getPath('userData'), 'models', id);
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const have = id => Object.keys(MODELS[id].sha).every(f => fs.existsSync(path.join(dir(id), f)));

async function files(id, onProgress) {
  const m = MODELS[id]; if (!m) throw new Error('modelo desconhecido');
  const out = {}, names = Object.keys(m.sha);
  let i = 0;
  for (const name of names) {
    const dest = path.join(dir(id), name);
    let buf = fs.existsSync(dest) ? fs.readFileSync(dest) : null;
    if (!buf || sha(buf) !== m.sha[name]) {
      const r = await net.fetch(`https://huggingface.co/onnx-community/${id}/resolve/${m.rev}/${name}`);
      if (!r.ok) throw new Error('download do modelo ' + r.status);
      buf = Buffer.from(await r.arrayBuffer());
      if (sha(buf) !== m.sha[name]) throw new Error('arquivo do modelo diferente do publicado; não vou usar');
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
    }
    out[name] = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    onProgress?.(++i / names.length);
  }
  return { files: out, rev: m.rev, model: 'onnx-community/' + id };
}

const wasm = () => { const b = fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'ort.wasm').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

module.exports = { files, wasm, have, MODELS };
