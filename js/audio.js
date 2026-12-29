/* Sound, all made in the browser. The tune starts out of tune and out of time, played by one music box.
   As the town gets straighter it comes into tune, and the rest of the band joins in.
   Every world has a tune of its own that does the same, and there is one for boss fights. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp } = CS;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  /* ---------- the tunes: sixteen bars each, eight notes to a bar, 0 is a rest ----------
     chords: [bass, then three notes]. swing: how late the off-beats come. lead: how the tune is played */
  const CHORD = {
    F: [41, 57, 60, 65], Dm: [38, 57, 62, 65], Bb: [34, 58, 62, 65], C: [36, 55, 60, 64], Gm: [43, 58, 62, 67], Am: [45, 57, 60, 64], G: [43, 55, 59, 62], Em: [40, 55, 59, 64], D7: [38, 57, 60, 66], E: [40, 56, 59, 64],
    Eb: [39, 55, 58, 63], Cm: [36, 55, 60, 63], Ab: [44, 56, 60, 63], Fm: [41, 56, 60, 65], D: [38, 57, 62, 66], Bm: [47, 59, 62, 66], A: [45, 57, 61, 64]
  };
  const bars = t => t.trim().split('|').map(b => b.trim().split(/\s+/).map(Number));
  const SONGS = (CS.SONGS = {
    town: { bpm: 102, chords: 'F Dm Bb C F Dm Gm C Bb C Am Dm Bb C F F', tune: bars(`81 0 84 0 81 79 77 0 | 77 0 81 0 79 77 74 0 | 74 0 77 0 82 0 81 79 | 79 0 0 76 79 0 84 0
      | 81 0 84 0 88 86 84 0 | 81 0 77 0 81 0 86 0 | 82 0 81 0 79 0 77 0 | 79 0 0 0 72 74 76 0
      | 77 0 0 79 81 0 82 0 | 79 0 0 81 82 0 84 0 | 84 0 88 0 84 0 81 0 | 86 0 0 84 81 0 77 0
      | 82 0 86 0 82 0 77 0 | 79 0 84 0 79 0 76 0 | 77 0 81 0 84 0 81 0 | 77 0 0 0 0 0 0 0`) },
    candy: { bpm: 126, swing: 0.12, lead: 'pluck', chords: 'C Am F G C Am Dm G F C Dm G F G C C', tune: bars(`76 0 79 76 0 79 84 0 | 81 0 76 72 0 76 81 0 | 77 0 81 77 0 81 84 0 | 83 0 79 74 0 0 0 0
      | 76 0 79 76 0 79 84 0 | 88 0 84 81 0 84 81 0 | 77 0 81 86 0 84 81 0 | 79 0 0 83 79 0 0 0
      | 81 81 0 77 0 81 84 0 | 79 79 0 76 0 79 84 0 | 77 77 0 74 0 77 81 0 | 79 0 83 0 86 0 0 0
      | 84 0 81 77 0 81 84 0 | 86 0 83 79 0 83 86 0 | 88 0 84 79 0 84 88 0 | 84 0 0 0 0 0 0 0`) },
    breakfast: { bpm: 112, swing: 0.3, lead: 'reed', chords: 'G Em Am D7 G Em Am D7 C G Am D7 C D7 G G', tune: bars(`74 0 79 0 78 79 83 0 | 79 0 76 0 0 74 76 0 | 72 0 76 0 81 0 79 76 | 78 0 0 74 0 0 0 0
      | 74 0 79 0 78 79 83 0 | 88 0 83 0 0 79 83 0 | 84 0 81 0 76 0 72 0 | 74 0 78 0 81 0 0 0
      | 84 0 0 79 76 0 79 0 | 83 0 0 79 74 0 79 0 | 81 0 0 76 72 0 76 0 | 78 0 81 0 84 0 81 78
      | 79 0 84 0 88 0 84 0 | 86 0 81 0 78 0 74 0 | 79 0 83 0 86 0 83 0 | 79 0 0 0 0 0 0 0`) },
    dream: { bpm: 84, soft: true, chords: 'Eb Cm Ab Bb Eb Gm Ab Bb Cm Gm Ab Eb Fm Bb Eb Eb', tune: bars(`79 0 0 0 82 0 0 0 | 84 0 0 82 79 0 0 0 | 80 0 0 0 84 0 0 0 | 82 0 0 0 77 0 0 0
      | 79 0 0 0 87 0 0 0 | 86 0 0 82 79 0 0 0 | 84 0 0 80 75 0 0 0 | 77 0 0 0 0 0 0 0
      | 84 0 0 0 87 0 0 0 | 86 0 0 0 82 0 0 0 | 80 0 0 84 87 0 0 0 | 82 0 0 0 79 0 0 0
      | 80 0 0 0 84 0 0 0 | 82 0 0 80 77 0 0 0 | 79 0 0 77 75 0 0 0 | 75 0 0 0 0 0 0 0`) },
    bath: { bpm: 116, swing: 0.06, lead: 'steel', chords: 'D G A D Bm G A A G D Em A G A D D', tune: bars(`78 0 81 78 0 74 78 0 | 79 0 83 79 0 74 79 0 | 81 0 85 81 0 76 81 0 | 78 0 0 74 0 0 0 0
      | 78 0 83 78 0 74 78 0 | 79 0 83 86 0 83 79 0 | 85 0 81 76 0 81 85 0 | 81 0 0 0 0 0 0 0
      | 83 0 0 83 0 79 83 86 | 81 0 0 81 0 78 81 0 | 79 0 0 79 0 76 79 83 | 81 0 76 0 73 0 0 0
      | 79 0 83 0 86 83 0 79 | 81 0 85 0 88 85 0 81 | 86 0 81 78 0 81 86 0 | 86 0 0 0 0 0 0 0`) },
    boss: { bpm: 148, hard: true, lead: 'reed', chords: 'Am Am F E Am Am Dm E F G Am Am Dm E Am Am', tune: bars(`69 0 72 69 76 0 74 72 | 69 0 72 69 76 0 79 76 | 77 0 76 72 77 0 76 72 | 76 0 74 71 68 0 0 0
      | 69 0 72 69 76 0 74 72 | 81 0 79 76 72 0 76 0 | 77 0 74 77 81 0 77 74 | 76 0 0 80 83 0 0 0
      | 84 0 81 0 77 0 81 0 | 83 0 79 0 74 0 79 0 | 81 0 76 0 72 0 76 0 | 81 0 0 0 0 0 0 0
      | 77 77 0 77 0 74 77 0 | 76 76 0 76 0 71 76 0 | 81 0 76 72 69 0 72 76 | 81 0 0 0 0 0 0 0`) }
  });
  for (const k in SONGS) { const q = SONGS[k]; q.list = q.chords.split(' '); q.step = 60 / q.bpm / 2; }
  const RUN = [0, 2, 3, 1, 2, 3, 1, 2], LOUD = 1.9;

  CS.makeAudio = function (o) {
    const A = { on: CS.store.get('sound', true), ctx: null, town: 0, night: 0, step: 0, song: 'town' };
    let ctx, out, music, fx, room, noiseBuf, nextT = 0, timer = 0;
    const loops = {};

    function build(c) {
      ctx = A.ctx = c;
      const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 5; squash.attack.value = 0.004; squash.release.value = 0.2;
      const lid = ctx.createDynamicsCompressor(); lid.threshold.value = -4; lid.knee.value = 0; lid.ratio.value = 20; lid.attack.value = 0.001; lid.release.value = 0.12;     // keeps the loudest moments from distorting
      out = ctx.createGain(); out.gain.value = A.on ? LOUD : 0; out.connect(squash); squash.connect(lid);
      /* and whatever still gets past it is rounded off, so nothing ever goes over full volume */
      const pre = ctx.createGain(), round = ctx.createWaveShaper(), curve = new Float32Array(1025), top = 1.6; pre.gain.value = 1 / top;
      for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * top, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); }
      round.curve = curve; lid.connect(pre); pre.connect(round); round.connect(ctx.destination);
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

    /* the note that carries the tune, in the sound of whichever world this is */
    const sing = (S, m, t, v, det) => {
      const f = hz(m);
      if (S.lead === 'pluck') { tone({ t, f, d: 0.34, v: v * 1.05, det, type: 'triangle', to: music, send: 0.4, pan: 0.12 }); tone({ t, f: f * 2, d: 0.12, v: v * 0.4, det, to: music, pan: 0.12 }); hiss({ t, type: 'highpass', f: 5200, d: 0.012, v: v * 0.3, to: music }); }
      else if (S.lead === 'reed') { tone({ t, f: f / 2, d: 0.3, a: 0.012, v: v * 0.5, det, type: 'square', low: 1500, to: music, send: 0.3, pan: 0.1 }); tone({ t, f, d: 0.24, a: 0.01, v: v * 0.5, det, type: 'triangle', to: music, send: 0.3, pan: 0.1 }); }
      else if (S.lead === 'steel') { tone({ t, f, d: 0.55, v: v * 0.85, det, to: music, send: 0.5, pan: 0.12 }); tone({ t, f: f * 2, d: 0.4, v: v * 0.42, det: det + 7, to: music, pan: 0.12 }); tone({ t, f: f * 3, d: 0.16, v: v * 0.14, det, to: music, pan: 0.12 }); }
      else chime(m, t, v, det, { pan: 0.12 });
    };
    /* ---------- the band ---------- */
    function play(i, t) {
      const S = SONGS[A.song], TUNE = S.tune, bar = Math.floor(i / 8) % 16, st = i % 8, ch = CHORD[S.list[bar]], n = S.hard ? 12 : A.town, w = 1 - n / 12, r = Math.random; if (S.swing && st % 2) t += S.swing * S.step;
      const late = r() * 0.055 * w, det = Math.sin(i * 1.7) * 34 * w + (r() - 0.5) * 26 * w;
      if (S.soft || (A.night > 0.5 && !S.hard)) {
        /* after dark: slow, high and soft */
        const m = ch[RUN[st]] + (RUN[st] ? 12 : 36);
        chime(m, t + late, 0.045, det * 0.8, { send: 0.9, long: 1.8, pan: st % 2 ? 0.35 : -0.35 });
        if ((S.soft || st % 4 === 0) && TUNE[bar][st]) chime(TUNE[bar][st] - 12, t + late, 0.085, det, { send: 0.9, long: 2.2 });
        if (st === 0) { tone({ t, f: hz(ch[0] + (ch[0] < 38 ? 12 : 0)), type: 'triangle', low: 320, a: 0.05, d: 2.1, v: 0.14, to: music }); for (const c of ch.slice(1)) tone({ t, f: hz(c), type: 'triangle', low: 900, a: 0.5, d: 1.9, v: 0.02, det: det * 0.3, to: music, send: 0.6 }); }
        return;
      }
      const m = TUNE[bar][st];
      if (m) sing(S, m, t + late, 0.12, det);
      if (m && n >= 10 && st % 2 === 0) chime(m - (bar % 4 === 3 ? 5 : 9), t, 0.045, 0, { pan: -0.3 });
      if (n >= 2) {
        if (st === 0 || st === 3 || st === 6) tone({ t: t + late * 0.5, f: hz(ch[0] + (st === 6 ? 12 : 0) + (ch[0] < 38 ? 12 : 0)), type: 'triangle', low: 520, a: 0.008, d: st ? 0.24 : 0.42, v: 0.2, det: det * 0.4, to: music });
      }
      if (n >= 4 && (st === 2 || st === 6 || (st === 5 && n >= 8))) for (const c of ch.slice(1)) tone({ t: t + late * 0.6, f: hz(c), type: 'triangle', low: 1500, d: 0.17, v: 0.042, det: det * 0.4, to: music, send: 0.25, pan: -0.2 });
      if (n >= 7) {
        hiss({ t, type: 'highpass', f: 7000, d: st % 2 ? 0.05 : 0.025, v: st % 2 ? 0.035 : 0.018, to: music });
        if (st === 0 || (st === 5 && n >= 9) || (S.hard && st % 2 === 0)) tone({ t, f: 120, f1: 44, d: 0.16, v: S.hard ? 0.38 : 0.3, to: music });
        if (st === 4) hiss({ t, type: 'bandpass', f: 1900, q: 0.8, d: 0.09, v: 0.09, to: music, send: 0.2 });
      }
    }
    /* keeps the next quarter of a second of notes queued up */
    A.fill = until => { while (nextT < until) { const S = SONGS[A.song]; play(A.step, nextT); A.step++; nextT += S.step * (A.night > 0.5 && !S.soft && !S.hard ? 1.18 : 1); } };
    /* changes the tune, from its first bar */
    A.tune = name => { if (!SONGS[name] || A.song === name) return; A.song = name; A.step = 0; if (ctx) nextT = Math.max(nextT, ctx.currentTime + 0.35); };

    /* ---------- running sounds: the sea, the falls, wind, the floss, one snoring house ---------- */
    const LOOP = {
      sea: g => source('lowpass', 420, 0.4, g, 0.13), falls: g => source('bandpass', 900, 0.4, g, 0.4), wind: g => source('bandpass', 620, 0.8, g, 0.35),
      fizz: g => { source('highpass', 5200, 0.6, g, 0.1); source('bandpass', 2600, 2, g, 0.07); }, boil: g => { const s = source('lowpass', 380, 3, g, 0.5), l = ctx.createOscillator(), k = ctx.createGain(); l.frequency.value = 6.3; k.gain.value = 0.3; l.connect(k); k.connect(s.gain); l.start(); },
      hum: g => { buzz('triangle', 98, 400, g, 0.05); buzz('triangle', 147.4, 500, g, 0.03); }, tick: g => { const s = ctx.createBufferSource(), n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (const at of [0, 0.5]) for (let i = 0; i < 260; i++) d[Math.floor(at * n) + i] = Math.sin(i * (at ? 0.42 : 0.55)) * Math.exp(-i / 50); s.buffer = b; s.loop = true; s.connect(g); s.start(); },
      zip: g => { source('bandpass', 2400, 3, g, 0.3); buzz('sawtooth', 210, 900, g, 0.035); },
      /* a low rush, and cracks at uneven moments */
      fire: g => { source('lowpass', 340, 0.6, g, 0.34); const n = ctx.sampleRate * 3, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), s = ctx.createBufferSource(); for (let k = 0; k < 44; k++) { const at = Math.floor(Math.random() * (n - 1200)), a = Math.pow(Math.random(), 2.6) * 0.55 + 0.05, l = 50 + Math.random() * 380; for (let i = 0; i < l * 2; i++) d[at + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / (l * 0.24)); } s.buffer = b; s.loop = true; s.connect(g); s.start(); },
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
      lantern: n => { chime([65, 69, 72, 76, 81, 84, 88][Math.min(6, (n || 1) - 1)], ctx.currentTime, 0.2, 0, { to: fx, send: 0.6 }); hiss({ f: 500, f1: 1500, d: 0.3, v: 0.07 }); },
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
      ui: () => tone({ f: 700, f1: 880, d: 0.05, v: 0.06 }),
      /* moving about */
      windup: () => { tone({ f: 360, f1: 900, d: 0.14, v: 0.12 }); hiss({ f: 1200, f1: 3600, d: 0.14, v: 0.08 }); },
      slam: () => { tone({ f: 170, f1: 38, d: 0.3, v: 0.5 }); hiss({ type: 'lowpass', f: 1400, f1: 160, d: 0.28, v: 0.4 }); },
      fall: () => tone({ f: 760, f1: 130, d: 0.55, v: 0.13 }), whoosh: () => { hiss({ f: 500, f1: 3400, d: 0.34, v: 0.3, q: 0.8 }); tone({ f: 260, f1: 760, d: 0.26, v: 0.09, type: 'triangle' }); },
      climb: () => { tone({ f: 240, f1: 170, d: 0.12, v: 0.16, type: 'triangle' }); hiss({ f: 700, d: 0.1, v: 0.12 }); }, cannon: () => { tone({ f: 190, f1: 34, d: 0.42, v: 0.55 }); hiss({ type: 'lowpass', f: 2600, f1: 200, d: 0.5, v: 0.45 }); },
      squelch: () => { tone({ f: 190, f1: 90, d: 0.16, v: 0.17, type: 'triangle', low: 700 }); hiss({ f: 480, f1: 240, q: 3, d: 0.16, v: 0.2 }); },
      steam: () => hiss({ type: 'highpass', f: 1500, f1: 3200, a: 0.06, d: 0.7, v: 0.16 }),
      /* switches and machines */
      switch: () => { hiss({ f: 1900, q: 2, d: 0.03, v: 0.4 }); tone({ f: 210, f1: 330, d: 0.12, v: 0.16, type: 'triangle' }); }, press: () => { tone({ f: 260, f1: 120, d: 0.13, v: 0.26 }); hiss({ f: 1400, d: 0.03, v: 0.25 }); },
      gate: () => { hiss({ type: 'lowpass', f: 260, f1: 420, a: 0.05, d: 0.75, v: 0.5 }); tone({ f: 74, f1: 96, d: 0.7, v: 0.16, type: 'sawtooth', low: 260 }); tone({ t: ctx.currentTime + 0.7, f: 120, f1: 55, d: 0.16, v: 0.34 }); },
      plank: n => { const f = 260 * Math.pow(1.059, Math.min(18, (n || 0) * 1.5)); tone({ f, f1: f * 0.8, d: 0.09, v: 0.16, type: 'triangle' }); hiss({ f: 1500, d: 0.02, v: 0.14 }); }, crumble: () => { const t = ctx.currentTime; for (let i = 0; i < 6; i++) hiss({ t: t + i * 0.09, f: 500 + Math.random() * 900, q: 2, d: 0.06, v: 0.2 }); },
      pick: () => { tone({ f: 420, f1: 640, d: 0.08, v: 0.13, type: 'triangle' }); }, place: () => { tone({ f: 200, f1: 95, d: 0.12, v: 0.26 }); hiss({ f: 900, d: 0.03, v: 0.18 }); },
      /* challenges */
      go: () => run([72, 72, 79], 0.13, 0.13, { long: 0.3 }), ringpass: n => { chime(74 + Math.min(12, (n || 1) * 2), ctx.currentTime, 0.15, 0, { to: fx, send: 0.4, long: 0.6 }); hiss({ f: 1800, f1: 4200, d: 0.12, v: 0.08 }); },
      win: () => run([72, 76, 79, 84, 88], 0.09, 0.15, { long: 1 }), lose: () => { [67, 64, 60].forEach((m, i) => tone({ t: ctx.currentTime + i * 0.16, f: hz(m), f1: hz(m - 1), d: 0.22, v: 0.13, type: 'triangle' })); }, no: () => { tone({ f: 200, f1: 180, d: 0.1, v: 0.16, type: 'triangle' }); tone({ t: ctx.currentTime + 0.12, f: 170, f1: 150, d: 0.14, v: 0.16, type: 'triangle' }); },
      follow: n => { const f = 620 + (n || 1) * 70; tone({ f, f1: f * 1.4, d: 0.09, v: 0.13 }); tone({ t: ctx.currentTime + 0.1, f: f * 1.1, f1: f * 1.6, d: 0.1, v: 0.12 }); }, home: n => chime([72, 76, 79, 84, 88, 91, 96][Math.min(6, (n || 1) - 1)], ctx.currentTime, 0.18, 0, { to: fx, send: 0.6 }),
      buy: () => run([79, 84, 91], 0.06, 0.13, { long: 0.5 }),
      /* enemies */
      thud: () => { tone({ f: 140, f1: 46, d: 0.18, v: 0.34 }); hiss({ type: 'lowpass', f: 600, d: 0.1, v: 0.2 }); }, thump: () => { tone({ f: 240, f1: 90, d: 0.12, v: 0.3 }); hiss({ f: 1100, d: 0.05, v: 0.25 }); },
      spit: () => { tone({ f: 260, f1: 520, d: 0.1, v: 0.16, type: 'triangle' }); hiss({ f: 1300, f1: 600, d: 0.08, v: 0.15 }); }, splat: () => { hiss({ f: 900, f1: 260, q: 1.4, d: 0.16, v: 0.3 }); tone({ f: 170, f1: 80, d: 0.1, v: 0.16 }); },
      /* the levels */
      beam: () => tone({ f: 1180, f1: 560, d: 0.09, v: 0.06, type: 'triangle' }), tock: n => tone({ f: hz(62 + (n || 0) * 2), d: 0.09, v: 0.17, type: 'triangle' }), hop: () => tone({ f: 360, f1: 640, d: 0.07, v: 0.13 }), foam: () => hiss({ f: 1900, f1: 900, q: 0.8, d: 0.07, v: 0.11 }),
      huff: () => { hiss({ f: 420, a: 0.05, d: 0.2, v: 0.3 }); hiss({ t: ctx.currentTime + 0.28, f: 420, a: 0.05, d: 0.2, v: 0.3 }); }, swoop: () => hiss({ f: 2600, f1: 500, a: 0.08, d: 0.5, v: 0.2, q: 1.6 }),
      ring: () => { const t = ctx.currentTime; for (let i = 0; i < 9; i++) tone({ t: t + i * 0.075, f: i % 2 ? 1560 : 1320, d: 0.06, v: 0.09, type: 'square', low: 4200 }); }, gong: () => { tone({ f: 196, f1: 188, d: 1.1, v: 0.26, send: 0.6 }); tone({ f: 419, d: 0.7, v: 0.1, send: 0.6 }); hiss({ f: 1800, d: 0.05, v: 0.2 }); },
      bat: () => { tone({ f: 520, f1: 1040, d: 0.09, v: 0.22, type: 'triangle' }); hiss({ f: 2600, d: 0.04, v: 0.35 }); }, snatch: () => { tone({ f: 980, f1: 420, d: 0.16, v: 0.16, type: 'triangle' }); hiss({ f: 3000, f1: 900, d: 0.12, v: 0.12 }); },
      /* bosses */
      bossin: () => { [45, 52, 57].forEach((m, i) => tone({ t: ctx.currentTime + i * 0.02, f: hz(m), type: 'sawtooth', low: 700, a: 0.05, d: 1.3, v: 0.13, send: 0.5 })); tone({ f: 82, f1: 41, d: 0.9, v: 0.4 }); },
      bosshit: n => { tone({ f: 230, f1: 60, d: 0.34, v: 0.45 }); hiss({ f: 2200, f1: 500, d: 0.2, v: 0.4 }); chime(76 + (n || 1) * 3, ctx.currentTime + 0.05, 0.18, 0, { to: fx, send: 0.6 }); },
      bossdown: () => { const t = ctx.currentTime; for (let i = 0; i < 7; i++) { hiss({ t: t + i * 0.2, type: 'lowpass', f: 1500, f1: 200, d: 0.2, v: 0.3 }); tone({ t: t + i * 0.2, f: 200 - i * 14, f1: 50, d: 0.2, v: 0.3 }); } [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => chime(m, t + 1.5 + i * 0.05, 0.13, 0, { to: fx, send: 0.8, long: 2 })); },
      travel: () => { run([67, 72, 76, 79, 84, 88], 0.055, 0.1, { long: 1.4 }); hiss({ f: 400, f1: 4200, a: 0.1, d: 0.6, v: 0.14 }); },
      /* odds and ends for the worlds */
      whistle: () => { tone({ f: 1480, f1: 1900, a: 0.12, d: 0.8, v: 0.1 }); hiss({ type: 'highpass', f: 3000, a: 0.1, d: 0.8, v: 0.1 }); }, alarm: () => { const t = ctx.currentTime; for (let i = 0; i < 8; i++) tone({ t: t + i * 0.09, f: i % 2 ? 1180 : 940, d: 0.07, v: 0.1, type: 'square', low: 3600 }); },
      pour: () => { hiss({ type: 'lowpass', f: 1600, f1: 700, a: 0.15, d: 1.3, v: 0.26 }); for (let i = 0; i < 7; i++) tone({ t: ctx.currentTime + i * 0.17, f: 260 + i * 38, f1: 360 + i * 46, d: 0.1, v: 0.07 }); }, bubble: () => { tone({ f: 320, f1: 820, d: 0.12, v: 0.15 }); }, drip: () => { tone({ f: 1300, f1: 640, d: 0.06, v: 0.13, send: 0.6 }); },
      quack: () => { tone({ f: 420, f1: 300, d: 0.11, v: 0.14, type: 'sawtooth', low: 1500 }); tone({ t: ctx.currentTime + 0.14, f: 390, f1: 270, d: 0.13, v: 0.13, type: 'sawtooth', low: 1400 }); }, baa: () => { const t = ctx.currentTime; for (let i = 0; i < 5; i++) tone({ t: t + i * 0.07, f: 330 - i * 8, f1: 300, a: 0.02, d: 0.06, v: 0.1, type: 'sawtooth', low: 1100 }); },
      clank: () => { [523, 1240, 1890].forEach((f, i) => tone({ f, d: 0.3 - i * 0.08, v: 0.12 - i * 0.03, type: 'triangle', send: 0.4 })); hiss({ f: 3000, d: 0.03, v: 0.3 }); }, crack: () => { hiss({ type: 'highpass', f: 1900, d: 0.03, v: 0.6 }); hiss({ t: ctx.currentTime + 0.05, f: 2600, q: 2, d: 0.05, v: 0.4 }); tone({ f: 300, f1: 90, d: 0.12, v: 0.25 }); }, yawn: () => tone({ f: 300, f1: 170, a: 0.18, d: 0.7, v: 0.1, type: 'triangle', low: 900 })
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
    A.test = (c, town, night, sound, song) => { A.on = true; build(c); A.town = town; A.night = night; A.step = 0; A.song = song || 'town'; nextT = 0.5; if (sound) c.suspend(0.5).then(() => { SFX[sound](1); c.resume(); }); else A.fill(c.length / c.sampleRate - 0.3); };
    A.names = Object.keys(SFX); A.songs = Object.keys(SONGS);
    return A;
  };
})();
