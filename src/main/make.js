// "Como no Claude": para apresentação, PDF e desenho a IA escreve só o conteúdo (uma chamada, sem ferramentas)
// e o Nyx monta o arquivo com modelos caprichados. Rápido, bonito sempre, e nenhum código da IA roda no PC.
const { BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const { execFile } = require('child_process');
const { norm, DRAW } = require('./task');

// temas dos PDFs
const THEMES = {
  noite: ['#1d1a21', '#0f1d24', '#e8845c', '#8fbf9a', '#f3efe9', 'Segoe UI Light', 'Segoe UI'],
  oceano: ['#0b1a2a', '#10232b', '#5cc8e8', '#f2c14e', '#eef6fb', 'Bahnschrift Light', 'Segoe UI'],
  floresta: ['#13201a', '#1c1a17', '#9ccc65', '#e0a458', '#f1f4ec', 'Georgia', 'Segoe UI'],
  terra: ['#221a15', '#1a1f1d', '#e07a5f', '#f2cc8f', '#f7efe6', 'Constantia', 'Segoe UI'],
  aurora: ['#15132a', '#0e1c2b', '#a78bfa', '#5eead4', '#f4f2ff', 'Segoe UI Light', 'Segoe UI'],
  grafite: ['#161618', '#1d2023', '#f97316', '#60a5fa', '#f5f5f5', 'Segoe UI Semilight', 'Segoe UI'],
  brasil: ['#0f2117', '#0f1a2b', '#f7c600', '#4ade80', '#f6fbf6', 'Bahnschrift Light', 'Segoe UI'],
  papel: ['#f7f3ec', '#eef2ef', '#c2410c', '#1d4ed8', '#1f1a14', 'Constantia', 'Segoe UI'],
  executivo: ['#ffffff', '#f1f5f9', '#0f4c81', '#d97706', '#0f172a', 'Segoe UI Light', 'Segoe UI'],
  doce: ['#fff5f8', '#f6f2ff', '#e11d74', '#7c3aed', '#2a1030', 'Segoe UI Light', 'Segoe UI'],
};
const NAMES = Object.keys(THEMES).join(', ');
const FONTS = 'Segoe UI (Light, Semilight, Semibold, Bold, Black), Bahnschrift (Light, SemiBold, Condensed), Georgia, Constantia, Cambria, Candara, Corbel, Calibri, Palatino Linotype, Book Antiqua, Garamond, Sitka Heading, Sitka Text, Trebuchet MS, Verdana, Franklin Gothic Medium, Arial Black, Impact, Gabriola, Segoe Print, Segoe Script, Ink Free, Consolas';

// que arquivo o pedido quer (null = vai pelo modo com ferramentas)
function kindOf(text) {
  const n = norm(text);
  if (/\b(google|docx?|word|xlsx|excel|planilhas?|videos?|gifs?|pesquis\w*|site|internet|link)\b/.test(n)) return null;
  if (/\b(pptx?|powerpoint|apresentac\w*|slides?|presentation|deck)\b/.test(n)) return 'pptx';
  if (/\b(pdfs?|apostila|e-?book|cartilha|curriculo|relatorio em pdf)\b/.test(n)) return 'pdf';
  if ((DRAW.test(n) || /\b(imagem|imagens|desenhos?|ilustrac\w*|logos?|icones?|wallpaper|papel de parede|image|picture|drawing|illustration)\b/.test(n)) && !/\b(fotos?|photo|realist\w*|foto-?realist\w*)\b/.test(n)) return 'svg';
  return null;
}

function systemFor(kind, lang) {
  const head = `Hoje é ${new Date().toLocaleDateString('pt-BR')}. Fale em ${lang}. Responda SOMENTE com o conteúdo pedido abaixo, sem markdown, sem \`\`\`, sem nenhum texto antes ou depois.`;
  if (kind === 'pptx') return `Você é um designer de apresentações de primeira linha e cria cada apresentação do zero, como um artefato do Claude. ${head}
Crie um design ÚNICO para este tema: paleta própria que combine com o assunto (fuja do óbvio e não use sempre fundo escuro), um par de fontes com personalidade, um motivo visual que se repete (formas, faixas, grafismos, gradientes, padrões em CSS, números gigantes, molduras) e composições que mudam de slide para slide (capa impactante, abertura de parte, grade de cartões, número em destaque, citação, linha do tempo, comparação, galeria de fotos, encerramento). Nada de modelo pronto.
Formato: devolva SOMENTE um <style>…</style> seguido dos slides, cada um <section class="slide">…</section>. O Nyx já define .slide com 1280×720 px, overflow hidden e position relative. Sem <html>, <head>, <body>, <script>, @import, fontes da web ou links externos.
Fontes instaladas no Windows (use só estas): ${FONTS}.
Fotos reais: <img data-photo="busca de 2 a 3 palavras EM INGLÊS de um objeto ou lugar concreto (ex.: coffee cherries, coffee plantation, Santos harbor), nunca nomes de pessoas, eventos ou datas"> e o Nyx coloca a foto do Wikimedia Commons; dê tamanho e object-fit: cover no CSS. Use fotos na capa e em cerca de metade dos slides, cada uma com busca diferente.
Números: quando houver, desenhe gráficos simples com CSS ou SVG inline (barras, anéis, ícones).
Notas: dentro de cada slide, <aside class="notes">1 a 2 frases para quem apresenta</aside> (ficam ocultas).
Último slide: referências com 3 a 6 fontes reais e um <div data-credits></div>, onde o Nyx põe os créditos das fotos.
Capricho: texto sobre foto sempre com véu ou degradê escuro por baixo para ler bem; hierarquia clara, margens de pelo menos 64 px, texto com no mínimo 18 px (títulos de 40 a 80 px), no máximo umas 60 palavras por slide, alinhamentos consistentes, contraste legível e nada vazando do slide. De 8 a 12 <section> no total (contando capa e referências; se o usuário pedir N slides, entregue N), com no máximo 1 slide só de abertura de parte: cada slide tem que trazer conteúdo. Conteúdo verdadeiro e específico, com nomes, datas e números.`;
  if (kind === 'pdf') return `Você escreve documentos PDF caprichados para o Nyx, que monta o design. ${head}
Devolva um objeto JSON: {"title","subtitle","kicker","author","theme","blocks":[...]}.
"theme": um destes nomes [${NAMES}] combinando com o assunto.
Blocos ("type"): "h" {"text"} título de seção; "p" {"text"} parágrafo (pode usar **negrito**); "bullets" {"items"}; "quote" {"text","by"}; "stats" {"items":[{"value","label"}]}; "callout" {"title","text"} destaque; "table" {"header":[...],"rows":[[...]]}; "steps" {"items":[{"title","text"}]}.
Regras: organize em seções com "h"; varie os blocos (destaques, números, tabelas e listas onde fizer sentido); conteúdo completo, verdadeiro e específico; tamanho conforme o pedido (uma página tem cerca de 300 palavras).`;
  return `Você é um ilustrador digital premiado. ${head}
Devolva um único SVG completo: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">…</svg>.
Antes do desenho, escreva dentro do SVG um comentário <!-- plano: ... --> curto com a composição, a paleta e as partes do personagem.
Composição: o tema principal GRANDE (ocupa 55 a 75% da tela), centralizado ou na regra dos terços, nada cortado nas bordas; um cenário que dá contexto (cômodo, chão, janela, céu, natureza) em vez de fundo vazio, indo até as bordas, sem moldura; luz vinda de um lado só, com sombra do lado oposto e sombra de contato no chão.
Personagens e objetos reconhecíveis à primeira vista: silhueta clara e os traços que identificam (gato: orelhas triangulares no alto da cabeça, focinho, bigodes, patas, rabo saindo do traseiro; pessoa: proporções corretas); partes que se tocam de verdade, sem pedaços soltos ou flutuando.
Estilo: ilustração vetorial moderna e caprichada; paths Bézier suaves; gradientes lineares e radiais para volume; brilhos; contorno fino escuro onde ajuda a ler as formas; paleta harmoniosa de 4 a 6 cores. Desenhe de trás para a frente em grupos <g>. Sem texto, a menos que pedido. Sem imagens externas, sem scripts, sem <foreignObject>.`;
}

const reviewPrompt = (ask, svg) => `Pedido do usuário: ${ask}

Acima está como o SVG abaixo ficou renderizado. Olhe com olho de diretor de arte: o tema é reconhecível à primeira vista? Está grande e bem enquadrado? Há partes soltas, deformadas, escondidas ou faltando (orelhas, olhos, patas, rabo ligado ao corpo)? Cores, luz e sombras convencem? O cenário dá contexto?
Corrija TUDO o que estiver fraco e devolva SOMENTE o SVG final completo, melhorado (sem comentários fora do SVG).

${svg}`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const json = raw => { const s = String(raw), a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b <= a) throw new Error('a IA não devolveu o conteúdo'); return JSON.parse(s.slice(a, b + 1)); };
const slug = t => norm(String(t || 'nyx')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'nyx';
function freeName(dir, base, ext) { let p = path.join(dir, base + ext), i = 2; while (fs.existsSync(p)) p = path.join(dir, `${base}-${i++}${ext}`); return p; }
const cssFont = f => { const m = String(f).match(/^(.*?)\s*(SemiBold|Semibold|Semilight|Light|Black)?$/); return { fam: `"${m[1]}", "Segoe UI", sans-serif`, w: { SemiBold: 600, Semibold: 600, Semilight: 400, Light: 400, Black: 900 }[m[2]] || 700 }; };
const hex = (h, fb) => /^#?[0-9a-f]{6}$/i.test(String(h || '')) ? '#' + String(h).replace('#', '') : fb;
function themeOf(spec) {
  const base = THEMES[typeof spec === 'string' ? spec.toLowerCase() : spec?.base] || THEMES.noite;
  const o = typeof spec === 'object' && spec ? spec : {};
  const [bg, bg2, accent, accent2, text, tf, bf] = base;
  return { bg: hex(o.bg, bg), bg2: hex(o.bg2, bg2), accent: hex(o.accent, accent), accent2: hex(o.accent2, accent2), text: hex(o.text, text), tf, bf };
}
const light = h => { const n = parseInt(h.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255 > 0.5; };

// documento → HTML (todo texto escapado; sem scripts e sem rede pela CSP)
function docHtml(d) {
  const T = themeOf(d.theme), tf = cssFont(T.tf), bf = cssFont(T.bf);
  const ink = light(T.accent) ? '#1a1a1a' : T.accent; // destaque legível no papel branco
  const block = b => {
    switch (b?.type) {
      case 'h': return `<h2>${inline(b.text)}</h2>`;
      case 'p': return `<p>${inline(b.text)}</p>`;
      case 'bullets': return `<ul>${(b.items || []).map(i => `<li>${inline(i)}</li>`).join('')}</ul>`;
      case 'quote': return `<blockquote>${inline(b.text)}${b.by ? `<cite>— ${esc(b.by)}</cite>` : ''}</blockquote>`;
      case 'stats': return `<div class="stats">${(b.items || []).slice(0, 4).map((s, i) => `<div><b class="${i % 2 ? 'a2' : ''}">${esc(s.value)}</b><span>${inline(s.label)}</span></div>`).join('')}</div>`;
      case 'callout': return `<aside>${b.title ? `<b>${inline(b.title)}</b>` : ''}<p>${inline(b.text)}</p></aside>`;
      case 'table': return `<table>${b.header ? `<thead><tr>${b.header.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${(b.rows || []).map(r => `<tr>${(r || []).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      case 'steps': return `<ol class="steps">${(b.items || []).map(s => `<li><b>${inline(s.title)}</b><p>${inline(s.text)}</p></li>`).join('')}</ol>`;
      default: return b?.text ? `<p>${inline(b.text)}</p>` : '';
    }
  };
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<style>
@page { size: A4; margin: 20mm 20mm 22mm; } @page :first { margin: 0; }
* { box-sizing: border-box; } html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font: 10.8pt/1.62 ${bf.fam}; color: #23262d; }
.cover { position: relative; height: 297mm; overflow: hidden; padding: 0 22mm 34mm; display: flex; flex-direction: column; justify-content: flex-end; background: linear-gradient(140deg, ${T.bg}, ${T.bg2}); color: ${T.text}; break-after: page; }
.cover i { position: absolute; border-radius: 50%; } .cover .c1 { width: 150mm; height: 150mm; right: -40mm; top: -40mm; background: ${T.accent}; opacity: .28; } .cover .c2 { width: 90mm; height: 90mm; right: 25mm; top: 95mm; background: ${T.accent2}; opacity: .22; }
.cover .bar { width: 26mm; height: 2.2mm; background: ${T.accent}; margin-bottom: 9mm; position: relative; }
.kicker { font-weight: 700; letter-spacing: .28em; text-transform: uppercase; font-size: 9.5pt; color: ${T.accent}; margin-bottom: 4mm; position: relative; }
h1 { font-family: ${tf.fam}; font-weight: ${tf.w}; font-size: 40pt; line-height: 1.05; margin: 0 0 6mm; position: relative; }
.sub { font-size: 14pt; opacity: .82; max-width: 140mm; position: relative; } .author { margin-top: 12mm; font-size: 10pt; opacity: .7; position: relative; }
h2 { font-family: ${tf.fam}; font-weight: ${tf.w}; font-size: 17pt; color: #14161b; margin: 9mm 0 3.5mm; padding-top: 3mm; break-after: avoid; position: relative; }
h2::before { content: ""; display: block; width: 14mm; height: 1.3mm; border-radius: 1mm; background: linear-gradient(90deg, ${T.accent} 70%, ${T.accent2} 70%); margin-bottom: 3.5mm; }
.content > h2:first-child { margin-top: 0; }
p { margin: 0 0 3.4mm; } b { color: #111; }
ul { margin: 0 0 4mm; padding: 0; list-style: none; } li { position: relative; padding-left: 6.5mm; margin-bottom: 1.8mm; }
ul li::before { content: ""; position: absolute; left: 0.6mm; top: 2.3mm; width: 2.3mm; height: 2.3mm; border-radius: 50%; background: ${T.accent}; }
blockquote { margin: 6mm 0; padding: 2mm 0 2mm 7mm; border-left: 1.4mm solid ${T.accent}; font: italic 15pt/1.45 Georgia, serif; color: #2b2f38; break-inside: avoid; }
cite { display: block; font: 600 10pt ${bf.fam}; color: ${ink}; margin-top: 2.5mm; font-style: normal; }
.stats { display: flex; gap: 4mm; margin: 5mm 0 6mm; break-inside: avoid; } .stats div { flex: 1; padding: 5mm; border-radius: 3mm; background: #f4f5f8; border-top: 1.2mm solid ${T.accent}; }
.stats b { display: block; font: ${tf.w} 24pt/1.1 ${tf.fam}; color: ${ink}; margin-bottom: 1.5mm; } .stats b.a2 { color: ${light(T.accent2) ? '#1a1a1a' : T.accent2}; } .stats span { font-size: 9.5pt; color: #4b5060; }
aside { margin: 5mm 0 6mm; padding: 5mm 6mm; border-radius: 3mm; background: color-mix(in srgb, ${T.accent} 11%, #fff); border: .3mm solid color-mix(in srgb, ${T.accent} 35%, #fff); break-inside: avoid; }
aside > b { display: block; font-family: ${tf.fam}; color: ${ink}; margin-bottom: 1.5mm; font-size: 11.5pt; } aside p { margin: 0; }
table { width: 100%; border-collapse: collapse; margin: 4mm 0 6mm; font-size: 9.8pt; break-inside: avoid; }
th { text-align: left; background: ${T.bg}; color: ${T.text}; padding: 2.6mm 3mm; font-weight: 600; } td { padding: 2.4mm 3mm; border-bottom: .3mm solid #e3e5ea; } tbody tr:nth-child(even) td { background: #f7f8fa; }
.steps { list-style: none; padding: 0; margin: 4mm 0 6mm; counter-reset: s; } .steps li { counter-increment: s; padding-left: 13mm; margin-bottom: 4mm; break-inside: avoid; }
.steps li::before { content: counter(s); position: absolute; left: 0; top: 0; width: 8.5mm; height: 8.5mm; border-radius: 50%; background: ${T.accent}; color: ${light(T.accent) ? '#111' : '#fff'}; font: 700 10.5pt/8.5mm ${tf.fam}; text-align: center; }
.steps li p { margin: .8mm 0 0; color: #3d424e; }
</style></head><body>
<section class="cover"><i class="c1"></i><i class="c2"></i><div class="bar"></div>${d.kicker ? `<div class="kicker">${esc(d.kicker)}</div>` : ''}<h1>${esc(d.title || 'Documento')}</h1>${d.subtitle ? `<div class="sub">${esc(d.subtitle)}</div>` : ''}${d.author ? `<div class="author">${esc(d.author)}</div>` : ''}</section>
<main class="content">${(Array.isArray(d.blocks) ? d.blocks : []).map(block).join('\n')}</main></body></html>`;
}

// janela invisível, sem JavaScript e sem rede, só para desenhar o arquivo
async function offscreen(html, w, h, scratch, js = false) {
  const f = path.join(scratch, 'nyx-render-' + Date.now() + '.html');
  fs.writeFileSync(f, html);
  const win = new BrowserWindow({ show: false, frame: false, width: w, height: h, useContentSize: true, webPreferences: { offscreen: true, javascript: js, sandbox: true, contextIsolation: true, nodeIntegration: false, partition: 'nyx-render' } }); // offscreen: sem janela de verdade, o tamanho não é limitado pela tela // a CSP do HTML já bloqueia a rede
  win.webContents.on('will-navigate', e => e.preventDefault());
  try { await win.loadFile(f); return win; } catch (e) { win.destroy(); throw e; } finally { fs.rm(f, () => {}); }
}

const svgOf = raw => { const m = String(raw).match(/<svg[\s\S]*<\/svg>/i); if (!m) throw new Error('a IA não devolveu o desenho'); return m[0]; };
// SVG → PNG 1024×1024; como <img>, o SVG não roda script nem busca nada de fora
async function svgPng(raw, scratch) {
  const html = `<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><style>html,body{margin:0;overflow:hidden;background:#fff}img{display:block;width:100vw;height:100vh}</style></head><body><img src="data:image/svg+xml;base64,${Buffer.from(svgOf(raw)).toString('base64')}"></body></html>`;
  const win = await offscreen(html, 1024, 1024, scratch);
  try {
    await new Promise(r => setTimeout(r, 400));
    const img = await win.webContents.capturePage();
    if (img.isEmpty()) throw new Error('o desenho saiu vazio');
    return img.resize({ width: 1024, height: 1024, quality: 'best' }).toPNG();
  } finally { win.destroy(); }
}

// fotos livres do Wikimedia Commons (só a busca curta sai do PC); o crédito vai no slide e na página de referências
const UA = { 'User-Agent': 'Nyx-desktop/1.0' };
const plain = h => String(h || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim().slice(0, 80);
async function commons(q, dir, i) {
  const words = String(q).trim().split(/\s+/);
  return await commons1(q, dir, i) || (words.length > 2 ? commons1(words.slice(0, 2).join(' '), dir, i) : null); // busca curta se a longa não achar
}
async function commons1(q, dir, i) {
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1600&iiextmetadatafilter=Artist|LicenseShortName&gsrsearch=' + encodeURIComponent(String(q).slice(0, 80) + ' filetype:bitmap');
  let r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(8000) });
  if (r.status === 429) { await new Promise(ok => setTimeout(ok, 2000)); r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(8000) }); } // limite de pedidos do Wikimedia
  if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) return null;
  const pages = Object.values((await r.json())?.query?.pages || {}).sort((a, b) => a.index - b.index);
  const ok = pages.map(p => p.imageinfo?.[0]).filter(ii => ii && /image\/(jpeg|png)/.test(ii.mime) && Math.max(ii.width, ii.height) >= 900 && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(ii.thumburl || ''));
  const pick = ok.find(ii => ii.width >= ii.height) || ok[0]; // prefere deitada; em pé serve para os painéis laterais
  if (!pick) return null;
  const img = await fetch(pick.thumburl, { headers: UA, signal: AbortSignal.timeout(12000) });
  if (!img.ok || !/^image\/(jpeg|png)/.test(img.headers.get('content-type') || '')) return null;
  const buf = Buffer.from(await img.arrayBuffer());
  if (buf.length > 8e6) return null;
  const f = path.join(dir, `foto-${i}${pick.mime === 'image/png' ? '.png' : '.jpg'}`);
  fs.writeFileSync(f, buf);
  const m = pick.extmetadata || {};
  return { image: f, credit: ['Foto: ' + (plain(m.Artist?.value) || 'Wikimedia Commons'), plain(m.LicenseShortName?.value)].filter(Boolean).join(', ') };
}
// Arruma o que a IA errou em cada slide, medindo o resultado de verdade:
// 1) texto que passa da borda (do slide ou do card que o corta): diminui só as letras, até 35%; se não bastar, reduz o slide inteiro;
// 2) foto de fundo sem véu por baixo de texto: escurece (texto claro) ou clareia (texto escuro) a foto, para dar para ler.
const FIT_JS = `(() => { let fixed = 0, veiled = 0;
const texts = s => [...s.querySelectorAll('*')].filter(el => !el.closest('aside.notes') && [...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()));
const over = s => { const b = s.getBoundingClientRect();
  for (const el of s.querySelectorAll('*')) {
    if (el.closest('aside.notes')) continue;
    const cs = getComputedStyle(el), txt = [...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
    const flow = cs.position !== 'absolute' && cs.position !== 'fixed', r = el.getBoundingClientRect();
    const boxy = flow && r.width * r.height < 0.6 * b.width * b.height && ((cs.backgroundColor.match(/[\\d.]+/g) || [0, 0, 0, 0]).length === 3 || parseFloat(cs.backgroundColor.split(',')[3]) > 0.05 || parseFloat(cs.borderBottomWidth) > 0); // card com fundo ou borda
    if (!(txt || boxy || (el.tagName === 'IMG' && flow)) || parseFloat(cs.opacity) < 0.35) continue; // marca d'água e foto de fundo podem sangrar de propósito
    if (!r.width || !r.height) continue;
    if (r.bottom - b.top > 696 || r.right - b.left > 1264) return true; // deixa respiro na borda
    for (let p = el.parentElement; p && p !== s; p = p.parentElement) { const o = getComputedStyle(p);
      if (o.overflowY !== 'visible' || o.overflowX !== 'visible') { const q = p.getBoundingClientRect(); if (r.bottom > q.bottom + 2 || r.right > q.right + 2) return true; break; } }
  } return false; };
for (const s of document.querySelectorAll('section.slide')) {
  if (over(s)) {
    fixed++; const t = texts(s), top = t.filter(el => !t.some(o => o !== el && o.contains(el))); // só o mais externo, para o zoom não somar
    for (let f = 0.93; f > 0.64 && over(s); f *= 0.93) top.forEach(el => el.style.zoom = f);
    if (over(s)) { s.style.zoom = 0.85; s.style.setProperty('width', 1280 / 0.85 + 'px', 'important'); s.style.setProperty('height', 720 / 0.85 + 'px', 'important'); }
  }
  const b = s.getBoundingClientRect(), A = b.width * b.height, all = [...s.querySelectorAll('*')];
  const mainText = texts(s).find(el => /^(H1|H2|H3|P|LI)$/.test(el.tagName)); if (!mainText) continue;
  const [r, g, bl] = getComputedStyle(mainText).color.match(/[\\d.]+/g).map(Number), light = (0.299 * r + 0.587 * g + 0.114 * bl) > 150;
  for (const img of s.querySelectorAll('img[src]')) {
    const q = img.getBoundingClientRect(); if (q.width * q.height < 0.55 * A) continue; // só foto de fundo
    const cover = all.some(el => { if (!(img.compareDocumentPosition(el) & 4)) return false; const e = el.getBoundingClientRect(); if (e.width * e.height < 0.45 * A) return false;
      const cs = getComputedStyle(el); if (parseFloat(cs.opacity) < 0.3) return false; if (cs.backgroundImage.includes('gradient')) return true; const a = (cs.backgroundColor.match(/[\\d.]+/g) || []).map(Number); return a.length === 3 || (a.length === 4 && a[3] >= 0.3); });
    if (cover) continue;
    img.style.filter = light ? 'brightness(.42) saturate(.9)' : 'brightness(1.15) saturate(.6) opacity(.28)'; veiled++;
  }
} return fixed + veiled * 100; })()`;

// apresentação desenhada pela IA em HTML: limpa, isola (sem script e sem rede) e numa página por slide
const DECK_CSS = `*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}@media screen{html,body{overflow:hidden}}.slide{width:1280px!important;height:720px!important;min-height:0!important;max-height:none!important;min-width:0!important;max-width:none!important;margin:0!important;overflow:hidden!important;position:relative;break-after:page;page-break-after:always}aside.notes{display:none!important}@page{size:1280px 720px;margin:0}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}`;
function deckParts(raw) {
  let h = String(raw).replace(/```[a-z]*\n?/gi, '');
  h = h.replace(/<script[\s\S]*?<\/script\s*>/gi, '').replace(/<\/?(html|head|body|!doctype)[^>]*>/gi, '').replace(/<\/?(meta|base|link|iframe|object|embed|frame)\b[^>]*>/gi, '');
  const sections = h.match(/<section\b[\s\S]*?<\/section\s*>/gi) || [];
  if (sections.length < 2) throw new Error('a IA não devolveu os slides');
  const style = (h.match(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi) || []).join('\n').replace(/@import[^;]*;/gi, '');
  const notes = sections.map(sc => ((sc.match(/<aside class="notes"[^>]*>([\s\S]*?)<\/aside>/i) || [])[1] || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
  return { style, sections, notes };
}
const page = (style, body, extra = '') => `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><style>${DECK_CSS}</style>${style}<style>${extra}</style></head><body>${body}</body></html>`;
async function deckPhotos(sections, dir) { // troca cada <img data-photo="…"> pela foto baixada; devolve os créditos
  const want = [...new Set(sections.join('\n').match(/data-photo\s*=\s*"[^"]{2,80}"/gi) || [])].map(a => a.replace(/^[^"]*"|"$/g, '')).slice(0, 14);
  const got = {}; let next = 0;
  const worker = async () => { while (next < want.length) { const i = next++; got[want[i]] = await commons(want[i], dir, i).catch(() => null); } };
  await Promise.all([worker(), worker(), worker()]); // 3 por vez: mais que isso o Wikimedia recusa
  const uri = {};
  for (const [q, r] of Object.entries(got)) if (r) uri[q] = `data:image/${/\.png$/.test(r.image) ? 'png' : 'jpeg'};base64,` + fs.readFileSync(r.image).toString('base64');
  const fill = sc => sc.replace(/<img\b([^>]*?)data-photo\s*=\s*"([^"]*)"([^>]*)>/gi, (m, a, q, b) => uri[q] ? `<img${a}data-photo="${q}" src="${uri[q]}"${b}>` : `<img style="visibility:hidden"${a}data-photo="${q}"${b}>`); // mantém data-photo: o CSS da IA costuma usar img[data-photo]
  return { sections: sections.map(fill), credits: [...new Set(Object.values(got).filter(Boolean).map(r => r.credit))] };
}

async function render(kind, raw, { out, scratch, deckPy, onStep }) {
  if (kind === 'svg') {
    const png = await svgPng(raw, scratch);
    const p = freeName(out, 'imagem-' + new Date().toISOString().slice(0, 10), '.png');
    fs.writeFileSync(p, png);
    return { file: p, title: '' };
  }
  if (kind === 'pptx') return renderDeck(raw, { out, scratch, deckPy, onStep });
  const data = json(raw);
  if (kind === 'pdf') {
    if (!Array.isArray(data.blocks) || !data.blocks.length) throw new Error('documento sem conteúdo');
    const win = await offscreen(docHtml(data), 900, 1200, scratch);
    try {
      const pdf = await win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true });
      const p = freeName(out, slug(data.title), '.pdf');
      fs.writeFileSync(p, pdf);
      return { file: p, title: data.title };
    } finally { win.destroy(); }
  }
  throw new Error('tipo desconhecido');
}

async function renderDeck(raw, { out, scratch, deckPy, onStep }) {
  const parts = deckParts(raw);
  const title = ((parts.sections[0].match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || parts.sections[0].match(/<h2[^>]*>([\s\S]*?)<\/h2>/i) || [])[1] || 'apresentacao').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const dir = fs.mkdtempSync(path.join(scratch, 'slides-'));
  try {
    onStep?.('photos');
    const { sections, credits } = await deckPhotos(parts.sections, dir);
    const esc1 = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const list = credits.map(c => `<p style="margin:0 0 6px">${esc1(c)}</p>`).join('');
    let placed = false;
    const filled = sections.map(sc => sc.replace(/<div data-credits[^>]*>\s*<\/div>/i, () => { placed = true; return `<div data-credits>${list}</div>`; }));
    // a IA esqueceu o lugar dos créditos: as licenças das fotos pedem crédito, então vão no rodapé do último slide
    if (!placed && credits.length) filled[filled.length - 1] = filled.at(-1).replace(/<\/section\s*>\s*$/i, `<div style="position:absolute;left:48px;right:48px;bottom:26px;z-index:99;font:11px/1.35 'Segoe UI',sans-serif;color:#888;opacity:.9">${esc1(credits.join(' · '))}</div></section>`);
    const body = filled.join('\n');
    onStep?.('build');
    const doc = page(parts.style, body);
    const base = freeName(out, slug(title), '.pdf'), stem = base.slice(0, -4);
    // JS ligado só para o Nyx medir: os scripts da IA já foram tirados e a CSP (default-src 'none') bloqueia qualquer script da página
    const win = await offscreen(doc, 1920, 1080, dir, true);
    const files = [];
    try {
      const fixed = await win.webContents.executeJavaScript(FIT_JS); // slides corrigidos + 100 × fotos escurecidas
      if (fixed) console.log('slides ajustados para caber:', fixed);
      fs.writeFileSync(base, await win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true }));
      files.push(base);
      const imgs = [];
      for (let k = 0; k < sections.length; k++) { // um slide de cada vez na tela, em 1,5× para a imagem sair nítida
        await win.webContents.executeJavaScript(`document.documentElement.style.zoom = 1.5; document.querySelectorAll('section.slide').forEach((s, i) => s.style.display = i === ${k} ? '' : 'none'); 0`);
        await new Promise(r => setTimeout(r, 120));
        const img = await win.webContents.capturePage();
        const pf = path.join(dir, `s${k}.png`); fs.writeFileSync(pf, img.toPNG()); imgs.push({ image: pf, notes: parts.notes[k] });
      }
      const j = path.join(dir, 'slides.json'), p = stem + '.pptx';
      fs.writeFileSync(j, JSON.stringify({ slides: imgs }));
      try { await new Promise((res, rej) => execFile('python', [deckPy, j, p], { windowsHide: true, timeout: 90000 }, (e, so, se) => e ? rej(new Error(String(se || e.message).trim().split('\n').pop())) : res(so))); files.unshift(p); }
      catch (e) { console.warn('pptx não saiu, fica o PDF:', e.message); }
    } finally { win.destroy(); }
    return { file: files[0], files, title, count: sections.length };
  } finally { fs.rm(dir, { recursive: true, force: true }, () => {}); }
}

module.exports = { kindOf, systemFor, render, docHtml, deckParts, THEMES, svgOf, svgPng, reviewPrompt };
