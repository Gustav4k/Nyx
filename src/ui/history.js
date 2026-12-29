// Ajustes → Histórico: o que o Nyx fez no PC (sempre a seu pedido), com desfazer quando dá; e a prévia do que vai para a IA.
SET_VIEWS.history = b => {
  const list = h('div', { class: 'list' });
  const paint = async () => {
    const all = await nyx.call('actions:list');
    list.replaceChildren(...(all.length ? all.map(a => {
      const undo = a.undo ? h('button', { class: 'btn sm' }, 'Desfazer') : h('span');
      if (a.undo) undo.onclick = async () => {
        if (!await confirmDo('Desfazer esta ação?', h('p', { class: 'mono', translate: 'no', style: { overflowWrap: 'anywhere' } }, a.detail), 'Desfazer')) return;
        undo.disabled = true; try { await nyx.call('actions:undo', a.id); toast('Histórico', 'Desfeito.'); } catch (e) { toast('Histórico', e.message); } paint();
      };
      return h('div', { class: 'item', style: { gridTemplateColumns: 'minmax(0,1fr) auto' } }, h('div', { style: { minWidth: 0 } },
        h('div', { class: 't' }, a.what), a.detail ? h('div', { class: 'd mono', translate: 'no', style: { overflowWrap: 'anywhere', whiteSpace: 'normal' } }, a.detail) : null,
        h('div', { class: 'muted', translate: 'no', style: { fontSize: '12px' } }, new Date(a.at).toLocaleString(LOC()))), undo);
    }) : [h('div', { class: 'empty' }, 'O Nyx ainda não mudou nada no seu PC.')]));
  };
  b.append(opt('O que o Nyx fez', 'Cada mudança no PC fica anotada aqui, só neste computador. Comandos que a IA rodou em tarefas aparecem como “Tarefa da IA”.',
    h('button', { class: 'btn ghost', onclick: async () => { if (await confirmDo('Limpar o histórico?', 'Só a lista é apagada; nada é desfeito.', 'Limpar', true)) { await nyx.call('actions:clear'); paint(); } } }, 'Limpar histórico')), list);
  paint(); const off = nyx.on('actions', () => { if (list.isConnected) paint(); else off(); });
};

async function aiPreview() {
  const p = await nyx.call('ai:preview');
  const body = h('div', { class: 'sec', style: { gap: '8px' } },
    h('p', { style: { margin: 0 } }, p.on ? 'Está ligado: este texto vai junto de cada pergunta.' : 'Está desligado: nada disto é enviado. Se você ligar, vai este texto.'),
    h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, 'IA escolhida:'), h('b', { translate: 'no' }, p.provider)),
    h('pre', { class: 'mono', translate: 'no', style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: '40vh', overflow: 'auto', margin: 0, fontSize: '12px' } }, p.text),
    h('p', { class: 'muted', style: { margin: 0, fontSize: '12.5px' } }, 'Além disso vão sempre o que você escreve, as últimas mensagens da conversa e os arquivos que você anexar.'));
  await modal({ title: 'O que vai para a IA', ic: 'eye', wide: true, body, buttons: [{ label: 'Fechar', value: null, kind: 'ghost' }] });
}
const previewBtn = () => h('button', { class: 'btn sm ghost', onclick: () => aiPreview().catch(e => toast('Erro', e.message)) }, 'Ver o que é enviado');
