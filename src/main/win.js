// Leituras do Windows sem PowerShell: só ferramentas da própria Microsoft (reg, tasklist, typeperf, taskkill, wevtutil, schtasks)
// e o Node. Scripts do PowerShell vasculhando a inicialização do Windows eram apagados pelo Kaspersky como "trojan".
const { execFile } = require('child_process');
const os = require('os');

// roda um programa e devolve a saída como texto; utf8 = true passa pelo cmd com a página 65001 (acentos certos)
const path = require('path');
// sempre as ferramentas do próprio Windows (System32): no PATH pode haver outras com o mesmo nome (o tar e o whoami do Git, por exemplo)
const SYS32 = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
function run(exe, args, { timeout = 30000, utf8 = false } = {}) {
  if (!/[\\/]/.test(exe)) exe = path.join(SYS32, exe.endsWith('.exe') ? exe : exe + '.exe');
  return new Promise((res, rej) => {
    const cb = (e, out) => { if (e && !(out && out.length)) return rej(e); res(Buffer.isBuffer(out) ? out.toString(utf8 ? 'utf8' : 'latin1') : String(out)); };
    const opt = { windowsHide: true, timeout, maxBuffer: 64 << 20, encoding: 'buffer' };
    if (!utf8) return execFile(exe, args, opt, cb);
    // os argumentos daqui são fixos do Nyx (nada vem do usuário): podem ir numa linha de comando do cmd
    const line = [exe, ...args].map(a => /[\s"&|<>^]/.test(a) ? `"${a}"` : a).join(' ');
    execFile(path.join(SYS32, 'cmd.exe'), [`/d /s /c "chcp 65001>nul & ${line}"`], { ...opt, windowsVerbatimArguments: true }, cb);
  });
}

// reg query → { 'HKEY_…\\chave': { nome: { type, value } } }; binários viram Buffer, DWORD vira número
async function reg(key, sub = false) {
  const out = await run('reg', ['query', key, ...(sub ? ['/s'] : [])], { utf8: true }).catch(() => '');
  const res = {}; let cur = null;
  for (const line of out.split(/\r?\n/)) {
    if (/^HKEY_/.test(line)) { cur = res[line.trim()] = {}; continue; }
    const m = cur && line.match(/^ {4}(.*?) {4}(REG_[A-Z_]+)(?: {4}(.*))?$/);
    if (!m) continue;
    const [, name, type, raw = ''] = m;
    cur[name === '(Padrão)' || name === '(Default)' ? '' : name] = { type, value: type === 'REG_DWORD' || type === 'REG_QWORD' ? parseInt(raw, 16) : type === 'REG_BINARY' ? Buffer.from(raw, 'hex') : raw };
  }
  return res;
}
const regValues = async key => Object.values(await reg(key))[0] || {};
const regSet = (key, name, type, data) => run('reg', ['add', key, '/v', name, '/t', type, '/d', data, '/f']);

// programas abertos: nome, PID, memória e título da janela (tasklist /V; números no formato local "123.456 K")
async function tasks() {
  const out = await run('tasklist', ['/FO', 'CSV', '/NH'], { utf8: true, timeout: 30000 }); // sem /V: os títulos das janelas custavam ~6 s
  const rows = [];
  for (const line of out.split(/\r?\n/)) {
    const c = [...line.matchAll(/"((?:[^"]|"")*)"/g)].map(m => m[1].replace(/""/g, '"'));
    if (c.length < 5) continue;
    const pid = +c[1]; if (!pid) continue;
    rows.push({ name: c[0].replace(/\.exe$/i, ''), id: pid, ws: (+c[4].replace(/\D/g, '') || 0) * 1024, title: '' });
  }
  return rows;
}

// uso de CPU por programa (typeperf, objeto "Processo V2": cada instância já é "nome:PID"). Nomes de contador são traduzidos
// no Windows de cada idioma: acha uma vez qual é o objeto e o contador de "% tempo de processador" neste PC.
let cpuCounter;
async function findCpuCounter() {
  if (cpuCounter !== undefined) return cpuCounter;
  const out = await run('typeperf', ['-q'], { utf8: true, timeout: 30000 }).catch(() => '');
  const lines = out.split(/\r?\n/).map(l => l.trim()).filter(l => /^\\[^\\]+ V2\(\*\)\\%/.test(l));
  cpuCounter = lines.find(l => /processor|processador|procesador|processeur|prozessor|processore/i.test(l) && !/user|usu|privil|utilisateur|benutzer|utente/i.test(l)) || null;
  return cpuCounter;
}
async function cpuByPid() {
  const c = await findCpuCounter(); if (!c) return new Map();
  const out = await run('typeperf', [c, '-sc', '2', '-si', '1'], { utf8: true, timeout: 20000 }).catch(() => '');
  const lines = out.split(/\r?\n/).filter(l => l.startsWith('"'));
  if (lines.length < 2) return new Map();
  const cols = s => [...s.matchAll(/"([^"]*)"/g)].map(m => m[1]);
  const head = cols(lines[0]), last = cols(lines.at(-1)), n = os.cpus().length || 1, map = new Map();
  head.forEach((h, i) => { const m = h.match(/\(([^()]*):(\d+)\)\\[^\\]*$/); if (m && i && +m[2]) map.set(+m[2], Math.round((parseFloat(last[i]) || 0) / n * 10) / 10); });
  return map;
}

// eventos recentes de um log do Windows (só as datas)
async function eventTimes(log, ids, count = 20) {
  const q = `*[System[(${ids.map(i => 'EventID=' + i).join(' or ')})]]`;
  const out = await run('wevtutil', ['qe', log, '/q:' + q, '/c:' + count, '/rd:true', '/f:xml'], { timeout: 30000 }).catch(() => '');
  return [...out.matchAll(/SystemTime=['"]([^'"]+)['"]/g)].map(m => m[1]).filter(t => !isNaN(Date.parse(t)));
}

// tarefas agendadas ligadas (fora as do próprio Windows): nome e o que executam (schtasks, CSV; colunas fixas, textos traduzidos)
async function schedTasks() {
  const out = await run('schtasks', ['/query', '/fo', 'CSV', '/v', '/nh'], { utf8: true, timeout: 60000 }).catch(() => '');
  const seen = new Map();
  for (const line of out.split(/\r?\n/)) {
    const c = [...line.matchAll(/"((?:[^"]|"")*)"/g)].map(m => m[1]);
    if (c.length < 12) continue;
    const name = c[1], cmd = c[8], state = c[11];
    if (!name.startsWith('\\') || /^\\Microsoft\\/i.test(name) || /disabl|desabil|deshabil|désactiv|deaktiv|disattiv/i.test(state) || !cmd || /^(COM handler|Manipulador COM)/i.test(cmd)) continue;
    seen.set(name + '|' + cmd, { name, cmd });
  }
  return [...seen.values()];
}

module.exports = { run, reg, regValues, regSet, tasks, cpuByPid, eventTimes, schedTasks };
