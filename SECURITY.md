# Segurança

## Como avisar de uma falha

Não abra uma issue pública. Use o aviso privado do GitHub: na aba **Security** deste repositório, **Report a vulnerability**. Diga a versão, o que acontece e como reproduzir. É um projeto de uma pessoa só: a resposta não tem prazo garantido, mas falhas de segurança vêm antes das funções novas.

## Versões com correção

Só a release mais recente. O app avisa quando há uma nova.

## Como os dados são guardados

- Ajustes, chaves de API, conversas, senhas do gerenciador de logins e históricos ficam num arquivo cifrado com o DPAPI do Windows (`safeStorage`): só o seu usuário, neste PC, abre. Sem cifra disponível, nada é gravado.
- O backup é cifrado com a senha que você escolher (scrypt + AES-256-GCM).
- As telas rodam isoladas (`sandbox`, `contextIsolation`, sem Node) e só chamam os canais de uma lista; a origem de cada chamada é conferida.
- O Nyx não tem telemetria.

## O que vai para a IA

Vale para o serviço que você escolher em Ajustes → Inteligência (Claude Code, Anthropic, OpenAI, Google, Groq, OpenRouter e os demais): o que você escreve, as últimas mensagens da conversa, os arquivos que você anexar e, só quando você pede, a área da tela selecionada. Dados do PC (CPU, RAM, discos, música, alertas) só vão com a permissão ligada; "Ver o que é enviado" mostra o texto. Cada serviço segue a própria política de dados. Com Ollama ou LM Studio, nada sai do computador.

Os outros acessos à internet estão na tabela de privacidade do [README](README.md#privacidade-o-que-fica-no-pc-e-o-que-sai).

## Limites conhecidos

- **O instalador não é assinado.** O SmartScreen avisa; confira o SHA-256 publicado em cada release.
- **O atualizador confere o SHA-256 publicado pelo GitHub, não uma assinatura própria.** Quem invadisse a conta do repositório poderia publicar uma versão falsa.
- **"Rodar programas em tarefas" (desligado por padrão) executa com as permissões do seu usuário, sem contêiner nem máquina virtual.** Ligado, um arquivo ou página maliciosa pode tentar induzir a IA a rodar comandos.
- **A aba Claude Code** segue o modo escolhido em Ajustes → Claude Code; em "Liberdade total" ele age sem perguntar.
- **Um programa já rodando no seu usuário** pode usar o mesmo DPAPI que o Nyx. A cifra protege contra outros usuários e contra o arquivo copiado, não contra um PC já comprometido.
