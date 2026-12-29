# Mudanças

O que mudou em cada versão. Os instaladores estão em [Releases](https://github.com/Gustav4k/Nyx/releases).

## 1.6.1 (2026-12-29)

- Corrigido: na janela menor, a saudação com nome de usuário longo e alguns rótulos de Aparência passavam da borda.

## 1.6.0 (2026-12-29)

- Tarefas da IA não rodam programas por padrão. Para criar Word, Excel, gráficos e vídeos, ligue "Rodar programas em tarefas" em Ajustes → Permissões.
- Em instalações novas, os dados do PC não vão para a IA; o botão "Ver o que é enviado" mostra o texto exato.
- Ajustes → Histórico: o que o Nyx mudou no PC, com Desfazer quando dá.
- Assistente para escolher a IA (Claude Code, chave de API ou Ollama), testando na hora.
- Aviso do tamanho antes de baixar voz ou reconhecimento de voz.
- Reforços de segurança e README novo.

## 1.5.2 (2026-12-18)

- Nas conversas, cada mensagem pode ser copiada.
- Suas mensagens podem ser editadas: ao reenviar, a antiga e o que veio depois são substituídos.
- Corrigido: o título do cartão Agora vazava em francês.

## 1.5.1 (2026-12-18)

- Nova aba Ajustes → Erros: explica cada falha em linguagem simples, testa a internet e a IA escolhida e oferece o conserto.
- Erros no chat corrigidos: as IAs por chave agora usam a rede do Windows (proxy e certificados) e tentam de novo se a conexão falhar.
- Se a resposta instantânea falhar, o Claude Code responde.
- O Nyx avisa quando a chave colada não parece ser do serviço escolhido.

## 1.5.0 (2026-12-15)

- O Nyx agora libera RAM e espaço por você, sempre perguntando antes.
- Desempenho: fecha os programas que você marcar, desliga o que abre com o Windows e reinicia o PC.
- Espaço: limpa o lixo, liga a limpeza automática do Windows, comprime uma pasta e deixa o OneDrive só na nuvem.
- Instala 7-Zip, BleachBit e Bulk Crap Uninstaller com um clique, pelo instalador oficial do Windows.

## 1.4.0 (2026-12-12)

- Explicar a tela agora deixa você escolher só uma área e fazer uma pergunta sobre ela.
- Backup e restauração com senha: ajustes, chaves, conversas, logins, falas e imagens do mascote.
- Na primeira abertura, a tela de boas-vindas mostra a cidade do clima, com botão para trocar.
- Telas conferidas nos 6 idiomas.

## 1.3.1 (2026-12-12)

- Numa instalação nova, o Nyx abre no idioma do Windows (inglês quando não há tradução).
- O clima já vem com a sua cidade, estimada pelo IP e conferida com o fuso horário do PC.
- Quem já usa o Nyx não tem o idioma nem a cidade alterados.

## 1.3.0 (2026-12-12)

- Recorte do fundo por IA, rodando no próprio PC, para o mascote de imagem.
- Importe arrastando a imagem para o cartão ou colando com Ctrl+V. Corrigido: o editor de recorte fechava logo depois de importar.
- Falas próprias: escreva o que o mascote diz em cada situação (Ajustes → Mascote).
- Explicar a tela com Alt+Shift+E (vem desligado; ligue em Ajustes → Permissões).
- Reforços de segurança nas imagens e na comunicação interna.

## 1.2.4 (2026-12-12)

Novo editor de recorte para o mascote de imagem: pincel Apagar, pincel Restaurar e Varinha (apaga a área de cor parecida onde você clicar), com desfazer e zoom. Abre sozinho depois de importar uma imagem e também em Ajustes → Mascote → Editar recorte.

## 1.2.3 (2026-12-12)

Recorte de imagem mais cuidadoso: só some o que é fundo de verdade e o personagem fica inteiro (mangas, cabelo, pernas). Imagens já importadas: apague e importe de novo para usar o recorte novo.

## 1.2.2 (2026-12-12)

Recorte de imagem muito melhor: o Nyx aprende as cores do fundo e do personagem, respeita os contornos e mantém o corpo inteiro (cabelo rosa ou ciano não some mais). A imagem não é mais esfumada embaixo. Imagens já importadas: apague e importe de novo para usar o recorte novo.

## 1.2.1 (2026-12-11)

Atualização automática mais confiável: consulta sem cache a cada 10 minutos, tenta de novo se a rede ainda não estiver pronta ao ligar o PC, e confere também ao acordar o computador e ao abrir o Nyx.

## 1.2.0 (2026-12-11)

### Novidades

- **Sombra ☠ (novo mascote)**: um mascote sombrio e ranzinza, com capuz pontudo, manto rasgado e olhos bravos que ficam vermelhos. Ele reage ao contrário do fantasminha: carinho o deixa furioso (se insistir, ele some dali), foge do cursor parado em cima dele, caça o cursor no pega-pega e conta piadas de humor negro. Solta palavrões, que dá para desligar em Ajustes → Mascote. Ao escolhê-lo, o Nyx inteiro muda para preto, cinza e vermelho apagado.
- **Mascote de imagem animado**: em Ajustes → Mascote, escolha "Imagem animada ✿" e importe qualquer imagem (PNG, JPG, WebP…). O Nyx recorta o fundo sozinho (ou usa uma moldura oval esfumada) e a figura respira, o cabelo balança, ela olha para o mouse, pula, gira, vira o rosto e muda de tom com o humor. As imagens ficam só no seu PC.
- **Personalidades**: Tsundere ("n-não é como se eu gostasse!"), Fofinha ou Sombria, para o mascote de imagem.
- Os rostos dos mascotes 3D ficam sempre sobre o corpo, e o balão de fala fica colado na cabeça.

## 1.1.4 (2026-12-11)

### Novidades

- **Voz fofa "Hana" ✿ (estilo anime)**: em Ajustes → Voz → Voz, escolha "Hana". Ela é aguda e animada, e a boca do mascote acompanha as palavras. Funciona em todos os idiomas e usa a voz feminina do Windows no seu idioma (a Maria, em português). Se o PC não tiver uma voz feminina, ela usa a voz natural mais aguda.
- **A voz se conserta sozinha**: se o motor de voz tiver sido instalado pela metade, o Nyx percebe e baixa de novo, em vez de ficar mudo.
- Em Ajustes → Voz, os botões de idioma ficaram embaixo do texto, que antes ficava espremido.

## 1.1.3 (2026-12-11)

### Correções

- **A mensagem do mascote fica colada nele**: o balão de fala ("Bom dia! Em que posso ajudar?"), os Zs do cochilo, os corações e o confete agora aparecem junto da cabeça, e não mais lá em cima.
- **O app de Android foi retirado do projeto.** Daqui em diante, o Nyx é só para o PC.

## 1.1.2 (2026-12-11)

### Correções e melhorias

### PC (`Nyx-Setup-1.1.2.exe`)
- **Mascotes não ficam mais cortados**: antenas, orelhas, chapéus e tentáculos cabem inteiros, inclusive pulando e dançando.
- **Truques novos e mais animados**: pulo com pirueta, mortal para trás, pirueta dupla, dança de lado, susto "Bu!" e comemoração com confete.
- **Língua de fora redesenhada.**
- **O mascote não gruda mais na setinha do mouse** depois de ser arrastado.
- **Um idioma só**: escolher a língua em Ajustes → Voz também troca o app, a ilha e o mascote. "Detectar" continua valendo só para a voz.
- As "Respostas instantâneas" pela Groq agora usam um modelo rápido. Antes, podiam cair num modelo lento.

### Android (`Nyx-1.1.2.apk`)
- **Conversa mais rápida e sem travar**: o Nyx escolhe um modelo rápido de cada IA e, se a IA não responder em 60 s, avisa em vez de ficar esperando. Enquanto ele pensa, aparece o tempo e um botão Parar.

## 1.1.1 (2026-12-11)

### Novidades

### Android (`Nyx-1.1.1.apk`)
- **Visual igual ao do PC**: fundo animado, cartões de vidro, transições entre telas e medidores animados.
- **Início**: proteção, espaço, clima da sua cidade e o seu dia (alarme, lembretes, tarefas e timer).
- **Proteção**: verifica bloqueio de tela, depuração USB, atualização de segurança e os apps com acessos perigosos, principalmente os instalados fora da loja. Tem um atalho para abrir o seu antivírus (como o Kaspersky) e fazer a varredura completa nele.
- **Espaço**: procura instaladores .apk, temporários, miniaturas, pastas vazias, downloads antigos e arquivos grandes. Nada é apagado sem você confirmar.

### PC (`Nyx-Setup-1.1.1.exe`)
- **Mascote mais interativo**: carinho (passe o mouse em cima dele), cócegas (rodinha do mouse), arremesso, truques, dança com música, piadas, pega-pega, jokenpô, adivinhe o número e dicas do seu dia.
- **Rosto dos mascotes corrigido**: olhos e boca não afundam mais no corpo.
- **Comandos rápidos** na ilha, no chat e no mascote, sem esperar a IA. Exemplos: "timer 10 min", "alarme 7:30", "me lembre em 20 min de beber água", "nota…", "tarefa…", "= 15*3", "10 km em milhas" e "conta uma piada".
- **Seu dia** no Início, **histórico da área de transferência** (cifrado) e **pausas saudáveis** em Recursos.
- Correções: o contorno do alarme na ilha não fica mais cortado, e o medidor "Saúde do PC" voltou a mostrar o anel.

## 1.1.0 (2026-12-11)

### Novidades

- **Nyx no Android**: baixe o `Nyx-1.1.0.apk` e instale no celular. Ele tem conversa, Recursos, Ajustes e Como usar (sem ilha e sem mascote). As chaves e os dados ficam cifrados pelo cofre do próprio Android.
- **Aba Recursos**: alarmes para acordar, lembretes, timer e Pomodoro, cronômetro, notas rápidas, tarefas e gerador de senhas. No PC, os alarmes tocam na ilha com os botões Soneca e Parar. No celular, vão para o app Relógio.
- **Mascotes novos**: todos ganharam corpo de fantasminha com bracinhos; a gotinha e a água-viva mantêm o formato próprio. São 8 texturas (fosco, cromado, plástico, perolado, vidro, veludo, holográfico e ouro). Os olhos não afundam mais no rosto, e os óculos acompanham o olhar.
- **Ilha dinâmica em qualquer canto**: em cima ou embaixo, à esquerda, no meio ou à direita (Ajustes → Ilha dinâmica).
- **Respostas mais rápidas**: com o Claude Code como cérebro, ligue "Respostas instantâneas" com uma chave grátis da Groq ou da Cerebras.

Para atualizar o PC, baixe o `Nyx-Setup-1.1.0.exe`.

## 1.0.3 (2026-12-10)

**Mascotes com mais personalidade**
- **Sorriso de volta:** a boca agora aparece sempre, e não só quando o mascote terminava uma tarefa ou falava. Ela também ficou encostada no rosto, sem sumir de lado.
- **4 formatos novos:** coelho, urso, alienígena e água-viva (além de fantasma, robô, gato e gotinha).
- **Expressões:** sorriso, sorrisão, gatinho ω, tranquilo, língua de fora, fofo e surpreso.
- **Olhos:** redondos, felizes ^ ^, grandes e brilhantes, sonolentos e estrelinhas.
- **Bochechas rosadas** em qualquer modelo.
- **Acessórios:** coroa, cartola, auréola, fones, laço, chapéu de festa, óculos e flor.
- **Ajustes → Mascote** agora tem uma prévia 3D ao vivo, que passa pelas reações (parado, feliz, falando, ouvindo, dormindo), e o botão **Surpreenda-me**, que sorteia um visual.

O mascote continua reagindo sozinho: fica feliz ao terminar, abre a boca ao ouvir, mexe a boca ao falar e cochila soltando "Z"s.

## 1.0.2 (2026-12-10)

**Correção da limpeza**
- **Arquivos temporários:** o Nyx prometia um tamanho (por exemplo, 7,5 GB), mas quase nada era apagado. Um único arquivo em uso fazia a pasta inteira ser pulada. Agora ele apaga arquivo por arquivo e só pula os que estão em uso.
- **O número agora é real:** da pasta Temp, o Nyx só conta e limpa o que está parado há mais de 1 dia. Os arquivos recentes costumam estar em uso por programas abertos; a Limpeza de Disco do Windows faz igual.

## 1.0.1 (2026-12-10)

**Correções**
- **Espaço → mapa do disco:** sair da aba (ou fechar o painel) no meio do mapeamento não perde mais o resultado. Ao voltar, aparece o progresso ou o mapa pronto, em vez de ficar só o aviso de "mapeando".
- **Espaço → limpeza:** o mesmo vale para medir e limpar o lixo.
- **Limpeza que às vezes não limpava:** se um mapeamento estivesse rodando, a limpeza era recusada sem aviso. Agora as tarefas de disco entram numa fila.
- **Arquivos em uso:** a limpeza agora diz quais grupos tinham arquivos em uso (por exemplo, o cache de um navegador aberto: feche o navegador e limpe de novo).

**Atualizar:** quem já tem o Nyx vê o aviso de atualização com "baixar". Ou baixe `Nyx-Setup-1.0.1.exe` abaixo.

## 1.0.0 (2026-12-10)

Primeira versão do **Nyx**, o agente pessoal para Windows.

**Destaques**
- Ilha dinâmica no topo da tela e mascote 3D (fantasma, robô, gato ou gotinha), que cochila soltando "Z"s.
- Chat com o Nyx (pelo seu Claude Code ou por 20 outras IAs com a sua chave: OpenAI, Gemini, NVIDIA NIM, Groq, Mistral…), com a aba Claude Code (incluindo as suas skills) e a aba Claude Cowork.
- Cria apresentações desenhadas pela IA (PowerPoint e PDF), PDFs e imagens.
- Voz natural e reconhecimento de voz rodando no seu PC.
- Cuida do PC: segurança (com o seu antivírus), espaço, desempenho e o que inicia com o Windows. Nada é apagado sem você confirmar.
- Gerenciador de logins pelo atalho Alt+Shift+L (nada fica vigiando a tela). Se um vírus for detectado, as senhas guardadas são apagadas na hora.
- Aba "Como usar" nos Ajustes explicando cada recurso. 6 idiomas.
- Usa pouca memória: ilha e mascote dividem um processo, e o painel sai da memória quando fechado.

**Instalar:** baixe `Nyx-Setup-1.0.0.exe` abaixo e execute. O Windows pode avisar que o editor é desconhecido (o Nyx ainda não tem assinatura digital): toque em "Mais informações" → "Executar assim mesmo".
