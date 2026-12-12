// Editor de recorte do mascote de imagem: parte do recorte automático e deixa você corrigir à mão.
// Ferramentas: Apagar (pincel), Restaurar (pincel que devolve o que foi apagado) e Varinha (apaga a área ligada de cor parecida).
// Usa h, modal, nyx, toast e autoCut do painel. Tudo roda no painel; só o PNG final volta para a pasta de dados.
async function cutEditor(id) {
  const d = await nyx.call('mascot:orig', id);
  const load = url => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Não consegui abrir a imagem.')); i.src = url; });
  const oi = await load(d.orig), W = oi.width, H = oi.height;
  const orig = document.createElement('canvas'); orig.width = W; orig.height = H; orig.getContext('2d', { willReadFrequently: true }).drawImage(oi, 0, 0);
  const cut = document.createElement('canvas'); cut.width = W; cut.height = H; const cg = cut.getContext('2d', { willReadFrequently: true });
  const auto = async () => { const r = await smartCut(orig); cg.clearRect(0, 0, W, H); cg.drawImage(r.ok ? r.canvas : orig, 0, 0); };
  if (d.cut) cg.drawImage(await load(d.cut), 0, 0); else await auto();
  const od = orig.getContext('2d').getImageData(0, 0, W, H).data;

  const view = h('canvas', { width: W, height: H, class: 'ce-view' }), vg = view.getContext('2d');
  const ring = h('div', { class: 'ce-ring' });
  const draw = () => { vg.clearRect(0, 0, W, H); vg.drawImage(cut, 0, 0); };
  const BG = ['checker', '#ffffff', '#15161b', '#ff9ec4', '#48d0c8'];
  let bgI = 0, tool = 'erase', brush = Math.round(Math.max(W, H) / 40), tol = 28, zoom = 1, snaps = [], painting = false, last = null;
  const baseScale = () => Math.min(620 / W, 420 / H);
  const size = () => { view.style.width = Math.round(W * baseScale() * zoom) + 'px'; view.style.height = Math.round(H * baseScale() * zoom) + 'px'; ring.style.width = ring.style.height = Math.max(6, brush * 2 * baseScale() * zoom) + 'px'; };
  const paintBg = () => { const b = BG[bgI]; view.style.background = b === 'checker' ? 'repeating-conic-gradient(#3a3d48 0 25%, #272a33 0 50%) 50% / 16px 16px' : b; };
  const snap = () => { snaps.push(cg.getImageData(0, 0, W, H)); if (snaps.length > 8) snaps.shift(); };
  const at = e => { const r = view.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  const stamp = (x, y) => {
    cg.save(); cg.beginPath(); cg.arc(x, y, brush, 0, Math.PI * 2);
    if (tool === 'erase') { cg.globalCompositeOperation = 'destination-out'; cg.fill(); } else { cg.clip(); cg.drawImage(orig, 0, 0); }
    cg.restore();
  };
  const stroke = (x, y) => {
    if (last) { const dx = x - last[0], dy = y - last[1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(1, brush / 3))); for (let i = 1; i <= n; i++) stamp(last[0] + dx * i / n, last[1] + dy * i / n); } else stamp(x, y);
    last = [x, y]; draw();
  };
  const wand = (x, y) => { // apaga a área ligada de cor parecida com a do ponto clicado
    x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return;
    const im = cg.getImageData(0, 0, W, H), a = im.data, p0 = (y * W + x) * 4; if (a[p0 + 3] < 10) return;
    snap(); const r = od[p0], g = od[p0 + 1], b = od[p0 + 2], t2 = tol * tol, seen = new Uint8Array(W * H), st = [y * W + x]; seen[st[0]] = 1;
    while (st.length) {
      const c = st.pop(), cx = c % W, cy = (c / W) | 0, q = c * 4; a[q + 3] = 0;
      for (const nb of [cx > 0 ? c - 1 : -1, cx < W - 1 ? c + 1 : -1, cy > 0 ? c - W : -1, cy < H - 1 ? c + W : -1]) {
        if (nb < 0 || seen[nb]) continue; seen[nb] = 1; const o = nb * 4;
        if (a[o + 3] > 0 && (od[o] - r) ** 2 + (od[o + 1] - g) ** 2 + (od[o + 2] - b) ** 2 <= t2) st.push(nb);
      }
    }
    cg.putImageData(im, 0, 0); draw();
  };
  view.addEventListener('pointerdown', e => {
    if (e.button !== 0) return; view.setPointerCapture(e.pointerId); const [x, y] = at(e);
    if (tool === 'wand') return wand(x, y);
    snap(); painting = true; last = null; stroke(x, y);
  });
  view.addEventListener('pointermove', e => {
    const r = view.getBoundingClientRect(), box = view.parentElement.getBoundingClientRect();
    ring.style.display = tool === 'wand' ? 'none' : 'block'; ring.style.left = (e.clientX - box.left + view.parentElement.scrollLeft) + 'px'; ring.style.top = (e.clientY - box.top + view.parentElement.scrollTop) + 'px';
    if (painting) { const [x, y] = at(e); stroke(x, y); }
  });
  const stop = () => { painting = false; last = null; };
  view.addEventListener('pointerup', stop); view.addEventListener('pointercancel', stop);
  view.addEventListener('pointerleave', () => { ring.style.display = 'none'; });

  const tb = (label, ic, fn) => h('button', { class: 'btn sm ghost', html: icon(ic, 14) + esc(label), onclick: fn });
  const toolSeg = h('div', { class: 'seg' }); const setTool = t => { tool = t; [...toolSeg.children].forEach(b => b.classList.toggle('on', b.dataset.t === t)); view.style.cursor = t === 'wand' ? 'crosshair' : 'none'; };
  for (const [t, l] of [['erase', 'Apagar'], ['restore', 'Restaurar'], ['wand', 'Varinha']]) toolSeg.append(h('button', { 'data-t': t, onclick: () => setTool(t) }, l));
  const slider = (min, max, v, fn) => h('input', { type: 'range', min, max, value: v, oninput: e => fn(+e.target.value) });
  const body = h('div', { class: 'ce' },
    h('p', { class: 'muted', style: { margin: 0, fontSize: '12.5px' } }, 'Apagar tira o que sobrou, Restaurar devolve o que foi cortado, e a Varinha apaga de uma vez a área de cor parecida onde você clicar (bom para o fundo).'),
    h('div', { class: 'row wrap' }, toolSeg,
      tb('Desfazer', 'refresh', () => { const s = snaps.pop(); if (s) { cg.putImageData(s, 0, 0); draw(); } }),
      tb('Recorte automático', 'edit', async () => { snap(); try { await auto(); } catch (e) { toast('Mascote', e.message); } draw(); }),
      tb('Mudar fundo', 'plus', () => { bgI = (bgI + 1) % BG.length; paintBg(); })),
    h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, 'Pincel'), slider(4, Math.round(Math.max(W, H) / 5), brush, v => { brush = v; size(); }),
      h('span', { class: 'muted' }, 'Tolerância da varinha'), slider(4, 90, tol, v => { tol = v; }),
      h('span', { class: 'muted' }, 'Zoom'), slider(100, 400, 100, v => { zoom = v / 100; size(); })),
    h('div', { class: 'ce-stage' }, view, ring));
  setTool('erase'); paintBg(); size(); draw();
  const ok = await modal({ title: 'Editar recorte', ic: 'edit', wide: true, body, dismiss: false,
    buttons: [{ label: 'Cancelar', value: false, kind: 'ghost' }, { label: 'Salvar recorte', value: true, kind: 'pri' }] });
  if (!ok) return false;
  await nyx.call('mascot:recut', id, cut.toDataURL('image/png'));
  return true;
}
