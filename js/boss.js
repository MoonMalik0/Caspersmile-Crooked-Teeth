/* Boss fights: the arena, your hearts, the bar at the top, and what happens when you win or lose. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, damp, smooth, ease, TAU } = CS;

  CS.kitParts.push(function (K, W, G) {
    const HEARTS = CS.HARD.boss;
    /* { name, hp, x, z, y, r: how wide the arena is,
         at(): where the boss is now, { x, z }, for the camera. pitch: how far the camera looks down
         back: [x, z, yaw], where you start again after losing
         eye, look: [x, y, z], the opening shot. hat: the hat you win. prize: [x, y, z]
         post: colour of the posts that shut you in, or null for none
         idle(dt, t, B): every frame before the fight
         start(B): the fight begins. step(dt, t, B): every frame of it
         reset(B): put everything back the way it was
         down(k, dt, B): the defeat, k runs from 0 to 1. time: how long it lasts }
       Call B.hit() when a blow lands. It returns false while the boss can't be hurt. */
    K.boss = o => {
      o = Object.assign({ hp: 3, r: 14, post: W.pal.c, time: 3, safe: 1.3, pitch: 0.5 }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); o.hp += CS.HARD.hits;
      if (!o.at) o.at = () => o; if (!o.prize) o.prize = [o.x, o.y, o.z];
      const pen = K.hard({ type: 'pen', x: o.x, z: o.z, r: o.r, on: false }); let posts = null, rise = 0;
      if (o.post) {
        const n = Math.round(o.r * 2.2);
        posts = K.mesh(CS.merge(Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return CS.paint(CS.spin([[0.34, 0], [0.34, 2.5], [0.22, 2.85], [0.02, 2.95]], 10).translate(Math.cos(a) * (o.r + 0.5), 0, Math.sin(a) * (o.r + 0.5)), i % 2 ? '#FFFFFF' : o.post); })), o.x, o.y - 3.2, o.z); posts.visible = false;
      }
      const B = (W.boss = {
        o, name: o.name, max: o.hp, hp: o.hp, on: false, beaten: false, safe: 0, hearts: HEARTS, state: 'wait', t: 0, max5: HEARTS,
        get phase() { return B.max - B.hp; },
        hit(n) {
          if (!B.on || B.safe > 0) return false;
          B.hp = Math.max(0, B.hp - (n || 1)); B.safe = o.safe; G.sfx('bosshit', B.phase); G.shake(0.8); const p = o.at(); G.pulse(p.x, o.y, p.z, 0.7); G.ui.boss(B);
          if (B.hp <= 0) fall(); return true;
        },
        /* the player was hit, or fell out of the arena */
        hurt() { if (!B.on) return; B.hearts--; G.ui.boss(B); if (B.hearts <= 0) lose(); }
      });
      /* walking out on the fight, from the pause menu */
      B.leave = () => { close(); B.state = 'wait'; B.hp = B.max; pen.on = false; if (o.reset) o.reset(B); };
      const close = () => { B.on = false; G.boss = null; G.cam.foe = null; W.foes.clear(); G.ui.boss(null); G.tune(); };
      const begin = () => {
        B.state = 'intro'; B.hp = B.max; B.hearts = HEARTS; pen.on = true; G.tune('boss'); G.sfx('bossin');
        const e = o.eye || [o.x, o.y + 5, o.z + o.r * 0.9], l = o.look || [o.x, o.y + 2, o.z], a = new THREE.Vector3(...e), b = new THREE.Vector3(...l), go = () => { G.scene.off(); B.state = 'fight'; B.on = true; B.safe = 0; B.t = 0; G.boss = B; G.ui.boss(B); if (o.start) o.start(B); };
        G.scene.on('boss'); G.ui.banner(o.name, o.line || '');
        G.cam.play({ p: [a, a.clone().lerp(b, G.calm ? 0 : 0.18)], l: [b, b], dur: 2.8, ease: t => t, focus: b, fov: G.cam.tall ? 62 : 46 });
        G.run({ dur: 2.8, hold: 0.7, each: (t, dt) => { if (o.idle) o.idle(dt, G.clock, B); }, skip: go, done: go });
      };
      const fall = () => {
        close(); B.beaten = true; B.state = 'down'; W.book.boss = 1; G.sfx('bossdown'); G.shake(1); G.player.hurt = 0;
        const p = o.at(), P = G.player.pos, dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz) || 1, l = new THREE.Vector3(p.x, o.y + 2.2, p.z), e = new THREE.Vector3(p.x + (dx / d) * 13, o.y + 6.5, p.z + (dz / d) * 13), out = () => { if (o.down) o.down(1, 0, B); G.scene.off(); B.state = 'prize'; pen.on = false; prize(); G.save(); };
        G.scene.on('boss'); G.cam.play({ p: [e, e.clone().add(new THREE.Vector3(-dz / d * 2, 1, dx / d * 2))], l: [l, l], dur: o.time, ease: t => t, focus: l });
        G.run({ dur: o.time, hold: 1, each: (t, dt) => { if (o.down) o.down(clamp(t / o.time), dt, B); }, skip: out, done: out });
      };
      const lose = () => {
        G.sfx('lose'); G.fade(() => {
          close(); B.state = 'wait'; B.hp = B.max; pen.on = false; if (o.reset) o.reset(B); const b = o.back || [o.x, o.z + o.r + 4, Math.PI]; G.player.place(b[0], b[1], b[2], b[3]); G.cam.behind(b[2]); G.toast('Out of hearts. Go back in when you are ready.');
        });
      };
      let gift = null;
      const prize = () => { if (W.book.piece || gift) return; gift = CS.makePiece(W.root, W.def.piece, o.prize); };
      /* put back from a save: already beaten */
      B.finish = () => { B.beaten = true; B.state = 'prize'; if (o.down) o.down(1, 0, B); if (W.book.piece) W.exit = CS.wayHome(W, o); else prize(); };
      W.parts.push((dt, t) => {
        const p = G.player.pos, d = Math.hypot(p.x - o.x, p.z - o.z); B.safe = Math.max(0, B.safe - dt);
        if (B.state === 'wait') { if (o.idle && d < 90) o.idle(dt, t, B); if (G.playing() && G.player.sink <= 0 && d < o.r - 2 && Math.abs(p.y - o.y) < 2.5 && (!W.way || W.way.done)) begin(); }
        else if (B.on && G.playing()) { /* it gets angrier with every hit */ const q = dt * (CS.HARD.rage[0] + CS.HARD.rage[1] * B.phase); B.t += q; o.step(q, t, B); if (B.on) { const q = o.at(); G.cam.foe = { x: q.x, z: q.z, pitch: o.pitch }; } }
        if (gift) { gift.update(dt, t); if (G.canCollect() && Math.hypot(p.x - o.prize[0], p.y + 0.8 - o.prize[1] - 1.6, p.z - o.prize[2]) < 2.6) { const g = gift; gift = null; G.collectPiece(W, o, g); } }
        rise = damp(rise, pen.on ? 1 : 0, 6, dt); if (posts) { posts.visible = rise > 0.01; posts.position.y = o.y - 3.2 * (1 - rise); }
      });
      return B;
    };
  });

  /* ---------- a piece of the big retainer, resting in its open case. n: which quarter, 0 to 3 ---------- */
  let whole = null;
  CS.pieceGeo = function (n) {
    if (!whole) whole = CS.game.town.giantGeo();
    const g = new THREE.BufferGeometry(), all = whole.index.count, per = Math.floor(all / 4 / 96) * 96;       // 96: one full ring of the tray
    g.setAttribute('position', whole.attributes.position); g.setAttribute('normal', whole.attributes.normal); g.setIndex(whole.index); g.setDrawRange(n * per, n === 3 ? all - 3 * per : per); return g;
  };
  /* the middle of each quarter, for putting it on show */
  CS.pieceMid = n => { const p = CS.arch.at((n + 0.5) / 4); return { x: p.x, z: p.z, a: Math.atan2(p.nx, p.nz) }; };
  CS.makePiece = function (root, n, at) {
    const g = new THREE.Group(), box = CS.makeCase(2.55), mid = CS.pieceMid(n), spin = new THREE.Group(), m = new THREE.Mesh(CS.pieceGeo(n), CS.clearMat({ alpha: 0.34, edge: 0.95, tint: '#8FD6FF', rim: '#0A8DF5' })), hold = new THREE.Group();
    m.position.set(-mid.x, -9, -mid.z); hold.add(m); hold.scale.setScalar(0.082); hold.rotation.y = -mid.a; hold.position.y = 1.7; m.renderOrder = 5; m.frustumCulled = false; m.material.uniforms.uGlow.value = 0.3;
    box.group.scale.setScalar(1.9); box.group.position.set(0, 0, 1.2); box.open(1); spin.add(box.group, hold); g.add(spin); g.position.set(at[0], at[1] + 0.4, at[2]); root.add(g); let t = 0;
    return { root: g, update(dt) { t += dt; const k = Math.min(1, t / 0.9); g.position.y = at[1] + 0.4 + (1 - ease.out(k)) * 9 + Math.sin(t * 1.7) * 0.14; spin.rotation.y += dt * 0.7; },
      /* lifted over the ghost's head for the camera, then away to the town. from, over: places. k: 0 to 1 up, off: 0 to 1 away */
      lift(from, over, k, off, dt) { g.position.lerpVectors(from, over, k); g.position.y += off * 16; g.scale.setScalar(1 - 0.36 * k); spin.rotation.y += dt * 1.1; }, gone() { root.remove(g); } };
  };
})();
