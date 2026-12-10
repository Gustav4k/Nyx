// Roda scripts do PowerShell sem shell intermediário. Cada script vira um arquivo .ps1 legível na pasta do Nyx e roda com -File:
// nada de -EncodedCommand (texto em base64 escondido é o que malware faz, e antivírus como o Kaspersky bloqueiam).
// Parâmetros vão como JSON numa variável de ambiente, lidos pelo próprio script (nada do usuário é interpolado no código).
const { execFile, spawn } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');

const PS = 'powershell.exe';
const PRE = "$ErrorActionPreference='SilentlyContinue';[Console]::OutputEncoding=[Text.Encoding]::UTF8;$P=$env:NYX_ARGS|ConvertFrom-Json;\n";
const dir = () => { let d; try { d = path.join(require('electron').app.getPath('userData'), 'scripts'); } catch { d = path.join(os.tmpdir(), 'nyx-scripts'); } fs.mkdirSync(d, { recursive: true }); return d; };
// mesmo texto = mesmo arquivo; reescreve sempre para ninguém trocar o conteúdo entre uma execução e outra
function file(script) {
  const body = '﻿' + PRE + script; // BOM: o PowerShell 5 lê o arquivo como UTF-8 (acentos nos textos)
  const f = path.join(dir(), 'nyx-' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 12) + '.ps1');
  fs.writeFileSync(f, body);
  return f;
}
// "Bypass" vale só para este processo: o Windows vem com scripts desligados por padrão e o arquivo é do próprio Nyx
const argv = f => ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f];

function ps(script, args = {}, timeout = 60000) {
  return new Promise((res, rej) => execFile(PS, argv(file(script)),
    { windowsHide: true, timeout, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, NYX_ARGS: JSON.stringify(args) } },
    (err, out) => {
      if (err && !out) return rej(err);
      const s = String(out).trim();
      if (!s) return res(null);
      try { res(JSON.parse(s)); } catch { res(s); }
    }));
}

// Script que recebe um texto sensível pela entrada padrão (não fica em linha de comando nem em variável de ambiente)
function psInput(script, input, args = {}, timeout = 20000) {
  return new Promise((res, rej) => {
    const p = execFile(PS, argv(file(script)), { windowsHide: true, timeout, env: { ...process.env, NYX_ARGS: JSON.stringify(args) } },
      (err, out) => { if (err && !out) return rej(err); res(String(out).trim()); });
    p.stdin.end(String(input));
  });
}

// Processo que fica ligado (sensores): devolve linhas JSON por onLine e aceita comandos por write().
function psLive(script, onLine, args = {}) {
  const p = spawn(PS, argv(file(script)), { windowsHide: true, env: { ...process.env, NYX_ARGS: JSON.stringify(args) } });
  let buf = '';
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', d => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line) try { onLine(JSON.parse(line)); } catch {}
    }
  });
  p.on('error', () => {});
  return { proc: p, write: s => { try { p.stdin.write(s + '\n'); } catch {} }, kill: () => { try { p.kill(); } catch {} } };
}

module.exports = { ps, psLive, psInput };
