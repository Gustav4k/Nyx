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
  const HEADS = { ghost: { z: sphere(0.55, 0.12), fy: 0, es: 1 }, robot: { z: sphere(0.55, 0.12), fy: 0, es: 1 }, cat: { z: sphere(0.55, 0.12), fy: 0, es: 1 },
    blob: { z: (x, y) => Math.sqrt(Math.max(0, dropR(y) ** 2 - x * x)), fy: -0.2, es: 1.18, smile: true } };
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
    const eyes = [-1, 1].map(s => {
      const g = new T.Group();
      const e = new T.Mesh(new T.SphereGeometry(1, 24, 16), shape.eyeGlow ? glowMat : eyeMat); e.scale.set(0.075, 0.11, 0.045); g.add(e);
      const gl = new T.Mesh(new T.SphereGeometry(0.018, 10, 8), glint); gl.position.set(0.022, 0.04, 0.04); g.add(gl);
      g.userData.side = s; root.add(g); return g;
    });
    const smile = new T.Mesh(new T.TorusGeometry(0.06, 0.013, 8, 24, Math.PI), eyeMat);
    smile.rotation.z = Math.PI; root.add(smile);
    const mouthO = new T.Mesh(new T.SphereGeometry(1, 16, 12), eyeMat); mouthO.scale.set(0.035, 0.045, 0.02); root.add(mouthO);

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
        e.scale.y = Math.max(0.08, (1 - Math.sin(Math.min(1, st.blink) * Math.PI)) * open) * HD.es;
        e.scale.x = (m === 'done' ? 1.08 : 1) * HD.es;
      }
      const happy = m === 'done' || m === 'talking';
      smile.visible = happy || !!HD.smile; mouthO.visible = m === 'alert' || m === 'error' || m === 'listening';
      const mx = st.look.x * 0.06, my = 0.075 + HD.fy + st.look.y * 0.04;
      smile.position.set(mx, my + 0.03, HD.z(mx, my + 0.03) - 0.005);
      if (m === 'talking') smile.scale.set(1, 0.7 + Math.abs(Math.sin(t * 12)) * 0.9, 1); else smile.scale.set(1, 1, 1);
      mouthO.position.set(mx, my, HD.z(mx, my));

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
