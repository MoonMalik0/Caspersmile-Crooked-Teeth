/* The town: fourteen houses shaped like the teeth of one arch, and everything on the street.
   Each house has a crooked pose and a straight pose. Finding aligners moves it from one to the other. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, TAU } = CS;
  const DEG = Math.PI / 180;

  /* ---------- tooth shapes ----------
     n: how square the footprint is. ws/ds: width and depth at a height from 0 to 1.
     cusps: bumps on the roof [x, z, spread, height]. The same shapes make the clear aligners. */
  const SHAPES = (CS.SHAPES = {
    I: { n: 3.5, ws: h => lerp(0.8, 1, smooth(0, 0.8, h)), ds: h => lerp(1, 0.6, smooth(0.15, 1, h)), rs: 0.3, rv: 0.07, crown: 0.03, cusps: [] },
    C: { n: 2.9, ws: h => lerp(0.82, 1, smooth(0, 0.5, h)) * (1 - 0.12 * smooth(0.6, 1, h)), ds: h => lerp(1, 0.68, smooth(0.2, 1, h)), rs: 0.42, rv: 0.1, crown: 0, cusps: [[0, 0, 0.5, 0.15]] },
    P: { n: 3, ws: h => lerp(0.84, 1, smooth(0, 0.5, h)) * (1 - 0.07 * smooth(0.7, 1, h)), ds: h => lerp(0.92, 1, smooth(0, 0.4, h)) * (1 - 0.12 * smooth(0.6, 1, h)), rs: 0.3, rv: 0.09, crown: 0, cusps: [[0, 0.52, 0.36, 0.11], [0, -0.52, 0.34, 0.08]] },
    M: { n: 3.6, ws: h => lerp(0.88, 1, smooth(0, 0.45, h)) * (1 - 0.05 * smooth(0.7, 1, h)), ds: h => lerp(0.9, 1, smooth(0, 0.4, h)) * (1 - 0.08 * smooth(0.6, 1, h)), rs: 0.2, rv: 0.08, crown: 0, cusps: [[-0.52, 0.52, 0.27, 0.1], [0.52, 0.52, 0.27, 0.085], [-0.52, -0.52, 0.27, 0.085], [0.52, -0.52, 0.27, 0.1]] }
  });
  const cusp = (CS.cusp = (T, H, x, z) => {
    let c = T.crown * H * (1 - x * x);
    for (const q of T.cusps) c += q[3] * H * Math.exp(-((x - q[0]) * (x - q[0]) + (z - q[1]) * (z - q[1])) / (q[2] * q[2]));
    return c;
  });
  const sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

  /* Roof height above local (x, z), or -Infinity outside the footprint. */
  CS.toothRoof = function (T, w, d, H, x, z) {
    const u = x / ((w / 2) * T.ws(1)), v = z / ((d / 2) * T.ds(1));
    const r = Math.pow(Math.pow(Math.abs(u), T.n) + Math.pow(Math.abs(v), T.n), 1 / T.n);
    if (r > 1) return -Infinity;
    const k = (r - (1 - T.rs)) / T.rs;
    const base = k > 0 ? H - H * T.rv * (1 - Math.sqrt(Math.max(0, 1 - k * k))) : H;
    return base + cusp(T, H, u, v);
  };

  CS.toothGeo = function (T, w, d, H, o) {
    o = Object.assign({ around: 44, wall: 9, y0: -1.5, cap: true, grow: 0 }, o);
    const rings = [], a = w / 2, b = d / 2, e = 2 / T.n, Rv = H * T.rv;
    const ring = (rho, y, k) => {
      const h = clamp(y / H), A = a * T.ws(h) + o.grow, B = b * T.ds(h) + o.grow, r = [];
      for (let i = 0; i < o.around; i++) {
        const t = (i / o.around) * TAU, cx = sp(Math.cos(t), e) * rho, cz = sp(Math.sin(t), e) * rho;
        r.push([cx * A, y + cusp(T, H, cx, cz) * k + (o.grow || 0) * (k > 0.99 ? 1 : 0), cz * B]);
      }
      rings.push(r);
    };
    const top = H - Rv;
    for (let i = 0; i <= o.wall; i++) { const y = lerp(o.y0, top, i / o.wall); ring(1, y, smooth(0.5, 1, y / top)); }
    for (let i = 1; i <= 3; i++) { const t = (i / 3) * Math.PI / 2; ring(1 - T.rs + T.rs * Math.cos(t), top + Rv * Math.sin(t), 1); }
    for (const f of [0.72, 0.42, 0.14]) ring((1 - T.rs) * f, H, 1);
    return CS.loft(rings, false, o.cap);
  };

  /* ---------- the fourteen houses, west to east ---------- */
  const KIND = {
    I: { t: 'I', mm: 8.5, d: 7.4, h: 14.6 }, L: { t: 'I', mm: 6.5, d: 6.6, h: 12.6 }, C: { t: 'C', mm: 7.5, d: 8.2, h: 13.6 },
    P1: { t: 'P', mm: 7, d: 8.8, h: 11.6 }, P2: { t: 'P', mm: 7, d: 9, h: 11 }, M1: { t: 'M', mm: 10, d: 10.6, h: 12.4 }, M2: { t: 'M', mm: 9.5, d: 10.4, h: 10.8 }
  };
  /* k: kind. out, yaw, side, fwd, sink: how far off it starts (units and degrees). from, len: which aligners move it. */
  const ROW = [
    { k: 'M2', out: -1.2, yaw: 14, side: 6, fwd: -4, sink: -0.6, from: 5, len: 5 },
    { k: 'M1', out: 1.5, yaw: -10, side: -6, fwd: 3, sink: 0, from: 3, len: 5 },
    { k: 'P2', out: -2.2, yaw: 24, side: 8, fwd: -5, sink: 0.3, from: 4, len: 4 },
    { k: 'P1', out: 1.2, yaw: -19, side: -8, fwd: 4, sink: 0, from: 6, len: 5 },
    { k: 'C', out: 2.5, yaw: 13, side: 10, fwd: 6, sink: 1, from: 2, len: 6 },
    { k: 'L', out: -2.3, yaw: -25, side: -10, fwd: -6, sink: -0.9, from: 1, len: 5 },
    { k: 'I', out: 0.9, yaw: 15, side: 8, fwd: 5, sink: 0, from: 0, len: 4 },
    { k: 'I', out: -0.7, yaw: -18, side: -9, fwd: -3, sink: -0.7, from: 0, len: 6 },
    { k: 'L', out: 1.9, yaw: 27, side: 11, fwd: 6, sink: 0.2, from: 1, len: 6 },
    { k: 'C', out: -0.9, yaw: -14, side: -7, fwd: -5, sink: 1.1, from: 3, len: 6 },
    { k: 'P1', out: 1.9, yaw: 21, side: 8, fwd: 4, sink: 0, from: 5, len: 6 },
    { k: 'P2', out: -2, yaw: -23, side: -10, fwd: -4, sink: 0, from: 7, len: 5 },
    { k: 'M1', out: 1, yaw: 9, side: 5, fwd: 3, sink: 0, from: 8, len: 4 },
    { k: 'M2', out: -1.4, yaw: -15, side: -8, fwd: 4, sink: 0, from: 7, len: 5 }
  ];
  const TOTAL = (CS.TOTAL = 12);
  const DOORS = ['#0092FF', '#CF4C63', '#0D1440', '#787FF9', '#FA9E57', '#0092FF', '#CF4C63', '#0092FF', '#787FF9', '#0D1440', '#FA9E57', '#0092FF', '#CF4C63', '#787FF9'];

  const _mx = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();

  function buildHouse(h, i, rnd) {
    const T = h.T, a = h.w / 2, b = h.d / 2, geos = [];
    const white = CS.color('#FFFFFF'), warm = CS.color('#FFFAF5'), foot = CS.color('#F3BDBB'), roof = CS.color('#CFE7FB');
    geos.push(CS.paint(CS.toothGeo(T, h.w, h.d, h.h), (x, y, z, nx, ny) => {
      const c = warm.clone().lerp(white, smooth(0, 0.5, y / h.h));
      c.lerp(foot, smooth(2.2, 0, y) * 0.75);
      return c.lerp(roof, smooth(0.25, 0.85, ny) * smooth(0.6, 0.85, y / h.h) * 0.85);
    }));
    /* a point on the wall: u from -1 to 1 across, side 1 street, -1 lagoon */
    const wall = (u, y, side) => {
      const k = clamp(y / h.h), v = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), T.n)), 1 / T.n);
      return [u * a * T.ws(k), y, side * v * b * T.ds(k)];
    };
    const stick = (g, u, y, side, lift) => {
      const e = 0.02, p = wall(u, y, side), l = wall(u - e, y, side), r = wall(u + e, y, side), t = wall(u, y + 0.1, side), q = wall(u, y - 0.1, side);
      X.set(r[0] - l[0], r[1] - l[1], r[2] - l[2]).normalize(); Y.set(t[0] - q[0], t[1] - q[1], t[2] - q[2]).normalize();
      Z.crossVectors(X, Y).multiplyScalar(side).normalize(); Y.set(0, 1, 0).addScaledVector(Z, -Z.y).normalize(); X.crossVectors(Y, Z);
      _mx.makeBasis(X, Y, Z).setPosition(p[0] + Z.x * (lift || 0), p[1] + Z.y * (lift || 0), p[2] + Z.z * (lift || 0));
      geos.push(g.applyMatrix4(_mx));
    };
    const glass = '#2E63A8', frame = '#BFDFFA';
    const windowAt = (u, y, side, w, hh, box) => {
      const lit = rnd() < 0.72 ? 1 : 0;
      stick(CS.paint(CS.archSlab(w + 0.34, hh + 0.34, 0.2), frame), u, y - 0.17, side, -0.05);
      stick(CS.paint(CS.archSlab(w, hh, 0.2), glass, lit), u, y, side, 0.02);
      stick(CS.paint(new THREE.BoxGeometry(0.1, hh - 0.1, 0.08).translate(0, hh / 2, 0.24), frame), u, y, side, 0);
      stick(CS.paint(new THREE.BoxGeometry(w, 0.1, 0.08).translate(0, hh * 0.48, 0.24), frame), u, y, side, 0);
      stick(CS.paint(CS.roundBox(w + 0.7, 0.2, 0.5, 0.08).translate(0, -0.12, 0.2), '#FFFFFF'), u, y, side, 0);
      if (box) {
        stick(CS.paint(CS.roundBox(w + 0.5, 0.42, 0.5, 0.1).translate(0, -0.42, 0.34), h.door), u, y, side, 0);
        for (let q = -1; q <= 1; q++) stick(CS.paint(new THREE.IcosahedronGeometry(0.3 + rnd() * 0.08, 1).translate(q * w * 0.36, -0.12, 0.42), q ? '#5FD3AE' : '#8BE8C9'), u, y, side, 0);
      }
    };
    const cols = h.w > 9.6 ? [-0.56, 0, 0.56] : [-0.4, 0.4];
    const rows = h.h > 12 ? [4.9, 8.4] : [4.8, 7.9];
    const dc = i % 2 ? 0 : cols.length - 1;              // the door sits to one side, never in the middle
    for (const side of [1, -1]) {
      rows.forEach((y, ri) => cols.forEach((u, ci) => {
        if (side > 0 || (ri + ci + i) % 3) windowAt(u, y, side, 1.4, 2.05, side > 0 && ri === 0 && (ci + i) % 2 === 0);
      }));
      const u = cols[side > 0 ? dc : cols.length - 1 - dc];
      stick(CS.paint(CS.archSlab(2.5, 3.35, 0.22), '#FFFFFF'), u, 0, side, -0.02);
      stick(CS.paint(CS.archSlab(1.9, 3.02, 0.28), h.door), u, 0, side, 0.03);
      stick(CS.paint(CS.archSlab(1.05, 0.95, 0.3), '#FFE1B0', 1), u, 1.78, side, 0.05);
      stick(CS.paint(new THREE.IcosahedronGeometry(0.11, 1).translate(0.6, 1.35, 0.38), '#FFD27A'), u, 0, side, 0);
      stick(CS.paint(CS.roundBox(2.9, 0.36, 1.5, 0.12).translate(0, 0.1, 0.62), '#FFEDE5'), u, 0, side, 0);
      stick(CS.paint(new THREE.IcosahedronGeometry(0.19, 1).translate(0, 3.75, 0.3), '#FFE7B8', 1), u, 0, side, 0);
      /* a shop window under a striped awning */
      if (side > 0) {
        const others = cols.filter((c, ci) => ci !== dc), su = others.reduce((p, c) => p + c, 0) / others.length;
        const sw = cols.length > 2 ? 4.3 : 2.5;
        stick(CS.paint(CS.roundBox(sw + 0.4, 2.5, 0.3, 0.14), frame), su, 1.95, 1, 0.02);
        stick(CS.paint(CS.roundBox(sw, 2.1, 0.3, 0.1), glass, 1), su, 1.95, 1, 0.08);
        for (let q = 1; q < (cols.length > 2 ? 3 : 2); q++) stick(CS.paint(new THREE.BoxGeometry(0.12, 2.1, 0.1).translate(-sw / 2 + (sw * q) / (cols.length > 2 ? 3 : 2), 0, 0.2), frame), su, 1.95, 1, 0.08);
        const n = cols.length > 2 ? 9 : 5, aw = sw + 0.9;
        for (let q = 0; q < n; q++) {
          const c = q % 2 ? '#FFFFFF' : h.door, x = -aw / 2 + (aw * (q + 0.5)) / n;
          stick(CS.paint(CS.put(new THREE.BoxGeometry(aw / n, 0.1, 1.55), x, -0.32, 0.7, 0.45), c), su, 3.95, 1, 0);
          stick(CS.paint(new THREE.CylinderGeometry(aw / n / 2, aw / n / 2, 0.1, 8, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2).translate(x, -0.68, 1.4), c), su, 3.95, 1, 0);
        }
      }
    }
    /* chimney pots on the smaller houses */
    if (h.T === SHAPES.P || h.T === SHAPES.C) {
      const cx = h.T === SHAPES.C ? a * 0.42 : -a * 0.3, cz = h.T === SHAPES.C ? -b * 0.1 : 0, y = CS.toothRoof(T, h.w, h.d, h.h, cx, cz);
      geos.push(CS.paint(CS.put(CS.spin([[0.5, -0.6], [0.5, 1.2], [0.66, 1.25], [0.66, 1.55], [0.42, 1.55], [0.42, 1.2]], 14), cx, y, cz), (x, yy) => CS.mix('#F2808F', '#FFB3B3', smooth(y, y + 1.4, yy))));
      h.chimney = { x: cx, y: y + 1.6, z: cz };
    }
    return CS.merge(geos);
  }

  /* The coral collar each house stands in, like a gum line: high between houses, low at the doors. */
  function collar(h) {
    const T = h.T, A = (h.w / 2) * T.ws(0), B = (h.d / 2) * T.ds(0), e = 2 / 2.8, n = 48;
    const lip = t => 0.12 + 1.15 * Math.pow(Math.abs(Math.cos(t)), 1.6);
    const ring = (grow, y) => { const r = []; for (let i = 0; i < n; i++) { const t = (i / n) * TAU; r.push([sp(Math.cos(t), e) * (A + grow), y(t), sp(Math.sin(t), e) * (B + grow)]); } return r; };
    const g = CS.loft([ring(1.5, () => -0.8), ring(1.25, () => 0.02), ring(0.95, t => lip(t) * 0.6), ring(0.6, t => lip(t) * 0.95), ring(0.25, lip), ring(-0.5, t => lip(t) - 0.35)]);
    return CS.paint(g, (x, y) => CS.mix('#EE7486', '#FFA6AC', smooth(0, 1.2, y)));
  }

  /* ---------- street furniture ---------- */
  function lampGeo() {
    const pole = '#0D1440';
    return CS.merge([
      CS.paint(CS.spin([[0.34, 0], [0.34, 0.25], [0.16, 0.5], [0.1, 1.2], [0.09, 4.3]], 10), pole),
      CS.paint(CS.put(new THREE.TorusGeometry(0.55, 0.07, 6, 12, Math.PI), 0.55, 4.3, 0), pole),
      CS.paint(CS.put(CS.spin([[0.02, 0.36], [0.3, 0.3], [0.42, 0]], 12), 1.1, 3.98, 0), pole),
      CS.paint(CS.put(new THREE.SphereGeometry(0.33, 12, 8), 1.1, 3.88, 0), '#FFF1D6', 1)
    ]);
  }
  function puffTree() {
    const g = [CS.paint(CS.spin([[0.34, -0.4], [0.22, 0.6], [0.17, 2.2]], 8), '#A64B66')];
    for (const [x, y, z, r] of [[0, 3.3, 0, 1.45], [0.95, 2.75, 0.3, 1], [-0.85, 2.85, -0.35, 1.05], [0.1, 2.7, -0.95, 0.9], [-0.15, 2.65, 0.95, 0.88]])
      g.push(CS.paint(new THREE.IcosahedronGeometry(r, 2).translate(x, y, z), (a, b) => CS.mix('#2FB592', '#A5F2D8', smooth(1.7, 4.7, b))));
    return CS.merge(g);
  }
  /* a pine that borrows its shape from an interdental brush */
  function brushTree() {
    const g = [CS.paint(CS.spin([[0.28, -0.4], [0.18, 0.8], [0.1, 6.6], [0.02, 7]], 7), '#A64B66')];
    for (let i = 0; i < 6; i++) {
      const y = 1.5 + i * 0.86, r = 1.75 - i * 0.24, pts = [];
      for (let k = 0; k < 18; k++) { const t = (k / 18) * TAU, q = r * (k % 2 ? 0.74 : 1); pts.push([Math.cos(t) * q, y, Math.sin(t) * q]); }
      g.push(CS.paint(CS.loft([pts, pts.map(p => [p[0] * 0.12, y + 0.98, p[2] * 0.12])], true, true), (a, b) => CS.mix('#1F9E82', '#6FE0BE', smooth(y - 0.1, y + 1, b))));
    }
    return CS.merge(g);
  }
  function tuft(c0, c1) {
    const g = [];
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * TAU, c = new THREE.ConeGeometry(0.075, 0.62 + (i % 3) * 0.16, 4).translate(0, 0.3, 0);
      g.push(CS.paint(CS.put(c, Math.cos(t) * 0.12, 0, Math.sin(t) * 0.12, Math.sin(t) * 0.34, 0, -Math.cos(t) * 0.34), (x, y) => CS.mix(c0, c1, smooth(0, 0.7, y))));
    }
    return CS.merge(g);
  }
  function flower() {
    const g = [CS.paint(new THREE.CylinderGeometry(0.025, 0.03, 0.6, 4).translate(0, 0.3, 0), '#4CC7A2')];
    for (let i = 0; i < 6; i++) g.push(CS.paint(CS.put(new THREE.SphereGeometry(0.1, 6, 4), Math.cos((i / 6) * TAU) * 0.13, 0.62, Math.sin((i / 6) * TAU) * 0.13, 0, 0, 0, 1, 0.45, 1), '#FFFFFF'));
    g.push(CS.paint(new THREE.SphereGeometry(0.075, 6, 5).translate(0, 0.66, 0), '#FFC45E'));
    return CS.merge(g);
  }
  function bench() {
    return CS.merge([
      CS.paint(CS.roundBox(2.3, 0.16, 0.75, 0.07).translate(0, 0.62, 0), '#FFFFFF'),
      CS.paint(CS.put(CS.roundBox(2.3, 0.62, 0.14, 0.07), 0, 1.05, -0.36, -0.16), '#FFFFFF'),
      CS.paint(CS.roundBox(0.18, 0.62, 0.62, 0.05).translate(-0.85, 0.3, 0), '#0092FF'),
      CS.paint(CS.roundBox(0.18, 0.62, 0.62, 0.05).translate(0.85, 0.3, 0), '#0092FF')
    ]);
  }
  function signBoard(text, icon) {
    const c = CS.canvas(512, 128), g = c.getContext('2d');
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#0D1440'; g.font = '600 58px Outfit, system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(text, 256, 68, 460);
    return CS.texture(c);
  }

  /* ---------- building it ---------- */
  /* clearings: [[x, z, r], ...], places with no tree standing in them. r: how far trees keep away, 3.6 if left out */
  CS.buildTown = function (scene, clearings) {
    const rnd = CS.rng(714), town = { houses: [], signs: [], k: ROW.map(() => 0), lamps: [] };
    const scale = CS.arch.length / ROW.reduce((s, r) => s + KIND[r.k].mm, 0);
    const mat = CS.mat({ see: 1 });
    let at = 0;
    ROW.forEach((r, i) => {
      const K = KIND[r.k], span = K.mm * scale, s = (at + span / 2) / CS.arch.length, p = CS.arch.at(s);
      at += span;
      const h = { i, r, T: SHAPES[K.t], w: span * 0.94, d: K.d, h: K.h, door: DOORS[i], s, base: p, face: Math.atan2(p.nx, p.nz), k: 0 };
      h.root = new THREE.Group(); h.tilt = new THREE.Group(); h.root.add(h.tilt);
      h.tilt.add(CS.mesh(buildHouse(h, i, rnd), mat));
      h.root.add(CS.mesh(collar(h), mat));
      h.inv = new THREE.Matrix4();
      scene.add(h.root);
      town.houses.push(h);
      CS.col.add({ type: 'tooth', house: h });
    });

    /* how straight house h is once `n` aligners are found */
    town.target = (h, n) => clamp((n - h.r.from) / h.r.len);
    town.pose = function (h, k) {
      const c = 1 - k, r = h.r, b = h.base;
      h.k = k; town.k[h.i] = k;
      h.root.position.set(b.x + b.nx * r.out * c, 2.95, b.z + b.nz * r.out * c);
      h.root.rotation.y = h.face + r.yaw * DEG * c;
      h.tilt.rotation.set(r.fwd * DEG * c, 0, -r.side * DEG * c);
      h.tilt.position.y = r.sink * c;
      h.root.updateMatrixWorld(true);
      h.inv.copy(h.tilt.matrixWorld).invert();
    };
    town.setAll = n => { town.houses.forEach(h => town.pose(h, town.target(h, n))); town.setLean(1 - n / TOTAL); };

    /* everything small leans too, and straightens with the town */
    const lean = (amt) => { const t = rnd() * TAU, a = (0.35 + rnd() * 0.65) * amt; return [Math.cos(t) * a, Math.sin(t) * a]; };
    const matLean = CS.mat({ lean: true, see: 1 }), spots = { lamp: [], bench: [], puff: [], brush: [], bush: [], tuft: [], tuftM: [], flower: [] };
    const spot = (list, x, z, ry, sc, amt) => {
      const l = lean(amt || 0); list.push({ m: CS.matrix(x, CS.heightAt(x, z) - 0.05, z, 0, ry, 0, sc), lean: l, x, z, ry, sc }); return l;
    };
    const lampN = 20;
    for (let i = 0; i < lampN; i++) {
      const s = (i + 0.5) / lampN; if (Math.abs(s - 0.5) < 0.03) continue;
      const p = CS.arch.off(s, 13.1); spot(spots.lamp, p.x, p.z, Math.atan2(p.nz, -p.nx), 1, 0.24);
      CS.col.add({ type: 'cyl', x: p.x, z: p.z, r: 0.3, y0: 2, y1: 7.4, thin: true });
    }
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * TAU, x = CS.PLACES.square.x + Math.cos(t) * 15.6, z = CS.PLACES.square.z + 1 + Math.sin(t) * 15.6;
      if (z < 41) continue;
      spot(spots.lamp, x, z, -t + Math.PI, 1, 0.24); if (i === 3 || i === 0) { spots.lamp.pop(); continue; }     // the goal stands at one of these, and the shop at the other
      CS.col.add({ type: 'cyl', x, z, r: 0.3, y0: 2, y1: 7.4, thin: true });
    }
    for (let i = 0; i < 9; i++) {
      const s = 0.09 + i * 0.1025, p = CS.arch.off(s, -9.3);
      spot(spots.bench, p.x, p.z, Math.atan2(-p.nx, -p.nz), 1, 0.12);
      CS.col.add({ type: 'cyl', x: p.x, z: p.z, r: 1, y0: 2, y1: 3.7 });
    }

    const P = CS.PLACES, D = (p, x, z) => Math.hypot(x - p.x, z - p.z);
    const clear = (x, z, pad) => {
      const h = CS.heightAt(x, z), g = CS.slopeAt(x, z), a = CS.arch.near(x, z);
      return h > 1.9 && Math.hypot(g.x, g.z) < 0.7 && !CS.onPath(x, z, pad) && !(a.side > 0.4 && a.d < 13.6 + pad * 0.5) && !(a.side <= 0.4 && a.d < 10) &&
        D(P.square, x, z - 1) > 16.4 + pad * 0.4 && D(P.quarry, x, z) > 24.5 && D(P.garden, x, z) > 16.6 && D(P.isle, x, z) > 3.6 + pad &&
        D(P.brush, x, z) > 5 && Math.hypot(x - 32.4, z + 34) > 5.2 && !(D(P.hill, x, z) < 15 && x < 41) && h < 13.4;
    };
    const scatter = (list, n, pad, sc, amt, gap) => {
      let tries = 0;
      while (list.length < n && tries++ < n * 60) {
        const x = (rnd() - 0.5) * 168, z = (rnd() - 0.5) * 168;
        if (!clear(x, z, pad)) continue;
        if (gap && [spots.puff, spots.brush, spots.bush].some(l => l.some(q => Math.hypot(q.x - x, q.z - z) < gap))) continue;
        spot(list, x, z, rnd() * TAU, sc[0] + rnd() * (sc[1] - sc[0]), amt);
      }
    };
    scatter(spots.puff, 40, 2.4, [0.8, 1.25], 0.14, 4.2);
    scatter(spots.brush, 30, 2.4, [0.72, 1.12], 0.12, 3.8);
    scatter(spots.bush, 34, 1.2, [0.5, 0.95], 0, 2.6);
    scatter(spots.tuft, 250, 0.4, [0.8, 1.5], 0);
    scatter(spots.flower, 170, 0.4, [0.9, 1.5], 0);
    /* taken out afterwards, so every other tree stays where it was */
    for (const k of ['puff', 'brush', 'bush', 'tuft', 'flower']) spots[k] = spots[k].filter(t => !(clearings || []).some(([x, z, r]) => Math.hypot(t.x - x, t.z - z) < (k === 'puff' || k === 'brush' ? r || 3.6 : 2.4)));
    for (const t of spots.puff.concat(spots.brush)) CS.col.add({ type: 'cyl', x: t.x, z: t.z, r: 0.42 * t.sc, y0: 0, y1: CS.heightAt(t.x, t.z) + 3 * t.sc, thin: true });

    scene.add(CS.instances(lampGeo(), matLean, spots.lamp), CS.instances(bench(), matLean, spots.bench));
    scene.add(CS.instances(puffTree(), CS.mat({ lean: true, sway: 0.0022, see: 2 }), spots.puff), CS.instances(brushTree(), CS.mat({ lean: true, sway: 0.0012, see: 2 }), spots.brush));
    const bushGeo = CS.merge([[0, 0.45, 0, 0.95], [0.75, 0.3, 0.25, 0.68], [-0.7, 0.32, -0.2, 0.7], [0.1, 0.28, -0.7, 0.6]].map(([x, y, z, r]) =>
      CS.paint(new THREE.IcosahedronGeometry(r, 2).translate(x, y, z), (a, b) => CS.mix('#2FB592', '#A5F2D8', smooth(-0.1, 1.4, b)))));
    scene.add(CS.instances(bushGeo, CS.mat({ see: 2 }), spots.bush));
    scene.add(CS.instances(tuft('#E9687F', '#FFB9BC'), CS.mat({ sway: 0.16, bend: true }), spots.tuft, false), CS.instances(flower(), CS.mat({ sway: 0.14, bend: true }), spots.flower, false));

    /* bollards along the harbour edge */
    const boll = [];
    for (let i = 1; i < 44; i++) { const p = CS.arch.off(i / 44, -10.1); boll.push({ m: CS.matrix(p.x, CS.heightAt(p.x, p.z) - 0.1, p.z), lean: lean(0.2) }); }
    scene.add(CS.instances(CS.merge([
      CS.paint(CS.spin([[0.2, 0], [0.17, 0.75], [0.24, 0.8], [0.24, 0.98], [0.02, 1.08]], 9), '#0092FF'),
      CS.paint(CS.spin([[0.186, 0.5], [0.186, 0.66]], 9), '#FFFFFF')
    ]), matLean, boll));

    /* signposts */
    const addSign = (x, z, boards) => {
      const g = new THREE.Group(), y = CS.heightAt(x, z);
      g.position.set(x, y - 0.1, z);
      g.add(CS.mesh(CS.paint(CS.spin([[0.15, 0], [0.12, 3.5], [0.2, 3.55], [0.02, 3.8]], 9), '#0D1440'), mat));
      boards.forEach(([text, tx, tz], i) => {
        const b = new THREE.Group(), w = 3.3, hh = 0.74, s = new THREE.Shape();
        s.moveTo(-0.5, -hh / 2); s.lineTo(w - 0.45, -hh / 2); s.lineTo(w, 0); s.lineTo(w - 0.45, hh / 2); s.lineTo(-0.5, hh / 2);
        b.add(CS.mesh(CS.paint(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.07), '#FFFFFF'), mat));
        const tex = signBoard(text);
        for (const f of [1, -1]) {
          const l = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.675), new THREE.MeshLambertMaterial({ map: tex }));
          l.position.set(1.25, 0, 0.078 * f); if (f < 0) l.rotation.y = Math.PI; l.receiveShadow = true; b.add(l);
        }
        b.position.y = 3.05 - i * 0.86; b.rotation.y = Math.atan2(-(tz - z), tx - x);
        g.add(b);
      });
      const l = lean(0.3); town.signs.push({ g, l }); scene.add(g);
      CS.col.add({ type: 'cyl', x, z, r: 0.25, y0: y - 1, y1: y + 3.6, thin: true });
    };
    CS.addSign = addSign;

    /* warm pools of light under the lamps at night */
    const gc = CS.canvas(128, 128), gx = gc.getContext('2d'), gr = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.42)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    gx.fillStyle = gr; gx.fillRect(0, 0, 128, 128);
    town.glowTex = new THREE.CanvasTexture(gc);
    const poolMat = new THREE.MeshBasicMaterial({ map: town.glowTex, color: '#FFB469', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const haloMat = new THREE.SpriteMaterial({ map: town.glowTex, color: '#FFC98A', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), poolMat, spots.lamp.length);
    pools.frustumCulled = false; pools.visible = false; scene.add(pools);
    const halos = spots.lamp.map(() => { const s = new THREE.Sprite(haloMat); s.scale.setScalar(3.4); s.visible = false; scene.add(s); return s; });

    town.setLean = function (v) {
      CS.uni.uLean.value = v;
      town.lean = v;
      for (const s of town.signs) s.g.rotation.set(s.l[1] * v, 0, -s.l[0] * v);
      spots.lamp.forEach((q, i) => {
        const c = Math.cos(q.ry), sn = Math.sin(q.ry), lx = 1.1 + 3.9 * q.lean[0] * v, lz = 3.9 * q.lean[1] * v;
        const x = q.x + c * lx + sn * lz, z = q.z - sn * lx + c * lz, y = CS.heightAt(q.x, q.z);
        halos[i].position.set(x, y + 3.85, z);
        pools.setMatrixAt(i, CS.matrix(x, Math.max(y, CS.heightAt(x, z)) + 0.06, z));
      });
      pools.instanceMatrix.needsUpdate = true;
    };
    town.setNight = function (n) {
      const k = smooth(0.35, 0.8, n);
      poolMat.opacity = k * 0.42; haloMat.opacity = k * 0.5;
      pools.visible = k > 0.01; halos.forEach(h => (h.visible = k > 0.01));
    };
    town.setAll(0);

    /* The giant clear aligner that fits over the whole street at the end. */
    town.giantGeo = function () {
      const deep = {}, tall = {}; for (const k in KIND) { deep[k] = KIND[k].d * 1.04; tall[k] = KIND[k].h * 1.02; }
      return CS.trayGeo(deep, tall, { per: 18, y0: 1.5, grow: 0.42, pinch: 0.8, scallop: 0.07 }).translate(0, 2.95, 0);
    };
    return town;
  };
  CS.ROW = ROW; CS.KIND = KIND;
})();
