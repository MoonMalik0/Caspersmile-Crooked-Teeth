/* Sound, all made in the browser. The tune starts out of tune and out of time, played by one music box.
   As the town gets straighter it comes into tune, and the rest of the band joins in. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp } = CS;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  /* ---------- the tune: sixteen bars, eight notes to a bar, 0 is a rest ---------- */
  const CHORD = { F: [41, 57, 60, 65], Dm: [38, 57, 62, 65], Bb: [34, 58, 62, 65], C: [36, 55, 60, 64], Gm: [43, 58, 62, 67], Am: [45, 57, 60, 64] };
  const SONG = 'F Dm Bb C F Dm Gm C Bb C Am Dm Bb C F F'.split(' ');
  const TUNE = [
    [81, 0, 84, 0, 81, 79, 77, 0], [77, 0, 81, 0, 79, 77, 74, 0], [74, 0, 77, 0, 82, 0, 81, 79], [79, 0, 0, 76, 79, 0, 84, 0],
    [81, 0, 84, 0, 88, 86, 84, 0], [81, 0, 77, 0, 81, 0, 86, 0], [82, 0, 81, 0, 79, 0, 77, 0], [79, 0, 0, 0, 72, 74, 76, 0],
    [77, 0, 0, 79, 81, 0, 82, 0], [79, 0, 0, 81, 82, 0, 84, 0], [84, 0, 88, 0, 84, 0, 81, 0], [86, 0, 0, 84, 81, 0, 77, 0],
    [82, 0, 86, 0, 82, 0, 77, 0], [79, 0, 84, 0, 79, 0, 76, 0], [77, 0, 81, 0, 84, 0, 81, 0], [77, 0, 0, 0, 0, 0, 0, 0]
  ];
  const STEP = 60 / 102 / 2, RUN = [0, 2, 3, 1, 2, 3, 1, 2], LOUD = 1.9;

  CS.makeAudio = function (o) {
    const A = { on: CS.store.get('sound', true), ctx: null, town: 0, night: 0, step: 0 };
    let ctx, out, music, fx, room, noiseBuf, nextT = 0, timer = 0;
    const loops = {};

    function build(c) {
      ctx = A.ctx = c;
      const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 5; squash.attack.value = 0.004; squash.release.value = 0.2;
      const lid = ctx.createDynamicsCompressor(); lid.threshold.value = -4; lid.knee.value = 0; lid.ratio.value = 20; lid.attack.value = 0.001; lid.release.value = 0.12;     // keeps the loudest moments from distorting
      out = ctx.createGain(); out.gain.value = A.on ? LOUD : 0; out.connect(squash); squash.connect(lid); lid.connect(ctx.destination);
      music = ctx.createGain(); music.gain.value = 0.8; music.connect(out);
      fx = ctx.createGain(); fx.gain.value = 0.9; fx.connect(out);
      const len = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, len, ctx.sampleRate), rnd = CS.rng(5);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
      const conv = ctx.createConvolver(); conv.buffer = ir; room = ctx.createGain(); room.gain.value = 0.5; room.connect(conv); conv.connect(out);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;
    }

    /* one note: f slides to f1, a is the attack, d the fade, v the volume, send how much room it gets */
    const tone = n => {
      const t = n.t || ctx.currentTime, g = ctx.createGain(), s = ctx.createOscillator(), a = n.a || 0.004;
      s.type = n.type || 'sine'; s.frequency.setValueAtTime(n.f, t); if (n.f1) s.frequency.exponentialRampToValueAtTime(n.f1, t + (n.glide || n.d)); s.detune.value = n.det || 0;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(n.v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + n.d);
      let last = g; if (n.pan && ctx.createStereoPanner) { last = ctx.createStereoPanner(); last.pan.value = n.pan; g.connect(last); }
      let head = s; if (n.low) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = n.low; s.connect(l); head = l; }
      head.connect(g); last.connect(n.to || fx);
      if (n.send) { const r = ctx.createGain(); r.gain.value = n.send; last.connect(r); r.connect(room); }
      s.start(t); s.stop(t + a + n.d + 0.05);
    };
    const hiss = n => {
      const t = n.t || ctx.currentTime, s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(), a = n.a || 0.004;
      s.buffer = noiseBuf; s.loop = true; l.type = n.type || 'bandpass'; l.Q.value = n.q || 1; l.frequency.setValueAtTime(n.f, t); if (n.f1) l.frequency.exponentialRampToValueAtTime(n.f1, t + n.d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(n.v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + n.d);
      s.connect(l); l.connect(g); g.connect(n.to || fx); if (n.send) { const r = ctx.createGain(); r.gain.value = n.send; g.connect(r); r.connect(room); }
      s.start(t, Math.random()); s.stop(t + a + n.d + 0.05);
    };
    /* the music box: a pure note with a short bright strike on top */
    const chime = (m, t, v, det, o2) => {
      const f = hz(m), q = Object.assign({ to: music, send: 0.5, pan: 0 }, o2);
      tone({ t, f, d: q.long || 1.1, v, det, to: q.to, send: q.send, pan: q.pan });
      tone({ t, f: f * 3.01, d: 0.22, v: v * 0.28, det, to: q.to, pan: q.pan }); tone({ t, f: f * 5.4, d: 0.07, v: v * 0.12, det, to: q.to, pan: q.pan });
    };

    /* ---------- the band ---------- */
    function play(i, t) {
      const bar = Math.floor(i / 8) % 16, st = i % 8, ch = CHORD[SONG[bar]], n = A.town, w = 1 - n / 12, r = Math.random;
      const late = r() * 0.055 * w, det = Math.sin(i * 1.7) * 34 * w + (r() - 0.5) * 26 * w;
      if (A.night > 0.5) {
        /* after dark: slow, high and soft */
        const m = ch[RUN[st]] + (RUN[st] ? 12 : 36);
        chime(m, t + late, 0.045, det * 0.8, { send: 0.9, long: 1.8, pan: st % 2 ? 0.35 : -0.35 });
        if (st % 4 === 0 && TUNE[bar][st]) chime(TUNE[bar][st] - 12, t + late, 0.085, det, { send: 0.9, long: 2.2 });
        if (st === 0) { tone({ t, f: hz(ch[0] + (ch[0] < 38 ? 12 : 0)), type: 'triangle', low: 320, a: 0.05, d: 2.1, v: 0.14, to: music }); for (const c of ch.slice(1)) tone({ t, f: hz(c), type: 'triangle', low: 900, a: 0.5, d: 1.9, v: 0.02, det: det * 0.3, to: music, send: 0.6 }); }
        return;
      }
      const m = TUNE[bar][st];
      if (m) chime(m, t + late, 0.12, det, { pan: 0.12 });
      if (m && n >= 10 && st % 2 === 0) chime(m - (bar % 4 === 3 ? 5 : 9), t, 0.045, 0, { pan: -0.3 });
      if (n >= 2) {
        if (st === 0 || st === 3 || st === 6) tone({ t: t + late * 0.5, f: hz(ch[0] + (st === 6 ? 12 : 0) + (ch[0] < 38 ? 12 : 0)), type: 'triangle', low: 520, a: 0.008, d: st ? 0.24 : 0.42, v: 0.2, det: det * 0.4, to: music });
      }
      if (n >= 4 && (st === 2 || st === 6 || (st === 5 && n >= 8))) for (const c of ch.slice(1)) tone({ t: t + late * 0.6, f: hz(c), type: 'triangle', low: 1500, d: 0.17, v: 0.042, det: det * 0.4, to: music, send: 0.25, pan: -0.2 });
      if (n >= 7) {
        hiss({ t, type: 'highpass', f: 7000, d: st % 2 ? 0.05 : 0.025, v: st % 2 ? 0.035 : 0.018, to: music });
        if (st === 0 || (st === 5 && n >= 9)) tone({ t, f: 120, f1: 44, d: 0.16, v: 0.3, to: music });
        if (st === 4) hiss({ t, type: 'bandpass', f: 1900, q: 0.8, d: 0.09, v: 0.09, to: music, send: 0.2 });
      }
    }
    /* keeps the next quarter of a second of notes queued up */
    A.fill = until => { while (nextT < until) { play(A.step, nextT); A.step++; nextT += STEP * (A.night > 0.5 ? 1.18 : 1); } };

    /* ---------- running sounds: the sea, the falls, wind, the floss, one snoring house ---------- */
    const LOOP = {
      sea: g => source('lowpass', 420, 0.4, g, 0.13), falls: g => source('bandpass', 900, 0.4, g, 0.4), wind: g => source('bandpass', 620, 0.8, g, 0.35),
      zip: g => { source('bandpass', 2400, 3, g, 0.3); buzz('sawtooth', 210, 900, g, 0.035); },
      snore: g => { const s = source('lowpass', 260, 1, g, 1.1), l = ctx.createOscillator(), k = ctx.createGain(); l.frequency.value = 0.27; k.gain.value = 0.9; l.connect(k); k.connect(s.gain); l.start(); }
    };
    function source(type, f, q, to, v) { const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = v; s.connect(l); l.connect(g); g.connect(to); s.start(); return g; }
    function buzz(type, f, low, to, v) { const s = ctx.createOscillator(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.type = type; s.frequency.value = f; l.type = 'lowpass'; l.frequency.value = low; g.gain.value = v; s.connect(l); l.connect(g); g.connect(to); s.start(); }
    A.loop = function (name, v) {
      if (!ctx) return;
      let l = loops[name];
      if (!l) { if (v < 0.01) return; const g = ctx.createGain(); g.gain.value = 0.0001; g.connect(fx); LOOP[name](g); l = loops[name] = { g, v: 0 }; }
      if (Math.abs(l.v - v) > 0.015 || (v < 0.01 && l.v !== 0)) { l.v = v < 0.01 ? 0 : v; l.g.gain.setTargetAtTime(l.v, ctx.currentTime, 0.12); }
    };

    /* ---------- one-off sounds ---------- */
    const PENTA = [84, 86, 89, 91, 93, 96, 98, 101, 103, 105];
    const run = (notes, gap, v, o2) => notes.forEach((m, i) => chime(m, ctx.currentTime + i * gap, v, 0, Object.assign({ to: fx, send: 0.6 }, o2)));
    const SFX = {
      jump: () => tone({ f: 300, f1: 640, d: 0.13, v: 0.13 }),
      double: () => { tone({ f: 470, f1: 960, d: 0.14, v: 0.12 }); hiss({ f: 1800, f1: 3800, d: 0.12, v: 0.05 }); },
      dash: () => { hiss({ f: 700, f1: 3200, d: 0.2, v: 0.28, q: 0.9 }); tone({ f: 220, f1: 420, d: 0.14, v: 0.09, type: 'triangle' }); },
      land: v => tone({ f: 150, f1: 62, d: 0.09, v: clamp(v * 0.016, 0.05, 0.28) }),
      boing: () => { tone({ f: 170, f1: 560, d: 0.34, v: 0.24 }); tone({ f: 344, f1: 1130, d: 0.24, v: 0.08, type: 'triangle' }); },
      mint: n => chime(PENTA[Math.min((n || 1) - 1, 9)], ctx.currentTime, 0.1, 0, { to: fx, send: 0.35, long: 0.4 }),
      bell: () => { const b = A.night > 0.5 ? 523 : 392; [[1, 0.24, 3.4], [2.01, 0.13, 2.6], [2.42, 0.1, 1.9], [3.02, 0.06, 1.3], [4.6, 0.04, 0.7]].forEach(([k, v, d]) => tone({ f: b * k, d, v, send: 0.7 })); hiss({ f: 2600, d: 0.03, v: 0.16 }); },
      lantern: n => { chime([65, 69, 72, 76, 81][(n || 1) - 1], ctx.currentTime, 0.2, 0, { to: fx, send: 0.6 }); hiss({ f: 500, f1: 1500, d: 0.3, v: 0.07 }); },
      unlock: () => run([72, 77, 81, 84, 89], 0.075, 0.13), fizzle: () => { hiss({ f: 2600, f1: 300, d: 0.5, v: 0.12 }); tone({ f: 330, f1: 150, d: 0.4, v: 0.07, type: 'triangle' }); },
      bud: () => { tone({ f: 290, f1: 820, d: 0.09, v: 0.17 }); hiss({ f: 1500, f1: 4200, d: 0.16, v: 0.07 }); },
      crunch: () => { const t = ctx.currentTime; for (let i = 0; i < 9; i++) hiss({ t: t + i * 0.028 + Math.random() * 0.02, f: 900 + Math.random() * 3200, q: 2.5, d: 0.05, v: 0.42 * (1 - i / 11) }); tone({ f: 130, f1: 45, d: 0.22, v: 0.36 }); },
      babble: () => { const t = ctx.currentTime, b = 250 + Math.random() * 130, k = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < k; i++) { const f = b * (0.85 + Math.random() * 0.5); tone({ t: t + i * 0.1, f, f1: f * (0.82 + Math.random() * 0.4), type: 'triangle', low: 1300, a: 0.015, d: 0.085, v: 0.1 }); } },
      pop: () => { tone({ f: 900, f1: 170, d: 0.09, v: 0.22 }); hiss({ f: 2400, q: 1.5, d: 0.08, v: 0.16 }); },
      hurt: () => { tone({ f: 420, f1: 260, d: 0.13, v: 0.17, type: 'triangle' }); tone({ t: ctx.currentTime + 0.12, f: 300, f1: 160, d: 0.2, v: 0.16, type: 'triangle' }); },
      splash: () => { hiss({ type: 'lowpass', f: 3000, f1: 350, d: 0.55, v: 0.34 }); tone({ f: 520, f1: 130, d: 0.24, v: 0.12 }); },
      hook: () => { hiss({ f: 3200, q: 3, d: 0.05, v: 0.26 }); tone({ f: 660, f1: 880, d: 0.1, v: 0.09 }); },
      ping: () => { tone({ f: 988, f1: 740, d: 0.7, v: 0.12, send: 0.9 }); tone({ f: 1976, d: 0.18, v: 0.03, send: 0.5 }); },
      collect: () => { run([77, 81, 84, 89], 0.07, 0.16, { long: 1.5 }); tone({ f: hz(53), type: 'triangle', low: 800, d: 0.9, v: 0.16 }); },
      creak: () => { hiss({ type: 'lowpass', f: 210, f1: 330, a: 0.08, d: 0.95, v: 0.5 }); const t = ctx.currentTime; for (let i = 0; i < 5; i++) tone({ t: t + 0.08 + i * 0.15 + Math.random() * 0.05, f: 92 + Math.random() * 40, f1: 70, type: 'sawtooth', low: 380, d: 0.11, v: 0.06 }); },
      /* the sound of a clear aligner seating: two hard little clicks */
      click: n => { const t = ctx.currentTime; hiss({ t, type: 'highpass', f: 2600, d: 0.016, v: 0.5 }); hiss({ t: t + 0.045, type: 'highpass', f: 3600, d: 0.02, v: 0.36 }); tone({ t, f: hz(65 + (n || 0)), d: 0.5, v: 0.13, type: 'triangle', send: 0.6 }); },
      seat: () => { const t = ctx.currentTime; for (let i = 0; i < 4; i++) hiss({ t: t + i * 0.05, type: 'highpass', f: 1800 + i * 500, d: 0.022, v: 0.6 }); tone({ t, f: 98, f1: 49, d: 0.5, v: 0.5 }); [53, 60, 65, 69, 72, 77, 81].forEach((m, i) => chime(m, t + 0.05 + i * 0.012, 0.09, 0, { to: fx, send: 0.9, long: 2.8 })); },
      ui: () => tone({ f: 700, f1: 880, d: 0.05, v: 0.06 })
    };
    A.sfx = (name, n) => { if (ctx && ctx.state === 'running' && SFX[name]) SFX[name](n); };

    /* ---------- switches ---------- */
    A.start = function () {
      if (!ctx) { const K = window.AudioContext || window.webkitAudioContext; if (!K) return; try { build(new K()); } catch (e) { return; } }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!timer) timer = setInterval(() => { if (ctx.state !== 'running') return; if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.08; A.fill(ctx.currentTime + 0.28); }, 80);
    };
    A.pause = p => { if (!ctx) return; if (p) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); };
    A.set = v => { A.on = v; CS.store.set('sound', v); if (ctx) out.gain.setTargetAtTime(v ? LOUD : 0, ctx.currentTime, 0.05); };
    A.duck = v => { if (ctx) music.gain.setTargetAtTime(0.8 * v, ctx.currentTime, 0.25); };
    /* renders one sound, or a few bars, into an offline context to check its level */
    A.test = (c, town, night, sound) => { A.on = true; build(c); A.town = town; A.night = night; A.step = 0; nextT = 0.5; if (sound) c.suspend(0.5).then(() => { SFX[sound](1); c.resume(); }); else A.fill(c.length / c.sampleRate - 0.3); };
    A.names = Object.keys(SFX);
    return A;
  };
})();
