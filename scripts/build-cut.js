// Gera assets/cut.js (worker do recorte por IA). O onnxruntime-web não é dependência do app, só deste passo:
//   npm install onnxruntime-web@1.31.1 --prefix <pasta>   e depois   set NYX_ORT=<pasta>\node_modules && node scripts/build-cut.js
// (a versão precisa ser a do assets/ort.wasm; o app usa o mesmo .wasm da voz)
const path = require('path');
require('esbuild').buildSync({
  entryPoints: [path.join(__dirname, 'cut-entry.js')], bundle: true, minify: true, format: 'iife', target: 'chrome130',
  outfile: path.join(__dirname, '..', 'assets', 'cut.js'), nodePaths: process.env.NYX_ORT ? [process.env.NYX_ORT] : [], logLevel: 'error',
});
console.log('ok: assets/cut.js');
