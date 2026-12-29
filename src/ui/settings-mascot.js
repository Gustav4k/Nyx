// Ajustes → Mascote: imagem importada, falas próprias e a tela.
// Mascote de imagem: galeria das imagens importadas, importar nova, modo (recortada, oval, original) e personalidade
let picBusy = false, picDrop = null; // picDrop: importador da galeria aberta (arrastar e colar só valem quando ela está na tela)
async function importPicture(f) {
  if (picBusy) return; picBusy = true;
  try {
    f ||= await nyx.call('mascot:pick'); if (!f) return;
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Não consegui abrir essa imagem.')); i.src = f.url; });
    const k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    toast('Mascote', 'Recortando o fundo…');
    const cut = await smartCut(c);
    const r = await nyx.call('mascot:save', { name: f.name, orig: c.toDataURL('image/png'), cut: cut.ok ? cut.canvas.toDataURL('image/png') : null, mode: cut.ok ? 'cut' : 'oval' });
    // o editor abre ANTES de trocar o mascote: trocar a imagem recarrega o painel e fecharia o editor
    try { await cutEditor(r.id); } catch (e) { toast('Mascote', e.message); }
    const mode = (await nyx.call('mascot:list')).find(x => x.id === r.id)?.mode || r.mode;
    await nyx.call('settings:many', [['mascot.kind', 'picture'], ['mascot.image', r.id], ['mascot.imageMode', mode]]);
    return cut.ok;
  } finally { picBusy = false; }
}
// imagem arrastada ou colada → mesmo caminho do seletor de arquivo (tipo e tamanho conferidos aqui e de novo no processo principal)
function fileToPicture(file) {
  return new Promise((res, rej) => {
    if (!file || !/^image\/(png|jpeg|webp|gif|bmp)$/.test(file.type)) return rej(new Error('Isso não parece uma imagem (PNG, JPG, WebP, GIF ou BMP).'));
    if (file.size > 15e6) return rej(new Error('A imagem é grande demais (máximo 15 MB).'));
    const r = new FileReader(); r.onerror = () => rej(new Error('Não consegui ler a imagem.')); r.onload = () => res({ name: String(file.name || 'Imagem colada').replace(/\.[a-z0-9]+$/i, '').slice(0, 40) || 'Imagem', url: r.result }); r.readAsDataURL(file);
  });
}
const picLive = () => picDrop && picDrop.isConnected;
window.addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); if (picLive()) picDrop.classList.add('drop'); } });
window.addEventListener('dragleave', e => { if (picLive() && !e.relatedTarget) picDrop.classList.remove('drop'); });
window.addEventListener('drop', async e => {
  if (e.defaultPrevented || !e.dataTransfer?.files.length) return; e.preventDefault(); // fora do chat e da galeria: não deixa o Chromium abrir o arquivo na janela
  if (!picLive()) return; picDrop.classList.remove('drop');
  try { await importPicture(await fileToPicture(e.dataTransfer.files[0])); } catch (err) { toast('Mascote', err.message); }
});
window.addEventListener('paste', async e => {
  const it = [...(e.clipboardData?.items || [])].find(x => x.kind === 'file' && x.type.startsWith('image/')); if (!it || !picLive()) return;
  e.preventDefault(); try { await importPicture(await fileToPicture(it.getAsFile())); } catch (err) { toast('Mascote', err.message); }
});
function pictureCard() {
  const grid = h('div', { class: 'picgrid' }), box = h('div', { class: 'card dropzone', style: { gridColumn: '1 / -1', minWidth: 0, display: 'grid', gap: '12px', padding: '14px' } }); // linha inteira: o .card padrão ocupa 4 colunas e numa área de 1 coluna isso espremia tudo
  const paint = async () => {
    const list = await nyx.call('mascot:list'), cur = S.mascot.image;
    grid.replaceChildren(...(list.length ? list.map(x => h('div', { class: 'pic' + (x.id === cur ? ' on' : '') },
      h('button', { class: 'thumb', 'aria-label': x.name, onclick: () => nyx.call('settings:many', [['mascot.image', x.id], ['mascot.imageMode', x.mode]]).catch(e => toast('Mascote', e.message)) }, h('img', { src: x.thumb, alt: '' })),
      h('span', { class: 'ell', translate: 'no', style: { maxWidth: '100%', fontSize: '12px' } }, x.name),
      h('button', { class: 'btn sm ghost', 'aria-label': 'Apagar', html: icon('trash', 13), onclick: async () => { if (await confirmDo('Apagar esta imagem?', h('p', { translate: 'no' }, x.name), 'Apagar', true)) { await nyx.call('mascot:remove', x.id); paint(); } } })))
      : [h('div', { class: 'muted' }, 'Nenhuma imagem ainda. Escolha uma abaixo.')]));
  };
  picDrop = box; paint();
  const modeSeg = h('div', { class: 'seg' }, ...[['cut', 'Recortada'], ['oval', 'Oval esfumada'], ['full', 'Original']].map(([m, l]) => {
    const b = h('button', { class: S.mascot.imageMode === m ? 'on' : '' }, l);
    b.onclick = async () => { try { if (S.mascot.image) await nyx.call('mascot:mode', S.mascot.image, m); await set('mascot.imageMode', m); } catch (e) { toast('Mascote', e.message); } };
    return b; }));
  const edt = h('button', { class: 'btn', html: icon('edit', 15) + 'Editar recorte…' });
  edt.onclick = async () => { if (!S.mascot.image) return toast('Mascote', 'Escolha uma imagem na galeria primeiro.'); edt.disabled = true; try { await cutEditor(S.mascot.image); paint(); } catch (e) { toast('Mascote', e.message); } edt.disabled = false; };
  const imp = h('button', { class: 'btn pri', html: icon('plus', 15) + 'Escolher imagem…' });
  imp.onclick = async () => { imp.disabled = true; try { const ok = await importPicture(); if (ok === false) toast('Imagem importada', 'O fundo não deu para recortar sozinho: usei a moldura oval.'); } catch (e) { toast('Mascote', e.message); } imp.disabled = false; };
  box.append(h('h3', { style: { margin: 0 } }, 'Imagem do mascote'), grid,
    h('p', { class: 'muted', style: { margin: 0, fontSize: '12.5px' } }, 'Qualquer imagem (PNG, JPG, WebP…) vira um mascote animado: respira, o cabelo balança, ela olha para o mouse, pula, gira e reage. Escolha um arquivo, arraste a imagem para este cartão ou cole com Ctrl+V. O fundo é recortado por uma IA que roda no seu PC, e as imagens ficam só nele.'),
    h('div', { class: 'row wrap' }, imp, edt), h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, 'Mostrar'), modeSeg),
    h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, 'Personalidade'), seg('mascot.persona', [['tsun', 'Tsundere'], ['cute', 'Fofinha'], ['dark', 'Sombria']])));
  return box;
}
// Falas próprias: o que o mascote diz em cada situação (em branco = as falas da personalidade)
const PERSONA_FIELDS = [['greeting', 'Ao clicar nele'], ['pet', 'Carinho'], ['tickle', 'Cócegas (rodinha do mouse)'], ['throw', 'Ao ser jogado'], ['land', 'Ao pousar'], ['trick', 'Depois de um truque'], ['music', 'Com música tocando'], ['sleep', 'Indo dormir'], ['wake', 'Acordando'], ['joke', 'Piadas'], ['idle', 'Falas soltas, de vez em quando']];
function personaCard() {
  const box = h('div', { class: 'sec', style: { gap: '10px', marginTop: '10px' } });
  nyx.call('persona:get').then(cur => {
    const fields = PERSONA_FIELDS.map(([k, label]) => { const a = h('textarea', { class: 'field', rows: 2, maxlength: 4800, placeholder: 'Uma fala por linha', 'aria-label': label }); a.value = (cur[k] || []).join('\n'); return { k, label, a }; });
    const save = async msg => { try { const saved = await nyx.call('persona:save', Object.fromEntries(fields.map(f => [f.k, f.a.value.split('\n')]))); fields.forEach(f => { f.a.value = (saved[f.k] || []).join('\n'); }); toast('Mascote', msg); } catch (e) { toast('Mascote', e.message); } };
    box.append(...fields.map(f => h('label', { class: 'sec', style: { gap: '4px' } }, h('span', { class: 'muted' }, f.label), f.a)),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn pri', onclick: () => save('Falas salvas.') }, 'Salvar falas'),
        h('button', { class: 'btn ghost', onclick: async () => { if (await confirmDo('Apagar as suas falas?', 'O mascote volta a usar as falas da personalidade.', 'Apagar', true)) { fields.forEach(f => { f.a.value = ''; }); save('Voltei às falas originais.'); } } }, 'Limpar tudo')));
  });
  return opt('Falas próprias', 'Escreva o que o mascote diz em cada situação, uma fala por linha (até 30 por caixa). Onde ficar em branco, valem as falas da personalidade.', h('details', { style: { width: '100%' } }, h('summary', { class: 'btn', style: { width: 'fit-content' } }, 'Editar falas'), box), true);
}

SET_VIEWS.mascot = function (b) {
    b.append(opt('Mostrar o fantasma', 'O corpo 3D do Nyx na área de trabalho. Dica: arraste para mudar de lugar; clique para conversar; clique direito abre isto aqui.', sw('mascot.enabled')),
      mascotPreview(),
      opt('Qual mascote', 'Todos em 3D e com a mesma voz. A Sombra ☠ é o ranzinza: tem rosto próprio (olhos bravos), reage com raiva e deixa o Nyx todo em preto e cinza.', wrapSeg('mascot.kind', MASCOT_OPTS.kind), true),
      ...(S.mascot.kind === 'picture' ? [pictureCard()] : []),
      opt('Expressão', 'O jeito da boca. Ele ainda reage sozinho: fica feliz ao terminar, abre a boca ao ouvir e fala mexendo a boca.', wrapSeg('mascot.face', MASCOT_OPTS.face), true),
      opt('Textura', 'O material do corpo: fosco como um bonequinho, cromado, vidro, veludo…', wrapSeg('mascot.texture', MASCOT_OPTS.texture), true),
      opt('Olhos', null, wrapSeg('mascot.eyes', MASCOT_OPTS.eyes), true),
      opt('Acessório', null, wrapSeg('mascot.hat', MASCOT_OPTS.hat), true),
      opt('Bochechas rosadas', null, sw('mascot.blush')),
      opt('Cor', 'A cor do corpo (na textura Ouro, o dourado vem da própria textura).', colorPick('mascot.color', ['#d8e6ff', '#ffffff', '#9fc0ff', '#7aa7ff', '#c9b8ff', '#ffd9a8', '#b8ffe0', '#ffb3c1']), true),
      opt('Tamanho', null, range('mascot.size', 0.6, 1.8, 0.05, v => Math.round(v * 100) + '%')),
      personaCard(),
      opt('Balões de fala', 'Dicas do seu dia (alarme, lembretes, tarefas, clima), avisos e respostas em balões.', sw('mascot.talk')),
      opt('Palavrões da Sombra', 'A Sombra solta uns palavrões quando está irritada (só ela). Desligue se preferir.', sw('mascot.swear')),
      opt('Truques e brincadeiras', 'Pula, gira, acena e dança com música. Passe o mouse de um lado para o outro em cima dele para fazer carinho, use a rodinha para cócegas e arremesse arrastando rápido.', sw('mascot.tricks')),
      opt('Falar em voz alta', 'Lê as respostas em voz alta (escolha a voz em Ajustes → Voz).', sw('mascot.tts')),
      opt('Passear pela tela', null, sw('mascot.wander')), opt('Olhar para o mouse', null, sw('mascot.followMouse')), opt('Dormir de madrugada', 'Também cochila quando você fica longe do PC.', sw('mascot.sleepAtNight')));
  };
