// Seleção de área para "Explicar a tela". A foto da tela só sai daqui como um retângulo (frações da imagem) escolhido por você.
'use strict';
(async () => {
  const $ = id => document.getElementById(id);
  const d = await window.nyx.call('shot:get');
  if (d.lang !== 'pt') window.NyxI18n?.live(d.lang);
  $('img').src = d.url;
  let start = null, rect = null;
  const paint = () => {
    const b = $('box'); b.style.display = rect ? 'block' : 'none'; $('dim').classList.toggle('sel', !!rect);
    if (rect) Object.assign(b.style, { left: rect.x + 'px', top: rect.y + 'px', width: rect.w + 'px', height: rect.h + 'px' });
    $('go').disabled = !rect || rect.w < 8 || rect.h < 8;
  };
  $('dim').addEventListener('pointerdown', e => { if (e.button !== 0) return; start = [e.clientX, e.clientY]; rect = null; $('dim').setPointerCapture(e.pointerId); paint(); });
  $('dim').addEventListener('pointermove', e => { if (!start) return; rect = { x: Math.min(start[0], e.clientX), y: Math.min(start[1], e.clientY), w: Math.abs(e.clientX - start[0]), h: Math.abs(e.clientY - start[1]) }; paint(); });
  $('dim').addEventListener('pointerup', () => { start = null; if (!$('go').disabled) $('q').focus(); });
  const send = whole => {
    if (!whole && $('go').disabled) return;
    const r = whole ? { x: 0, y: 0, w: 1, h: 1 } : { x: rect.x / innerWidth, y: rect.y / innerHeight, w: rect.w / innerWidth, h: rect.h / innerHeight };
    window.nyx.call('shot:ask', r, $('q').value);
  };
  $('go').onclick = () => send(false); $('all').onclick = () => send(true); $('cancel').onclick = () => window.nyx.call('shot:cancel');
  addEventListener('keydown', e => { if (e.key === 'Escape') window.nyx.call('shot:cancel'); else if (e.key === 'Enter') send(false); });
})();
