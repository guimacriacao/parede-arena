// Parede Arena · sons sintetizados no navegador (Web Audio), sem arquivos de áudio.
// Trilha de suspense baixinha que muda a cada round + efeitos de golpes, armas, pulos e especial.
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
    if (pendingMusic !== null) startMusic(pendingMusic);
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
    protein() { const t = now(); [330, 440, 660].forEach((f, i) => tone(t + i * 0.07, 0.15, { type: 'square', f0: f, vol: 0.08 })); },
  };

  // ---------- trilha de suspense: muda a cada round ----------
  const TRACKS = [ // nota base (Hz), intervalo da segunda voz, batidas por minuto, cor do filtro
    { root: 55.0, fifth: 1.4983, bpm: 72, cut: 380, bell: [440, 523.3, 659.3] },   // Lá
    { root: 61.7, fifth: 1.3348, bpm: 84, cut: 520, bell: [493.9, 587.3, 740.0] },  // Si, quarta
    { root: 49.0, fifth: 1.4983, bpm: 64, cut: 300, bell: [392.0, 466.2, 587.3] },  // Sol menor
    { root: 58.3, fifth: 1.0595, bpm: 96, cut: 460, bell: [466.2, 554.4, 698.5] },  // Si bemol, cluster tenso
  ];
  let pendingMusic = null;
  function stopMusic() {
    if (!music) return; const m = music; music = null;
    m.out.gain.setTargetAtTime(0.0001, now(), 0.6); clearInterval(m.timer);
    setTimeout(() => m.nodes.forEach(n => { try { n.stop(); } catch {} }), 3000);
  }
  function startMusic(n) {
    if (!ac) { pendingMusic = n; return; }
    pendingMusic = null; stopMusic();
    const tr = TRACKS[((n % TRACKS.length) + TRACKS.length) % TRACKS.length], t = now();
    const out = ac.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(1, t + 2.5); out.connect(musicBus);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = tr.cut; lp.Q.value = 3; lp.connect(out);
    const lfo = ac.createOscillator(), lfoG = ac.createGain(); lfo.frequency.value = 0.07; lfoG.gain.value = tr.cut * 0.5; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
    const nodes = [lfo];
    [[tr.root, -7], [tr.root, 7], [tr.root * tr.fifth, 0], [tr.root * 2, 3]].forEach(([f, det], i) => { // drone grave
      const o = ac.createOscillator(); o.type = i === 3 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      const g = ac.createGain(); g.gain.value = i === 3 ? 0.05 : 0.09; o.connect(g); g.connect(lp); o.start(); nodes.push(o);
    });
    const beat = 60 / tr.bpm; let k = 0;
    const timer = setInterval(() => { // pulsação de coração e um sino distante de vez em quando
      if (!music || music.out !== out) return;
      const tt = now() + 0.05;
      tone(tt, 0.35, { f0: tr.root * 2, f1: tr.root, vol: 0.5, out });
      if (k % 2 === 0) tone(tt + beat * 0.28, 0.3, { f0: tr.root * 2, f1: tr.root, vol: 0.3, out });
      if (k % 8 === 6) tone(tt, 2.5, { type: 'sine', f0: tr.bell[Math.floor(Math.random() * 3)], vol: 0.06, a: 0.01, out });
      if (k % 16 === 12) noise(tt, 2.2, { f0: 300, f1: 2400, q: 6, vol: 0.05, a: 1.2, out });
      k++;
    }, beat * 1000);
    music = { out, nodes, timer };
  }

  window.SFX = {
    play(name, o = {}) { if (!ac || ac.state !== 'running' || !FX[name]) return; try { FX[name](o); } catch {} },
    music(n) { startMusic(n); },
    stop() { stopMusic(); pendingMusic = null; },
    ready: () => !!ac && ac.state === 'running',
  };
})();
