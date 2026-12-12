// Falas próprias do mascote: só situações conhecidas, texto puro, com limite de quantidade e tamanho.
const KEYS = ['greeting', 'pet', 'tickle', 'throw', 'land', 'trick', 'music', 'sleep', 'wake', 'joke', 'idle'];
const MAX_LINES = 30, MAX_LEN = 160;

function clean(input) {
  const out = {};
  for (const k of KEYS) {
    const v = input && typeof input === 'object' && Object.hasOwn(input, k) ? input[k] : null;
    if (!Array.isArray(v)) continue;
    const lines = v.slice(0, 200).filter(s => typeof s === 'string').map(s => s.replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, ' ').trim().slice(0, MAX_LEN)).filter(Boolean).slice(0, MAX_LINES);
    if (lines.length) out[k] = lines;
  }
  return out;
}
module.exports = { clean, KEYS, MAX_LINES, MAX_LEN };
