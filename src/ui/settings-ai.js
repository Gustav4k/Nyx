// Ajustes → Inteligência, Claude Code e Erros.
// Ajustes → Erros: cada falha explicada, com o conserto ao lado
function errorFixes(kind, repaint) {
  const b = (label, fn) => h('button', { class: 'btn sm', onclick: async e => { const el = e.currentTarget; el.disabled = true; try { await fn(); } catch (err) { toast('Erro', err.message); } el.disabled = false; } }, label);
  const out = [];
  if (kind.fix === 'ai') out.push(b('Abrir Inteligência', () => go('settings:ai')));
  if (kind.fix === 'perms') out.push(b('Abrir permissões', () => go('settings:perms')));
  if (kind.fix === 'login') out.push(b('Entrar no Claude', () => nyx.call('errors:login')));
  if (kind.fix === 'install-cc') out.push(b('Como instalar', () => nyx.call('open:url', 'https://code.claude.com/docs/en/setup')));
  if (kind.fix === 'newchat') out.push(b('Nova conversa', async () => { await nyx.call('chat:clear', 'nyx'); toast('Conversa', 'Comecei uma conversa nova.'); }));
  if (['ai', 'diagnose'].includes(kind.fix) && S.ai.provider !== 'claude-code') out.push(b('Usar o Claude Code', async () => { if (await confirmDo('Trocar a IA?', 'Suas próximas conversas passam a ser respondidas pelo Claude Code, na sua conta.', 'Trocar')) { await set('ai.provider', 'claude-code'); repaint(); } }));
  return out;
}
// onde pegar a chave de cada serviço
const KEY_URL = { anthropic: 'https://console.anthropic.com/settings/keys', openai: 'https://platform.openai.com/api-keys', gemini: 'https://aistudio.google.com/apikey', groq: 'https://console.groq.com/keys', openrouter: 'https://openrouter.ai/keys', deepseek: 'https://platform.deepseek.com/api_keys', mistral: 'https://console.mistral.ai/api-keys', xai: 'https://console.x.ai', nvidia: 'https://build.nvidia.com/settings/api-keys', together: 'https://api.together.ai/settings/api-keys', fireworks: 'https://fireworks.ai/account/api-keys', cerebras: 'https://cloud.cerebras.ai', sambanova: 'https://cloud.sambanova.ai/apis', perplexity: 'https://www.perplexity.ai/settings/api', cohere: 'https://dashboard.cohere.com/api-keys', huggingface: 'https://huggingface.co/settings/tokens', moonshot: 'https://platform.moonshot.ai/console/api-keys', lmstudio: 'https://lmstudio.ai' };

SET_VIEWS.ai = function (b) {
    const provs = h('div', { class: 'provs' });
    const keyBox = h('div', { class: 'sec' });
    const paintProv = () => {
      provs.replaceChildren(...Object.entries(S.providers).map(([id, p]) => h('button', { class: 'prov' + (S.ai.provider === id ? ' on' : ''), onclick: async () => { await set('ai.provider', id); await set('ai.model', '', true); paintProv(); } },
        h('b', {}, p.name), h('span', {}, id === 'claude-code' ? 'Sem chave · usa sua conta' : id === 'custom' ? (S.ai.customUrl ? S.ai.customUrl.replace(/^https?:\/\//, '').slice(0, 28) : 'Qualquer API compatível') : !p.key ? 'Local · sem chave' : S.secrets[id] ? 'Chave salva ' + S.secrets[id] : 'Precisa de chave'))));
      paintKey();
    };
    // respostas instantâneas: a conversa simples vai a um serviço rápido (o Claude Code continua com as tarefas)
    const turboOpt = () => {
      const box = h('div', { class: 'sec', style: { gap: '8px' } });
      const paint = () => {
        const id = S.ai.turbo, need = id && S.providers[id]?.key && !S.secrets[id];
        const keyIn = h('input', { class: 'field mono', type: 'password', placeholder: 'Cole a chave aqui', autocomplete: 'off', spellcheck: 'false' });
        box.replaceChildren(seg('ai.turbo', [['', 'Desligado'], ['groq', 'Groq'], ['cerebras', 'Cerebras'], ['gemini', 'Gemini'], ['openrouter', 'OpenRouter']], () => paint()),
          need ? h('div', { class: 'row wrap', style: { gap: '8px' } }, keyIn, h('button', { class: 'btn pri', onclick: async () => { try { await nyx.call('secret:set', id, keyIn.value.trim()); keyIn.value = ''; checkKey(id); } catch (e) { toast('Chave', e.message); } } }, 'Salvar'),
            KEY_URL[id] ? h('button', { class: 'btn sm ghost', onclick: () => nyx.call('open:url', KEY_URL[id]) }, 'Onde pego a chave?') : null) : null,
          id && !need ? h('span', { class: 'pill ok' }, 'Ligado: a conversa simples responde em menos de 1 s') : null);
      };
      paint(); nyx.on('settings', () => { if (box.isConnected) paint(); });
      return opt('Respostas instantâneas', 'O Claude Code pode levar vários segundos para responder. Com uma chave grátis da Groq ou da Cerebras, as conversas do dia a dia respondem na hora; tarefas, arquivos e ferramentas continuam no Claude Code.', box, true);
    };
    const paintKey = () => {
      const id = S.ai.provider, p = S.providers[id];
      keyBox.replaceChildren();
      if (id === 'claude-code') { keyBox.append(opt('Usando o Claude Code', 'O Nyx conversa pelo Claude Code instalado no PC, com o seu login. Para tarefas com ferramentas e conectores, use a aba "Claude Code" do chat.', h('span'), true), opt('Rapidez das respostas', 'Rápido responde em poucos segundos; Máximo pensa melhor, mas demora mais.', seg('ai.ccModel', [['haiku', 'Rápido'], ['sonnet', 'Equilibrado'], ['opus', 'Máximo']])), turboOpt()); return; }
      if (id === 'custom') keyBox.append(opt('Endereço da API', 'Qualquer serviço no formato da OpenAI (chat completions). Ex.: https://api.together.xyz/v1 ou http://localhost:1234/v1. A chave é opcional para servidores no seu PC.', textField('ai.customUrl', 'https://…/v1', { mono: true }), true));
      if (p.key) {
        const inp = h('input', { class: 'field mono', type: 'password', placeholder: S.secrets[id] ? 'Chave salva (' + S.secrets[id] + ') — cole outra para trocar' : 'Cole a chave aqui', autocomplete: 'off', spellcheck: 'false' });
        keyBox.append(opt('Chave de API de ' + p.name, 'Guardada cifrada pelo Windows neste PC. Nunca aparece de novo na tela.', h('div', { class: 'keyrow' }, inp,
          h('button', { class: 'btn pri', onclick: async () => { if (!inp.value.trim()) return; try { await nyx.call('secret:set', id, inp.value.trim()); inp.value = ''; checkKey(id); } catch (e) { toast('Chave', e.message); } } }, 'Salvar'),
          S.secrets[id] ? h('button', { class: 'btn danger', onclick: async () => { if (await confirmDo('Apagar a chave?', 'O Nyx deixa de usar ' + p.name + ' até você colar outra.', 'Apagar', true)) nyx.call('secret:set', id, ''); } }, 'Apagar') : h('span')), true),
          KEY_URL[id] ? h('div', {}, h('button', { class: 'btn sm ghost', onclick: () => nyx.call('open:url', KEY_URL[id]) }, 'Onde pego a chave?')) : null);
      }
      const model = h('input', { class: 'field mono', value: S.ai.model, placeholder: id === 'anthropic' ? 'claude-opus-5-5 (padrão)' : 'vazio = escolho um sozinho', list: 'mlist' });
      const dl = h('datalist', { id: 'mlist' });
      model.onchange = () => set('ai.model', model.value.trim());
      keyBox.append(opt('Modelo', 'Deixe vazio para o Nyx escolher.', h('div', { class: 'keyrow' }, model, dl, h('button', { class: 'btn', onclick: async e => { const bt = e.currentTarget; bt.disabled = true; try { const l = await nyx.call('ai:models', id); dl.replaceChildren(...l.map(m => h('option', { value: m }))); toast(l.length + ' modelos', 'Toque no campo para escolher.'); } catch (err) { toast('Modelos', err.message); } bt.disabled = false; } }, 'Listar modelos')), true));
      if (id === 'anthropic') keyBox.append(opt('Esforço de raciocínio', 'Mais esforço = respostas mais pensadas e mais lentas.', seg('ai.effort', [['low', 'Baixo'], ['medium', 'Médio'], ['high', 'Alto'], ['xhigh', 'Muito alto']])));
    };
    b.append(opt('Assistente de configuração', 'Passo a passo para quem não sabe qual IA escolher: testa na hora e mostra o que falta.', h('button', { class: 'btn', onclick: aiWizard }, 'Abrir o assistente')),
      opt('Cérebro do Nyx', 'Quem responde no chat do Nyx, no balão do fantasma e na ilha. Pode trocar quando quiser.', h('div', { class: 'sec' }, provs, h('p', { class: 'ai-note' }, h('b', {}, 'IAs permitidas: '), 'Claude Code (sua conta), Anthropic (Claude), OpenAI (ChatGPT), Google Gemini, Groq, OpenRouter, DeepSeek, Mistral, xAI (Grok), NVIDIA NIM, Together AI, Fireworks AI, Cerebras, SambaNova, Perplexity, Cohere, Hugging Face, Moonshot (Kimi), LM Studio e Ollama. Em “Outra IA” vale qualquer serviço compatível com a OpenAI, como vLLM. Não funcionam serviços com formato próprio, sem esse padrão.')), true), keyBox,
      opt('Personalidade', 'Como o Nyx deve falar e agir com você (ex.: "fale curto e com humor", "me chame de chefe").', textField('ai.persona', 'Escreva aqui…', { area: true }), true),
      opt('O Nyx pode ver dados do PC', 'Uso de CPU/RAM, discos, música e alertas vão junto com suas perguntas para a IA escolhida.', h('div', { class: 'row wrap' }, previewBtn(), sw('perms.aiSeesSystem'))));
    paintProv();
  };

SET_VIEWS.claude = function (b) {
    b.append(opt('Como o Claude Code age', 'Você não está lá para aprovar cada passo, então escolha o limite.', seg('claude.permissionMode', [['auto', 'Auto (recomendado)'], ['acceptEdits', 'Só editar arquivos'], ['plan', 'Só planejar'], ['bypassPermissions', 'Liberdade total']], async v => { if (v === 'bypassPermissions') toast('Cuidado', 'Com liberdade total ele executa qualquer comando sem perguntar.'); }), true),
      opt('Pasta de trabalho', S.claude.cwd || ST.home, h('button', { class: 'btn', html: icon('folder', 15) + 'Escolher…', onclick: async () => { const p = await nyx.call('pick:folder', 'Pasta de trabalho do Claude Code'); if (p) { await set('claude.cwd', p); go('settings:claude'); } } })),
      opt('Modelo', 'Vazio = o Nyx escolhe pela dificuldade (Sonnet no normal, Opus só no difícil) para poupar seus tokens.', textField('claude.model', 'ex.: opus, sonnet, haiku', { mono: true })),
      opt('Lembrar a conversa', 'Continua a mesma sessão do Claude Code entre mensagens.', sw('claude.keepSession')),
      opt('Permitir o Claude Code', 'Desligado, o Nyx nunca chama o Claude Code.', sw('perms.claudeCode')),
      opt('Verificar instalação', null, h('button', { class: 'btn', onclick: () => go('connectors') }, 'Ver status e conectores')));
  };

SET_VIEWS.errors = function (b) {
    const report = h('div', { class: 'list' }), log = h('div', { class: 'list' });
    const paint = async () => {
      const list = await nyx.call('errors:list');
      log.replaceChildren(...(list.length ? list.map(e => {
        const k = NyxErrors.explain(e.detail);
        return h('div', { class: 'item', style: { gridTemplateColumns: 'minmax(0,1fr)', gap: '6px' } },
          h('div', { class: 'row wrap' }, h('span', { class: 'pill' }, e.where), h('b', {}, k.title), h('span', { class: 'sp' }), h('span', { class: 'muted', translate: 'no', style: { fontSize: '12px' } }, new Date(e.at).toLocaleString(LOC()) + (e.n > 1 ? ' · ×' + e.n : ''))),
          h('div', { class: 'd' }, k.what),
          h('div', { class: 'mono muted', translate: 'no', style: { fontSize: '11.5px', overflowWrap: 'anywhere' } }, e.detail),
          h('div', { class: 'row wrap' }, ...errorFixes(k, paint)));
      }) : [h('div', { class: 'empty' }, 'Nenhum erro por aqui. 👌')]));
    };
    const test = h('button', { class: 'btn pri' }, 'Testar agora');
    test.onclick = async () => {
      test.disabled = true; report.replaceChildren(h('div', { class: 'shimmer' }));
      try {
        report.replaceChildren(...(await nyx.call('errors:diagnose')).map(r => {
          const k = r.ok ? null : NyxErrors.explain(r.detail);
          return h('div', { class: 'item' }, h('span', { class: 'pill ' + (r.ok ? 'ok' : '') }, r.ok ? '✓' : '✕'), h('div', { style: { minWidth: 0 } }, h('div', { class: 't' }, r.title), h('div', { class: 'd' }, r.ok ? r.detail : k.what), r.ok ? null : h('div', { class: 'mono muted', translate: 'no', style: { fontSize: '11.5px', overflowWrap: 'anywhere' } }, r.detail)), h('div', { class: 'row wrap' }, ...(r.ok ? [] : errorFixes(k, paint))));
        }));
      } catch (e) { report.replaceChildren(h('div', { class: 'empty' }, e.message)); }
      test.disabled = false;
    };
    b.append(opt('Ver o que está errado', 'Testa a internet e a IA escolhida e mostra o que falhou.', test), report,
      opt('Erros recentes', 'Os últimos erros das conversas e das outras telas, do mais novo ao mais antigo.', h('button', { class: 'btn ghost', onclick: async () => { await nyx.call('errors:clear'); paint(); } }, 'Limpar lista')), log);
    paint(); const off = nyx.on('errors', () => { if (log.isConnected) paint(); else off(); });
  };
