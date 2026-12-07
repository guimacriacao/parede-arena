// Parede Arena · sons sintetizados no navegador (Web Audio), sem arquivos de áudio.
// Uma trilha por fase (bateria quando o chefe chega), efeitos de golpes, armas, veículos e clima, e o som contínuo de chuva, vento, hélice e motor.
// O navegador só libera o som depois de um clique ou tecla na tela do projetor.
(function () {
  let ac = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null, music = null;
  const MUSIC_VOL = 0.10, SFX_VOL = 0.55;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    master = ac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 4; master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = SFX_VOL; sfxBus.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = MUSIC_VOL; musicBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (pendingMusic !== null) startMusic(pendingMusic[0], pendingMusic[1]);
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(e => addEventListener(e, init, { passive: true }));

  const now = () => ac.currentTime;
  function env(g, t, a, peak, dec, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + dec); }
  function noise(t, dur, { type = 'bandpass', f0 = 1200, f1 = f0, q = 1, vol = 0.5, a = 0.005, out = sfxBus } = {}) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ac.createGain(); env(g, t, a, vol, dur);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + a + dur + 0.05);
  }
  function tone(t, dur, { type = 'sine', f0 = 200, f1 = f0, vol = 0.4, a = 0.004, out = sfxBus, detune = 0 } = {}) {
    const o = ac.createOscillator(); o.type = type; o.detune.value = detune; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ac.createGain(); env(g, t, a, vol, dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + a + dur + 0.05);
  }
  const R = (a, b) => a + Math.random() * (b - a);

  const FX = {
    swish(o) { const t = now(), k = o.kick ? 0.6 : 1; noise(t, 0.16, { f0: 900 * k, f1: 3200 * k, q: 1.4, vol: 0.18 }); },
    blade() { const t = now(); noise(t, 0.2, { f0: 2500, f1: 6000, q: 3, vol: 0.2 }); tone(t, 0.25, { type: 'sawtooth', f0: 220, f1: 330, vol: 0.05 }); },
    staff() { const t = now(); noise(t, 0.22, { f0: 500, f1: 1400, q: 1.2, vol: 0.22 }); },
    hit(o) { // soco/chute: grave + estalo; mais forte = mais peso
      const t = now(), s = Math.min(1, (o.dmg || 3) / 6);
      tone(t, 0.14 + s * 0.12, { f0: 160 + R(-20, 20), f1: 50, vol: 0.5 + s * 0.4 });
      noise(t, 0.07 + s * 0.05, { type: 'lowpass', f0: 3000, f1: 400, vol: 0.45 + s * 0.3 });
      if (o.blade) noise(t, 0.18, { f0: 4500, f1: 2500, q: 6, vol: 0.25 });
      if (o.fire) noise(t, 0.2, { type: 'lowpass', f0: 1500, f1: 300, vol: 0.2 });
    },
    block() { const t = now(); tone(t, 0.12, { type: 'triangle', f0: 900, f1: 700, vol: 0.18 }); noise(t, 0.05, { f0: 3000, q: 2, vol: 0.2 }); },
    jump(o) { const t = now(); tone(t, 0.14, { type: 'triangle', f0: o.second ? 380 : 260, f1: o.second ? 760 : 520, vol: 0.12 }); noise(t, 0.08, { f0: 800, f1: 2000, vol: 0.08 }); },
    land() { const t = now(); tone(t, 0.1, { f0: 120, f1: 50, vol: 0.25 }); noise(t, 0.06, { type: 'lowpass', f0: 900, f1: 200, vol: 0.15 }); },
    dash() { const t = now(); noise(t, 0.2, { f0: 600, f1: 2400, q: 1, vol: 0.2 }); },
    grab() { const t = now(); noise(t, 0.05, { f0: 1800, q: 3, vol: 0.12 }); },
    gun() { const t = now(); noise(t, 0.12, { type: 'lowpass', f0: 6000, f1: 300, vol: 0.6 }); tone(t, 0.1, { type: 'square', f0: 220, f1: 60, vol: 0.25 }); },
    rocket() { const t = now(); noise(t, 0.6, { f0: 400, f1: 1800, q: 0.8, vol: 0.35, a: 0.03 }); tone(t, 0.5, { type: 'sawtooth', f0: 90, f1: 300, vol: 0.08 }); },
    explosion() { const t = now(); noise(t, 1.1, { type: 'lowpass', f0: 2200, f1: 60, vol: 0.9 }); tone(t, 0.8, { f0: 90, f1: 30, vol: 0.8 }); },
    flame() { const t = now(); noise(t, 0.55, { type: 'lowpass', f0: 1400, f1: 500, q: 0.5, vol: 0.4, a: 0.04 }); noise(t, 0.5, { f0: 300, q: 1, vol: 0.2, a: 0.05 }); },
    charge() { // aura antes do especial: sobe de tom com estalos elétricos
      const t = now();
      tone(t, 0.75, { type: 'sawtooth', f0: 80, f1: 640, vol: 0.12, a: 0.05 });
      tone(t, 0.75, { type: 'sine', f0: 160, f1: 1280, vol: 0.12, a: 0.05 });
      for (let i = 0; i < 7; i++) noise(t + R(0, 0.65), 0.05, { f0: R(2500, 6000), q: 4, vol: 0.18 });
    },
    special() { const t = now(); tone(t, 0.6, { type: 'sawtooth', f0: 110, f1: 55, vol: 0.25 }); noise(t, 0.5, { f0: 3000, f1: 800, q: 1, vol: 0.3 }); },
    ko() { const t = now(); tone(t, 1.6, { f0: 70, f1: 28, vol: 0.9 }); noise(t, 1.4, { type: 'lowpass', f0: 1200, f1: 50, vol: 0.5 }); tone(t + 0.05, 1.2, { type: 'triangle', f0: 220, f1: 110, vol: 0.15 }); },
    beep(o) { const t = now(); tone(t, 0.18, { type: 'triangle', f0: o.go ? 880 : 440, vol: 0.2 }); if (o.go) { tone(t, 0.5, { type: 'sawtooth', f0: 110, f1: 55, vol: 0.2 }); noise(t, 0.4, { f0: 2000, f1: 500, vol: 0.2 }); } },
    thunder(o) { // trovão: perto = estalo + ronco; longe = só ronco grave
      const t = now(), far = !!o.far, d = far ? R(0.2, 0.8) : 0.05;
      if (!far) noise(t, 0.25, { type: 'highpass', f0: 2500, f1: 800, vol: 0.5 });
      noise(t + d, far ? 2.6 : 2.2, { type: 'lowpass', f0: far ? 500 : 900, f1: 60, q: 0.7, vol: far ? 0.35 : 0.75, a: far ? 0.3 : 0.05 });
      for (let i = 0; i < 4; i++) noise(t + d + R(0.2, 1.4), R(0.4, 0.9), { type: 'lowpass', f0: 300, f1: 70, vol: far ? 0.15 : 0.3, a: 0.08 });
    },
    strike() { const t = now(); noise(t, 0.35, { type: 'highpass', f0: 6000, f1: 1500, vol: 0.7 }); tone(t, 0.4, { type: 'square', f0: 1400, f1: 90, vol: 0.18 }); },
    cannon() { const t = now(); tone(t, 0.6, { f0: 70, f1: 28, vol: 1 }); noise(t, 0.7, { type: 'lowpass', f0: 3000, f1: 80, vol: 0.8 }); },
    mg() { const t = now(); noise(t, 0.06, { type: 'lowpass', f0: 5000, f1: 600, vol: 0.4 }); tone(t, 0.05, { type: 'square', f0: 160, f1: 70, vol: 0.15 }); },
    laser() { const t = now(); tone(t, 0.12, { type: 'sawtooth', f0: 1800, f1: 600, vol: 0.12 }); tone(t, 0.12, { type: 'square', f0: 900, f1: 300, vol: 0.06 }); },
    stomp() { const t = now(); tone(t, 0.7, { f0: 60, f1: 24, vol: 1 }); noise(t, 0.5, { type: 'lowpass', f0: 800, f1: 60, vol: 0.7 }); },
    radio() { const t = now(); noise(t, 0.12, { f0: 2000, q: 8, vol: 0.2 }); [0, 0.14].forEach(d => tone(t + d + 0.1, 0.09, { type: 'square', f0: 1200, vol: 0.07 })); noise(t + 0.35, 0.2, { f0: 1500, q: 5, vol: 0.12 }); },
    teleport() { const t = now(); tone(t, 0.35, { type: 'sine', f0: 200, f1: 2400, vol: 0.18 }); noise(t, 0.3, { f0: 4000, f1: 900, q: 3, vol: 0.15 }); },
    clank() { const t = now(); tone(t, 0.18, { type: 'triangle', f0: R(500, 800), f1: 300, vol: 0.2 }); noise(t, 0.06, { f0: 4000, q: 3, vol: 0.2 }); },
    enter() { const t = now(); tone(t, 0.08, { type: 'square', f0: 300, vol: 0.08 }); tone(t + 0.09, 0.12, { type: 'square', f0: 450, vol: 0.08 }); noise(t, 0.15, { type: 'lowpass', f0: 1500, f1: 200, vol: 0.25 }); },
    stageClear() { const t = now(); [523.3, 659.3, 784, 1046.5].forEach((f, i) => { tone(t + i * 0.13, 0.5, { type: 'square', f0: f, vol: 0.09 }); tone(t + i * 0.13, 0.5, { type: 'triangle', f0: f / 2, vol: 0.12 }); }); },
    gameOver() { const t = now(); [392, 349.2, 311.1, 261.6].forEach((f, i) => tone(t + i * 0.32, 0.6, { type: 'triangle', f0: f, f1: f * 0.97, vol: 0.18 })); tone(t + 1.3, 1.5, { f0: 65, f1: 40, vol: 0.6 }); },
    bossIntro() { const t = now(); tone(t, 1.6, { type: 'sawtooth', f0: 55, f1: 52, vol: 0.3, a: 0.2 }); tone(t, 1.6, { type: 'sawtooth', f0: 58.3, f1: 55, vol: 0.25, a: 0.2 }); [0, 0.5, 1].forEach(d => tone(t + d, 0.5, { f0: 90, f1: 35, vol: 0.9 })); noise(t, 1.6, { f0: 200, f1: 3000, q: 4, vol: 0.12, a: 1.2 }); },
    protein() { const t = now(); [330, 440, 660].forEach((f, i) => tone(t + i * 0.07, 0.15, { type: 'square', f0: f, vol: 0.08 })); },
  };

  // ---------- trilhas: uma para o menu, uma por fase e as da arena; bateria entra quando o chefe aparece ----------
  const TRACKS = { // nota base, escala do baixo (semitons), bpm, filtro, sinos
    0: { root: 55.0, scale: [0, 3, 7, 10, 12, 7, 3, 0], bpm: 84, cut: 420, bell: [440, 523.3, 659.3] },       // menu
    1: { root: 49.0, scale: [0, 0, 3, 5, 7, 5, 3, 2], bpm: 92, cut: 480, bell: [392, 466.2, 587.3] },          // ruínas ao pôr do sol
    2: { root: 61.7, scale: [0, 7, 12, 7, 3, 7, 10, 7], bpm: 104, cut: 560, bell: [493.9, 587.3, 740] },       // cidade à noite
    3: { root: 46.2, scale: [0, 1, 0, 6, 0, 1, 7, 6], bpm: 112, cut: 400, bell: [370, 440, 554.4] },           // tempestade
    4: { root: 55.0, scale: [0, 3, 5, 6, 7, 10, 7, 5], bpm: 98, cut: 520, bell: [440, 554.4, 659.3] },         // deserto
    5: { root: 43.65, scale: [0, 3, 7, 8, 7, 3, 2, 3], bpm: 120, cut: 600, bell: [349.2, 415.3, 523.3] },      // torre final
    arena: [{ root: 58.3, scale: [0, 1, 0, 7, 0, 1, 10, 7], bpm: 96, cut: 460, bell: [466.2, 554.4, 698.5] }, { root: 55, scale: [0, 3, 7, 3, 0, 3, 8, 7], bpm: 88, cut: 380, bell: [440, 523.3, 659.3] }],
  };
  let pendingMusic = null;
  function stopMusic() {
    if (!music) return; const m = music; music = null;
    m.out.gain.setTargetAtTime(0.0001, now(), 0.6); clearInterval(m.timer);
    setTimeout(() => m.nodes.forEach(n => { try { n.stop(); } catch {} }), 3000);
  }
  function startMusic(n, intense) {
    if (!ac) { pendingMusic = [n, intense]; return; }
    pendingMusic = null;
    if (music && music.n === n) { music.intense = !!intense; return; } // mesma trilha: só liga/desliga a bateria
    stopMusic();
    const tr = TRACKS[n] || TRACKS.arena[((n % 2) + 2) % 2], t = now();
    const out = ac.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(1, t + 2.5); out.connect(musicBus);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = tr.cut; lp.Q.value = 3; lp.connect(out);
    const lfo = ac.createOscillator(), lfoG = ac.createGain(); lfo.frequency.value = 0.07; lfoG.gain.value = tr.cut * 0.5; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
    const nodes = [lfo];
    [[tr.root, -7], [tr.root, 7], [tr.root * 1.4983, 0]].forEach(([f, det]) => { // drone grave
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      const g = ac.createGain(); g.gain.value = 0.06; o.connect(g); g.connect(lp); o.start(); nodes.push(o);
    });
    const step = 60 / tr.bpm / 2; let k = 0;
    const m = { n, out, nodes, timer: 0, intense: !!intense };
    m.timer = setInterval(() => { // colcheias: baixo em arpejo, sinos de vez em quando, bateria no modo intenso
      if (music !== m) return;
      const tt = now() + 0.05, beat = k % 8, bar = Math.floor(k / 8);
      const semi = tr.scale[beat] + (bar % 4 === 3 ? 5 : 0), f = tr.root * 2 * Math.pow(2, semi / 12);
      if (beat % 2 === 0 || m.intense) tone(tt, step * 0.9, { type: 'sawtooth', f0: f, f1: f * 0.99, vol: m.intense ? 0.22 : 0.15, out: lp });
      if (beat === 0) tone(tt, 0.4, { f0: tr.root * 2, f1: tr.root, vol: 0.5, out });
      if (k % 32 === 20) tone(tt, 2.5, { type: 'sine', f0: tr.bell[Math.floor(Math.random() * 3)], vol: 0.06, a: 0.01, out });
      if (m.intense) {
        if (beat % 4 === 0 || beat === 7) tone(tt, 0.25, { f0: 120, f1: 40, vol: 0.9, out });                 // bumbo
        if (beat === 2 || beat === 6) noise(tt, 0.18, { f0: 1800, f1: 900, q: 0.8, vol: 0.4, out });           // caixa
        noise(tt, 0.04, { type: 'highpass', f0: 8000, vol: beat % 2 ? 0.12 : 0.07, out });                       // chimbal
      } else if (beat === 4) tone(tt, 0.3, { f0: tr.root * 2, f1: tr.root, vol: 0.3, out });
      k++;
    }, step * 1000);
    music = m;
  }

  // ---------- ambiente contínuo: chuva, vento, hélice, motor ----------
  const amb = {};
  function loop(name, make) {
    if (amb[name]) return amb[name];
    const g = ac.createGain(); g.gain.value = 0.0001; g.connect(sfxBus);
    const nodes = make(g); amb[name] = { g, nodes }; return amb[name];
  }
  function noiseLoop(out, type, f, q, lfoHz, lfoAmt) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    s.connect(fl); fl.connect(out); s.start();
    const nodes = [s];
    if (lfoHz) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = lfoHz; lg.gain.value = lfoAmt; l.connect(lg); lg.connect(fl.frequency); l.start(); nodes.push(l); }
    return nodes;
  }
  function ambient(lv) {
    if (!ac || ac.state !== 'running') return;
    const set = (name, v, make, max) => { const a = loop(name, make); a.g.gain.setTargetAtTime(Math.max(0.0001, Math.min(1, v) * max), now(), 0.4); };
    set('rain', lv.rain || 0, g => noiseLoop(g, 'highpass', 2500, 0.5), 0.22);
    set('wind', lv.wind || 0, g => noiseLoop(g, 'bandpass', 500, 1.2, 0.15, 300), 0.35);
    set('rotor', lv.rotor || 0, g => { const n = noiseLoop(g, 'lowpass', 300, 1); const am = ac.createGain(); return n; }, 0.4);
    if (amb.rotor && lv.rotor) { const a = amb.rotor; if (!a.lfo) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 14; lg.gain.value = 0.5; l.connect(lg); const vca = ac.createGain(); vca.gain.value = 0.5; lg.connect(vca.gain); a.g.disconnect(); a.g.connect(vca); vca.connect(sfxBus); l.start(); a.lfo = l; } }
    set('engine', lv.engine || 0, g => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 42; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; o.connect(f); f.connect(g); o.start(); return [o]; }, 0.25);
  }
  function stopAmbient() { for (const k in amb) amb[k].g.gain.setTargetAtTime(0.0001, now(), 0.3); }

  window.SFX = {
    play(name, o = {}) { if (!ac || ac.state !== 'running' || !FX[name]) return; try { FX[name](o); } catch {} },
    music(n, intense) { startMusic(n, intense); },
    stop() { stopMusic(); pendingMusic = null; },
    ambient(lv) { try { ambient(lv); } catch {} },
    quiet() { if (ac) stopAmbient(); },
    ready: () => !!ac && ac.state === 'running',
  };
})();
