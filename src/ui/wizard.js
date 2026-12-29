// Assistente da IA para quem não é técnico: três caminhos, cada um testado na hora.
const trw = t => NyxI18n.tr(t, S.lang);
// testa a IA e devolve a frase para mostrar (com a explicação do erro em linguagem simples)
async function testAI(id) {
  try { await nyx.call('ai:test', id); return { ok: true, text: trw('Funcionou.') }; }
  catch (e) { const k = NyxErrors.explain(e.message); return { ok: false, text: trw(k.title) + '. ' + trw(k.what) }; }
}
// depois de salvar uma chave em Ajustes: confere na hora se ela funciona
async function checkKey(id) {
  toast('Chave salva', 'Testando…');
  const r = await testAI(id);
  toast(r.ok ? 'Chave funcionando' : 'A chave não funcionou', r.text);
}
async function aiWizard() {
  const status = h('p', { role: 'status', style: { margin: 0, minHeight: '1.4em' } });
  const say = t => { status.textContent = t; };
  const use = async id => { await set('ai.provider', id); await set('ai.model', '', true); };
  const tryUse = async (id, btn) => {
    btn.disabled = true; say(trw('Testando…'));
    const r = await testAI(id);
    if (r.ok) await use(id);
    say(r.ok ? trw('Funcionou. O Nyx já está usando essa IA.') : r.text); btn.disabled = false;
  };
  const card = (title, text, ...rows) => h('div', { class: 'card', style: { padding: '12px', display: 'grid', gap: '8px' } }, h('b', {}, title), h('span', { class: 'muted', style: { fontSize: '12.5px' } }, text), ...rows);

  const cc = h('button', { class: 'btn' }, 'Testar e usar');
  cc.onclick = () => tryUse('claude-code', cc);

  const ids = Object.entries(S.providers).filter(([id, p]) => p.key && id !== 'custom');
  const pick = h('select', { class: 'field', 'aria-label': 'Serviço', translate: 'no' }, ...['gemini', 'groq', ...ids.map(x => x[0]).filter(x => !['gemini', 'groq'].includes(x))].map(id => h('option', { value: id }, S.providers[id].name)));
  const key = h('input', { class: 'field mono', type: 'password', placeholder: 'Cole a chave aqui', autocomplete: 'off', spellcheck: 'false' });
  const go2 = h('button', { class: 'btn pri' }, 'Testar e usar');
  go2.onclick = async () => {
    const v = key.value.trim(); if (!v) return say(trw('Cole a chave aqui'));
    try { await nyx.call('secret:set', pick.value, v); key.value = ''; await tryUse(pick.value, go2); } catch (e) { say(e.message); }
  };

  const local = h('button', { class: 'btn' }, 'Procurar o Ollama e usar');
  local.onclick = async () => {
    local.disabled = true; say(trw('Testando…'));
    try {
      const models = await nyx.call('ai:models', 'ollama');
      if (!models.length) say(trw('O Ollama está aberto, mas sem modelo. Toque em “Baixar um modelo”.'));
      else { await use('ollama'); say(trw('Funcionou. O Nyx já está usando essa IA.')); }
    } catch { say(trw('O Ollama não está aberto. Instale, abra e tente de novo.')); }
    local.disabled = false;
  };
  // os botões de instalar/baixar confirmam na própria linha: um segundo toque faz (o assistente já é uma janela)
  const twice = (label, warn, fn) => {
    const b = h('button', { class: 'btn ghost' }, label); let armed = false;
    b.onclick = async () => {
      if (!armed) { armed = true; say(trw(warn)); b.textContent = trw('Toque de novo para confirmar'); return; }
      armed = false; b.textContent = trw(label); b.disabled = true; try { await fn(); } catch (e) { say(e.message); } b.disabled = false;
    };
    return b;
  };
  const install = twice('Instalar o Ollama', 'Instala o Ollama pelo winget (cerca de 1 GB). Ao continuar, você aceita a licença dele.', async () => {
    say(trw('Instalando… pode levar alguns minutos.'));
    say(await nyx.call('fix:install', 'Ollama.Ollama') === 'sem-winget' ? trw('Este Windows não tem o winget. Baixe o Ollama em ollama.com.') : trw('Instalado. Abra o Ollama e toque em “Baixar um modelo”.'));
  });
  const pull = twice('Baixar um modelo', 'Baixa o modelo llama3.2 (cerca de 2 GB) para o Ollama.', async () => {
    say(trw('Baixando o modelo… pode demorar.')); await nyx.call('ollama:pull'); await use('ollama'); say(trw('Funcionou. O Nyx já está usando essa IA.'));
  });

  const body = h('div', { class: 'sec', style: { gap: '10px' } },
    card('Claude Code (sem chave)', 'Se você já usa o Claude Code neste PC, é só testar.', h('div', { class: 'row wrap' }, cc)),
    card('Com uma chave de API', 'Gemini e Groq têm plano gratuito. A chave fica cifrada neste PC.', pick, key,
      h('div', { class: 'row wrap' }, go2, h('button', { class: 'btn sm ghost', onclick: () => nyx.call('open:url', KEY_URL[pick.value]).catch(e => say(e.message)) }, 'Onde pego a chave?'))),
    card('No meu PC, sem chave', 'Com o Ollama a IA roda no seu computador e nada é enviado para fora. Precisa de um PC com boa memória.', h('div', { class: 'row wrap' }, local, install, pull)),
    status);
  await modal({ title: 'Escolher a IA', ic: 'spark', wide: true, body, buttons: [{ label: 'Fechar', value: null, kind: 'ghost' }] });
}
