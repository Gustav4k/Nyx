// O corpo do Nyx: um fantasma 3D espelhado (cromo que reflete um estúdio azul/branco/preto) desenhado com Three.js a 60 fps.
// Usado pelo mascote, pela ilha e pelo painel. Nyx3D.create(canvas, opções) devolve controles de humor, olhar e cor.
'use strict';
const Nyx3D = (() => {
  const T = window.THREE;

  function makeEnv(renderer, accent) {
    const env = new T.Scene();
    // céu em degradê (claro em cima, horizonte azul, chão escuro): é o que faz o cromo parecer espelho e não preto
    const sky = new T.SphereGeometry(9, 32, 16), pos = sky.attributes.position, cols = [];
    const top = new T.Color(0xc8d8ff), hor = new T.Color(0x2c4a9a), low = new T.Color(0x04060e), c = new T.Color();
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 9; y > 0 ? c.lerpColors(hor, top, Math.pow(y, 0.7)) : c.lerpColors(hor, low, Math.min(1, -y * 2.2)); cols.push(c.r, c.g, c.b); }
    sky.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    env.add(new T.Mesh(sky, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    const box = (w, h, color, k, pos) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m);
    };
    box(7, 1.4, 0xffffff, 3.2, [0, 5.5, 0.5]);   // luz de cima (branca)
    box(1.6, 7, accent, 2.6, [-5.5, 0.3, 1.5]);   // lateral na cor de destaque
    box(1.6, 7, 0x1838ff, 1.6, [5.5, 0.3, 1]);    // lateral azul profundo
    box(7, 0.5, 0xffffff, 1.8, [0, -1.2, 5.5]);   // filete frontal: brilho na borda
    box(3, 3, 0x0a1a44, 1, [0, 0, -5.5]);         // fundo
    box(6, 3, 0x8fb0ff, 1.1, [0, 1.2, 5.5]);      // painel macio atrás da câmera: ilumina a frente
    const pm = new T.PMREMGenerator(renderer);
    const tex = pm.fromScene(env, 0.025).texture;
    pm.dispose();
    return tex;
  }

  function ghostGeometry() {
    const R = 0.55, H0 = 0.12, pts = [];
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI / 2; pts.push(new T.Vector2(Math.max(0.0001, R * Math.sin(a)), H0 + R * Math.cos(a))); }
    for (let i = 1; i <= 12; i++) { const k = i / 12; pts.push(new T.Vector2(R * (1 + 0.1 * k * k), H0 - k * 1.02)); }
    return new T.LatheGeometry(pts, 80);
  }

  // Outros corpos (mesma cabeça redonda na frente, para olhos e boca servirem a todos). parts: peças extras; anim: o que mexe por quadro.
  // perfil da gota (lágrima): x = A·sen t·sen(t/2)^1.25, y = B·cos t + C, t de 0 (ponta) a π (fundo)
  const DROP = (() => { const pts = []; for (let i = 0; i <= 96; i++) { const t = (i / 96) * Math.PI; pts.push([Math.max(0.0001, 0.86 * Math.sin(t) * Math.pow(Math.sin(t / 2), 1.25)), 0.88 * Math.cos(t) + 0.06]); } return pts; })();
  const dropR = y => { for (let i = 1; i < DROP.length; i++) { const [x0, y0] = DROP[i - 1], [x1, y1] = DROP[i]; if (y <= y0 && y >= y1) return x0 + (x1 - x0) * (y0 - y) / (y0 - y1 || 1); } return 0; };
  const sphere = (r, cy) => (x, y) => Math.sqrt(Math.max(0, r * r - x * x - (y - cy) * (y - cy)));
  // z(x, y): onde fica a superfície da frente (olhos e boca encostam nela); fy desce o rosto; es aumenta os olhos
  // top: onde fica o alto da cabeça (acessórios); cx: centro da cabeça (para a normal da pele)
  const head = (extra = {}) => ({ z: sphere(0.55, 0.12), fy: 0, es: 1, top: 0.67, cy: 0.12, ...extra });
  const HEADS = { ghost: head(), robot: head(), cat: head(), bunny: head(), bear: head({ es: 0.95, z: sphere(0.57, 0.12) }), alien: head({ es: 1.35, fy: -0.03, z: sphere(0.55, 0.14), cy: 0.14, top: 0.69 }), // mesma medida do corpo: senão o rosto fica dentro da pele
    blob: { z: (x, y) => Math.sqrt(Math.max(0, dropR(y) ** 2 - x * x)), fy: -0.2, es: 1.18, top: 0.9, cy: -0.25 },
    jelly: { z: sphere(0.62, -0.05), fy: -0.12, es: 1.05, top: 0.57, cy: -0.05 } };
  // corpo arredondado embaixo (gato, coelho, urso, alienígena)
  function roundBody(R = 0.55, H0 = 0.12, flare = 0.14) {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI / 2; pts.push(new T.Vector2(Math.max(0.0001, R * Math.sin(a)), H0 + R * Math.cos(a))); }
    for (let i = 1; i <= 18; i++) { const a = (i / 18) * Math.PI / 2; pts.push(new T.Vector2(Math.max(0.0001, R * (1 + flare * Math.sin(2 * a)) * Math.pow(Math.cos(a), 0.55)), H0 - 0.95 * Math.sin(a))); }
    return new T.LatheGeometry(pts, 80);
  }
  function bodyFor(kind, mat, glow) {
    const parts = [], anim = [];
    let geo;
    if (kind === 'robot') {
      geo = new T.CapsuleGeometry(0.55, 0.42, 16, 64); geo.translate(0, -0.09, 0);
      const stem = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.24, 12), mat); stem.position.set(0, 0.76, 0); parts.push(stem);
      const tip = new T.Mesh(new T.SphereGeometry(0.065, 24, 16), glow); tip.position.set(0, 0.9, 0); parts.push(tip);
      anim.push((t, m) => { const k = m === 'working' || m === 'thinking' ? 9 : 2.5; tip.scale.setScalar(1 + 0.18 * Math.sin(t * k)); });
      for (const sd of [-1, 1]) { const ear = new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 0.1, 40), mat); ear.rotation.z = Math.PI / 2; ear.position.set(sd * 0.57, 0.14, 0); parts.push(ear); }
      const chest = new T.Mesh(new T.TorusGeometry(0.11, 0.02, 12, 48), glow); chest.position.set(0, -0.26, 0.548); parts.push(chest);
      anim.push(t => { chest.rotation.z = t * 1.5; });
      return { geo, parts, anim, eyeGlow: true };
    }
    if (kind === 'cat') {
      const R = 0.55, H0 = 0.12, pts = [];
      for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI / 2; pts.push(new T.Vector2(Math.max(0.0001, R * Math.sin(a)), H0 + R * Math.cos(a))); }
      for (let i = 1; i <= 18; i++) { const a = (i / 18) * Math.PI / 2; pts.push(new T.Vector2(Math.max(0.0001, R * (1 + 0.14 * Math.sin(2 * a)) * Math.pow(Math.cos(a), 0.55)), H0 - 0.95 * Math.sin(a))); }
      geo = new T.LatheGeometry(pts, 80);
      for (const sd of [-1, 1]) {
        const ear = new T.Mesh(new T.ConeGeometry(0.17, 0.36, 40), mat); ear.position.set(sd * 0.3, 0.64, -0.02); ear.rotation.z = -sd * 0.4; parts.push(ear);
        const inner = new T.Mesh(new T.ConeGeometry(0.085, 0.2, 24), glow); inner.position.set(sd * 0.31, 0.63, 0.085); inner.rotation.set(-0.25, 0, -sd * 0.4); parts.push(inner);
        for (const j of [0, 1]) { const w = new T.Mesh(new T.CylinderGeometry(0.005, 0.005, 0.3, 6), glow); w.rotation.z = Math.PI / 2 + sd * (j ? -0.16 : 0.1); w.position.set(sd * 0.4, 0.07 - j * 0.05, 0.43); parts.push(w); }
      }
      const curve = new T.CatmullRomCurve3([new T.Vector3(0, -0.55, -0.4), new T.Vector3(0.3, -0.72, -0.66), new T.Vector3(0.55, -0.4, -0.75), new T.Vector3(0.48, 0.02, -0.7)]);
      const tail = new T.Group(), tm = new T.Mesh(new T.TubeGeometry(curve, 48, 0.055, 14), mat); tail.add(tm); parts.push(tail);
      anim.push((t, m) => { tail.rotation.y = Math.sin(t * (m === 'working' ? 5 : 1.8)) * 0.35; });
      return { geo, parts, anim };
    }
    if (kind === 'bunny') {
      geo = roundBody(0.55, 0.12, 0.1);
      const pink = new T.MeshBasicMaterial({ color: 0xffa6c9 });
      const ears = [-1, 1].map(sd => {
        const g = new T.Group(); g.position.set(sd * 0.2, 0.52, -0.04); g.rotation.z = -sd * 0.22;
        const e = new T.Mesh(new T.CapsuleGeometry(0.1, 0.28, 12, 32), mat); e.position.y = 0.22; g.add(e);
        const inner = new T.Mesh(new T.CapsuleGeometry(0.05, 0.2, 8, 24), pink); inner.position.set(0, 0.22, 0.07); inner.scale.z = 0.4; g.add(inner);
        parts.push(g); return g;
      });
      const tail = new T.Mesh(new T.SphereGeometry(0.13, 24, 16), mat); tail.position.set(0, -0.62, -0.42); parts.push(tail);
      anim.push((t, m) => { const k = m === 'working' ? 6 : m === 'sleep' ? 0.6 : 2; ears.forEach((g, i) => { g.rotation.x = -0.1 + Math.sin(t * k + i * 1.3) * (m === 'sleep' ? 0.04 : 0.12); }); });
      return { geo, parts, anim };
    }
    if (kind === 'bear') {
      geo = roundBody(0.57, 0.12, 0.16);
      for (const sd of [-1, 1]) {
        const ear = new T.Mesh(new T.SphereGeometry(0.17, 32, 20), mat); ear.position.set(sd * 0.4, 0.58, -0.05); ear.scale.z = 0.6; parts.push(ear);
        const inner = new T.Mesh(new T.SphereGeometry(0.09, 24, 16), glow); inner.position.set(sd * 0.4, 0.57, 0.04); inner.scale.z = 0.35; parts.push(inner);
      }
      const nose = new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.MeshPhysicalMaterial({ color: 0x0b0d14, roughness: 0.2, clearcoat: 1 }));
      nose.scale.set(0.05, 0.035, 0.03); nose.position.set(0, 0.165, sphere(0.57, 0.12)(0, 0.165) + 0.008); parts.push(nose);
      return { geo, parts, anim };
    }
    if (kind === 'alien') {
      geo = roundBody(0.55, 0.14, 0.08);
      const balls = [];
      for (const sd of [-1, 1]) {
        const curve = new T.CatmullRomCurve3([new T.Vector3(sd * 0.16, 0.6, 0), new T.Vector3(sd * 0.24, 0.76, 0.02), new T.Vector3(sd * 0.36, 0.88, 0.04)]);
        parts.push(new T.Mesh(new T.TubeGeometry(curve, 20, 0.018, 8), mat));
        const b = new T.Mesh(new T.SphereGeometry(0.07, 24, 16), glow); b.position.set(sd * 0.36, 0.9, 0.04); parts.push(b); balls.push(b);
      }
      anim.push((t, m) => { const k = m === 'working' || m === 'thinking' ? 8 : 2.2; balls.forEach((b, i) => b.scale.setScalar(1 + 0.22 * Math.sin(t * k + i * Math.PI))); });
      return { geo, parts, anim };
    }
    if (kind === 'jelly') {
      // água-viva: domo com borda ondulada e tentáculos que balançam
      const pts = [];
      for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI / 2; pts.push(new T.Vector2(Math.max(0.0001, 0.62 * Math.sin(a)), -0.05 + 0.62 * Math.cos(a))); }
      pts.push(new T.Vector2(0.66, -0.1), new T.Vector2(0.6, -0.16), new T.Vector2(0.45, -0.13), new T.Vector2(0.0001, -0.12));
      geo = new T.LatheGeometry(pts, 96);
      Object.assign(mat, { metalness: 0.35, roughness: 0.12, iridescence: 0.7, iridescenceIOR: 1.33, iridescenceThicknessRange: [150, 500], envMapIntensity: 1.8 });
      const tents = [];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.3, r = 0.34 + (i % 2) * 0.12, len = 0.55 + (i % 3) * 0.12;
        const g = new T.Group(); g.position.set(Math.cos(a) * r, -0.12, Math.sin(a) * r * 0.8);
        const curve = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(0.05, -len * 0.35, 0), new T.Vector3(-0.04, -len * 0.7, 0), new T.Vector3(0.03, -len, 0)]);
        g.add(new T.Mesh(new T.TubeGeometry(curve, 24, 0.022 - (i % 2) * 0.006, 8), i % 2 ? glow : mat)); parts.push(g); tents.push(g);
      }
      anim.push((t, m) => { const k = m === 'working' ? 4 : m === 'sleep' ? 0.8 : 1.8; tents.forEach((g, i) => { g.rotation.z = Math.sin(t * k + i) * 0.18; g.rotation.x = Math.cos(t * k * 0.8 + i * 0.7) * 0.14; }); });
      return { geo, parts, anim };
    }
    if (kind === 'blob') {
      geo = new T.LatheGeometry(DROP.map(([x, y]) => new T.Vector2(x, y)), 96);
      // água: menos metal, reflexo furta-cor leve (sem transmission, que pesa na GPU)
      Object.assign(mat, { metalness: 0.3, roughness: 0.14, iridescence: 0.55, iridescenceIOR: 1.33, iridescenceThicknessRange: [120, 420], envMapIntensity: 1.7 });
      const onFace = (x, y, lift = 0.004) => new T.Vector3(x, y, HEADS.blob.z(x, y) + lift);
      // brilho de desenho no alto à esquerda (acompanha a curva da gota)
      const shineMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
      const shine = new T.Mesh(new T.SphereGeometry(1, 20, 12), shineMat); shine.scale.set(0.045, 0.12, 0.012);
      shine.position.copy(onFace(-0.2, 0.36, 0.01)); shine.rotation.set(-0.45, -0.35, -0.55); parts.push(shine);
      const dot = new T.Mesh(new T.SphereGeometry(1, 14, 10), shineMat); dot.scale.set(0.028, 0.028, 0.01);
      dot.position.copy(onFace(-0.25, 0.17, 0.01)); dot.rotation.set(-0.2, -0.4, 0); parts.push(dot);
      // bochechas rosadas
      const blush = new T.MeshBasicMaterial({ color: 0xff7aa8, transparent: true, opacity: 0.7, depthWrite: false });
      for (const sd of [-1, 1]) { const c = new T.Mesh(new T.SphereGeometry(1, 20, 12), blush); c.scale.set(0.075, 0.042, 0.012); c.position.copy(onFace(sd * 0.3, -0.13, 0.006)); c.rotation.y = sd * 0.5; parts.push(c); }
      return { geo, parts, anim, wave: 'drop' };
    }
    return { geo: ghostGeometry(), parts, anim, wave: 'skirt' };
  }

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
      const cone = new T.Mesh(new T.ConeGeometry(0.15, 0.3, 40), glow); cone.position.set(0.08, top + 0.11, 0); cone.rotation.z = -0.25; g.add(cone);
      const pom = new T.Mesh(new T.SphereGeometry(0.05, 16, 12), new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6 })); pom.position.set(0.15, top + 0.26, 0); g.add(pom);
      for (let i = 0; i < 3; i++) { const dot = new T.Mesh(new T.SphereGeometry(0.018, 10, 8), gold); dot.position.set(0.12 + (i - 1) * 0.02, top + 0.03 + i * 0.07, 0.1 - i * 0.03); g.add(dot); }
    } else if (name === 'glasses') {
      for (const sd of [-1, 1]) { const ring = new T.Mesh(new T.TorusGeometry(0.1, 0.014, 10, 40), dark); ring.position.set(sd * 0.165, ey, HD.z(sd * 0.165, ey) + 0.05); g.add(ring); }
      const bridge = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, 0.12, 8), dark); bridge.rotation.z = Math.PI / 2; bridge.position.set(0, ey + 0.02, HD.z(0, ey) + 0.05); g.add(bridge);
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
    scene.environment = makeEnv(renderer, accent);
    const cam = new T.PerspectiveCamera(opt.extras ? 34 : 30, 1, 0.1, 60);
    cam.position.set(0, 0.05, opt.extras ? 6.4 : 4.3); cam.lookAt(0, -0.12, 0);

    const root = new T.Group(); scene.add(root);
    const bodyMat = new T.MeshPhysicalMaterial({ color: new T.Color(opt.tint || '#d8e6ff'), metalness: 1, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.35, side: T.DoubleSide });
    const kind = HEADS[opt.kind] ? opt.kind : 'ghost', HD = HEADS[kind];
    const glowMat = new T.MeshStandardMaterial({ color: new T.Color(accent), emissive: new T.Color(accent), emissiveIntensity: 1.4, roughness: 0.35 });
    const shape = bodyFor(kind, bodyMat, glowMat);
    const geo = shape.geo;
    geo.userData.base = Float32Array.from(geo.attributes.position.array);
    const body = new T.Mesh(geo, bodyMat); root.add(body);
    for (const x of shape.parts) root.add(x);

    const eyeMat = new T.MeshPhysicalMaterial({ color: 0x020308, roughness: 0.18, metalness: 0, clearcoat: 1 });
    const glint = new T.MeshBasicMaterial({ color: 0xffffff });
    const eyeKind = EYES.includes((opt.look || {}).eyes) ? opt.look.eyes : 'round';
    const eyes = [-1, 1].map(s => {
      const g = new T.Group(), inner = new T.Group(); g.add(inner); g.userData.inner = inner;
      if (eyeKind === 'happy') { // ^ ^ (olhos fechados de alegria)
        const a = new T.Mesh(new T.TorusGeometry(0.06, 0.016, 10, 24, Math.PI), eyeMat); a.position.y = -0.02; inner.add(a);
      } else if (eyeKind === 'star') {
        const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.045 : 0.1, a = Math.PI / 2 + i * Math.PI / 5; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
        inner.add(new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 }), glowMat));
      } else {
        const big = eyeKind === 'big';
        const e = new T.Mesh(new T.SphereGeometry(1, 24, 16), shape.eyeGlow ? glowMat : eyeMat); e.scale.set(big ? 0.095 : 0.075, big ? 0.13 : 0.11, 0.045); inner.add(e);
        const gl = new T.Mesh(new T.SphereGeometry(big ? 0.026 : 0.018, 10, 8), glint); gl.position.set(0.022, 0.04, 0.04); inner.add(gl);
        if (big) { const g2 = new T.Mesh(new T.SphereGeometry(0.011, 8, 6), glint); g2.position.set(-0.025, -0.035, 0.04); inner.add(g2); }
      }
      g.userData.side = s; root.add(g); return g;
    });
    // personalização (Ajustes → Mascote): expressão da boca, estilo dos olhos, bochechas e acessório
    const look = opt.look || {}, faceStyle = FACES.includes(look.face) ? look.face : 'smile', eyeStyle = EYES.includes(look.eyes) ? look.eyes : 'round';
    const pinkMat = new T.MeshBasicMaterial({ color: 0xff6f9e });
    // a boca é um grupo que fica encostado na pele, virado para fora (antes ficava um pouco dentro do corpo e sumia de lado)
    const mouth = new T.Group(); root.add(mouth);
    const arc = (r, tube, up = false) => { const m = new T.Mesh(new T.TorusGeometry(r, tube, 10, 28, Math.PI), eyeMat); if (!up) m.rotation.z = Math.PI; return m; };
    const faceMesh = new T.Group(); mouth.add(faceMesh);
    if (faceStyle === 'smile') faceMesh.add(arc(0.06, 0.014));
    else if (faceStyle === 'grin') { // sorrisão aberto (D), com língua
      const d = new T.Mesh(new T.CircleGeometry(0.075, 32, Math.PI, Math.PI), eyeMat); faceMesh.add(d);
      const tg = new T.Mesh(new T.CircleGeometry(0.04, 24, Math.PI, Math.PI), pinkMat); tg.position.set(0, -0.028, 0.002); tg.scale.y = 0.8; faceMesh.add(tg);
    } else if (faceStyle === 'cat') { for (const sd of [-1, 1]) { const a = arc(0.03, 0.011); a.position.x = sd * 0.03; faceMesh.add(a); } }
    else if (faceStyle === 'calm') { const l = new T.Mesh(new T.CapsuleGeometry(0.011, 0.06, 6, 12), eyeMat); l.rotation.z = Math.PI / 2; faceMesh.add(l); }
    else if (faceStyle === 'tongue') { faceMesh.add(arc(0.06, 0.014)); const tg = new T.Mesh(new T.SphereGeometry(1, 20, 12), pinkMat); tg.scale.set(0.028, 0.034, 0.012); tg.position.set(0.012, -0.075, 0.004); faceMesh.add(tg); }
    else if (faceStyle === 'kawaii') { const a = arc(0.035, 0.011); faceMesh.add(a); }
    else if (faceStyle === 'wow') { const o = new T.Mesh(new T.SphereGeometry(1, 18, 12), eyeMat); o.scale.set(0.04, 0.05, 0.012); faceMesh.add(o); }
    const mouthO = new T.Mesh(new T.SphereGeometry(1, 16, 12), eyeMat); mouthO.scale.set(0.035, 0.045, 0.012); mouth.add(mouthO); // susto/ouvindo
    // bochechas rosadas em qualquer modelo (a gotinha já vem com as dela)
    const cheeks = [];
    if ((look.blush ?? faceStyle === 'kawaii') && kind !== 'blob') {
      const blushMat = new T.MeshBasicMaterial({ color: 0xff7aa8, transparent: true, opacity: 0.65, depthWrite: false });
      for (const sd of [-1, 1]) { const c = new T.Mesh(new T.SphereGeometry(1, 20, 12), blushMat); c.scale.set(0.07, 0.04, 0.01); c.userData.side = sd; root.add(c); cheeks.push(c); }
    }
    const hat = hatFor(look.hat, kind, HD, glowMat);
    if (hat) root.add(hat);

    // anel que "escaneia" o corpo, satélites quando trabalha
    const ringMat = new T.MeshBasicMaterial({ color: new T.Color(accent), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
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
      renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

    // estado animado
    const st = { mood: 'idle', look: new T.Vector2(), lookT: new T.Vector2(), blink: 0, nextBlink: performance.now() + 2500, bump: 0, bumpV: 0, level: 0, spin: 0, paused: false, t0: performance.now(), facing: 0, facingT: 0 };
    const pos = geo.attributes.position, base = geo.userData.base;
    let last = performance.now();

    function frame(now) {
      if (st.paused) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const t = (now - st.t0) / 1000, m = st.mood;
      resize();
      // saia ondulando (mais rápido quando trabalha); a gotinha balança inteira; os outros só mexem as peças
      const speed = m === 'working' || m === 'scanning' ? 5.5 : m === 'sleep' ? 1.2 : 3;
      for (const f of shape.anim) f(t, m);
      if (shape.wave === 'drop') {
        // a ponta balança como água e o corpo "respira"; o rosto (embaixo) quase não se mexe
        const sway = Math.sin(t * speed * 0.55) * 0.07, breathe = 0.012 * Math.sin(t * speed * 0.8);
        for (let i = 0; i < pos.count; i++) {
          const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], up = Math.max(0, (y - 0.25) / 0.69), k = 1 + breathe * (1 - up);
          pos.setXYZ(i, x * k + sway * up * up, y, z * k + sway * 0.4 * up * up);
        }
        pos.needsUpdate = true; geo.computeVertexNormals();
      }
      if (shape.wave === 'skirt') for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
        if (y < -0.4) {
          const k = Math.min(1, (-0.4 - y) / 0.5), phi = Math.atan2(z, x), w = Math.sin(phi * 6 + t * speed);
          pos.setXYZ(i, x * (1 + 0.035 * k * Math.sin(phi * 6 + t * speed + 1.3)), y + 0.085 * k * w, z * (1 + 0.035 * k * Math.sin(phi * 6 + t * speed + 1.3)));
        }
      }
      if (shape.wave === 'skirt') { pos.needsUpdate = true; geo.computeVertexNormals(); }

      // mola para "pulinhos" (reação a cliques e eventos)
      st.bumpV += (-st.bump * 180 - st.bumpV * 14) * dt; st.bump += st.bumpV * dt;
      const bob = m === 'sleep' ? Math.sin(t * 1.1) * 0.025 : Math.sin(t * 2) * 0.06;
      root.position.y = bob + st.bump * 0.25;
      root.scale.set(1 - st.bump * 0.12 + st.level * 0.06, 1 + st.bump * 0.18 + st.level * 0.08, 1 - st.bump * 0.12 + st.level * 0.06);
      st.spin += dt * (m === 'thinking' ? 1.6 : m === 'working' ? 0.6 : 0);
      st.facing += (st.facingT - st.facing) * Math.min(1, dt * 5);
      root.rotation.y = (m === 'thinking' ? Math.sin(st.spin) * 0.5 : Math.sin(t * 0.7) * 0.12) + st.facing;
      root.rotation.z = Math.sin(t * 1.3) * 0.04;

      // olhos seguem o alvo, piscam sozinhos e fecham dormindo
      st.look.lerp(st.lookT, Math.min(1, dt * 8));
      if (now > st.nextBlink) { st.blink = 1; st.nextBlink = now + 2200 + Math.random() * 3800; }
      st.blink = Math.max(0, st.blink - dt * 7);
      const lookUp = m === 'thinking' ? 0.6 : 0;
      const open = m === 'sleep' ? 0.12 : m === 'listening' ? 1.25 : m === 'alert' ? 1.3 : 1;
      for (const e of eyes) {
        const lx = st.look.x * 0.09 + e.userData.side * 0.165, ly = 0.24 + HD.fy + st.look.y * 0.06 + lookUp * 0.05;
        const dz = HD.z(lx, ly);
        e.position.set(lx, ly, dz - 0.015);
        e.lookAt(lx * 3, ly * 2 + 0.1, 3);
        const lid = eyeKind === 'sleepy' ? 0.5 : 1, closes = eyeKind !== 'happy'; // ^ ^ não pisca
        e.scale.y = (closes ? Math.max(0.08, (1 - Math.sin(Math.min(1, st.blink) * Math.PI)) * open * lid) : (m === 'sleep' ? 0.6 : 1)) * HD.es;
        e.scale.x = (m === 'done' ? 1.08 : 1) * HD.es;
        e.userData.inner.rotation.z = eyeKind === 'star' ? Math.sin(t * 1.5 + e.userData.side) * 0.15 : 0;
      }
      // boca: sempre visível (antes só aparecia ao terminar uma tarefa ou falar); susto e escuta viram "O"
      const oMouth = m === 'alert' || m === 'error' || m === 'listening';
      faceMesh.visible = !oMouth; mouthO.visible = oMouth;
      const mx = st.look.x * 0.06, my = 0.105 + HD.fy + st.look.y * 0.04, mz = HD.z(mx, my);
      mouth.position.set(mx, my, mz + 0.012);
      mouth.lookAt(mx * 4, (my - HD.cy) * 4 + HD.cy, mz * 4 + 0.012); // virada para fora, seguindo a curva da cabeça
      const sleepy = m === 'sleep' ? 0.6 : 1;
      if (m === 'talking') faceMesh.scale.set(1, 0.7 + Math.abs(Math.sin(t * 12)) * 0.9, 1);
      else faceMesh.scale.set(m === 'done' ? 1.15 : sleepy, m === 'done' ? 1.2 : sleepy, 1);
      for (const c of cheeks) { const cx = c.userData.side * 0.3 + st.look.x * 0.05, cy = 0.11 + HD.fy + st.look.y * 0.04, cz = HD.z(cx, cy); c.position.set(cx, cy, cz + 0.004); c.lookAt(cx * 4, (cy - HD.cy) * 4 + HD.cy, cz * 4); }
      if (hat?.userData.anim) hat.userData.anim(t, m);

      // cor do corpo: alerta pulsa avermelhado
      if (m === 'alert' || m === 'error') bodyMat.emissive.setRGB(0.35 + 0.25 * Math.sin(t * 6), 0.02, 0.04);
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
      level(v) { st.level = Math.max(0, Math.min(1, v)); },
      setAccent(c) { if (c === accent) return; accent = c; scene.environment?.dispose(); scene.environment = makeEnv(renderer, c); ringMat.color.set(c); glowMat.color.set(c); glowMat.emissive.set(c); },
      setTint(c) { bodyMat.color.set(c); },
      pause(p) { st.paused = p; if (ready) renderer.setAnimationLoop(p ? null : frame); last = performance.now(); },
      destroy() { destroyed = true; renderer.setAnimationLoop(null); ro.disconnect(); document.removeEventListener('visibilitychange', onVis); scene.environment?.dispose(); renderer.dispose(); renderer.forceContextLoss(); }, // libera o contexto WebGL (o Chromium só aguenta ~16)
    };
  }
  return { create };
})();
