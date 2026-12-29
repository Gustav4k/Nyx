# Nyx

[![CI](https://github.com/Gustav4k/Nyx/actions/workflows/ci.yml/badge.svg)](https://github.com/Gustav4k/Nyx/actions/workflows/ci.yml)
[![Versão](https://img.shields.io/github/v/release/Gustav4k/Nyx?label=vers%C3%A3o)](https://github.com/Gustav4k/Nyx/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Gustav4k/Nyx/total)](https://github.com/Gustav4k/Nyx/releases)

Agente pessoal para Windows: ilha dinâmica no topo da tela, mascote 3D, chat com voz e cuidado do PC.

![O mascote e a ilha do Nyx](docs/nyx.gif)

| Início | Permissões |
|---|---|
| ![Tela inicial](docs/inicio.png) | ![Permissões](docs/permissoes.png) |

## O que ele faz

- **Conversa** com IA própria (via Claude Code), com a sua chave de API (Anthropic, OpenAI, Gemini, Groq, OpenRouter e outras) ou com o Ollama no próprio PC. Um assistente ajuda a escolher e testa na hora.
- **Manda tarefas** para o Claude Code e abre pedidos no Claude Cowork.
- **Cria arquivos**: apresentações (PowerPoint e PDF) desenhadas pela IA, PDFs e imagens. Word, Excel, gráficos e vídeos pedem a permissão "Rodar programas em tarefas".
- **Cuida do PC**: procura vírus com o antivírus do Windows, mostra o que ocupa o disco, o que deixa o PC lento e o que inicia com o Windows.
- **Libera RAM e espaço por você**: fecha o que você marcar, desliga a inicialização, comprime pastas, liga a limpeza do Windows e instala ferramentas conhecidas pelo winget.
- **Histórico de ações**: o que o Nyx mudou no PC fica anotado, com "Desfazer" quando dá.
- **Voz natural** que roda no próprio PC (Piper) e comando de voz (Whisper).
- **Ilha dinâmica** e **mascote 3D** (pode desligar), mascote a partir de uma imagem, tema escuro personalizável e 6 idiomas.
- **Explica um pedaço da tela** quando você pede (Alt+Shift+E; vem desligado).
- **Backup com senha**, aba **Erros** com o conserto ao lado e aviso de atualizações.

Nada é apagado ou mudado sem você confirmar.

## Privacidade: o que fica no PC e o que sai

**Fica só no seu PC**, num arquivo cifrado pelo Windows (DPAPI): chaves de API, senhas, conversas, ajustes, histórico de ações e de erros. Imagens do mascote e vozes ficam na pasta de dados do Nyx. O áudio do microfone é transcrito no próprio PC. O Nyx não tem telemetria.

**Sai para a IA que você escolher** (Anthropic, OpenAI, Google etc., ou o Claude Code na sua conta): o que você escreve, as últimas mensagens da conversa, os arquivos que você anexar e, só se você usar, a área da tela selecionada. Dados do PC (CPU, RAM, discos, música, alertas) só vão com a permissão "IA pode ver dados do PC", desligada em instalações novas; o botão "Ver o que é enviado" mostra o texto exato. Com o Ollama ou o LM Studio, nada disso sai do computador.

**Outros acessos à internet:**

| Para quê | Endereço | O que vai |
|---|---|---|
| Atualizações | github.com | nada além do pedido |
| Clima | open-meteo.com | a latitude e longitude da cidade |
| Cidade (só na 1ª abertura) | get.geojs.io | o seu IP |
| Voz e reconhecimento (1ª vez, com aviso do tamanho) | github.com, huggingface.co | nada além do pedido |
| Fotos em apresentações | wikimedia.org | o termo procurado |
| Instalar programas ou o Ollama (quando você pede) | winget, ollama.com | nada além do pedido |
| Conectores (quando você abre) | claude.ai | o seu login no claude.ai, numa janela isolada |

**Nunca sai:** senhas guardadas no Nyx e chaves de um serviço para outro.

### O que pede a sua atenção

- **Rodar programas em tarefas** vem desligado. Ligado, a IA roda Python, Node e outros programas com as mesmas permissões do seu usuário. Não há isolamento (contêiner ou máquina virtual).
- A aba **Claude Code** segue o modo que você escolher em Ajustes → Claude Code.
- O instalador **não é assinado**: o SmartScreen avisa na primeira vez. Confira o SHA-256 publicado em cada release.

## Instalar

Baixe o `Nyx-Setup-x.y.z.exe` na página de [Releases](../../releases) e execute.

## Se algo der errado

Abra **Ajustes → Erros** e toque em "Testar agora". Para recomeçar do zero, "Apagar tudo" em Ajustes → Dados e privacidade; para não perder nada, faça antes um backup na mesma tela.

## Rodar a partir do código

```powershell
npm install
npm start
```

Testes: `npm test` (lógica e IPC) e `npm run test:ui` (abre o app num perfil temporário e confere as telas). Instalador: `npm run dist`.

## Licença

Todos os direitos reservados. Mudanças por versão no [CHANGELOG](CHANGELOG.md); para avisar de uma falha, veja o [SECURITY](SECURITY.md). O modelo de recorte `assets/u2netp.onnx` é o U²-Net, sob Apache 2.0 (ver `assets/u2netp-LICENSE.txt`).
