// Cuidado do PC: números ao vivo, desempenho, segurança, antivírus, espaço em disco, limpeza e as ideias do próprio Nyx.
// Regra: ler é livre; qualquer mudança só acontece por uma ação que a tela confirmou com você (e a permissão estiver ligada).
const os = require('os'), fs = require('fs'), path = require('path');
const { Worker } = require('worker_threads');
const { spawn } = require('child_process');
const win = require('./win');

// ---------- números ao vivo ----------
let prevCpu = os.cpus().map(c => c.times);
function stats() {
  const now = os.cpus().map(c => c.times);
  let idle = 0, total = 0;
  now.forEach((t, i) => {
    const p = prevCpu[i] || t;
    const tt = (t.user - p.user) + (t.nice - p.nice) + (t.sys - p.sys) + (t.irq - p.irq) + (t.idle - p.idle);
    idle += t.idle - p.idle; total += tt;
  });
  prevCpu = now;
  const mem = os.totalmem(), free = os.freemem();
  return { cpu: total ? Math.round(100 * (1 - idle / total)) : 0, ram: Math.round(100 * (1 - free / mem)), ramUsed: mem - free, ramTotal: mem, uptime: os.uptime() };
}

// discos com letra (C:, D:…): espaço total e livre direto do sistema de arquivos
async function drives() {
  const out = [];
  for (const l of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {
    try { const f = await fs.promises.statfs(l + ':\\'); const size = f.blocks * f.bsize; if (size > 1e9) out.push({ id: l + ':', label: '', size, free: f.bavail * f.bsize }); } catch {}
  }
  return out;
}

// ---------- trabalhador de disco ----------
const WORKER = path.join(__dirname, 'diskworker.js').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
// uma tarefa de disco por vez, em fila (antes a 2ª era recusada: limpar durante um mapeamento não fazia nada)
let running = null, queue = Promise.resolve(), pending = 0;
function work(job, onProgress) {
  pending++;
  const p = queue.then(() => runJob(job, onProgress)).finally(() => { pending--; });
  queue = p.catch(() => {});
  return p;
}
function runJob(job, onProgress) {
  return new Promise((res, rej) => {
    const w = new Worker(WORKER, { workerData: job });
    running = w;
    w.on('message', m => { if (m.type === 'progress') onProgress?.(m); else if (m.type === 'done') res(m.result); else if (m.type === 'error') rej(new Error(m.error)); });
    w.on('error', rej);
    w.on('exit', code => { running = null; if (code) rej(new Error('análise interrompida')); });
  });
}
const cancelWork = () => { running?.terminate(); running = null; };
const workBusy = () => pending > 0;

// ---------- lixo conhecido ----------
const L = process.env.LOCALAPPDATA || '', R = process.env.APPDATA || '', W = process.env.SystemRoot || 'C:\\Windows', HOME = os.homedir();
const ls = p => { try { return fs.readdirSync(p, { withFileTypes: true }); } catch { return []; } };
function browserCaches() {
  const roots = ['Google\\Chrome', 'Microsoft\\Edge', 'BraveSoftware\\Brave-Browser', 'Vivaldi', 'Chromium'].map(b => path.join(L, b, 'User Data'));
  roots.push(path.join(R, 'Opera Software', 'Opera Stable'), path.join(R, 'Opera Software', 'Opera GX Stable'));
  const out = [];
  for (const r of roots) {
    const profiles = ls(r).filter(e => e.isDirectory() && /^(Default|Profile \d+|Guest Profile)$/.test(e.name)).map(e => path.join(r, e.name));
    if (/Opera/.test(r)) profiles.push(r);
    for (const p of profiles) for (const c of ['Cache', 'Code Cache', 'GPUCache', 'DawnGraphiteCache', 'DawnWebGPUCache']) { const d = path.join(p, c); if (fs.existsSync(d)) out.push(d); }
  }
  const ff = path.join(L, 'Mozilla', 'Firefox', 'Profiles');
  for (const e of ls(ff)) if (e.isDirectory()) { const d = path.join(ff, e.name, 'cache2'); if (fs.existsSync(d)) out.push(d); }
  return out;
}
function oldInstallers() {
  const dl = path.join(HOME, 'Downloads'), cut = Date.now() - 30 * 86400000;
  return ls(dl).filter(e => e.isFile() && /\.(exe|msi|msix|appx)$/i.test(e.name)).map(e => path.join(dl, e.name))
    .filter(p => { try { return fs.statSync(p).mtimeMs < cut; } catch { return false; } });
}
function junkGroups() {
  const ex = a => a.filter(p => p && fs.existsSync(p));
  return [
    { id: 'temp', name: 'Arquivos temporários', desc: 'Sobras de instalações e programas na sua pasta Temp (só o que está parado há mais de 1 dia).', paths: ex([os.tmpdir()]), minAge: 86400000 },
    { id: 'browser', name: 'Cache dos navegadores', desc: 'Imagens e scripts guardados; os sites só carregam um pouco mais devagar na 1ª vez.', paths: ex(browserCaches()) },
    { id: 'crash', name: 'Relatórios de erro', desc: 'Dumps de travamento e relatórios antigos do Windows.', paths: ex([path.join(L, 'CrashDumps'), path.join(L, 'Microsoft', 'Windows', 'WER', 'ReportArchive'), path.join(L, 'Microsoft', 'Windows', 'WER', 'ReportQueue')]) },
    { id: 'dev', name: 'Caches de programação', desc: 'npm, pip, yarn e afins: baixam de novo quando precisar.', paths: ex([path.join(L, 'npm-cache'), path.join(R, 'npm-cache'), path.join(L, 'pip', 'Cache'), path.join(L, 'Yarn', 'Cache'), path.join(L, 'pnpm-cache')]) },
    { id: 'wintemp', name: 'Temporários do Windows', desc: 'C:\\Windows\\Temp (parte pode exigir administrador).', paths: ex([path.join(W, 'Temp')]), minAge: 86400000 },
    { id: 'installers', name: 'Instaladores velhos em Downloads', desc: '.exe/.msi com mais de 30 dias. Vão para a Lixeira (dá para recuperar).', paths: [], files: oldInstallers(), trash: true },
    { id: 'recycle', name: 'Lixeira', desc: 'Esvaziar apaga de vez o que está lá.', paths: ex(recycleDirs()) },
  ];
}
// lixeira do usuário: X:\$Recycle.Bin\<SID> em cada disco (o SID vem do whoami, lido na partida)
let SID = '';
win.run('whoami', ['/user', '/fo', 'csv', '/nh']).then(o => { SID = (o.match(/S-1-5-[\d-]+/) || [''])[0]; }).catch(() => {});
const recycleDirs = () => SID ? 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => l + ':\\$Recycle.Bin\\' + SID).filter(p => fs.existsSync(p)) : [];

async function junkScan(onProgress) {
  const groups = junkGroups();
  const sized = await work({ op: 'sizes', groups: groups.filter(g => !g.special) }, onProgress);
  return groups.map(g => {
    const s = sized.find(x => x.id === g.id) || { bytes: 0, count: 0 };
    return { id: g.id, name: g.name, desc: g.desc, bytes: s.bytes || 0, count: s.count || 0, paths: g.paths.length + (g.files?.length || 0), trash: !!g.trash, permanent: !g.trash };
  });
}

async function junkClean(ids, onProgress, trashItem) {
  const groups = junkGroups().filter(g => ids.includes(g.id));
  const out = [];
  for (const g of groups.filter(g => g.trash)) {
    let freed = 0;
    for (const f of g.files) { try { const sz = fs.statSync(f).size; await trashItem(f); freed += sz; } catch {} }
    out.push({ id: g.id, freed });
  }
  const plain = groups.filter(g => !g.trash && !g.special);
  if (plain.length) out.push(...await work({ op: 'clean', groups: plain }, onProgress));
  return out;
}

// ---------- desempenho ----------
const RUN_KEYS = [['HKCU', 'Run', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'], ['HKLM', 'Run', 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'], ['HKLM', 'Run32', 'HKLM\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run']];
const APPROVED = (root, sub) => root + '\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\' + sub;
// desligado no Gerenciador de Tarefas = 1º byte ímpar no StartupApproved
const isOn = (appr, name) => { const v = appr[name]?.value; return !(Buffer.isBuffer(v) && v.length && v[0] % 2 === 1); };
async function startItems() {
  const start = [];
  for (const [root, sub, key] of RUN_KEYS) {
    const [vals, appr] = await Promise.all([win.regValues(key), win.regValues(APPROVED(root, sub))]);
    for (const [name, v] of Object.entries(vals)) if (name) start.push({ name, cmd: String(v.value), root, sub, on: isOn(appr, name) });
  }
  const folders = [['HKCU', path.join(R, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup')], ['HKLM', path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup')]];
  for (const [root, dir] of folders) {
    const appr = await win.regValues(APPROVED(root, 'StartupFolder'));
    for (const e of ls(dir)) if (e.isFile() && e.name.toLowerCase() !== 'desktop.ini') start.push({ name: e.name, cmd: path.join(dir, e.name), root, sub: 'StartupFolder', on: isOn(appr, e.name) });
  }
  return start;
}

const PLANS = { high: '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c', balanced: '381b4222-f694-41f0-9685-ff5bb260df2e', saver: 'a1841308-3541-4fab-bc81-f71556f20b4a', ultimate: 'e9a42b02-d5df-448d-aa00-03f14749eb61' };
async function perfReport() {
  const [plan, start, procs, cpu, drv] = await Promise.all([win.run('powercfg', ['/getactivescheme'], { utf8: true }).catch(() => ''), startItems(), win.tasks(), win.cpuByPid(), drives()]);
  if (!procs.length) throw new Error('não consegui ler o desempenho');
  const c = os.cpus();
  const r = { os: os.version() + ' ' + os.release(), boot: new Date(Date.now() - os.uptime() * 1000).toISOString(), ram: os.totalmem(), cpuName: (c[0]?.model || '').trim(), cores: null, threads: c.length,
    plan, start, disks: drv.map(d => ({ name: d.id, size: d.size })), procs: procs.map(p => ({ ...p, cpu: cpu.get(p.id) || 0 })) };
  const guid = (String(r.plan).match(/[0-9a-f]{8}-[0-9a-f-]{27}/i) || [''])[0].toLowerCase();
  r.planId = Object.keys(PLANS).find(k => PLANS[k] === guid) || 'custom';
  r.planName = (String(r.plan).match(/\(([^)]+)\)/) || [, 'Personalizado'])[1];
  // agrupa processos com o mesmo nome (o Chrome abre dezenas)
  const g = new Map();
  for (const p of r.procs || []) {
    const k = p.name.toLowerCase(), x = g.get(k) || { name: p.name, ids: [], ws: 0, cpu: 0, title: '' };
    x.ids.push(p.id); x.ws += p.ws; x.cpu += p.cpu; if (p.title && !x.title) x.title = p.title; g.set(k, x);
  }
  r.groups = [...g.values()].map(x => ({ ...x, cpu: Math.round(x.cpu * 10) / 10, protected: PROTECTED.test(x.name) })).sort((a, b) => b.ws - a.ws).slice(0, 40);
  delete r.procs;
  r.start = (Array.isArray(r.start) ? r.start : r.start ? [r.start] : []).map((s, i) => ({ ...s, key: i }));
  r.disks = Array.isArray(r.disks) ? r.disks : r.disks ? [r.disks] : [];
  lastStart = r.start;
  return r;
}

const PROTECTED = /^(system|idle|registry|smss|csrss|wininit|winlogon|services|lsass|lsaiso|svchost|dwm|explorer|fontdrvhost|memory compression|sihost|ctfmon|msmpeng|nissrv|securityhealthservice|avp|avpui|kavfs|spoolsv|audiodg|searchindexer|runtimebroker|taskhostw|conhost|nyx|electron)$/i;
async function killProcs(ids, name) {
  if (PROTECTED.test(name)) throw new Error(name + ' é parte do sistema ou do antivírus: não vou encerrar.');
  const list = (Array.isArray(ids) ? ids : []).map(Number).filter(n => Number.isInteger(n) && n > 4 && n !== process.pid);
  if (!list.length) throw new Error('nada para encerrar');
  // confere de novo que os PIDs ainda são desse programa (PIDs podem ser reaproveitados)
  const live = new Map((await win.tasks()).map(t => [t.id, t.name]));
  let ok = 0;
  for (const id of list) if (live.get(id)?.toLowerCase() === String(name).toLowerCase()) { try { await win.run('taskkill', ['/PID', String(id), '/F']); ok++; } catch {} }
  return ok;
}

// mesmo mecanismo do Gerenciador de Tarefas (StartupApproved): reversível, não apaga nada
function approve(sub, name, on) {
  const v = Buffer.alloc(12); v[0] = on ? 2 : 3;
  if (!on) v.writeBigUInt64LE(BigInt(Date.now()) * 10000n + 116444736000000000n, 4); // quando foi desligado (FILETIME), como faz o Windows
  return win.regSet(APPROVED('HKCU', sub), name, 'REG_BINARY', v.toString('hex'));
}

// Atalhos e programas da área de trabalho que o usuário pode mandar abrir com o Windows (uma cópia do atalho na pasta Inicializar)
const STARTUP_DIR = () => path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup');
const DESK_EXT = /\.(lnk|url|exe|appref-ms)$/i;
async function desktopApps(dirs) {
  const seen = new Set(), apps = [];
  for (const d of dirs) { let names = []; try { names = fs.readdirSync(d); } catch {} for (const n of names) if (DESK_EXT.test(n) && !seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); apps.push({ file: path.join(d, n), name: n.replace(DESK_EXT, '') }); } }
  const appr = await win.regValues(APPROVED('HKCU', 'StartupFolder')).catch(() => ({}));
  const off = new Set(Object.keys(appr).filter(n => !isOn(appr, n)).map(n => n.toLowerCase()));
  return apps.map(a => { const n = path.basename(a.file).toLowerCase(); return { ...a, on: fs.existsSync(path.join(STARTUP_DIR(), path.basename(a.file))) && !off.has(n) }; }).sort((a, b) => a.name.localeCompare(b.name));
}
async function setDesktopStartup(dirs, file, on) {
  const a = (await desktopApps(dirs)).find(x => x.file === file); // só o que está mesmo na área de trabalho
  if (!a) throw new Error('atalho não encontrado; atualize a lista');
  const name = path.basename(file), dest = path.join(STARTUP_DIR(), name);
  if (on && !fs.existsSync(dest)) { fs.mkdirSync(STARTUP_DIR(), { recursive: true }); fs.copyFileSync(file, dest, fs.constants.COPYFILE_EXCL); }
  if (fs.existsSync(dest)) await approve('StartupFolder', name, on); // desligar só marca como desativado, igual ao Gerenciador de Tarefas
  return { ok: true };
}

let lastStart = [];
async function setStartup(key, on) {
  const s = lastStart.find(x => x.key === key);
  if (!s) throw new Error('item não encontrado; atualize a lista');
  if (s.root === 'HKLM') return { admin: true }; // precisa de administrador: a tela oferece abrir o Gerenciador de Tarefas
  const sub = s.sub === 'StartupFolder' ? 'StartupFolder' : 'Run';
  await approve(sub, s.name, on);
  s.on = !!on;
  return { ok: true, name: s.name, sub };
}

const setPlan = id => {
  if (!PLANS[id]) throw new Error('plano desconhecido');
  return new Promise((res, rej) => spawn('powercfg', ['/setactive', PLANS[id]], { windowsHide: true }).on('exit', c => c ? rej(new Error('Este plano não existe no seu PC.')) : res(true)));
};

// ---------- segurança ----------
const BAD_DIR = /\\(Temp|Downloads|Public)\\|\\AppData\\Local\\Temp\\/i;
const LOLBIN = /(powershell|pwsh|wscript|cscript|mshta|rundll32|regsvr32)[^|]*(-enc|-e |-w hidden|-windowstyle hidden|http|javascript:|vbscript:|frombase64)/i;
const exeOf = c => { const m = String(c).match(/^\s*"([^"]+)"/); const e = m ? m[1] : String(c).trim().split(/\s+/)[0]; return e.replace(/%([^%]+)%/g, (x, v) => process.env[v] ?? x); };
function whyOf(cmd, checkFile) {
  const why = [];
  if (BAD_DIR.test(cmd)) why.push('roda de uma pasta temporária/Downloads');
  if (LOLBIN.test(cmd)) why.push('usa um interpretador de scripts de um jeito comum em vírus');
  const e = exeOf(cmd);
  if (checkFile && cmd && /\\/.test(e) && !fs.existsSync(e)) why.push('aponta para um arquivo que não existe mais');
  return why;
}
// detecções do antivírus do Windows (Defender): só as datas, do registro de eventos, para saber se apareceu vírus novo
const threatTimes = () => win.eventTimes('Microsoft-Windows-Windows Defender/Operational', [1006, 1116]);
async function securityReport() {
  const POL = 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\SharedAccess\\Parameters\\FirewallPolicy\\';
  const [avk, fwD, fwP, fwU, sys, ts, upd, tasks] = await Promise.all([
    win.reg('HKLM\\SOFTWARE\\Microsoft\\Security Center\\Provider\\Av', true),
    win.regValues(POL + 'DomainProfile'), win.regValues(POL + 'StandardProfile'), win.regValues(POL + 'PublicProfile'),
    win.regValues('HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\System'),
    win.regValues('HKLM\\System\\CurrentControlSet\\Control\\Terminal Server'),
    win.eventTimes('System', [19], 1), win.schedTasks()]);
  // estado do produto (mesmo número que a Central de Segurança dá ao WMI): 0x1000 = ligado, 0x10 = definições velhas
  const av = Object.values(avk).filter(v => v.DISPLAYNAME).map(v => ({ name: v.DISPLAYNAME.value, on: !!(v.STATE?.value & 0x1000), updated: !(v.STATE?.value & 0x10), exe: v.PRODUCTEXE?.value || '' }));
  const firewall = [['Domain', fwD], ['Private', fwP], ['Public', fwU]].filter(([, v]) => v.EnableFirewall).map(([name, v]) => ({ name, on: v.EnableFirewall.value === 1 }));
  let hosts = []; try { hosts = fs.readFileSync(path.join(W, 'System32', 'drivers', 'etc', 'hosts'), 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#')); } catch {}
  const suspicious = [];
  for (const key of [...RUN_KEYS.map(k => k[2]), 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce'])
    for (const [name, v] of Object.entries(await win.regValues(key))) { const why = whyOf(String(v.value), true); if (name && why.length) suspicious.push({ kind: 'Inicialização', name, cmd: String(v.value), why: why.join('; ') }); }
  for (const t of tasks) { const why = whyOf(t.cmd, false); if (why.length) suspicious.push({ kind: 'Tarefa agendada', name: t.name, cmd: t.cmd, why: why.join('; ') }); }
  return { av, firewall, uac: sys.EnableLUA?.value ?? null, rdpOpen: ts.fDenyTSConnections?.value === 0, lastUpdate: upd[0] || null, hosts, suspicious, engine: avEngine()?.name || null };
}

// ---------- antivírus (usa o que o seu PC já tem: Kaspersky ou Microsoft Defender) ----------
function avEngine() {
  for (const base of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]) {
    if (!base) continue;
    const kl = path.join(base, 'Kaspersky Lab');
    for (const e of ls(kl)) { const exe = path.join(kl, e.name, 'avp.com'); if (fs.existsSync(exe)) return { kind: 'kaspersky', name: e.name, exe, ui: path.join(kl, e.name, 'avpui.exe') }; }
  }
  const md = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Windows Defender', 'MpCmdRun.exe');
  if (fs.existsSync(md)) return { kind: 'defender', name: 'Microsoft Defender', exe: md };
  return null;
}

let scanProc = null;
function virusScan(kind, folder, onProgress) {
  const eng = avEngine();
  if (!eng) return Promise.reject(new Error('Nenhum antivírus com linha de comando foi encontrado.'));
  if (scanProc) return Promise.reject(new Error('Já tem uma varredura em andamento.'));
  const quick = [path.join(HOME, 'Downloads'), path.join(HOME, 'Desktop'), os.tmpdir(), R].filter(p => fs.existsSync(p));
  let args;
  if (eng.kind === 'kaspersky') {
    args = kind === 'full' ? ['SCAN', '/ALL', '/i0'] : kind === 'folder' ? ['SCAN', folder, '/i0'] : ['SCAN', '/MEMORY', '/STARTUP', ...quick, '/i0'];
  } else {
    args = kind === 'full' ? ['-Scan', '-ScanType', '2'] : kind === 'folder' ? ['-Scan', '-ScanType', '3', '-File', folder] : ['-Scan', '-ScanType', '1'];
  }
  return new Promise((res, rej) => {
    const p = spawn(eng.exe, args, { windowsHide: true });
    scanProc = p;
    const found = [], t0 = Date.now(); let buf = '', objects = 0, pct = 0, last = '';
    const onData = d => {
      buf += d.toString('latin1');
      let i;
      while ((i = buf.search(/[\r\n]/)) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        const pm = line.match(/Progress\s+(\d+)%/); if (pm) pct = +pm[1];
        const cols = line.split('\t');
        if (eng.kind === 'kaspersky' && cols.length >= 3 && /^\d{4}-\d\d-\d\d/.test(cols[0]) && /[\\/]/.test(cols[1])) {
          objects++; last = cols[1];
          if (/detected|suspicion|infected|threat|danger/i.test(cols[2])) found.push({ path: cols[1], threat: cols.slice(3).join(' ').trim() || cols[2], status: cols[2] });
        }
        if (eng.kind === 'defender' && /Threat\s*:|found/i.test(line) && !/no threats/i.test(line)) found.push({ path: '', threat: line.trim(), status: 'detected' });
        onProgress({ pct, objects, last, found: found.length, secs: Math.round((Date.now() - t0) / 1000) });
      }
    };
    p.stdout.on('data', onData); p.stderr.on('data', onData);
    p.on('error', e => { scanProc = null; rej(e); });
    p.on('exit', code => {
      scanProc = null;
      if (code === null) return rej(new Error('varredura cancelada'));
      res({ engine: eng.name, kind, found, objects, secs: Math.round((Date.now() - t0) / 1000), code });
    });
  });
}
const cancelScan = () => { try { scanProc?.kill(); } catch {} scanProc = null; };
function disinfect(paths) { // só com Kaspersky: desinfeta e, se não der, apaga (o próprio antivírus faz backup/quarentena)
  const eng = avEngine();
  if (eng?.kind !== 'kaspersky') return Promise.reject(new Error('Abra o seu antivírus para tratar as ameaças.'));
  const list = paths.filter(p => typeof p === 'string' && fs.existsSync(p));
  if (!list.length) return Promise.resolve({ code: 0 });
  return new Promise(res => spawn(eng.exe, ['SCAN', ...list, '/i2'], { windowsHide: true }).on('exit', code => res({ code })));
}

// ---------- ideias do Nyx: olha tudo e sugere o que fazer ----------
function insights({ st, drv, perf, sec, junk }) {
  const tips = [];
  const add = (level, title, detail, action) => tips.push({ level, title, detail, action });
  for (const d of drv || []) {
    const pct = d.size ? d.free / d.size : 1;
    if (pct < 0.1) add('bad', `Disco ${d.id} quase cheio`, `Só ${(pct * 100).toFixed(0)}% livre. O Windows fica lento e atualizações falham abaixo de 10%.`, { go: 'space' });
    else if (pct < 0.2) add('warn', `Disco ${d.id} com pouco espaço`, `${(pct * 100).toFixed(0)}% livre. Vale uma limpeza.`, { go: 'space' });
  }
  if (st && st.uptime > 7 * 86400) add('warn', 'PC ligado há ' + Math.floor(st.uptime / 86400) + ' dias', 'Reiniciar libera memória presa e conclui atualizações pendentes.');
  if (st && st.ram > 85) add('warn', 'Memória quase toda em uso', `${st.ram}% da RAM ocupada. Veja quem está usando em Desempenho.`, { go: 'perf' });
  if (perf) {
    const on = perf.start.filter(s => s.on).length;
    if (on > 8) add('warn', on + ' programas abrem com o Windows', 'Desligar os que você não usa logo de cara deixa a inicialização mais rápida.', { go: 'perf' });
    if (perf.planId === 'saver') add('info', 'Plano de energia em economia', 'O processador fica mais lento para gastar menos energia.', { act: 'plan:balanced', label: 'Usar equilibrado' });
    if (perf.disks.some(d => /HDD/i.test(d.media))) add('info', 'Você tem um disco HDD', 'Trocar o disco do sistema por um SSD é o maior ganho de velocidade possível.');
    if (perf.disks.some(d => d.health && !/Healthy|Saud/i.test(d.health))) add('bad', 'Um disco relata problema de saúde', 'Faça backup dos arquivos importantes o quanto antes.');
  }
  if (sec) {
    if (!sec.av.some(a => a.on)) add('bad', 'Nenhum antivírus ativo', 'Ligue a proteção em tempo real do seu antivírus.');
    if (sec.av.some(a => a.on && !a.updated)) add('warn', 'Antivírus desatualizado', 'As definições de vírus estão antigas.');
    if (sec.firewall.some(f => !f.on)) add('bad', 'Firewall desligado em algum perfil', sec.firewall.filter(f => !f.on).map(f => f.name).join(', '));
    if (sec.uac === 0) add('bad', 'Controle de Conta de Usuário desligado', 'Qualquer programa consegue virar administrador sem perguntar.');
    if (sec.rdpOpen) add('warn', 'Área de Trabalho Remota ligada', 'Se você não usa, desligue: é uma porta de entrada comum.');
    if (sec.lastUpdate && Date.now() - Date.parse(sec.lastUpdate) > 45 * 86400000) add('warn', 'Windows sem atualizar há mais de 45 dias', 'Abra o Windows Update.', { open: 'ms-settings:windowsupdate', label: 'Abrir Windows Update' });
    if (sec.suspicious.length) add('bad', sec.suspicious.length + ' item(ns) suspeito(s) iniciando sozinho(s)', 'Veja em Segurança e decida o que fazer.', { go: 'security' });
  }
  if (junk) {
    const total = junk.reduce((n, j) => n + (j.id === 'installers' ? 0 : j.bytes), 0);
    if (total > 2 * 1073741824) add('info', 'Dá para liberar ' + (total / 1073741824).toFixed(1) + ' GB de lixo', 'Temporários, caches e lixeira.', { go: 'space' });
  }
  return tips;
}
function score({ st, drv, sec, tips }) {
  let s = 100;
  for (const t of tips || []) s -= t.level === 'bad' ? 14 : t.level === 'warn' ? 6 : 2;
  if (st) s -= Math.max(0, st.ram - 80) / 2;
  return Math.max(5, Math.min(100, Math.round(s)));
}

module.exports = { threatTimes, stats, drives, work, cancelWork, workBusy, junkScan, junkClean, perfReport, killProcs, approve, setStartup, desktopApps, setDesktopStartup, setPlan, securityReport, virusScan, cancelScan, disinfect, avEngine, insights, score, PLANS };
