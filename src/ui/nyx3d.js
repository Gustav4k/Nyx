// O corpo do Nyx: um fantasma 3D espelhado (cromo que reflete um estúdio azul/branco/preto) desenhado com Three.js a 60 fps.
// Usado pelo mascote, pela ilha e pelo painel. Nyx3D.create(canvas, opções) devolve controles de humor, olhar e cor.
'use strict';
const Nyx3D = (() => {
  const T = window.THREE;

  function makeEnv(renderer, accent, dark) {
    const env = new T.Scene();
    // céu em degradê (claro em cima, horizonte azul, chão escuro): é o que faz o cromo parecer espelho e não preto
    const sky = new T.SphereGeometry(9, 32, 16), pos = sky.attributes.position, cols = [];
    const top = new T.Color(dark ? 0xb4b8c4 : 0xc8d8ff), hor = new T.Color(dark ? 0x3a3c46 : 0x2c4a9a), low = new T.Color(dark ? 0x030304 : 0x04060e), c = new T.Color();
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 9; y > 0 ? c.lerpColors(hor, top, Math.pow(y, 0.7)) : c.lerpColors(hor, low, Math.min(1, -y * 2.2)); cols.push(c.r, c.g, c.b); }
    sky.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    env.add(new T.Mesh(sky, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    const box = (w, h, color, k, pos) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m);
    };
    box(7, 1.4, 0xffffff, 3.2, [0, 5.5, 0.5]);   // luz de cima (branca)
    box(1.6, 7, accent, 2.6, [-5.5, 0.3, 1.5]);   // lateral na cor de destaque
    box(1.6, 7, dark ? 0x2a2c34 : 0x1838ff, 1.6, [5.5, 0.3, 1]);    // lateral azul profundo
    box(7, 0.5, 0xffffff, 1.8, [0, -1.2, 5.5]);   // filete frontal: brilho na borda
    box(3, 3, dark ? 0x101114 : 0x0a1a44, 1, [0, 0, -5.5]);         // fundo
    box(6, 3, dark ? 0x9aa0b0 : 0x8fb0ff, 1.1, [0, 1.2, 5.5]);      // painel macio atrás da câmera: ilumina a frente
    const pm = new T.PMREMGenerator(renderer);
    const tex = pm.fromScene(env, 0.025).texture;
    pm.dispose();
    return tex;
  }

  // Corpo único de todos os mascotes, no formato do fantasminha de referência: cabeça redonda, corpo que alarga um pouco,
  // barra com ondas macias embaixo e bracinhos dos lados. Cada mascote só acrescenta o que o identifica (orelhas, antenas…).
  const R = 0.55, CY = 0.12, HEM = -0.66;
  // raio do corpo na altura y (o rosto fica na esfera da cabeça; abaixo dela o corpo alarga até ~0.62)
  const bodyR = y => y >= CY ? Math.sqrt(Math.max(0, R * R - (y - CY) ** 2)) : R + 0.07 * Math.sin(Math.min(1, (CY - y) / (CY - HEM)) * Math.PI / 2);
  function ghostBody() {
    const pts = [];
    for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI / 2; pts.push(new T.Vector2(Math.max(0.0001, R * Math.sin(a)), CY + R * Math.cos(a))); }
    for (let i = 1; i <= 14; i++) { const y = CY - (i / 14) * (CY - HEM); pts.push(new T.Vector2(bodyR(y), y)); }
    // base fechada e levemente côncava, com a borda arredondada
    for (let i = 1; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push(new T.Vector2(Math.max(0.0001, bodyR(HEM) - 0.08 * Math.sin(a) - (i === 8 ? bodyR(HEM) - 0.0001 - 0.08 : 0) * 0), HEM - 0.05 * Math.sin(a))); }
    pts.push(new T.Vector2(0.3, HEM - 0.04), new T.Vector2(0.0001, HEM - 0.01));
    return new T.LatheGeometry(pts, 96);
  }
  const sphere = (r, cy) => (x, y) => Math.sqrt(Math.max(0, r * r - x * x - (y - cy) * (y - cy)));
  // z(x, y): onde fica a superfície da frente (olhos e boca encostam nela); fy desce o rosto; es aumenta os olhos; top: alto da cabeça
  const head = (extra = {}) => ({ z: sphere(R, CY), fy: 0, es: 1, top: CY + R, cy: CY, ...extra });
  // gotinha e água-viva mantêm o formato próprio (só a textura muda); os outros usam o corpo de fantasminha
  const DROP = (() => { const pts = []; for (let i = 0; i <= 96; i++) { const t = (i / 96) * Math.PI; pts.push([Math.max(0.0001, 0.86 * Math.sin(t) * Math.pow(Math.sin(t / 2), 1.25)), 0.88 * Math.cos(t) + 0.06]); } return pts; })();
  const dropR = y => { for (let i = 1; i < DROP.length; i++) { const [x0, y0] = DROP[i - 1], [x1, y1] = DROP[i]; if (y <= y0 && y >= y1) return x0 + (x1 - x0) * (y0 - y) / (y0 - y1 || 1); } return 0; };
  // Sombra (mascote sombrio): capuz alto e pontudo, manto longo que alarga até a barra rasgada. wrR(y) = raio do manto na altura y.
  const wrR = y => y >= 0.2 ? 0.46 * (0.55 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, (y - 0.2) / 0.77), 2))) + 0.45 * (1 - Math.min(1, (y - 0.2) / 0.77))) : 0.46 + 0.3 * Math.pow(Math.min(1, (0.2 - y) / 1.15), 1.35);
  const HEADS = { picture: { z: () => 0.5, fy: 0, es: 1, top: 0.9, cy: 0 }, wraith: { z: (x, y) => Math.sqrt(Math.max(0, wrR(y) ** 2 - x * x)), fy: 0.18, es: 1, top: 0.97, cy: 0.3 }, ghost: head(), robot: head(), cat: head(), bunny: head(), bear: head({ es: 0.95 }), alien: head({ es: 1.3, fy: -0.02 }),
    blob: { z: (x, y) => Math.sqrt(Math.max(0, dropR(y) ** 2 - x * x)), fy: -0.2, es: 1.18, top: 0.9, cy: -0.25 },
    jelly: { z: sphere(0.62, -0.05), fy: -0.12, es: 1.05, top: 0.57, cy: -0.05 } };

  function bodyFor(kind, mat, glow, tint) {
    const parts = [], anim = [];
    if (kind === 'blob') { // gota original: a ponta balança como água; brilho de desenho e bochechas
      const shineMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
      const onFace = (x, y, lift) => new T.Vector3(x, y, HEADS.blob.z(x, y) + lift);
      const shine = new T.Mesh(new T.SphereGeometry(1, 20, 12), shineMat); shine.scale.set(0.045, 0.12, 0.012);
      shine.position.copy(onFace(-0.2, 0.36, 0.01)); shine.rotation.set(-0.45, -0.35, -0.55); parts.push(shine);
      const dot = new T.Mesh(new T.SphereGeometry(1, 14, 10), shineMat); dot.scale.set(0.028, 0.028, 0.01);
      dot.position.copy(onFace(-0.25, 0.17, 0.01)); dot.rotation.set(-0.2, -0.4, 0); parts.push(dot);
      return { geo: new T.LatheGeometry(DROP.map(([x, y]) => new T.Vector2(x, y)), 96), parts, anim, wave: 'drop', blush: true };
    }
    if (kind === 'picture') return { geo: new T.PlaneGeometry(1, 1, 18, 26), parts, anim, wave: 'picture' }; // a imagem entra depois (ver create)
    if (kind === 'jelly') { // água-viva original: domo com borda ondulada e tentáculos
      const pts = [];
      for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI / 2; pts.push(new T.Vector2(Math.max(0.0001, 0.62 * Math.sin(a)), -0.05 + 0.62 * Math.cos(a))); }
      pts.push(new T.Vector2(0.66, -0.1), new T.Vector2(0.6, -0.16), new T.Vector2(0.45, -0.13), new T.Vector2(0.0001, -0.12));
      const tents = [];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.3, r = 0.34 + (i % 2) * 0.12, len = 0.55 + (i % 3) * 0.12;
        const g = new T.Group(); g.position.set(Math.cos(a) * r, -0.12, Math.sin(a) * r * 0.8);
        const curve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(0.05, -len * 0.35, 0), new T.Vector3(-0.04, -len * 0.7, 0), new T.Vector3(0.03, -len, 0)]);
        g.add(new T.Mesh(new T.TubeGeometry(curve, 24, 0.022 - (i % 2) * 0.006, 8), i % 2 ? glow : mat)); parts.push(g); tents.push(g);
      }
      anim.push((t, m) => { const k = m === 'working' ? 4 : m === 'sleep' ? 0.8 : 1.8; tents.forEach((g, i) => { g.rotation.z = Math.sin(t * k + i) * 0.18; g.rotation.x = Math.cos(t * k * 0.8 + i * 0.7) * 0.14; }); });
      return { geo: new T.LatheGeometry(pts, 96), parts, anim };
    }
    if (kind === 'wraith') { // manto com dobras, barra rasgada e a ponta do capuz caída para o lado
      const pts = [];
      for (let i = 0; i <= 72; i++) { const y = 0.97 - (i / 72) * 1.92; pts.push(new T.Vector2(Math.max(0.0001, wrR(y)), y)); }
      pts.push(new T.Vector2(0.0001, -0.9));
      const geo = new T.LatheGeometry(pts, 120), q = geo.attributes.position;
      for (let i = 0; i < q.count; i++) {
        let x = q.getX(i), y = q.getY(i), z = q.getZ(i); const a = Math.atan2(z, x), low = Math.min(1, Math.max(0, (0.2 - y) / 0.6));
        const f = 1 + low * (0.055 * Math.sin(a * 7) + 0.03 * Math.sin(a * 3 + 1)); x *= f; z *= f;
        if (y < -0.66) y -= Math.min(1, (-0.66 - y) / 0.27) * (0.2 * Math.pow(Math.abs(Math.sin(a * 4.5)), 0.8) + 0.06 * Math.abs(Math.sin(a * 9 + 2)));
        if (y > 0.5) { const u = (y - 0.5) / 0.47; x += 0.15 * u * u; }
        q.setXYZ(i, x, y, z);
      }
      geo.computeVertexNormals();
      // sombra esfumada do capuz em volta do rosto, pintada no próprio pano (u=0 é a frente; a costura repete nas duas pontas)
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
      for (const cx of [0, 256]) { g.save(); g.translate(cx, 256 * (1 - 0.3125)); g.scale(1, 1.55); const gr = g.createRadialGradient(0, 0, 4, 0, 0, 36); gr.addColorStop(0, 'rgba(0,0,0,.92)'); gr.addColorStop(0.55, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(-60, -60, 120, 120); g.restore(); }
      const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = T.RepeatWrapping; mat.map = tex;
      return { geo, parts, anim, wave: 'wraith' };
    }
    // bracinhos (como na imagem): cápsulas curtas saindo dos lados, que acenam quando ele fica feliz ou fala
    const arms = [-1, 1].map(sd => {
      const g = new T.Group(); g.position.set(sd * (bodyR(-0.18) - 0.04), -0.18, 0.06);
      const a = new T.Mesh(new T.CapsuleGeometry(0.085, 0.14, 10, 24), mat); a.position.x = sd * 0.12; a.rotation.z = sd * (Math.PI / 2 - 0.45); g.add(a);
      parts.push(g); return g;
    });
    anim.push((t, m) => arms.forEach((g, i) => {
      const sd = i ? 1 : -1, wave = m === 'done' || m === 'talking' ? Math.sin(t * 9 + i) * 0.35 : m === 'working' ? Math.sin(t * 6 + i * 2) * 0.2 : Math.sin(t * 1.6 + i * 1.7) * 0.08;
      g.rotation.z = sd * (wave + (m === 'sleep' ? -0.25 : 0));
    }));
    const geo = ghostBody();
    const onBody = (y, lift = 0.004) => bodyR(y) + lift;
    if (kind === 'robot') {
      const stem = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.22, 12), mat); stem.position.set(0, CY + R + 0.08, 0); parts.push(stem);
      const tip = new T.Mesh(new T.SphereGeometry(0.065, 24, 16), glow); tip.position.set(0, CY + R + 0.21, 0); parts.push(tip);
      anim.push((t, m) => { const k = m === 'working' || m === 'thinking' ? 9 : 2.5; tip.scale.setScalar(1 + 0.18 * Math.sin(t * k)); });
      for (const sd of [-1, 1]) { const ear = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.08, 40), mat); ear.rotation.z = Math.PI / 2; ear.position.set(sd * (R + 0.01), CY + 0.08, 0); parts.push(ear); }
      const chest = new T.Mesh(new T.TorusGeometry(0.09, 0.018, 12, 48), glow); chest.position.set(0, -0.3, onBody(-0.3, 0.01)); parts.push(chest);
      anim.push(t => { chest.rotation.z = t * 1.5; });
      return { geo, parts, anim, eyeGlow: true, hem: true };
    }
    if (kind === 'cat') {
      for (const sd of [-1, 1]) {
        const ear = new T.Mesh(new T.ConeGeometry(0.16, 0.32, 40), mat); ear.position.set(sd * 0.3, CY + 0.5, -0.03); ear.rotation.z = -sd * 0.42; parts.push(ear);
        const inner = new T.Mesh(new T.ConeGeometry(0.08, 0.18, 24), glow); inner.position.set(sd * 0.31, CY + 0.49, 0.07); inner.rotation.set(-0.25, 0, -sd * 0.42); parts.push(inner);
        for (const j of [0, 1]) { const y = CY - 0.06 - j * 0.05, x = sd * 0.42; const w = new T.Mesh(new T.CylinderGeometry(0.005, 0.005, 0.26, 6), glow); w.rotation.z = Math.PI / 2 + sd * (j ? -0.16 : 0.1); w.position.set(x, y, sphere(R, CY)(x, y) + 0.02); parts.push(w); }
      }
      const curve = new T.CatmullRomCurve3([new T.Vector3(0, -0.5, -0.45), new T.Vector3(0.3, -0.66, -0.7), new T.Vector3(0.55, -0.36, -0.78), new T.Vector3(0.48, 0.02, -0.72)]);
      const tail = new T.Group(); tail.add(new T.Mesh(new T.TubeGeometry(curve, 48, 0.05, 14), mat)); parts.push(tail);
      anim.push((t, m) => { tail.rotation.y = Math.sin(t * (m === 'working' ? 5 : 1.8)) * 0.35; });
      return { geo, parts, anim, hem: true };
    }
    if (kind === 'bunny') {
      const pink = new T.MeshBasicMaterial({ color: 0xffa6c9 });
      const ears = [-1, 1].map(sd => {
        const g = new T.Group(); g.position.set(sd * 0.2, CY + 0.42, -0.05); g.rotation.z = -sd * 0.22;
        const e = new T.Mesh(new T.CapsuleGeometry(0.1, 0.28, 12, 32), mat); e.position.y = 0.22; g.add(e);
        const inner = new T.Mesh(new T.CapsuleGeometry(0.05, 0.2, 8, 24), pink); inner.position.set(0, 0.22, 0.07); inner.scale.z = 0.4; g.add(inner);
        parts.push(g); return g;
      });
      const tail = new T.Mesh(new T.SphereGeometry(0.12, 24, 16), mat); tail.position.set(0, -0.5, -bodyR(-0.5) + 0.02); parts.push(tail);
      anim.push((t, m) => { const k = m === 'working' ? 6 : m === 'sleep' ? 0.6 : 2; ears.forEach((g, i) => { g.rotation.x = -0.1 + Math.sin(t * k + i * 1.3) * (m === 'sleep' ? 0.04 : 0.12); }); });
      return { geo, parts, anim, hem: true };
    }
    if (kind === 'bear') {
      for (const sd of [-1, 1]) {
        const ear = new T.Mesh(new T.SphereGeometry(0.16, 32, 20), mat); ear.position.set(sd * 0.38, CY + 0.44, -0.06); ear.scale.z = 0.6; parts.push(ear);
        const inner = new T.Mesh(new T.SphereGeometry(0.085, 24, 16), glow); inner.position.set(sd * 0.38, CY + 0.43, 0.03); inner.scale.z = 0.35; parts.push(inner);
      }
      const nose = new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.MeshPhysicalMaterial({ color: 0x0b0d14, roughness: 0.2, clearcoat: 1 }));
      nose.scale.set(0.05, 0.035, 0.03); nose.position.set(0, CY + 0.045, sphere(R, CY)(0, CY + 0.045) + 0.01); nose.userData.faceNose = true; parts.push(nose);
      return { geo, parts, anim, hem: true };
    }
    if (kind === 'alien') {
      const balls = [];
      for (const sd of [-1, 1]) {
        const curve = new T.CatmullRomCurve3([new T.Vector3(sd * 0.16, CY + 0.5, 0), new T.Vector3(sd * 0.24, CY + 0.66, 0.02), new T.Vector3(sd * 0.34, CY + 0.78, 0.04)]);
        parts.push(new T.Mesh(new T.TubeGeometry(curve, 20, 0.018, 8), mat));
        const b = new T.Mesh(new T.SphereGeometry(0.065, 24, 16), glow); b.position.set(sd * 0.34, CY + 0.8, 0.04); parts.push(b); balls.push(b);
      }
      anim.push((t, m) => { const k = m === 'working' || m === 'thinking' ? 8 : 2.2; balls.forEach((b, i) => b.scale.setScalar(1 + 0.22 * Math.sin(t * k + i * Math.PI))); });
      return { geo, parts, anim, hem: true };
    }
    return { geo, parts, anim, hem: true };
  }
  // texturas (Ajustes → Mascote → Textura): o mesmo corpo com outro material
  const TEXTURES = {
    matte: { metalness: 0, roughness: 0.85, clearcoat: 0, envMapIntensity: 1.05 },
    chrome: { metalness: 1, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.35 },
    plastic: { metalness: 0, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2 },
    pearl: { metalness: 0.25, roughness: 0.22, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 600], envMapIntensity: 1.4 },
    glass: { metalness: 0, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.55, envMapIntensity: 2.2 },
    velvet: { metalness: 0, roughness: 1, clearcoat: 0, sheen: 1, sheenRoughness: 0.45, envMapIntensity: 0.9 },
    holo: { metalness: 0.6, roughness: 0.12, clearcoat: 1, iridescence: 1, iridescenceIOR: 2.1, iridescenceThicknessRange: [100, 900], envMapIntensity: 1.6 },
    gold: { metalness: 1, roughness: 0.18, clearcoat: 1, envMapIntensity: 1.4, tint: 0xffcf6a },
  };

  const FACES = ['smile', 'grin', 'cat', 'calm', 'tongue', 'kawaii', 'wow'], EYES = ['round', 'happy', 'big', 'sleepy', 'star'];
  const HATS = ['crown', 'tophat', 'halo', 'headphones', 'bow', 'party', 'glasses', 'flower'];
  // acessórios: montados em volta do alto da cabeça (HD.top) e do rosto
  function hatFor(name, kind, HD, glow) {
    if (!HATS.includes(name)) return null;
    const g = new T.Group(), top = HD.top, metal = (c, r = 0.18) => new T.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: r, clearcoat: 1, envMapIntensity: 1.4 });
    const gold = metal(0xffc94a, 0.15), dark = new T.MeshPhysicalMaterial({ color: 0x0c0e16, roughness: 0.25, clearcoat: 1 });
    const pinkM = new T.MeshPhysicalMaterial({ color: 0xff5f9e, roughness: 0.35, clearcoat: 0.6 });
    const ey = 0.24 + HD.fy;
    if (name === 'crown') {
      const band = new T.Mesh(new T.CylinderGeometry(0.2, 0.22, 0.1, 40, 1, true), gold); band.position.y = top + 0.02; g.add(band);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const sp = new T.Mesh(new T.ConeGeometry(0.045, 0.13, 16), gold); sp.position.set(Math.cos(a) * 0.2, top + 0.13, Math.sin(a) * 0.2); g.add(sp);
        const gem = new T.Mesh(new T.SphereGeometry(0.022, 12, 8), glow); gem.position.set(Math.cos(a) * 0.212, top + 0.02, Math.sin(a) * 0.212); g.add(gem); }
      g.rotation.z = 0.12;
    } else if (name === 'tophat') {
      const brim = new T.Mesh(new T.CylinderGeometry(0.33, 0.33, 0.025, 48), dark); brim.position.y = top - 0.01; g.add(brim);
      const crown = new T.Mesh(new T.CylinderGeometry(0.2, 0.21, 0.32, 48), dark); crown.position.y = top + 0.15; g.add(crown);
      const band = new T.Mesh(new T.CylinderGeometry(0.212, 0.212, 0.05, 48), glow); band.position.y = top + 0.03; g.add(band);
      g.rotation.z = -0.15;
    } else if (name === 'halo') {
      const h = new T.Mesh(new T.TorusGeometry(0.26, 0.025, 12, 64), new T.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffd56a, emissiveIntensity: 1.6 }));
      h.rotation.x = Math.PI / 2; g.add(h); g.userData.anim = t => { h.position.y = top + 0.14 + Math.sin(t * 2) * 0.025; h.rotation.z = t * 0.5; };
    } else if (name === 'headphones') {
      const arcH = new T.Mesh(new T.TorusGeometry(0.58, 0.03, 12, 48, Math.PI), dark); arcH.position.y = HD.cy + 0.02; g.add(arcH);
      for (const sd of [-1, 1]) { const cup = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.1, 32), dark); cup.rotation.z = Math.PI / 2; cup.position.set(sd * 0.58, HD.cy + 0.02, 0); g.add(cup);
        const pad = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.02, 32), glow); pad.rotation.z = Math.PI / 2; pad.position.set(sd * 0.635, HD.cy + 0.02, 0); g.add(pad); }
    } else if (name === 'bow') {
      for (const sd of [-1, 1]) { const w = new T.Mesh(new T.ConeGeometry(0.09, 0.16, 24), pinkM); w.rotation.z = sd * Math.PI / 2; w.position.set(0.2 + sd * 0.08, top - 0.02, 0.12); g.add(w); }
      const knot = new T.Mesh(new T.SphereGeometry(0.045, 16, 12), pinkM); knot.position.set(0.2, top - 0.02, 0.12); g.add(knot);
    } else if (name === 'party') {
      const cone = new T.Mesh(new T.ConeGeometry(0.15, 0.3, 40), glow); cone.position.set(0, top + 0.11, 0); cone.rotation.z = -0.08; g.add(cone); // no meio: não encosta em antenas nem orelhas
      const pom = new T.Mesh(new T.SphereGeometry(0.05, 16, 12), new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6 })); pom.position.set(0.012, top + 0.27, 0); g.add(pom);
      for (let i = 0; i < 3; i++) { const dot = new T.Mesh(new T.SphereGeometry(0.018, 10, 8), gold); dot.position.set(0.01 * i, top + 0.03 + i * 0.07, 0.11 - i * 0.03); g.add(dot); }
    } else if (name === 'glasses') {
      // os óculos acompanham os olhos a cada quadro (antes ficavam parados enquanto os olhos se mexiam)
      const r = 0.125 * HD.es, rings = [-1, 1].map(sd => { const ring = new T.Mesh(new T.TorusGeometry(r, 0.014, 10, 48), dark); ring.userData.side = sd; g.add(ring); return ring; });
      const bridge = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, 1, 8), dark); bridge.rotation.z = Math.PI / 2; g.add(bridge);
      g.userData.anim = (t, m, lk, lookUp) => {
        const ly = ey + lk.y * 0.06 + lookUp * 0.05;
        for (const ring of rings) { const lx = lk.x * 0.09 + ring.userData.side * 0.165, z = HD.z(lx, ly) + 0.06; ring.position.set(lx, ly, z); ring.lookAt(lx * 3, ly * 2 + 0.1, 3); }
        const bx = lk.x * 0.09, gap = 0.33 - 2 * r; bridge.scale.y = Math.max(0.02, gap + 0.02); bridge.position.set(bx, ly + 0.03, HD.z(bx, ly) + 0.07);
      };
    } else if (name === 'flower') {
      const c = new T.Vector3(-0.3, top - 0.06, 0.25);
      const center = new T.Mesh(new T.SphereGeometry(0.04, 16, 12), new T.MeshStandardMaterial({ color: 0xffd23f, emissive: 0x6a4a00 })); center.position.copy(c); g.add(center);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const pt = new T.Mesh(new T.SphereGeometry(1, 14, 10), pinkM); pt.scale.set(0.05, 0.03, 0.018); pt.position.set(c.x + Math.cos(a) * 0.065, c.y + Math.sin(a) * 0.065, c.z); pt.rotation.z = a; g.add(pt); }
    }
    return g;
  }

  function create(canvas, opt = {}) {
    const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', premultipliedAlpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    const scene = new T.Scene();
    let accent = opt.accent || '#4c8dff';
    const darkEnv = opt.kind === 'wraith';
    scene.environment = makeEnv(renderer, accent, darkEnv);
    const cam = new T.PerspectiveCamera(opt.extras ? 34 : 30, 1, 0.1, 60);
    cam.position.set(0, 0.05, opt.extras ? 6.4 : 4.3); cam.lookAt(0, -0.12, 0);

    const root = new T.Group(); scene.add(root);
    const look = opt.look || {};
    const tex = TEXTURES[look.texture] || TEXTURES.matte, { tint: texTint, ...texProps } = tex;
    const bodyMat = new T.MeshPhysicalMaterial({ color: new T.Color(texTint ?? (opt.tint || '#d8e6ff')), side: T.DoubleSide, ...texProps });
    const kind = HEADS[opt.kind] ? opt.kind : 'ghost', HD = HEADS[kind], wr = kind === 'wraith';
    if (wr) { bodyMat.color.multiplyScalar(texTint ? 0.5 : 0.09); bodyMat.sheen = 1; bodyMat.sheenColor = new T.Color(0x232938); bodyMat.sheenRoughness = 0.7; bodyMat.envMapIntensity = 0.14; bodyMat.roughness = Math.max(bodyMat.roughness, 0.92); } // pano escuro com um brilho frio na borda
    const glowMat = new T.MeshStandardMaterial({ color: new T.Color(accent), emissive: new T.Color(accent), emissiveIntensity: 1.4, roughness: 0.35 });
    const pic = kind === 'picture'; // mascote de imagem: o corpo é uma imagem animada (sem rosto 3D)
    const shape = bodyFor(kind, bodyMat, glowMat, opt.tint);
    const geo = shape.geo;
    // barra em ondas macias (como na imagem de referência): 5 lobos arredondados embaixo
    if (shape.hem) { const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > HEM + 0.16) continue;
        const k = Math.min(1, (HEM + 0.16 - y) / 0.2), lobe = 0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 5), f = 1 + 0.035 * k * lobe;
        p.setXYZ(i, x * f, y - 0.06 * k * lobe, z * f); }
      geo.computeVertexNormals(); }
    geo.userData.base = Float32Array.from(geo.attributes.position.array);
    const picMat = new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, toneMapped: false, alphaTest: 0.02 }); // cores da imagem sem iluminação 3D
    const body = new T.Mesh(geo, pic ? picMat : bodyMat); root.add(body);
    if (pic) body.scale.set(1.2, 2.0, 1); // até a imagem carregar
    for (const x of shape.parts) root.add(x);

    const eyeMat = new T.MeshPhysicalMaterial({ color: 0x020308, roughness: 0.18, metalness: 0, clearcoat: 1 });
    const glint = new T.MeshBasicMaterial({ color: 0xffffff });
    const eyeKind = wr ? 'angry' : EYES.includes((opt.look || {}).eyes) ? opt.look.eyes : 'round';
    if (wr) { eyeMat.color.set(0x9aa4bd); eyeMat.emissive.set(0x2b3045); } // boca e detalhes pálidos sobre o escuro
    const wEye = new T.MeshBasicMaterial({ color: 0xbfd4ff, toneMapped: false }); // olhos que brilham
    // profundidade de cada estilo: o olho redondo fica um pouco embutido; os finos (^ ^ e estrela) ficam sobre a pele, senão afundam
    const EYE_Z = eyeKind === 'angry' ? 0.03 : eyeKind === 'happy' ? 0.014 : eyeKind === 'star' ? 0.004 : -0.015;
    const eyes = [-1, 1].map(s => {
      const g = new T.Group(), inner = new T.Group(); g.add(inner); g.userData.inner = inner;
      if (eyeKind === 'angry') { // frestas bravas: o lado de dentro mais baixo
        inner.add(new T.Mesh(new T.SphereGeometry(1, 24, 12), wEye)); inner.children[0].scale.set(0.115, 0.056, 0.02); g.userData.tilt = s * 0.42;
      } else if (eyeKind === 'happy') { // ^ ^ (olhos fechados de alegria)
        const a = new T.Mesh(new T.TorusGeometry(0.06, 0.016, 10, 24, Math.PI), eyeMat); a.position.y = -0.02; inner.add(a);
      } else if (eyeKind === 'star') {
        const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.045 : 0.1, a = Math.PI / 2 + i * Math.PI / 5; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
        inner.add(new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 }), glowMat));
      } else {
        const big = eyeKind === 'big';
        const e = new T.Mesh(new T.SphereGeometry(1, 24, 16), shape.eyeGlow ? glowMat : eyeMat); e.scale.set(big ? 0.1 : 0.085, big ? 0.14 : 0.125, 0.045); inner.add(e);
        const gl = new T.Mesh(new T.SphereGeometry(big ? 0.026 : 0.018, 10, 8), glint); gl.position.set(0.022, 0.04, 0.04); inner.add(gl);
        if (big) { const g2 = new T.Mesh(new T.SphereGeometry(0.011, 8, 6), glint); g2.position.set(-0.025, -0.035, 0.04); inner.add(g2); }
      }
      g.userData.side = s; root.add(g); return g;
    });
    // personalização (Ajustes → Mascote): expressão da boca, estilo dos olhos, bochechas e acessório
    const faceStyle = wr ? 'frown' : FACES.includes(look.face) ? look.face : 'smile';
    const pinkMat = new T.MeshBasicMaterial({ color: 0xff6f9e });
    // a boca é um grupo que fica encostado na pele, virado para fora (antes ficava um pouco dentro do corpo e sumia de lado)
    const mouth = new T.Group(); root.add(mouth);
    const arc = (r, tube, up = false) => { const m = new T.Mesh(new T.TorusGeometry(r, tube, 10, 28, Math.PI), eyeMat); if (!up) m.rotation.z = Math.PI; return m; };
    const faceMesh = new T.Group(); mouth.add(faceMesh);
    if (faceStyle === 'frown') faceMesh.add(arc(0.08, 0.012, true)); // linha torta para baixo
    else if (faceStyle === 'smile') faceMesh.add(arc(0.06, 0.014));
    else if (faceStyle === 'grin') { // sorrisão aberto (D), com língua
      const d = new T.Mesh(new T.CircleGeometry(0.075, 32, Math.PI, Math.PI), eyeMat); faceMesh.add(d);
      const tg = new T.Mesh(new T.CircleGeometry(0.04, 24, Math.PI, Math.PI), pinkMat); tg.position.set(0, -0.028, 0.002); tg.scale.y = 0.8; faceMesh.add(tg);
    } else if (faceStyle === 'cat') { for (const sd of [-1, 1]) { const a = arc(0.03, 0.011); a.position.x = sd * 0.03; faceMesh.add(a); } }
    else if (faceStyle === 'calm') { const l = new T.Mesh(new T.CapsuleGeometry(0.011, 0.06, 6, 12), eyeMat); l.rotation.z = Math.PI / 2; faceMesh.add(l); }
    else if (faceStyle === 'tongue') { // língua de desenho: "U" rosa saindo por baixo do sorriso, com a linha do meio
      faceMesh.add(arc(0.06, 0.014));
      const tg = new T.Group(); tg.position.set(0.016, -0.06, -0.002); faceMesh.add(tg);
      const tShape = new T.Shape(); tShape.moveTo(-0.034, 0.008); tShape.lineTo(-0.034, -0.02); tShape.absarc(0, -0.02, 0.034, Math.PI, 0, false); tShape.lineTo(0.034, 0.008); tShape.lineTo(-0.034, 0.008);
      tg.add(new T.Mesh(new T.ShapeGeometry(tShape, 16), pinkMat));
      const line = new T.Mesh(new T.PlaneGeometry(0.005, 0.034), new T.MeshBasicMaterial({ color: 0xd94a7a })); line.position.set(0, -0.02, 0.001); tg.add(line);
    }
    else if (faceStyle === 'kawaii') { const a = arc(0.035, 0.011); faceMesh.add(a); }
    else if (faceStyle === 'wow') { const o = new T.Mesh(new T.SphereGeometry(1, 18, 12), eyeMat); o.scale.set(0.04, 0.05, 0.012); faceMesh.add(o); }
    const mouthO = new T.Mesh(new T.SphereGeometry(1, 16, 12), eyeMat); mouthO.scale.set(0.035, 0.045, 0.012); mouth.add(mouthO); // susto/ouvindo
    // bochechas rosadas em qualquer modelo (a gotinha já vem com as dela)
    const cheeks = [];
    if (!pic && !wr && (look.blush ?? (faceStyle === 'kawaii' || !!shape.blush))) {
      const blushMat = new T.MeshBasicMaterial({ color: 0xff7aa8, transparent: true, opacity: 0.65, depthWrite: false });
      for (const sd of [-1, 1]) { const c = new T.Mesh(new T.SphereGeometry(1, 20, 12), blushMat); c.scale.set(0.07, 0.04, 0.01); c.userData.side = sd; root.add(c); cheeks.push(c); }
    }
    const hat = pic ? null : hatFor(look.hat, kind, HD, glowMat);
    if (hat) root.add(hat);
    // o rosto é desenhado por cima do corpo: antes, olhos e boca (peças planas numa cabeça curva) afundavam na pele
    // quando o mascote virava. Um "marcador" limpa a profundidade logo antes do rosto; de costas, o rosto some.
    const voidM = null; // (a Sombra não tem mais o disco preto: o rosto fica sobre o pano, com uma sombra pintada em volta)
    let nose = null; root.traverse(o => { if (o.userData.faceNose) nose = o; });
    const faceParts = [...eyes, mouth, ...cheeks, ...(nose ? [nose] : []), ...(voidM ? [voidM] : []), ...(look.hat === 'glasses' && hat ? [hat] : [])];
    const clearMark = new T.Mesh(new T.PlaneGeometry(0.001, 0.001), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    clearMark.renderOrder = 9; clearMark.frustumCulled = false; clearMark.onBeforeRender = r => r.clearDepth(); root.add(clearMark);
    faceParts.forEach((fp, i) => fp.traverse(o => { if (o.isMesh) o.renderOrder = fp === hat ? 11 : 10; }));

    // anel que "escaneia" o corpo, satélites quando trabalha
    const ringMat = new T.MeshBasicMaterial({ color: new T.Color(accent), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    // enquadramento pelo tamanho real (antenas, orelhas, chapéus e tentáculos incluídos), com folga em cima para
    // pulos e "pulinhos" e dos lados para dança e bracinhos: antes a câmera era fixa e acessórios altos saíam cortados
    const box = new T.Box3().setFromObject(root);
    let frameTop = box.max.y + 0.85, frameBot = box.min.y - 0.34, frameSide = Math.max(-box.min.x, box.max.x) + 0.24;
    function frameCam(aspect) {
      if (opt.extras) return; // o herói do Início tem a própria câmera (gira e acompanha o mouse)
      const tanV = Math.tan(T.MathUtils.degToRad(cam.fov / 2)), cy = (frameTop + frameBot) / 2;
      const d = Math.max((frameTop - frameBot) / 2 / tanV, frameSide / (tanV * aspect)) * 1.03;
      cam.position.set(0, cy, d); cam.lookAt(0, cy, 0);
    }
    frameCam(1);
    const refit = () => { box.setFromObject(root); frameTop = box.max.y + 0.85; frameBot = box.min.y - 0.34; frameSide = Math.max(-box.min.x, box.max.x) + 0.24; frameCam(cam.aspect); };
    if (pic) { // rosto 3D escondido; a imagem vem do main (cortada ou inteira) e vira textura
      [...eyes, mouth, ...cheeks].forEach(o => { o.userData.hidden = true; });
      const mode = look.imageMode || 'cut';
      if (look.image) window.nyx.call('mascot:data', look.image).then(r => {
        if (destroyed || !r?.url) return;
        const img = new Image();
        img.onload = () => {
          let src = img;
          if (mode === 'oval') { // moldura oval esfumada (para imagens com fundo que não dá para recortar)
            const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
            g.globalCompositeOperation = 'destination-in'; g.save(); g.translate(c.width / 2, c.height / 2); g.scale(1, c.height / c.width);
            const gr = g.createRadialGradient(0, 0, 0, 0, 0, c.width / 2); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.72, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = gr; g.fillRect(-c.width, -c.width, c.width * 2, c.width * 2); g.restore(); src = c;
          }
          if (mode !== 'oval') { // imagem cortada na altura do busto: esfuma a borda de baixo (se ela chegar até o fim da imagem)
            const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
            const row = g.getImageData(0, c.height - 2, c.width, 1).data; let solid = 0; for (let i = 3; i < row.length; i += 4) if (row[i] > 128) solid++;
            if (solid > c.width * 0.25) { g.globalCompositeOperation = 'destination-in'; const gr = g.createLinearGradient(0, c.height * 0.84, 0, c.height); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); src = c; }
          }
          const tex = new T.Texture(src); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
          picMat.map = tex; picMat.needsUpdate = true;
          const asp = img.width / img.height, H = asp < 0.8 ? 2.6 : 2.0; body.scale.set(Math.min(1.7, H * asp), H, 1); refit(); // imagens altas (corpo inteiro) ficam maiores
        };
        img.src = r.url;
      }).catch(() => {});
    }
    const ring = new T.Mesh(new T.TorusGeometry(0.72, 0.012, 8, 96), ringMat); ring.rotation.x = Math.PI / 2; root.add(ring);
    const sats = [0, 1, 2].map(i => { const m = new T.Mesh(new T.SphereGeometry(0.06, 20, 14), bodyMat); m.visible = false; root.add(m); return m; });

    // elementos extras do painel: esferas cromadas, cristal de vidro e anéis finos orbitando
    const extras = [];
    if (opt.extras) {
      // vidro "barato" (sem transmission): mesmo brilho, sem a passada extra de render nem o shader pesado que travava a GPU ao compilar
      const glass = new T.MeshPhysicalMaterial({ color: 0xbcd4ff, metalness: 0.1, roughness: 0.03, transparent: true, opacity: 0.5, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false });
      const chrome = bodyMat.clone(); chrome.color = new T.Color(0xffffff);
      const add = (mesh, r, speed, y, phase, tilt = 0) => { mesh.userData = { r, speed, y, phase, tilt }; scene.add(mesh); extras.push(mesh); };
      add(new T.Mesh(new T.IcosahedronGeometry(0.34, 0), glass), 2.1, 0.22, 0.55, 0.4);
      add(new T.Mesh(new T.SphereGeometry(0.2, 32, 24), chrome), 1.75, -0.3, -0.75, 2.2);
      add(new T.Mesh(new T.SphereGeometry(0.11, 24, 16), chrome), 2.5, 0.38, 0.95, 4.1);
      add(new T.Mesh(new T.OctahedronGeometry(0.2, 0), glass), 2.3, -0.18, -0.2, 5.3);
      add(new T.Mesh(new T.TorusGeometry(1.35, 0.012, 8, 160), chrome), 0, 0.12, -0.15, 0, 1.15);
      add(new T.Mesh(new T.TorusGeometry(1.6, 0.008, 8, 160), chrome), 0, -0.08, -0.1, 1, 1.3);
    }

    let W = 1, H = 1;
    const resize = () => {
      const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
      if (w === W && h === H) return; W = w; H = h;
      renderer.setSize(w, h, false); cam.aspect = w / h; frameCam(cam.aspect); cam.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

    // estado animado
    const st = { mood: 'idle', look: new T.Vector2(), lookT: new T.Vector2(), blink: 0, nextBlink: performance.now() + 2500, bump: 0, bumpV: 0, level: 0, spin: 0, paused: false, t0: performance.now(), facing: 0, facingT: 0, trick: null };
    const pos = geo.attributes.position, base = geo.userData.base;
    let last = performance.now();
    const faceLook = new T.Vector2(), faceDir = new T.Vector3();

    function frame(now) {
      if (st.paused) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const t = (now - st.t0) / 1000, m = st.mood;
      resize();
      // saia ondulando (mais rápido quando trabalha); a gotinha balança inteira; os outros só mexem as peças
      const speed = m === 'working' || m === 'scanning' ? 5.5 : m === 'sleep' ? 1.2 : 3;
      // truques (pulo, giro, dança, aceno, cócegas, tontura): duram pouco e somam ao movimento normal
      let tk = st.trick, tp = 0;
      if (tk) { tp = (now - tk.t0) / tk.ms; if (tp >= 1) { st.trick = tk = null; tp = 0; } }
      const tn = tk?.name, armMood = ['wave', 'dance', 'love', 'spin', 'tada', 'boo', 'jump', 'flip'].includes(tn) ? 'done' : m;
      for (const f of shape.anim) f(t, armMood);
      // a barra ondula de leve (mais rápido quando trabalha); a gotinha balança como água
      if (shape.wave === 'drop') {
        const sway = Math.sin(t * speed * 0.55) * 0.07, breathe = 0.012 * Math.sin(t * speed * 0.8);
        for (let i = 0; i < pos.count; i++) {
          const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], up = Math.max(0, (y - 0.25) / 0.69), k = 1 + breathe * (1 - up);
          pos.setXYZ(i, x * k + sway * up * up, y, z * k + sway * 0.4 * up * up);
        }
        pos.needsUpdate = true; geo.computeVertexNormals();
      }
      if (shape.wave === 'picture') {
        const amp = m === 'alert' || m === 'error' ? 2.2 : m === 'sleep' ? 0.35 : m === 'talking' || m === 'done' ? 1.6 : 1;
        for (let i = 0; i < pos.count; i++) {
          const x = base[i * 3], y = base[i * 3 + 1], k = Math.max(0, 0.45 - y); // 0 no topo ... ~1 embaixo
          pos.setXYZ(i, x + Math.sin(t * 1.5 + y * 5 + x * 2) * 0.014 * k * amp, y + Math.sin(t * 2.1 + x * 4) * 0.005 * k * amp, 0);
        }
        pos.needsUpdate = true;
      }
      if (shape.wave === 'wraith') { // o manto balança como se houvesse vento; mais agitado quando ele está bravo
        const amp = m === 'alert' || m === 'error' || tn === 'rattle' ? 2.4 : m === 'sleep' ? 0.4 : 1;
        for (let i = 0; i < pos.count; i++) {
          const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], k = Math.max(0, Math.min(1, (0.15 - y) / 1.1));
          if (k <= 0) { pos.setXYZ(i, x, y, z); continue; }
          const a = Math.atan2(z, x), f = 1 + 0.045 * amp * k * Math.sin(a * 3 + t * 1.7 - y * 2.5);
          pos.setXYZ(i, x * f, y + 0.03 * amp * k * Math.sin(a * 5 - t * 2.3), z * f);
        }
        pos.needsUpdate = true; geo.computeVertexNormals();
      }
      if (shape.hem) for (let i = 0; i < pos.count; i++) {
        const y = base[i * 3 + 1]; if (y > HEM + 0.16) continue;
        const x = base[i * 3], z = base[i * 3 + 2], k = Math.min(1, (HEM + 0.16 - y) / 0.2), w = Math.sin(Math.atan2(z, x) * 5 + t * speed);
        pos.setXYZ(i, x * (1 + 0.012 * k * w), y + 0.018 * k * w, z * (1 + 0.012 * k * w));
      }
      if (shape.hem) { pos.needsUpdate = true; geo.computeVertexNormals(); }

      // mola para "pulinhos" (reação a cliques e eventos)
      st.bumpV += (-st.bump * 180 - st.bumpV * 14) * dt; st.bump += st.bumpV * dt;
      const bob = m === 'sleep' ? Math.sin(t * 1.1) * 0.025 : Math.sin(t * 2) * 0.06;
      root.position.y = bob + st.bump * 0.25;
      root.scale.set(1 - st.bump * 0.12 + st.level * 0.06, 1 + st.bump * 0.18 + st.level * 0.08, 1 - st.bump * 0.12 + st.level * 0.06);
      st.spin += dt * (m === 'thinking' ? 1.6 : m === 'working' ? 0.6 : 0);
      st.facing += (st.facingT - st.facing) * Math.min(1, dt * 5);
      root.rotation.y = (m === 'thinking' ? Math.sin(st.spin) * 0.5 : Math.sin(t * 0.7) * 0.12) + st.facing;
      root.rotation.z = Math.sin(t * 1.3) * 0.04;
      root.rotation.x = 0; root.position.x = 0;
      // truques com antecipação, "amassa e estica" e aterrissagem; tudo cabe na folga do enquadramento (frameTop/frameSide)
      if (tn) {
        const io = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2, seg = (a, b) => Math.min(1, Math.max(0, (tp - a) / (b - a)));
        let y = 0, x = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1;
        const crouch = (k) => { sy *= 1 - 0.2 * k; sx *= 1 + 0.12 * k; y -= 0.04 * k; };
        if (tn === 'jump') { // agacha, salta esticado dando uma volta no ar, aterrissa amassado
          const c = Math.sin(seg(0, 0.2) * Math.PI / 2) * (1 - seg(0.2, 0.25)), air = seg(0.22, 0.8), land = Math.sin(seg(0.8, 1) * Math.PI);
          crouch(c + land * 0.8); y += Math.sin(air * Math.PI) * 0.5; sy *= 1 + 0.08 * Math.sin(air * Math.PI); ry = io(air) * Math.PI * 2;
        } else if (tn === 'flip') { // mortal para trás
          const c = Math.sin(seg(0, 0.18) * Math.PI / 2) * (1 - seg(0.18, 0.22)), air = seg(0.2, 0.82), land = Math.sin(seg(0.82, 1) * Math.PI);
          crouch(c + land); y += Math.sin(air * Math.PI) * 0.42; rx = -io(air) * Math.PI * 2;
        } else if (tn === 'spin') { // pirueta: sobe um pouco, gira duas vezes e para com um balanço
          const a = seg(0, 0.85); y += Math.sin(a * Math.PI) * 0.14; ry = io(a) * Math.PI * 4; sy *= 1 + 0.06 * Math.sin(a * Math.PI); rz = Math.sin(seg(0.85, 1) * Math.PI * 2) * 0.08;
        } else if (tn === 'dance') { // passinho para os lados no ritmo, com pulinhos e rebolado
          const b = tp * 8; x = Math.sin(tp * Math.PI * 4) * 0.13; y += Math.abs(Math.sin(b * Math.PI)) * 0.13; rz = -Math.sin(tp * Math.PI * 4) * 0.2; ry = Math.sin(tp * Math.PI * 2) * 0.45;
          sy *= 1 - 0.07 * Math.pow(Math.cos(b * Math.PI), 8); sx *= 1 + 0.05 * Math.pow(Math.cos(b * Math.PI), 8);
        } else if (tn === 'wave') { // inclina e acena animado
          const k = Math.sin(seg(0, 0.15) * Math.PI / 2) * (1 - seg(0.85, 1)); rz = 0.14 * k; y += Math.abs(Math.sin(tp * Math.PI * 6)) * 0.04 * k; ry = -0.25 * k;
        } else if (tn === 'tickle') { const k = 1 - tp; rz = Math.sin(tp * 60) * 0.14 * k; y += Math.abs(Math.sin(tp * 30)) * 0.08 * k; sy *= 1 - 0.06 * Math.abs(Math.sin(tp * 30)) * k; }
        else if (tn === 'dizzy') { const k = 1 - tp; rz = Math.sin(tp * Math.PI * 6) * 0.25 * k; rx = Math.cos(tp * Math.PI * 6) * 0.15 * k; x = Math.sin(tp * Math.PI * 3) * 0.06 * k; }
        else if (tn === 'nod') rx = Math.sin(tp * Math.PI * 4) * 0.2 * (1 - tp);
        else if (tn === 'love') { y += Math.sin(seg(0, 1) * Math.PI) * 0.16; rz = Math.sin(tp * Math.PI * 2) * 0.1; const beat = Math.pow(Math.abs(Math.sin(tp * Math.PI * 5)), 6); sx *= 1 + 0.07 * beat; sy *= 1 + 0.07 * beat; }
        else if (tn === 'hmph') { const a = io(seg(0, 0.2)) - io(seg(0.78, 1)); ry = a * 0.95; rz = 0.07 * a; rx = -0.05 * a; } // vira o rosto para o lado, emburrada
        else if (tn === 'stomp') { const b = Math.abs(Math.sin(tp * Math.PI * 3)); y -= 0.02 * (1 - b); sy *= 1 - 0.06 * (1 - b); rz = Math.sin(tp * Math.PI * 6) * 0.05; } // batidinhas de pé
        else if (tn === 'rattle') { const k = 1 - tp * 0.4; rz = Math.sin(tp * 80) * 0.09 * k; x = Math.sin(tp * 63) * 0.05 * k; sx *= 1 + 0.03 * Math.abs(Math.sin(tp * 40)); }
        else if (tn === 'loom') { const a = Math.sin(seg(0, 0.45) * Math.PI / 2) * (1 - io(seg(0.7, 1))); sy *= 1 + 0.2 * a; sx *= 1 + 0.12 * a; rx = 0.14 * a; y += 0.05 * a; }
        else if (tn === 'sigh') { const a = Math.sin(tp * Math.PI); y -= 0.1 * a; sy *= 1 - 0.08 * a; rz = 0.05 * a; rx = 0.1 * a; }
        else if (tn === 'turn') { const a = io(seg(0, 0.22)) - io(seg(0.74, 1)); ry = a * Math.PI * 0.97; rz = 0.03 * a; } // vira as costas para você
        else if (tn === 'glare') { const a = Math.sin(seg(0, 0.35) * Math.PI / 2) * (1 - seg(0.8, 1)); rx = 0.1 * a; sy *= 1 + 0.06 * a; sx *= 1 - 0.03 * a; }
        else if (tn === 'boo') { // se encolhe e cresce de repente: "Bu!"
          const hide = Math.sin(seg(0, 0.35) * Math.PI / 2) * (1 - seg(0.35, 0.42)), pop = Math.sin(seg(0.38, 1) * Math.PI);
          crouch(hide * 1.3); sx *= 1 + 0.15 * pop; sy *= 1 + 0.15 * pop; y += 0.06 * pop; rx = -0.15 * pop;
        } else if (tn === 'tada') { // comemoração: salto com pirueta e braços para cima
          const c = Math.sin(seg(0, 0.15) * Math.PI / 2) * (1 - seg(0.15, 0.2)), air = seg(0.18, 0.7), land = Math.sin(seg(0.7, 0.85) * Math.PI);
          crouch(c + land * 0.7); y += Math.sin(air * Math.PI) * 0.45; ry = io(air) * Math.PI * 2; rz = Math.sin(seg(0.85, 1) * Math.PI * 3) * 0.08 * (1 - seg(0.85, 1));
        }
        root.position.x = x; root.position.y += y; root.rotation.x = rx; root.rotation.y += ry; root.rotation.z += rz;
        root.scale.x *= sx; root.scale.z *= sx; root.scale.y *= sy;
      }

      if (pic) { // a imagem vira um pouco para onde o mouse está, e muda de tom com o humor
        root.rotation.y += st.look.x * 0.3; root.rotation.x += -st.look.y * 0.14;
        const dim = m === 'sleep' ? 0.62 : 1, rr = m === 'alert' || m === 'error' ? 1 : dim, gb = m === 'alert' || m === 'error' ? 0.62 : dim;
        picMat.color.setRGB(rr, gb, m === 'sleep' ? 0.78 : gb);
      }
      const front = faceDir.set(0, 0, 1).applyEuler(root.rotation).z > 0.2; // de costas (giro, mortal): esconde o rosto
      for (const fp of faceParts) fp.visible = front && !fp.userData.hidden;
      clearMark.visible = front;
      // olhos seguem o alvo, piscam sozinhos e fecham dormindo
      st.look.lerp(st.lookT, Math.min(1, dt * 8));
      if (now > st.nextBlink) { st.blink = 1; st.nextBlink = now + 2200 + Math.random() * 3800; }
      st.blink = Math.max(0, st.blink - dt * 7);
      const lookUp = m === 'thinking' ? 0.6 : 0;
      // rosto "de desenho": quando o corpo vira, o rosto escorrega de volta para o meio (não fica na beirada da cabeça)
      const fl = faceLook.set(Math.max(-1.6, Math.min(1.6, st.look.x - Math.sin(root.rotation.y) * 2.8)), st.look.y);
      const open = m === 'sleep' ? 0.12 : m === 'listening' ? 1.25 : m === 'alert' ? 1.3 : 1;
      // Sombra: olhos mudam de cor com o humor e ficam vermelhos e mais inclinados quando ele se irrita
      const rage = wr && (m === 'alert' || m === 'error' || tn === 'glare' || tn === 'rattle' || tn === 'loom');
      if (wr) wEye.color.setHex(rage ? 0xff2a2a : m === 'sleep' ? 0x2d3550 : m === 'thinking' || m === 'working' ? 0xffd27a : m === 'scanning' ? 0x6ff0ff : m === 'listening' ? 0xffffff : 0xbfd4ff);
      for (const e of eyes) {
        const lx = fl.x * 0.09 + e.userData.side * 0.165, ly = 0.24 + HD.fy + st.look.y * 0.06 + lookUp * 0.05;
        const dz = HD.z(lx, ly);
        e.position.set(lx, ly, dz + EYE_Z);
        e.lookAt(lx * 3, ly * 2 + 0.1, 3);
        const lid = eyeKind === 'sleepy' ? 0.5 : 1, closes = eyeKind !== 'happy'; // ^ ^ não pisca
        e.scale.y = (closes ? Math.max(0.08, (1 - Math.sin(Math.min(1, st.blink) * Math.PI)) * open * lid) : (m === 'sleep' ? 0.6 : 1)) * HD.es;
        e.scale.x = (m === 'done' ? 1.08 : 1) * HD.es;
        e.userData.inner.rotation.z = (eyeKind === 'star' ? Math.sin(t * 1.5 + e.userData.side) * 0.15 : 0) + (e.userData.tilt || 0) * (rage ? 1.35 : 1);
      }
      // boca: sempre visível (antes só aparecia ao terminar uma tarefa ou falar); susto e escuta viram "O"
      const oMouth = m === 'alert' || m === 'error' || m === 'listening';
      faceMesh.visible = !oMouth; mouthO.visible = oMouth;
      const mx = fl.x * 0.06, my = 0.105 + HD.fy + st.look.y * 0.04, mz = HD.z(mx, my);
      mouth.position.set(mx, my, mz + (wr ? 0.034 : 0.012));
      mouth.lookAt(mx * 4, (my - HD.cy) * 4 + HD.cy, mz * 4 + 0.012); // virada para fora, seguindo a curva da cabeça
      const sleepy = m === 'sleep' ? 0.6 : 1;
      if (m === 'talking') faceMesh.scale.set(1, 0.7 + Math.abs(Math.sin(t * 12)) * 0.9, 1);
      else faceMesh.scale.set(m === 'done' ? 1.15 : sleepy, m === 'done' ? 1.2 : sleepy, 1);
      if (nose) { const nx = fl.x * 0.06, ny = CY + 0.045; nose.position.set(nx, ny, HD.z(nx, ny) + 0.01); }
      for (const c of cheeks) { const cx = c.userData.side * 0.3 + fl.x * 0.05, cy = 0.11 + HD.fy + st.look.y * 0.04, cz = HD.z(cx, cy); c.position.set(cx, cy, cz + 0.004); c.lookAt(cx * 4, (cy - HD.cy) * 4 + HD.cy, cz * 4); }
      if (hat?.userData.anim) hat.userData.anim(t, m, fl, lookUp);

      // cor do corpo: alerta pulsa avermelhado
      if (m === 'alert' || m === 'error') bodyMat.emissive.setRGB((0.35 + 0.25 * Math.sin(t * 6)) * (wr ? 0.28 : 1), 0.02, 0.04);
      else bodyMat.emissive.setRGB(0, 0, 0);

      ringMat.opacity += ((m === 'scanning' ? 0.95 : 0) - ringMat.opacity) * Math.min(1, dt * 6);
      ring.position.y = 0.1 + Math.sin(t * 2.4) * 0.7;
      sats.forEach((s, i) => {
        s.visible = m === 'working' || m === 'thinking';
        const a = t * 2.2 + i * 2.094;
        s.position.set(Math.cos(a) * 0.95, 0.15 + Math.sin(a * 1.3) * 0.25, Math.sin(a) * 0.95);
      });
      for (const x of extras) {
        const u = x.userData, a = t * u.speed + u.phase;
        if (u.r) { x.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 0.8 + u.phase) * 0.18, Math.sin(a) * u.r * 0.6 - 0.6); x.rotation.x = t * 0.4 + u.phase; x.rotation.y = t * 0.5; }
        else { x.rotation.set(u.tilt + Math.sin(t * 0.3 + u.phase) * 0.1, 0, t * u.speed); x.position.y = u.y; }
      }
      if (opt.extras) { cam.position.x += (st.look.x * 0.5 - cam.position.x) * Math.min(1, dt * 2); cam.position.y += (0.05 + st.look.y * 0.3 - cam.position.y) * Math.min(1, dt * 2); cam.lookAt(0, -0.12, 0); }
      renderer.render(scene, cam);
    }
    // compila os shaders em segundo plano antes do 1º quadro e só então aparece (sem travar a tela)
    let ready = false;
    canvas.style.opacity = '0';
    const go = () => { if (destroyed) return; ready = true; canvas.style.transition = 'opacity .45s ease'; canvas.style.opacity = '1'; if (!document.hidden && !st.paused) renderer.setAnimationLoop(frame); };
    let destroyed = false;
    (renderer.compileAsync ? renderer.compileAsync(scene, cam) : Promise.resolve()).catch(() => {}).then(go);
    const onVis = () => { if (document.hidden) { st.paused = true; renderer.setAnimationLoop(null); } else if (ready) { st.paused = false; last = performance.now(); renderer.setAnimationLoop(frame); } };
    document.addEventListener('visibilitychange', onVis);

    return {
      setMood(m) { if (m !== st.mood) { st.mood = m; if (m === 'done' || m === 'alert') this.bump(1); } },
      get mood() { return st.mood; },
      look(x, y) { st.lookT.set(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))); },
      face(a) { st.facingT = a; },
      bump(k = 1) { st.bumpV += 3.2 * k; },
      trick(name, ms = { jump: 1000, hmph: 1900, stomp: 1000, rattle: 1100, loom: 1900, sigh: 2000, turn: 3200, glare: 1700, flip: 1100, spin: 1300, dance: 4200, wave: 2200, tickle: 900, dizzy: 1800, nod: 900, love: 2400, boo: 1300, tada: 1500 }[name] || 1000) { st.trick = { name, ms, t0: performance.now() }; },
      get busy() { return !!st.trick; },
      // onde o corpo aparece dentro do canvas (frações 0..1), parado: para o balão e os efeitos ficarem colados nele
      bodyRect() {
        cam.updateMatrixWorld();
        const top = new T.Vector3(0, box.max.y, 0).project(cam), bot = new T.Vector3(0, box.min.y, 0).project(cam), side = new T.Vector3(frameSide - 0.24, 0, 0).project(cam);
        return { top: (1 - top.y) / 2, bottom: (1 - bot.y) / 2, left: (1 - side.x) / 2, right: (1 + side.x) / 2 };
      },
      level(v) { st.level = Math.max(0, Math.min(1, v)); },
      setAccent(c) { if (c === accent) return; accent = c; scene.environment?.dispose(); scene.environment = makeEnv(renderer, c, darkEnv); ringMat.color.set(c); glowMat.color.set(c); glowMat.emissive.set(c); },
      setTint(c) { if (pic) return; bodyMat.color.set(c); if (wr && !texTint) bodyMat.color.multiplyScalar(0.09); },
      pause(p) { st.paused = p; if (ready) renderer.setAnimationLoop(p ? null : frame); last = performance.now(); },
      destroy() { destroyed = true; renderer.setAnimationLoop(null); ro.disconnect(); document.removeEventListener('visibilitychange', onVis); scene.environment?.dispose(); renderer.dispose(); renderer.forceContextLoss(); }, // libera o contexto WebGL (o Chromium só aguenta ~16)
    };
  }
  return { create };
})();
