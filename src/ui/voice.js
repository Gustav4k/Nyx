// Comando de voz: grava do microfone até você parar de falar e transcreve com o Whisper NO PRÓPRIO PC (worker assets/asr.js).
'use strict';
const NyxVoice = (() => {
  let worker = null, ready = null, n = 0;
  const jobs = new Map();
  const call = (msg, transfer = []) => new Promise((res, rej) => { const id = ++n; jobs.set(id, { res, rej }); worker.postMessage({ ...msg, id }, transfer); });
  function reset(why) { worker?.terminate(); worker = null; ready = null; for (const j of jobs.values()) j.rej(new Error(why)); jobs.clear(); }

  function init(onProgress) {
    return ready ||= (async () => {
      const off = window.nyx.on('voiceProgress', p => onProgress?.(p));
      try {
        const m = await window.nyx.call('voice:model');
        worker = new Worker('../../assets/asr.js');
        worker.onmessage = ({ data }) => { const j = jobs.get(data.id); if (!j) return; jobs.delete(data.id); data.err ? j.rej(new Error(data.err)) : j.res(data.out); };
        worker.onerror = e => reset(e.message || 'o ouvido parou');
        await call({ type: 'init', wasm: m.wasm, files: m.files, revision: m.rev, model: m.model }, [m.wasm, ...new Set(Object.values(m.files))]);
      } finally { off(); }
    })().catch(e => { reset(String(e.message || e)); throw e; });
  }

  // grava: devolve { stop(), done: Promise<Float32Array 16 kHz> }. onLevel(0..1) anima o fantasma.
  async function record(onLevel) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const ctx = new AudioContext({ sampleRate: 16000 });
    const src = ctx.createMediaStreamSource(stream), proc = ctx.createScriptProcessor(2048, 1, 1);
    const chunks = []; let spoke = false, quietSince = 0, ended = false, resolve;
    const t0 = performance.now(), done = new Promise(r => { resolve = r; });
    const finish = () => {
      if (ended) return; ended = true;
      proc.disconnect(); src.disconnect(); stream.getTracks().forEach(t => t.stop()); ctx.close();
      const len = chunks.reduce((a, c) => a + c.length, 0), pcm = new Float32Array(len); let o = 0;
      for (const c of chunks) { pcm.set(c, o); o += c.length; }
      resolve(spoke ? pcm : new Float32Array(0));
    };
    proc.onaudioprocess = e => {
      const d = e.inputBuffer.getChannelData(0); chunks.push(new Float32Array(d));
      let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i];
      const rms = Math.sqrt(s / d.length), lvl = Math.min(1, rms * 12);
      onLevel?.(lvl);
      const now = performance.now();
      if (rms > 0.02) { spoke = true; quietSince = 0; } else if (spoke && !quietSince) quietSince = now;
      if ((spoke && quietSince && now - quietSince > 1300) || now - t0 > 12000 || (!spoke && now - t0 > 6000)) finish();
    };
    src.connect(proc); proc.connect(ctx.destination);
    return { stop: finish, done };
  }

  async function transcribe(pcm, lang) {
    if (!pcm.length) return '';
    await init();
    const out = await call({ type: 'run', pcm, lang: /^[a-z]{2}$/.test(lang) ? lang : null }, [pcm.buffer]);
    return out.map(x => String(x.text || '')).join(' ').replace(/\s+/g, ' ').replace(/^[\s.]+|\[.*?\]|\(.*?\)/g, '').trim();
  }

  // ---------- fala: voz neural local (Piper, gerada no processo principal); "windows" = voz do sistema ----------
  let gen = 0, actx = null, playing = [];
  function stop() { gen++; for (const s of playing) try { s.stop(); } catch {} playing = []; window.speechSynthesis?.cancel(); }
  function sentences(text) {
    const parts = String(text).replace(/```[\s\S]*?```/g, ' ').match(/[^.!?…\n]+[.!?…]*/g) || [], out = [];
    for (const p of parts.map(x => x.trim()).filter(Boolean)) { const last = out.at(-1); if (last && out.length > 1 && last.length + p.length < 220) out[out.length - 1] = last + ' ' + p; else out.push(p); }
    return out.slice(0, 12); // a 1ª frase sai sozinha para a voz começar logo
  }
  // vozes do Windows chegam aos poucos: espera até 1,5 s pela lista
  function winVoices() {
    const l = speechSynthesis.getVoices(); if (l.length) return Promise.resolve(l);
    return new Promise(res => { const t = setTimeout(() => res(speechSynthesis.getVoices()), 1500); speechSynthesis.addEventListener('voiceschanged', () => { clearTimeout(t); res(speechSynthesis.getVoices()); }, { once: true }); });
  }
  const ANIME_PITCH = 1.3;
  const NEURAL = ['pt', 'en', 'es', 'fr', 'de', 'it']; // idiomas com voz natural (ver src/main/tts.js)
  // Hana: voz fofa, como uma garota de anime. Não há voz feminina em português no Piper; ela usa a voz feminina
  // do Windows no idioma (Maria no português) mais aguda. Sem voz feminina no PC, usa a voz natural mais aguda.
  const FEMALE = /maria|francisca|thalita|zira|aria|jenny|ava|emma|helena|laura|elvira|sabina|hortense|julie|denise|hedda|katja|elsa|isabella|female|woman|mulher/i;
  const animeVoice = async lang => (await winVoices()).find(x => x.lang.toLowerCase().startsWith(lang) && FEMALE.test(x.name)) || null;
  async function supports(lang, engine) {
    if (engine !== 'windows' && window.AudioContext) return NEURAL.includes(lang);
    return (await winVoices()).some(x => x.lang.toLowerCase().startsWith(lang));
  }
  async function speak(text, on, { onStart, onEnd, onLevel } = {}) {
    if (!on || !text) return;
    stop();
    const my = gen, v = (typeof SET !== 'undefined' && SET?.voice) || {}, lang = (typeof SET !== 'undefined' && SET?.lang) || 'pt';
    if (!(await supports(lang, v.ttsEngine))) return; // idioma sem voz: o Nyx fica mudo (o aviso aparece nos ajustes)
    const hana = v.ttsVoice === 'hana', girl = hana ? await animeVoice(lang) : null;
    if (girl) { // aguda e animada; a boca do mascote mexe a cada palavra
      const u = new SpeechSynthesisUtterance(String(text).replace(/[*_`#>\[\]]/g, '').slice(0, 400));
      u.voice = girl; u.lang = girl.lang; u.pitch = 1.75; u.rate = Math.min(2, (v.ttsRate || 1) * 1.08);
      let decay = null;
      u.onboundary = () => { onLevel?.(0.9); clearTimeout(decay); decay = setTimeout(() => onLevel?.(0.15), 140); };
      u.onstart = onStart; u.onend = () => { clearTimeout(decay); onLevel?.(0); onEnd?.(); }; u.onerror = u.onend;
      speechSynthesis.speak(u); return;
    }
    if (v.ttsEngine === 'windows' || !window.AudioContext) {
      const sv = (await winVoices()).find(x => x.lang.toLowerCase().startsWith(lang));
      const u = new SpeechSynthesisUtterance(String(text).replace(/[*_`#>\[\]]/g, '').slice(0, 400));
      u.lang = sv?.lang || lang; u.voice = sv || null; u.rate = v.ttsRate || 1; u.onstart = onStart; u.onend = onEnd;
      speechSynthesis.speak(u); return;
    }
    actx ||= new AudioContext();
    const an = actx.createAnalyser(); an.fftSize = 512; an.connect(actx.destination);
    const gain = actx.createGain(); gain.gain.value = 0.85; gain.connect(an);
    let at = 0, started = false, live = 0;
    const lv = new Uint8Array(an.fftSize);
    const meter = () => { if (my !== gen || (!live && started)) return; an.getByteTimeDomainData(lv); let m = 0; for (const x of lv) m = Math.max(m, Math.abs(x - 128)); onLevel?.(Math.min(1, m / 70)); requestAnimationFrame(meter); };
    try {
      for (const s of sentences(text)) {
        const r = await nyx.call('tts:say', s, hana ? ANIME_PITCH : 1); // Hana sem voz feminina: a natural mais lenta, tocada mais rápida = mais aguda
        if (my !== gen) return;
        if (!r?.pcm?.byteLength) continue;
        const i16 = new Int16Array(r.pcm.buffer, r.pcm.byteOffset, r.pcm.byteLength >> 1), buf = actx.createBuffer(1, i16.length, r.rate), ch = buf.getChannelData(0);
        for (let i = 0; i < i16.length; i++) ch[i] = i16[i] / 32768;
        const src = actx.createBufferSource(); src.buffer = buf; src.connect(gain); if (hana) src.playbackRate.value = ANIME_PITCH;
        at = Math.max(at, actx.currentTime + 0.03); src.start(at); at += buf.duration / src.playbackRate.value;
        playing.push(src); live++;
        src.onended = () => { live--; playing = playing.filter(x => x !== src); if (!live && my === gen) { onLevel?.(0); onEnd?.(); } };
        if (!started) { started = true; onStart?.(); requestAnimationFrame(meter); }
      }
    } catch (e) { if (my === gen) { onEnd?.(); throw e; } }
  }
  return { init, record, transcribe, speak, stop, supports };
})();
