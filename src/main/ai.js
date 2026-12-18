// Cérebros que o Nyx aceita. "claude-code" usa a sua conta do Claude Code (sem chave); os outros usam a chave que você colar.
// Anthropic vai pelo SDK oficial; os demais falam o formato "chat completions" (compatível com OpenAI). Só estes endereços.
const store = require('./store');
const { net } = require('electron');
async function fetch(url, opts) {
  try { return await net.fetch(url, opts); }
  catch (e) { if (opts?.signal?.aborted) throw e; await new Promise(r => setTimeout(r, 800)); return net.fetch(url, opts); }
}
const sdk = require('@anthropic-ai/sdk');
const Anthropic = sdk.Anthropic || sdk.default || sdk;

const PROVIDERS = {
  'claude-code': { name: 'Claude Code (sua conta)', key: false },
  anthropic: { name: 'Anthropic (Claude API)', key: true, model: 'claude-opus-5-5' },
  openai: { name: 'OpenAI', key: true, base: 'https://api.openai.com/v1' },
  gemini: { name: 'Google Gemini', key: true, base: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  groq: { name: 'Groq', key: true, base: 'https://api.groq.com/openai/v1' },
  openrouter: { name: 'OpenRouter', key: true, base: 'https://openrouter.ai/api/v1' },
  deepseek: { name: 'DeepSeek', key: true, base: 'https://api.deepseek.com/v1' },
  mistral: { name: 'Mistral', key: true, base: 'https://api.mistral.ai/v1' },
  xai: { name: 'xAI (Grok)', key: true, base: 'https://api.x.ai/v1' },
  nvidia: { name: 'NVIDIA NIM', key: true, base: 'https://integrate.api.nvidia.com/v1' },
  together: { name: 'Together AI', key: true, base: 'https://api.together.xyz/v1' },
  fireworks: { name: 'Fireworks AI', key: true, base: 'https://api.fireworks.ai/inference/v1' },
  cerebras: { name: 'Cerebras', key: true, base: 'https://api.cerebras.ai/v1' },
  sambanova: { name: 'SambaNova', key: true, base: 'https://api.sambanova.ai/v1' },
  perplexity: { name: 'Perplexity', key: true, base: 'https://api.perplexity.ai', models: ['sonar', 'sonar-pro', 'sonar-reasoning-pro'] },
  cohere: { name: 'Cohere', key: true, base: 'https://api.cohere.ai/compatibility/v1', models: ['command-a-03-2025', 'command-r-plus-08-2024', 'command-r7b-12-2024'] },
  huggingface: { name: 'Hugging Face', key: true, base: 'https://router.huggingface.co/v1' },
  moonshot: { name: 'Moonshot (Kimi)', key: true, base: 'https://api.moonshot.ai/v1' },
  lmstudio: { name: 'LM Studio (no seu PC)', key: false, base: 'http://127.0.0.1:1234/v1' },
  ollama: { name: 'Ollama (no seu PC)', key: false, base: 'http://127.0.0.1:11434/v1' },
  custom: { name: 'Outra IA (compatível com OpenAI)', key: true, custom: true }, // endereço vem dos ajustes (ai.customUrl)
};
const baseOf = p => p.custom ? store.get().settings.ai.customUrl.replace(/\/+$/, '') : p.base;
const needsKey = p => p.key && !p.custom; // "outra IA" pode ser um servidor local sem chave

const CHAT_MODEL = /gpt|claude|gemini|llama|mixtral|mistral|deepseek|grok|qwen|gemma|phi|command|nemotron|kimi|moonshot|glm|sonar|minimax|hermes|granite|olmo|jamba|yi-|solar|nemo|oss/i;
const NOT_CHAT = /embed|whisper|tts|audio|image|dall|moderation|rerank|transcri|vision-preview|guard|realtime|search/i;

async function listModels(provider) {
  const p = PROVIDERS[provider];
  if (!p || provider === 'claude-code') return [];
  const key = store.secret(provider);
  if (p.custom && !baseOf(p)) throw new Error('Informe o endereço da API primeiro.');
  if (needsKey(p) && !key) throw new Error('Cole a chave de ' + p.name + ' primeiro.');
  if (p.models) return p.models; // sem lista pública de modelos
  if (provider === 'anthropic') {
    const page = await new Anthropic({ apiKey: key, fetch }).models.list({ limit: 100 });
    return page.data.map(m => m.id);
  }
  const r = await fetch(baseOf(p) + '/models', { headers: key ? { Authorization: 'Bearer ' + key } : {} });
  if (!r.ok) throw new Error(p.name + ' respondeu ' + r.status);
  const j = await r.json();
  return (j.data || []).map(m => String(m.id)).filter(id => (p.custom || CHAT_MODEL.test(id)) && !NOT_CHAT.test(id)).sort();
}

// modelo vazio = escolhe um sozinho na lista do provedor (nomes padrão saem de linha com frequência)
// lista de modelos guardada por 1 h: antes cada mensagem buscava a lista de novo (uma ida e volta a mais antes de responder)
const FAST = {
  groq: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-20b'],
  cerebras: ['llama-3.3-70b', 'llama3.1-8b', 'gpt-oss-120b'],
  gemini: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'],
  openrouter: ['google/gemini-2.5-flash', 'openai/gpt-4o-mini', 'meta-llama/llama-3.3-70b-instruct'],
  openai: ['gpt-4o-mini', 'gpt-4.1-mini'], deepseek: ['deepseek-chat'], mistral: ['mistral-small-latest'], xai: ['grok-3-mini'],
  nvidia: ['meta/llama-3.3-70b-instruct'], together: ['meta-llama/Llama-3.3-70B-Instruct-Turbo'], sambanova: ['Meta-Llama-3.3-70B-Instruct'],
};
const SLOW = /thinking|reason|preview|exp|r1|o1|o3|deep-research|vision|guard|tts|embed|compound|agent|search|allam/i;
const modelCache = new Map();
async function pickModel(provider) {
  const s = store.get().settings.ai;
  if (s.model && provider === s.provider) return s.model; // o modelo escolhido vale só para o cérebro principal (não para o modo instantâneo)
  if (PROVIDERS[provider].model) return PROVIDERS[provider].model;
  const c = modelCache.get(provider);
  if (c && Date.now() - c.at < 3600e3) return c.model;
  const list = await listModels(provider);
  if (!list.length) throw new Error('Nenhum modelo de conversa encontrado em ' + PROVIDERS[provider].name + '. Escolha um nos ajustes.');
  // modelos rápidos conhecidos primeiro; nunca agentes/raciocínio lentos (ex.: "compound-beta-mini" da Groq pesquisa na web e demora)
  const ok = list.filter(m => !SLOW.test(m));
  const model = (FAST[provider] || []).find(m => list.includes(m)) || ok.find(m => /flash|mini|small|instant|turbo|8b|70b|haiku|chat/i.test(m)) || ok[0] || list[0];
  modelCache.set(provider, { model, at: Date.now() });
  return model;
}

// Conversa em fluxo: onDelta(texto) a cada pedaço. Devolve o texto completo.
async function chat({ provider, system, messages, onDelta, signal }) {
  const p = PROVIDERS[provider];
  if (!p || provider === 'claude-code') throw new Error('provedor inválido');
  const key = store.secret(provider);
  if (p.custom && !baseOf(p)) throw new Error('Falta o endereço da API. Vá em Ajustes → Inteligência.');
  if (needsKey(p) && !key) throw new Error('Falta a chave de API de ' + p.name + '. Vá em Ajustes → Inteligência.');
  const model = await pickModel(provider);
  const effort = store.get().settings.ai.effort;

  if (provider === 'anthropic') {
    const client = new Anthropic({ apiKey: key, fetch });
    const gen5 = /^claude-(opus|sonnet|haiku|fable|mythos)-5/.test(model);
    const fallback = /^claude-(opus-5-5|sonnet-5-5|fable-5|opus-5$)/.test(model);
    const body = { model, max_tokens: 16000, system, messages };
    if (gen5) body.output_config = { effort };
    if (fallback) { body.betas = ['server-side-fallback-2026-07-01']; body.fallbacks = 'default'; }
    const stream = (fallback ? client.beta.messages : client.messages).stream(body, { signal });
    stream.on('text', t => onDelta(t));
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') return '_(O modelo recusou este pedido' + (msg.stop_details?.explanation ? ': ' + msg.stop_details.explanation : '') + '.)_';
    return msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
  }

  const r = await fetch(baseOf(p) + '/chat/completions', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
    body: JSON.stringify({ model, stream: true, messages: [{ role: 'system', content: system }, ...messages] }),
  });
  if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error(p.name + ' respondeu ' + r.status + ': ' + t.slice(0, 200)); }
  const reader = r.body.getReader(), dec = new TextDecoder();
  let buf = '', full = '';
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const d = line.slice(5).trim(); if (d === '[DONE]') continue;
      try { const t = JSON.parse(d).choices?.[0]?.delta?.content; if (t) { full += t; onDelta(t); } } catch {}
    }
  }
  return full;
}

// Imagem de verdade: OpenAI (gpt-image-1) ou Google (Gemini imagem), com a chave que o usuário colou. Tenta na ordem.
async function image(prompt, signal) {
  const errs = [];
  for (const prov of ['openai', 'gemini']) {
    const key = store.secret(prov);
    if (!key) continue;
    try {
      if (prov === 'openai') {
        const r = await fetch('https://api.openai.com/v1/images/generations', { method: 'POST', signal, headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'gpt-image-1', prompt, size: '1024x1024' }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.data?.[0]?.b64_json) throw new Error(j.error?.message || 'resposta ' + r.status);
        return { buf: Buffer.from(j.data[0].b64_json, 'base64'), ext: 'png' };
      }
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent', { method: 'POST', signal, headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) });
      const j = await r.json().catch(() => ({}));
      const part = (j.candidates?.[0]?.content?.parts || []).find(x => x.inlineData?.data);
      if (!r.ok || !part) throw new Error(j.error?.message || 'não devolveu imagem (' + r.status + ')');
      return { buf: Buffer.from(part.inlineData.data, 'base64'), ext: /jpe?g/.test(part.inlineData.mimeType || '') ? 'jpg' : 'png' };
    } catch (e) { if (signal?.aborted) throw e; errs.push(PROVIDERS[prov].name + ': ' + e.message); }
  }
  throw new Error(errs.join(' · ') || 'nenhuma chave de imagem (OpenAI ou Gemini)');
}

module.exports = { PROVIDERS, chat, listModels, image };
