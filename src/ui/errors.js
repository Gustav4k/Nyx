// Tradução de erro técnico para gente: o que aconteceu, o que fazer e qual conserto o Nyx oferece.
// Usado pelo processo principal (mensagem no chat) e por Ajustes → Erros. A ordem importa: o primeiro que casar vale.
(function (root) {
const KINDS = [
  { id: 'nocc', re: /Não achei o Claude Code/i, fix: 'install-cc', title: 'O Claude Code não está instalado', what: 'O Nyx usa o Claude Code para conversar e fazer tarefas. Instale-o, ou escolha outra IA em Ajustes → Inteligência.' },
  { id: 'login', re: /\/login|oauth|token (has )?expired|claude auth|not logged in/i, fix: 'login', title: 'É preciso entrar na conta do Claude', what: 'O login do Claude Code venceu ou nunca foi feito. Entre de novo na sua conta.' },
  { id: 'cert', re: /CERT_|UNABLE_TO_VERIFY|SELF_SIGNED|certificate/i, fix: 'diagnose', title: 'A conexão segura foi recusada', what: 'Antivírus que inspeciona a internet, rede da empresa ou relógio errado costumam causar isso. Confira a data e a hora do PC.' },
  { id: 'local', re: /ECONNREFUSED|CONNECTION_REFUSED|nada responde nesse endereço/i, fix: 'ai', title: 'O programa da IA não está aberto', what: 'O Nyx tentou falar com um programa neste PC (LM Studio, Ollama ou um servidor local) e ninguém respondeu. Abra o programa ou escolha outra IA.' },
  { id: 'net', re: /fetch failed|ENOTFOUND|ETIMEDOUT|ECONNRESET|EAI_AGAIN|net::ERR_|network error|connection error|timed? ?out/i, fix: 'diagnose', title: 'Não consegui conectar', what: 'A internet caiu, o serviço não respondeu ou o firewall bloqueou. Teste a conexão e tente de novo.' },
  { id: 'nourl', re: /Falta o endereço|Informe o endereço/i, fix: 'ai', title: 'Falta o endereço da IA', what: 'Você escolheu "Outra IA", mas não informou o endereço dela.' },
  { id: 'keyformat', re: /\bJWT\b|dot delimiter/i, fix: 'ai', title: 'Essa não é a chave certa', what: 'O serviço não reconheceu o que foi colado como chave. Gere uma nova no site dele e copie inteira. As da NVIDIA começam com nvapi-.' },
  { id: 'key', re: /Falta a chave|Cole a chave|\b401\b|\b403\b|invalid.{0,12}api.?key|incorrect api key|unauthorized/i, fix: 'ai', title: 'Problema com a chave de API', what: 'A chave está faltando, errada ou sem permissão. Cole uma chave válida em Ajustes → Inteligência.' },
  { id: 'quota', re: /\b429\b|quota|rate.?limit|insufficient|credit|billing/i, fix: 'ai', title: 'Limite da IA atingido', what: 'A sua conta nesse serviço chegou ao limite ou ficou sem crédito. Espere um pouco ou use outra IA.' },
  { id: 'long', re: /too long|context.?length|maximum context|\b413\b|longo demais/i, fix: 'newchat', title: 'Conversa longa demais', what: 'A conversa passou do tamanho que o modelo aceita. Comece uma conversa nova.' },
  { id: 'model', re: /\b404\b|model.{0,40}(not found|does not exist|decommission)|Nenhum modelo/i, fix: 'ai', title: 'Modelo não encontrado', what: 'O modelo escolhido não existe mais ou não está disponível. Escolha outro em Ajustes → Inteligência.' },
  { id: 'server', re: /\b5\d\d\b|overloaded|service unavailable/i, fix: 'diagnose', title: 'O serviço de IA está com problema', what: 'A falha é do lado do serviço. Espere alguns minutos e tente de novo.' },
  { id: 'perm', re: /desligad[oa] em (Ajustes|Permissões)|está desligad[oa]/i, fix: 'perms', title: 'Função desligada', what: 'Essa ação está desligada nas permissões. Ligue se quiser usar.' },
];
const OTHER = { id: 'other', fix: 'diagnose', title: 'Algo deu errado', what: 'Veja o detalhe abaixo e teste a conexão. Se continuar, reinicie o Nyx.' };
const explain = detail => KINDS.find(k => k.re.test(String(detail || ''))) || OTHER;
// chaves e tokens que um serviço devolva no texto do erro não podem ficar guardados
const redact = s => String(s || '').replace(/\b(sk|gsk|csk|nvapi|hf|xai|pplx)[-_][A-Za-z0-9_-]{6,}|AIza[A-Za-z0-9_-]{10,}/g, '•••')
  .replace(/(bearer|api[-_]?key|token|key)(["'=:\s]+)[A-Za-z0-9._~+/-]{8,}/gi, '$1$2•••').replace(/\/\/[^/\s@]+@/g, '//•••@').slice(0, 300);
// começo conhecido das chaves: só avisa (os serviços podem mudar o formato)
const PREFIX = { anthropic: 'sk-ant-', openai: 'sk-', openrouter: 'sk-or-', groq: 'gsk_', nvidia: 'nvapi-', cerebras: 'csk-', xai: 'xai-', huggingface: 'hf_', perplexity: 'pplx-' };
const oddKey = (provider, value) => Object.hasOwn(PREFIX, provider) && !!value && !String(value).trim().startsWith(PREFIX[provider]);
const api = { KINDS, OTHER, explain, redact, oddKey };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NyxErrors = api;
})(typeof window !== 'undefined' ? window : globalThis);
