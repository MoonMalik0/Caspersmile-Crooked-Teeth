/* Crooked Town: builds the island, opens the doors to the other worlds, then runs the game.
   CS.game (G here) is the one object the other files talk to. */
(function () {
  'use strict';
  const CS = window.CS;
  if (!window.THREE || !CS) return;
  const { clamp, lerp, smooth, ease, TAU } = CS;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const PIECES = 4, DOORS = [[-16.4, 45.7], [16.4, 45.7], [-15, 57.5], [15, 57.5]], STAND = [-9.6, 61.6, 9], CAMP = [-4.4, 65.4, 5];

  const G = (CS.game = {
    state: 'load',                              // load, title, play, pickup, boss, travel, finale, end, level
    paused: false, panel: null, night: 0, turning: false, wipe: 0, near: null, here: null, home: null, boss: null,
    time: 0, clock: 0,                          // time spent playing, and time since the page opened
    start: { x: 0, z: 62.4 }, hats: new Set(), hat: null, books: {}, worlds: {},
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches
  });
  /* what is remembered about each world, whether or not it has been built yet */
  const book = id => G.books[id] || (G.books[id] = { found: [], mints: [], flags: {}, boss: 0, piece: 0, total: 0 });

  /* ---------- small services the other files use ---------- */
  G.has = key => G.home.items.list.some(o => o.key === key && o.found);
  G.count = () => G.home.items.list.reduce((n, o) => n + (o.found ? 1 : 0), 0);                         // in the town
  G.pieces = () => CS.WORLDS.reduce((n, d) => n + (book(d.id).piece ? 1 : 0), 0);
  G.found = () => G.count() + CS.WORLDS.reduce((n, d) => n + book(d.id).found.length, 0);               // everywhere
  G.outOf = () => CS.TOTAL + CS.WORLDS.reduce((n, d) => n + d.keys.length, 0);
  G.mintsGot = () => G.home.mints.got + CS.WORLDS.reduce((n, d) => n + book(d.id).mints.length, 0);
  G.mintsAll = () => G.home.mints.total + CS.WORLDS.reduce((n, d) => n + (book(d.id).total || 0), 0);
  G.playing = () => G.state === 'play';
  G.canCollect = () => G.state === 'play' && G.player.sink <= 0 && !G.boss;
  G.sfx = (name, n) => G.audio.sfx(name, n);
  G.toast = t => G.ui.note(t);
  G.task = t => G.ui.task(t);
  G.shake = n => { G.cam.shake = Math.max(G.cam.shake, n); };
  G.pulse = (x, y, z, amp) => { G.fx.pulse(x, y, z, amp); G.lens.ring(x, y + 1, z, amp === undefined ? 1 : amp); };
  G.budMints = b => G.home.mints.bud(b);
  const tips = {};
  G.tip = (key, t) => { if (!tips[key] && G.state === 'play') { tips[key] = 1; G.toast(t); } };
  const did = {};
  G.did = k => { did[k] = 1; };
  G.onHurt = () => {
    G.sfx('hurt'); G.shake(0.5); if (G.player.held) G.player.held.drop();
    if (G.boss) return G.boss.hurt();
    const n = G.lose(5), p = G.player.pos; if (n) G.fx.puff(p.x, p.y + 1, p.z, { n: n * 2, v: 5, up: 6, s: 0.16, life: 0.8, c: '#5FEBD0', fall: 16 }); G.hearts.lose();
  };
  G.onSink = () => { if (G.boss) G.boss.hurt(); else G.hearts.lose(); };
  G.onSlam = (x, y, z, c) => {
    G.sfx('slam'); G.shake(0.55); G.pulse(x, y, z, 0.35); G.fx.puff(x, y + 0.1, z, { n: 18, v: 7, up: 1.2, s: 0.32, life: 0.5 });
    const R = CS.MOVE.slamReach; G.here.foes.slam(x, y, z, R);
    for (const q of CS.col.list) if (q.smash && q.on && q !== c && Math.hypot(q.x - x, q.z - z) < R && Math.abs(q.y0 - y) < 3) q.smash();
    if (G.here.onSlam) G.here.onSlam(x, y, z);
  };
  G.wear = name => { G.hat = name; G.player.ghost.wear(name); G.sfx('pick'); G.player.ghost.kick(3); G.save(); };
  G.tune = name => G.audio.tune(name || G.here.def.song || 'town');

  /* ---------- saving ---------- */
  G.save = () => {
    if (!G.home || !G.home.items) return; const H = G.home;
    if (G.here !== H) { const b = G.here.book; b.found = G.here.items.list.filter(o => o.found).map(o => o.key); b.mints = G.here.mints.order.slice(); }
    CS.store.set('save', {
      v: 2, found: H.items.list.filter(o => o.found).map(o => o.key), mints: H.mints.order.slice(), time: Math.round(G.time), purse: G.purse, hats: [...G.hats], hat: G.hat, worlds: G.books,
      night: (G.here === H ? G.night : G.townNight) > 0.5 ? 1 : 0, bud: G.places.budWith, open: G.places.buds.filter(b => b.want).map(b => b.i), wall: !!G.places.wallBroken, lamps: G.places.lanterns.done, ended: !!G.ended, did, shop: G.shop.pack()
    });
  };
  /* a save that is damaged keeps only what still makes sense. Saves from before there were other worlds still load. */
  function tidy(s) {
    if (!s || (s.v !== 1 && s.v !== 2) || !Array.isArray(s.found) || !Array.isArray(s.mints)) return null;
    const only = (list, all) => Array.isArray(list) ? [...new Set(list)].filter(v => all.includes(v)) : [], buds = G.places.buds.map(b => b.i), whole = v => (Number.isInteger(v) && v >= 0 ? v : 0), mints = only(s.mints, G.home.mints.list.map(m => m.i)), worlds = {};
    for (const d of CS.WORLDS) {
      const w = s.worlds && typeof s.worlds === 'object' && s.worlds[d.id]; if (!w || typeof w !== 'object') continue;
      worlds[d.id] = { found: only(w.found, d.keys), mints: Array.isArray(w.mints) ? [...new Set(w.mints)].filter(v => Number.isInteger(v) && v >= 0 && v < 1000) : [], flags: w.flags && typeof w.flags === 'object' && !Array.isArray(w.flags) ? w.flags : {}, boss: w.boss ? 1 : 0, piece: w.boss && w.piece ? 1 : 0, total: whole(w.total) };
    }
    const hats = only(s.hats, CS.HAT_LIST.concat(CS.HAT_WON).map(h => h[0]));
    return {
      found: only(s.found, G.home.items.list.map(o => o.key)), mints, open: only(s.open, buds), worlds, hats, hat: hats.includes(s.hat) ? s.hat : null, purse: s.v === 1 ? mints.length : whole(s.purse),
      bud: buds.includes(s.bud) ? s.bud : G.places.budWith, time: Number.isFinite(s.time) && s.time > 0 ? s.time : 0, old: s.v === 1, ended: !!s.ended,
      night: s.night ? 1 : 0, wall: !!s.wall, lamps: !!s.lamps, did: s.did && typeof s.did === 'object' ? s.did : {}, shop: G.shop.tidy(s.shop)
    };
  }
  function restore(s) {
    const H = G.home; Object.assign(did, s.did); G.time = s.time; G.places.budWith = s.bud; H.mints.recount(); G.books = s.worlds; G.purse = s.purse; G.ended = s.ended; G.shop.restore(s.shop);
    s.open.forEach(i => { const b = G.places.buds[i]; G.places.openBud(b, true); if (i !== s.bud) H.mints.bud(b); });
    if (s.wall) G.places.breakWall(true);
    if (s.lamps) G.places.finishLanterns();
    H.items.list.forEach(o => { if (s.found.includes(o.key)) H.items.hide(o); });
    H.mints.list.forEach(m => { if (s.mints.includes(m.i)) m.state = 2; });
    s.mints.forEach(i => H.mints.order.push(i)); H.mints.got = s.mints.length;
    s.hats.forEach(h => G.hats.add(h)); if (s.hat) { G.hat = s.hat; G.player.ghost.wear(s.hat); }
    G.town.setAll(s.found.length); G.places.zip.rebuild(); H.mints.place(); setNight(s.night);
  }

  /* ---------- day and night, in the town ---------- */
  function setNight(n) { G.night = n; G.world.setNight(n); G.town.setNight(n); G.audio.night = n; }
  G.turnTo = n => { G.turning = false; setNight(n); };        // for tests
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
    const p = G.player.pos, W = G.here, n = W.items.nearest(p); G.sfx('ping'); G.pulse(p.x, p.y, p.z, 1); G.player.ghost.kick(3);
    const to = q => G.fx.wisp(V(p.x, p.y + 1.7, p.z), q);
    if (W !== G.home) {
      const left = W.items.list.filter(o => !o.found).length, w = W.way;
      /* once the way is open the boss counts as somewhere to go */
      if (w && w.done && !W.boss.beaten && (!n || Math.hypot(w.goal[0] - p.x, w.goal[2] - p.z) < n.d || !left)) { to(V(w.goal[0], w.goal[1] + 2, w.goal[2])); return; }
      if (n) { n.o.sensed = 6; to(n.at); return; }
      G.toast('You have found every aligner here.'); return;
    }
    if (n) { n.o.sensed = 6; to(n.at); return; }
    if (G.count() < CS.TOTAL) return G.toast(G.night > 0.5 ? 'Nothing is awake out there. Ring a bell for daylight.' : 'Nothing is awake out there. Ring a bell for nightfall.');
    const d = CS.WORLDS.find(q => !book(q.id).piece); if (!d) return G.toast('You have found every one.');
    const f = d.at.front; to(V(f.x, d.at.o.y + 2, f.z)); G.toast('The next piece of the retainer is in ' + d.name + '.');
  }

  /* ---------- short scenes: marks fire at their times, each runs every frame, done runs at the end ---------- */
  let show = null;
  const run = (G.run = s => { s.t = 0; s.marks = (s.marks || []).slice(); show = s; });
  function sceneStep(dt) {
    const s = show; if (!s) return;
    if (G.input.skip() && s.t > (s.hold || 0.5) && s.skip) { show = null; s.skip(); return; }
    s.t += dt;
    while (s.marks.length && s.t >= s.marks[0][0]) s.marks.shift()[1]();
    if (show !== s) return;
    if (s.each) s.each(s.t, dt);
    if (s.t >= s.dur) { show = null; s.done(); }
  }
  const mode = (G.mode = s => { G.state = s; G.ui.state(s); G.input.release(); });
  G.scene = {
    on(s) { mode(s); G.player.frozen = true; G.near = null; G.player.dashT = 0; },
    off() { mode('play'); G.player.frozen = false; G.cam.shot = null; G.cam.snap(); G.ui.banner(); }
  };

  /* ---------- going somewhere else: the screen fills, the swap happens, the screen clears ---------- */
  let trip = null;
  /* as: the state it ends in, play if left out */
  const wipeOver = (G.wipeOver = (name, line, fn, hold, then, as) => { if (trip) return; trip = { t: 0, k: 0, fn, hold: hold || 0, name, line, then, as: as || 'play', was: G.wipe }; });
  G.busy = () => !!trip || !!show;
  G.fade = fn => { G.scene.on('travel'); wipeOver('', '', () => { fn(); G.player.frozen = false; }, 0.1); };
  function tripStep(dt) {
    const s = trip; if (!s) return;
    if (s.k === 0) { s.t += dt / 0.34; G.wipe = Math.min(1, s.t); if (s.t >= 1) { s.k = 1; s.t = 0; G.ui.wiped(s.name, s.line); } }
    /* a few frames so the name is on the screen before the building work starts */
    else if (s.k === 1) { s.t++; if (s.t > 3) { s.fn(); s.k = 2; s.t = 0; } }
    else if (s.k === 2) { s.t += dt; if (s.t > s.hold) { s.k = 3; s.t = 0; mode(s.as); G.ui.wiped(); if (s.then) s.then(); } }
    else { s.t += dt / 0.5; G.wipe = Math.max(0, 1 - s.t); if (s.t >= 1) { G.wipe = 0; trip = null; } }
  }
  /* go through a door: id is a world, or 'town' */
  G.travel = function (id) {
    if (trip || G.here.id === id) return;
    const from = G.here, home = id === 'town', d = home ? G.home.def : CS.worldOf(id), left = d.keys ? d.keys.length - book(id).found.length : 0;
    G.save(); G.scene.on('travel'); G.task(null); G.sfx('travel'); if (G.player.held) G.player.held.home();
    wipeOver(d.name, home ? '' : left ? (left === d.keys.length ? left + ' aligners are hidden here' : left + (left === 1 ? ' aligner is' : ' aligners are') + ' still hidden here') : 'You have found every aligner here', () => {
      const first = !home && !G.worlds[id]; if (first) G.worlds[id] = CS.makeRealm(d, G, G.quality, book(id));
      const W = home ? G.home : G.worlds[id]; arrive(W);
      if (first) G.renderer.compile(G.sceneRoot, G.cam.cam);
      if (home) { const D = CS.worldOf(from.id).at, f = D.away; G.player.place(f.x, f.z, D.o.yaw); } else G.player.place(W.spawn.x, W.spawn.z, W.spawn.yaw, W.spawn.y);
      G.cam.shot = null; G.cam.now = 10; G.cam.behind(G.player.yaw); G.player.frozen = false;
    }, home ? 0.35 : 1, () => { G.save(); if (home) homeAgain(from); else if (!G.here.flags.seen) { G.here.flags.seen = 1; if (d.hello) G.toast(d.hello); } });
  };
  function arrive(W) {
    const H = G.home, S = G.sceneRoot, old = G.here;
    if (old === H) G.townNight = G.night;
    if (old && old !== W) S.remove(old.root);
    G.here = W; S.add(W.root); CS.enterPlace(W); G.world = W.air; G.items = W.items; G.mints = W.mints; G.folk = W.folk; G.foes = W.foes; if (G.folk) G.folk.talking = null; G.near = null; G.boss = null; G.cam.foe = null; G.cam.far = W.def.far || 1;
    if (W === H) { S.fog = H.root.fog; CS.uni.uRim.value.set('#DDF1FF'); setNight(G.townNight || 0); CS.uni.uLean.value = G.town.lean; G.audio.town = G.count(); }
    else { const n = W.def.night || 0; W.air.enter(n); G.night = n; G.audio.night = 0; CS.uni.uLean.value = W.lean; G.audio.town = level(W); }
    W.foes.clear(); (W.fights || []).forEach(f => f.reset()); G.hearts.full(true); G.tune(); G.ui.bakeMap(W);
  }
  /* the band fills up as a world gets straighter */
  const level = W => 4 + Math.round((W.items.list.filter(o => o.found).length / W.items.list.length) * 8);
  function homeAgain(from) {
    hang(true);
    if (from.book.piece && !from.flags.told) { from.flags.told = 1; const n = G.pieces(); if (n < PIECES || G.count() < CS.TOTAL) G.toast(n < PIECES ? 'The piece is up over the street. ' + (PIECES - n) + ' to go.' : 'All four pieces are up. Find the last aligners and they can come down.'); }
    if (G.count() === CS.TOTAL && G.pieces() === PIECES && !G.ended) { G.state = 'finale'; finale(); }
  }

  /* ---------- pulling straight: a slow strain, then a snap into line. Houses in the town, a landmark everywhere else ---------- */
  const pull = { on: false, t: 0, a: 0, b: 0, dur: 1.75, clicked: false, h: null };
  const snap = t => (t < 0.5 ? 0.15 * ease.inOut(t / 0.5) + Math.sin(t * 95) * 0.007 * smooth(0, 0.15, t) : 0.15 + 0.85 * ease.settle((t - 0.5) / 0.5));
  function pullTo(a, b, h) { Object.assign(pull, { on: true, t: 0, a, b, clicked: false, h }); G.sfx('creak'); }
  function pullStep(dt) {
    if (!pull.on) return;
    pull.t += dt; const t = clamp(pull.t / pull.dur), k = t >= 1 ? 1 : snap(t), town = G.here === G.home;
    if (town) { for (const h of G.town.houses) { const a = G.town.target(h, pull.a), b = G.town.target(h, pull.b); if (a !== b) G.town.pose(h, lerp(a, b, k)); } G.town.setLean(1 - lerp(pull.a, pull.b, k) / CS.TOTAL); } else G.here.setTo(lerp(pull.a, pull.b, k));
    if (!pull.clicked && t > 0.56) { pull.clicked = true; G.sfx('click', Math.min(pull.b, 12)); G.shake(0.25); if (pull.h) G.pulse(pull.h.x, pull.h.y, pull.h.z, 0.8); }
    if (t >= 1) { pull.on = false; if (town) { G.places.zip.rebuild(); G.mints.place(); } }
  }
  const pullNow = () => { if (pull.on) { pull.t = pull.dur; pull.clicked = true; pullStep(0); } };

  /* the house that moves most, and somewhere with a clear view of it, on its sunny side if possible */
  const shown = new Set();
  function shotOf(a, b) {
    const T = G.town, moves = T.houses.map(q => ({ q, m: (T.target(q, b) - T.target(q, a)) * (Math.abs(q.r.yaw) + Math.abs(q.r.side) * 1.6 + Math.abs(q.r.out) * 4) })).sort((u, v) => v.m - u.m);
    const h = (moves.find(o => o.m > moves[0].m * 0.3 && !shown.has(o.q.i)) || moves[0]).q; shown.add(h.i);          // a different house each time, if it moves enough to see
    const n = h.base, y = h.h * 0.55 + 2.6, tall = G.cam.tall, sunny = n.nx * 0.58 + n.nz * 0.81 > 0 ? 1 : -1, mid = { x: n.x, y: 3, z: n.z };
    for (const side of [sunny, -sunny]) for (const turnBy of [0.42, -0.42, 0, 0.8, -0.8]) {
      const c = Math.cos(turnBy), s = Math.sin(turnBy), dx = (n.nx * c - n.nz * s) * side, dz = (n.nx * s + n.nz * c) * side, r = tall ? 31 : 23, e = V(n.x + dx * r, 11.5, n.z + dz * r);
      let ok = true; for (let k = 0.36; k <= 1.05 && ok; k += 0.05) ok = !CS.col.solid(n.x + dx * r * k, lerp(y, e.y, k), n.z + dz * r * k);
      if (ok) return { h: mid, eye: e, look: V(n.x, y, n.z), dx, dz };
    }
    return { h: mid, eye: V(n.x - n.nx * 24, 17, n.z - n.nz * 24), look: V(n.x, y, n.z), dx: -n.nx, dz: -n.nz };
  }
  /* the landmark of another world, from wherever its file says is best */
  function shotAt(q) {
    const e = V(...q.eye), l = V(...q.look), d = Math.hypot(e.x - l.x, e.z - l.z) || 1; if (G.cam.tall) e.lerp(l, -0.32);
    return { h: { x: l.x, y: l.y - 3, z: l.z }, eye: e, look: l, dx: (e.x - l.x) / d, dz: (e.z - l.z) / d };
  }
  const film = (s, dur, fov) => { const e2 = s.eye.clone().add(V(s.dz * 2.6, 0.7, -s.dx * 2.6)); G.cam.play({ p: [s.eye, G.calm ? s.eye : e2], l: [s.look, s.look], dur, ease: t => t, fov: fov || (G.cam.tall ? 54 : 42), focus: s.look }); };

  /* ---------- finding an aligner ---------- */
  const TYPE = o => (o.night ? 'Nightlong aligner' : 'All-Day aligner');
  G.collect = function (o) {
    const W = G.here, town = W === G.home, all = W.items.list.length, before = W.items.list.filter(q => q.found).length, after = before + 1, P = G.player;
    if (P.held) P.held.drop();
    G.scene.on('pickup'); G.hearts.full();
    W.items.take(o); G.cam.room(); G.sfx('collect'); G.audio.duck(0.3); P.ghost.kick(5); G.pulse(o.pos.x, o.pos.y, o.pos.z, 0.7);
    G.ui.card(after, all, TYPE(o), o.d.place);
    if (town && after === CS.TOTAL && G.pieces() === PIECES) return run({ dur: 1.7, done: finale });
    const back = () => { pullNow(); G.cam.shot = null; G.cam.snap(); resume(after, all); };
    run({
      dur: 4, hold: 0.7,
      marks: [[1.45, () => { const s = town ? shotOf(before, after) : shotAt(W.tower); film(s, 2.6); pullTo(before, after, s.h); }]],
      skip: () => { if (!pull.on && 1 - (town ? G.town.lean : W.lean) < after / all - 0.001) { pull.a = before; pull.b = after; pull.on = true; } back(); },
      done: back
    });
  };
  /* the last of all the aligners, wherever it was */
  function crown() {
    if (G.found() < G.outOf() || G.hats.has('crown')) return false;
    G.hats.add('crown'); G.wear('crown'); G.sfx('win'); if (G.folk) G.folk.cheer(); G.save(); G.toast('All ' + G.outOf() + ' aligners found, so you have earned a crown. Not the dental kind.'); return true;
  }
  function resume(n, all) {
    const W = G.here; G.ui.cardOff(); G.scene.off(); G.audio.duck(1); G.audio.town = W === G.home ? n : level(W); G.save();
    if (W !== G.home) {
      if (W.way && !W.way.done && n >= W.way.need) return openWay(W);
      if (crown()) return;
      if (n === all) G.toast(W.boss && !W.boss.beaten ? 'That is every aligner here. There is still ' + W.boss.name + '.' : 'That is every aligner here.');
      return;
    }
    const d = CS.WORLDS.find(q => q.need === n && q.at && !q.at.isOpen); if (d) return openDoor(d);
    if (crown()) return;
    if (n === CS.TOTAL) return G.toast(G.pieces() ? 'The town is straight. ' + (PIECES - G.pieces()) + ' more pieces of the big retainer will keep it that way.' : 'The town is straight. Now it needs the big retainer to keep it that way. Look behind the four doors.');
    const left = W.items.list.filter(o => !o.found), day = left.some(o => !o.night), night = left.some(o => o.night);
    if (!day && night && G.night < 0.5) G.toast('That was the last All-Day aligner. The rest come out after dark, so ring a bell.');
    else if (!night && day && G.night > 0.5) G.toast('That was the last Nightlong aligner. The rest open in daylight, so ring a bell.');
  }
  /* a look at something that has just opened */
  const lookAt = (s, act, text) => { const end = () => { G.scene.off(); G.toast(text); }; G.scene.on('boss'); film(s, 2.7, 50); run({ dur: 2.7, hold: 0.6, marks: [[0.55, act]], skip: () => { act(true); end(); }, done: end }); };
  function openWay(W) { lookAt(shotAt(W.way), () => W.openWay(false), W.way.text || 'The way to ' + (W.boss ? W.boss.name : 'the end') + ' is open.'); }
  function openDoor(d) { const o = d.at.o, s = Math.sin(o.yaw), c = Math.cos(o.yaw), r = G.cam.tall ? 17 : 12.5; lookAt({ eye: V(o.x + s * r + c * 3, o.y + 5, o.z + c * r - s * 3), look: V(o.x, o.y + 3, o.z), dx: s, dz: c }, () => d.at.open(false), 'A door has opened in the square. It leads to ' + d.name + '.'); }

  /* ---------- winning a piece of the big retainer ---------- */
  G.collectPiece = function (W, o, gift) {
    W.book.piece = 1; const n = G.pieces(), hat = CS.HAT_WON.find(h => h[2] === W.id); if (hat) G.hats.add(hat[0]);
    G.scene.on('pickup'); G.cam.room(); G.sfx('seat'); G.audio.duck(0.3); G.player.ghost.kick(5); const p = G.player.pos; G.pulse(p.x, p.y, p.z, 1); G.earn(20, p.x, p.y + 1, p.z);
    G.ui.card(n, PIECES, n === PIECES ? 'The last piece of the big retainer' : 'Piece of the big retainer', hat ? 'And a new hat on the stand in town: ' + hat[1].toLowerCase() : '');
    const from = gift && gift.root.position.clone(), over = V(p.x, p.y + 2.2, p.z);
    const end = () => { if (gift) gift.gone(); G.ui.cardOff(); G.scene.off(); G.audio.duck(1); G.save(); const left = W.items.list.filter(q => !q.found).length; G.toast((left ? left + (left === 1 ? ' aligner is' : ' aligners are') + ' still hidden here. ' : '') + 'The way home is open.'); W.exit = CS.wayHome(W, o, G); };
    run({ dur: 4.4, hold: 1, each: (t, dt) => { if (gift) gift.lift(from, over, ease.inOut(clamp(t / 0.7)), Math.pow(clamp((t - 3.5) / 0.9), 2), dt); }, skip: end, done: end });
  };
  /* a way home from the boss's arena, so nobody has to walk back */
  CS.wayHome = (W, o) => {
    if (W.exit) return W.exit; const a = o.home || [o.x, o.z - o.r * 0.55, 0], y = CS.col.floor(a[0], a[1], o.y + 1).y;
    const d = CS.makeDoor(W, { x: a[0], z: a[1], y, yaw: a[2] || 0, name: 'Crooked Town', frame: '#0092FF', trim: '#FFFFFF', art: CS.townArt, go: () => G.travel('town') }, G); d.open(true); W.doors.push(d); return d;
  };

  /* ---------- the big retainer: each piece hangs over its quarter of the street until all four can come down ---------- */
  const big = []; const HANG = 19;
  function hang(now) {
    CS.WORLDS.forEach(d => {
      const have = book(d.id).piece; let m = big[d.piece];
      if (!m) { m = big[d.piece] = new THREE.Mesh(CS.pieceGeo(d.piece), CS.clearMat({ alpha: 0.16, edge: 0.75, tint: '#BFE9FF' })); m.renderOrder = 6; m.frustumCulled = false; m.position.y = HANG; m.material.uniforms.uFade.value = 0; G.home.root.add(m); }
      m.on = !!have && !G.down; if (now && !m.on) m.material.uniforms.uFade.value = 0;
    });
  }
  function hangStep(dt) {
    if (G.state === 'finale' || G.state === 'end') return;
    big.forEach((m, i) => { const u = m.material.uniforms.uFade; u.value = CS.damp(u.value, m.on ? 1 : 0, 1.6, dt); m.visible = u.value > 0.01; m.position.y = HANG + Math.sin(G.clock * 0.8 + i * 1.3) * 0.7 + (1 - u.value) * 10; });
  }

  /* ---------- the ending: the last houses click in, the four pieces come down over the street, and the town smiles ---------- */
  const seatAt = 7.1;
  function finale() {
    const tall = G.cam.tall, T = G.town, late = T.lean < 0.001;
    G.scene.on('finale'); G.ui.cardOff(); G.audio.duck(0.25); G.ended = true; hang();
    big.forEach(m => { m.visible = true; m.material.uniforms.uFade.value = 1; m.from = m.position.y; });
    if (G.night > 0.5 && !G.turning) { G.turning = true; Object.assign(turn, { a: G.night, b: 0, t: 0, dur: 5 }); }
    const m = tall ? 1.42 : 1, wide = V(0, 5, 14);
    G.cam.play({ p: [V(-13, 17 * m, 76 * m), V(9, 21 * m, 80 * m)], l: [V(0, 9, 26), V(0, 9, 24)], dur: 4.4, ease: t => t, focus: wide, span: 80 });
    if (!late) pullTo(CS.TOTAL - 1, CS.TOTAL, null);
    const hop = T.houses.map(() => 0), land = i => seatAt - 0.66 + i * 0.22;
    const marks = [
      [1.9, () => T.houses.forEach((h, i) => { hop[i] = 1.9 + i * 0.1; })],
      [4.4, () => { G.cam.play({ p: [V(26 * m, 58 * m, 74 * m), V(14 * m, 64 * m, 78 * m)], l: [V(0, 10, 6), V(0, 5, 4)], dur: 3.8, ease: t => t, focus: V(0, 3, 4), span: 92 }); }],
      ...[0, 1, 2].map(i => [land(i), () => { G.sfx('click', 4 + i * 3); G.shake(0.35); }]),
      [seatAt, () => { G.sfx('seat'); G.shake(1); G.pulse(0, 3, 6, 1.3); T.houses.forEach((h, i) => { hop[i] = seatAt; }); G.folk.cheer(); G.audio.town = CS.TOTAL; }],
      [8.2, () => { G.audio.duck(1); G.cam.play({ p: [G.cam.cam.position.clone(), V(0, (tall ? 176 : 124), (tall ? 44 : 36))], l: [V(0, 5, 4), V(0, 3, tall ? 14 : 2)], dur: 4.2, focus: V(0, 3, 2), span: 100 }); }]
    ];
    let note = 0;
    run({
      dur: 12.6, hold: 1.2, marks,
      each: t => {
        T.houses.forEach((h, i) => { if (!hop[i]) return; const k = (t - hop[i]) / 0.42; h.tilt.position.y = k > 0 && k < 1 ? Math.sin(k * Math.PI) * 0.9 : 0; h.tilt.updateMatrixWorld(true); });
        while (note < 14 && hop[note] && t >= 1.9 + note * 0.1) { G.audio.sfx('mint', Math.min(10, 1 + Math.floor(note * 0.72))); note++; }
        big.forEach((q, i) => {
          const at = land(i), k = ease.inOut(clamp((t - 4.4 - i * 0.22) / (at - 4.4 - i * 0.22)));
          q.position.y = lerp(q.from, 0, k) - (t > at ? Math.sin(clamp((t - at) / 0.3) * Math.PI) * 0.35 : 0);
          q.material.uniforms.uGlow.value = 0.55 * smooth(seatAt - 0.05, seatAt, t) * (1 - smooth(seatAt, seatAt + 1.6, t)) + 0.05;
        });
      },
      skip: ending, done: ending
    });
  }
  function ending() {
    pullNow(); setNight(0); G.turning = false; mode('end'); G.audio.duck(1); G.audio.town = CS.TOTAL; G.down = true;
    G.town.houses.forEach(h => { h.tilt.position.y = 0; h.tilt.updateMatrixWorld(true); G.town.pose(h, 1); });
    big.forEach(m => { m.visible = true; m.position.y = 0; m.material.uniforms.uFade.value = 1; m.material.uniforms.uGlow.value = 0.05; });
    const best = Math.min(CS.store.get('best2', 1e9), Math.max(1, Math.floor(G.time))); CS.store.set('best2', best);
    G.save(); G.ui.end(best); G.view = 'end'; G.cam.shot = null;
  }
  G.roam = function () {
    G.ui.endOff(); G.view = null; big.forEach(m => { m.visible = false; m.on = false; m.material.uniforms.uFade.value = 0; }); G.cam.shift(0, 0, true);
    G.scene.off(); G.audio.duck(1); const left = G.outOf() - G.found();
    if (crown()) return;
    G.toast(left ? 'The island is yours. ' + left + (left === 1 ? ' aligner is' : ' aligners are') + ' still out there.' : 'The island is yours. There may still be mints about.');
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
    { when: () => G.found() > 0 || G.time > 60, done: () => did.sense, keys: 'Press ' + K('E') + ' to sense the nearest aligner.', thumbs: 'Tap Sense to find the nearest aligner.' },
    { when: () => G.found() > 1 || G.here !== G.home, done: () => did.dash, keys: 'Press ' + K('F') + ' to dash. It knocks enemies out.', thumbs: 'Tap Dash to charge forward. It knocks enemies out.' },
    { when: () => (G.found() > 2 || G.here !== G.home) && did.dash, done: () => did.slam, keys: 'Jump, then press ' + K('E') + ' in the air to slam down.', thumbs: 'Jump, then tap Slam in the air.' }
  ];
  let shownFor = 0, lesson = -1; G.reteach = () => { lesson = -2; };
  function teach(dt) {
    const i = G.boss ? -1 : LESSONS.findIndex(l => !l.over && l.when() && !l.done());
    if (i !== lesson) { lesson = i; shownFor = 0; G.ui.lesson(i < 0 ? '' : G.ui.touch ? LESSONS[i].thumbs : LESSONS[i].keys); }
    if (i >= 0 && (shownFor += dt) > 26) LESSONS[i].over = true;
  }

  /* ---------- one frame of the game ---------- */
  G.control = () => G.input.read(G.cam.yaw);       // the play-test script replaces this
  const NONE = { x: 0, z: 0, jump: false, hold: false, dash: false, use: false };
  const STEP = 1 / 90;
  function findUse() {
    const p = G.player.pos; let best = null, bd = 1e9;
    for (const u of G.here.uses) { const d = Math.hypot(p.x - u.x, p.z - u.z); if (d < u.r && d < bd && Math.abs(p.y - u.y) < 3 && u.ready()) { best = u; bd = d; } }
    return best;
  }
  const HUM = ['sea', 'falls', 'fizz', 'boil', 'hum', 'tick'];
  G.step = function (dt) {
    G.input.poll(dt);
    if (G.paused) return;
    const P = G.player, play = G.state === 'play', W = G.here;
    G.clock += dt; CS.uni.uTime.value = G.clock; senseWait -= dt;
    /* a level has a place, rules and a view of its own */
    const run = () => { G.fx.update(dt); G.lens.update(dt); G.ui.update(dt); };
    if (G.arcade.on) { G.arcade.step(dt); tripStep(dt); return run(); }
    if (W === G.home) turnStep(dt); W.move(dt, G.clock); P.carry(dt);
    let inp = NONE;
    if (play) {
      G.time += dt; inp = G.control(dt); G.near = P.grounded && P.sink <= 0 && !G.boss ? findUse() : null; if (G.boss && P.grounded) { const u = findUse(); if (u && u.fight) G.near = u; }
      if (inp.use) { if (G.near) G.near.act(); else if (P.canSlam()) P.slam(); else if (P.held) P.held.drop(); else if (!G.boss && P.grounded) sense(); }
      const f = G.folk.talking; P.face = f ? Math.atan2(f.x - P.pos.x, f.z - P.pos.z) : null;
      const x = P.pos.x, z = P.pos.z;
      for (let left = dt, first = true; left > 1e-6 && G.state === 'play'; first = false) { const s = Math.min(STEP, left); P.update(s, first ? inp : Object.assign({}, inp, { jump: false, dash: false })); left -= s; }
      walked += Math.min(1, Math.hypot(P.pos.x - x, P.pos.z - z)); teach(dt); G.hearts.update(dt); if (!show && !trip) G.shop.update(dt);
    } else if (G.state === 'pickup' || G.state === 'prize') for (let left = dt; left > 1e-6; left -= STEP) P.update(Math.min(STEP, left), NONE);
    G.shop.lift(dt); sceneStep(dt); pullStep(dt); tripStep(dt); if (G.arcade.on) { G.arcade.step(dt); return run(); }
    const now = G.here; now.live(dt, G.clock); now.fires.update(dt); now.emit.update(); G.purseBits.update(dt, G.clock); if (now === G.home) hangStep(dt);
    if (G.view) { const fov = VIEW[G.view](); G.cam.fix(eye, aim, fov); } else G.cam.update(dt);
    CS.uni.uWho.value.set(P.pos.x, P.pos.y, P.pos.z, G.view ? 0 : 1); if (now === G.home) CS.uni.uSkyAir.value.set(0.2 * (1 - G.night), lerp(0.62, 0.3, G.night), 0, 0.7); else if (now.sea > -50) CS.uni.uSkyAir.value.z = now.sea;
    P.pose(dt, inp, G.cam.cam); G.fx.update(dt); G.lens.update(dt);

    const w = G.world, s = G.cam.shot, c = G.cam.cam.position;
    if (G.view) { w.focus.set(0, 3, 6); w.span = 100; }
    else if (s && s.focus) { w.focus.copy(s.focus); w.span = s.span || 46; }
    else { const dx = P.pos.x - c.x, dz = P.pos.z - c.z, l = Math.hypot(dx, dz) || 1; w.focus.set(P.pos.x + (dx / l) * 15, P.pos.y, P.pos.z + (dz / l) * 15); w.span = 46; }
    w.update(dt, G.cam.cam);

    const near = (q, r) => smooth(r, r * 0.25, Math.hypot(P.pos.x - q.x, P.pos.z - q.z)), town = now === G.home, up = G.places.snore, hum = now.def.hum || {};
    for (const n of HUM) { const v = hum[n]; G.audio.loop(n, typeof v === 'function' ? v(near, G) : v || 0); }
    G.audio.loop('fire', play ? now.fires.loud * 0.6 : 0);
    if (town) G.audio.loop('falls', play ? near(G.places.falls, 34) * 0.5 : 0); G.audio.loop('snore', town && up.on && play ? near(up, 26) * 0.5 : 0);
    G.audio.loop('wind', play && (P.gliding || P.lifted) ? 0.4 : 0); G.audio.loop('zip', play && P.zip ? 0.7 : 0);
    G.ui.update(dt);
  };
  G.draw = () => { G.lens.draw(G.sceneRoot, G.cam.cam); if (G.show) G.show.draw(); };

  /* ---------- buttons ---------- */
  let shut = null, from = null;                 // from: the button on the title that opened the panel
  /* the shop and the cards that belong to it. The game stands still while one is open. fn: what Escape does, instead of only closing it */
  G.showPanel = (name, fn) => {
    if (G.paused && !G.panel) G.ui.menu(false); if (!G.panel) from = G.state === 'title' ? document.activeElement : null;
    G.panel = name; shut = fn || null; G.input.release(); if (G.state !== 'title') G.paused = true; G.audio.duck(0.35); G.ui.panel(name); if (document.pointerLockElement) document.exitPointerLock();
  };
  G.hidePanel = () => { if (!G.panel) return; if (G.panel === 'corner') G.shop.shut(); G.panel = shut = null; G.paused = false; G.ui.panel(null); G.audio.duck(1); G.input.release(); if (document.activeElement) document.activeElement.blur(); if (from && from !== document.body) from.focus({ preventScroll: true }); from = null; };
  G.togglePause = function () {
    if (G.panel) return shut ? shut() : G.hidePanel();
    if (G.state === 'prize') return G.shop.putAway();
    if (!G.paused && G.state !== 'play' && G.state !== 'level') return;
    G.paused = !G.paused; G.input.release(); G.ui.menu(G.paused); G.audio.duck(G.paused ? 0.35 : 1);
    if (G.paused) { G.save(); if (document.pointerLockElement) document.exitPointerLock(); } else if (document.activeElement) document.activeElement.blur();
  };
  G.goHome = () => { if (G.here === G.home) return; const B = G.boss; if (G.paused) G.togglePause(); if (B) B.leave(); G.travel('town'); };
  G.toggleSound = () => { G.audio.start(); G.audio.set(!G.audio.on); G.ui.sound(); };
  G.hasSave = () => !!CS.store.get('save', null);
  G.restart = () => { CS.store.del('save'); G.leaving = true; location.reload(); };
  G.begin = function () {
    if (G.state !== 'title') return;
    G.audio.start(); G.audio.town = G.count(); G.view = null; mode('play');
    if (document.activeElement) document.activeElement.blur();
    G.cam.behind(G.player.yaw); G.cam.shift(0, 0); if (!G.calm) G.cam.glideBack(2.6);
    /* everything was already done, so go straight to the ending */
    if (G.count() === CS.TOTAL && G.pieces() === PIECES && !G.ended) finale();
    else if (G.shopNews) G.toast('The shop has opened in the square, and ' + (G.shopNews === 1 ? 'one of its products is' : G.shopNews + ' of its products are') + ' already back in the window.');
    else if (G.fromOld) G.toast(G.count() === CS.TOTAL ? 'There is more to do now. Four doors have opened in the square.' : 'There are doors in the square now. Each one leads to another world.');
  };

  /* into the town without stopping at the title: a level was started from there, and what it won is handed over in front of the shop */
  G.join = () => { const d = G.shop.door; G.view = null; G.audio.town = G.count(); G.player.place(d.x, d.z, d.yaw + Math.PI); G.player.ghost.root.visible = true; G.cam.behind(d.yaw + Math.PI); G.cam.shift(0, 0, true); G.shopNews = 0; };

  /* ---------- drop the picture quality a little at a time if the device can't keep up. Each step is [sharpness, effects] ---------- */
  const care = { ms: [], sum: 0, level: 0, levels: [], tick: 0 };
  function watch(ms) {
    if (ms > 1500 || G.paused || document.hidden || trip) { care.ms = []; care.sum = 0; return; }
    care.ms.push(ms); care.sum += ms;
    if (care.sum < 1300 || care.ms.length < 4) return;
    /* the middle frame time, so one hiccup doesn't count */
    const mid = care.ms.sort((a, b) => a - b)[care.ms.length >> 1], last = care.levels.length - 1; care.ms = []; care.sum = 0;
    if (mid > 22 && care.level < last) { care.level = Math.min(last, care.level + (mid > 50 ? 2 : 1)); const [d, fx] = care.levels[care.level]; G.renderer.setPixelRatio(d); G.lens.set(fx); size(); }
  }
  /* and shadows are redrawn less often */
  const shade = () => { G.renderer.shadowMap.autoUpdate = care.tick++ % Math.max(1, care.level) === 0; };
  function size() {
    const w = innerWidth, h = innerHeight; G.renderer.setSize(w, h, false); G.lens.size(); G.cam.resize(w, h);
  }

  /* ---------- the town, set up the way every other place is ---------- */
  function buildTown(quality) {
    const H = (G.home = CS.makePlace({ id: 'town', name: 'Crooked Town', keys: null, song: 'town', sea: 0, hum: { sea: 0.5 }, pal: { a: '#FF9FA6', b: '#FFFFFF', c: '#CF4C63', d: '#0D1440' } }));
    H.heightAt = CS.heightAt; H.slopeAt = CS.slopeAt; H.mat = CS.mat({ see: 1 }); G.here = H; CS.col.use(H.cols); G.sceneRoot.add(H.root);
    return [
      () => { G.world = H.air = CS.buildWorld(H.root, quality); G.sceneRoot.fog = H.root.fog; },
      () => { G.town = CS.buildTown(H.root, DOORS.concat([STAND, CAMP, CS.SHOP_AT])); },
      () => { CS.makeEnv(G.renderer); G.player = CS.makePlayer(G.sceneRoot, G); G.hearts = CS.makeHearts(G); G.fx = CS.makeFx(G.sceneRoot, G.town, G); G.purseBits = CS.makePurse(G.sceneRoot, G); H.foes = G.foes = CS.makeFoes(H, G); },
      () => { G.places = CS.buildPlaces(H.root, G.town, G); H.uses.push(...G.places.uses); H.lifts.push(G.places.snore); },
      () => {
        H.items = G.items = CS.buildItems(H.root, { keys: CS.ITEM_KEYS, specs: G.places.items, icons: G.places.icons }, G);
        H.K = CS.makeKit(H, G, G.quality); CS.ballGame(H, G); CS.ringGlide(H, G); CS.streetRun(H, G); CS.townBits(H, G); CS.townGrowth(H, G); CS.campfire(H, G, { x: CAMP[0], z: CAMP[1], seats: [[2.55, 2.5], [0.95, 2.55]] });
        H.K.person({ hat: 'cap', x: CAMP[0] - 2.6, z: CAMP[1] - 1.7, yaw: 1, say: [[() => G.night > 0.5, 'Stoke it until it burns blue. Everybody looks good in blue.'], [() => true, 'Hot air goes up. So does anyone who glides over it.']] }); H.K.finish();
        H.folk = G.folk = CS.makeFolk(H.root, CS.townCast(G.town, G.places, G).concat(H.cast), G, { lean: () => G.town.lean, face: CS.PLACES.square }); H.mints = G.mints = CS.townMints(H.root, G.town, G.places, G); CS.townFoes(H, G);
        CS.WORLDS.forEach((d, i) => {
          const [x, z] = DOORS[i], yaw = Math.atan2(-x, 50 - z);
          d.at = CS.makeDoor(H, Object.assign({ x, z, y: CS.heightAt(x, z), yaw, name: d.name, go: () => G.travel(d.id), need: () => Math.max(1, d.need - G.count()) }, d.door), G);
        });
        CS.hatStand(H, STAND[0], STAND[1], G); CS.makeShow(G); CS.makeShop(H, G); G.arcade = CS.makeArcade(G); CS.harden(H, G);
        H.move = (dt, t) => { G.places.update(dt, t); for (const f of H.parts) f(dt, t); };
        H.live = (dt, t) => { H.items.update(dt); H.mints.update(dt, t); H.foes.update(dt); H.folk.update(dt); };
      }
    ];
  }
  const doorsNow = () => { CS.WORLDS.forEach(d => { if (G.count() >= d.need) d.at.open(true); }); hang(true); };

  /* ---------- start ---------- */
  async function boot() {
    const ui = (G.ui = CS.makeUI(G)), rest = () => new Promise(r => setTimeout(r, 16));
    let R;
    try { R = G.renderer = new THREE.WebGLRenderer({ canvas: ui.view, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { return ui.fail('Crooked Town needs WebGL, and it is switched off or missing in this browser. Try another browser.'); }
    const small = ui.touch || Math.min(innerWidth, innerHeight) < 560, fine = !small && R.capabilities.maxTextureSize >= 4096;
    const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2); const want = new URLSearchParams(location.search).get('fx'), most = want === null ? (small ? 1 : 2) : clamp(parseInt(want, 10) || 0, 0, 2);
    const sharp = [dpr, 1.4, 1.1, 0.85, 0.7, 0.5].filter((v, i) => !i || v < dpr), plain = Math.max(0, sharp.findIndex(v => v <= 1.1)); care.levels = sharp.flatMap((v, i) => (i < plain ? [[v, most]] : i === plain && most ? [[v, most], [v, 0]] : [[v, 0]]));
    R.setPixelRatio(dpr); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    G.quality = fine ? { ground: 2048, shadow: 2048 } : { ground: 1024, shadow: 1024 };
    G.lens = CS.makeLens(R, G, { level: most, small });
    G.audio = CS.makeAudio(); G.cam = CS.makeCamera(G); G.camera = G.cam.cam; G.input = CS.makeInput(ui.view, G);
    const S = (G.sceneRoot = new THREE.Scene()); S.add(G.lens.mark);
    await Promise.race([document.fonts ? document.fonts.load('600 58px Outfit').catch(() => 0) : 0, new Promise(r => setTimeout(r, 2500))]);

    const jobs = [
      () => CS.bakeTerrain(), () => jobs.splice(2, 0, ...buildTown(fine ? { ground: 4096, shadow: 2048 } : { ground: 2048, shadow: 1024 })),
      () => { ui.bakeMap(G.home); size(); G.player.place(G.start.x, G.start.z, Math.PI); G.cam.behind(Math.PI); setNight(0); hang(); },
      () => { R.compile(S, G.cam.cam); G.view = 'title'; G.step(0.016); G.draw(); }
    ];
    for (let i = 0; i < jobs.length; i++) { jobs[i](); ui.loading((i + 1) / jobs.length); await rest(); }

    const save = tidy(CS.store.get('save', null));
    if (save) { restore(save); G.fromOld = save.old && save.found.length > 0; }
    doorsNow(); { const n = G.shop.settle(); if (save) G.shopNews = n; } ui.title(save); ui.wire();
    G.state = 'title'; ui.state('title');

    addEventListener('resize', size);
    document.addEventListener('visibilitychange', () => { if (G.leaving) return; if (document.hidden) { if ((G.state === 'play' || G.state === 'level') && !G.paused) G.togglePause(); G.audio.pause(true); } else G.audio.pause(false); });
    addEventListener('pagehide', () => { if (!G.leaving && (G.state === 'play' || G.state === 'level')) G.save(); });

    /* ?world=candy in the address goes straight to a world, for testing */
    const ask = new URLSearchParams(location.search), jump = ask.get('world'), run = ask.get('level') || ask.get('maze'); if (jump && CS.worldOf(jump)) { G.begin(); G.travel(jump); }
    /* and ?level=3 to a level */
    else if (run !== null) G.arcade.start(clamp((parseInt(run, 10) || G.shop.next() + 1) - 1, 0, CS.SHOP.products.length - 1));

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
