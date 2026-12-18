# Nyx

Agente pessoal para Windows: ilha dinâmica no topo da tela, mascote 3D, chat com voz e cuidado do PC.

## O que ele faz

- **Conversa** com IA própria (via Claude Code) ou com a sua chave de API (Anthropic, OpenAI, Gemini, Groq, OpenRouter e outras).
- **Manda tarefas** para o Claude Code e abre pedidos no Claude Cowork.
- **Cria arquivos**: apresentações (PowerPoint e PDF) desenhadas pela IA, PDFs, imagens, Word e Excel.
- **Cuida do PC**: procura vírus com o antivírus do Windows, mostra o que ocupa o disco, o que deixa o PC lento e o que inicia com o Windows.
- **Voz natural** que roda no próprio PC (Piper) e comando de voz.
- **Ilha dinâmica** e **mascote 3D** (pode desligar), tema escuro personalizável e 6 idiomas (abre no idioma do Windows).
- **Clima da sua cidade**: na primeira abertura o Nyx estima a cidade pelo IP (get.geojs.io), conferida pelo fuso do PC; dá para trocar em Ajustes → Clima.
- **Mascote a partir de uma imagem**, com o fundo recortado por IA no próprio PC, editor de recorte e falas escritas por você.
- **Libera RAM e espaço por você**: fecha o que você marcar, desliga a inicialização, comprime pastas, liga a limpeza do Windows e instala ferramentas conhecidas pelo winget, sempre perguntando antes.
- **Explica um pedaço da tela** quando você pede (Alt+Shift+E; vem desligado): você escolhe a área e pode fazer uma pergunta.
- **Backup com senha** dos ajustes, chaves, conversas, logins, falas e imagens do mascote.
- **Aba Erros** em Ajustes: explica cada falha em linguagem simples, testa a internet e a IA escolhida e oferece o conserto.
- **Avisa de atualizações** publicadas aqui no GitHub.

Nada é apagado ou mudado sem você confirmar. Chaves de API e conversas ficam cifradas no seu usuário do Windows.

## Instalar

Baixe o `Nyx-Setup-x.y.z.exe` na página de [Releases](../../releases) e execute.

## Rodar a partir do código

```powershell
npm install
npm start
```

Testes: `npm test` (lógica) e `npm run test:ui` (abre o app num perfil temporário e confere as telas). Instalador: `npm run dist`.

## Licença

MIT. O modelo de recorte `assets/u2netp.onnx` é o U²-Net, sob Apache 2.0 (ver `assets/u2netp-LICENSE.txt`).
