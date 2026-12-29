/* Level 5, Sonic Clean: a big aligner covered in grime. Keep the ball of light in play with the ultrasonic cleaner until every bit is gone.
   Some of the grime takes two or three hits, some of it hides something useful, and gumdrops wander about in the way. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, TAU } = CS;
  const P = CS.paint, R = 0.44, V0 = 17, V1 = 27, POWER = 8;      // the ball: radius, first speed, top speed. seconds a power lasts
  const COLORS = ['#5FEBD0', '#FFD84D', '#FF9C4A', '#B06A2C'];       // by how many hits it takes

  function build(K) {
    const { G, A, root, V, tall } = K, COLS = tall ? 9 : 13, ROWS = tall ? 9 : 7, BW = 2, BH = 1.12, W = COLS * BW + 1.2, H = tall ? 30 : 21.5, top = -H / 2, y0 = top + 2.6, BY = H / 2 - 2.6, lim = W / 2, DEAD = H / 2 + 0.8;
    K.table(-1.6, 23);
    K.board(W, H + 0.6, ['#4A46C8', '#2D2A98'], '#8F8BFF');
    /* walls on three sides, open at the bottom */
    { const wall = (w, d, x, z) => CS.put(CS.roundBox(w, 1.5, d, 0.42, 4), x, 0.35, z); K.add(CS.tone(CS.merge([wall(1, H + 1.6, -W / 2 - 0.5, -0.1), wall(1, H + 1.6, W / 2 + 0.5, -0.1), wall(W + 2, 1, 0, top - 0.6)]), '#6E69E8', '#C5C2FF')); }
    /* the aligner under the grime: the real shape, clear, as big as the board */
    { const g = CS.alignerGeo(); g.computeBoundingBox(); const b = g.boundingBox, m = new THREE.Mesh(g, CS.clearMat({ alpha: 0.42, edge: 1, tint: '#BFE4FF', rim: '#FFFFFF' })); const sx = b.max.x - b.min.x, sz = b.max.z - b.min.z, k = Math.min((W - 3) / sx, (ROWS * BH + 2.4) / sz); m.scale.set(k, k * 0.2, k); m.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k * 0.2 + 0.03, y0 + (ROWS - 1) * BH / 2 - (b.min.z + b.max.z) / 2 * k); root.add(m); }
    /* who wears what: a number is how many hits it takes, a dot is a gap */
    const MAP = tall ? ['..22222..', '.2333332.', '23.....32', '22.111.22', '21.121.12', '2211.1122', '.1111111.', '..11111..', '.1.....1.'] : ['..233333332..', '.23333333332.', '2332222222332', '22.22...22.22', '221122.221122', '.11.11111.11.', '1..111.111..1'];
    const bricks = []; MAP.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') bricks.push({ r, c, x: (c - (COLS - 1) / 2) * BW, z: y0 + r * BH, n: +ch, hp: +ch, k: 0, hit: 0, gift: '' }); }));
    const N = bricks.length, lump = (() => { const q = CS.rng(8), g = CS.roundBox(BW - 0.12, 0.92, BH - 0.1, 0.3, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = Math.sin(x * 5.1 + z * 3) * 0.05 + Math.sin(z * 7 + x * 2) * 0.04; if (y > 0) p.setY(i, y + s); } g.computeVertexNormals(); return P(g.translate(0, 0.5, 0), (x, y) => CS.mix('#B9B9C8', '#FFFFFF', smooth(0.05, 0.85, y))); })(), wallM = K.many(lump, N, null, true, true); for (let i = 0; i < N; i++) wallM.tint(i, '#FFFFFF');
    { const pick = CS.rng(21), kinds = ['wide', 'more', 'through', 'shield', 'wide', 'more', 'through', 'shield']; for (const kind of kinds) { let b; do b = bricks[Math.floor(pick() * N)]; while (b.gift); b.gift = kind; } }
    /* what falls out of it: tablets in the colour of what they do */
    const GIFT = { wide: ['#0092FF', 'Bigger cleaner'], more: ['#FFD84D', 'Three balls'], through: ['#C58BFF', 'Straight through'], shield: ['#FFFFFF', 'Foam below'] }, gifts = Object.keys(GIFT).map(kind => { const o = new THREE.Group(), g = P(CS.spin([[0.02, -0.26], [0.72, -0.24], [0.86, -0.1], [0.86, 0.1], [0.72, 0.24], [0.62, 0.2], [0.02, 0.2]], 30), GIFT[kind][0]), m = CS.mesh(g, CS.mat({ emissive: GIFT[kind][0], emissiveIntensity: 0.25 })); o.add(m); root.add(o); o.visible = false; return { kind, o, on: false, x: 0, z: 0, t: 0 }; });
    const ballGeo = new THREE.SphereGeometry(R, 22, 16), balls = [], ballM = K.many(P(ballGeo, '#FFFFFF'), 9, new THREE.MeshBasicMaterial({ color: '#E9E2FF', fog: false }), true), halos = Array.from({ length: 9 }, () => { const h = K.glow('#A89BFF', 3, true); h.position.y = 0.05; return h; });
    /* the cleaner is the bat. Its front edge is what the ball bounces off */
    const you = { x: 0, z: BY, v: 0, w: 4 }, bat = K.good('sonic', 4), foam = K.add(P(CS.merge(Array.from({ length: 26 }, (_, i) => CS.put(new THREE.SphereGeometry(0.62 + (i * 37 % 10) * 0.035, 12, 8), (i - 12.5) * (W / 25), 0.1, H / 2 + 0.1 + (i % 2) * 0.3))), '#EAF6FF')), beam = K.glow('#8F86FF', 8, true); foam.visible = false; K.ghost();
    const gum = [0, 1].map(k => { const o = K.add(CS.sweets.gumdrop(['#F0528E', '#5FEBD0'][k], 0.95)); return { o, x: 0, z: 0, a: k * 2.4, t: k * 3, hit: 0 }; });

    const l = { view: { box: [W / 2 + 1.2, H / 2 + 0.9, -0.3, 1.6], pitch: 1.12 }, you }; let left = N, wide = 0, through = 0, shield = 0, launched = false, chain = 0, serve = 0, clock = 0;
    const speed = () => lerp(V0, V1, smooth(0, 1, 1 - left / N)) * K.pace();
    const put = (x, z, a) => { if (balls.length < 9) balls.push({ x, z, vx: Math.sin(a), vz: -Math.cos(a), stuck: false }); };
    l.reset = full => { if (full) { left = N; for (const b of bricks) { b.hp = b.n; b.k = 0; b.used = false; } clock = 0; } wide = through = shield = 0; balls.length = 0; balls.push({ x: 0, z: BY - 1.5, vx: 0, vz: -1, stuck: true }); launched = false; for (const g of gifts) g.on = false; Object.assign(you, { x: 0, v: 0 }); gum.forEach((g, i) => { g.x = (i ? 1 : -1) * W * 0.27; g.z = 2.4; }); serve = 0; };
    l.say = () => ({ text: left + (left === 1 ? ' bit of grime left' : ' bits of grime left'), k: 1 - left / N }); l.hot = () => (through > 0 ? { text: GIFT.through[1], k: through / POWER } : wide > 0 ? { text: GIFT.wide[1], k: wide / (POWER * 1.6) } : shield > 0 ? { text: GIFT.shield[1], k: shield / (POWER * 1.4) } : null); l.lost = () => left + (left === 1 ? ' bit of grime was' : ' bits of grime were') + ' still on the aligner.';
    l.begin = q => q.tap;
    function hit(b, i, ball) {
      if (through > 0) b.hp = 0; else b.hp--; b.hit = 1; chain++; G.sfx('tock', Math.min(12, chain)); if (b.hp > 0) { K.score(10); K.puff(b.x, 0.8, b.z, { n: 3, v: 2, up: 2, s: 0.16, life: 0.35, c: COLORS[b.hp], fall: 12 }); return; }
      left--; const pts = 20 * b.n + 5 * Math.min(20, chain); if (chain > 5 && chain % 5 === 0) K.score(pts, b.x, 1.5, b.z); else K.score(pts); G.sfx('crumble'); K.burst(b.x, 0.7, b.z, COLORS[b.n - 1], 8);
      if (b.gift && !b.used) { const g = gifts.find(g => g.kind === b.gift); if (g && !g.on) { b.used = true; g.on = true; g.x = b.x; g.z = b.z; g.t = 0; } } if (!left) K.win();
    }
    l.step = (dt, q) => {
      clock += dt; wide = Math.max(0, wide - dt); through = Math.max(0, through - dt); shield = Math.max(0, shield - dt); const was = you.x, hw = (you.w = damp(you.w, wide > 0 ? 5.6 : 3.5, 9, dt)) / 2; you.x = K.slide(q, you.x, dt, 21, -lim + hw, lim - hw); you.v = damp(you.v, (you.x - was) / Math.max(dt, 1e-3), 16, dt);
      serve += dt; const s0 = balls.find(b => b.stuck); if (s0) { s0.x = you.x; s0.z = BY - 1.5; if (q.tap && (launched || serve > 0)) { s0.stuck = false; launched = true; const a = clamp(you.v * 0.03, -0.6, 0.6) + (Math.random() - 0.5) * 0.5; s0.vx = Math.sin(a); s0.vz = -Math.cos(a); G.sfx('cannon'); K.you.g.kick(3); } }
      for (const g of gum) { g.t += dt; g.a += (Math.sin(g.t * 0.7) * 1.4) * dt; const v = 2.1; g.x += Math.sin(g.a) * v * dt; g.z += Math.cos(g.a) * v * dt; if (Math.abs(g.x) > lim - 1.4) { g.a = -g.a; g.x = clamp(g.x, -lim + 1.4, lim - 1.4); } const lo = y0 + ROWS * BH + 0.6, hi = BY - 4.2; if (g.z < lo || g.z > hi) { g.a = Math.PI - g.a; g.z = clamp(g.z, lo, hi); } g.hit = Math.max(0, g.hit - dt * 5); }
      const v = speed();
      for (let n = balls.length - 1; n >= 0; n--) {
        const b = balls[n]; if (b.stuck) continue; let run = v * dt; const step = 0.3;
        while (run > 0) {
          const d = Math.min(step, run); run -= d; b.x += b.vx * d; b.z += b.vz * d;
          if (Math.abs(b.x) > lim - R && b.x * b.vx > 0) { b.vx *= -1; b.x = Math.sign(b.x) * (lim - R); G.sfx('tock', 0); } if (b.z < top + R && b.vz < 0) { b.vz *= -1; G.sfx('tock', 0); }
          /* the grime: turns back on the side it came in from */
          if (b.z < y0 + ROWS * BH + 1) for (let i = 0; i < N; i++) { const e = bricks[i]; if (e.hp <= 0) continue; const dx = b.x - e.x, dz = b.z - e.z, ox = BW / 2 + R * 0.86 - Math.abs(dx), oz = BH / 2 + R * 0.86 - Math.abs(dz); if (ox <= 0 || oz <= 0) continue; if (through <= 0) { if (ox < oz) { if (b.vx * dx < 0) b.vx *= -1; b.x += Math.sign(dx) * ox; } else { if (b.vz * dz < 0) b.vz *= -1; b.z += Math.sign(dz) * oz; } } hit(e, i, b); if (A.at !== 'run') return; if (through <= 0) break; }
          for (const g of gum) { const dx = b.x - g.x, dz = b.z - g.z, r = Math.hypot(dx, dz); if (r < R + 1 && r > 0.01 && b.vx * dx + b.vz * dz < 0) { const nx = dx / r, nz = dz / r, k = 2 * (b.vx * nx + b.vz * nz); b.vx -= k * nx; b.vz -= k * nz; g.hit = 1; G.sfx('boing'); K.score(5); } }
          /* the cleaner: where it lands decides which way it goes */
          if (b.vz > 0 && b.z > BY - 1.5 && b.z < BY + 0.7 && Math.abs(b.x - you.x) < hw + R * 0.8) { const o = clamp((b.x - you.x) / (hw + R * 0.4), -1, 1), a = o * 1.08 + clamp(you.v * 0.006, -0.12, 0.12); b.vx = Math.sin(a); b.vz = -Math.cos(a); b.z = BY - 1.5; chain = 0; G.sfx('bubble'); K.you.g.kick(1.6); K.puff(b.x, 0.8, BY - 1.6, { n: 4, v: 2.4, up: 1.6, s: 0.22, life: 0.35, c: '#BDB4FF' }); }
          if (b.vz > 0 && shield > 0 && b.z > H / 2 - 0.5) { b.vz *= -1; shield = Math.min(shield, 0.35); G.sfx('squelch'); K.puff(b.x, 0.4, H / 2, { n: 10, v: 3, up: 3, s: 0.4, life: 0.6, c: '#FFFFFF' }); }
          if (b.z > DEAD) { balls.splice(n, 1); break; }
        }
        /* never so flat that it takes for ever */
        if (Math.abs(b.vz) < 0.22) { b.vz = 0.22 * Math.sign(b.vz || -1); const k = Math.hypot(b.vx, b.vz); b.vx /= k; b.vz /= k; }
      }
      if (!balls.length) { if (A.lives > 1) { K.lose(true); chain = 0; serve = 0; for (const g of gifts) g.on = false; balls.push({ x: you.x, z: BY - 1.5, vx: 0, vz: -1, stuck: true }); } else { A.safe = 0; K.lose(); } return; }
      for (const g of gifts) if (g.on) { g.t += dt; g.z += 6.2 * dt; if (Math.abs(g.x - you.x) < hw + 0.7 && Math.abs(g.z - BY) < 1.6) { g.on = false; G.sfx('unlock'); K.you.g.kick(3); K.score(100, you.x, 2.6, BY - 1); G.lens.ring(you.x, 1, BY, 0.6); if (g.kind === 'wide') wide = POWER * 1.6; else if (g.kind === 'through') through = POWER * 0.7; else if (g.kind === 'shield') shield = POWER * 1.4; else { const b = balls.find(b => !b.stuck) || balls[0], a = Math.atan2(b.vx, -b.vz); if (b.stuck) { b.stuck = false; b.vx = 0; b.vz = -1; } put(b.x, b.z, a + 0.45); put(b.x, b.z, a - 0.45); } } else if (g.z > DEAD) g.on = false; }
    };
    l.draw = dt => {
      const t = G.clock; bricks.forEach((b, i) => { b.k = damp(b.k, b.hp > 0 ? 1 : 0, b.hp > 0 ? 7 : 22, dt); b.hit = Math.max(0, b.hit - dt * 6); if (b.k < 0.02) wallM.hide(i); else wallM.put(i, b.x, -b.hit * 0.12, b.z, b.k, 0, b.k * (1 - b.hit * 0.15)); const c = COLORS[clamp(b.hp - 1, 0, 3)]; if (b.c0 !== c) { b.c0 = c; wallM.tint(i, c); } });
      for (let i = 0; i < 9; i++) { const b = balls[i]; halos[i].visible = !!b; if (b) { ballM.put(i, b.x, 0.62, b.z, through > 0 ? 1.25 : 1); halos[i].position.x = b.x; halos[i].position.z = b.z; halos[i].material.color.set(through > 0 ? '#C04BFF' : '#7F78FF'); } else ballM.hide(i); }
      for (const g of gifts) { g.o.visible = g.on; if (g.on) { g.o.position.set(g.x, 1.1, g.z); g.o.rotation.set(0.5 + Math.sin(g.t * 3) * 0.4, g.t * 2, 0); } }
      for (const g of gum) { g.o.position.set(g.x, 0.02, g.z); const w = Math.abs(Math.sin(g.t * 4)) * 0.12; g.o.scale.set(1 + g.hit * 0.3 - w * 0.4, 1 - g.hit * 0.3 + w, 1 + g.hit * 0.3 - w * 0.4); }
      foam.visible = shield > 0; if (shield > 0) { const k = smooth(0, 0.5, shield); foam.scale.set(1, k, 1); foam.position.y = Math.sin(t * 3) * 0.06; }
      bat.position.set(you.x, 0.02, BY + 0.3); bat.scale.set(you.w / 3.9, 0.84, 0.8); bat.rotation.z = clamp(-you.v * 0.006, -0.1, 0.1); beam.position.set(you.x, 0.05, BY - 0.6); beam.scale.set(you.w * 1.9, 1, 5); beam.material.opacity = 0.5 + Math.sin(t * 6) * 0.08;
      K.pose(dt, { x: you.x, y: 2.95 + Math.sin(t * 2.4) * 0.05, z: BY + 0.75, yaw: Math.PI + clamp(-you.v * 0.03, -0.7, 0.7), speed: Math.abs(you.v) * 0.5, scale: 0.86, happy: through > 0 || balls.length > 1 });
    };
    l.t = { balls, BY, you, gifts, bricks, lim, left: () => left, speed }; return l;
  }

  CS.LEVELS[4] = {
    name: 'Sonic Clean', song: 'bath', look: { table: '#1C1A6E', dark: 0.6 }, build,
    tip: 'Clean every bit of grime off the aligner and keep the ball of light in play.', keys: '<kbd>A</kbd><kbd>D</kbd> or the mouse to move, <kbd>Space</kbd> or a click to serve.', thumbs: 'Drag to move, tap to serve.'
  };
})();
