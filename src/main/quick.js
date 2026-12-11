// Comandos rápidos: entendidos aqui mesmo, sem IA, e respondidos na hora (ilha, chat, mascote e voz).
// parse(texto, agora) → { kind, ... } ou null. Só interpreta; quem executa é o main.js.
'use strict';
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const UNIT = { s: 1, seg: 1, segundo: 1, segundos: 1, sec: 1, second: 1, seconds: 1, m: 60, min: 60, mins: 60, minuto: 60, minutos: 60, minute: 60, minutes: 60, h: 3600, hr: 3600, hora: 3600, horas: 3600, hour: 3600, hours: 3600 };
const DUR = '(\\d+(?:[.,]\\d+)?)\\s*(segundos?|seg|s|sec|seconds?|minutos?|mins?|m|minutes?|horas?|h|hr|hours?)\\b';
const secs = (n, u) => Math.round(parseFloat(n.replace(',', '.')) * (UNIT[u] || 60));

// calculadora segura: só números, + - * / ^ % e parênteses (nada de eval)
function calc(expr) {
  const s = expr.replace(/\s+/g, '').replace(/,/g, '.').replace(/x|×/g, '*').replace(/÷/g, '/');
  if (!/^[\d.+\-*/^%()]+$/.test(s) || !/\d/.test(s)) return null;
  let i = 0;
  const peek = () => s[i], eat = c => (s[i] === c ? (i++, true) : false);
  function num() { const m = /^\d*\.?\d+(?:e[+-]?\d+)?/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0]; }
  function atom() { if (eat('-')) return -atom(); if (eat('+')) return atom(); if (eat('(')) { const v = add(); if (!eat(')')) throw 0; return v; } return num(); }
  function pow() { let v = atom(); if (eat('%')) v /= 100; if (eat('^')) v = Math.pow(v, pow()); return v; }
  function mul() { let v = pow(); for (;;) { if (eat('*')) v *= pow(); else if (eat('/')) v /= pow(); else return v; } }
  function add() { let v = mul(); for (;;) { if (eat('+')) v += mul(); else if (eat('-')) v -= mul(); else return v; } }
  try { const v = add(); if (i !== s.length || !Number.isFinite(v)) return null; return v; } catch { return null; }
}

// conversões comuns (todas para uma unidade base por grupo)
const CONV = {
  km: ['len', 1000], m: ['len', 1], cm: ['len', 0.01], mm: ['len', 0.001], mi: ['len', 1609.344], milha: ['len', 1609.344], milhas: ['len', 1609.344], mile: ['len', 1609.344], miles: ['len', 1609.344], ft: ['len', 0.3048], pe: ['len', 0.3048], pes: ['len', 0.3048], feet: ['len', 0.3048], in: ['len', 0.0254], pol: ['len', 0.0254], polegada: ['len', 0.0254], polegadas: ['len', 0.0254], inch: ['len', 0.0254], inches: ['len', 0.0254],
  kg: ['mass', 1], g: ['mass', 0.001], lb: ['mass', 0.45359237], lbs: ['mass', 0.45359237], libra: ['mass', 0.45359237], libras: ['mass', 0.45359237], oz: ['mass', 0.028349523125], onca: ['mass', 0.028349523125], oncas: ['mass', 0.028349523125],
  l: ['vol', 1], litro: ['vol', 1], litros: ['vol', 1], ml: ['vol', 0.001], gal: ['vol', 3.785411784], galao: ['vol', 3.785411784], galoes: ['vol', 3.785411784],
  c: ['temp'], celsius: ['temp'], f: ['temp'], fahrenheit: ['temp'], k: ['temp'], kelvin: ['temp'],
  gb: ['data', 1024 ** 3], mb: ['data', 1024 ** 2], kb: ['data', 1024], tb: ['data', 1024 ** 4],
};
function convert(v, a, b) {
  const A = CONV[a], B = CONV[b]; if (!A || !B || A[0] !== B[0]) return null;
  if (A[0] === 'temp') {
    const t = a[0], u = b[0], c = t === 'c' ? v : t === 'f' ? (v - 32) * 5 / 9 : v - 273.15;
    return u === 'c' ? c : u === 'f' ? c * 9 / 5 + 32 : c + 273.15;
  }
  return v * A[1] / B[1];
}

function parse(text, now = new Date()) {
  const raw = String(text || '').trim(), t = norm(raw).replace(/[?!.]+$/, '');
  if (!t || t.length > 300) return null;
  let m;
  // timer
  if ((m = new RegExp('^(?:(?:liga|ligar|inicia|iniciar|start|set|coloca|colocar|poe|por)\\s+)?(?:um\\s+|a\\s+)?(?:timer|temporizador|cronometro|pomodoro)(?:\\s+de|\\s+for)?\\s+' + DUR).exec(t)))
    return { kind: 'timer', secs: secs(m[1], m[2]) };
  if (/^(?:pomodoro|foco|focus)$/.test(t)) return { kind: 'timer', secs: 1500, label: 'Foco 25' };
  // alarme
  if ((m = /^(?:(?:cria|criar|coloca|colocar|poe|set|liga)\s+)?(?:um\s+|an?\s+)?(?:alarme|despertador|alarm)(?:\s+(?:para|pra|as|a|at|for))*\s+(\d{1,2})(?:[:h](\d{2})?)?\s*(am|pm)?(?:\s+(.+))?$/.exec(t))
    || (m = /^(?:me\s+)?acord[ae](?:-me)?\s+(?:as\s+|a\s+)?(\d{1,2})(?:[:h](\d{2})?)?\s*(am|pm)?(?:\s+(.+))?$/.exec(t))
    || (m = /^wake me (?:up )?at (\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s+(.+))?$/.exec(t))) {
    let hh = +m[1]; const mm = +(m[2] || 0);
    if (m[3] === 'pm' && hh < 12) hh += 12; if (m[3] === 'am' && hh === 12) hh = 0;
    if (hh > 23 || mm > 59) return null;
    return { kind: 'alarm', time: String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'), label: (m[4] || '').replace(/^(?:para|pra|de|to)\s+/, '').slice(0, 60) };
  }
  // lembrete relativo: "me lembre em 20 min de beber agua" / "remind me in 10 minutes to stretch"
  if ((m = new RegExp('^(?:me\\s+)?(?:lembr[ae]|lembrete|remind me|reminder)(?:-me)?\\s+(?:em|daqui a|daqui|in)\\s+' + DUR + '\\s+(?:de\\s+|que\\s+|para\\s+|pra\\s+|to\\s+|about\\s+)?(.+)$').exec(t)))
    return { kind: 'reminder', at: now.getTime() + secs(m[1], m[2]) * 1000, text: raw.slice(raw.length - m[3].length).slice(0, 200) };
  // lembrete com hora: "me lembre as 15:30 de ligar pro joao" / "lembrete 9h reuniao"
  if ((m = /^(?:me\s+)?(?:lembr[ae]|lembrete|remind me|reminder)(?:-me)?\s+(?:as\s+|a\s+|at\s+)?(\d{1,2})(?:[:h](\d{2})?)?\s*(am|pm)?\s+(?:de\s+|que\s+|para\s+|pra\s+|to\s+|about\s+)?(.+)$/.exec(t))) {
    let hh = +m[1]; const mm = +(m[2] || 0);
    if (m[3] === 'pm' && hh < 12) hh += 12; if (m[3] === 'am' && hh === 12) hh = 0;
    if (hh > 23 || mm > 59) return null;
    const d = new Date(now); d.setHours(hh, mm, 0, 0); if (d <= now) d.setDate(d.getDate() + 1);
    return { kind: 'reminder', at: d.getTime(), text: raw.slice(raw.length - m[4].length).slice(0, 200) };
  }
  // nota e tarefa
  if ((m = /^(?:anota|anotar|nota|note)[:\s]+(.+)$/.exec(t))) return { kind: 'note', text: raw.slice(raw.length - m[1].length).slice(0, 2000) };
  if ((m = /^(?:tarefa|todo|to-do|adiciona(?:r)? tarefa|add task)[:\s]+(.+)$/.exec(t))) return { kind: 'todo', text: raw.slice(raw.length - m[1].length).slice(0, 200) };
  // conversão: "10 km em milhas", "30 c para f", "5 lb to kg"
  if ((m = /^(?:converte(?:r)?\s+|convert\s+|quanto (?:e|sao)\s+|how much is\s+)?(-?\d+(?:[.,]\d+)?)\s*°?\s*([a-z]+)\s+(?:em|para|pra|to|in)\s+°?([a-z]+)$/.exec(t))) {
    const v = parseFloat(m[1].replace(',', '.')), r = convert(v, m[2], m[3]);
    if (r != null) return { kind: 'convert', value: v, from: m[2], to: m[3], result: r };
  }
  if ((m = /^(?:quanto (?:e|da)\s+)?(\d+(?:[.,]\d+)?)\s*%\s*(?:de|of)\s*(\d+(?:[.,]\d+)?)$/.exec(t))) return { kind: 'calc', expr: m[1] + '% de ' + m[2], result: parseFloat(m[1].replace(',', '.')) / 100 * parseFloat(m[2].replace(',', '.')) };
  // conta: "= 2+2", "quanto e 15% de 80" não; "quanto é 12*7", "calc 3^4"
  if ((m = /^(?:=|calc(?:ula(?:r)?)?|quanto (?:e|da)|what is|how much is)\s*(.+)$/.exec(t)) || (m = /^([\d\s.,+\-*/^%()x×÷]+)=?$/.exec(t))) {
    const expr = m[1].replace(/=$/, ''), pct = /^(\d+(?:[.,]\d+)?)\s*%\s*(?:de|of)\s*(\d+(?:[.,]\d+)?)$/.exec(expr.trim());
    const v = pct ? parseFloat(pct[1].replace(',', '.')) / 100 * parseFloat(pct[2].replace(',', '.')) : /[+\-*/^%x×÷]/.test(expr) ? calc(expr) : null;
    if (v != null) return { kind: 'calc', expr: expr.trim(), result: v };
  }
  return null;
}
const fmt = (v, lang = 'pt', d = 6) => (Math.abs(v) >= 1e12 || (v !== 0 && Math.abs(v) < 1e-6) ? v.toExponential(4) : (+v.toFixed(d)).toLocaleString(lang === 'pt' ? 'pt-BR' : lang, { maximumFractionDigits: d }));

module.exports = { parse, calc, convert, fmt };
