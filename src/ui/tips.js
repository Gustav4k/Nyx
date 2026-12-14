// Como ganhar memória e liberar espaço: lista fixa e revisada (a IA não inventa programas). Quase tudo o Nyx faz sozinho,
// sempre depois de confirmar. Cada item: [origem, título, explicação, ação, site oficial (só dos programas)].
// ação: 'do:…' (o Nyx faz), 'install:<id do winget>', 'ms-settings:…' (abre a tela do Windows) ou '' (orientação).
(function (root) {
const BCU = ['Código aberto', 'Bulk Crap Uninstaller', 'Desinstala vários programas de uma vez e apaga as sobras.', 'install:Klocman.BulkCrapUninstaller', 'https://www.bcuninstaller.com/'];
const UNINSTALL = ['Neste PC', 'Desinstale o que você não usa', 'O Nyx abre a lista de apps: clique nos três pontinhos do programa → Desinstalar.', 'ms-settings:appsfeatures'];
const RAM = [
  ['Neste PC', 'Fechar o que está pesando agora', 'Você marca os programas e o Nyx fecha. Salve seu trabalho antes.', 'do:close'],
  ['Neste PC', 'Desligar o que abre junto com o Windows', 'Você marca e o Nyx desliga. Dá para religar quando quiser.', 'do:startup'],
  UNINSTALL,
  ['Neste PC', 'Reiniciar o PC', 'Libera a memória que os programas foram acumulando. O Nyx espera 1 minuto e você pode cancelar.', 'do:restart'],
  ['Neste PC', 'Mais memória de verdade: um pente novo', 'Isso precisa ser feito à mão. Leve o PC a um técnico e peça para aumentar a memória RAM.', ''],
  BCU,
];
const DISK = [
  ['Neste PC', 'Limpar o lixo agora', 'O Nyx mede e mostra o que achou; você confere antes de apagar.', 'do:junk'],
  ['Neste PC', 'Ligar a limpeza automática do Windows', 'Todo mês o Windows apaga temporários e o que está na Lixeira há mais de 30 dias. Seus Downloads não são tocados.', 'do:storagesense'],
  ['Neste PC', 'Comprimir uma pasta grande', 'Você escolhe a pasta e o Nyx comprime com o próprio Windows. Os arquivos continuam abrindo normalmente.', 'do:compress'],
  ['Neste PC', 'Deixar o OneDrive só na nuvem', 'O que já foi enviado sai do PC e volta quando você abrir. Precisa de internet para abrir.', 'do:onedrive'],
  UNINSTALL,
  ['Neste PC', 'Recomendações de limpeza do Windows', 'Arquivos grandes, apps sem uso e a instalação antiga do Windows.', 'ms-settings:storagerecommendations'],
  ['Neste PC', 'Salvar arquivos novos em outro disco', 'Só se você tiver um segundo disco: mande documentos, fotos e apps novos para ele.', 'ms-settings:savelocations'],
  ['Código aberto', '7-Zip', 'Junta e compacta pastas antigas que você quase não abre.', 'install:7zip.7zip', 'https://www.7-zip.org/'],
  ['Código aberto', 'BleachBit', 'Limpa caches de muitos programas. Leia o que está marcado antes de apagar.', 'install:BleachBit.BleachBit', 'https://www.bleachbit.org/'],
  BCU,
];
const PROGRAMS = [...new Set([...RAM, ...DISK].filter(x => x[3].startsWith('install:')).map(x => x[1]))];
const api = { RAM, DISK, PROGRAMS };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NyxTips = api;
})(typeof window !== 'undefined' ? window : globalThis);
