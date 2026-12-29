/* The nine levels. Each one is a different small game, level1.js to level9.js, in the order of the products in codes.js.
   This is the part they share: going in and out, three lives, points, the box at the top, a view that fits every screen, and
   what happens at the end. A won level always ends in the main game, where corner.js hands over the product and its code.

   A level is CS.LEVELS[i] = { name, tip, keys, thumbs, song, look, build(K) }. K is the box of tools below. build gives back:
     view: { box: [half width, half depth, lowest, highest], pitch, turn: true turns the board on tall screens }  or  eye(dt, eye, aim, now)
     reset(full): the start of a try. full: with all lives back   step(dt, q): the game itself, q is the input   draw(dt, q): what is seen, every frame
     say(): { text, k }: what is left to do, and how far along you are   lost(): one sentence for when the lives are gone
     and if wanted: hot(): { text, k } in place of that   begin(q): true when you set off   you: { x, z }   single, stick: how touch works */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, ease, TAU } = CS;
  const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), LIVES = 3;
  CS.LEVELS = [];

  CS.SONGS.run = { bpm: 138, swing: 0.08, lead: 'pluck', chords: 'Dm Dm Bb C Dm Dm Bb A F C Dm Bb Gm A Dm Dm', tune: `74 0 77 74 81 0 77 74 | 74 0 77 74 82 0 81 77 | 77 0 82 77 86 0 82 77 | 79 0 76 72 76 79 84 0
      | 74 0 77 74 81 0 77 74 | 86 0 84 81 77 0 81 77 | 82 0 77 74 77 82 86 0 | 81 0 76 73 76 0 0 0
      | 81 81 0 77 0 81 84 0 | 79 79 0 76 0 79 84 0 | 77 77 0 74 0 77 81 0 | 77 0 74 0 70 0 0 0
      | 79 0 82 79 86 0 82 79 | 81 0 85 81 88 0 85 81 | 86 0 81 77 74 0 77 81 | 86 0 0 0 0 0 0 0`.trim().split('|').map(b => b.trim().split(/\s+/).map(Number)) };
  { const q = CS.SONGS.run; q.list = q.chords.split(' '); q.step = 60 / q.bpm / 2; }

  /* what stains teeth: a cup of coffee, a berry, a drop of sauce. About a metre across, standing on the floor */
  const P = CS.paint, put = CS.put;
  CS.mess = {
    cup(color) {
      const c = color || '#FFD23F', body = CS.spin([[0.02, 0.05], [0.3, 0], [0.42, 0.06], [0.5, 0.42], [0.52, 0.8], [0.47, 0.84], [0.43, 0.78], [0.41, 0.66]], 26);
      return CS.merge([CS.tone(body, CS.shade(c, -0.22), c), P(new THREE.CylinderGeometry(0.44, 0.44, 0.04, 26).translate(0, 0.68, 0), (x, y, z) => CS.mix('#A8683A', '#5E3218', smooth(0.42, 0.24, Math.hypot(x, z)))), CS.tone(put(new THREE.TorusGeometry(0.21, 0.075, 9, 18), 0.6, 0.44, 0), CS.shade(c, -0.22), c)]);
    },
    berry(a, b) { const out = [], n = 15; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, y = 1 - 2 * k, r = Math.sqrt(1 - y * y), t = i * 2.39996; out.push(CS.tone(new THREE.SphereGeometry(0.215, 12, 9), a || '#7A2FC4', b || '#C58BFF').translate(Math.cos(t) * r * 0.33, 0.52 + y * 0.35, Math.sin(t) * r * 0.33)); } for (let i = 0; i < 5; i++) out.push(P(new THREE.ConeGeometry(0.1, 0.36, 5).translate(0, 0.17, 0).rotateX(1.2).rotateY((i / 5) * TAU).translate(0, 0.99, 0), '#39C98A')); return CS.merge(out); },
    drop(a, b) { return CS.tone(CS.spin([[0.02, 0], [0.26, 0.03], [0.44, 0.2], [0.47, 0.4], [0.36, 0.66], [0.17, 0.93], [0.06, 1.14], [0.01, 1.22]], 20), a || '#F08A1C', b || '#FFC98A'); },
    /* a drip that falls, pointing the way it goes, +z */
    drip() { return P(CS.spin([[0.01, -0.34], [0.15, -0.28], [0.2, -0.13], [0.14, 0.12], [0.05, 0.34], [0.01, 0.42]], 12).rotateX(-Math.PI / 2), '#FFFFFF'); }
  };

  CS.makeArcade = function (G) {
    const S = CS.SHOP, A = (G.arcade = { on: false, i: 0, at: '', t: 0, lives: LIVES, score: 0, misses: 0, safe: 0, stop: 0, pilot: null });
    const NONE = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4(), eul = new THREE.Euler(), quat = new THREE.Quaternion(), at3 = V(), size = V(), side = V();
    let L = null, air = null, kept = null;                      // the level, its light, and what to put back afterwards

    /* ---------- what a level is built with ---------- */
    function kit(D, root) {
      const mat = CS.mat(), day = !D.look.dark, K = { G, A, D, root, V, mat, day, rnd: CS.rng(11), extra: [], sfx: G.sfx, shake: G.shake, tall: innerWidth / innerHeight < 0.86 };
      K.add = (geo, m, cast, receive) => { const o = CS.mesh(geo, m || mat, cast, receive); root.add(o); return o; };
      /* many of one thing. put(which, x, y, z, size, turned, height, rx, rz) places one, hide(which) takes it away */
      K.many = (geo, n, m, cast, receive) => {
        const o = CS.instances(geo, m || mat, Array.from({ length: n }, () => ({ m: NONE })), cast, receive === true); root.add(o);
        o.put = (i, x, y, z, s, ry, sy, rx, rz) => { if (s === undefined) s = 1; o.setMatrixAt(i, m4.compose(at3.set(x, y, z), quat.setFromEuler(eul.set(rx || 0, ry || 0, rz || 0)), size.set(s, sy === undefined ? s : sy, s))); o.instanceMatrix.needsUpdate = true; };
        o.hide = i => { o.setMatrixAt(i, NONE); o.instanceMatrix.needsUpdate = true; }; o.tint = (i, c) => { o.setColorAt(i, CS.color(c)); o.instanceColor.needsUpdate = true; }; return o;
      };
      /* a wide floor that fades into the distance */
      K.table = (y, R) => { const near = CS.color(D.look.table).clone(), far = CS.shade(D.look.table, day ? -0.2 : -0.45); return K.add(CS.paint(new THREE.RingGeometry(0.1, 170, 72, 40).rotateX(-Math.PI / 2).translate(0, y, 0), (x, _, z) => CS.mix(near, far, smooth(R * 0.7, R * 2.3, Math.hypot(x, z)))), mat, false, true); };
      /* a flat board to play on, w wide and h deep. colors: [middle, edge]. draw(g, px): anything printed on it, in metres from the middle */
      K.board = (w, h, colors, rim, draw) => {
        K.add(CS.tone(CS.roundBox(w + 1.7, 1.5, h + 1.7, 0.7, 4).translate(0, -0.79, 0), CS.shade(rim, day ? -0.2 : -0.5), rim));
        const px = 1024 / Math.max(w, h), c = CS.canvas(Math.round(w * px), Math.round(h * px)), g = c.getContext('2d'), f = g.createRadialGradient(c.width / 2, c.height / 2, 0, c.width / 2, c.height / 2, Math.hypot(c.width, c.height) * 0.52);
        f.addColorStop(0, colors[0]); f.addColorStop(1, colors[1]); g.fillStyle = f; g.fillRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height / 2); g.scale(px, px); if (draw) draw(g, px);
        const m = K.add(CS.paint(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2).translate(0, 0.005, 0), '#FFFFFF'), CS.mat({ vertexColors: false, map: CS.texture(c) }), false, true); return m;
      };
      /* a piece of the product, see goods.js. long: its longest side in metres */
      K.good = (name, long, color) => { const g = CS.goodPart(name, color), o = new THREE.Group(); g.scale.setScalar(long); o.add(g); o.low = g.low * long; o.high = g.high * long; root.add(o); return o; };
      K.whole = r => { const g = CS.makeGood(A.i), o = new THREE.Group(); g.scale.setScalar(r); o.add(g); o.low = g.low * r; root.add(o); return o; };
      /* a soft round glow. flat: lying on the floor, else it faces the camera */
      K.glow = (color, w, flat, plain) => {
        if (!K.halo) { const c = CS.canvas(128, 128), x = c.getContext('2d'), a = x.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, 'rgba(255,255,255,.9)'); a.addColorStop(0.35, 'rgba(255,255,255,.36)'); a.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = a; x.fillRect(0, 0, 128, 128); K.halo = CS.texture(c); }
        const o = { map: K.halo, color: CS.color(color).clone(), transparent: true, depthWrite: false, fog: false, blending: plain ? THREE.NormalBlending : THREE.AdditiveBlending }, m = flat ? new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(o)) : new THREE.Sprite(new THREE.SpriteMaterial(o)); m.scale.set(w, w, w); root.add(m); return m;
      };
      K.ghost = o => { const g = CS.makeGhost(Object.assign({ pack: true, glow: day ? 0.3 : 0.6 }, o)), lean = new THREE.Group(); if (G.hat) g.wear(G.hat); lean.add(g.root); root.add(lean); K.you = { g, lean, yaw: 0, turn: 0 }; return K.you; };
      /* where you are and how you look. o: { x, y, z, yaw, speed, scale, lean: how far you lean back so your smile is seen from above, pitch, roll, stretch, happy } */
      K.pose = (dt, o) => {
        const u = K.you, won = A.at === 'clear', hit = A.at === 'caught' && A.t > 0, was = u.yaw, v = o.speed || 0; u.yaw = CS.dampAng(u.yaw, won ? fit.yaw : o.yaw || 0, 15, dt); u.turn = damp(u.turn, clamp(CS.angDiff(was, u.yaw) / Math.max(dt, 1e-3), -9, 9), 10, dt);
        u.lean.position.set(o.x, o.y || 0, o.z); u.lean.quaternion.setFromAxisAngle(side.set(Math.cos(fit.yaw), 0, -Math.sin(fit.yaw)), o.lean === undefined ? -0.36 : o.lean); u.g.root.rotation.y = u.yaw + (won && !G.calm ? ease.inOut(clamp(A.t / 0.9)) * TAU : 0);
        u.g.update(dt, { pitch: o.pitch === undefined ? (v > 1 ? 0.2 : 0) : o.pitch, roll: o.roll === undefined ? clamp(-u.turn * 0.05, -0.34, 0.34) : o.roll, dragX: o.dragX || 0, dragZ: -Math.min(0.5, v * 0.034), stretch: won ? Math.abs(Math.sin(A.t * 7)) * 0.1 : o.stretch || 0 });
        const m = u.g.smile; if (hit) { m[0] = 0.6; m[1] = 0.55; } else if (won) { m[0] = 1.12; m[1] = 1.25; } else { m[0] = 1; m[1] = o.happy ? 1.2 : 1; }
        u.g.pack.open(won ? clamp(A.t) * 0.8 : 0); const z = hit ? smooth(1.05, 0.35, A.t) : 1; u.g.root.scale.setScalar((o.scale || 0.94) * Math.max(0.001, z)); u.g.root.visible = z > 0.01 && !(A.safe > 0 && A.at === 'run' && Math.sin(A.safe * 40) > 0.4);
      };
      K.puff = (x, y, z, o) => G.fx.puff(x, y, z, o); K.burst = (x, y, z, c, n) => { G.fx.puff(x, y, z, { n: n || 14, v: 5.5, up: 4.5, s: 0.28, life: 0.65, c, fall: 14 }); G.fx.puff(x, y, z, { n: 7, v: 2.6, up: 1.6, s: 0.36, life: 0.5, c: '#FFFFFF' }); };
      /* points. With a place, the number floats up from there */
      K.score = (n, x, y, z) => { A.score += n; if (x !== undefined) K.write(String(n), x, y, z); };
      K.write = (text, x, y, z, high) => { const w = words[text] || (words[text] = CS.words(text, { size: 120, weight: 800, color: '#FFFFFF' })), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: w.map, transparent: true, depthTest: false, fog: false })); s.renderOrder = 20; s.position.set(x, y, z); root.add(s); K.extra.push({ t: 0, s, y, h: high || 1.7, w: (w.w / w.h) * (high || 1.7) }); };
      /* where the pointer is on the board, at height y. null until there is one */
      K.point = y => { const p = G.input.ptr; if (!p.seen) return null; ndc.set((p.x / innerWidth) * 2 - 1, 1 - (p.y / innerHeight) * 2); ray.setFromCamera(ndc, G.cam.cam); const r = ray.ray, t = ((y || 0) - r.origin.y) / r.direction.y; return t > 0 && t < 900 ? r.at(t, spot) : null; };
      /* how many metres of the board one pixel is, and something you push from side to side: with the keys, by moving the mouse, or by dragging anywhere */
      K.px = () => { const c = G.cam.cam; return (2 * c.position.distanceTo(aim) * Math.tan((c.fov * Math.PI) / 360)) / innerHeight; };
      K.slide = (q, x, dt, v, lo, hi) => { let to = x; if (q.x) to = x + q.x * v * dt; else if (q.ptr.on && q.ptr.mouse) { const w = K.point(0); if (w) to = x + clamp(w.x - x, -v * 1.7 * dt, v * 1.7 * dt); } else if (q.dx) to = x + q.dx * K.px() * 1.4; return clamp(to, lo, hi); };
      /* everything slows down a little after a few lost games, so nobody is stuck for good */
      K.pace = () => 1 - 0.05 * Math.min(4, A.misses);
      /* a life lost. soft: play goes on, and nothing can touch you for a moment */
      K.lose = soft => {
        if (A.at !== 'run' || A.safe > 0) return false; A.lives--; G.sfx('hurt'); G.sfx('splat'); G.shake(0.7); K.you.g.kick(-5);
        if (soft && A.lives > 0) { A.safe = 2.2; return true; } A.at = 'caught'; A.t = 0; G.audio.duck(0.3); return true;
      };
      K.win = () => { if (A.at !== 'run') return; A.at = 'clear'; A.t = 0; A.score += A.lives * 500; G.sfx('win'); G.audio.duck(0.4); K.you.g.kick(5); const p = K.you.lean.position; G.pulse(p.x, p.y, p.z, 1); if (L.won) L.won(); };
      return K;
    }
    const words = {}, ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), spot = V();
    const lamp = D => { const day = !D.look.dark, l = D.look; return Object.assign({ top: l.table, mid: l.table, low: l.table, fog: l.fog || [280, 760], rim: day ? '#FFFFFF' : '#9FC4FF', stars: 0, disc: 0, sun: Object.assign({ color: day ? '#FFF4E2' : '#E6EAFF', power: day ? 2.1 : 1.75, yaw: 0.55, pitch: 0.96 }, l.sun), hemi: Object.assign({ sky: day ? '#EAF4FF' : '#B4C2FF', ground: day ? '#FFE3E0' : '#7A6FD0', power: day ? 2.05 : 2.05 }, l.hemi) }, l.sky); };
    function build(i) {
      const D = CS.LEVELS[i], root = new THREE.Group(); air = CS.makeAir(root, G.sceneRoot, lamp(D), G.quality); air.sky.visible = !!D.look.sky; A.i = i; const K = kit(D, root), l = Object.assign({ single: false, stick: false, you: { x: 0, z: 0 } }, D.build(K)); return Object.assign(l, { i, D, K, root });
    }
    /* the products are shared by the whole game, so they stay */
    function drop(l) { l.root.traverse(o => { if (o.userData.keep) return; if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); const u = o.material.uniforms; if (u) for (const k of ['uMoon', 'map']) if (u[k] && u[k].value) u[k].value.dispose(); o.material.dispose(); } if (o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } }); for (const k in words) delete words[k]; }

    /* ---------- going in and out ---------- */
    const LOOPS = ['sea', 'falls', 'fizz', 'boil', 'hum', 'tick', 'fire', 'snore', 'wind', 'zip'];
    function enter(l) {
      const S0 = G.sceneRoot, dark = l.D.look.dark || 0;
      if (!kept) { const p = G.player; kept = { root: G.here.root, fog: S0.fog, pos: p.pos.clone(), yaw: p.yaw, night: CS.uni.uNight.value, lean: CS.uni.uLean.value, rim: CS.uni.uRim.value.clone(), sky: CS.uni.uSkyAir.value.clone(), song: G.audio.song, dark: G.audio.night, band: G.audio.town, gnight: G.night, ghost: p.ghost.root.visible, camYaw: G.cam.yaw, sea: G.here.sea }; G.here.sea = -99; S0.remove(kept.root); p.ghost.root.visible = false; for (const n of LOOPS) G.audio.loop(n, 0); }
      S0.add(l.root); air.enter(dark); CS.uni.uSkyAir.value.set(0, 0, 0, 1); G.night = dark; G.audio.night = 0; G.audio.tune(l.D.song || 'run'); G.near = null; G.cam.shot = null; G.cam.shift(0, 0, true);
      CS.heightAt = () => 0; CS.slopeAt = () => ({ x: 0, z: 0 }); CS.col.use([]); G.input.single = l.single; G.input.sticky = l.stick; A.on = true;
    }
    function exit() {
      const S0 = G.sceneRoot, p = G.player; if (L.gone) L.gone(); S0.remove(L.root); drop(L); L = null; A.on = false; G.input.single = G.input.sticky = false;
      S0.add(kept.root); S0.fog = kept.fog; G.here.sea = kept.sea; CS.enterPlace(G.here); p.pos.copy(kept.pos); p.yaw = kept.yaw; p.ghost.root.visible = kept.ghost; CS.uni.uNight.value = kept.night; CS.uni.uLean.value = kept.lean; CS.uni.uRim.value.copy(kept.rim); CS.uni.uSkyAir.value.copy(kept.sky);
      G.night = kept.gnight; G.audio.night = kept.dark; fit.key = ''; G.audio.town = kept.band; G.audio.tune(kept.song); G.cam.yaw = kept.camYaw; G.cam.now = 10; G.cam.snap(); G.cam.shift(0, 0, true); kept = null; G.ui.run(null); G.ui.lesson(''); G.reteach();
    }
    const named = i => S.products[i].short || S.products[i].name;
    /* from the title, the shop, a stand in one of the worlds, or the level before */
    A.start = i => {
      if (G.busy()) return; const D = CS.LEVELS[i]; G.audio.start(); G.sfx('travel');
      if (!A.on) { A.from = G.state === 'title' ? 'title' : 'play'; if (A.from === 'play') G.save(); G.scene.on('travel'); } else G.mode('travel');
      G.wipeOver(D.name, 'Level ' + (i + 1) + ', for the ' + S.products[i].name, () => {
        const old = L; if (old) { if (old.gone) old.gone(); G.sceneRoot.remove(old.root); } L = build(i); enter(L); A.misses = 0; G.ui.run({ i, name: D.name }); again(true); hud(); L.draw(0, G.input.level(0)); view(0, true); G.renderer.compile(G.sceneRoot, G.cam.cam); if (old) drop(old);
      }, 0.9, null, 'level');
    };
    /* out of the level. home: into the main game even if it was started from the title. then: what happens there */
    function out(home, then) {
      const title = A.from === 'title' && !home; G.hidePanel(); if (G.paused) G.togglePause(); G.sfx('travel'); G.mode('travel');
      G.wipeOver('', '', () => { exit(); G.player.frozen = false; if (title) G.view = 'title'; else if (A.from === 'title') G.join(); }, 0.1, () => { if (title) { G.ui.title(G.hasSave()); document.getElementById('levels').focus({ preventScroll: true }); } else G.save(); if (then) then(); }, title ? 'title' : 'play');
    }
    A.leave = () => { if (A.on && !G.busy()) out(false); };
    A.again = () => { G.hidePanel(); A.misses++; again(true); };
    A.def = () => L.D; A.line = () => 'Level ' + (L.i + 1) + ', ' + L.D.name + '. ' + L.say().text + '.';

    function again(full) {
      if (full) { A.lives = LIVES; A.score = 0; G.audio.tune(L.D.song || 'run'); } A.at = 'ready'; A.t = 0; A.safe = 0; A.stop = 0; L.reset(full); G.input.release(); A.asked = full; lesson(full);
    }
    const lesson = on => G.ui.lesson(!on ? '' : '<span>' + L.D.tip + '</span> ' + (G.ui.touch ? L.D.thumbs : L.D.keys));
    const hud = () => { const s = L.say(), h = L.hot && L.hot(); G.ui.runs(s.text, A.lives, A.score, h || { k: s.k }, !!h); };
    const score = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
    function finish() {
      const X = G.shop, R = X.runs, i = L.i, best = R.best[i] || 0, first = X.bring(i); if (!R.clear.includes(i)) R.clear.push(i); if (A.score > best) R.best[i] = A.score; G.save(); A.at = 'over';
      const line = L.D.name + ' cleared with ' + score(A.score) + ' points' + (best ? (A.score > best ? ', your best so far.' : '. Your best is ' + score(best) + '.') : '.'); out(true, () => { G.audio.duck(1); X.prize(i, { again: !first, line, level: true }); });
    }
    function lost() { A.at = 'over'; G.audio.duck(1); const best = G.shop.runs.best[L.i]; G.ui.over('You scored ' + score(A.score) + '.' + (best ? ' Your best is ' + score(best) + '.' : '') + ' ' + L.lost()); G.showPanel('over', A.leave); document.getElementById('retry').focus({ preventScroll: true }); }

    /* ---------- the view: the whole board fits on the screen, whatever its shape ---------- */
    const eye = V(), aim = V(), dir = V(), right = V(), up = V(), probe = new THREE.PerspectiveCamera(26, 1, 0.5, 900), fit = (A.fit = { key: '', yaw: 0 }), note = document.getElementById('note');
    function frame() {
      const w = innerWidth, h = innerHeight, tall = w / h < 0.86, g = Math.max(8, Math.min(w, h) * 0.022), key = [w, h, L.i].join(), v = L.view;
      if (fit.key !== key) {
        const box = document.getElementById('run').getBoundingClientRect(), tools = document.getElementById('tools').getBoundingClientRect();
        fit.key = key; fit.noted = ''; fit.ready = null; fit.yaw = tall && v.turn ? Math.PI / 2 : 0; fit.pitch = tall ? Math.min(1.2, v.pitch + 0.11) : v.pitch;
        /* under the box, or beside it, whichever makes the board biggest */
        fit.pads = [{ l: g, r: g, t: Math.max(box.bottom, tools.bottom) + g, b: g }, { l: box.right + g, r: g, t: tools.bottom + 4, b: g }, { l: box.right + g, r: w - tools.left + 4, t: g, b: g }]; fit.run = widest(w, h, fit.pads);
      }
      /* until you set off, there is room for the note as well */
      if (A.at === 'ready' && A.asked && !G.calm) { const n = [note.offsetLeft, note.offsetTop, note.offsetWidth, note.offsetHeight], q = n.join(); if (n[3] && q !== fit.noted) { fit.noted = q; fit.ready = widest(w, h, fit.pads.flatMap(p => [{ ...p, l: Math.max(p.l, n[0] + n[2] + g) }, { ...p, b: h - n[1] + g }])); } }
    }
    const widest = (w, h, pads) => pads.filter(p => w - p.l - p.r > 90 && h - p.t - p.b > 90).map(p => solve(w, h, p)).sort((a, b) => a.dist - b.dist)[0];
    function solve(w, h, pad) {
      const { yaw, pitch } = fit, [hw, hh, y0, y1] = L.view.box, pts = []; for (const x of [-hw, hw]) for (const z of [-hh, hh]) for (const y of [y0, y1]) pts.push(V(x, y, z));
      const way = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), at = V(); let dist = 90; probe.aspect = w / h; probe.updateProjectionMatrix();
      const want = { x0: -1 + (2 * pad.l) / w, x1: 1 - (2 * pad.r) / w, y0: -1 + (2 * pad.b) / h, y1: 1 - (2 * pad.t) / h }, v = V(), T = Math.tan((probe.fov * Math.PI) / 360);
      for (let n = 0; n < 14; n++) {
        probe.position.copy(at).addScaledVector(way, dist); probe.lookAt(at); probe.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
        for (const p of pts) { v.copy(p).project(probe); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
        const k = Math.max((x1 - x0) / (want.x1 - want.x0), (y1 - y0) / (want.y1 - want.y0)); right.setFromMatrixColumn(probe.matrixWorld, 0); up.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        at.addScaledVector(right, ((x0 + x1) / 2 - (want.x0 + want.x1) / 2) * dist * T * probe.aspect).addScaledVector(up, (((y0 + y1) / 2 - (want.y0 + want.y1) / 2) * dist * T) / Math.sin(pitch)); dist *= k;
      }
      return { aim: at, dist };
    }
    let glide = 0, room = 0;
    function view(dt, now) {
      let fov = probe.fov; if (now) { glide = G.calm ? 1 : 0; room = 1; } else glide = Math.min(1, glide + dt / 1.9);
      if (L.eye) { fit.yaw = 0; fov = L.eye(dt, eye, aim, now, ease.inOut(glide)); }
      else {
        frame(); const wait = A.at === 'ready' && A.asked && fit.ready ? 1 : 0; if (!now) room = damp(room, wait, 3.6, dt);
        const R = fit.run, N = fit.ready || R, q = fit.ready ? room : 0, k = ease.inOut(glide), y = L.you, sx = G.calm ? 0 : y.x * 0.03, sz = G.calm ? 0 : y.z * 0.03, p = lerp(0.62, fit.pitch, k), full = lerp(R.dist, N.dist, q), d = lerp(full * 0.5, full, k);
        aim.set(lerp(y.x, lerp(R.aim.x, N.aim.x, q) + sx, k), lerp(0.6, 0, k), lerp(y.z, lerp(R.aim.z, N.aim.z, q) + sz, k)); dir.set(Math.sin(fit.yaw) * Math.cos(p), Math.sin(p), Math.cos(fit.yaw) * Math.cos(p)); eye.copy(aim).addScaledVector(dir, d);
      }
      G.cam.yaw = fit.yaw; const s = G.cam.shake; if (s > 0.001) { G.cam.shake = damp(s, 0, 7, dt); if (!G.calm) { const k = L.eye ? 0.5 : 1.6; eye.x += (Math.random() - 0.5) * s * k; eye.y += (Math.random() - 0.5) * s * k * 0.4; eye.z += (Math.random() - 0.5) * s * k; } }
      G.cam.fix(eye, aim, fov);
    }

    /* ---------- one frame ---------- */
    A.step = dt => {
      if (!L) return; A.t += dt; const p = G.player, live = G.state === 'level' && A.at !== 'over', q = G.input.level(fit.yaw); if (live && A.pilot) A.pilot(q, L, A);
      if (live) {
        if (A.stop > 0) A.stop -= dt;                                                                 // a blink, so a hit lands
        else if (A.at === 'ready') { if (L.begin ? L.begin(q, dt) : q.any) { A.at = 'run'; A.t = 0; lesson(false); L.step(dt, q); } }
        else if (A.at === 'run') { A.safe = Math.max(0, A.safe - dt); L.step(dt, q); }
        else if (A.at === 'caught') { if (A.t > 1.5) { G.audio.duck(1); if (A.lives <= 0) lost(); else again(false); } }
        else if (A.at === 'clear' && A.t > 2) finish();
      }
      if (!L) return; L.draw(dt, q); for (const e of L.K.extra) { e.t += dt; const k = e.t / 1.1, z = smooth(0, 0.12, k) * 1.15; e.s.position.y = e.y + k * 2.6; e.s.scale.set(e.w * z, e.h * z, 1); e.s.material.opacity = 1 - smooth(0.6, 1, k); if (k >= 1) { e.s.parent.remove(e.s); e.s.material.dispose(); } } if (L.K.extra.length) L.K.extra = L.K.extra.filter(e => e.t < 1.1);
      hud(); G.audio.town = 5 + Math.round(7 * clamp(L.say().k)); const y = L.K.you.lean.position; p.pos.copy(y); p.vel.set(0, 0, 0); CS.uni.uWho.value.set(0, -99, 0, 0); view(dt);
      if (L.focus) { air.focus.copy(L.focus); air.span = L.span; } else { air.focus.set(0, 0, 0); air.span = Math.hypot(L.view.box[0], L.view.box[1]) + 5; } air.update(dt, G.cam.cam);
    };
    A.debug = () => ({ L, K: L && L.K });       // for tests
    return A;
  };
})();
