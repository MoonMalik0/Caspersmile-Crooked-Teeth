/* Mint Run, the maze chase. Eat every mint and keep away from the sweets. Impression kits lie about in the corners:
   their putty holds every sweet still for a while, and then you can pop them. The six mazes themselves are in mazes.js. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, TAU } = CS;
  const P = CS.paint, CELL = 2, SPEED = 4.7;       // metres across a square, squares a second
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], BACK = d => (d + 2) % 4, NONE = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4();
  /* ---------- walls: the outline of everything solid, with its corners rounded, raised and rounded again along the top ---------- */
  function outlines(solid, W, H) {
    const next = new Map(), key = (x, y) => x + ',' + y, add = (a, b, c, d) => { next.set(key(a, b), [c, d]); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(x, y)) {
      if (!solid(x, y - 1)) add(x, y, x + 1, y); if (!solid(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!solid(x, y + 1)) add(x + 1, y + 1, x, y + 1); if (!solid(x - 1, y)) add(x, y + 1, x, y);
    }
    const loops = [];
    while (next.size) {
      const k0 = next.keys().next().value, pts = []; let k = k0;
      do { const p = k.split(',').map(Number), q = next.get(k); next.delete(k); pts.push(p); k = key(q[0], q[1]); } while (k !== k0);
      /* only the corners */
      const n = pts.length, c = pts.filter((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]); });
      let area = 0; c.forEach((p, i) => { const q = c[(i + 1) % c.length]; area += p[0] * q[1] - q[0] * p[1]; }); loops.push({ c, hole: area < 0, area: Math.abs(area) });
    }
    return loops;
  }
  /* one outline as points with the direction into the wall. inset: how far the wall stands back from the edge of its squares */
  function round(c, W, H, inset, r) {
    const out = [], n = c.length, at = p => [(p[0] - W / 2) * CELL, (p[1] - H / 2) * CELL];
    for (let i = 0; i < n; i++) {
      const a = c[(i + n - 1) % n], p = c[i], b = c[(i + 1) % n], ux = Math.sign(p[0] - a[0]), uy = Math.sign(p[1] - a[1]), vx = Math.sign(b[0] - p[0]), vy = Math.sign(b[1] - p[1]);
      const [x, y] = at(p), qx = x + (-uy - vy) * inset, qy = y + (ux + vx) * inset, turn = ux * vy - uy * vx, cx = qx + (vx - ux) * r, cy = qy + (vy - uy) * r;
      for (let k = 0; k <= 6; k++) {
        const t = (k / 6) * Math.PI / 2, s = Math.sin(t), q = Math.cos(t), ox = -vx * q + ux * s, oy = -vy * q + uy * s;      // from the middle of the corner outwards
        out.push([cx + ox * r, cy + oy * r, -ox * turn, -oy * turn]);
      }
    }
    return out;
  }
  const PROFILE = [[0, 0], [0, 0.5], [0.05, 0.68], [0.15, 0.82], [0.3, 0.9]];
  function wallGeo(loops, W, H) {
    const pos = [], idx = [], done = loops.map(l => ({ l, p: round(l.c, W, H, 0.28, 0.58) })), top = [];
    for (const o of done) {
      const n = o.p.length, base = pos.length / 3; for (const [s, y] of PROFILE) for (const q of o.p) pos.push(q[0] + q[2] * s, y, q[1] + q[3] * s);
      for (let j = 0; j < PROFILE.length - 1; j++) for (let i = 0; i < n; i++) { const i2 = (i + 1) % n, a = base + j * n + i, b = base + j * n + i2, c = b + n, d = a + n; idx.push(a, c, b, a, d, c); }
      o.top = base + (PROFILE.length - 1) * n; o.n = n;
    }
    /* the flat tops, with holes where a wall runs right round something */
    const xz = i => new THREE.Vector2(pos[i * 3], pos[i * 3 + 2]);
    for (const o of done.filter(q => !q.l.hole)) {
      const holes = done.filter(q => q.l.hole && !done.some(w => w !== o && !w.l.hole && w.l.area < o.l.area && w.l.area > q.l.area && inside(q.l.c[0], w.l.c)) && inside(q.l.c[0], o.l.c)), ring = [o, ...holes].flatMap(q => Array.from({ length: q.n }, (_, i) => q.top + i));
      const get = q => Array.from({ length: q.n }, (_, i) => xz(q.top + i));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(get(o), holes.map(get))) { const A = xz(ring[a]), B = xz(ring[b]), C = xz(ring[c]); if ((B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y) > 0) idx.push(ring[a], ring[b], ring[c]); else idx.push(ring[a], ring[c], ring[b]); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return { geo: g, rings: done.map(o => o.p) };
  }
  function inside([x, y], c) { let on = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) { const [ax, ay] = c[i], [bx, by] = c[j]; if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on; } return on; }

  /* ---------- big sweets, for round the outside and for the ones that chase you ---------- */
  const WHITE = '#FFFFFF';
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
  CS.sweets = { swirl, lolly, gumdrop, cane, donut };

  /* ---------- the sweets ---------- */
  const KIND = {
    bug: { color: '#FFC3DC', geo: () => CS.put(CS.bugGeo('#F0528E', '#FFC3DC'), 0, 0, 0, 0, 0, 0, 1.12, 1.12, 1.12), walk: 'trot' },
    jelly: { color: '#C9A5FF', geo: () => CS.tone(CS.put(CS.roundBox(1.36, 1.26, 1.36, 0.32, 3), 0, 0.63, 0), '#7A43E0', '#C9A5FF'), walk: 'hop' },
    jaw: { color: '#FF8A9C', geo: () => { const g = CS.sweets.swirl(0.8, '#EE3E57', '#FFFFFF', 4, 1.5); return g; }, walk: 'roll', mid: 0.8 },
    toffee: { color: '#E39A4A', geo: () => CS.put(CS.merge([CS.tone(CS.spin([[0.95, 0], [1.05, 0.2], [0.8, 0.95], [0.5, 1.3], [0.62, 1.6], [0.5, 1.72], [0.3, 1.6]], 24), '#8A4F3E', '#E39A4A'), P(CS.spin([[0.02, 1.5], [0.42, 1.6]], 20), '#5A2F25')]), 0, 0, 0, 0, 0, 0, 0.8, 0.8, 0.8), walk: 'waddle' },
    gum: { color: '#7DF5DE', geo: () => gumdrop('#19C9A4', 0.8), walk: 'hop' }
  };

  /* S: one of the six in mazes.js */
  const maker = S => function build(K) {
    const { map: MAP, floor: FLOOR, wall: WALL, bowl: BOWL, sweets: SWEETS, foes: FOES, rest: REST, hunt: HUNT, putty: PUTTY } = S;
    /* after dark the walls, the bowl and the mints shine by themselves */
    const shine = (geo, f) => { if (!S.glow) return; const g = geo.attributes.glow, p = geo.attributes.position; for (let i = 0; i < g.count; i++) g.setX(i, -f(p.getY(i))); };
    const { G, A, root, mat } = K, H = MAP.length, W = MAP[0].length, at = (x, y) => (y < 0 || y >= H ? '#' : MAP[y][(x + W) % W]), X = c => (c - (W - 1) / 2) * CELL, Z = r => (r - (H - 1) / 2) * CELL, bw = W * CELL, bh = H * CELL;
    const free = (x, y) => at(x, y) === '.' || at(x, y) === '-', wrap = c => (c + W) % W, open = (c, r, d) => free(c + DIR[d][0], r + DIR[d][1]);
    const walls = wallGeo(outlines((x, y) => x >= 0 && y >= 0 && x < W && y < H && MAP[y][x] === '#', W, H), W, H); K.table(-1.5, Math.hypot(bw, bh) * 0.5);

    /* the floor, darker along the foot of the walls */
    K.board(bw - 0.4, bh - 0.4, FLOOR, CS.mix(WALL[1], FLOOR[1], 0.25), (g, px) => {
      const foot = new Path2D(); for (const r of walls.rings) { r.forEach((q, k) => { if (k) foot.lineTo(q[0], q[1]); else foot.moveTo(q[0], q[1]); }); foot.closePath(); }
      g.shadowColor = '#' + CS.shade(FLOOR[1], -0.55).getHexString(); g.fillStyle = g.shadowColor; for (const [blur, a] of [[1.1, 0.42], [0.4, 0.4]]) { g.shadowBlur = blur * px; g.globalAlpha = a; g.fill(foot, 'evenodd'); }
    });
    P(walls.geo, (x, y) => CS.mix(WALL[0], WALL[1], smooth(0.05, 0.86, y))); shine(walls.geo, y => S.glow * smooth(0.1, 0.9, y)); K.add(walls.geo);

    /* the bowl in the middle, and a hood over each end of a tunnel */
    let bx = 0, by = 0, bn = 0; MAP.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'B') { bx += x; by += y; bn++; } })); bx /= bn; by /= bn; const nest = { x: X(bx), z: Z(by), c: bx, r: by - 2 };
    const bowl = CS.spin([[1.2, 0], [1.7, 0.05], [2.35, 0.5], [2.66, 1.06], [2.7, 1.2], [2.62, 1.27], [2.5, 1.2], [2.1, 0.62], [1.2, 0.3], [0.02, 0.26]], 56); P(bowl, (x, y, z, nx, ny) => (Math.hypot(x, z) < 2.6 && ny > 0.05 ? CS.mix(CS.shade(BOWL, 0.62), CS.shade(BOWL, 0.82), smooth(0.2, 1.2, y)) : CS.mix(CS.shade(BOWL, -0.16), BOWL, smooth(0, 1, y)))); shine(bowl, () => 0.25); K.add(CS.put(bowl, nest.x, 0, nest.z));
    MAP.forEach((row, y) => { if (row[0] !== '-') return; for (const s of [-1, 1]) {
      const rings = [], N = 8, len = 3.7, x0 = s * (bw / 2 - 1.7); for (let k = 0; k <= N; k++) for (const e of [0.012, 0.988]) { if (k === N && e > 0.5) break; const a = (k + e) / (N + 0.012), x = x0 + s * len * a, r = []; for (let j = 0; j < 40; j++) { const t = (j / 40) * TAU, q = 1.32 - 0.1 * smooth(0.9, 1, a); r.push([x, Math.max(-0.3, Math.sin(t) * q * 1.7), Math.cos(t) * q * s]); } rings.push(r); }
      const skin = CS.loft(rings, false, true); let v = 0; P(skin, () => { const ring = Math.floor(v++ / 40); return CS.color(ring >= rings.length ? BOWL : (ring >> 1) % 2 ? '#FFFFFF' : BOWL); }); K.add(CS.put(skin, 0, 0, Z(y)));
      const dark = new THREE.Mesh(new THREE.CylinderGeometry(1.27, 1.27, len - 0.3, 30, 1, true).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: CS.shade(BOWL, -0.72), side: THREE.BackSide, fog: false })); dark.position.set(x0 + s * (len / 2 - 0.1), 0.06, Z(y)); dark.scale.y = 1.66; root.add(dark); K.add(P(CS.roundBox(3.6, 1.5, 3.5, 0.6, 3).translate(s * (bw / 2 + 0.75), -0.79, Z(y)), CS.shade(WALL[1], -0.1)));
    } });

    /* big sweets round the outside, clear of the maze */
    { const dress = [], C = SWEETS, bold = C.filter(c => c !== '#FFFFFF'), B = k => bold[k % bold.length], sw = CS.sweets, hw = bw / 2 + 0.8, hh = bh / 2 + 0.8, lay = (geo, x, z, y, rx, ry, rz, k) => dress.push(CS.put(geo, x, -1.5 + y, z, rx, ry, rz, k, k, k));
      for (const s of [-1, 1]) {
        lay(sw.lolly(B(s > 0 ? 0 : 1), '#FFFFFF'), s * (hw + 4.2), hh - 1, 1.1, -Math.PI / 2 + 0.02, 0, -s * 0.5, 1.3); lay(sw.donut(2, 0.95, '#E9B36A', B(s > 0 ? 2 : 0)), s * (hw + 4.6), -hh + 3.4, 0, 0, s, 0, 1.25);
        lay(sw.gumdrop(C[s > 0 ? 1 : 2], 1.5), s * (hw + 3.2), -0.6 + s * 1.4, 0, 0, 0, 0, 1.2); lay(sw.gumdrop(C[s > 0 ? 2 : 3], 1.1), s * (hw + 6.4), 1.6 - s, 0, 0, 0, 0, 1.15);
        lay(sw.cane(9, 0.62, B(s > 0 ? 2 : 0), '#FFFFFF'), s * (hw + 9.4), -hh + 9.5, 0.75, -Math.PI / 2, 0, s * 0.4, 1.1); lay(sw.donut(1.7, 0.8, '#E9B36A', C[s > 0 ? 0 : 2]), s * (hw + 10.4), hh - 2.6, 0, 0, 0, 0, 1.2);
        for (let k = 0; k < 5; k++) { const c = C[(k + (s > 0 ? 1 : 3)) % 4]; lay(k % 2 ? sw.gumdrop(c, 1.15) : CS.tone(new THREE.SphereGeometry(1.25, 24, 18).translate(0, 1.25, 0), CS.shade(c, -0.14), CS.shade(c, 0.3)), -hw + (k + 0.5) * (2 * hw / 5) + s * 1.3, s * (hh + 3.6 + (k % 3) * 0.9), 0, 0, k, 0, 1); }
      }
      K.add(CS.merge(dress)); }

    /* where you start, the four kits, and a mint on every other square */
    const mid = (W - 1) / 2; let sr = H - 2; while (!free(mid, sr)) sr--; const corner = [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]];
    const near = (x, y) => { let best = null, bd = 1e9; for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) { const d = Math.abs(c - x) + Math.abs(r - y); if (MAP[r][c] === '.' && d < bd) { bd = d; best = [c, r]; } } return best; };
    const kits = corner.map(([x, y]) => near(x, y + (y < H / 2 ? 2 : -2))), mint = new Int16Array(W * H).fill(-1), spots = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (MAP[r][c] === '.' && !(c === mid && r === sr) && !kits.some(q => q[0] === c && q[1] === r)) { mint[r * W + c] = spots.length; spots.push({ c, r, x: X(c), z: Z(r), on: true, wait: Math.hypot(X(c), Z(r)) * 0.018 }); }
    const ring = P(new THREE.TorusGeometry(0.3, 0.145, 8, 18), (x, y) => CS.mix('#0FBFA0', '#8CF9E4', smooth(-0.34, 0.34, y))); ring.rotateX(-Math.PI / 2 + 0.5); const mints = K.many(ring, spots.length, CS.mat({ emissive: '#0E8F7C', emissiveIntensity: S.dark ? 0.9 : 0.35 }));
    const goods = kits.map(([c, r], k) => { const o = K.whole(1.5); o.position.set(X(c), 0, Z(r)); const glow = K.glow('#FFFFFF', 4.4, true, true); glow.position.set(X(c), 0.05, Z(r)); return { o, glow, c, r, x: X(c), z: Z(r), on: true, t: k * 1.7, k: 1 }; });

    /* the sweets, each in its own colours so one can change without the others, and the putty that holds them */
    const lumps = (() => { const q = CS.rng(5), out = []; for (let k = 0; k < 7; k++) { const t = (k / 7) * TAU + q() * 0.5, s = 0.62 * (0.8 + q() * 0.45); out.push(CS.put(new THREE.SphereGeometry(1, 18, 12), Math.sin(t) * 0.81, s * 0.24, Math.cos(t) * 0.81, 0, q() * 3, 0, s, s * 0.8, s)); } return CS.tone(CS.merge(out), '#0A5FD0', '#5FB4FF'); })();
    const foes = FOES.map(([kind, speed], k) => {
      const Q = KIND[kind], mt = CS.mat({ emissive: '#000000' }), body = CS.mesh(Q.geo(), mt), o = new THREE.Group(), spin = new THREE.Group(); spin.add(body); o.add(spin); root.add(o); if (Q.mid) spin.position.y = Q.mid;
      const a = (k / FOES.length) * TAU + 0.6, f = { kind, Q, speed, o, body, mt, k0: k, bowl: { x: nest.x + Math.sin(a) * 1.12, z: nest.z + Math.cos(a) * 1.12 }, corner: corner[[1, 0, 3, 2, 1][k]], c: 0, r: 0, d: 0, k: 0, x: 0, y: 0, z: 0, yaw: 0, t: k * 0.7, state: 'bowl', wait: 0, soft: false, run: 0, size: 1, held: 0 };
      f.mess = K.add(lumps.clone()); f.mess.visible = false; f.mess.rotation.y = k * 1.3; return f;
    });
    const beam = K.glow('#FFFFFF', 5.2, true, !S.dark); beam.position.y = 0.04; K.ghost();
    const torch = S.dark ? new THREE.PointLight('#8FC4FF', 20, 15, 1.5) : null; if (torch) { torch.position.y = 2.2; root.add(torch); }

    /* ---------- a fresh try. The mints already eaten stay eaten ---------- */
    const you = { c: 0, r: 0, d: 1, k: 0, go: false, x: 0, z: 0, ox: 0, oz: 0, yaw: 0, want: -1, asked: 9 }, l = { view: { box: [bw / 2 + 2.1, bh / 2 + 0.9, -0.6, 1.2], pitch: 1.05, turn: true }, you };
    let left = spots.length, putty = 0, phase = 0, clock = 0, chain = 0, spree = 0, popIn = 0, shown = false;
    const place = a => { a.x = X(a.c + DIR[a.d][0] * a.k); a.z = Z(a.r + DIR[a.d][1] * a.k); if (a.k > 0.5) { if (a.c + DIR[a.d][0] < 0) a.x += W * CELL; else if (a.c + DIR[a.d][0] >= W) a.x -= W * CELL; } };
    l.reset = full => {
      if (full) for (const g of goods) { g.on = true; g.k = Math.min(g.k, 0.05); } putty = phase = clock = chain = spree = 0;
      Object.assign(you, { c: mid, r: sr, d: 1, k: 0, go: false, ox: 0, oz: 0, yaw: 0, want: -1, asked: 9 }); place(you);
      foes.forEach((f, k) => { Object.assign(f, { state: 'bowl', wait: 0.5 + k * 1.9, soft: false, size: 1, run: 0, x: f.bowl.x, z: f.bowl.z, y: 0.3 }); tint(f, 0); });
    };
    l.say = () => ({ text: left + (left === 1 ? ' mint left' : ' mints left'), k: 1 - left / spots.length }); l.hot = () => (putty > 0 ? { text: 'Stuck in the putty', k: putty / PUTTY } : null);
    l.lost = () => (left === 1 ? 'One mint is' : left + ' mints are') + ' left. The ones you have eaten stay eaten, and the kits are back in their corners.';

    /* ---------- you ---------- */
    function steer(q, dt) { you.asked += dt; if (q.way >= 0) { you.want = q.way; you.asked = 0; } else if (you.asked > 1.1) you.want = -1; }
    function drive(dt) {
      const w = you.want, old = you.d;
      if (you.go && w >= 0 && w !== you.d) {
        if (w === BACK(you.d)) { you.c = wrap(you.c + DIR[you.d][0]); you.r += DIR[you.d][1]; you.k = 1 - you.k; you.d = w; you.want = -1; }
        /* a turn asked for a moment too late still counts */
        else if (you.k < 0.36 && open(you.c, you.r, w)) { you.ox += DIR[you.d][0] * you.k * CELL; you.oz += DIR[you.d][1] * you.k * CELL; you.k = 0; you.d = w; you.want = -1; }
      }
      if (!you.go && w >= 0 && open(you.c, you.r, w)) { you.d = w; you.go = true; you.want = -1; }
      if (you.go) {
        you.k += SPEED * dt;
        while (you.k >= 1) {
          you.c = wrap(you.c + DIR[you.d][0]); you.r += DIR[you.d][1]; you.k -= 1; touch(you.c, you.r);
          if (you.want >= 0 && you.want !== you.d && open(you.c, you.r, you.want)) { you.d = you.want; you.want = -1; } else if (!open(you.c, you.r, you.d)) { you.k = 0; you.go = false; break; }
        }
      }
      if (you.go && you.k > 0.56) touch(wrap(you.c + DIR[you.d][0]), you.r + DIR[you.d][1]);
      if (you.d !== old) K.you.g.kick(0.9); place(you); const f = Math.exp(-15 * dt); you.ox *= f; you.oz *= f;
    }
    l.begin = (q, dt) => { steer(q, dt); drive(dt); return you.go; };
    function touch(c, r) {
      for (const g of goods) if (g.on && g.c === c && g.r === r) {
        g.on = false; g.t = 0; K.score(50); G.sfx('unlock'); K.you.g.kick(4); G.shake(0.2); G.lens.ring(you.x, 1, you.z, 0.7); K.puff(you.x, 0.6, you.z, { n: 14, v: 5, up: 2, s: 0.3, life: 0.6, c: '#BFE6FF' });
        putty = PUTTY; chain = 0; for (const f of foes) if (f.state === 'go' || f.state === 'out') f.soft = true;
      }
      const n = mint[r * W + c]; if (n < 0 || !spots[n].on) return; spots[n].on = false; left--; K.score(10); mints.hide(n); const w = ++spree % 14; G.sfx('mint', 1 + (w < 8 ? w : 14 - w)); K.you.g.kick(0.5); if (!left) { putty = 0; K.win(); }
    }
    l.won = () => { for (const f of foes) if (f.state === 'go' || f.state === 'out') { f.state = 'gone'; f.wait = 99; K.burst(f.x, 0.8, f.z, f.Q.color); } };

    /* ---------- the sweets ---------- */
    const turnBack = f => { f.c = wrap(f.c + DIR[f.d][0]); f.r += DIR[f.d][1]; f.k = 1 - f.k; f.d = BACK(f.d); f.run = 0; };
    /* the square each one is making for */
    function goal(f) {
      if (phase % 2 === 0) return f.corner; if (f.kind === 'jelly') return [you.c + DIR[you.d][0] * 4, you.r + DIR[you.d][1] * 4];                 // gets in front of you
      if (f.kind === 'toffee') return Math.abs(f.c - you.c) + Math.abs(f.r - you.r) < 4 ? f.corner : [you.c, you.r]; return [you.c, you.r];          // loses its nerve close up. The bug and the gumdrop come straight for you
    }
    function choose(f) {
      const ways = [0, 1, 2, 3].filter(d => d !== BACK(f.d) && open(f.c, f.r, d)); if (!ways.length) { f.d = BACK(f.d); f.run = 0; return; }
      let d = ways[0]; if (ways.length > 1) { if (f.kind === 'jaw' && ways.includes(f.d)) d = f.d; else if (f.kind === 'jaw' && Math.random() < 0.3) d = ways[Math.floor(Math.random() * ways.length)]; else if (f.kind === 'gum' && Math.random() < 0.62) d = ways[Math.floor(Math.random() * ways.length)]; else { const [c, r] = goal(f); let bd = 1e9; for (const w of ways) { const x = f.c + DIR[w][0] - c, y = f.r + DIR[w][1] - r, q = x * x + y * y; if (q < bd) { bd = q; d = w; } } } }
      if (d !== f.d) f.run = 0; f.d = d;                                                                                                               // the jawbreaker only turns when it hits a wall
    }
    /* they get faster as the mints run out. Tunnels suit you better than them */
    const pace = f => f.speed * SPEED * K.pace() * lerp(1, 1.13, 1 - left / spots.length) * (f.kind === 'jaw' ? lerp(0.8, 1.26, smooth(0, 5, f.run)) : 1) * (at(0, f.r) === '-' && (f.c < 3 || f.c > W - 4) ? 0.62 : 1);
    const tint = (f, k) => { const c = f.mt; if (!k) { c.color.setRGB(1, 1, 1); c.emissive.setRGB(0, 0, 0); return; } const t = CS.color('#4F8DFF'); c.color.setRGB(1, 1, 1).lerp(t, k * 0.75).multiplyScalar(1 - 0.35 * k); c.emissive.copy(t).multiplyScalar(k * 0.42); };
    function move(f, dt) {
      const held = putty > 0 && f.soft; f.t += dt; f.size = damp(f.size, 1, 9, dt);
      if (f.state === 'gone') { if ((f.wait -= dt) <= 0) { Object.assign(f, { state: 'bowl', wait: 1.2, x: f.bowl.x, z: f.bowl.z, y: 0.3, size: 0.01, soft: false }); G.sfx('bubble'); } }
      else if (f.state === 'bowl') { f.x = f.bowl.x; f.z = f.bowl.z; f.y = 0.3; if (putty <= 0 && (f.wait -= dt) <= 0) Object.assign(f, { state: 'out', fly: 0, fx: f.x, fz: f.z }); }
      else if (f.state === 'out') { f.fly += dt / 0.62; const k = clamp(f.fly); f.x = lerp(f.fx, X(nest.c), k); f.z = lerp(f.fz, Z(nest.r), k); f.y = lerp(0.3, 0, k) + Math.sin(k * Math.PI) * 2.3; if (k >= 1) { Object.assign(f, { state: 'go', c: nest.c, r: nest.r, k: 0, y: 0, d: Math.random() < 0.5 ? 1 : 3, run: 0, size: 0.86 }); if (!open(f.c, f.r, f.d)) f.d = BACK(f.d); } }
      else if (!held) { f.k += pace(f) * dt; let guard = 0; while (f.k >= 1 && guard++ < 4) { f.c = wrap(f.c + DIR[f.d][0]); f.r += DIR[f.d][1]; f.k -= 1; f.run++; choose(f); } place(f); }
      const dx = f.x - you.x, dz = f.z - you.z; if ((f.state === 'go' || (f.state === 'out' && f.fly > 0.75)) && dx * dx + dz * dz < 1.5) {
        if (!held) return K.lose(); const pts = 200 * Math.pow(2, Math.min(3, chain++)); f.state = 'gone'; f.wait = 2.6; f.soft = false; G.sfx('pop'); G.sfx('ring', chain); G.shake(0.3); K.you.g.kick(3); A.stop = 0.1; K.burst(f.x, 0.8, f.z, f.Q.color, 16); K.score(pts, f.x, 2, f.z);
      }
    }
    l.step = (dt, q) => {
      steer(q, dt); if (putty > 0 && (putty -= dt) <= 0) { for (const f of foes) f.soft = false; G.sfx('fizzle'); }
      /* they rest, then hunt, then rest. Each time they change their minds they turn round */
      if (putty <= 0) { clock += dt; if (clock > (phase % 2 ? HUNT : Math.max(1.5, REST - phase * 0.5))) { clock = 0; phase++; for (const f of foes) if (f.state === 'go') turnBack(f); } }
      drive(dt); for (const f of foes) { if (A.at !== 'run') break; move(f, dt); }
    };

    /* ---------- drawing it ---------- */
    l.draw = dt => {
      const t = G.clock, blink = putty > 0 && putty < 1.7 && Math.sin(putty * 20) > 0.1;
      /* the mints appear from the middle outwards */
      if (!shown) { if (G.state === 'level') popIn += dt; let all = true; spots.forEach((s, n) => { if (!s.on) return; const k = clamp((popIn - 0.25 - s.wait) / 0.4); if (k < 1) all = false; if (k > 0) { const z = 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.35; mints.setMatrixAt(n, m4.makeScale(z, z, z).setPosition(s.x, 0.34, s.z)); } }); mints.instanceMatrix.needsUpdate = true; if (all) shown = true; }
      for (const g of goods) { g.t += dt; g.k = damp(g.k, g.on ? 1 : 0, g.on ? 6 : 14, dt); g.o.visible = g.glow.visible = g.k > 0.02; g.o.scale.setScalar(Math.max(0.001, g.k)); g.o.rotation.set(-0.12, Math.sin(g.t * 0.9) * 0.5 - 0.3 + (A.fit.yaw || 0), 0); g.o.position.y = 1.5 + Math.sin(g.t * 2.2) * 0.14 + (1 - g.k) * 1.6; }
      const go = you.go && A.at === 'run' && G.state === 'level', d = DIR[you.d]; K.pose(dt, { x: you.x + you.ox, y: 0.16, z: you.z + you.oz, yaw: A.at === 'ready' && !you.go ? A.fit.yaw : Math.atan2(d[0], d[1]), speed: go ? SPEED * CELL : 0, happy: putty > 0 });
      /* the sweets, each with its own way of getting about */
      for (const f of foes) {
        f.o.visible = f.state !== 'gone'; const held = putty > 0 && f.soft && f.state === 'go'; f.held = damp(f.held, held ? (blink ? 0.72 : 1) : 0, held ? 9 : 12, dt); f.mess.visible = f.held > 0.03; if (f.mess.visible) { f.mess.position.set(f.x, -0.05, f.z); f.mess.scale.set(f.held, f.held * (1 + Math.sin(t * 5 + f.k0) * 0.05), f.held); }
        if (!f.o.visible) continue; const moving = f.state === 'go' && !held && A.at === 'run', dd = DIR[f.d]; tint(f, putty > 0 && f.soft ? (blink ? 0.15 : 1) : 0);
        if (f.state === 'go') f.yaw = CS.dampAng(f.yaw, Math.atan2(dd[0], dd[1]), 13, dt); else if (f.state === 'bowl') f.yaw = CS.dampAng(f.yaw, Math.PI + Math.sin(f.t * 0.7) * 0.8, 4, dt);
        let y = f.y, sy = 1, rz = 0; const w = f.t * (moving ? 1 : 0.5);
        if (f.Q.walk === 'hop') { const q = Math.abs(Math.sin(w * 6.5)); y += moving ? q * 0.34 : 0; sy = moving ? 0.88 + q * 0.22 : 1 + Math.sin(f.t * 5) * 0.03; } else if (f.Q.walk === 'trot') { rz = moving ? Math.sin(w * 15) * 0.13 : 0; y += moving ? Math.abs(Math.sin(w * 15)) * 0.1 : 0; } else if (f.Q.walk === 'waddle') { rz = moving ? Math.sin(w * 9) * 0.16 : 0; sy = 1 + Math.sin(w * 18) * 0.04; } else if (moving) f.body.rotation.x += (pace(f) * CELL * dt) / 0.8;
        f.o.position.set(f.x + (held ? Math.sin(t * 38 + f.k0) * 0.04 : 0), y, f.z); f.o.rotation.set(0, f.yaw, rz); f.o.scale.set(f.size * (2 - sy), f.size * sy, f.size * (2 - sy));
      }
      beam.position.x = you.x + you.ox; beam.position.z = you.z + you.oz; if (torch) { torch.position.x = beam.position.x; torch.position.z = beam.position.z; } beam.material.opacity = A.at === 'caught' ? 0 : 0.62;
    };
    l.maze = { W, H, MAP, free, open, mint, spots, goods, foes, you, DIR, wrap, putty: () => putty }; return l;      // for the test player
  };

  /* what is different at night: a cooler, weaker sun, so the glow shows */
  const NIGHT = { dark: 1, sun: { color: '#C4D2FF', power: 1.25 }, hemi: { sky: '#8EA4FF', ground: '#5A4FB8', power: 1.6 } };
  CS.MAZES.forEach((S, i) => {
    CS.LEVELS[i] = {
      name: 'Mint Run', song: 'run', look: Object.assign({ table: S.table }, S.dark ? NIGHT : null), build: maker(S),
      tip: 'Eat every mint. Pick up an impression kit and its putty holds the sweets still, so you can pop them.', keys: 'Move with the arrow keys.', thumbs: 'Swipe to move.'
    };
  });
})();
