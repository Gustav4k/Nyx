// Lista os textos em português das telas (para o dicionário de tradução em src/ui/i18n.js).
// Uso: node scripts/extract_strings.js > strings.json   · Com --missing mostra só os que faltam no dicionário.
// Textos montados com ${…} aparecem com {} no lugar de cada valor: é assim que entram no dicionário.
const fs = require('fs'), path = require('path');
const ui = f => path.join(__dirname, '..', 'src', 'ui', f), mainF = f => path.join(__dirname, '..', 'src', 'main', f);
const files = ['panel-core.js', 'view-home.js', 'view-chat.js', 'view-security.js', 'view-space.js', 'view-perf.js', 'view-connectors.js', 'view-settings.js', 'settings-mascot.js', 'settings-ai.js', 'panel.js', 'history.js', 'wizard.js', 'island.js', 'mascot.js', 'common.js', 'voice.js', 'tools.js', 'shot.js', 'tips.js', 'errors.js'].map(ui).concat(['system.js', 'ai.js', 'sense.js', 'weather.js', 'main.js', 'main-extras.js', 'main-checks.js', 'main-chat.js', 'main-screen.js', 'main-api.js'].map(mainF));
const htmls = ['panel.html', 'island.html', 'mascot.html', 'shot.html'].map(ui);
const out = new Set();
const PT = /[a-zà-ú]{3,}/i, ACC = /[áàâãéêíóôõúç]|\b(você|para|não|com|seu|sua|uma|está|mais|abrir|ver|nada|tudo|agora|novo|nova)\b/i;

// Lê strings e templates do JS de verdade (pula comentários e regex), em vez de casar aspas com regex
function literals(src) {
  const got = []; let i = 0;
  const prev = () => { let j = i - 1; while (j >= 0 && /\s/.test(src[j])) j--; return j < 0 ? '' : src[j]; };
  const str = q => { let j = i + 1, s = ''; while (j < src.length && src[j] !== q && src[j] !== '\n') { if (src[j] === '\\') { s += src[j + 1]; j += 2; } else s += src[j++]; } i = j + 1; return s; };
  const tpl = () => { // devolve o texto com {} no lugar de cada ${…}; o que está dentro do ${…} também é lido
    let j = i + 1, s = '';
    while (j < src.length && src[j] !== '`') {
      if (src[j] === '\\') { s += src[j + 1]; j += 2; continue; }
      if (src[j] === '$' && src[j + 1] === '{') {
        let d = 1, k = j + 2;
        while (k < src.length && d) { const c = src[k]; if (c === '{') d++; else if (c === '}') d--; else if (c === "'" || c === '"' || c === '`') { const save = i; i = k; if (c === '`') tpl(); else str(c); k = i; i = save; continue; } k++; }
        got.push(...literals(src.slice(j + 2, k - 1))); s += '{}'; j = k; continue;
      }
      s += src[j++];
    }
    i = j + 1; return s;
  };
  while (i < src.length) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; continue; }
    if (c === "'" || c === '"') { got.push(str(c)); continue; }
    if (c === '`') { got.push(tpl()); continue; }
    if (c === '/' && /^$|[(,=:[!&|?{};]/.test(prev())) { let j = i + 1, cls = false; while (j < src.length && src[j] !== '\n') { if (src[j] === '\\') { j += 2; continue; } if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; else if (src[j] === '/' && !cls) break; j++; } i = j + 1; continue; }
    i++;
  }
  return got;
}
const keep = s => s && PT.test(s) && (ACC.test(s) || /^[A-ZÀ-Ú]/.test(s)) && !/^[a-z0-9_.:-]+$/.test(s) && !/^(Arrow|Escape|Enter|Ctrl|Alt|Shift|Space|Key|Digit|Control|Meta|Playing|Segoe|Cascadia|Consolas|Georgia|Bahnschrift|Trebuchet|HKLM|SVG|GET|POST)/.test(s) && !/[<>=]|=>|\bconst\b|class=|\.\w+\(|\$_|\bGet-|\\\\/.test(s);
for (const f of files) for (const s of literals(fs.readFileSync(f, 'utf8'))) { const t = s.trim(); if (keep(t)) out.add(t); }
for (const f of htmls) { const src = fs.readFileSync(f, 'utf8'); let m; const re = />([^<>{}]{2,})</g; while ((m = re.exec(src))) { const t = m[1].trim(); if (keep(t)) out.add(t); } }
let list = [...out].sort();
if (process.argv.includes('--missing')) {
  const { DICT } = require('../src/ui/i18n.js');
  list = list.filter(s => !DICT.en[s]);
}
console.log(JSON.stringify(list, null, 0).replace(/","/g, '",\n"'));
console.error(list.length + ' textos');
