/* Level 3, Stack Up: one button. The pull tool swings a slab in from the side and you drop it on the tower.
   Whatever hangs over is cut off, so the tower gets thinner. Landings are wider again. The care pack is waiting at the top. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, ease, TAU } = CS;
  const P = CS.paint, FLOORS = 36, LAND = 9, HIGH = 1.12, FULL = 4.1, LEAST = 0.3, EXACT = 0.13;      // floors to build, one landing every so many, metres
  const PAINTS = [['#0092FF', '#7CCBFF'], ['#5FEBD0', '#C4FFF2'], ['#787FF9', '#BFC3FF'], ['#FF7FA0', '#FFC2D0'], ['#FA9E57', '#FFD6AE']];

  function build(K) {
    const { G, A, root, tall } = K, V = K.V, mat = K.mat, pal = f => PAINTS[Math.floor(f / 2) % PAINTS.length];
    /* the foot of the tower, on a round island in the clouds */
    K.add(P(CS.roundBox(FULL + 1.4, 1.6, FULL + 1.4, 0.4, 4).translate(0, -0.8, 0), (x, y) => CS.mix('#0D3FA8', '#2C7DF0', smooth(-1.6, 0, y))));
    K.add(CS.tone(CS.spin([[0.02, -9], [2.4, -7.6], [5.2, -4.6], [7.4, -2.3], [8.2, -1.8], [8.3, -1.55], [8, -1.42], [0.02, -1.4]], 48), '#F0708C', '#FFB3BE'));
    /* clouds drifting past, more of them than you will ever see at once */
    const rnd = CS.rng(3), puffs = []; { const g = CS.merge([[0, 0, 0, 1.6], [1.5, -0.2, 0.2, 1.1], [-1.5, -0.25, 0, 1.15], [0.5, 0.5, -0.3, 1.1], [2.5, -0.5, 0, 0.7], [-2.4, -0.5, 0.2, 0.7]].map(([x, y, z, r]) => CS.put(new THREE.SphereGeometry(r, 18, 12), x, y, z, 0, 0, 0, 1, 0.72, 1))); CS.tone(g, '#CBE5FF', '#FFFFFF'); const n = 34, m = K.many(g, n, CS.mat({ fog: true }), false, false); for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = 13 + rnd() * 20; puffs.push({ a, d, y: -6 + (i / n) * (FLOORS * HIGH + 16), s: 0.8 + rnd() * 1.3, v: (rnd() - 0.5) * 0.04 }); } K.puffs = m; }
    /* the care pack on its ledge at the top */
    const goalY = FLOORS * HIGH, prize = K.whole(2.1), glow = K.glow('#FFFFFF', 11), shelf = K.add(CS.tone(CS.roundBox(FULL + 0.5, 0.5, FULL + 0.5, 0.22, 4), '#0078DE', '#3FAEFF')); prize.position.y = goalY + 6.6; glow.position.y = goalY + 6.8; shelf.position.y = goalY + 5.2; shelf.visible = false;
    /* the hook that brings each slab */
    const hook = K.good('puller', 5.2, '#A9CBEA'), bits = []; K.ghost(); const lines = K.glow('#FFFFFF', 8, true, true);
    const slabGeo = (w, d, f, land) => { const [a, b] = land ? ['#FFFFFF', '#FFFFFF'] : pal(f), g = CS.roundBox(w, HIGH - 0.02, d, Math.min(0.16, w * 0.3, d * 0.3), 3), t = CS.color(a).clone(), u = CS.mix(a, b, 0.55).clone(); return P(g, (x, y, z, nx, ny) => (land ? (Math.abs(y) < 0.16 ? CS.color(CS.brand.blue) : CS.mix('#D9ECFF', '#FFFFFF', smooth(-0.5, 0.5, y))) : ny > 0.6 ? u : CS.mix(CS.shade(t, -0.16), t, smooth(-0.55, 0.45, y)))); };
    const make = (w, d, f, land) => { const m = CS.mesh(slabGeo(w, d, f, land), mat); root.add(m); return m; }, kill = m => { root.remove(m); m.geometry.dispose(); };

    const you = { x: 0, z: 0, y: 0 }, l = { you, focus: V(), span: 16 }; let tower = [], cur = null, floor = 0, exact = 0, top = 0, camY = 0, orbit = 0.62, land = 0, wob = 0, won = 0;
    const last = () => tower[tower.length - 1] || { x: 0, z: 0, w: FULL, d: FULL, y: 0 };
    const isLand = f => f % LAND === LAND - 1;
    /* each new slab comes in along the other side. The higher you are, the faster it swings */
    function next() {
      const p = last(), side = floor % 2, w = p.w, d = p.d, y = floor * HIGH + HIGH / 2; if (cur) kill(cur.m);
      cur = { m: make(w, d, floor, false), w, d, x: p.x, z: p.z, y, side, t: 0, dir: floor % 4 < 2 ? -1 : 1, from: 6.4, fall: 0 }; land = 0;
    }
    const speed = () => lerp(7.2, 17, Math.pow(floor / FLOORS, 0.8)) * K.pace();
    l.reset = full => {
      if (full) { for (const s of tower) kill(s.m); tower = []; floor = 0; exact = 0; for (const b of bits) kill(b.m); bits.length = 0; }
      else if (tower.length) { /* the slab at the top is made a little wider again, so one bad drop is not the end */ const p = last(), w = Math.max(p.w, 1.5), d = Math.max(p.d, 1.5); if (w !== p.w || d !== p.d) { kill(p.m); p.w = w; p.d = d; p.m = make(w, d, floor - 1, false); p.m.position.set(p.x, p.y, p.z); } }
      next(); won = 0;
    };
    l.say = () => ({ text: Math.max(0, FLOORS - floor) + (FLOORS - floor === 1 ? ' floor to go' : ' floors to go'), k: floor / FLOORS }); l.lost = () => 'You built ' + floor + (floor === 1 ? ' floor' : ' floors') + ' of ' + FLOORS + '.';
    l.begin = q => q.tap || q.dash;

    function drop() {
      const p = last(), s = cur, a = s.side ? 'z' : 'x', wide = s.side ? 'd' : 'w', off = s[a] - p[a], over = Math.abs(off), size = s[wide];
      if (over < EXACT) {
        /* spot on. Three in a row and it grows a little */
        s[a] = p[a]; exact++; G.sfx('ringpass', Math.min(12, exact)); K.score(50 + exact * 25, s.x, s.y + 4.4, s.z); K.you.g.kick(2.4); flash = 1; if (exact >= 3) { s.w = Math.min(FULL, s.w + 0.3); s.d = Math.min(FULL, s.d + 0.3); kill(s.m); s.m = make(s.w, s.d, floor, false); }
      } else {
        exact = 0; const left = size - over; if (left < LEAST) { bits.push({ m: s.m, x: s.x, y: s.y, z: s.z, vx: s.side ? 0 : s.dir * 3, vz: s.side ? s.dir * 3 : 0, vy: 0, r: (s.side ? 1 : -1) * Math.sign(off || 1) * 1.6, ax: s.side }); cur = null; G.sfx('fall'); K.lose(); return; }
        /* cut off what hangs over */
        const cut = over, mid = p[a] + off / 2, sx = Math.sign(off), w = s.side ? s.w : left, d = s.side ? left : s.d, cw = s.side ? s.w : cut, cd = s.side ? cut : s.d; kill(s.m); s.w = w; s.d = d; s[a] = mid; s.m = make(w, d, floor, false);
        const b = { m: make(cw, cd, floor, false), x: s.x, y: s.y, z: s.z, vx: s.side ? 0 : sx * 2.6, vz: s.side ? sx * 2.6 : 0, vy: 0, r: sx * (s.side ? 1 : -1) * 2.4, ax: s.side }; b[a] = mid + sx * (left / 2 + cut / 2); bits.push(b); G.sfx('plank'); G.sfx('thud'); K.score(10 + Math.round(20 * (left / size))); G.shake(0.12);
      }
      s.m.position.set(s.x, s.y, s.z); tower.push(s); cur = null; floor++; wob = 1; const at = s;
      K.puff(at.x, at.y - 0.4, at.z, { n: 6, v: 3, up: 0.6, s: 0.3, life: 0.4, c: '#FFFFFF' });
      if (floor >= FLOORS) { shelf.visible = true; won = 0.001; K.score(1000, 0, s.y + 3, 0); return K.win(); }
      /* a landing: wide again, but never as wide as the one before */
      if (isLand(floor)) { const n = Math.floor(floor / LAND), w = lerp(3.5, 2.4, n / 4), y = floor * HIGH + HIGH / 2, t = { x: s.x, z: s.z, w: Math.max(w, s.w), d: Math.max(w, s.d), y, m: null }; t.m = make(t.w, t.d, floor, true); t.m.position.set(t.x, y, t.z); tower.push(t); floor++; land = 1; exact = 0; G.sfx('unlock'); K.score(200, s.x, y + 1.6, s.z); G.lens.ring(s.x, y, s.z, 0.6); }
      next();
    }
    let flash = 0;
    l.step = (dt, q) => {
      if (!cur) return next(); const p = last(), s = cur, a = s.side ? 'z' : 'x'; s.t += dt;
      /* it goes in and out past the middle, and back again */
      s.pos = (s.pos === undefined ? s.from * s.dir : s.pos) - s.dir * speed() * dt; if (Math.abs(s.pos) > s.from && Math.sign(s.pos) !== s.dir) { s.pos = -s.dir * s.from; s.dir *= -1; } s[a] = p[a] + s.pos;
      if ((q.tap || q.dash) && s.t > 0.12) drop();
    };

    l.draw = dt => {
      const t = G.clock, p = last(); flash = Math.max(0, flash - dt * 2.4); wob = Math.max(0, wob - dt * 2);
      if (cur) { const out = A.at === 'ready' ? 1 : 0, a = cur.side ? 'z' : 'x'; if (A.at === 'ready' && cur.pos === undefined) cur[a] = p[a] + Math.sin(t * 1.4) * 5; cur.m.position.set(cur.x, cur.y + 0.16, cur.z); cur.m.visible = A.at !== 'caught'; const dirv = cur.side ? [0, 1] : [1, 0], sg = cur.dir || 1, half = (cur.side ? cur.d : cur.w) / 2;
        hook.visible = true; hook.position.set(cur.x + dirv[0] * sg * (half + 2.45), cur.y + 0.3, cur.z + dirv[1] * sg * (half + 2.45)); hook.rotation.y = cur.side ? (sg > 0 ? Math.PI / 2 : -Math.PI / 2) : sg > 0 ? Math.PI : 0; } else hook.visible = false;
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.vy -= 24 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.m.position.set(b.x, b.y, b.z); b.m.rotation[b.ax ? 'x' : 'z'] += b.r * dt; if (b.vy < -34) { kill(b.m); bits.splice(i, 1); } }
      puffs.forEach((c, i) => { c.a += c.v * dt; K.puffs.put(i, Math.cos(c.a) * c.d, c.y, Math.sin(c.a) * c.d, c.s, c.a); });
      /* you float over the tower, and settle on it when a slab goes in under you */
      const ty = p.y + HIGH / 2 + (tower.length ? 0 : -HIGH / 2), miss = A.at === 'caught'; if (won) won += dt; const up = won ? ease.inOut(clamp((won - 0.1) / 1)) * (goalY + 5.5 - ty) : 0; you.x = damp(you.x, p.x, 9, dt); you.z = damp(you.z, p.z, 9, dt); you.y = damp(you.y, ty + (miss || won ? 0.1 : 1.32) - wob * 0.7, 13, dt);
      const hy = won ? ty + up : you.y + Math.sin(t * 2.6) * 0.07; K.pose(dt, { x: you.x, y: hy, z: you.z + (won ? up * 0.16 : 0), yaw: orbit, scale: clamp(Math.min(p.w, p.d) / 2.6 + 0.35, 0.6, 1), lean: -0.16, stretch: wob * 0.12, happy: exact > 1 });
      lines.position.set(p.x, p.y + HIGH / 2 + 0.03, p.z); lines.scale.set(p.w * 2.5 * (1.5 - flash * 0.5), 1, p.d * 2.5 * (1.5 - flash * 0.5)); lines.material.opacity = flash * 0.9;
      prize.rotation.y = Math.sin(t * 0.7) * 0.6 + orbit; prize.position.y = goalY + 6.7 + Math.sin(t * 1.6) * 0.15; shelf.position.y = goalY + 4.1; shelf.visible = true;
      camY = damp(camY, p.y, 3.2, dt); l.focus.set(p.x, camY - 2, p.z);
    };
    /* from the side and a little above, going up with the tower */
    l.eye = (dt, eye, aim, now, k) => {
      if (now) camY = last().y; const wide = innerWidth / innerHeight, d = tall ? 27 : 21, y = camY + (won ? 4.2 * smooth(0, 1.2, won) : 1.1); orbit = 0.62 + (G.calm ? 0 : Math.sin(G.clock * 0.13) * 0.16); const far = lerp(d * 0.62, d, k);
      eye.set(Math.sin(orbit) * far, y + far * 0.44, Math.cos(orbit) * far); aim.set(0, y, 0); if (!tall && wide > 1.2) { /* room for the box and the note on the left */ const s = 1.6; eye.x -= Math.cos(orbit) * s; eye.z += Math.sin(orbit) * s; aim.x -= Math.cos(orbit) * s; aim.z += Math.sin(orbit) * s; } return tall ? 34 : 30;
    };
    l.t = { cur: () => cur, last, speed, floor: () => floor, EXACT, LEAST }; return l;
  }

  CS.LEVELS[2] = {
    name: 'Stack Up', song: 'candy', look: { table: '#8CCBFF', fog: [40, 95], sky: { top: '#1B86F5', mid: '#6BBEFF', low: '#CBE9FF', disc: 0 }, sun: { pitch: 0.86, yaw: 1.5 } }, build,
    tip: 'Drop each slab on the one below. Whatever hangs over is cut off. Drop three in a row spot on and the tower grows wider.', keys: '<kbd>Space</kbd> or a click to drop.', thumbs: 'Tap to drop.'
  };
})();
