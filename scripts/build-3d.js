// Gera src/ui/vendor/three.js a partir do pacote npm "three" (rodar depois de atualizar o three).
require('esbuild').buildSync({
  entryPoints: [require('path').join(__dirname, '3d-entry.js')], bundle: true, minify: true, format: 'iife', target: 'chrome130',
  outfile: require('path').join(__dirname, '..', 'src', 'ui', 'vendor', 'three.js'), legalComments: 'inline', logLevel: 'error',
});
console.log('ok: src/ui/vendor/three.js');
