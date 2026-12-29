/* Sticky Valley, the world made of sweets. The first door leads here.
   Seven aligners: on the cake, across the lollipops, above the fizz, with the gummy bears, in the toffee pit, up in the candy clouds, down the ring run.
   The boss is the Big Jawbreaker. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, ease, TAU } = CS;
  const P = CS.paint;
  const PINK = '#F0528E', ROSE = '#FFB3CF', CREAM = '#FFF3DF', MINT = '#5FE0C4', LEMON = '#FFD84D', GRAPE = '#9A6BF2', CHOC = '#7A4638', WAFER = '#EDB675', RED = '#EE3E57', INK = '#2B2050', WHITE = '#FFFFFF';
  const STACK = { x: 0, z: 20 }, CAKE = { x: -34, z: 42 }, LAKE = { x: -52, z: 5, r: 17 }, BAY = { x: 62, z: 13, r: 19 }, DEN = { x: 34, z: 46 }, PIT = { x: -42, z: -34 }, HILL = { x: 47, z: -42, top: 15 }, ARENA = { x: 0, z: -56, y: 6, r: 15 }, CLOUD = { x: 30, y: 25, z: -6 };
  const river = x => -11 + Math.sin(x / 15) * 4;

  /* ---------- the ground ---------- */
  const PADS = [[0, 60, 7, 9, 3.2], [STACK.x, STACK.z, 14, 9, 3.2], [CAKE.x, CAKE.z, 13, 8, 3.2], [DEN.x, DEN.z, 9, 8, 3.6], [22, -27, 5, 5, 3.4], [PIT.x, PIT.z, 11.5, 6, 1.4], [ARENA.x, ARENA.z, 21, 8, ARENA.y]];
  function height(x, z) {
    const pd = Math.hypot(x - PIT.x, z - PIT.z), rim = 2.6 * smooth(12.4, 14.6, pd) * smooth(20, 16, pd) * smooth(0.32, 0.6, Math.abs(CS.angDiff(Math.atan2(z - PIT.z, x - PIT.x), 0.12)));
    const a = Math.atan2(z, x), R = 77 + Math.sin(a * 3 + 0.6) * 3.4 + Math.sin(a * 5 + 2) * 2.2, d = Math.hypot(x, z), isle = smooth(R, R - 12, d);
    let h = lerp(-5, 3.1, isle) + (CS.fbm(x * 0.05 + 9, z * 0.05 + 3) - 0.5) * 2 * isle;
    h = lerp(h, HILL.top, smooth(27, 5.5, Math.hypot(x - HILL.x, z - HILL.z)));
    for (const [px, pz, r, b, y] of PADS) h = lerp(h, y, smooth(r + b, r, Math.hypot(x - px, z - pz)));
    h += rim; h = lerp(h, -2.6, smooth(6.4, 2.8, Math.abs(z - river(x))));
    h = lerp(h, -3, smooth(LAKE.r + 1, LAKE.r - 5, Math.hypot(x - LAKE.x, z - LAKE.z)));
    return lerp(h, -3, smooth(BAY.r + 1, BAY.r - 5, Math.hypot(x - BAY.x, z - BAY.z)));
  }
  const rgb = h => { const c = CS.color(h); return [Math.round(Math.pow(c.r, 1 / 2.2) * 255), Math.round(Math.pow(c.g, 1 / 2.2) * 255), Math.round(Math.pow(c.b, 1 / 2.2) * 255)]; };
  const mixc = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

  /* ---------- sweets ---------- */
  /* a ball with a swirl on it, facing z. The columns of the shape bend with the swirl, so its edges come out clean. n: how many arms, k: how far they bend */
  const swirl = (r, a, b, n, k) => {
    n = n || 3; k = k || 2; const rings = [], cols = CS.bands(n), J = 22;
    for (let j = 0; j <= J; j++) { const u = (j / J) * Math.PI, q = Math.max(0.012, Math.sin(u)) * r, z = Math.cos(u) * r; rings.push(cols.at.map(c => { const t = c - (q / r) * k; return [Math.cos(t) * q, Math.sin(t) * q, z]; })); }
    return cols.paint(CS.loft(rings, true, true), a, b);
  };
  const lolly = (a, b) => CS.merge([P(CS.spin([[0.13, -0.4], [0.13, 5]], 10), WHITE), CS.put(swirl(1.5, a, b, 3, 2.2), 0, 5.6, 0, 0, 0, 0, 1, 1, 0.32)]);
  const gumdrop = (c, r) => CS.tone(CS.spin([[r * 0.92, 0], [r, r * 0.12], [r * 0.9, r * 0.62], [r * 0.62, r * 1.02], [r * 0.24, r * 1.2], [0.02, r * 1.23]], 26), CS.shade(c, -0.12), CS.shade(c, 0.26));
  /* a candy cane with its foot at y = 0. The stripes wind round it */
  const cane = (h, r, a, b) => {
    const hook = h * 0.22, n = 48, up = h - hook, len = up + Math.PI * hook * 0.94, cols = CS.bands(2), rings = [];
    for (let j = 0; j <= n + 1; j++) {
      const s = Math.min(1, j / n) * len, end = j > n ? 0.55 : 1, t = s > up ? (s - up) / hook : 0, e = j > n ? r * 0.5 : 0, cx = (s > up ? hook - Math.cos(t) * hook : 0) + Math.sin(t) * e, cy = (s > up ? up + Math.sin(t) * hook : s) + Math.cos(t) * e;
      rings.push(cols.at.map(c => { const q = c + s / (r * 1.7), u = Math.cos(q) * r * end, v = Math.sin(q) * r * end; return [cx + u * Math.cos(t), cy - u * Math.sin(t), v]; }));
    }
    return cols.paint(CS.loft(rings, true, true), a, b);
  };
  const donut = (r, t, c, top) => {
    const n = 90, m = 9, rings = Array.from({ length: m + 1 }, (_, j) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, w = 0.26 + 0.12 * Math.sin(a * 7) + 0.07 * Math.sin(a * 11 + 1), u = lerp(-w, Math.PI + w * 0.8, j / m), q = t * 1.07; return [Math.cos(a) * (r + Math.cos(u) * q), t + Math.sin(u) * q, Math.sin(a) * (r + Math.cos(u) * q)]; }));
    return CS.merge([P(new THREE.TorusGeometry(r, t, 20, 44).rotateX(Math.PI / 2).translate(0, t, 0), c), CS.tone(CS.loft(rings, false, false), CS.shade(top, -0.1), top)]);
  };
  /* icing over the top of something round, running down the side in drips. d: how far the longest drip runs */
  const icing = (r, h, d, c) => {
    const n = 132, dark = CS.shade(c, -0.1), low = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, k = Math.round(r * 2.6); return h - d * (0.3 + 0.7 * Math.pow(Math.abs(Math.cos((a * k) / 2)), 0.6) * (0.55 + 0.45 * Math.sin(a * 5 + r) * Math.cos(a * 3 + 1))); });
    const ring = (q, y) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [Math.cos(a) * q, typeof y === 'number' ? y : y(low[i]), Math.sin(a) * q]; });
    return P(CS.loft([ring(r - 0.05, l => l + 0.02), ring(r + 0.13, l => l), ring(r + 0.21, l => l + 0.16), ring(r + 0.19, l => lerp(l, h, 0.45) + 0.1), ring(r + 0.14, h - 0.14), ring(r + 0.02, h + 0.02), ring(r - 0.22, h + 0.05)], false, true), (x, y) => CS.mix(dark, c, smooth(h - d, h - d * 0.2, y)));
  };
  /* one tier of a cake: sponge, a line of cream, and icing */
  const tier = (r, h, sponge, top) => CS.merge([P(CS.spin([[r * 0.985, 0], [r, h * 0.05], [r, h * 0.24], [r, h * 0.98], [0.02, h * 0.98]], 72), sponge), P(CS.spin([[r, h * 0.23], [r + 0.12, h * 0.25], [r + 0.12, h * 0.35], [r, h * 0.37]], 72), WHITE), icing(r, h, h * 0.42, top)]);
  const bear = c => { const g = (r, x, y, z, sx, sy, sz) => CS.put(new THREE.SphereGeometry(r, 18, 14), x, y, z, 0, 0, 0, sx || 1, sy || 1, sz || 1), a = CS.shade(c, -0.1), b = CS.shade(c, 0.28), t = q => P(q, (x, y) => CS.mix(a, b, smooth(0.1, 1.5, y)));
    return CS.merge([t(g(0.42, 0, 0.52, 0, 1, 1.12, 0.86)), t(g(0.36, 0, 1.16, 0.03)), t(g(0.14, 0.25, 1.46, 0)), t(g(0.14, -0.25, 1.46, 0)), t(g(0.15, 0, 1.08, 0.32, 1.1, 0.8, 0.7)), t(g(0.15, 0.38, 0.72, 0.18, 0.9, 1, 1.3)), t(g(0.15, -0.38, 0.72, 0.18, 0.9, 1, 1.3)), t(g(0.18, 0.24, 0.16, 0.2, 1, 0.9, 1.4)), t(g(0.18, -0.24, 0.16, 0.2, 1, 0.9, 1.4))]); };
  CS.sweets = { swirl, lolly, gumdrop, cane, donut, bear };          // Mint Run uses these too
  const cloudGeo = (list, a, b) => CS.merge(list.map(([x, y, z, r]) => CS.tone(CS.put(new THREE.SphereGeometry(r, 22, 16), x, y, z, 0, 0, 0, 1, 0.74, 1), a, b)));
  function house(K, x, z, yaw, hue) {
    const y = K.y(x, z), g = [], w = 6.4, d = 5.4, h = 4.4;
    g.push(CS.tone(CS.roundBox(w, h, d, 0.45).translate(0, h / 2 - 0.1, 0), '#D79352', WAFER));
    for (const s of [1, -1]) { g.push(P(CS.put(CS.roundBox(4.9, 0.55, d + 1.3, 0.25), s * 1.72, h + 1.36, 0, 0, 0, -s * 0.72), WHITE)); for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) g.push(P(CS.put(new THREE.SphereGeometry(0.36, 14, 8), s * (1.1 + k * 1.75), h + 2.18 - k * 1.52, -2.2 + i * 1.47, 0, 0, -s * 0.72, 1, 0.55, 1), [hue, MINT, LEMON, GRAPE][(i + k) % 4])); }
    g.push(CS.tone(CS.put(CS.roundBox(3.4, 3.4, d - 0.1, 0.1), 0, h + 0.2, 0, 0, 0, Math.PI / 4), '#D79352', WAFER));
    g.push(P(CS.archSlab(1.9, 2.7, 0.3).translate(0, 0, d / 2), hue), P(CS.archSlab(2.4, 3, 0.16).translate(0, 0, d / 2), WHITE), P(new THREE.SphereGeometry(0.13, 10, 8).translate(0.6, 1.3, d / 2 + 0.36), LEMON));
    for (const s of [1, -1]) g.push(P(CS.put(new THREE.TorusGeometry(0.58, 0.17, 10, 26), s * 2.1, 2.5, d / 2), WHITE), P(new THREE.CircleGeometry(0.56, 24).translate(s * 2.1, 2.5, d / 2 + 0.03), '#8A3B2A'), P(CS.put(new THREE.SphereGeometry(0.4, 14, 10), s * (w / 2 - 0.1), 0.2, d / 2 + 0.1), s > 0 ? PINK : MINT));
    g.push(P(new THREE.TorusGeometry(0.46, 0.15, 10, 22).translate(0, h + 1.2, d / 2 + 0.05), hue));
    K.deco(CS.merge(g), x, y, z, yaw); K.block({ x, z, top: y + h + 1.6, w: w - 0.2, d: d - 0.2, h: h + 2.6, yaw, geo: null });
  }

  CS.addWorld({
    id: 'candy', name: 'Sticky Valley', need: 1, piece: 0, keys: ['cake', 'lolly', 'fizz', 'bears', 'pit', 'cloud', 'rings'],
    kind: 'day', song: 'candy', half: 88, sea: 0, fall: -20, drops: ['#FFB3CF', '#F0528E'], pal: { a: ROSE, b: CREAM, c: PINK, d: INK },
    hello: 'The Sweet Stack is about to topple. Seven aligners will pull it straight.',
    air: { clouds: 0.3, ripples: 0.4, reach: 2.4, top: '#35A6FF', mid: '#93D3FF', low: '#FFE4EE', under: '#FFB9D2', fog: [105, 330], sun: { color: '#FFF2E0', power: 2.35, yaw: 0.72, pitch: 0.8 }, hemi: { sky: '#E3F1FF', ground: '#FFC4D8', power: 1.95 }, rim: '#FFF0F6' },
    hum: { sea: 0.2, fizz: near => near(LAKE, 36) * 0.6 },
    spawn: { x: 0, z: 60, yaw: Math.PI, door: [-8.4, 60.5, 1.75] },
    door: {
      frame: PINK, trim: WHITE, flame: 'pink',
      art(g, w, h) {
        const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#35A6FF'); s.addColorStop(0.5, '#A9DCFF'); s.addColorStop(0.7, '#FFE4EE'); g.fillStyle = s; g.fillRect(0, 0, w, h);
        const hill = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * w, y * h, rx * w, ry * h, 0, 0, TAU); g.fill(); }; hill(0.12, 0.8, 0.5, 0.2, '#FF9CC0'); hill(0.95, 0.84, 0.56, 0.22, '#FF86B3'); hill(0.5, 1.02, 0.9, 0.28, '#FFC9DC');
        const pop = (x, y, r, a, b) => { g.fillStyle = WHITE; g.fillRect(x * w - 5, y * h, 10, h * 0.34); for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? a : b; g.beginPath(); g.moveTo(x * w, y * h); g.arc(x * w, y * h, r * w, (i / 12) * TAU, ((i + 1) / 12) * TAU + 0.01); g.fill(); } }; pop(0.24, 0.56, 0.13, PINK, WHITE); pop(0.78, 0.6, 0.11, GRAPE, WHITE);
        [[0.5, 0.86, 0.2, CHOC], [0.52, 0.78, 0.17, PINK], [0.47, 0.705, 0.15, MINT], [0.51, 0.64, 0.12, LEMON], [0.48, 0.585, 0.09, WHITE], [0.5, 0.54, 0.05, RED]].forEach(([x, y, r, c]) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * w, y * h, r * w, r * w * 0.36, 0, 0, TAU); g.fill(); });
      }
    },

    build(W, K, G) {
      const has = k => W.items && W.items.list.some(o => o.key === k && o.found), top = (x, z) => K.y(x, z);

      /* ================= land, syrup and lemonade ================= */
      const shore = rgb('#FFE3B4'), a1 = rgb('#FFB9D1'), a2 = rgb('#FFCFE0'), steep = rgb('#F285AE'), ice = rgb('#FFFFFF');
      K.ground({
        height,
        color(x, z, h, s, n) { let c = mixc(a1, a2, smooth(0.35, 0.65, n)); c = mixc(c, steep, smooth(0.62, 1.05, s) * 0.8); c = mixc(c, ice, smooth(10.5, 12.5, h + (n - 0.5) * 3)); return mixc(shore, c, smooth(0.7, 1.7, h + (n - 0.5) * 0.8)); },
        draw(g) {
          const path = (pts, w) => { for (const [c, k] of [['#F4CE97', w + 0.7], ['#FFEFD2', w]]) { g.strokeStyle = c; g.lineWidth = k; g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) { const m = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; g.quadraticCurveTo(...pts[i], ...(i === pts.length - 2 ? pts[i + 1] : m)); } if (pts.length === 2) g.lineTo(...pts[1]); g.stroke(); } };
          path([[0, 66], [1, 50], [-1, 40], [0, 30]], 4.4); path([[0, 14], [0, 4], [0, -3]], 4.2); path([[0, -19], [0, -28], [0, -44]], 4.2); path([[-10, 28], [-20, 36], [-27, 38]], 3.4); path([[10, 28], [22, 40], [31, 45]], 3.4); path([[-12, 18], [-26, 13], [-35, 8]], 3.2); path([[12, 18], [28, 17], [42, 14]], 3.2);
          path([[0, -22], [-16, -28], [-30, -32]], 3.2); path([[0, -24], [14, -27], [22, -27], [33, -31], [44, -39]], 3.2);
          /* the square: a swirl of pink and white round the stack */
          g.save(); g.translate(STACK.x, STACK.z); g.fillStyle = '#FFEFD2'; g.beginPath(); g.arc(0, 0, 13.6, 0, TAU); g.fill(); g.fillStyle = '#FF9CC0';
          for (let i = 0; i < 12; i++) { g.beginPath(); for (let k = 0; k <= 20; k++) { const r = 4 + (k / 20) * 8.9, a = (i / 12) * TAU + r * 0.075; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } for (let k = 20; k >= 0; k--) { const r = 4 + (k / 20) * 8.9, a = ((i + 0.5) / 12) * TAU + r * 0.075; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); } g.restore();
          g.fillStyle = '#6E3D31'; g.beginPath(); g.arc(PIT.x, PIT.z, 12.4, 0, TAU); g.fill(); g.fillStyle = '#8A4F3E'; g.beginPath(); g.arc(PIT.x, PIT.z, 11.2, 0, TAU); g.fill();
          g.fillStyle = '#FFF3DF'; g.beginPath(); g.arc(ARENA.x, ARENA.z, 17.6, 0, TAU); g.fill();
        }
      });
      K.liquid({ y: 0, land: W.land, shallow: '#FF8FB8', mid: '#F0528E', deep: '#C22E6A', foam: '#FFE3EE', glint: '#FFFFFF', flow: 0.6, thick: 0.8 });
      K.liquid({ y: 0.05, x: LAKE.x, z: LAKE.z, r: LAKE.r + 2, land: W.land, shallow: '#FFF7C9', mid: '#FFE066', deep: '#F6BE1A', foam: WHITE, glint: WHITE, flow: 1.4, thick: 0.7 });
      K.motes({ x: LAKE.x, z: LAKE.z, r: LAKE.r - 3, y0: 0.1, y1: 5, n: 60, size: 0.24, color: '#FFF9DC', speed: 0.4 });

      /* ================= planting ================= */
      const dry = (x, z, h, s) => h > 1.8 && s < 0.6 && Math.hypot(x - STACK.x, z - STACK.z) > 17 && Math.hypot(x - CAKE.x, z - CAKE.z) > 13 && Math.hypot(x - DEN.x, z - DEN.z) > 9 && Math.hypot(x - PIT.x, z - PIT.z) > 15 && Math.hypot(x - ARENA.x, z - ARENA.z) > 24 && Math.hypot(x - 22, z + 27) > 7 && Math.abs(x) > 5 && Math.hypot(x - HILL.x, z - HILL.z) > 9;
      [[PINK, WHITE, 5], [GRAPE, '#F1E6FF', 6], ['#2FA6FF', WHITE, 7]].forEach(([a, b, s]) => { const t = K.scatter({ n: 9, gap: 7, size: [0.8, 1.35], seed: s, ok: dry }); K.many(lolly(a, b), t, { cast: true }); t.forEach(q => K.post(q[0], q[1], 0.4, 5)); });
      const caneG = cane(5.4, 0.26, RED, WHITE), canes = K.scatter({ n: 12, gap: 6, size: [0.8, 1.2], seed: 21, ok: dry }); K.many(caneG, canes, { cast: true }); canes.forEach(q => K.post(q[0], q[1], 0.45, 5));
      [[MINT, 31], [LEMON, 32], [GRAPE, 33], ['#FF7DAA', 34]].forEach(([c, s]) => { const t = K.scatter({ n: 13, gap: 3.4, size: [0.7, 1.7], seed: s, ok: dry }); K.many(gumdrop(c, 0.8), t, { cast: true }); t.filter(q => q[3] > 1).forEach(q => K.hard({ type: 'dome', x: q[0], z: q[1], r: 0.8 * q[3], y0: K.y(q[0], q[1]) - 0.1, h: q[3], p: 2.4 })); });
      /* hundreds and thousands */
      const bean = CS.put(new THREE.CapsuleGeometry(0.11, 0.42, 4, 8), 0, 0.1, 0, 0, 0, Math.PI / 2); [PINK, '#2FA6FF', LEMON, MINT, GRAPE].forEach((c, i) => K.many(P(bean.clone(), c), K.scatter({ n: 70, gap: 1, size: [0.8, 1.4], seed: 50 + i, ok: (x, z, h, s) => h > 1.1 && s < 0.7 && Math.hypot(x - PIT.x, z - PIT.z) > 13 && Math.hypot(x - STACK.x, z - STACK.z) > 13.8 }), { see: 0 }));
      [[-17.5, 30, 0.95, PINK], [18, 30.5, -0.9, GRAPE], [-18.5, 9.5, 1.9, '#2FA6FF'], [18.5, 9, -1.95, MINT]].forEach(q => house(K, ...q));
      /* marshmallow boulders on the shore */
      const mallow = c => CS.tone(CS.spin([[1.1, 0], [1.25, 0.16], [1.25, 1.3], [1.1, 1.5], [0.02, 1.54]], 26), CS.shade(c, -0.08), c); [[WHITE, 61], ['#FFC6DC', 62]].forEach(([c, s]) => { const t = K.scatter({ n: 14, gap: 6, size: [0.8, 1.6], seed: s, ok: (x, z, h, sl) => h > 0.5 && h < 2.4 && sl < 0.8 && Math.hypot(x - PIT.x, z - PIT.z) > 18 && Math.abs(x) > 6 && Math.hypot(x - 40, z - 14) > 7 && Math.hypot(x + 35, z - 8) > 7 }); K.many(mallow(c), t, { cast: true }); t.forEach(q => K.hard({ type: 'cyl', x: q[0], z: q[1], r: 1.2 * q[3], y0: K.y(q[0], q[1]) - 1, y1: K.y(q[0], q[1]) + 1.48 * q[3] })); });

      /* ================= the Sweet Stack ================= */
      const parts = [
        [2.7, CS.merge([P(CS.spin([[4.7, 0], [4.8, 0.2], [4.7, 0.95], [4.4, 1], [4.4, 1.7], [4.7, 1.75], [4.8, 2.5], [4.6, 2.7], [0.02, 2.7]], 60), (x, y) => (y > 0.96 && y < 1.74 ? CS.color(CREAM) : CS.color(CHOC)))])],
        [2.3, donut(3.05, 1.15, WAFER, PINK)],
        [2.7, P(CS.spin([[2.9, 0], [3.5, 0.2], [3.6, 0.8], [3.3, 1], [3.3, 1.7], [3.6, 1.9], [3.4, 2.4], [2.6, 2.68], [0.02, 2.7]], 50), (x, y) => (y > 0.95 && y < 1.75 ? CS.color(WHITE) : CS.color(MINT)))],
        [2.6, CS.tone(CS.roundBox(4.9, 2.6, 4.9, 0.5).translate(0, 1.3, 0), '#D9822B', '#F6B457')],
        [2.7, gumdrop('#2FA6FF', 2.35)],
        [2, CS.tone(CS.spin([[1.6, 0], [1.8, 0.2], [1.8, 1.7], [1.6, 2], [0.02, 2.02]], 34), '#FFE3EE', WHITE)],
        [2.8, CS.merge([P(new THREE.SphereGeometry(1.3, 28, 20).translate(0, 1.25, 0), RED), P(CS.put(CS.spin([[0.07, 0], [0.05, 1.7]], 7), 0.05, 2.4, 0, 0, 0, -0.35), '#3E8F4C')])]
      ], tilts = [[0.05, 0.9], [-0.13, 1.5], [0.17, 1.1], [-0.12, 2.3], [0.2, 0.7], [-0.22, 1.9], [0.26, 1.2]];
      { const base = K.group(STACK.x, top(STACK.x, STACK.z), STACK.z); let on = base; const hold = []; parts.forEach(([h, g]) => { const q = new THREE.Group(); q.add(CS.mesh(g, W.mat)); on.add(q); hold.push(q); const next = new THREE.Group(); next.position.y = h; q.add(next); on = next; });
        K.block({ x: STACK.x, z: STACK.z, r: 4.7, top: 3.2 + 2.6, h: 4, geo: null }); K.hard({ type: 'cyl', x: STACK.x, z: STACK.z, r: 3, y0: 5, y1: 12, thin: true });
        K.tower({ eye: [15, 17, 53], look: [0, 12, 20], set(k) { hold.forEach((q, i) => { const s = 1 - k, [a, d] = tilts[i]; q.rotation.set(Math.cos(d * 2) * a * 0.55 * s, 0, a * s); q.position.x = i ? Math.sin(d * 5) * 0.5 * s : 0; }); } }); }

      /* ================= 1. the birthday cake ================= */
      { const { x, z } = CAKE, y = 3.2, T = [[8.8, 6, '#E9A25B', PINK], [5.9, 5.6, '#7A4638', CREAM], [3.4, 5, '#E9A25B', MINT]]; let h = y; const tops = [];
        for (const [r, up, s, i] of T) { K.deco(tier(r, up, s, i), x, h - (h === y ? 0.2 : 0), z); h += up; K.block({ x, z, r, top: h, h: up + 1, geo: null }); tops.push(h); }
        const berry = P(CS.spin([[0.05, 0], [0.42, 0.2], [0.5, 0.5], [0.34, 0.86], [0.02, 0.96]], 16), RED); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; K.deco(berry, x + Math.cos(a) * 8.1, tops[0], z + Math.sin(a) * 8.1, a, 0.9); } for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + 0.2; K.deco(CS.tone(CS.spin([[0.5, 0], [0.52, 0.16], [0.3, 0.36], [0.34, 0.46], [0.12, 0.74], [0.02, 0.86]], 14), WHITE, WHITE), x + Math.cos(a) * 5.3, tops[1], z + Math.sin(a) * 5.3, 0, 1); }
        const wicks = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3, cx = x + Math.cos(a) * 2.6, cz = z + Math.sin(a) * 2.6; K.deco(P(CS.spin([[0.17, 0], [0.17, 1.9], [0.02, 1.94]], 10), (q, yy) => (Math.floor(yy * 3.4) % 2 ? CS.color(WHITE) : CS.color([PINK, '#2FA6FF', LEMON, GRAPE, RED][i]))), cx, tops[2], cz); K.deco(P(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 5), '#4A3555'), cx, tops[2] + 2, cz); wicks.push(K.fire({ x: cx, y: tops[2] + 1.98, z: cz, s: 1.05, color: 'amber', cards: 2, r: 0.08, wide: 0.55, light: 4.4, embers: 3, smoke: 3, loud: 0.12 })); K.post(cx, cz, 0.2, 1.9, tops[2]); }
        /* blow them out, or light them again. The first wish pays */
        { let lit = true; const wish = K.once('wish', now => { if (!now) { G.earn(5, x, tops[2] + 2, z); G.toast('That is one wish.'); } });
          K.use({ x, z, y: tops[2], r: 3.1, top: 3.4, verb: 'Blow', label: () => (lit ? 'Blow out the candles' : 'Light the candles'), act() { lit = !lit; G.sfx(lit ? 'ping' : 'huff'); wicks.forEach((f, i) => setTimeout(() => f.set(lit), i * 90)); if (!lit) wish(); } }); }
        const gum = (px, pz, t, up, c) => K.bouncer({ x: px, z: pz, top: t + 0.95, r: 1.45, h: 1.5, up, geo: gumdrop(c, 1.5) });
        gum(x + 9.6, z + 5.6, y, 9.4, MINT); gum(x - 10.6, z - 3, y, 9.4, LEMON); gum(x - 6.9, z + 2.6, tops[0], 8.6, GRAPE); gum(x + 1.6, z - 4.4, tops[1], 7.8, '#2FA6FF');
        K.sweeper({ x, z, y: tops[1], len: 5.7, speed: 0.95, n: 2, h: 0.42, color: INK });
        K.mintRing(x, z, 7.2, 8, tops[0], 0.4); K.mintRing(x, z, 4.6, 5, tops[1], 0.2); K.mintLine([x + 15, z + 2], [x + 11, z + 5], 3);
        K.item('cake', { at: [x, tops[2] + 1.5, z], place: 'On top of the birthday cake' });
        K.person({ hat: 'chef', x: x + 12.4, z: z + 0.4, yaw: 1.2, say: [[() => !has('cake'), 'Three tiers, and I left something on top. The gumdrops will get you up there.'], [() => true, 'Go on, have a slice. Aligners out first, though.']] });
        W.foes.add({ geo: CS.bugGeo('#B14CE8', '#EBC2FF'), x: x + 3, z: z + 16.5, area: { x: x + 3, z: z + 16.5, r: 6 }, color: '#EBC2FF' }); }

      /* ================= 2. across the lollipops ================= */
      { const flat = (r, a, b) => CS.merge([CS.put(swirl(r, a, b, 4, 1.8), 0, -0.42, 0, -Math.PI / 2, 0, 0, 1, 1, 0.42 / r * 1), P(CS.spin([[0.24, -7], [0.24, -0.5]], 10), WHITE)]);
        const Q = [[46.5, 13.5, 3.5, 2.3, 0.5, PINK], [52.6, 9.6, 3.9, 2.1, -0.7, GRAPE], [57.4, 15.8, 4.4, 2, 0.85, '#2FA6FF'], [69.6, 15.2, 6.2, 2.2, -0.8, RED]];
        Q.forEach(([x, z, t, r, s, c]) => K.spinner({ x, z, top: t, r, h: 0.8, speed: s, geo: flat(r + 0.1, c, WHITE) }));
        const waf = CS.merge([P(CS.roundBox(3.4, 0.5, 2.6, 0.12).translate(0, -0.25, 0), WAFER), ...[-1, 0, 1].map(i => P(CS.roundBox(0.12, 0.08, 2.5, 0.03).translate(i * 0.95, 0.01, 0), '#D79352'))]);
        K.crumble({ x: 61.4, z: 11.2, top: 5, w: 3.4, d: 2.6, h: 0.5, hold: 0.75, back: 2.6, geo: waf }); K.crumble({ x: 65.4, z: 13.4, top: 5.6, w: 3.4, d: 2.6, h: 0.5, yaw: 0.5, hold: 0.75, back: 2.6, geo: waf });
        K.deco(donut(3, 1.3, WAFER, GRAPE), 76, 3.4, 12, 0, 1); K.deco(CS.tone(CS.spin([[2.4, -4.6], [2, 0.4]], 20), CHOC, WAFER), 76, 3.6, 12); K.block({ x: 76, z: 12, r: 4.2, top: 5.8, h: 2.4, geo: null }); K.deco(P(CS.spin([[2.2, 0], [2, 0.25], [0.02, 0.3]], 30), CREAM), 76, 5.55, 12);
        K.item('lolly', { at: [76, 7.5, 12], place: 'Across the lollipops' }); K.mintLine([47, 4.4, 13], [57, 5.2, 15], 4, 1); K.mintRing(76, 12, 3, 5, 5.9);
        K.zip({ a: [74.4, 9.6, 9.4], b: [43, 6.4, 8.6], sag: 1.6, label: 'Ride the liquorice lace', color: INK });
        K.person({ hat: 'cap', x: 40.6, z: 17.4, yaw: 1.1, say: [[() => !has('lolly'), 'Lollipops turn. Wafers snap. Keep moving and you will be fine.'], [() => true, 'I licked one once. It took a week.']] }); }

      /* ================= 3. above the fizz ================= */
      { const cap = r => { const n = 21, ring = (rr, y, j) => Array.from({ length: n * 4 }, (_, i) => { const a = (i / (n * 4)) * TAU, q = rr + (Math.cos(a * n) * 0.5 + 0.5) * j; return [Math.cos(a) * q, y, Math.sin(a) * q]; }); return P(CS.loft([ring(r * 0.96, -0.72, 0.34), ring(r * 0.97, -0.5, 0.26), ring(r * 0.96, -0.2, 0.08), ring(r * 0.9, -0.03, 0), ring(r * 0.8, 0, 0)], true, true), (x, y, z) => (Math.hypot(x, z) < r * 0.62 && y > -0.05 ? CS.color(RED) : CS.color(WHITE))); };
        const { x, z } = LAKE; K.mover({ path: [[x + 13.5, 1, z + 5], [x + 6.4, 1, z + 8.4]], r: 2.1, h: 0.7, time: 2.6, rest: 0.9, geo: cap(2.1) }); K.mover({ path: [[x + 2.6, 1, z + 5.4], [x + 2.6, 1, z - 6]], r: 2.1, h: 0.7, time: 3, rest: 0.9, phase: 0.4, geo: cap(2.1) });
        K.block({ x: x - 3.6, z: z - 8.4, r: 2.4, top: 1.3, h: 0.7, geo: cap(2.4) }); K.block({ x: x + 11.6, z: z - 9.6, r: 2, top: 1.2, h: 0.7, geo: cap(2) });
        K.lift({ x: x - 8.6, z: z - 5.4, r: 1.9, y0: 0, y1: 13.5, v: 11, color: '#FFF3B0', cycle: [2.8, 1.9], kind: 'steam', soon: 0.8 }); K.block({ x: x - 9.6, z: z + 0.6, r: 2.7, top: 11, h: 0.7, geo: cap(2.7), oneWay: true });
        K.lift({ x: x - 4.2, z: z + 3.8, r: 1.9, y0: 0, y1: 21.5, v: 12, color: '#FFF3B0', cycle: [2.8, 1.9], phase: 0.5, kind: 'steam', soon: 0.8 }); K.block({ x: x + 1.2, z: z + 0.2, r: 3.2, top: 18.4, h: 0.8, geo: cap(3.2), oneWay: true });
        K.item('fizz', { at: [x + 1.2, 20.1, z + 0.2], place: 'Above the fizz' }); K.mintRing(x - 9.6, z + 0.6, 1.7, 4, 11); K.mintRing(x + 1.2, z + 0.2, 2.3, 5, 18.4); for (let i = 0; i < 3; i++) K.mint(x - 8.6, z - 5.4, 3 + i * 2.8);
        K.person({ hat: 'sailor', x: x + 19.4, z: z + 4.6, yaw: -1.4, say: [[() => !has('fizz'), 'The fizz comes up every few seconds. Stand in it and up you go.'], [() => true, 'Bubbles up my hem. Every single time.']] }); }

      /* ================= 4. the gummy bears ================= */
      { const { x, z } = DEN, y = 3.6, cage = K.cage({ x: x + 4.6, y, z: z + 3, r: 1.7, h: 3.2, color: PINK });
        const go = K.once('bears', now => { cage.open(now); if (now) cubs.finish(); }), cubs = K.follow({ list: [[14.5, 41], [55, 34], [-8, 47], [33, 4.5], [18, 55]], geo: bear('#FF9F2E'), home: { x, z, r: 4.6, y }, name: ['cub', 'cubs'], color: '#FFC46B', done: go });
        /* the den: a ring of jelly beans round a jam-coloured mat, with a jar for a house */
        K.deco(P(CS.spin([[4.9, 0], [4.8, 0.1], [0.02, 0.12]], 44), '#FF9CC0'), x, y - 0.03, z); for (let i = 0; i < 17; i++) { const a = (i / 17) * TAU + 2.6; if (Math.abs(CS.angDiff(a, 2.9)) < 0.5) continue; K.deco(P(new THREE.CapsuleGeometry(0.42, 0.9, 6, 12).rotateZ(Math.PI / 2), [PINK, LEMON, MINT, GRAPE, '#2FA6FF'][i % 5]), x + Math.cos(a) * 5.4, y + 0.25, z + Math.sin(a) * 5.4, -a + Math.PI / 2); }
        K.deco(CS.merge([CS.tone(CS.spin([[2.3, 0], [2.6, 0.3], [2.6, 3], [2, 3.8], [1.9, 4.1], [0.02, 4.1]], 34), '#FFB45E', '#FFD79A'), P(CS.spin([[2.2, 4.1], [2.25, 4.2], [2.25, 5], [2.1, 5.15], [0.02, 5.16]], 34), RED), P(CS.put(CS.archSlab(1.7, 2.1, 0.4), 0, 0, 2.42), CHOC)]), x + 0.4, y - 0.05, z + 8.4, Math.PI + 0.1); K.block({ x: x + 0.4, z: z + 8.4, r: 2.6, top: y + 5.1, h: 6, geo: null });
        const mum = K.mesh(bear('#FF7A1A'), x - 3, y + 0.05, z + 4.4, Math.PI * 0.86); mum.scale.setScalar(1.9); K.hard({ type: 'cyl', x: x - 3, z: z + 4.4, r: 0.9, y0: y - 1, y1: y + 2.9, thin: true }); K.part((dt, t) => { mum.position.y = y + 0.05 + Math.abs(Math.sin(t * (K.flag('bears') ? 4 : 1.3))) * (K.flag('bears') ? 0.4 : 0.06); });
        K.item('bears', { at: [x + 4.6, y + 1.5, z + 3], place: 'With the gummy bears', locked: () => !cage.isOpen, hint: () => 'Bring all five cubs home first.' }); K.mintRing(x, z, 3, 6, y);
        K.person({ hat: 'straw', x: x - 7.4, z: z - 2, yaw: 2.4, say: [[() => !K.flag('bears'), 'Five cubs have wandered off. Walk up to one and it will follow you home.'], [() => true, 'All five home, and not one stuck to another.']] }); }

      /* ================= 5. the toffee pit ================= */
      { const { x, z } = PIT, y = 1.4, cage = K.cage({ x, y, z, r: 1.7, h: 3.4, color: LEMON }), jelly = c => CS.tone(CS.put(CS.roundBox(1.5, 1.4, 1.5, 0.34), 0, 0.7, 0), CS.shade(c, -0.12), CS.shade(c, 0.34)); W.jelly = jelly;
        const lob = CS.merge([CS.tone(CS.spin([[0.95, 0], [1.05, 0.2], [0.8, 0.95], [0.5, 1.3], [0.62, 1.6], [0.5, 1.72], [0.3, 1.6]], 24), '#8A4F3E', '#E39A4A'), P(CS.spin([[0.02, 1.5], [0.42, 1.6]], 20), '#5A2F25')]); W.lob = lob;
        const go = K.once('pit', now => { cage.open(now); if (now) amb.finish(); }), amb = K.ambush({ x, z, y, r: 11, color: '#E39A4A', text: 'It was a trap. Pop them all.', done: () => K.flag('pit'), win: go, foes: [
          { geo: CS.bugGeo('#B14CE8', '#EBC2FF'), x: x + 6, z: z + 2, color: '#EBC2FF' }, { geo: CS.bugGeo(PINK, '#FFC3DC'), x: x - 6, z: z - 3, color: '#FFC3DC' }, { geo: jelly(MINT), ai: 'hop', x: x - 5, z: z + 5.5, h: 1.4, color: MINT, leap: 5 }, { geo: jelly(LEMON), ai: 'hop', x: x + 5, z: z - 5.5, h: 1.4, color: LEMON, leap: 5 }, { geo: lob, ai: 'lob', x: x, z: z - 8, h: 1.7, r: 0.95, color: '#E39A4A', every: 2.8, shot: { R: 2.2, r: 0.5, puddle: { r: 2.1, life: 4, slow: 0.45, color: '#C9772C' } } }] });
        K.item('pit', { at: [x, y + 1.5, z], place: 'In the toffee pit', locked: () => !cage.isOpen, hint: () => 'Win the fight in the pit first.' }); K.goo({ x: x + 14.6, z: z + 7, r: 3, color: '#C9772C' }); K.mintRing(x, z, 5, 8, y);
        K.person({ hat: 'helmet', x: x + 17, z: z + 1.2, yaw: -1.7, say: [[() => !K.flag('pit'), 'Something shiny in the middle, nobody about. Would you trust it?'], [() => true, 'You cleaned them out. Nice dashing.']] }); }

      /* ================= 6. the candyfloss cloud ================= */
      { const mx = 13.8, mz = 30.6, y = 3.2, cx = 22, cz = -27, cy = 3.4; let ready = false;
        /* the gumball machine */
        const rnd = CS.rng(4); K.deco(CS.merge([P(CS.spin([[1.5, 0], [1.6, 0.2], [1.25, 0.5], [1.15, 2.3], [1.4, 2.5], [1.4, 2.75], [0.02, 2.75]], 30), RED), ...Array.from({ length: 46 }, (_, i) => { const a = i * 2.4, u = -0.95 + (i / 45) * 1.7, r = Math.sqrt(1 - u * u) * 1.35; return P(new THREE.SphereGeometry(0.34, 12, 8).translate(Math.cos(a) * r, 4.15 + u * 1.35, Math.sin(a) * r), [PINK, LEMON, MINT, GRAPE, '#2FA6FF', WHITE][i % 6]); }), P(CS.spin([[1.1, 5.35], [1.2, 5.45], [1.1, 5.8], [0.5, 6], [0.02, 6.3]], 28), RED), P(CS.put(CS.roundBox(1, 0.7, 0.5, 0.12), 0, 0.95, 1.2), WHITE)]), mx, y, mz, -2.5);
        const glass = K.mesh(new THREE.SphereGeometry(1.72, 32, 22), mx, y + 4.1, mz, 0, new THREE.MeshPhongMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.16, specular: '#FFFFFF', shininess: 120, depthWrite: false })); glass.castShadow = false; K.hard({ type: 'cyl', x: mx, z: mz, r: 1.6, y0: y - 1, y1: y + 6 });
        const load = K.once('loaded', now => { ready = true; if (now) ball.finish(true); }), ball = K.carry({ x: mx - 1.6, z: mz - 2.2, y, geo: swirl(0.85, PINK, WHITE, 3, 1.2).translate(0, 0.85, 0), label: 'Pick up the gumball', to: { x: cx, y: cy + 2, z: cz, r: 4.2 }, put: load });
        K.cannon({ x: cx, z: cz, y: cy, to: [CLOUD.x, CLOUD.y + 0.6, CLOUD.z], time: 2.1, label: () => (ready ? 'Climb in' : 'It needs a gumball'), color: PINK, ready: () => ready });
        K.deco(cloudGeo([[0, -1.5, 0, 4.4], [4, -1.6, 1, 3.3], [-4, -1.7, 0.6, 3.4], [1, -1.7, 3.6, 3.2], [-1, -1.6, -3.6, 3.2], [3, -2.4, -3, 2.6]], '#FF9CC0', '#FFE6F0'), CLOUD.x, CLOUD.y, CLOUD.z); K.block({ x: CLOUD.x, z: CLOUD.z, r: 5.6, top: CLOUD.y + 0.9, h: 2, geo: null, oneWay: true });
        const puff = cloudGeo([[0, -0.9, 0, 1.9], [1.5, -1, 0.3, 1.3], [-1.4, -1, 0.2, 1.4]], '#C9A6FF', '#F1E6FF'); [[40, 26.6, -9], [46.5, 28.6, -14], [52, 30.6, -8]].forEach(([x, yy, z], i) => K.crumble({ x, z, top: yy, r: 2, h: 0.8, hold: 1.1, back: 3, geo: i % 2 ? puff : puff }));
        K.deco(cloudGeo([[0, -1.3, 0, 3], [2.4, -1.4, 0.6, 2], [-2.4, -1.4, -0.4, 2.1], [0, -1.5, 2.3, 2]], '#FF9CC0', '#FFE6F0'), 59, 32.4, -13); K.block({ x: 59, z: -13, r: 3.5, top: 32.9, h: 1.6, geo: null, oneWay: true });
        K.item('cloud', { at: [59, 34.6, -13], place: 'Up in the candy clouds' }); K.mintRing(CLOUD.x, CLOUD.z, 3.4, 6, CLOUD.y + 0.9); K.mint(40, -9, 26.8); K.mint(46.5, -14, 28.8); K.mint(52, -8, 30.8);
        K.person({ hat: 'cap', x: cx - 5.4, z: cz + 2.6, yaw: 1.9, say: [[() => !ready, 'It only fires with a gumball in it. There is a machine in the square.'], [() => !has('cloud'), 'Loaded. In you get, and mind the clouds. They sink.'], [() => true, 'Same time tomorrow?']] }); }

      /* ================= 7. the ring run ================= */
      { const { x, z, top: ty } = HILL, cage = K.cage({ x: 9.4, y: 3.2, z: 33, r: 1.7, h: 3.2, color: MINT }), go = K.once('rings', now => cage.open(now));
        K.race({ x: x - 1.6, z: z + 1.6, y: ty, time: 24, r: 2, label: 'Start the ring run', color: LEMON, win: go, lose: 'Out of time. The start is back up on the hill.', rings: [[38, 19.6, -35], [28, 15.9, -27], [18, 11.9, -19], [10.5, 8.2, -10], [10.5, 15.4, -8.6], [15, 12.8, 1], [20.4, 9.2, 10.4], [16, 5.2, 23]] });
        /* the river steams here, which lifts you back up halfway */
        K.lift({ x: 10.5, z: -9.4, r: 3.4, y0: 0, y1: 16, v: 11, color: '#FFFFFF', kind: 'wind' });
        K.item('rings', { at: [9.4, 4.7, 33], place: 'At the end of the ring run', locked: () => !cage.isOpen, hint: () => 'It opens if you finish the ring run on the hill.' });
        K.bouncer({ x: x + 4.6, z: z - 3, top: ty + 0.9, r: 1.5, h: 1.5, up: 9, geo: gumdrop(LEMON, 1.5) }); K.sign(x - 5.4, z + 5.4, [['Ring run', x - 1, z + 1]]); K.mintRing(x, z, 4, 6, ty);
        K.roller({ path: [[46.5, -38], [40, -34.5], [32, -30.6], [26, -23]], r: 0.95, speed: 8.5, every: 2.8, n: 4, geo: swirl(0.95, GRAPE, WHITE, 3, 1.4) });
        K.person({ hat: 'beret', x: x - 5, z: z - 2.6, yaw: 0.6, say: [[() => !K.flag('rings'), 'Jump, glide, and fly through all eight. Quickly, mind.'], [() => true, 'You made that look easy.']] }); }

      /* ================= getting about ================= */
      const plank = CS.merge([P(CS.roundBox(4.4, 0.6, 1.5, 0.14).translate(0, -0.3, 0), WAFER), P(CS.roundBox(4, 0.1, 0.2, 0.04).translate(0, 0.02, 0), '#D79352')]);
      for (let i = 0; i < 11; i++) { const k = i / 10, z = lerp(-2.4, -20, k); K.deco(plank, 0, 3.15 + Math.sin(k * Math.PI) * 1.35, z, 0, 1, Math.cos(k * Math.PI) * 0.24); } K.slope({ a: [0, 3.05, -1.4], b: [0, 4.5, -11.2], w: 4.4, geo: null }); K.slope({ a: [0, 4.5, -11.2], b: [0, 3.1, -21], w: 4.4, geo: null });
      for (const s of [1, -1]) {
        K.deco(CS.put(cane(3.6, 0.2, RED, WHITE), 0, 0, 0), s * 2.5, 3, -1.2, s > 0 ? 0 : Math.PI);
        /* liquorice rails, so nobody slips off the side */
        const at = k => 3.15 + Math.sin(k * Math.PI) * 1.35; for (let i = 0; i < 10; i++) { const k = (i + 0.5) / 10, z = lerp(-2.4, -20, k), y = at(k); K.hard({ type: 'box', x: s * 2.4, z, hx: 0.12, hz: 0.95, y0: y - 0.8, y1: y + 0.9, thin: true }); K.deco(P(CS.put(new THREE.CapsuleGeometry(0.1, 1.76, 4, 8), 0, 0, 0, Math.PI / 2 + Math.cos(k * Math.PI) * 0.24), INK), s * 2.4, y + 0.82, z); K.deco(CS.merge([P(CS.spin([[0.11, -0.5], [0.11, 0.8]], 8), WHITE), CS.put(gumdrop([PINK, MINT, LEMON][i % 3], 0.24), 0, 0.8, 0)]), s * 2.4, at(i / 10), lerp(-2.4, -20, i / 10)); }
      }
      { const w = CS.merge([P(CS.roundBox(3, 0.5, 2.7, 0.12).translate(0, -0.25, 0), WAFER), P(CS.roundBox(0.12, 0.08, 2.6, 0.03).translate(0.7, 0.01, 0), '#D79352'), P(CS.roundBox(0.12, 0.08, 2.6, 0.03).translate(-0.7, 0.01, 0), '#D79352')]); for (let i = 0; i < 4; i++) K.crumble({ x: 33, z: -2.2 - i * 3.6, top: 3.3 + (i % 2) * 0.2, w: 3, d: 2.7, h: 0.5, hold: 0.6, back: 2.4, geo: w }); K.mintLine([33, 3.4, -2.2], [33, 3.4, -13], 4); }
      { const sort = CS.merge([P(CS.roundBox(3.6, 0.5, 3.6, 0.1).translate(0, -0.25, 0), INK), P(CS.roundBox(3.6, 0.5, 3.6, 0.1).translate(0, -0.75, 0), '#FF9CC0'), P(CS.roundBox(3.6, 0.5, 3.6, 0.1).translate(0, -1.25, 0), INK)]); K.mover({ path: [[-29, 2.4, -6.6], [-29, 2.4, -17.6]], w: 3.6, d: 3.6, h: 1.4, time: 3, rest: 1, geo: sort }); }
      K.sign(4.4, 36, [['Cake', CAKE.x, CAKE.z], ['Gummy bears', DEN.x, DEN.z], ['Lollipops', 45, 14], ['Fizz lake', LAKE.x, LAKE.z]]); K.sign(4.2, -23.4, [['Jawbreaker', 0, -56], ['Toffee pit', PIT.x, PIT.z], ['Cannon and hill', 40, -36]]);
      K.boost({ x: 0, z: 47, yaw: Math.PI, color: PINK }); K.mintLine([0, 53], [0, 38], 5); K.mintLine([-22, 14], [-32, 9], 4); K.mintLine([-12, -26], [-27, -31], 4);

      /* ================= who lives here ================= */
      const jaw = swirl(1.05, RED, WHITE, 3, 1.6).translate(0, 1.05, 0); [[-10, -34, '#FFC3DC'], [12, -36, '#FFC3DC']].forEach(([x, z], i) => W.foes.add({ geo: jaw, ai: 'charge', x, z, r: 1, h: 2, area: { x, z, r: 7.5 }, see: 11, rush: 15, daze: 2, armor: true, color: RED, mints: 3, back: 26 }));
      [[-24, -20, MINT], [44, -20, '#2FA6FF'], [-20, 53, LEMON]].forEach(([x, z, c]) => W.foes.add({ geo: W.jelly(c), ai: 'hop', x, z, h: 1.4, area: { x, z, r: 6.5 }, color: c, leap: 4.6, mints: 2 })); W.foes.add({ geo: W.lob, ai: 'lob', x: 31, z: -40, h: 1.7, r: 0.95, see: 15, seeY: 9, every: 3, color: '#E39A4A', mints: 3, back: 30, shot: { R: 2.2, r: 0.5, puddle: { r: 2.2, life: 5, slow: 0.45, color: '#C9772C' } } });
      [[26, 24, '#F0528E', '#FFC3DC'], [48, 40, '#B14CE8', '#EBC2FF'], [-28, 24, '#F0528E', '#FFC3DC']].forEach(([x, z, a, b]) => W.foes.add({ geo: CS.bugGeo(a, b), x, z, area: { x, z, r: 6.5 }, color: b })); W.foes.add({ geo: CS.bugGeo('#0FA58C', '#B9FFEF'), ai: 'thief', x: 25, z: 58, area: { x: 22, z: 56, r: 9 }, speed: 5.6, flee: 7.6, takes: 5, color: '#8CF5DF', back: 40, mints: 3, tell: 'A sugar bug has your mints. Dash into it to get them back.' });
      K.crate({ x: -9, z: 44, w: 1.7, h: 1.7, d: 1.7, geo: CS.merge([CS.tone(CS.roundBox(1.7, 1.7, 1.7, 0.2).translate(0, 0.85, 0), CHOC, '#A3644E'), P(CS.roundBox(1.76, 0.22, 1.76, 0.05).translate(0, 0.85, 0), WHITE)]), color: CHOC, mints: 4 }); K.crate({ x: 27, z: 34, w: 1.7, h: 1.7, d: 1.7, color: CHOC, mints: 4 }); K.crate({ x: -30, z: -20, w: 1.7, h: 1.7, d: 1.7, color: CHOC, mints: 4 });

      /* ================= the way to the boss, and the boss ================= */
      { const { x, y, z, r } = ARENA; for (const q of [15.2, 10.2, 5.2]) K.deco(P(new THREE.RingGeometry(q, q + 0.8, 80).rotateX(-Math.PI / 2), '#FF9CC0'), x, y + 0.03, z); const waf = CS.merge([CS.tone(CS.roundBox(3.3, 8.6, 1, 0.24).translate(0, 4.1, 0), '#D79352', WAFER), ...[1, 2, 3, 4].map(i => P(CS.roundBox(3.34, 0.12, 1.06, 0.04).translate(0, i * 1.7, 0), '#C9803F'))]); let n = 0;
        for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU + Math.PI / 2; if (Math.abs(CS.angDiff(a, Math.PI / 2)) < 0.2) continue; K.deco(waf, x + Math.cos(a) * 18.4, y - 0.6 - (i % 2) * 0.5, z + Math.sin(a) * 18.4, Math.PI / 2 - a); n++; }
        K.ring({ x, z, r0: 17.8, r1: 19.2, y0: y - 6, y1: y + 7.6, gap: [Math.PI / 2, 0.2] });
        const gate = K.gate({ x, z: z + 18.4, y: y - 0.2, w: 7, h: 7, d: 1, geo: CS.merge([...[-2.6, -1.3, 0, 1.3, 2.6].map(q => CS.put(P(CS.spin([[0.34, 0], [0.34, 6.6], [0.2, 6.9], [0.02, 7]], 14), (a, b) => (Math.floor(b * 1.5 + 40) % 2 ? CS.color(WHITE) : CS.color(RED))), q, 0, 0)), P(CS.roundBox(6.8, 0.6, 0.7, 0.2).translate(0, 1.8, 0), PINK), P(CS.roundBox(6.8, 0.6, 0.7, 0.2).translate(0, 5, 0), PINK)]) });
        for (const s of [1, -1]) K.deco(cane(9.4, 0.55, RED, WHITE), x + s * 4.3, y - 0.6, z + 18.6, s > 0 ? Math.PI : 0);
        /* fire bowls: two at the gate, six on top of the wafers */
        for (const s of [1, -1]) K.torch({ x: x + s * 5.7, z: z + 19.9, color: 'pink', s: 1.7, tall: 1.5, a: CREAM, b: CHOC, embers: 12, smoke: 6, light: 9 });
        for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + ((i + 1) / 7) * TAU; K.torch({ x: x + Math.cos(a) * 18.4, y: y + 7.5, z: z + Math.sin(a) * 18.4, color: i % 2 ? 'amber' : 'pink', s: 2.1, tall: 0.6, a: CREAM, b: CHOC, free: true, embers: 9, light: 12 }); }
        K.way({ need: 5, open: now => gate.open(now), eye: [11, 15, -16], look: [0, 8.5, -38], goal: [x, y, z + 14], text: 'The candy cane gate is open. The Big Jawbreaker is behind it.' });

        const COL = [[RED, WHITE], [GRAPE, LEMON], ['#2FA6FF', WHITE]], SIZE = [3.3, 2.8, 2.3], ball = K.group(x, y, z), skins = COL.map((c, i) => { const m = CS.mesh(swirl(SIZE[i], c[0], c[1], 4, 2), W.mat); m.visible = !i; ball.add(m); return m; }), core = K.hard({ type: 'cyl', x, z, r: 2.8, y0: y - 1, y1: y + 5.6, thin: true }), b = { x, z: z - 4, r: SIZE[0], n: 0, s: 'wait', t: 0, v: 0, yaw: 0, rain: 0, got: 0 };
        const lane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.3, depthWrite: false })); lane.visible = false; W.root.add(lane); const axis = new THREE.Vector3(), turn = new THREE.Quaternion(), roll = d => { const m = skins[b.n]; axis.set(Math.cos(b.yaw), 0, -Math.sin(b.yaw)); turn.setFromAxisAngle(axis, d / b.r); m.quaternion.premultiply(turn); };
        const posts = [0.8, 2.36, 3.92, 5.48].map(a => { const px = x + Math.cos(a) * 9, pz = z + Math.sin(a) * 9, m = K.mesh(cane(6.4, 0.72, MINT, WHITE), px, y - 0.2, pz, a); return { x: px, z: pz, m, up: true, k: 1, c: K.hard({ type: 'cyl', x: px, z: pz, r: 0.95, y0: y - 1, y1: y + 6, thin: true }) }; });
        const place = dt => { ball.position.set(b.x, y + b.r + (b.lift || 0), b.z); core.x = b.x; core.z = b.z; core.r = b.r * 0.82; core.y1 = y + b.r * 1.7; core.on = b.s !== 'roll' && b.s !== 'gone'; for (const q of posts) { q.k = damp(q.k, q.up ? 1 : 0, q.up ? 4 : 9, dt); q.m.scale.set(1, Math.max(0.04, q.k), 1); q.m.rotation.z = (1 - q.k) * 0.5; q.c.on = q.up; } };
        const strike = B => { if (b.s !== 'daze' || !B.hit()) return; if (!B.on) return; b.n = Math.min(2, B.phase); skins.forEach((m, i) => { m.visible = i === b.n; }); b.r = SIZE[b.n]; b.s = 'hop'; b.t = 1.4; G.fx.puff(b.x, y + b.r, b.z, { n: 26, v: 8, up: 5, s: 0.4, life: 0.8, c: COL[b.n - 1][0], fall: 14 }); posts.forEach(q => { q.up = true; });
          for (let i = 0; i < 1 + B.phase; i++) { const a = i * 2.3 + b.x; W.foes.add({ geo: CS.bugGeo(PINK, '#FFC3DC'), x: x + Math.cos(a) * 11, z: z + Math.sin(a) * 11, y, area: { x, z, r: r - 1.4 }, see: 40, seeY: 4, back: 0, s: 0, grace: 1, color: '#FFC3DC', boss: true }); } };
        W.onSlam = (sx, sy, sz) => { if (W.boss.on && Math.hypot(sx - b.x, sz - b.z) < b.r + 3.4) strike(W.boss); };
        const quiet = () => { Object.assign(b, { x, z: z - 4, r: SIZE[0], n: 0, s: 'wait', t: 0, v: 0, lift: 0, got: 0 }); skins.forEach((m, i) => { m.visible = !i; m.position.set(0, 0, 0); }); posts.forEach(q => { q.up = true; }); lane.visible = false; W.foes.list.filter(f => f.boss).forEach(f => W.foes.remove(f)); };
        K.boss({
          name: 'The Big Jawbreaker', line: 'Get it to roll into a candy cane, then dash into it.', hp: 3, x, z, y, r, back: [0, -33.5, Math.PI], eye: [6, y + 5, z + 13], look: [0, y + 3, z - 4], prize: [x, y, z], at: () => b, home: [x, z - 9, 0], post: PINK, pitch: 0.46,
          idle(dt, t) { b.lift = Math.abs(Math.sin(t * 1.6)) * 0.3; b.yaw = t * 0.3; roll(dt * 1.4); place(dt); },
          start() { b.s = 'aim'; b.t = 1.3; b.lift = 0; },
          step(dt, t, B) {
            const p = G.player.pos, dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 1, cross = Math.min(2, B.phase), max = 17 + cross * 3.5; b.t -= dt; lane.visible = b.s === 'aim';
            if (b.s === 'aim') {
              b.yaw = CS.dampAng(b.yaw, Math.atan2(dx, dz), b.t > 0.25 ? 9 : 0, dt); b.lift = Math.abs(Math.sin(t * 22)) * 0.12; roll(-dt * 5); lane.position.set(b.x, y + 0.07, b.z); lane.rotation.y = b.yaw; lane.scale.set(b.r * 1.5, 1, Math.min(26, 4 + (1.3 - b.t) * 30)); lane.material.opacity = 0.2 + 0.16 * Math.sin(t * 18);
              if (b.t <= 0) { b.s = 'roll'; b.v = 9; b.lift = 0; G.sfx('whoosh'); }
            } else if (b.s === 'roll') {
              b.v = Math.min(max, b.v + 34 * dt); b.x += Math.sin(b.yaw) * b.v * dt; b.z += Math.cos(b.yaw) * b.v * dt; roll(b.v * dt); if (Math.random() < dt * 24) G.fx.puff(b.x, y + 0.2, b.z, { n: 2, v: 2, up: 1.4, s: 0.3, life: 0.5 });
              const q = posts.find(o => o.up && Math.hypot(o.x - b.x, o.z - b.z) < b.r + 0.8), e = Math.hypot(b.x - x, b.z - z);
              /* one cane is enough to daze it at first. After that it takes two */
              if (q) { q.up = false; b.got++; const out = b.got > Math.min(1, B.phase); if (out) { b.s = 'daze'; b.t = 4.8; b.got = 0; } else { b.s = 'bonk'; b.t = 1; G.tip('canes', 'It is tougher now. One more cane.'); } G.sfx('crack'); G.sfx('gong'); G.shake(0.7); G.fx.puff(q.x, y + 2, q.z, { n: 24, v: 7, up: 5, s: 0.3, life: 0.8, c: MINT, fall: 16 }); }
              else if (e > r - b.r - 0.3) { const k = (r - b.r - 0.3) / e; b.x = x + (b.x - x) * k; b.z = z + (b.z - z) * k; b.s = 'bonk'; b.t = 0.75 - B.phase * 0.12; G.sfx('thud'); G.shake(0.45); if (B.phase) W.foes.wave({ x: b.x, y, z: b.z, R: 9, v: 9, color: COL[b.n][0] }); }
              if (K.touch(b.x, y, b.z, b.r * 0.92, b.r * 2) && G.player.hurt <= 0) K.knock(b.x, b.z, { v: 14, up: 7 });
            } else if (b.s === 'daze') {
              skins[b.n].rotation.z += Math.sin(t * 9) * dt * 0.8; b.lift = 0; if (Math.random() < dt * 9) G.fx.puff(b.x, y + b.r * 2 + 0.3, b.z, { n: 1, v: 1.6, up: 1.5, s: 0.22, life: 0.6, c: LEMON });
              const over = p.y > y + b.r * 1.2 && d < b.r + 0.4 && G.player.vel.y < -1; if ((G.player.dashing() && d < b.r + 1.5) || over) { strike(B); if (over) { G.player.vel.y = 11; G.player.jumps = 1; } }
              if (b.s === 'daze' && b.t <= 0) { b.s = 'aim'; b.t = 1.1; posts.forEach(o => { if (!o.up && !posts.some(q => q.up)) o.up = true; }); }
            } else if (b.s === 'hop') { b.lift = Math.sin(clamp(1 - b.t / 1.4) * Math.PI) * 6; b.x = damp(b.x, x, 2.4, dt); b.z = damp(b.z, z, 2.4, dt); roll(dt * 9); if (b.t <= 0) { b.lift = 0; b.s = 'aim'; b.t = 1.2; G.sfx('thud'); G.shake(0.5); W.foes.wave({ x: b.x, y, z: b.z, R: 14, v: 10, color: COL[b.n][0] }); } }
            else if (b.t <= 0) { b.s = 'aim'; b.t = 1.25 - cross * 0.2; if (!posts.some(q => q.up)) posts.forEach(q => { q.up = true; }); }
            /* gumballs fall out of the sky once it is cross */
            if (B.phase && (b.rain -= dt) <= 0 && b.s !== 'daze') { b.rain = 2.7 - cross * 0.6; const a = Math.random() * TAU, k = Math.random() * 3; const tx = p.x + Math.cos(a) * k, tz = p.z + Math.sin(a) * k; if (Math.hypot(tx - x, tz - z) < r) W.foes.shoot({ x: tx, y: y + 20, z: tz, to: { x: tx, y, z: tz }, time: 1.35, R: 2.1, r: 0.6, color: [LEMON, MINT, PINK][Math.floor(Math.random() * 3)] }); }
            place(dt);
          },
          reset: quiet,
          down(k, dt) { if (dt === 0) { b.s = 'gone'; ball.visible = false; core.on = false; lane.visible = false; W.foes.list.filter(f => f.boss).forEach(f => W.foes.remove(f)); return; } lane.visible = false; b.s = 'gone'; const m = skins[b.n]; b.lift = 0; m.scale.setScalar(k < 0.55 ? 1 + Math.sin(k * 160) * 0.05 + k * 0.3 : Math.max(0.01, 1.2 - (k - 0.55) * 3)); if (Math.random() < 0.3) G.fx.puff(b.x + (Math.random() - 0.5) * 4, y + 1 + Math.random() * 3, b.z + (Math.random() - 0.5) * 4, { n: 5, v: 5, up: 5, s: 0.34, life: 0.8, c: COL[2][0], fall: 12 }); place(dt); }
        }); }

      /* ================= heat, fizz and sugar: things that rise, shimmer and grow ================= */
      { const G3 = CS.grow;
        /* the toffee is hot: slow bubbles, steam, and air that shivers over it */
        K.steam({ x: PIT.x, y: PIT.y || 1.5, z: PIT.z, r: 10, n: 26, life: 4.6, size: [1.2, 4], v: [0.25, 0.9, 0.1], color: ['#FFE2B8', '#FFF6E8'], a: 0.26 });
        K.emit({ x: PIT.x, y: 1.3, z: PIT.z, r: 10.5, n: 26, life: 1.9, shape: 'bubble', size: [0.12, 0.62], v: [0, 0.34, 0], fan: 0.05, wob: 0.06, color: ['#E39A4A', '#FFD9A0'], a: 0.9, soft: 0.1, spin: 0, fade: [0.2, 0.92] });
        G.lens.hot.push({ x: PIT.x, y: 3.4, z: PIT.z, r: 8.5, k: 0.8, on: () => G.here === W });
        /* the lemonade never goes flat */
        K.emit({ x: LAKE.x, y: 0.05, z: LAKE.z, r: LAKE.r - 1, n: 90, life: 2.4, shape: 'bubble', size: [0.1, 0.3], v: [0, 1.15, 0], fan: 0.12, wob: 0.3, color: ['#FFFFFF', '#FFF6C4'], a: 0.95, soft: 0.1, spin: 0, fade: [0.06, 0.86] });
        /* wisps that come loose from the candyfloss */
        K.steam({ x: CLOUD.x, y: CLOUD.y - 1, z: CLOUD.z, r: 7, tall: 3, n: 22, life: 7, size: [1.4, 4.2], v: [0.9, 0.12, 0.3], fan: 0.3, color: ['#FFC7E2', '#FFF1F7'], a: 0.5, soft: 1.6, far: 160 });
        /* sugar crystals */
        const sweet = [['#F0528E', '#FFE3EF'], ['#2FA6FF', '#E3F4FF'], ['#9A6BF2', '#F1E6FF'], ['#F6A81A', '#FFF3C9']].map((c, i) => G3.crystals(301 + i, { n: 7, h: 2.3, r: 0.34, colors: c, lean: 0.62 }));
        K.grow(sweet, 16, { ok: dry, gap: 7, pad: 1.6, seed: 91, size: [0.7, 1.35], post: 0.5, cast: true });
        K.grow(sweet, 9, { ok: (x, z, h, s) => { const d = Math.hypot(x - HILL.x, z - HILL.z); return d > 11 && d < 27 && h > 1.6 && s < 1.1 && Math.abs(x) > 5; }, gap: 5, pad: 1.4, seed: 92, size: [0.9, 1.9], post: 0.5, cast: true, sink: 0.2 }); }
    }
  });
})();
