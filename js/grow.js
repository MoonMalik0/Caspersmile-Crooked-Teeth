/* Things that grow from rules instead of being drawn: corals, stones, logs, crystals, weed, heaps of foam.
   The same seed always grows the same shape, so every player sees the same town. */
(function () {
  'use strict';
  const CS = window.CS;
  const { lerp, smooth, clamp, TAU } = CS;
  const P = CS.paint, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const G3 = (CS.grow = {});

  /* a round branch along a line of points, with a rounded end */
  const limb = (G3.limb = function (pts, rad, sides, end) {
    const rings = [], n = pts.length, side = V(1, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), t = V(0, 0, 0);
    const ring = (p, r, d) => { side.addScaledVector(d, -side.dot(d)); if (side.lengthSq() < 1e-4) side.set(0, 0, 1).addScaledVector(d, -d.z); side.normalize(); a.copy(side); b.crossVectors(a, d); rings.push(Array.from({ length: sides }, (_, i) => { const w = (i / sides) * TAU, c = Math.cos(w) * r, s = Math.sin(w) * r; return [p.x + a.x * c + b.x * s, p.y + a.y * c + b.y * s, p.z + a.z * c + b.z * s]; })); };
    for (let i = 0; i < n; i++) { t.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); ring(pts[i], rad[i], t); }
    if (end) { const p = pts[n - 1], r = rad[n - 1]; t.subVectors(pts[n - 1], pts[n - 2]).normalize(); if (sides > 4 || r > 0.03) ring(p.clone().addScaledVector(t, r * 0.62), r * 0.72, t); ring(p.clone().addScaledVector(t, r * 0.95), r * 0.12, t); }
    return CS.loft(rings, false, true);
  });

  /* a branch runs on, bends, gets thinner and splits, and every part does the same again.
     o: { h: length of the first branch, r, depth: how often it splits, split: [fewest, most], angle, bend, up, thin, short, flat: grows as a fan, sides, colors: [foot, branches, tips] } */
  G3.branches = function (seed, o) {
    o = Object.assign({ h: 0.8, r: 0.13, depth: 3, split: [2, 3], angle: 0.62, bend: 0.3, up: 0.12, thin: 0.72, short: 0.8, flat: 0, sides: 5, steps: 2, colors: ['#C93A56', '#FF6F7E', '#FFE0D6'], stems: 1 }, o);
    const rnd = CS.seeded(seed), out = [], [A, B, C] = o.colors.map(c => CS.color(c).clone());
    const run = (p, d, len, r, left) => {
      const pts = [p.clone()], rad = [r], from = 1 - (left + 1) / (o.depth + 1), to = 1 - left / (o.depth + 1), deep = o.depth - left, steps = deep > 2 ? 1 : o.steps, sides = Math.max(4, o.sides - (deep >> 1)); d = d.clone(); // thin twigs need fewer corners
      for (let i = 1; i <= steps; i++) { d.x += (rnd() - 0.5) * o.bend; d.z += (rnd() - 0.5) * o.bend * (1 - o.flat); d.y += o.up; d.normalize(); p = p.clone().addScaledVector(d, len / steps); pts.push(p); rad.push(lerp(r, r * o.thin, i / steps)); }
      const y0 = pts[0], span = pts[pts.length - 1].distanceTo(y0) || 1, g = limb(pts, rad, sides, !left); out.push(P(g, (x, y, z) => { const k = lerp(from, to, clamp(Math.hypot(x - y0.x, y - y0.y, z - y0.z) / span)); return A.clone().lerp(B, smooth(0, 0.45, k)).lerp(C, smooth(0.8, 1, k)); }));
      if (!left) return; const n = o.split[0] + Math.floor(rnd() * (o.split[1] - o.split[0] + 1)), w0 = rnd() * TAU;
      for (let k = 0; k < n; k++) { const w = o.flat ? (k % 2 ? 0 : Math.PI) + (rnd() - 0.5) * 0.5 : w0 + (k / n) * TAU + (rnd() - 0.5) * 0.7, a = o.angle * (0.7 + rnd() * 0.6), s = Math.sin(a), e = V(d.x * Math.cos(a) + Math.cos(w) * s, d.y * Math.cos(a) + 0.1, d.z * Math.cos(a) + Math.sin(w) * s * (1 - o.flat * 0.85)).normalize(); run(p, e, len * o.short * (0.8 + rnd() * 0.4), r * o.thin, left - 1); }
    };
    for (let i = 0; i < o.stems; i++) { const w = (i / o.stems) * TAU + rnd(), q = o.stems > 1 ? 0.34 : 0; run(V(Math.cos(w) * q * o.h * 0.6, -0.15, Math.sin(w) * q * o.h * 0.6), V(Math.cos(w) * q, 1, Math.sin(w) * q).normalize(), o.h * (0.85 + rnd() * 0.3), o.r, o.depth); }
    return CS.merge(out);
  };

  /* smooth lumps in space, for pushing the surface of stones about */
  const lumps = seed => { const r = CS.seeded(seed), w = Array.from({ length: 9 }, () => [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r() * TAU]); return (x, y, z, f) => { let s = 0; for (let i = 0; i < 9; i++) { const q = w[i], k = f * (1 + (i % 3) * 0.7); s += Math.sin((x * q[0] + y * q[1] + z * q[2]) * k * 2.4 + q[3]) / (1 + (i % 3)); } return s / 5; }; };
  G3.stone = function (seed, r, o) {
    o = Object.assign({ rough: 0.24, tall: 0.72, colors: ['#8E8FB4', '#D3D8EC'], fine: 2 }, o); const g = new THREE.IcosahedronGeometry(1, o.fine), p = g.attributes.position, f = lumps(seed), at = {};
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + f(x, y, z, 1.1) * o.rough; p.setXYZ(i, x * k * r, Math.max(y * k * o.tall, -0.42) * r, z * k * r); }
    /* corners that share a place share a direction, so it is smooth */
    g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); const q = at[k] || (at[k] = [0, 0, 0, []]); q[0] += n.getX(i); q[1] += n.getY(i); q[2] += n.getZ(i); q[3].push(i); } for (const k in at) { const q = at[k], l = Math.hypot(q[0], q[1], q[2]) || 1; for (const i of q[3]) n.setXYZ(i, q[0] / l, q[1] / l, q[2] / l); }
    return CS.tone(g, o.colors[0], o.colors[1]);
  };
  /* a log lying along x: ridges of bark, and rings on the cut ends */
  G3.log = function (seed, len, r, colors) {
    const c = Object.assign(['#8A4A5E', '#B86E78', '#FFE3C9', '#E8A98F'], colors), f = lumps(seed), n = 18, m = 8, rings = [], B0 = CS.color(c[0]), B1 = CS.color(c[1]);
    for (let j = 0; j <= m; j++) { const x = (j / m - 0.5) * len; rings.push(Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, k = r * (1 + (i % 3 === 0 ? 0.07 : 0) + f(x * 0.8, Math.cos(a), Math.sin(a), 1.2) * 0.13); return [x, Math.sin(a) * k, Math.cos(a) * k]; })); }
    const g = P(CS.loft(rings, false, false), (x, y, z) => B0.clone().lerp(B1, smooth(r * 0.9, r * 1.12, Math.hypot(y, z)))), end = s => [1, 0.72, 0.42].map((k, i) => P(CS.put(new THREE.CircleGeometry(r * 0.99 * k, 16), s * (len / 2 + 0.002 + i * 0.006), 0, 0, 0, (s * Math.PI) / 2), i % 2 ? c[3] : c[2]));
    return CS.merge([g, ...end(1), ...end(-1)]);
  };
  /* six-sided crystals leaning out from one spot */
  G3.crystals = function (seed, o) {
    o = Object.assign({ n: 7, h: 1.6, r: 0.24, colors: ['#FF7FB4', '#FFE2EF'], lean: 0.55 }, o); const rnd = CS.seeded(seed), out = [];
    for (let i = 0; i < o.n; i++) {
      const k = i ? 0.35 + rnd() * 0.5 : 1, h = o.h * k, r = o.r * (0.6 + k * 0.5), a = rnd() * TAU, t = i ? (0.35 + rnd() * 0.65) * o.lean : 0.06, d = i ? o.r * (0.9 + rnd()) : 0, e = 0.12 + rnd() * 0.16;
      let g = CS.loft([[1, -0.2], [1, h * (1 - e)], [0.05, h]].map(([q, y]) => Array.from({ length: 6 }, (_, j) => { const w = (j / 6) * TAU; return [Math.cos(w) * r * q, y, Math.sin(w) * r * q]; })), false, true).toNonIndexed(); g.computeVertexNormals(); g = CS.tone(g, o.colors[0], o.colors[1], o.glow || 0); out.push(CS.put(g, Math.cos(a) * d, 0, Math.sin(a) * d, Math.sin(a) * t, 0, -Math.cos(a) * t));
    }
    return CS.merge(out);
  };
  /* a vase of a sponge, open at the top */
  G3.tubes = function (seed, o) {
    o = Object.assign({ n: 5, h: 1, r: 0.2, colors: ['#5B6BE0', '#C9D0FF'] }, o); const rnd = CS.seeded(seed), out = [];
    for (let i = 0; i < o.n; i++) { const a = (i / o.n) * TAU + rnd(), h = o.h * (0.45 + rnd() * 0.6), r = o.r * (0.75 + rnd() * 0.5), d = i ? o.r * 1.7 : 0; out.push(CS.put(CS.tone(CS.spin([[r * 0.62, -0.15], [r * 0.72, h * 0.3], [r, h * 0.8], [r * 1.06, h], [r * 0.82, h * 1.02], [r * 0.6, h * 0.8], [0.01, h * 0.55]], 9), o.colors[0], o.colors[1]), Math.cos(a) * d, 0, Math.sin(a) * d, Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22)); }
    return CS.merge(out);
  };
  /* ribbons of weed. They move with the water: use with sway */
  G3.weed = function (seed, o) {
    o = Object.assign({ n: 6, h: 1.5, w: 0.13, colors: ['#0F8F7D', '#7DF0C8'] }, o); const rnd = CS.seeded(seed), pos = [], idx = [], m = 6;
    for (let i = 0; i < o.n; i++) { const a = rnd() * TAU, d = rnd() * 0.32, h = o.h * (0.55 + rnd() * 0.55), t = rnd() * TAU, base = pos.length / 3; for (let j = 0; j <= m; j++) { const k = j / m, w = o.w * Math.sin(Math.PI * Math.min(0.96, 0.18 + k * 0.8)), b = Math.sin(k * 5 + t) * 0.1 * k, x = Math.cos(a) * d + Math.cos(t) * b + Math.cos(a) * k * k * 0.3, z = Math.sin(a) * d + Math.sin(t) * b + Math.sin(a) * k * k * 0.3; pos.push(x - Math.sin(t) * w, k * h - 0.1, z + Math.cos(t) * w, x + Math.sin(t) * w, k * h - 0.1, z - Math.cos(t) * w); if (j < m) { const q = base + j * 2; idx.push(q, q + 1, q + 3, q, q + 3, q + 2, q, q + 3, q + 1, q, q + 2, q + 3); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const nn = new Float32Array(pos.length); for (let i = 1; i < nn.length; i += 3) nn[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); return CS.tone(g, o.colors[0], o.colors[1]);
  };
  /* a heap of foam: every bubble rests against the ones already there */
  G3.foam = function (seed, o) {
    o = Object.assign({ n: 16, r: 0.5, w: 1, colors: ['#CFEFFB', '#FFFFFF'] }, o); const rnd = CS.seeded(seed), list = [[0, 0.1, 0, o.r]], out = [];
    for (let t = 0; list.length < o.n && t < 200; t++) { const q = list[(rnd() * list.length) | 0], a = rnd() * TAU, e = rnd() * 1.2 - 0.25, r = o.r * (0.35 + rnd() * 0.6), d = (q[3] + r) * 0.72, x = q[0] + Math.cos(a) * Math.cos(e) * d * o.w, y = q[1] + Math.sin(e) * d, z = q[2] + Math.sin(a) * Math.cos(e) * d * o.w; if (y < -r * 0.4 || list.some(k => Math.hypot(k[0] - x, k[1] - y, k[2] - z) < (k[3] + r) * 0.55)) continue; list.push([x, y, z, r]); }
    list.forEach(([x, y, z, r]) => out.push(CS.put(new THREE.IcosahedronGeometry(r, 2), x, y, z))); const g = CS.merge(out.map(q => P(q, '#FFFFFF'))); return CS.tone(g, o.colors[0], o.colors[1]);
  };

  /* ---------- a campfire to warm up at: stones, logs, seats, and a fire you can stoke, put out and glide over ----------
     o: { x, z, yaw, colors: names from CS.FLAMES that it goes through, seats, hint } */
  CS.campfire = function (W, G, o) {
    const K = W.K, y = K.y(o.x, o.z), names = o.colors || ['amber', 'blue', 'pink', 'aqua', 'violet'], S = o.s || 1; let hue = 0, flare = 0, lit = true;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, r = 1.12 * S; K.deco(G3.stone(300 + i, 0.33 * S + 0.05 * ((i * 7) % 3)), o.x + Math.cos(a) * r, K.y(o.x + Math.cos(a) * r, o.z + Math.sin(a) * r) + 0.08, o.z + Math.sin(a) * r, a * 2.3); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; K.deco(G3.log(320 + i, 1.45 * S, 0.13 * S), o.x + Math.cos(a) * 0.36 * S, y + 0.34 * S, o.z + Math.sin(a) * 0.36 * S, -a, 1, 0, 0.62); }
    K.deco(P(new THREE.CylinderGeometry(0.98 * S, 1.02 * S, 0.1, 22), '#4A3555'), o.x, y + 0.03, o.z);
    (o.seats || []).forEach(([a, d], i) => { const x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, g = K.y(x, z); K.deco(G3.log(340 + i, 2.1, 0.34), x, g + 0.28, z, -a + Math.PI / 2); K.hard({ type: 'box', x, z, hx: 1.05, hz: 0.32, yaw: -a + Math.PI / 2, y0: g - 0.5, y1: g + 0.6, thin: true }); });
    K.hard({ type: 'cyl', x: o.x, z: o.z, r: 1.22 * S, y0: y - 1, y1: y + 0.36, thin: true });
    const fire = K.fire({ x: o.x, y: y + 0.16, z: o.z, s: 1.75 * S, color: names[0], embers: 22, smoke: 12, heat: 1, light: 10 * S, power: 1.4, cards: 4, r: 0.42 });
    const lift = { on: true, x: o.x, z: o.z, r: 1.7 * S, y0: y + 0.5, y1: y + 8.5, v: 8.5, pull: 1.5 }; W.lifts.push(lift);
    const light = () => { lit = true; lift.on = true; fire.set(true); G.sfx('whoosh'); };
    W.uses.push({ x: o.x, y, z: o.z, r: 3.1 * S, top: 3.2 * S, verb: 'Stoke', ready: () => true, label: () => (lit ? 'Stoke the fire' : 'Light the fire'), act() { if (!lit) return light(); hue = (hue + 1) % names.length; fire.tint(names[hue]); fire.set(false, true); fire.k = 0.75; fire.set(true); flare = 1; G.sfx('whoosh'); G.tip('hotair', 'Hot air rises. Glide over the fire and see.'); } });
    /* a slam puts it out */
    const old = W.onSlam; W.onSlam = (x, sy, z) => { if (old) old(x, sy, z); if (!lit || Math.hypot(x - o.x, z - o.z) > 4 || Math.abs(sy - y) > 3) return; lit = false; lift.on = false; fire.set(false); G.sfx('fizzle'); G.fx.spray({ x: o.x, y: y + 0.4, z: o.z, n: 26, life: 1.8, size: [0.5, 2.2], v: [0, 1.9, 0], fan: 1.2, r: 0.7, wob: 0.5, color: ['#C9CCE6', '#E8ECFA'], a: 0.6, soft: 0.8 }); };
    W.parts.push(dt => { flare = Math.max(0, flare - dt * 0.9); fire.big = 1 + flare * 0.5; });
    return fire;
  };
  /* ---------- what grows round the town: coral trees on the slopes, corals, sponges and weed in the shallows, stones on the beach ---------- */
  CS.townGrowth = function (W, G) {
    const K = W.K, rnd = CS.seeded(4711), used = [], clear = (x, z, pad) => !W.cols.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || c.r1 || Math.hypot(c.hx || 0, c.hz || 0)) + pad) && !used.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + pad) && Math.hypot(x - G.places.falls.x + 4.4, z - G.places.falls.z) > 7;
    /* n places where the ground is between y0 and y1 */
    const spread = (n, y0, y1, gap, size, pad) => { const out = []; for (let i = 0; i < n * 90 && out.length < n; i++) { const x = (rnd() * 2 - 1) * 84, z = (rnd() * 2 - 1) * 84, y = CS.heightAt(x, z); if (y < y0 || y > y1 || out.some(q => Math.hypot(q[0] - x, q[1] - z) < gap) || !clear(x, z, pad)) continue; out.push([x, z, rnd() * TAU, lerp(size[0], size[1], rnd())]); } return out; };
    const third = (list, i) => list.filter((_, k) => k % 3 === i), quiet = { cast: false, see: 0 };
    const trees = [[11, '#D8324F', '#FF5C6E', '#FFB0AE'], [12, '#E2571E', '#FF9A3F', '#FFD792'], [13, '#8A3FC4', '#B972EC', '#DDB6FA']].map(([s, ...c]) => G3.branches(s, { h: 0.62, r: 0.17, depth: 5, split: [2, 2], sides: 6, steps: 2, stems: 3, angle: 0.5, bend: 0.4, thin: 0.8, short: 0.83, up: 0.16, colors: c })), at = spread(15, 0.9, 2.3, 10, [0.85, 1.35], 2.6);
    trees.forEach((g, i) => K.many(g, third(at, i), { sink: 0.26 })); at.forEach(q => { K.post(q[0], q[1], 0.26 * q[3], 1.6); used.push([q[0], q[1], 0.6]); });
    const small = [[21, '#E8506A', '#FF8FA0', '#FFF0EC'], [22, '#F0932E', '#FFC066', '#FFF6DC'], [23, '#8A62E4', '#C3A0FF', '#F6EEFF']].map(([s, ...c]) => G3.branches(s, { h: 0.42, r: 0.09, depth: 3, split: [2, 2], sides: 5, steps: 1, stems: 4, angle: 0.62, thin: 0.8, short: 0.84, colors: c })), reef = spread(48, -1.9, -0.35, 2.6, [0.8, 1.5], 0.6); small.forEach((g, i) => K.many(g, third(reef, i), quiet)); reef.forEach(q => used.push([q[0], q[1], 0.5]));
    const vases = [[31, '#2A3FC0', '#7F97FF'], [32, '#067A74', '#3FE0BC'], [33, '#C21F5E', '#FF7FAE']].map(([s, a, b]) => G3.tubes(s, { h: 0.95, colors: [a, b] })), vs = spread(24, -1.8, -0.4, 3.4, [0.7, 1.3], 0.8); vases.forEach((g, i) => K.many(g, third(vs, i), quiet)); vs.forEach(q => used.push([q[0], q[1], 0.5]));
    K.many(G3.weed(41, {}), spread(54, -2.6, -0.7, 1.8, [0.7, 1.4], 0.4), { cast: false, see: 0, sway: 0.13, bend: true });
    const st = spread(60, -0.5, 1.0, 2.4, [0.55, 1.3], 0.5); [51, 52, 53].forEach((s, i) => K.many(G3.stone(s, 0.36, { fine: 1, colors: ['#A8A1F4', '#E9E6FF'] }), third(st, i), { cast: false, see: 0, sink: 0.02 }));
    /* smoke from the chimneys, which follows the houses as they straighten. The third house snores instead */
    const pot = V(0, 0, 0), pots = G.town.houses.filter((h, i) => h.chimney && i !== 2).map(h => ({ h, e: K.steam({ n: 9, r: 0.2, life: 5.2, size: [0.45, 2.1], v: [0.5, 1, 0.15], color: ['#DCD6EC', '#FFFFFF'], a: 0.42, soft: 0.5, far: 110 }) })); let wait = 0;
    W.parts.push(dt => { if ((wait -= dt) > 0) return; wait = 0.2; for (const q of pots) { pot.set(q.h.chimney.x, q.h.chimney.y, q.h.chimney.z).applyMatrix4(q.h.tilt.matrixWorld); q.e.move(pot.x, pot.y, pot.z); } });
    /* mist where the waterfall meets its pool */
    const f = G.places.falls; K.steam({ x: f.x - 1.7, y: 2.9, z: f.z, n: 34, r: 2.5, out: 1.7, life: 2.1, size: [0.8, 3], v: [-0.5, 1.5, 0], up: -0.6, a: 0.5 });
  };
  /* ---------- for the worlds: torches, candles, gas rings, steam, and planting ---------- */
  CS.kitParts.push(function (K, W, G) {
    const used = [];
    /* is there room at (x, z)? pad: metres to whatever stands there already */
    K.room = (x, z, pad) => !W.cols.some(c => Math.hypot(c.x - x, c.z - z) < (c.r || c.r1 || Math.hypot(c.hx || 0, c.hz || 0)) + pad) && !used.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + pad);
    /* plants shapes where there is room: { ok(x, z, height, slope), size, gap, pad, seed, sway, cast, sink, post: how thick a post to stand in it, x, z, r } */
    K.grow = (geos, n, o) => {
      o = Object.assign({ size: [0.8, 1.3], gap: 4, pad: 1, seed: 9, sink: 0.05, ok: () => true }, o); const s = { n, gap: o.gap, size: o.size, seed: o.seed, ok: (x, z, h, q) => o.ok(x, z, h, q) && K.room(x, z, o.pad) }; for (const k of ['x', 'z', 'r']) if (o[k] !== undefined) s[k] = o[k];
      const t = K.scatter(s); geos.forEach((g, i) => K.many(g, t.filter((_, k) => k % geos.length === i), { cast: !!o.cast, see: o.cast ? 2 : 0, sway: o.sway, sink: o.sink })); t.forEach(q => { if (o.post) K.post(q[0], q[1], o.post * q[3], 1.5 * q[3]); used.push([q[0], q[1], 0.6]); }); return t;
    };
    K.steam = o => K.emit(Object.assign({ n: 14, life: 3.4, shape: 'puff', size: [0.8, 2.8], v: [0.15, 1.1, 0.05], fan: 0.22, r: 1, wob: 0.5, color: ['#FFFFFF', '#FFFFFF'], a: 0.28, soft: 1, spin: 0.3, fade: [0.22, 0.4] }, o));
    /* a bowl of fire on a post: { x, z, y, color, s, tall, light, power, a: post colour, b: bowl colour, free: nobody can bump into it } */
    K.torch = o => {
      o = Object.assign({ color: 'amber', s: 1.3, tall: 1.4, a: K.pal.b, b: K.pal.c, embers: 8, loud: 0.3, power: 0.8 }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); const w = 0.4 * o.s, t = o.tall;
      K.deco(CS.merge([P(CS.spin([[w * 0.85, -0.3], [w * 0.85, 0.08], [w * 0.34, 0.2], [w * 0.24, Math.min(0.5, t * 0.5)], [w * 0.22, t]], 14), o.a), P(CS.spin([[w * 0.22, t - 0.04], [w * 0.5, t + 0.03], [w, t + w * 0.5], [w * 1.16, t + w], [w * 1.02, t + w * 1.05], [w * 0.86, t + w * 0.66], [0.01, t + w * 0.5]], 18), o.b)]), o.x, o.y, o.z);
      if (!o.free) K.post(o.x, o.z, 0.26, t + w, o.y); return K.fire(Object.assign({}, o, { y: o.y + t + w * 0.7, wide: 0.8, light: o.light || o.s * 4.6 }));
    };
    /* a candle that has been burning for a while: { x, z, y, r, h, color, flame, s, seed, glass: [radius, height], light, free } */
    K.candle = o => {
      o = Object.assign({ r: 0.5, h: 1.6, color: '#FFF3DF', flame: 'amber', seed: 1, power: 0.7 }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); const { r, h } = o, rnd = CS.seeded(500 + o.seed), n = 26, w = [rnd() * TAU, rnd() * TAU], edge = a => h + r * (0.1 * Math.sin(a * 2 + w[0]) + 0.07 * Math.sin(a * 5 + w[1])), ring = (k, y) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [Math.cos(a) * r * k, typeof y === 'function' ? y(a) : y, Math.sin(a) * r * k]; });
      const wax = [CS.loft([ring(1.03, -0.1), ring(1.02, h * 0.3), ring(1, h * 0.7), ring(1, a => edge(a) - r * 0.12), ring(0.93, edge), ring(0.8, a => edge(a) - r * 0.08), ring(0.6, h - r * 0.24), ring(0.05, h - r * 0.26)], false, true)];
      for (let i = 0; i < 6; i++) { const a = rnd() * TAU, l = Math.min(h * 0.75, r * (0.5 + rnd() * 1.7)), q = r * (0.1 + rnd() * 0.07); wax.push(CS.put(limb([V(0, 0, 0), V(0, -l * 0.5, 0), V(0, -l, 0)], [q * 0.7, q * 0.8, q * 1.25], 7, true), Math.cos(a) * r * 0.97, edge(a) - r * 0.1, Math.sin(a) * r * 0.97)); }
      K.deco(CS.merge([CS.tone(CS.merge(wax.map(g => P(g, '#FFFFFF'))), CS.shade(o.color, -0.16), o.color), P(new THREE.CylinderGeometry(r * 0.05, r * 0.06, r * 0.5, 6).translate(0, h - r * 0.05, 0), '#4A3555')]), o.x, o.y, o.z);
      if (o.glass) { const [gr, gh] = o.glass, m = new THREE.Mesh(CS.spin([[gr * 0.9, 0.04], [gr, gh * 0.2], [gr * 1.02, gh * 0.6], [gr * 0.94, gh]], 34).toNonIndexed(), CS.glass({ color: '#EAF6FF', mid: 0.06, edge: 0.7, pow: 2.6 })); m.geometry.computeVertexNormals(); m.material.side = THREE.DoubleSide; m.position.set(o.x, o.y, o.z); m.renderOrder = 8; W.root.add(m); }
      if (!o.free) K.post(o.x, o.z, (o.glass ? o.glass[0] : r) + 0.05, o.glass ? o.glass[1] : h, o.y);
      return K.fire({ x: o.x, y: o.y + h - r * 0.02, z: o.z, s: o.s || r * 2.2, color: o.flame, cards: 2, r: 0.08, wide: 0.52, light: o.light || (o.s || r * 2.2) * 4.5, power: o.power, loud: 0 });
    };
    /* a ring of small gas flames: { x, z, y, r, n, s, color } */
    K.hob = o => {
      o = Object.assign({ n: 14, s: 0.85, color: 'blue' }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); K.deco(P(new THREE.TorusGeometry(o.r, 0.13, 8, 56).rotateX(Math.PI / 2), '#2A3354'), o.x, o.y + 0.1, o.z);
      return K.fire({ x: o.x, y: o.y + 0.12, z: o.z, s: o.s, color: o.color, ring: o.r, cards: o.n, wide: 0.62, light: o.r + 3, power: 0.7, loud: 0.35 });
    };
  });
})();
