// Depois do empacotamento: o Nyx.exe volta a ser o electron.exe original, byte a byte.
// Antivírus com reputação por arquivo (Kaspersky/KSN) conhecem o electron.exe oficial; um executável editado é "desconhecido"
// e, somado ao que o Nyx faz (olhar a inicialização, a segurança), era encerrado como "PDM:Trojan.Win32.Generic".
// O ícone e o nome das janelas vêm do próprio app, então nada muda para quem usa.
const fs = require('fs'), path = require('path');
exports.default = async ctx => {
  if (ctx.electronPlatformName !== 'win32') return;
  const src = path.join(__dirname, '..', 'node_modules', 'electron', 'dist', 'electron.exe');
  const dest = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.exe');
  fs.copyFileSync(src, dest);
  console.log('  • Nyx.exe = electron.exe original (' + fs.statSync(dest).size + ' bytes)');
};
