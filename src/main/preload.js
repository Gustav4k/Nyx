// Ponte mínima entre as telas e o processo principal: uma porta de chamada e assinatura de eventos. Nada de Node nas telas.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('nyx', {
  pathOf: f => { try { return webUtils.getPathForFile(f); } catch { return ''; } }, // caminho de um arquivo arrastado para a janela
  call: (ch, ...args) => ipcRenderer.invoke('nyx', ch, ...args),
  on: (ev, cb) => {
    const f = (_e, d) => cb(d);
    ipcRenderer.on('nyx:' + ev, f);
    return () => ipcRenderer.removeListener('nyx:' + ev, f);
  },
});
