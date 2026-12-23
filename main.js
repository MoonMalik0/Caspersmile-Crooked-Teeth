/* Crooked Town: builds the island, then runs the game.
   CS.game (G here) is the one object the other files talk to. */
(function () {
  'use strict';
  const CS = window.CS;
  if (!window.THREE || !CS) return;
  const { clamp, lerp, smooth, ease, TAU } = CS;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  const G = (CS.game = {
    state: 'load',                              // load, title, play, pickup, finale, end
    paused: false, night: 0, turning: false, wipe: 0, near: null,
    time: 0, clock: 0,                          // time spent playing, and time since the page opened
    start: { x: 0, z: 62.4 },
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches
  });

  /* ---------- small services the other files use ---------- */
  G.has = key => G.items.list.some(o => o.key === key && o.found);
  G.count = () => G.items.list.reduce((n, o) => n + (o.found ? 1 : 0), 0);
  G.playing = () => G.state === 'play';
  G.canCollect = () => G.state === 'play' && G.player.sink <= 0;
  G.sfx = (name, n) => G.audio.sfx(name, n);
  G.toast = t => G.ui.note(t);
  G.shake = n => { G.cam.shake = Math.max(G.cam.shake, n); };
  G.pulse = (x, y, z, amp) => G.fx.pulse(x, y, z, amp);
  G.budMints = b => G.mints.bud(b);
  G.onMint = () => {};
  const tips = {};
  G.tip = (key, t) => { if (!tips[key] && G.state === 'play') { tips[key] = 1; G.toast(t); } };
  const did = {};
  G.did = k => { did[k] = 1; };
  G.onHurt = () => {
    G.sfx('hurt'); G.shake(0.5);
    const n = G.mints.drop(5), p = G.player.pos; if (n) G.fx.puff(p.x, p.y + 1, p.z, { n: n * 2, v: 5, up: 6, s: 0.16, life: 0.8, c: '#5FEBD0', fall: 16 });
  };

  /* ---------- saving ---------- */
  G.save = () => CS.store.set('save', {
    v: 1, found: G.items.list.filter(o => o.found).map(o => o.key), mints: G.mints.order.slice(), time: Math.round(G.time),
    night: G.night > 0.5 ? 1 : 0, bud: G.places.budWith, open: G.places.buds.filter(b => b.want).map(b => b.i), wall: !!G.places.wallBroken, lamps: G.places.lanterns.done, did
  });
  /* a save that is damaged, or from another version, keeps only what still makes sense */
  function tidy(s) {
    if (!s || s.v !== 1 || !Array.isArray(s.found) || !Array.isArray(s.mints)) return null;
    const only = (list, all) => Array.isArray(list) ? [...new Set(list)].filter(v => all.includes(v)) : [], buds = G.places.buds.map(b => b.i);
    return {
      found: only(s.found, G.items.list.map(o => o.key)), mints: only(s.mints, G.mints.list.map(m => m.i)), open: only(s.open, buds),
      bud: buds.includes(s.bud) ? s.bud : G.places.budWith, time: Number.isFinite(s.time) && s.time > 0 ? s.time : 0,
      night: s.night ? 1 : 0, wall: !!s.wall, lamps: !!s.lamps, did: s.did && typeof s.did === 'object' ? s.did : {}
    };
  }
  function restore(s) {
    Object.assign(did, s.did); G.time = s.time; G.places.budWith = s.bud; G.mints.recount();
    s.open.forEach(i => { const b = G.places.buds[i]; G.places.openBud(b, true); if (i !== s.bud) G.mints.bud(b); });
    if (s.wall) G.places.breakWall(true);
    if (s.lamps) G.places.finishLanterns();
    G.items.list.forEach(o => { if (s.found.includes(o.key)) G.items.hide(o); });
    G.mints.list.forEach(m => { if (s.mints.includes(m.i)) m.state = 2; });
    s.mints.forEach(i => G.mints.order.push(i)); G.mints.got = s.mints.length;
    G.town.setAll(s.found.length); G.places.zip.rebuild(); G.mints.place(); setNight(s.night);
  }

  /* ---------- day and night ---------- */
  function setNight(n) { G.night = n; G.world.setNight(n); G.town.setNight(n); G.audio.night = n; }
  const turn = { a: 0, b: 0, t: 0, dur: 3.6 };
  G.ring = function (o) {
    if (G.turning) return;
    G.turning = true; Object.assign(turn, { a: G.night, b: G.night > 0.5 ? 0 : 1, t: 0, dur: 3.6 });
    G.sfx('bell'); did.bell = 1; if (o) G.pulse(o.x, o.y, o.z, 0.8);
  };
  function turnStep(dt) {
    if (!G.turning) return;
    turn.t += dt; const k = clamp(turn.t / turn.dur); setNight(lerp(turn.a, turn.b, ease.inOut(k)));
    if (k >= 1) { G.turning = false; setNight(turn.b); if (G.state === 'play') G.save(); }
  }

  /* ---------- the sense pulse ---------- */
  let senseWait = 0;
  function sense() {
    if (senseWait > 0) return;
    senseWait = 2.2; did.sense = 1;
    const p = G.player.pos, n = G.items.nearest(p); G.sfx('ping'); G.pulse(p.x, p.y, p.z, 1); G.player.ghost.kick(3);
    if (n) { n.o.sensed = 6; G.fx.wisp(V(p.x, p.y + 1.7, p.z), n.at); return; }
    if (G.count() === CS.TOTAL) G.toast('You have found every one.');
    else G.toast(G.night > 0.5 ? 'Nothing is awake out there. Ring a bell for daylight.' : 'Nothing is awake out there. Ring a bell for nightfall.');
  }

  /* ---------- short scenes: marks fire at their times, each runs every frame, done runs at the end ---------- */
  let scene2 = null;
  const run = s => { s.t = 0; s.marks = (s.marks || []).slice(); scene2 = s; };
  function sceneStep(dt) {
    const s = scene2; if (!s) return;
    if (G.input.skip() && s.t > (s.hold || 0.5) && s.skip) { scene2 = null; s.skip(); return; }
    s.t += dt;
    while (s.marks.length && s.t >= s.marks[0][0]) s.marks.shift()[1]();
    if (scene2 !== s) return;
    if (s.each) s.each(s.t, dt);
    if (s.t >= s.dur) { scene2 = null; s.done(); }
  }

  /* ---------- the town pulling itself straighter: a slow strain, then a snap into line ---------- */
  const pull = { on: false, t: 0, a: 0, b: 0, dur: 1.75, clicked: false, h: null };
  const snap = t => (t < 0.5 ? 0.15 * ease.inOut(t / 0.5) + Math.sin(t * 95) * 0.007 * smooth(0, 0.15, t) : 0.15 + 0.85 * ease.settle((t - 0.5) / 0.5));
  function pullTo(a, b, h) { Object.assign(pull, { on: true, t: 0, a, b, clicked: false, h }); G.sfx('creak'); }
  function pullStep(dt) {
    if (!pull.on) return;
    pull.t += dt; const t = clamp(pull.t / pull.dur), k = t >= 1 ? 1 : snap(t);
    for (const h of G.town.houses) { const a = G.town.target(h, pull.a), b = G.town.target(h, pull.b); if (a !== b) G.town.pose(h, lerp(a, b, k)); }
    G.town.setLean(1 - lerp(pull.a, pull.b, k) / CS.TOTAL);
    if (!pull.clicked && t > 0.56) { pull.clicked = true; G.sfx('click', Math.min(pull.b, 12)); G.shake(0.25); if (pull.h) G.pulse(pull.h.base.x, 3, pull.h.base.z, 0.8); }
    if (t >= 1) { pull.on = false; G.places.zip.rebuild(); G.mints.place(); }
  }
  const pullNow = () => { if (pull.on) { pull.t = pull.dur; pull.clicked = true; pullStep(0); } };

  /* the house that moves most, and somewhere with a clear view of it, on its sunny side if possible */
  const shown = new Set();
  function shotOf(a, b) {
    const T = G.town, moves = T.houses.map(q => ({ q, m: (T.target(q, b) - T.target(q, a)) * (Math.abs(q.r.yaw) + Math.abs(q.r.side) * 1.6 + Math.abs(q.r.out) * 4) })).sort((u, v) => v.m - u.m);
    const h = (moves.find(o => o.m > moves[0].m * 0.3 && !shown.has(o.q.i)) || moves[0]).q; shown.add(h.i);          // a different house each time, if it moves enough to see
    const n = h.base, y = h.h * 0.55 + 2.6, tall = G.cam.tall, sunny = n.nx * 0.58 + n.nz * 0.81 > 0 ? 1 : -1;
    for (const side of [sunny, -sunny]) for (const turnBy of [0.42, -0.42, 0, 0.8, -0.8]) {
      const c = Math.cos(turnBy), s = Math.sin(turnBy), dx = (n.nx * c - n.nz * s) * side, dz = (n.nx * s + n.nz * c) * side, r = tall ? 31 : 23, e = V(n.x + dx * r, 11.5, n.z + dz * r);
      let ok = true; for (let k = 0.36; k <= 1.05 && ok; k += 0.05) ok = !CS.col.solid(n.x + dx * r * k, lerp(y, e.y, k), n.z + dz * r * k);
      if (ok) return { h, eye: e, look: V(n.x, y, n.z), dx, dz };
    }
    return { h, eye: V(n.x - n.nx * 24, 17, n.z - n.nz * 24), look: V(n.x, y, n.z), dx: -n.nx, dz: -n.nz };
  }

  /* ---------- finding an aligner ---------- */
  const TYPE = o => (o.night ? 'Nightlong aligner' : 'All-Day aligner');
  G.collect = function (o) {
    const before = G.count(), after = before + 1, last = after === CS.TOTAL, P = G.player;
    G.state = 'pickup'; G.ui.state('pickup'); G.input.release(); P.frozen = true; G.near = null;
    G.items.take(o); G.cam.room(); G.sfx('collect'); G.audio.duck(0.3); P.ghost.kick(5); G.pulse(o.pos.x, o.pos.y, o.pos.z, 0.7);
    G.ui.card(after, TYPE(o), o.d.place);
    const back = () => { pullNow(); G.cam.shot = null; G.cam.snap(); resume(after); };
    if (last) return run({ dur: 1.7, done: finale });
    run({
      dur: 4, hold: 0.7,
      marks: [[1.45, () => {
        const s = shotOf(before, after), e2 = s.eye.clone().add(V(s.dz * 2.6, 0.7, -s.dx * 2.6));
        G.cam.play({ p: [s.eye, G.calm ? s.eye : e2], l: [s.look, s.look], dur: 2.6, ease: t => t, fov: G.cam.tall ? 54 : 42, focus: s.look });
        pullTo(before, after, s.h);
      }]],
      skip: () => { if (!pull.on && G.town.lean > 1 - after / CS.TOTAL + 0.001) { pull.a = before; pull.b = after; pull.on = true; } back(); },
      done: back
    });
  };
  function resume(n) {
    G.state = 'play'; G.ui.state('play'); G.ui.cardOff(); G.player.frozen = false; G.input.release(); G.audio.duck(1); G.audio.town = n; G.save();
    const left = G.items.list.filter(o => !o.found), day = left.some(o => !o.night), night = left.some(o => o.night);
    if (!day && night && G.night < 0.5) G.toast('That was the last All-Day aligner. The rest come out after dark, so ring a bell.');
    else if (!night && day && G.night > 0.5) G.toast('That was the last Nightlong aligner. The rest open in daylight, so ring a bell.');
  }

  /* ---------- the ending: the last houses click in, one clear aligner fits the whole street, and the town smiles ---------- */
  let giant = null;
  const seatAt = 7.1;
  function finale() {
    const tall = G.cam.tall, T = G.town;
    G.state = 'finale'; G.ui.state('finale'); G.ui.cardOff(); G.audio.duck(0.25); G.player.frozen = true;
    if (!giant) { giant = new THREE.Mesh(T.giantGeo(), CS.clearMat({ alpha: 0.16, edge: 0.75, tint: '#BFE9FF' })); giant.renderOrder = 6; giant.frustumCulled = false; }
    giant.visible = false; giant.material.uniforms.uFade.value = 0; G.sceneRoot.add(giant);
    if (G.night > 0.5 && !G.turning) { G.turning = true; Object.assign(turn, { a: G.night, b: 0, t: 0, dur: 5 }); }
    const m = tall ? 1.42 : 1, wide = V(0, 5, 14);
    G.cam.play({ p: [V(-13, 17 * m, 76 * m), V(9, 21 * m, 80 * m)], l: [V(0, 9, 26), V(0, 9, 24)], dur: 4.4, ease: t => t, focus: wide, span: 80 });
    pullTo(CS.TOTAL - 1, CS.TOTAL, null);
    const hop = T.houses.map(() => 0);
    const marks = [
      [1.9, () => T.houses.forEach((h, i) => { hop[i] = 1.9 + i * 0.1; })],
      [4.4, () => { giant.visible = true; G.cam.play({ p: [V(26 * m, 58 * m, 74 * m), V(14 * m, 64 * m, 78 * m)], l: [V(0, 10, 6), V(0, 5, 4)], dur: 3.8, ease: t => t, focus: V(0, 3, 4), span: 92 }); }],
      [seatAt, () => { G.sfx('seat'); G.shake(1); G.pulse(0, 3, 6, 1.3); T.houses.forEach((h, i) => { hop[i] = seatAt; }); G.folk.cheer(); G.audio.town = CS.TOTAL; }],
      [8.2, () => { G.audio.duck(1); G.cam.play({ p: [G.cam.cam.position.clone(), V(0, (tall ? 176 : 124), (tall ? 44 : 36))], l: [V(0, 5, 4), V(0, 3, tall ? 14 : 2)], dur: 4.2, focus: V(0, 3, 2), span: 100 }); }]
    ];
    let note = 0;
    run({
      dur: 12.6, hold: 1.2, marks,
      each: t => {
        T.houses.forEach((h, i) => { if (!hop[i]) return; const k = (t - hop[i]) / 0.42; h.tilt.position.y = k > 0 && k < 1 ? Math.sin(k * Math.PI) * 0.9 : 0; h.tilt.updateMatrixWorld(true); });
        while (note < 14 && hop[note] && t >= 1.9 + note * 0.1) { G.audio.sfx('mint', Math.min(10, 1 + Math.floor(note * 0.72))); note++; }
        const k = ease.inOut(clamp((t - 4.5) / (seatAt - 4.5)));
        giant.position.y = lerp(44, 0, k) - (t > seatAt ? Math.sin(clamp((t - seatAt) / 0.3) * Math.PI) * 0.35 : 0);
        giant.material.uniforms.uFade.value = smooth(4.5, 5.6, t); giant.material.uniforms.uGlow.value = 0.55 * smooth(seatAt - 0.05, seatAt, t) * (1 - smooth(seatAt, seatAt + 1.6, t)) + 0.05;
      },
      skip: ending, done: ending
    });
  }
  function ending() {
    pullNow(); setNight(0); G.turning = false; G.state = 'end'; G.ui.state('end'); G.audio.duck(1); G.audio.town = CS.TOTAL;
    G.town.houses.forEach(h => { h.tilt.position.y = 0; h.tilt.updateMatrixWorld(true); G.town.pose(h, 1); });
    giant.visible = true; giant.position.y = 0; giant.material.uniforms.uFade.value = 1; giant.material.uniforms.uGlow.value = 0.05;
    const best = Math.min(CS.store.get('best', 1e9), Math.max(1, Math.floor(G.time))); CS.store.set('best', best);
    G.save(); G.ui.end(best); G.view = 'end'; G.cam.shot = null;
  }
  G.roam = function () {
    G.ui.endOff(); G.view = null; if (giant) giant.visible = false; G.cam.shift(0, 0, true);
    G.player.frozen = false; G.state = 'play'; G.ui.state('play'); G.cam.snap(); G.input.release(); G.audio.duck(1);
    G.toast('The island is yours. There may still be mints about.');
  };

  /* ---------- views that are not the ghost's: the title and the end ---------- */
  const eye = V(0, 0, 0), aim = V(0, 0, 0);
  const VIEW = {
    title() {
      const a = -0.1 + Math.sin(G.clock * 0.08) * 0.09, tall = G.cam.tall, r = tall ? 128 : 104;
      eye.set(Math.sin(a) * r, tall ? 13 : 9.5, 22 + Math.cos(a) * r); aim.set(0, tall ? 14 : 13.5, 20); G.cam.shift(0, 0);
      return tall ? 44 : 32;
    },
    end() {
      const tall = G.cam.tall, s = Math.sin(G.clock * 0.13);
      eye.set(s * 7, tall ? 176 : 124, tall ? 44 : 36); aim.set(0, 3, tall ? 14 : 2); G.cam.shift(tall ? 0 : 0.15, tall ? -0.09 : 0);
      return G.cam.base;
    }
  };

  /* ---------- lessons: each waits on screen until you have tried it ---------- */
  const K = s => '<kbd>' + s + '</kbd>';
  let walked = 0;
  const LESSONS = [
    { when: () => G.time > 0.4, done: () => walked > 9, keys: K('W') + K('A') + K('S') + K('D') + ' to move. Drag the mouse to look around.', thumbs: 'Left thumb to move. Right thumb to look around.' },
    { when: () => walked > 9, done: () => did.double, keys: K('Space') + ' to jump, and again in the air. Hold it to glide.', thumbs: 'Tap Jump, then tap it again in the air. Hold it to glide.' },
    { when: () => G.count() > 0 || G.time > 60, done: () => did.sense, keys: 'Press ' + K('E') + ' to sense the nearest aligner.', thumbs: 'Tap Sense to find the nearest aligner.' },
    { when: () => G.count() > 1, done: () => did.dash, keys: 'Press ' + K('F') + ' to dash.', thumbs: 'Tap Dash to charge forward.' }
  ];
  let shownFor = 0, lesson = -1;
  function teach(dt) {
    const i = LESSONS.findIndex(l => !l.over && l.when() && !l.done());
    if (i !== lesson) { lesson = i; shownFor = 0; G.ui.lesson(i < 0 ? '' : G.ui.touch ? LESSONS[i].thumbs : LESSONS[i].keys); }
    if (i >= 0 && (shownFor += dt) > 26) LESSONS[i].over = true;
  }

  /* ---------- one frame of the game ---------- */
  G.control = () => G.input.read(G.cam.yaw);       // the play-test script replaces this
  const NONE = { x: 0, z: 0, jump: false, hold: false, dash: false, use: false };
  const STEP = 1 / 90;
  function findUse() {
    const p = G.player.pos; let best = null, bd = 1e9;
    for (const u of G.places.uses) { const d = Math.hypot(p.x - u.x, p.z - u.z); if (d < u.r && d < bd && Math.abs(p.y - u.y) < 3 && u.ready()) { best = u; bd = d; } }
    return best;
  }
  G.step = function (dt) {
    G.input.poll(dt);
    if (G.paused) return;
    const P = G.player, play = G.state === 'play';
    G.clock += dt; CS.uni.uTime.value = G.clock; senseWait -= dt;
    turnStep(dt); G.places.update(dt, G.clock); P.carry();
    let inp = NONE;
    if (play) {
      G.time += dt; inp = G.control(dt); G.near = P.grounded && P.sink <= 0 ? findUse() : null;
      if (inp.use) { if (G.near) G.near.act(); else sense(); }
      const f = G.folk.talking; P.face = f ? Math.atan2(f.x - P.pos.x, f.z - P.pos.z) : null;
      const x = P.pos.x, z = P.pos.z;
      for (let left = dt, first = true; left > 1e-6; first = false) { const s = Math.min(STEP, left); P.update(s, first ? inp : Object.assign({}, inp, { jump: false, dash: false })); left -= s; }
      walked += Math.min(1, Math.hypot(P.pos.x - x, P.pos.z - z)); teach(dt);
    } else if (G.state === 'pickup') for (let left = dt; left > 1e-6; left -= STEP) P.update(Math.min(STEP, left), NONE);
    sceneStep(dt); pullStep(dt);
    G.items.update(dt); G.mints.update(dt, G.clock); G.bugs.update(dt); G.folk.update(dt);
    if (G.view) { const fov = VIEW[G.view](); G.cam.fix(eye, aim, fov); } else G.cam.update(dt);
    P.pose(dt, inp, G.cam.cam); G.fx.update(dt);

    const w = G.world, s = G.cam.shot, c = G.cam.cam.position;
    if (G.view) { w.focus.set(0, 3, 6); w.span = 100; }
    else if (s && s.focus) { w.focus.copy(s.focus); w.span = s.span || 46; }
    else { const dx = P.pos.x - c.x, dz = P.pos.z - c.z, l = Math.hypot(dx, dz) || 1; w.focus.set(P.pos.x + (dx / l) * 15, P.pos.y, P.pos.z + (dz / l) * 15); w.span = 46; }
    w.update(dt, G.cam.cam);

    const near = (q, r) => smooth(r, r * 0.25, Math.hypot(P.pos.x - q.x, P.pos.z - q.z)), up = G.places.snore;
    G.audio.loop('falls', play ? near(G.places.falls, 34) * 0.5 : 0); G.audio.loop('snore', up.on && play ? near(up, 26) * 0.5 : 0);
    G.audio.loop('wind', play && (P.gliding || P.lifted) ? 0.4 : 0); G.audio.loop('zip', play && P.zip ? 0.7 : 0); G.audio.loop('sea', 0.5);
    G.ui.update(dt);
  };
  G.draw = () => G.renderer.render(G.sceneRoot, G.cam.cam);

  /* ---------- buttons ---------- */
  G.togglePause = function () {
    if (!G.paused && G.state !== 'play') return;
    G.paused = !G.paused; G.input.release(); G.ui.menu(G.paused); G.audio.duck(G.paused ? 0.35 : 1);
    if (G.paused) { G.save(); if (document.pointerLockElement) document.exitPointerLock(); } else if (document.activeElement) document.activeElement.blur();
  };
  G.toggleSound = () => { G.audio.start(); G.audio.set(!G.audio.on); G.ui.sound(); };
  G.restart = () => { CS.store.del('save'); G.leaving = true; location.reload(); };
  G.begin = function () {
    if (G.state !== 'title') return;
    G.audio.start(); G.audio.town = G.count(); G.view = null; G.state = 'play'; G.ui.state('play');
    if (document.activeElement) document.activeElement.blur();
    G.input.release(); G.cam.behind(G.player.yaw); G.cam.shift(0, 0); if (!G.calm) G.cam.glideBack(2.6);
  };

  /* ---------- drop the picture quality a little at a time if the device can't keep up ---------- */
  const care = { ms: [], sum: 0, level: 0, levels: [], tick: 0 };
  function watch(ms) {
    if (ms > 1500 || G.paused || document.hidden) { care.ms = []; care.sum = 0; return; }
    care.ms.push(ms); care.sum += ms;
    if (care.sum < 1300 || care.ms.length < 4) return;
    /* the middle frame time, so one hiccup doesn't count */
    const mid = care.ms.sort((a, b) => a - b)[care.ms.length >> 1], last = care.levels.length - 1; care.ms = []; care.sum = 0;
    if (mid > 22 && care.level < last) { care.level = Math.min(last, care.level + (mid > 50 ? 2 : 1)); G.renderer.setPixelRatio(care.levels[care.level]); size(); }
  }
  /* and shadows are redrawn less often */
  const shade = () => { G.renderer.shadowMap.autoUpdate = care.tick++ % Math.max(1, care.level) === 0; };
  function size() {
    const w = innerWidth, h = innerHeight; G.renderer.setSize(w, h, false); G.cam.resize(w, h);
  }

  /* ---------- start ---------- */
  async function boot() {
    const ui = (G.ui = CS.makeUI(G)), rest = () => new Promise(r => setTimeout(r, 16));
    let R;
    try { R = G.renderer = new THREE.WebGLRenderer({ canvas: ui.view, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { return ui.fail('Crooked Town needs WebGL, and it is switched off or missing in this browser. Try another browser.'); }
    const small = ui.touch || Math.min(innerWidth, innerHeight) < 560, fine = !small && R.capabilities.maxTextureSize >= 4096;
    const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2); care.levels = [dpr, 1.4, 1.1, 0.85, 0.7, 0.5].filter((v, i) => !i || v < dpr);
    R.setPixelRatio(dpr); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    G.audio = CS.makeAudio(); G.cam = CS.makeCamera(G); G.camera = G.cam.cam; G.input = CS.makeInput(ui.view, G);
    const S = (G.sceneRoot = new THREE.Scene());
    await Promise.race([document.fonts ? document.fonts.load('600 58px Outfit').catch(() => 0) : 0, new Promise(r => setTimeout(r, 2500))]);

    const jobs = [
      () => CS.bakeTerrain(),
      () => { G.world = CS.buildWorld(S, fine ? { ground: 4096, shadow: 2048 } : { ground: 2048, shadow: 1024 }); },
      () => { G.town = CS.buildTown(S); },
      () => { CS.makeEnv(R); G.player = CS.makePlayer(S, G); G.fx = CS.makeFx(S, G.town, G); },
      () => { G.places = CS.buildPlaces(S, G.town, G); },
      () => { G.items = CS.buildItems(S, G.places, G); G.folk = CS.buildFolk(S, G.town, G.places, G); G.mints = CS.buildMints(S, G.town, G.places, G); G.bugs = CS.buildBugs(S, G); },
      () => { ui.bakeMap(); size(); G.player.place(G.start.x, G.start.z, Math.PI); G.cam.behind(Math.PI); setNight(0); },
      () => { R.compile(S, G.cam.cam); G.view = 'title'; G.step(0.016); G.draw(); }
    ];
    for (let i = 0; i < jobs.length; i++) { jobs[i](); ui.loading((i + 1) / jobs.length); await rest(); }

    const save = tidy(CS.store.get('save', null));
    if (save) restore(save);
    ui.title(save); ui.wire();
    G.state = 'title'; ui.state('title');

    addEventListener('resize', size);
    document.addEventListener('visibilitychange', () => { if (G.leaving) return; if (document.hidden) { if (G.state === 'play' && !G.paused) G.togglePause(); G.audio.pause(true); } else G.audio.pause(false); });
    addEventListener('pagehide', () => { if (!G.leaving && G.state === 'play') G.save(); });

    let last = performance.now();
    (function frame(t) {
      requestAnimationFrame(frame);
      if (G.manual) return;                         // the play-test script steps the game itself
      const ms = Math.max(0, (t || performance.now()) - last); last = t || performance.now();
      watch(ms); shade(); G.step(Math.min(0.05, ms / 1000)); G.draw();
    })();
  }
  boot().catch(e => { console.error(e); if (G.ui) G.ui.fail("Something went wrong while building the town. Reload this page to try again."); });
})();
