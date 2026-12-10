// Pedidos que precisam de ferramentas (criar/ler arquivos, imagens, vídeos…). Sem Electron, para dar para testar.
const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const TASK_VERB = /\b(cri[ae]r?|ger[ae]r?|fa(c|z)a|faz(er)?|mont[ae]r?|produz(a|ir)|desenh[ae]r?|edit[ae]r?|convert[ae]r?|transform[ae]r?|le(r|ia)|resum[ae]r?|analis[ae]r?|traduz(a|ir)|create|make|generate|draw|render|build|edit|convert|read|summari[sz]e|analy[sz]e|translate)\b/;
const TASK_THING = /\b(imagem|imagens|fotos?|figuras?|desenhos?|ilustrac\w*|logos?|icones?|wallpaper|papel de parede|pdfs?|pptx?|powerpoint|apresentac\w*|slides?|planilhas?|excel|xlsx|csv|docx?|word|documentos?|relatorios?|videos?|gifs?|animac\w*|arquivos?|graficos?|images?|pictures?|photos?|drawings?|presentations?|spreadsheets?|documents?|reports?|files?|charts?)\b/;
const IMG_ONLY = /\b(imagem|imagens|fotos?|figuras?|desenhos?|ilustrac\w*|logos?|wallpaper|papel de parede|images?|pictures?|photos?|drawings?)\b/;
const NOT_IMG = /\b(pdfs?|pptx?|apresentac\w*|slides?|videos?|gifs?|planilhas?|documentos?|presentations?|spreadsheets?|documents?)\b/;
const DRAW = /\b(desenhe|desenha|desenhar|ilustre|draw)\b/;
const isTask = t => { const n = norm(t); return (TASK_VERB.test(n) && TASK_THING.test(n)) || DRAW.test(n); };
const isImageOnly = t => IMG_ONLY.test(norm(t)) && !NOT_IMG.test(norm(t));

// Dificuldade → modelo: o simples vai no Haiku (barato e rápido), o médio no Sonnet, só o difícil no Opus (gasta bem mais)
const HARD = /\b(varios|varias|completo|completa|detalhad\w*|profission\w*|complex\w*|pesquis\w*|compar\w*|refator\w*|arquitetur\w*|migr\w*|projeto inteiro|todo o (codigo|projeto|repo)|seguranca|desempenho|otimiz\w*|research|detailed|complex|refactor|architecture|whole project)\b/;
const EASY = /\b(pdfs?|csv|planilhas?|xlsx|graficos?|chart|spreadsheet)\b/; // desenho feito por código fica fraco no Haiku: vai para o Sonnet
function level(text, { files = 0, chat = 'nyx' } = {}) {
  const n = norm(text);
  if (HARD.test(n) || files > 2 || n.length > 700) return 'hard';
  if (chat === 'nyx' && !files && n.length < 220 && EASY.test(n) && !/\b(pptx?|apresentac\w*|slides?|docx?|documento|relatorio|word)\b/.test(n)) return 'easy';
  return 'medium';
}
const MODEL_OF = { easy: ['haiku', 'low'], medium: ['sonnet', 'low'], hard: ['opus', 'medium'] };

// O que mostrar enquanto a IA trabalha, no lugar do comando cru (o comando nunca aparece para o usuário)
const KIND = [[/\b(pptx?|apresentac\w*|slides?|presentation)\b/, 'Montando a apresentação…'], [/\b(videos?|gifs?|animac\w*|video)\b/, 'Montando o vídeo…'], [/\bpdfs?\b/, 'Gerando o PDF…'],
  [/\b(planilhas?|xlsx|excel|csv|spreadsheet)\b/, 'Montando a planilha…'], [/\b(docx?|word|documento|relatorio|document|report)\b/, 'Escrevendo o documento…'], [/\b(imagem|imagens|fotos?|desenhos?|logos?|icones?|wallpaper|image|picture|drawing)\b/, 'Desenhando a imagem…'], [/\bgraficos?|chart\b/, 'Desenhando o gráfico…']];
function friendly(name, detail, text) {
  const d = String(detail || '').toLowerCase(), kind = (KIND.find(([r]) => r.test(norm(String(text || '')))) || [, 'Executando…'])[1];
  if (name === 'Bash' || name === 'PowerShell') {
    if (/\binstall\b/.test(d)) return 'Instalando o que falta…';
    if (/ffmpeg|ffprobe/.test(d)) return 'Montando o vídeo…';
    if (/\b(python|py|node|msedge|magick)\b/.test(d)) return kind;
    if (/^\s*(ls|dir|get-childitem|test-path|cat|type|get-content|find|where)\b/.test(d)) return 'Olhando os arquivos…';
    return 'Executando…';
  }
  if (name === 'Write') return /\.(py|js|mjs|cjs|ps1|sh|html?|css|svg)$/.test(d) ? 'Preparando…' : 'Salvando o arquivo…';
  if (/^(Edit|MultiEdit|NotebookEdit)$/.test(name)) return 'Ajustando…';
  if (name === 'Read') return /\.pdf$/.test(d) ? 'Lendo o PDF…' : /\.(png|jpe?g|gif|webp|bmp)$/.test(d) ? 'Olhando a imagem…' : 'Lendo o arquivo…';
  if (/^(Glob|Grep|LS)$/.test(name)) return 'Procurando…';
  if (name === 'WebSearch') return 'Pesquisando na internet…';
  if (name === 'WebFetch') return 'Lendo uma página…';
  if (name === 'TodoWrite') return 'Planejando…';
  if (/^(Task|Agent)$/.test(name)) return 'Dividindo o trabalho…';
  if (name === 'Skill') return 'Consultando uma habilidade…';
  if (name.startsWith('mcp__')) { const n = name.toLowerCase(); return /slide|presentation/.test(n) ? 'Mexendo no Google Slides…' : /image/.test(n) ? 'Gerando a imagem…' : /video/.test(n) ? 'Gerando o vídeo…' : /mail|message|thread|draft/.test(n) ? 'Mexendo no e-mail…' : /sheet|values|spreadsheet/.test(n) ? 'Mexendo na planilha…' : /doc/.test(n) ? 'Mexendo no Google Docs…' : /drive|file/.test(n) ? 'Mexendo no Google Drive…' : 'Usando um conector…'; }
  return 'Trabalhando…';
}

module.exports = { DRAW, norm, isTask, isImageOnly, level, MODEL_OF, friendly };
