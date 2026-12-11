// Piadas do mascote. Trocadilho não se traduz bem: cada idioma tem a sua lista (os outros idiomas usam a em inglês).
// NyxJokes.next(lang) embaralha e só repete depois de contar todas.
const NyxJokes = (() => {
  const L = {
    pt: [
      'Por que o computador foi ao médico? Porque estava com vírus!',
      'O que o zero disse para o oito? Que cinto bonito!',
      'Por que o livro de matemática ficou triste? Porque tinha muitos problemas.',
      'Qual é o café mais perigoso do mundo? O ex-presso.',
      'Por que o fantasma não mente? Porque dá para ver através dele!',
      'O que a impressora falou para a outra? Essa folha é sua ou é impressão minha?',
      'Por que a planta não responde? Porque ela é muda.',
      'O que o pato disse para a pata? Vem quá!',
      'Qual é o contrário de volátil? Vem cá, sobrinho.',
      'Por que o jacaré tirou o filho da escola? Porque ele réptil de ano.',
      'O que é um pontinho amarelo no céu? Um yellowcóptero.',
      'Qual é o peixe que caiu do décimo andar? Aaaaaatum!',
      'O que o tomate foi fazer no banco? Tirar extrato.',
      'Por que o mouse foi ao psicólogo? Porque se sentia clicado.',
      'Qual é o animal mais antigo? A zebra, porque é em preto e branco.',
      'O que o Wi-Fi disse ao celular? Sem mim você não se conecta com ninguém.',
      'Por que a vaca foi para o espaço? Para ver a vaca-lática.',
      'Como o elétron atende o telefone? Próton!',
      'O que um fantasma come no café da manhã? Bolacha de ar.',
      'Qual é a fruta que anda de trem? O kiwiiii-uiii.',
      'Por que o lápis não briga? Porque ele sempre tem ponta de razão.',
      'O que o teclado disse para o mouse? Você é o meu tipo!',
      'Por que o banheiro é o lugar mais rápido da casa? Porque lá tudo é descarga.',
      'O que acontece quando chove na Inglaterra? Vira Inglalama.',
      'Qual é o cúmulo da paciência? Esperar o PC atualizar sem olhar a barrinha.',
      'Por que a galinha atravessou a rua? Para chegar ao outro lado do ovo.',
      'O que o código disse para o programador? Funciona na minha máquina!',
      'Qual é o doce preferido do átomo? Pé de molécula.',
      'Por que o sol não vai à escola? Porque ele já tem milhões de graus.',
      'Sabe por que eu sou um fantasma tão calmo? Porque nada me assombra!',
    ],
    en: [
      'Why did the computer go to the doctor? It had a virus!',
      'What did zero say to eight? Nice belt!',
      'Why was the math book sad? It had too many problems.',
      'Why don\'t ghosts lie? You can see right through them!',
      'Why did the scarecrow win an award? He was outstanding in his field.',
      'What do you call a fake noodle? An impasta.',
      'Why can\'t a bicycle stand on its own? It\'s two tired.',
      'What do you call a bear with no teeth? A gummy bear.',
      'Why did the mouse see a therapist? It felt too clicked.',
      'What did the keyboard say to the mouse? You\'re just my type!',
      'Why do programmers prefer dark mode? Because light attracts bugs.',
      'What do ghosts eat for dessert? I scream.',
      'Why did the cookie go to the doctor? It felt crummy.',
      'What do you call a sleeping dinosaur? A dino-snore.',
      'Why did the golfer bring two pants? In case he got a hole in one.',
      'What did the ocean say to the beach? Nothing, it just waved.',
      'Why are skeletons so calm? Nothing gets under their skin.',
      'What do you call cheese that isn\'t yours? Nacho cheese.',
      'Why did the tomato blush? It saw the salad dressing.',
      'How does a computer get drunk? It takes screenshots.',
      'Why did the Wi-Fi and the phone get married? They had a great connection.',
      'What do you call a factory that makes okay products? A satisfactory.',
      'Why did the picture go to jail? It was framed.',
      'What do you call an alligator in a vest? An investigator.',
      'Why did the bee get married? He found his honey.',
      'What\'s a ghost\'s favorite fruit? Boo-berries.',
      'Why did the PC sneeze? It had a bad case of the Windows.',
      'Why was the broom late? It over-swept.',
      'What did one wall say to the other? I\'ll meet you at the corner.',
      'Why am I such a calm ghost? Nothing haunts me!',
    ],
  };
  const decks = {};
  function next(lang) {
    const k = L[lang] ? lang : 'en';
    if (!decks[k]?.length) { const d = L[k].slice(); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } decks[k] = d; }
    return decks[k].pop();
  }
  return { next, count: lang => (L[lang] || L.en).length };
})();
if (typeof module !== 'undefined') module.exports = NyxJokes;
