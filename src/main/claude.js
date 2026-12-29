// Ponte com o Claude Code: o Nyx roda `claude -p` (modo sem tela) com o seu login, lê o fluxo em JSON e repassa à interface.
// O pedido vai pela entrada padrão (nunca pela linha de comando) e nada passa por um shell.
const { spawn, execFile } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');

let exeCache = null;
function findClaude() {
  if (exeCache && fs.existsSync(exeCache.cmd)) return exeCache;
  const home = os.homedir(), ad = process.env.APPDATA || '';
  const exes = [path.join(home, '.local', 'bin', 'claude.exe'), path.join(process.env.LOCALAPPDATA || '', 'Programs', 'claude', 'claude.exe')];
  for (const e of exes) if (fs.existsSync(e)) return (exeCache = { cmd: e, pre: [] });
  const cli = path.join(ad, 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js');
  if (fs.existsSync(cli)) return (exeCache = { cmd: 'node', pre: [cli] });
  for (const dir of (process.env.PATH || '').split(';')) {
    const e = path.join(dir, 'claude.exe');
    if (dir && fs.existsSync(e)) return (exeCache = { cmd: e, pre: [] });
  }
  return null;
}

// Quando o Nyx é aberto de dentro de outra sessão do Claude, herda variáveis dela que quebram o login; remove só essas.
function cleanEnv() {
  const env = { ...process.env };
  const nested = !!env.CLAUDE_CODE_ENTRYPOINT || !!env.CLAUDECODE;
  for (const k of Object.keys(env)) if (/^(CLAUDECODE|CLAUDE_CODE_|CLAUDE_AGENT_SDK|CLAUDE_PID|CLAUDE_EFFORT|CLAUDE_PLUGIN|CLAUDE_PREVIEW)/.test(k)) delete env[k];
  if (nested) { delete env.ANTHROPIC_BASE_URL; delete env.ANTHROPIC_AUTH_TOKEN; }
  return env;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MODEL = /^[a-z0-9.\-[\]]{1,60}$/i;
const MODES = ['auto', 'acceptEdits', 'plan', 'bypassPermissions', 'default'];

function brief(name, input) { // resumo curto de uma ferramenta usada, para mostrar na conversa
  const i = input || {};
  const s = i.command || i.file_path || i.path || i.pattern || i.url || i.query || i.description || i.prompt || '';
  return String(s).replace(/\s+/g, ' ').slice(0, 140);
}

function quietSettings() {
  let plugins = {};
  try { plugins = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude', 'settings.json'), 'utf8')).enabledPlugins || {}; } catch {}
  return JSON.stringify({ disableAllHooks: true, enabledPlugins: Object.fromEntries(Object.keys(plugins).map(k => [k, false])) });
}

// onEvent recebe: init {session, mcp, model} · delta {text} · tool {name, detail} · done {text, session, cost, error, denials}
// Tarefas do Nyx (criar PDF, PPTX, imagem…): estes programas rodam sem passar pelo classificador do modo auto, que somava segundos a cada passo
const RUNNERS = ['python', 'py', 'pip', 'node', 'npm', 'npx', 'ffmpeg', 'ffprobe', 'magick'];
const TASK_ALLOW = ['Read', 'Glob', 'Grep', 'TodoWrite', ...RUNNERS.flatMap(r => [`Bash(${r}:*)`, `PowerShell(${r}:*)`])];
// Ferramentas de uma tarefa. Sem a permissão "rodar programas" os comandos são NEGADOS (vale até no modo auto, que aprovaria sozinho).
const EXEC_TOOLS = 'Bash,PowerShell,Monitor,Agent,Task';
function toolArgs(task) {
  const allow = task.trusted && task.programs ? TASK_ALLOW : TASK_ALLOW.slice(0, 4);
  return ['--allowedTools', allow.join(','), ...(task.programs ? [] : ['--disallowedTools', EXEC_TOOLS])];
}
function run({ prompt, cwd, mode, model, resume, system, fast, task, effort, dirs, image, onEvent }) {
  const exe = findClaude();
  if (!exe) throw new Error('Não achei o Claude Code neste PC. Instale com: irm https://claude.ai/install.ps1 | iex');
  const args = [...exe.pre, '-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
    '--permission-mode', fast ? 'default' : MODES.includes(mode) ? mode : 'auto']; // sem ferramentas não há o que aprovar; o modo auto chegou a levar minutos para responder
  if (resume && UUID.test(resume)) args.push('--resume', resume);
  if (model && MODEL.test(model)) args.push('--model', model);
  // conversa rápida do Nyx: pensa pouco, sem servidores MCP, sem ferramentas e sem os plugins/hooks do usuário
  // (eles somavam segundos e mudavam o jeito de responder); tarefas na aba Claude Code usam tudo
  if (fast) args.push('--effort', effort || 'low', '--strict-mcp-config', '--exclude-dynamic-system-prompt-sections', '--tools', '', '--settings', quietSettings());
  // tarefa: pensa pouco, sem hooks/plugins; conectores só quando o pedido precisa deles; programas liberados só sem conteúdo de fora (anexos/web)
  if (task) {
    args.push('--effort', effort || 'low', '--settings', quietSettings(), '--disable-slash-commands'); // sem skills: as receitas do Nyx já bastam e consultar skill custava minutos
    if (!task.mcp) args.push('--strict-mcp-config');
    args.push(...toolArgs(task));
  }
  if (effort && !fast && !task) args.push('--effort', effort);
  for (const d of dirs || []) if (fs.existsSync(d)) args.push('--add-dir', d); // pastas dos anexos: o Claude Code pode ler fora da pasta de trabalho
  if (system) args.push('--append-system-prompt', system);
  if (image) args.push('--input-format', 'stream-json'); // imagem (PNG em memória) vai junto do texto para o modelo ver
  const dir = cwd && fs.existsSync(cwd) ? cwd : os.homedir();
  const child = spawn(exe.cmd, args, { cwd: dir, env: cleanEnv(), windowsHide: true });
  let buf = '', streamed = '', errText = '', ended = false;
  const finish = ev => { if (!ended) { ended = true; onEvent(ev); } };
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', d => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      let m; try { m = JSON.parse(line); } catch { continue; }
      if (m.type === 'system' && m.subtype === 'init') onEvent({ type: 'init', session: m.session_id, mcp: (m.mcp_servers || []).map(s => ({ name: String(s.name), status: String(s.status) })), model: m.model, cwd: m.cwd, skills: (m.skills || []).map(String), plugins: (m.plugins || []).map(p => ({ name: String(p.name), path: String(p.path || '') })) });
      else if (m.type === 'stream_event' && m.event?.type === 'content_block_delta' && m.event.delta?.type === 'text_delta' && !m.parent_tool_use_id) {
        streamed += m.event.delta.text; onEvent({ type: 'delta', text: m.event.delta.text });
      } else if (m.type === 'stream_event' && m.event?.type === 'message_start' && streamed) {
        streamed += '\n\n'; onEvent({ type: 'delta', text: '\n\n' }); // novo turno do assistente depois de usar ferramentas
      } else if (m.type === 'assistant' && !m.parent_tool_use_id) {
        for (const b of m.message?.content || []) if (b.type === 'tool_use') onEvent({ type: 'tool', name: b.name, detail: brief(b.name, b.input) });
      } else if (m.type === 'result') {
        finish({ type: 'done', text: String(m.result || ''), session: m.session_id, cost: m.total_cost_usd || 0, error: !!m.is_error,
          denials: (m.permission_denials || []).map(d => d.tool_name + (d.tool_input ? ': ' + brief(d.tool_name, d.tool_input) : '')) });
      }
    }
  });
  child.stderr.on('data', d => { errText = (errText + d).slice(-2000); });
  child.on('error', e => finish({ type: 'done', text: 'Falha ao abrir o Claude Code: ' + e.message, error: true }));
  child.on('close', code => finish({ type: 'done', text: errText.trim() || 'O Claude Code parou (código ' + code + ').', error: true }));
  child.stdin.end(image ? JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: image.toString('base64') } }, { type: 'text', text: String(prompt) }] } }) + '\n' : String(prompt));
  return { stop: () => { try { child.kill(); } catch {} } };
}

// Skills que o Claude Code carrega: ele as lista ao iniciar; o Nyx encerra logo depois disso, sem esperar resposta
function skillList() {
  const exe = findClaude();
  if (!exe) return Promise.resolve(null);
  return new Promise(res => {
    const p = spawn(exe.cmd, [...exe.pre, '-p', '--output-format', 'stream-json', '--verbose', '--model', 'haiku', '--tools', ''], { cwd: os.homedir(), env: cleanEnv(), windowsHide: true });
    let buf = '', done = false;
    const end = v => { if (done) return; done = true; clearTimeout(t); try { p.kill(); } catch {} res(v); };
    const t = setTimeout(() => end(null), 60000);
    p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); let m; try { m = JSON.parse(line); } catch { continue; }
      if (m.type === 'system' && m.subtype === 'init') end({ skills: (m.skills || []).map(String), plugins: (m.plugins || []).map(x => ({ name: String(x.name), path: String(x.path || '') })) }); } });
    p.on('error', () => end(null)); p.on('close', () => end(null));
    p.stdin.end('.'); // o pedido vai pela entrada: depois de --tools ele seria lido como nome de ferramenta
  });
}
// descrição de cada skill: a linha "description" do SKILL.md (skills do usuário e dos plugins)
function skillInfo(names, plugins) {
  const home = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  const desc = f => { try { const t = fs.readFileSync(f, 'utf8').slice(0, 6000), fm = (t.match(/^---\r?\n([\s\S]*?)\r?\n---/) || [])[1] || '';
    const m = fm.match(/^description:\s*(.*)$/m); if (!m) return '';
    let v = m[1].trim(); if (/^[>|]-?$/.test(v)) v = fm.slice(m.index + m[0].length).split(/\r?\n/).filter(l => /^\s+\S/.test(l)).map(l => l.trim()).join(' ').split(/\r?\n\S/)[0];
    return v.replace(/^["']|["']$/g, '').replace(/\s+/g, ' ').slice(0, 220); } catch { return ''; } };
  return names.slice(0, 300).map(n => {
    const [pl, sk] = n.includes(':') ? n.split(':') : [null, n], plug = pl && plugins.find(p => p.name === pl);
    const f = plug && plug.path !== 'builtin' ? path.join(plug.path, 'skills', sk, 'SKILL.md') : path.join(home, 'skills', sk, 'SKILL.md');
    return { name: n, desc: desc(f) };
  });
}

// Conectores/servidores MCP que o Claude Code enxerga (lista rápida, sem chamar o modelo)
function mcpList() {
  const exe = findClaude();
  if (!exe) return Promise.resolve({ ok: false, list: [], text: 'Claude Code não encontrado.' });
  return new Promise(res => execFile(exe.cmd, [...exe.pre, 'mcp', 'list'], { env: cleanEnv(), windowsHide: true, timeout: 60000 }, (err, out) => {
    const list = [];
    for (const line of String(out || '').split(/\r?\n/)) {
      const m = line.match(/^(.+?):\s+(.+?)\s+-\s+(✓|✗|!|⚠)?\s*(.+)$/);
      if (m) list.push({ name: m[1].trim(), target: m[2].trim().slice(0, 200), status: m[4].trim() });
    }
    res({ ok: !err || list.length > 0, list, text: String(out || err?.message || '').slice(0, 3000) });
  }));
}

function version() {
  const exe = findClaude();
  if (!exe) return Promise.resolve(null);
  return new Promise(res => execFile(exe.cmd, [...exe.pre, '--version'], { env: cleanEnv(), windowsHide: true, timeout: 20000 }, (e, out) => res(e ? null : String(out).trim())));
}

module.exports = { toolArgs, run, mcpList, skillList, skillInfo, version, findClaude, cleanEnv };
