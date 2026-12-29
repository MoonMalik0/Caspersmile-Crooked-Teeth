/* The Waterworks, the world in a giant's bathtub. The last door leads here.

   THE PLAN (metres, x right, z towards the viewer, north is -z)
   The tub is a rounded square, 160 across. Its rim closes the world off, and a giant's bathroom stands behind it.
   The water has three levels: low -5.2, middle 0, high 3.8. All the quays stand at 5 and are joined by bridges at 5, so
   from every one of them you can walk to every other at any level, and to a wheel. There are three wheels.

     SOUTH quay  (0, 62)     you arrive here. Wheel, two slipways: east into the duck's bay, west down to the sea bed
     PLAZA       (0, 12)     the Big Shower, the landmark
     WEST quay   (-46, 12)   wheel, a slipway south to the sea bed, the way into the brush wash
     EAST quay   (46, 12)    wheel, the soap dish that sails to the rim shelf when the water is high
     NORTH quay  (0, -22)    the steps to the boss come up here
     PLAY island (-25, -9)   sponges, the echo cup, a squirting spout, the plug on its chain
     SCRUB island (25, -9)   the big mug with the eight patches
     SPOUT island (-46, -36) bubbles, and the giant spout to climb on them
     PIPE island (46, -36)   the see-through pipes
     BASIN       (0, -60)    the boss, 10 up, far above the highest water

   The seven
     low      sea bed in the south-west, dry only at low water: past the crabs and into the glass that lies on its side
     high     east: at high water the soap dish and the sponges float level with the way up to the rim shelf (10.4)
     bubbles  north-west: three streams of bubbles, one after the other, up to the top of the spout (23)
     duck     south-east bay, deep at every level: steer the duck through five flags, then it swims to the lighthouse
     pipes    north-east: red pipe goes to B or C (valve at A), blue pipe goes home or to D (valve at B). D has the aligner
     wash     far west: a belt north through brushes, foam, drips and a mop. The cage at the end opens when you come out clean
     scrub    eight patches, dash or slam, each grows back
   Falling in puts you back on the last quay you stood on. Anything that floats is never a place to be put back to. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, ease, TAU } = CS;
  const P = CS.paint, V = (x, y, z) => new THREE.Vector3(x, y, z), hyp = Math.hypot, fbm = CS.fbm;
  const AQUA = '#19BFAE', TEAL = '#0C8E93', PALE = '#D5F5F0', BLUE = '#0092FF', DUCK = '#FFD23C', CORAL = '#FF7C66', WHITE = '#FFFFFF', NAVY = '#14396B', PLUM = '#8B66E6', LILAC = '#CDBBFF';

  const LEVEL = [-5.2, 0, 3.8], NAME = ['low', 'middle', 'high'], MARK = [CORAL, DUCK, BLUE], Q = 5, BED = -4.2, FLOOR = -9;
  const SOUTH = { x: 0, z: 62, w: 28, d: 24 }, PLAZA = { x: 0, z: 12, r: 13 }, WEST = { x: -46, z: 12, w: 18, d: 18 }, EAST = { x: 46, z: 12, w: 18, d: 18 }, NORTH = { x: 0, z: -22, r: 8 };
  const PLAY = { x: -25, z: -9, r: 10 }, SCRUB = { x: 25, z: -9, r: 10 }, SPOUT = { x: -46, z: -36, r: 11 }, PIPES = { x: 46, z: -36, r: 10 }, BASIN = { x: 0, z: -60, y: 10, r: 14.5 }, LIGHT = { x: 60, z: 46, r: 5 };
  const LANDS = [SOUTH, PLAZA, WEST, EAST, NORTH, PLAY, SCRUB, SPOUT, PIPES, LIGHT];

  /* ---------- the tub ---------- */
  const TUB = 80, POW = 3.2, rim = (x, z) => Math.pow(Math.pow(Math.abs(x) / TUB, POW) + Math.pow(Math.abs(z) / TUB, POW), 1 / POW);
  const rimAt = (t, off) => { const c = Math.cos(t), s = Math.sin(t), r = TUB + (off || 0); return [Math.sign(c) * Math.pow(Math.abs(c), 2 / POW) * r, Math.sign(s) * Math.pow(Math.abs(s), 2 / POW) * r]; };
  const bed = (x, z) => smooth(0, 1, Math.min((-14 - x) / 13, (z - 22) / 13) + (fbm(x * 0.09 + 20, z * 0.09 + 5) - 0.5) * 0.5);
  const over = (x, z, q, m) => (q.r ? hyp(x - q.x, z - q.z) < q.r - m : Math.abs(x - q.x) < q.w / 2 - m && Math.abs(z - q.z) < q.d / 2 - m);
  function height(x, z) {
    const s = rim(x, z); if (s > 1.045) return -60; if (s > 1.0125) return 13;
    for (const q of LANDS) if (over(x, z, q, 1.1)) return Q - 0.06;
    if (x > 60 || z < 0) return FLOOR; const b = bed(x, z); let h = b < 0.001 ? FLOOR : lerp(FLOOR, BED + (fbm(x * 0.08 + 3, z * 0.08 + 8) - 0.5) * 0.6 + smooth(0.93, 1, s) * 1.4, b);
    if (Math.abs(z - SOUTH.z) < 5 && Math.abs(x) > 12) h = Math.max(h, Math.min(Q, Q - (Math.abs(x) - 14) * 0.5) - 0.08);
    if (Math.abs(x - WEST.x) < 3.2 && z > 19 && z < 60) h = Math.max(h, Math.min(Q, Q - (z - 21) * 0.5) - 0.08);
    return h;
  }
  /* a much cheaper noise for the colour of the sand, which is asked for once for every dot of the ground */
  const TAB = (() => { const r = CS.rng(11), t = new Float32Array(4096); for (let i = 0; i < 4096; i++) t[i] = r(); return t; })();
  const quick = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), n = i + j * 57, p = TAB[n & 4095], q = TAB[(n + 1) & 4095], r = TAB[(n + 57) & 4095], s = TAB[(n + 58) & 4095]; return (p + (q - p) * a) * (1 - b) + (r + (s - r) * a) * b; };
  const rgb = h => { const c = CS.color(h); return [c.r, c.g, c.b].map(v => Math.round(Math.pow(v, 1 / 2.2) * 255)); };
  const mixc = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

  /* ---------- outlines: each is a function of how far outside the edge you want to be, going from +x round to +z ---------- */
  const disc = (q, n) => off => Array.from({ length: n || 56 }, (_, i) => { const a = (i / (n || 56)) * TAU; return [q.x + Math.cos(a) * (q.r + off), q.z + Math.sin(a) * (q.r + off)]; });
  const slab = (q, r, n) => off => { const out = [], hx = q.w / 2 - r, hz = q.d / 2 - r; [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], k) => { for (let i = 0; i <= (n || 5); i++) { const a = ((k + i / (n || 5)) * Math.PI) / 2; out.push([q.x + sx * hx + Math.cos(a) * (r + off), q.z + sz * hz + Math.sin(a) * (r + off)]); } }); return out; };
  const skin = (shape, prof) => CS.loft(prof.map(([off, y]) => shape(off).map(([x, z]) => [x, y, z])), false, false);

  /* ---------- tiles: flat pieces with a repeating picture on them, so the joints stay sharp close up ---------- */
  function sheet() {
    const p = [], n = [], u = [], c = [], q = [], put = (x, y, z, nx, ny, nz, s, t, k) => { p.push(x, y, z); n.push(nx, ny, nz); u.push(s, t); c.push(k.r, k.g, k.b); };
    return {
      top(pts, y, s, tint) { const b = p.length / 3, m = pts.length, k = CS.color(tint || WHITE); let cx = 0, cz = 0; pts.forEach(o => { cx += o[0] / m; cz += o[1] / m; }); [[cx, cz], ...pts].forEach(o => put(o[0], y, o[1], 0, 1, 0, o[0] / s, -o[1] / s, k)); for (let i = 0; i < m; i++) q.push(b, b + 1 + ((i + 1) % m), b + 1 + i); },
      /* a flat ring between two outlines with the same number of points */
      band(out, inn, y, s, tint) { const b = p.length / 3, m = out.length, k = CS.color(tint || WHITE); out.forEach((o, i) => { put(o[0], y, o[1], 0, 1, 0, o[0] / s, -o[1] / s, k); put(inn[i][0], y, inn[i][1], 0, 1, 0, inn[i][0] / s, -inn[i][1] / s, k); }); for (let i = 0; i < m; i++) { const a = b + i * 2, e = b + ((i + 1) % m) * 2; q.push(a, a + 1, e, e, a + 1, e + 1); } },
      /* a wall round an outline. lo and hi: how it is shaded at the bottom and the top. inside: it faces the middle */
      wall(pts, y0, y1, s, lo, hi, inside) {
        const m = pts.length, d = pts.map((a, i) => { const e = pts[(i + 1) % m], l = hyp(e[0] - a[0], e[1] - a[1]) || 1; return { l, x: (e[1] - a[1]) / l, z: -(e[0] - a[0]) / l }; }), L = d.reduce((a, e) => a + e.l, 0), f = Math.max(1, Math.round(L / s)) / L, b = p.length / 3, A = CS.color(lo || WHITE), B = CS.color(hi || lo || WHITE), g = inside ? -1 : 1; let t = 0;
        for (let i = 0; i <= m; i++) { const a = pts[i % m], e = d[i % m], w = d[(i + m - 1) % m]; let nx = e.x + w.x, nz = e.z + w.z; const l = hyp(nx, nz) || 1; nx *= g / l; nz *= g / l; put(a[0], y0, a[1], nx, 0, nz, t * f, y0 / s, A); put(a[0], y1, a[1], nx, 0, nz, t * f, y1 / s, B); t += e.l; }
        for (let i = 0; i < m; i++) { const a = b + i * 2; if (inside) q.push(a, a + 3, a + 1, a, a + 2, a + 3); else q.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      },
      /* any flat four-sided piece: corners going round, seen from the side it faces */
      quad(a, b, c0, d, uv, tint) { const k = CS.color(tint || WHITE), e = V(...b).sub(V(...a)), f = V(...d).sub(V(...a)), m = e.cross(f).normalize(), o = p.length / 3; [a, b, c0, d].forEach((v, i) => put(v[0], v[1], v[2], m.x, m.y, m.z, uv[i][0], uv[i][1], k)); q.push(o, o + 1, o + 2, o, o + 2, o + 3); },
      build() { const g = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); g.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3), 1)); g.setIndex(q); return g; }
    };
  }
  const repeat = c => { const t = CS.texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  /* cols x rows tiles on one picture. pick(i, j) gives the colour, slide shifts every other row by half a tile */
  function tilePic(cols, rows, pick, joint, gap, slide, size) {
    const S = size || 512, c = CS.canvas(S, S), g = c.getContext('2d'), w = S / cols, h = S / rows; g.fillStyle = joint; g.fillRect(0, 0, S, S);
    for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
      const x = (i + (slide && j % 2 ? 0.5 : 0)) * w + gap / 2, y = j * h + gap / 2, a = w - gap, b = h - gap, r = Math.min(a, b) * 0.1; g.fillStyle = pick((i + cols) % cols, j); g.beginPath(); g.roundRect(x, y, a, b, r); g.fill();
      g.globalAlpha = 0.34; g.fillStyle = '#FFFFFF'; g.beginPath(); g.roundRect(x + a * 0.05, y + b * 0.08, a * 0.9, b * 0.13, r); g.fill(); g.globalAlpha = 0.07; g.fillStyle = '#04454F'; g.beginPath(); g.roundRect(x, y + b * 0.82, a, b * 0.18, r); g.fill(); g.globalAlpha = 1;
    }
    return repeat(c);
  }

  /* ---------- small things that stand about ---------- */
  const ball = (r, x, y, z, c, n) => P(new THREE.IcosahedronGeometry(r, n || 2).translate(x || 0, y || 0, z || 0), c);
  const tube = (pts, r, c, n, m) => P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q)), false, 'centripetal'), n || Math.max(8, pts.length * 6), r, m || 12), c);
  const heap = (list, a, b) => CS.merge(list.map(([x, y, z, r]) => CS.tone(new THREE.SphereGeometry(r, 16, 10).translate(x, y, z), a || '#D9F3FA', b || WHITE)));
  /* a toothbrush as tall as a tree, standing in a pot */
  function brush(c) {
    const g = [], ring = (w, d, y, z) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * TAU, u = Math.cos(a), v = Math.sin(a); return [Math.sign(u) * Math.pow(Math.abs(u), 0.7) * w, y, z + Math.sign(v) * Math.pow(Math.abs(v), 0.7) * d]; });
    g.push(CS.tone(CS.spin([[0.62, 0], [0.7, 0.1], [0.62, 0.8], [0.72, 0.95], [0.6, 1.0], [0.52, 0.86], [0.02, 0.8]], 22), PALE, WHITE), P(CS.spin([[0.655, 0.34], [0.665, 0.44], [0.648, 0.54]], 22), c));
    g.push(CS.tone(CS.loft([ring(0.24, 0.17, 0.5, 0), ring(0.27, 0.19, 1.4, 0), ring(0.21, 0.16, 2.5, 0.03), ring(0.25, 0.18, 3.4, 0), ring(0.13, 0.11, 4.4, -0.04), ring(0.13, 0.11, 4.9, -0.05), ring(0.34, 0.13, 5.2, -0.05), ring(0.38, 0.14, 5.7, -0.05), ring(0.36, 0.14, 6.6, -0.05), ring(0.2, 0.1, 6.95, -0.05)], true, true), CS.shade(c, -0.16), CS.shade(c, 0.12)));
    g.push(P(CS.loft([ring(0.285, 0.2, 1.75, 0.01), ring(0.27, 0.2, 2.2, 0.02)], false, false), WHITE));
    for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) g.push(P(CS.put(CS.spin([[0.105, 0], [0.12, 0.52], [0.02, 0.62]], 8), (i - 1) * 0.22, 5.33 + j * 0.25, 0.05, Math.PI / 2), (i + j) % 2 ? WHITE : j % 2 ? '#8FD0FF' : WHITE));
    return CS.merge(g);
  }
  /* cotton buds that grow like reeds */
  const reeds = c => CS.merge([[0, 0, 2.3, 0.05], [0.4, 0.2, 1.7, 0.16], [-0.35, 0.25, 1.9, -0.13], [0.12, -0.4, 1.4, 0.1], [-0.25, -0.3, 2.1, -0.06]].flatMap(([x, z, h, k]) => [P(CS.put(CS.spin([[0.055, 0], [0.055, h]], 7), x, 0, z, 0, 0, -k), c), P(CS.put(CS.spin([[0.06, h - 0.12], [0.15, h + 0.02], [0.17, h + 0.2], [0.11, h + 0.38], [0.02, h + 0.44]], 10), x, 0, z, 0, 0, -k), WHITE)]));

  CS.addWorld({
    id: 'bath', name: 'The Waterworks', need: 9, piece: 3, keys: ['low', 'high', 'bubbles', 'duck', 'pipes', 'wash', 'scrub'],
    kind: 'day', song: 'bath', half: 88, sea: 0, fall: -20, drops: ['#DDFBFF', '#6FD9F2'], pal: { a: AQUA, b: WHITE, c: CORAL, d: NAVY },
    hello: 'The Big Shower is bent out of shape. Seven aligners will pull it straight.',
    air: { ripples: 0.75, reach: 6.5, top: '#8FD8EE', mid: '#C3ECF3', low: '#E3F8F7', under: '#9FE3DC', fog: [140, 520], disc: 0, sun: { color: '#FFF4E2', power: 2.05, yaw: 0.62, pitch: 0.86 }, hemi: { sky: '#EAFBFF', ground: '#7FD3D0', power: 1.6 }, rim: '#F2FFFE' },
    hum: { sea: 0.34, falls: (near, G) => (G.here.rain || 0) * near({ x: 0, z: 18 }, 46) * 0.45 },
    spawn: { x: 0, z: 66, yaw: Math.PI, door: [-9.6, 66.4, 1.8] },
    door: { frame: AQUA, trim: WHITE, flame: 'aqua', art(g, w, h) {
      const oval = (x, y, a, b, c, r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * w, y * h, a * w, b * w, r || 0, 0, TAU); g.fill(); }, box = (x, y, a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x * w, y * h, a * w, b * h, r); g.fill(); }, wash = (y0, y1, ...cs) => { const s = g.createLinearGradient(0, y0 * h, 0, y1 * h); cs.forEach((c, i) => s.addColorStop(i / (cs.length - 1), c)); return s; };
      /* the tiled wall, the window with the sky in it and the plant on its sill */
      g.fillStyle = '#F2FFFD'; g.fillRect(0, 0, w, h); for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) { g.fillStyle = ['#8EDDD5', '#A3E5DE', '#97E1D9'][(i * 2 + j) % 3]; g.beginPath(); g.roundRect(i * 86 + 2, j * 62 + 2, 81, 57, 8); g.fill(); }
      box(0.16, 0.03, 0.68, 0.43, 18, WHITE); g.save(); g.beginPath(); g.rect(0.2 * w, 0.055 * h, 0.6 * w, 0.38 * h); g.clip(); g.fillStyle = wash(0.05, 0.44, '#2D9FF5', '#BDE8FF'); g.fillRect(0, 0, w, h * 0.5); for (const [x, y, s] of [[0.3, 0.14, 1], [0.68, 0.13, 1.2], [0.27, 0.36, 0.8]]) for (const [a, b, r] of [[0, 0, 0.055], [0.055, 0.01, 0.04], [-0.055, 0.01, 0.04]]) oval(x + a * s, y + b * s, r * s, r * s * 0.8, WHITE); g.restore();
      box(0.485, 0.05, 0.03, 0.39, 2, WHITE); box(0.13, 0.435, 0.74, 0.028, 10, WHITE);
      for (let i = 0; i < 5; i++) { g.save(); g.translate(0.725 * w, 0.4 * h); g.rotate((i - 2) * 0.36); g.fillStyle = i % 2 ? '#35CDB6' : '#1FB7A2'; g.beginPath(); g.ellipse(0, -44, 12, 48, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = CORAL; g.beginPath(); g.moveTo(0.655 * w, 0.375 * h); g.lineTo(0.795 * w, 0.375 * h); g.lineTo(0.775 * w, 0.44 * h); g.lineTo(0.675 * w, 0.44 * h); g.fill();
      /* the far rim of the tub, and the water */
      g.fillStyle = '#FFFFFF'; g.beginPath(); g.moveTo(0, 0.5 * h); g.quadraticCurveTo(0.5 * w, 0.465 * h, w, 0.5 * h); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#CDEFEB'; g.beginPath(); g.moveTo(0, 0.535 * h); g.quadraticCurveTo(0.5 * w, 0.5 * h, w, 0.535 * h); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      g.fillStyle = BLUE; g.beginPath(); g.moveTo(0, 0.556 * h); g.quadraticCurveTo(0.5 * w, 0.521 * h, w, 0.556 * h); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = wash(0.55, 1, '#4FD3E6', '#17AEDD', '#0B8CCB'); g.beginPath(); g.moveTo(0, 0.568 * h); g.quadraticCurveTo(0.5 * w, 0.533 * h, w, 0.568 * h); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineCap = 'round'; for (const [x, y, l, t] of [[0.1, 0.62, 50, 4], [0.86, 0.63, 44, 4], [0.05, 0.78, 60, 6], [0.93, 0.76, 60, 5], [0.55, 0.96, 80, 7], [0.1, 0.95, 60, 7]]) { g.lineWidth = t; g.beginPath(); g.moveTo(x * w - l / 2, y * h); g.quadraticCurveTo(x * w, y * h - 9, x * w + l / 2, y * h); g.stroke(); }
      /* a round quay: tiles below, a white lip, a coloured ring on top */
      const isle = (x, y, r, d, c) => { g.save(); g.beginPath(); g.ellipse(x * w, y * h + d, r * w, r * w * 0.3, 0, 0, Math.PI); g.lineTo((x - r) * w, y * h); g.ellipse(x * w, y * h, r * w, r * w * 0.3, 0, Math.PI, 0, true); g.closePath(); g.fillStyle = '#0E8F87'; g.fill(); g.clip(); for (let j = 0; j < 6; j++) for (let i = -1; i < 16; i++) { g.fillStyle = (i + j) % 3 ? '#1CC3B1' : '#17AE9F'; g.beginPath(); g.roundRect((x - r) * w + (i + (j % 2) / 2) * 40, y * h + j * 21, 37, 18, 4); g.fill(); } g.restore(); oval(x, y + 0.006, r * 1.03, r * 0.315, '#CFEDEA'); oval(x, y, r * 1.03, r * 0.305, WHITE); oval(x, y, r * 0.88, r * 0.255, c); oval(x, y, r * 0.74, r * 0.21, '#EAF9F7'); };
      isle(0.86, 0.63, 0.13, 22, DUCK); isle(0.1, 0.66, 0.16, 26, CORAL);
      /* the bridge to the big quay, then the quay and the Big Shower on it, as bent as it will ever be */
      g.strokeStyle = CORAL; g.lineWidth = 9; g.beginPath(); g.moveTo(0.2 * w, 0.645 * h); g.quadraticCurveTo(0.3 * w, 0.655 * h, 0.36 * w, 0.72 * h); g.stroke(); isle(0.54, 0.76, 0.32, 78, BLUE); oval(0.54, 0.757, 0.13, 0.045, '#BFE4E0'); oval(0.54, 0.746, 0.12, 0.04, WHITE);
      const J = [[0.54, 0.74], [0.68, 0.62], [0.42, 0.48], [0.6, 0.33]], pipe = (a, b, c) => { g.lineCap = 'butt'; for (const [t, k] of [[52, CS.shade(c, -0.16)], [40, c]]) { g.strokeStyle = '#' + CS.color(k).getHexString(); g.lineWidth = t; g.beginPath(); g.moveTo(a[0] * w, a[1] * h); g.lineTo(b[0] * w, b[1] * h); g.stroke(); } for (const [k, q] of [[0.32, DUCK], [0.68, WHITE]]) { const x = lerp(a[0], b[0], k) * w, y = lerp(a[1], b[1], k) * h, u = Math.atan2((b[1] - a[1]) * h, (b[0] - a[0]) * w); g.save(); g.translate(x, y); g.rotate(u); g.fillStyle = q; g.beginPath(); g.roundRect(-8, -32, 16, 64, 6); g.fill(); g.restore(); } };
      for (let i = 0; i < 3; i++) pipe(J[i], J[i + 1], CORAL); for (const [x, y] of J.slice(1)) { oval(x, y, 0.068, 0.068, '#CFEDEA'); oval(x - 0.004, y - 0.004, 0.06, 0.06, WHITE); }
      g.lineCap = 'round'; g.strokeStyle = CORAL; g.lineWidth = 42; g.beginPath(); g.moveTo(0.6 * w, 0.32 * h); g.bezierCurveTo(0.62 * w, 0.2 * h, 0.4 * w, 0.17 * h, 0.34 * w, 0.27 * h); g.stroke(); oval(0.6, 0.33, 0.06, 0.06, WHITE);
      g.save(); g.translate(0.32 * w, 0.315 * h); g.rotate(0.26); g.fillStyle = WHITE; g.beginPath(); g.moveTo(-26, -34); g.lineTo(26, -34); g.quadraticCurveTo(40, -8, 118, 6); g.lineTo(-118, 6); g.quadraticCurveTo(-40, -8, -26, -34); g.fill(); g.fillStyle = DUCK; g.beginPath(); g.roundRect(-31, -42, 62, 14, 6); g.fill(); g.fillStyle = BLUE; g.beginPath(); g.ellipse(0, 8, 121, 28, 0, 0, TAU); g.fill(); g.fillStyle = '#EAF9F7'; g.beginPath(); g.ellipse(0, 13, 110, 21, 0, 0, TAU); g.fill(); g.fillStyle = NAVY; for (const [r, n] of [[0, 1], [0.45, 6], [0.82, 12]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r; g.beginPath(); g.ellipse(Math.cos(a) * r * 104, 13 + Math.sin(a) * r * 18, 5.5, 2.8, 0, 0, TAU); g.fill(); } g.restore();
      /* the duck, close by, looking in */
      g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(0.24 * w, 0.952 * h, 104, 15, 0, 0, TAU); g.fill(); g.fillStyle = wash(0.82, 0.96, '#FFD84F', '#F2B21E'); g.beginPath(); g.moveTo(0.06 * w, 0.862 * h); g.quadraticCurveTo(0.13 * w, 0.895 * h, 0.24 * w, 0.875 * h); g.quadraticCurveTo(0.42 * w, 0.86 * h, 0.4 * w, 0.915 * h); g.quadraticCurveTo(0.38 * w, 0.96 * h, 0.24 * w, 0.96 * h); g.quadraticCurveTo(0.05 * w, 0.96 * h, 0.06 * w, 0.862 * h); g.fill(); oval(0.325, 0.83, 0.093, 0.09, '#FFD84F'); g.fillStyle = CORAL; g.beginPath(); g.ellipse(0.432 * w, 0.838 * h, 25, 11, 0.12, 0, TAU); g.fill(); oval(0.352, 0.817, 0.016, 0.02, NAVY); g.strokeStyle = '#E9A91A'; g.lineWidth = 6; g.beginPath(); g.moveTo(0.13 * w, 0.9 * h); g.quadraticCurveTo(0.2 * w, 0.94 * h, 0.27 * w, 0.898 * h); g.stroke();
    } },

    build(W, K, G) {
      const has = k => W.items && W.items.list.some(o => o.key === k && o.found), hard = K.hard, now = () => G.player.pos;

      /* ================= the tub, the sea bed and the water ================= */
      const sand = rgb('#FFEBC2'), sand2 = rgb('#F9DCA6'), damp1 = rgb('#8FE0D6'), under = rgb('#3CB9C4');
      CS.fbm = quick; const land = K.ground({
        height, cut: -50,
        color(x, z, h, s, n) { if (h < -8 || h > 0) return under; let c = mixc(sand2, sand, smooth(0.3, 0.68, n)); c = mixc(c, damp1, smooth(-4.35, -5.0, h + (n - 0.5) * 0.5)); return mixc(c, under, smooth(-5.6, -8, h)); },
        draw(g) { /* ripples the water left in the sand */
          g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const z = 26 + i * 1.15, o = i * 2.4; for (const [w, c, d] of [[0.34, 'rgba(214,166,96,.34)', 0], [0.2, 'rgba(255,255,255,.5)', 0.26]]) { g.strokeStyle = c; g.lineWidth = w; let on = false; g.beginPath(); for (let x = -80; x < -14; x += 0.8) { const q = Math.sin(x * 0.27 + o) * Math.sin(x * 0.11 - o * 0.7), y = z + d + Math.sin(x * 0.42 + i * 0.5) * 0.42 + Math.sin(x * 0.13 + i) * 0.8; if (q > -0.22) { if (on) g.lineTo(x, y); else g.moveTo(x, y); on = true; } else on = false; } g.stroke(); } }
          for (const [x, z, r] of [[-38, 51, 2.6], [-57, 66, 2.2], [-66, 45, 2.4], [-36, 70, 2]]) { g.fillStyle = 'rgba(120,214,206,.55)'; g.beginPath(); g.ellipse(x, z, r * 1.5, r, 0.3, 0, 7); g.fill(); g.fillStyle = 'rgba(214,250,246,.75)'; g.beginPath(); g.ellipse(x + 0.2, z, r * 1.18, r * 0.72, 0.3, 0, 7); g.fill(); } }
      });
      CS.fbm = fbm; land.mesh.castShadow = false;
      /* nobody ever sees the ground under the quays, under deep water or behind the tub, so those parts are not drawn */
      { const g = land.mesh.geometry, i = g.index.array, p = g.attributes.position.array, out = []; for (let k = 0; k < i.length; k += 3) { const a = p[i[k] * 3 + 1], b = p[i[k + 1] * 3 + 1], c = p[i[k + 2] * 3 + 1], deck = y => y > Q - 0.1 && y < Q; if (deck(a) || deck(b) || deck(c) || Math.min(a, b, c) > Q || Math.max(a, b, c) < -6.2) continue; out.push(i[k], i[k + 1], i[k + 2]); } g.setIndex(out); }
      /* shapes that were made in place are put in the patch they belong to, so that whatever is out of sight can be left out */
      { const deco = K.deco, box = new THREE.Box3(); K.deco = (g, x, y, z, ...more) => { if (x || z || more.length) return deco(g, x, y, z, ...more); box.setFromBufferAttribute(g.attributes.position); const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2; g = g.clone().translate(-cx, 0, -cz); deco(g, cx, y, cz); }; }
      const water = K.liquid({ shallow: '#A9F6EA', mid: '#45D6DF', deep: '#12A9D6', foam: '#FFFFFF', glint: '#FFFFFF', flow: 0.8, thick: 0.35 });
      { const s = new THREE.Shape(); for (let i = 0; i < 96; i++) { const [x, z] = rimAt((i / 96) * TAU, 0.6); if (i) s.lineTo(x, -z); else s.moveTo(x, -z); } water.mesh.geometry.dispose(); water.mesh.geometry = new THREE.ShapeGeometry(s, 1).rotateX(-Math.PI / 2); }

      /* the wall of the tub, with a painted line at each of the three levels */
      const round = (off, y, n) => Array.from({ length: n || 112 }, (_, i) => { const [x, z] = rimAt((i / (n || 112)) * TAU, off); return [x, y, z]; });
      const enamel = CS.loft([[5.6, 1], [5.7, 11.4], [5, 13.8], [3.4, 14.9], [1.6, 14.7], [0.5, 13.6], [0, 11.8], [0, 6], [0, 2], [0, -3], [-0.3, -5], [-1.6, -7.6], [-5, -9.2]].map(([o, y]) => round(o, y)), false, false);
      const hull = K.mesh(P(enamel, (x, y) => (y > 0 ? CS.mix('#CFF1EE', '#FFFFFF', smooth(0, 11, y)) : CS.mix('#7FCFD2', '#CFF1EE', smooth(-9, 0, y))), 0.3), 0, 0, 0); hull.castShadow = false;
      LEVEL.forEach((y, i) => { const m = K.mesh(P(CS.loft([round(-0.05, y + 0.62), round(-0.05, y + 0.12)], false, false), MARK[i]), 0, 0, 0); m.castShadow = false; });
      for (let i = 0; i < 40; i++) { const a = rimAt((i / 40) * TAU), b = rimAt(((i + 1) / 40) * TAU), l = hyp(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; hard({ type: 'box', x: (a[0] + b[0]) / 2 + uz * 1, z: (a[1] + b[1]) / 2 - ux * 1, hx: l / 2 + 0.3, hz: 1, yaw: Math.atan2(-uz, ux), y0: -14, y1: 44, thin: true }); }

      /* ================= tiles, quays, slipways and bridges ================= */
      const pick = (list, k) => (i, j) => list[(i * 3 + j * k) % list.length];
      const floorT = sheet(), wallT = sheet(), foams = [];
      const floorMat = CS.mat({ map: tilePic(4, 4, (i, j) => ((i + j) % 2 ? '#E4F7F4' : (i * 2 + j) % 5 === 0 ? '#F3FCFB' : '#FFFFFF'), '#B4DEDA', 7), see: 1 }), wallMat = CS.mat({ map: tilePic(4, 8, pick(['#1CC3B1', '#17B7A7', '#25CDBB', '#13ADA2', '#1FC6B6'], 2), '#DDF8F4', 6, true), see: 1 });
      const CAP = [[0, -0.62], [0.2, -0.6], [0.34, -0.46], [0.38, -0.26], [0.3, -0.08], [0.14, 0.02], [-0.3, 0.025], [-0.55, 0.0]];
      const quay = (q, shape, rings) => {
        { let o = -0.4; for (const [to, c] of rings) { floorT.band(shape(o), shape(to), Q, 6.4, c); o = to; } floorT.top(shape(o), Q, 6.4); } wallT.wall(shape(0), -11, Q - 0.5, 6, '#6FA9B4', WHITE); K.deco(CS.tone(skin(shape, CAP.map(([o, y]) => [o, Q + y])), '#CFEDEA', WHITE));
        LEVEL.forEach((y, i) => K.deco(P(skin(shape, [[0.07, y + 0.12], [0.07, y + 0.62]]), MARK[i]))); foams.push(shape);
        return hard(q.r ? { type: 'cyl', x: q.x, z: q.z, r: q.r, y0: -14, y1: Q } : { type: 'box', x: q.x, z: q.z, hx: q.w / 2, hz: q.d / 2, y0: -14, y1: Q });
      };
      const PASTEL = { c: '#FF9C88', d: '#FFD962', b: '#58B7FF', a: '#5FDCC9' }, edge = c => [[-1, WHITE], [-2.05, PASTEL[c]]];
      quay(SOUTH, slab(SOUTH, 1.5), edge('b')); quay(WEST, slab(WEST, 1.5), edge('d')); quay(EAST, slab(EAST, 1.5), edge('c'));
      quay(PLAZA, disc(PLAZA, 64), [...edge('b'), [-6.4, WHITE], [-7.6, PASTEL.a]]); quay(NORTH, disc(NORTH, 48), edge('b')); quay(PLAY, disc(PLAY, 56), [...edge('d'), [-6, WHITE], [-7, PASTEL.c]]); quay(SCRUB, disc(SCRUB, 56), edge('a')); quay(SPOUT, disc(SPOUT, 60), [...edge('d'), [-5.4, WHITE], [-6.4, PASTEL.b]]); quay(PIPES, disc(PIPES, 56), edge('c')); quay(LIGHT, disc(LIGHT, 36), edge('c'));

      /* a slipway: from the edge of a quay down into the water. a is at the top, b at the bottom, both [x, y, z] */
      const slip = (a, b, w) => {
        const dx = b[0] - a[0], dz = b[2] - a[2], l = hyp(dx, dz), ux = dx / l, uz = dz / l, nx = uz * (w / 2), nz = -ux * (w / 2), s = hyp(l, b[1] - a[1]), L = [a[0] + nx, a[1], a[2] + nz], R = [a[0] - nx, a[1], a[2] - nz], l2 = [b[0] + nx, b[1], b[2] + nz], r2 = [b[0] - nx, b[1], b[2] - nz], lo = q => [q[0], -12, q[2]];
        floorT.quad(R, r2, l2, L, [[0, 0], [0, s / 6.4], [w / 6.4, s / 6.4], [w / 6.4, 0]], '#E9FBF8'); wallT.quad(lo(L), L, l2, lo(l2), [[0, -2], [0, a[1] / 6], [l / 6, b[1] / 6], [l / 6, -2]], '#A9D3D6'); wallT.quad(lo(r2), r2, R, lo(R), [[l / 6, -2], [l / 6, b[1] / 6], [0, a[1] / 6], [0, -2]], '#A9D3D6');
        const yaw = Math.atan2(dx, dz), tilt = -Math.atan2(b[1] - a[1], l); for (const e of [1, -1]) { K.deco(CS.tone(CS.roundBox(0.7, 0.55, s, 0.22), '#CFEDEA', WHITE), (a[0] + b[0]) / 2 + nx * e * 0.97, (a[1] + b[1]) / 2 + 0.06, (a[2] + b[2]) / 2 + nz * e * 0.97, yaw, 1, tilt); }
        for (let i = 1; i < l / 2.6; i++) { const k = (i * 2.6) / l; K.deco(P(CS.roundBox(w - 1.6, 0.12, 0.34, 0.05, 1), i % 2 ? AQUA : '#7FDCD0'), lerp(a[0], b[0], k), lerp(a[1], b[1], k) + 0.01, lerp(a[2], b[2], k), yaw, 1, tilt); }
        K.slope({ a, b, w, geo: null, deep: 9 });
      };
      slip([14, Q, 62], [38, -7, 62], 12); slip([-14, Q, 62], [-32.8, BED - 0.2, 62], 12); slip([-46, Q, 21], [-46, BED - 0.2, 39.8], 8);

      /* a slatted bridge with rails, like the rack people keep across the bath. a and b: [x, z]. legs: how many pairs of posts hold it up */
      const slats = [CS.tone(CS.roundBox(1, 0.34, 0.92, 0.1, 1).translate(0, -0.17, 0), '#CFE9E6', WHITE), CS.tone(CS.roundBox(1, 0.34, 0.92, 0.1, 1).translate(0, -0.17, 0), '#A8DDD6', '#C9F0EA')];
      const bridge = (a, b, w, hump, legs, col) => {
        const len = hyp(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), sx = Math.cos(yaw), sz = -Math.sin(yaw), at = k => Q + Math.sin(k * Math.PI) * hump, X = k => lerp(a[0], b[0], k), Z = k => lerp(a[1], b[1], k), n = Math.round(len / 1.08), m = hump > 0.2 ? 5 : 1; col = col || CORAL;
        for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; K.deco(CS.put(slats[i % 2].clone(), 0, 0, 0, 0, 0, 0, w, 1, 1), X(k), at(k), Z(k), yaw, 1, -Math.cos(k * Math.PI) * Math.PI * hump / len); }
        for (const s of [1, -1]) {
          const e = s * (w / 2 - 0.1), pt = (k, y) => [X(k) + sx * e, at(k) + y, Z(k) + sz * e], ks = Array.from({ length: 9 }, (_, i) => i / 8), cut = hump < 0.3 ? 4 : 16;
          K.deco(tube(ks.map(k => pt(k, 1.02)), 0.13, col, cut, 8), 0, 0, 0); K.deco(tube(ks.map(k => pt(k, -0.42)), 0.2, CS.shade(col, -0.12), cut, 7), 0, 0, 0);
          const posts = Math.max(2, Math.round(len / 4)); for (let i = 0; i <= posts; i++) { const q = pt(i / posts, 0); K.deco(CS.merge([P(CS.spin([[0.11, -0.4], [0.11, 1.02]], 9), WHITE), P(new THREE.SphereGeometry(0.24, 11, 8).translate(0, 1.1, 0), i % posts ? col : DUCK)]), ...q); }
          const mr = m > 1 ? 2 : 1; for (let i = 0; i < mr; i++) { const k0 = i / mr, k1 = (i + 1) / mr, p0 = pt(k0, 0), p1 = pt(k1, 0); hard({ type: 'ramp', x: (p0[0] + p1[0]) / 2, z: (p0[2] + p1[2]) / 2, hx: 0.12, hz: len / mr / 2, yaw, y0: Math.min(p0[1], p1[1]) - 0.5, ya: p0[1] + 1, yb: p1[1] + 1, thin: true }); }
          for (let i = 1; i <= (legs || 0); i++) { const q = pt(i / (legs + 1), 0); K.deco(CS.merge([CS.tone(CS.spin([[0.42, -16], [0.42, -0.5]], 14), '#8FC6CC', WHITE), ...[-1.4, -5.6].map(y => P(CS.spin([[0.43, y], [0.56, y + 0.12], [0.56, y + 0.4], [0.43, y + 0.52]], 14), col))]), q[0], q[1], q[2]); foams.push(disc({ x: q[0], z: q[2], r: 0.42 }, 14)); }
        }
        for (let i = 0; i < m; i++) { const k0 = i / m, k1 = (i + 1) / m; K.slope({ a: [X(k0), at(k0), Z(k0)], b: [X(k1), at(k1), Z(k1)], w, geo: null, h: 0.5, thin: true }); }
      };
      bridge([0, 50], [0, 24.6], 6, 0.75, 2); bridge([-12.6, 12], [-37, 12], 5, 0.7, 2); bridge([12.6, 12], [37, 12], 5, 0.7, 2); bridge([0, -0.6], [0, -14.4], 5, 0.4, 1);
      bridge([-46, 3], [-46, -25.4], 4.4, 0.7, 2, DUCK); bridge([46, 3], [46, -26.4], 4.4, 0.7, 2, DUCK); bridge([-7.7, -24], [-35.6, -33], 4.4, 0.7, 2, BLUE); bridge([7.7, -24], [36.6, -33], 4.4, 0.7, 2, BLUE);
      bridge([-9.8, 3.8], [-17.5, -3], 4, 0.1, 0, AQUA); bridge([9.8, 3.8], [17.5, -3], 4, 0.1, 0, AQUA);


      /* ================= the water level: three wheels, all working the same tide ================= */
      const surf = [];                 // things that sit on the water and go up and down with it: [mesh, height above it]
      const tide = K.tide({ liquid: water, levels: LEVEL, at: clamp((W.flags.tide || 2) - 1, 0, 2), speed: 2.6, change(y) { surf.forEach(([m, h]) => { m.position.y = y + h; }); }, done() { G.sfx('drip'); } });

      W.tide = tide; const bedLevel = (x, z) => land.height(x, z);

      const scale = (() => { const c = CS.canvas(384, 512), g = c.getContext('2d'); g.fillStyle = WHITE; g.fillRect(0, 0, 384, 512); g.textBaseline = 'middle'; g.font = '700 74px Outfit, system-ui, sans-serif'; ['Low', 'Middle', 'High'].forEach((t, i) => { const y = 512 - ((LEVEL[i] + 6.4) / 11.6) * 512; g.fillStyle = MARK[i]; g.beginPath(); g.roundRect(-20, y - 11, 130, 22, 11); g.fill(); g.fillStyle = NAVY; g.fillText(t, 128, y + 3); }); return CS.texture(c); })();
      const scaleMat = new THREE.MeshLambertMaterial({ map: scale }), glassM = new THREE.MeshPhongMaterial({ color: '#DDF7FF', transparent: true, opacity: 0.3, specular: '#FFFFFF', shininess: 110, side: THREE.DoubleSide, depthWrite: false });
      const turn = { v: 0, a: 0 }, wheels = [], fills = [];
      const turnTide = () => { const i = (tide.i + 1) % 3; tide.to(i); W.flags.tide = i + 1; turn.v = 9; G.sfx('creak'); G.sfx('gate'); G.toast(['Going down. Next stop, low water.', 'Coming up. Next stop, the middle.', 'Coming up. Next stop, high water.'][i]); G.save(); };
      const station = (x, z, yaw) => {
        const s = Math.sin(yaw), c = Math.cos(yaw), at = (r, f) => [x + c * r + s * f, z - s * r + c * f];
        K.deco(CS.merge([CS.tone(CS.roundBox(5.4, 0.5, 2.2, 0.22).translate(0.9, 0.25, 0), '#CFEDEA', WHITE), CS.tone(CS.spin([[0.62, 0.4], [0.62, 0.7], [0.4, 0.85], [0.36, 2.2], [0.5, 2.3], [0.5, 2.5], [0.36, 2.6], [0.36, 3], [0.02, 3.3]], 20).translate(0, 0, -0.25), CS.shade(CORAL, -0.16), CORAL), P(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 14).rotateX(Math.PI / 2).translate(0, 2.4, 0.2), WHITE),
          CS.tone(CS.roundBox(2.3, 3.5, 0.24, 0.12).translate(2.32, 2.15, -0.35), '#CFEDEA', WHITE), P(CS.spin([[0.02, 0.36], [0.52, 0.4], [0.52, 0.62], [0.4, 0.7]], 20).translate(1.45, 0, 0.1), NAVY), P(CS.spin([[0.4, 3.62], [0.52, 3.7], [0.52, 3.9], [0.02, 3.98]], 20).translate(1.45, 0, 0.1), NAVY)]), x, Q, z, yaw);
        const b = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.8), scaleMat), g0 = at(2.32, -0.21); b.position.set(g0[0], Q + 2.15, g0[1]); b.rotation.y = yaw; W.root.add(b); { const back = new THREE.Mesh(b.geometry, scaleMat), g1 = at(2.32, -0.49); back.position.set(g1[0], Q + 2.15, g1[1]); back.rotation.y = yaw + Math.PI; W.root.add(back); }
        const t0 = at(1.45, 0.1), glass = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 3, 24, 1, true), glassM); glass.position.set(t0[0], Q + 2.15, t0[1]); glass.renderOrder = 5; W.root.add(glass);
        const f = K.mesh(P(new THREE.CylinderGeometry(0.3, 0.3, 1, 20).translate(0, 0.5, 0), BLUE), t0[0], Q + 0.64, t0[1]); f.castShadow = false; fills.push(f);
        const w = K.group(...[at(0, 0.62)].map(q => [q[0], Q + 2.4, q[1]])[0], yaw), rimG = [P(new THREE.TorusGeometry(1.3, 0.17, 12, 40), BLUE), P(new THREE.CylinderGeometry(0.34, 0.34, 0.34, 18).rotateX(Math.PI / 2), WHITE), ball(0.2, 0, 0, 0.18, CORAL)]; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; rimG.push(P(CS.put(CS.spin([[0.1, 0.2], [0.1, 1.25]], 9), 0, 0, 0, 0, 0, a), WHITE), ball(0.23, Math.sin(a + 0.63) * 1.3, Math.cos(a + 0.63) * 1.3, 0, DUCK)); }
        const spin = CS.mesh(CS.merge(rimG), W.mat); w.add(spin); wheels.push(spin);
        const e = at(0, 0); hard({ type: 'cyl', x: e[0], z: e[1], r: 0.9, y0: Q - 1, y1: Q + 3.2, thin: true }); const e2 = at(2.3, -0.1); hard({ type: 'box', x: e2[0], z: e2[1], hx: 1.4, hz: 0.5, yaw, y0: Q - 1, y1: Q + 4, thin: true });
        const u = at(0.3, 1.9); K.use({ x: u[0], y: Q, z: u[1], r: 2.6, top: 3.9, verb: 'Turn', ready: () => !tide.moving, label: () => 'The water is at ' + NAME[tide.i] + '. Turn it to ' + NAME[(tide.i + 1) % 3], act: turnTide });
      };
      station(8.2, 57.4, -Math.PI * 0.12); station(-49, 17.4, Math.PI * 0.75); station(49, 17.4, -Math.PI * 0.75 );
      K.part(dt => { turn.v = damp(turn.v, 0, tide.moving ? 0.4 : 3, dt); turn.a += turn.v * dt; wheels.forEach(w => { w.rotation.z = turn.a; }); const k = (tide.y + 6.4) / 11.6 * 2.8 + 0.1; fills.forEach(f => { f.scale.y = k; }); });

      /* ================= the giant's bathroom, far behind the rim. Painted light, so it stays soft and costs two draws ================= */
      { const R = 225, g = sheet(), box = [[R, R], [-R, R], [-R, -R], [R, -R]]; g.wall(box, -70, 50, 60, '#2F9AA6', '#5BC2C4', true); g.wall([[R - 1, R - 1], [1 - R, R - 1], [1 - R, 1 - R], [R - 1, 1 - R]], 50, 57, 40, '#FFFFFF', '#FFFFFF', true); g.wall([[R - 2, R - 2], [2 - R, R - 2], [2 - R, 2 - R], [R - 2, 2 - R]], 51.7, 55.3, 40, '#F2937F', '#FF9A87', true); g.wall(box, 57, 260, 96, '#A3E1DD', '#E2F8F6', true); g.top(box, -70, 80, '#8FD3D3');
        const m = new THREE.Mesh(g.build(), new THREE.MeshBasicMaterial({ vertexColors: true, map: tilePic(4, 4, (i, j) => ['#E8FAF8', '#DDF6F3', '#E3F9F6'][(i * 2 + j) % 3], '#FFFFFF', 10) })); m.renderOrder = -5; W.root.add(m);
        const lit = geo => { const p = geo.attributes.color, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { const k = 0.86 + n.getY(i) * 0.12 + n.getX(i) * 0.05 + n.getZ(i) * 0.05; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } return geo; }, L = [], B = (w, h, d, c, x, y, z, r) => L.push(P(CS.roundBox(w, h, d, r || 2, 2).translate(x, y, z), c));
        /* north: the window, with the sky in it and a plant on the sill */
        const sky = new THREE.PlaneGeometry(168, 116, 1, 10).translate(0, 84, -222); L.push(P(sky, (x, y) => CS.mix('#D5F4FF', '#4FB4F5', smooth(26, 142, y))));
        for (const [x, y, s] of [[-52, 58, 1.1], [30, 74, 1.5], [62, 46, 0.8], [-18, 104, 0.9]]) for (const [a, b, r] of [[0, 0, 11], [11, -2, 8], [-12, -2, 8.5], [20, -4, 5], [-21, -4, 5]]) L.push(P(new THREE.CircleGeometry(r * s, 32).scale(1, 0.72, 1).translate(x + a * s, y + b * s, -220), WHITE));
        B(186, 9, 14, WHITE, 0, 22, -218, 3); B(182, 8, 8, WHITE, 0, 146, -220); for (const x of [-88, 88]) B(8, 126, 8, WHITE, x, 84, -220); B(6, 122, 6, WHITE, 0, 84, -219); B(176, 6, 6, WHITE, 0, 92, -219);
        L.push(CS.tone(CS.spin([[8, 0], [11, 17], [12.5, 17], [12.5, 21], [2, 21]], 28).translate(-64, 26, -214), '#E96A55', CORAL)); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, h = 18 + (i % 3) * 7; L.push(P(CS.put(new THREE.SphereGeometry(1, 14, 10), -64 + Math.cos(a) * (6 + (i % 3) * 3), 46 + h * 0.62, -214 + Math.sin(a) * 6, Math.sin(a) * 0.5, 0, -Math.cos(a) * (0.35 + (i % 3) * 0.16), 5, h, 1.6), i % 2 ? '#1FB7A2' : '#35CDB6')); }
        L.push(CS.tone(CS.spin([[9, 0], [9, 25], [8.4, 26], [2, 26]], 28).translate(58, 26, -214), '#FFE9A8', '#FFF6DA')); L.push(P(CS.put(new THREE.SphereGeometry(1, 12, 10), 58, 57, -214, 0, 0, 0, 2.6, 5, 2.6), DUCK));
        /* east: a towel on its rail. west: a shelf of bottles. south: the mirror and a lamp each side */
        L.push(P(CS.put(CS.spin([[2.2, -62], [2.2, 62]], 14), 216, 122, 0, Math.PI / 2), CORAL)); for (const z of [-62, 62]) L.push(ball(4.6, 217, 122, z, WHITE)); for (let i = 0; i < 9; i++) { const z = -44 + i * 11, k = Math.sin(i * 1.9) * 1.6; L.push(CS.tone(CS.roundBox(5, 96, 11.05, 2.2).translate(213 + k, 74, z), i % 2 ? '#F2FBFB' : '#FF9A87', i % 2 ? WHITE : '#FFAE9E')); L.push(P(CS.roundBox(5.6, 5, 11.05, 1.6).translate(213 + k, 40, z), BLUE)); }
        L.push(CS.tone(CS.roundBox(26, 5, 150, 2).translate(-212, 40, 0), '#BFE3E0', WHITE)); const jar = (z, c, prof, cap) => { L.push(CS.tone(CS.spin(prof, 26).translate(-211, 42, z), CS.shade(c, -0.14), CS.shade(c, 0.1))); L.push(P(cap.translate(-211, 42, z), WHITE)); }, lab = (z, r, y, h) => L.push(P(CS.spin([[r + 0.2, y], [r + 0.2, y + h]], 26).translate(-211, 42, z), WHITE));
        jar(-52, DUCK, [[12, 0], [13, 2], [13, 40], [11, 47], [5, 50], [5, 54], [1, 54]], CS.spin([[5.5, 54], [5.5, 60], [1.6, 61], [1.6, 72], [6, 73], [6, 77], [1, 77]], 20)); lab(-52, 13, 12, 18);
        jar(-14, BLUE, [[10, 0], [11, 2], [9, 26], [11, 50], [8, 56], [1, 57]], CS.spin([[6, 57], [6, 68], [1, 69]], 20)); lab(-14, 9.4, 20, 14);
        jar(22, CORAL, [[15, 0], [17, 3], [17, 20], [15, 23], [1, 23]], CS.spin([[17.5, 23], [17.5, 30], [15, 32], [1, 32]], 26)); jar(54, AQUA, [[8, 0], [9, 2], [9, 34], [4, 42], [4, 47], [1, 47]], CS.spin([[4.6, 47], [4.6, 55], [1, 56]], 18)); lab(54, 9, 10, 16);
        L.push(P(CS.put(CS.spin([[50, 0], [54, 2], [54, 7], [48, 9], [47, 6]], 48), 0, 92, 222, -Math.PI / 2), WHITE)); L.push(P(new THREE.CircleGeometry(49, 48).rotateY(Math.PI).translate(0, 92, 215), (x, y) => CS.mix('#7CCBEF', '#DDF6FF', smooth(48, 136, y + x * 0.5)))); for (const x of [-78, 78]) { L.push(ball(11, x, 112, 212, '#FFF3CF', 3)); B(5, 34, 5, CORAL, x, 88, 218); }
        /* the shine on the mirror */
        for (const [o, k] of [[-20, 9], [-2, 4]]) { const s = new THREE.Shape([[o - k, -34], [o + k, -34], [o + k + 30, 34], [o - k + 30, 34]].map(([x, y]) => new THREE.Vector2(x, y))); L.push(P(new THREE.ShapeGeometry(s).rotateY(Math.PI).translate(8, 92, 214.4), '#EFFBFF')); }
        /* a shower curtain in the south-west corner, each fold a colour of its own, and a picture of the duck beside the towel */
        L.push(P(CS.put(CS.spin([[2, -70], [2, 70]], 12), -150, 176, 206, 0, 0, Math.PI / 2), WHITE)); for (let i = 0; i < 12; i++) { const n = 7, x = k => -216 + (i + k / n) * 10.6, z = (k, w) => 207 - Math.sin((k / n) * Math.PI) * w; L.push(CS.tone(CS.loft([[18, 10], [60, 8], [130, 6.5], [175, 5]].map(([y, w]) => Array.from({ length: n + 1 }, (_, k) => [x(k), y, z(k, w)]).reverse().concat([[x(0), y, 209], [x(n), y, 209]])), false, false), i % 2 ? '#E9F7F6' : '#F5B93A', i % 2 ? WHITE : DUCK)); }
        { const wall = (g, x, y, z) => g.rotateY(-Math.PI / 2).translate(217 - z, 104 + y, -128 - x), dot = (x, y, a, b, z, c) => L.push(P(wall(new THREE.CircleGeometry(1, 30).scale(a, b, 1), x, y, z), c)); L.push(P(CS.roundBox(5, 78, 92, 2, 2).translate(218, 104, -128), WHITE)); L.push(P(wall(new THREE.PlaneGeometry(80, 66), 0, 0, 2.6), BLUE)); L.push(P(wall(new THREE.PlaneGeometry(80, 18), 0, -24, 2.8), '#6FD3F5'));
          dot(4, -9, 24, 13, 3.1, DUCK); dot(16, -3, 12, 9, 3.2, DUCK); dot(-13, 10, 13, 13, 3.3, DUCK); dot(-27, 8, 7, 3.6, 3.4, CORAL); dot(-17, 13, 2.1, 2.6, 3.6, NAVY); dot(7, -7, 11, 5.5, 3.5, '#F7BC2B'); }
        const far = new THREE.Mesh(lit(CS.merge(L)), new THREE.MeshBasicMaterial({ vertexColors: true })); far.renderOrder = -4; W.root.add(far); }

      /* the inside of the tub is aqua enamel, and only its lip is white: the aligners and the foam need something to stand out against */
      P(hull.geometry, (x, y) => (y > 0 ? CS.mix('#7CCDD0', '#BCE9E5', smooth(0, 11, y)).clone().lerp(CS.color(WHITE), smooth(12.4, 13.4, y)) : CS.mix('#5FBEC6', '#7CCDD0', smooth(-9, 0, y))), 0.3);

      /* a bath mat with waves in it, right where you arrive. And quieter tiles for the quays: soft aqua, so that white things stand out on them */
      floorMat.map = tilePic(4, 4, (i, j) => ((i + j) % 2 ? '#CDEDE8' : (i * 2 + j) % 5 === 0 ? '#B9E6DF' : '#EDF9F7'), '#9FD5CF', 7);
      { const m = slab({ x: 0, z: 0, w: 21, d: 15 }, 1.7), g = [P(skin(m, [[0, 0], [0, 0.07], [-0.09, 0.13], [-0.95, 0.13]]), '#FFF6DA'), P(skin(m, [[-0.95, 0.13], [-1.5, 0.13]]), CORAL)], w = 21, flat = (pts, y, c) => { const f = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), 1).rotateX(-Math.PI / 2).translate(0, y, 0); g.push(P(f, c)); }; flat(m(-1.5), 0.13, DUCK);
        for (let j = 0; j < 4; j++) { const e = [], b = []; for (let i = 0; i <= 44; i++) { const x = -8.6 + (i / 44) * 17.2, z = (j - 1.5) * 2.85 + Math.sin(x * 1.1 + j * 1.6) * 0.42, t = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (Math.abs(x) - 8.1) / 0.5), 2))) * 0.52; e.push([x, z - t]); b.unshift([x, z + t]); } flat([...e, ...b], 0.145, '#FFF0BC'); } for (const s of [1, -1]) for (let i = 0; i < 24; i++) g.push(P(CS.roundBox(0.85, 0.12, 0.3, 0.06, 1).translate(s * (w / 2 + 0.3), 0.07, (i - 11.5) * 0.61), i % 2 ? '#FFF6DA' : DUCK)); K.deco(CS.merge(g), 0, Q - 0.04, 63.6); }

      /* ================= the Big Shower: four lengths of pipe, each bent the wrong way. It rains when all seven are found ================= */
      { const base = K.group(PLAZA.x, Q, PLAZA.z), joints = [], H = 5.9, R = 1.36, LEGS = 3; let g = base;
        K.deco(CS.merge([CS.tone(CS.spin([[5.4, -0.1], [5.4, 0.2], [5.3, 0.3], [4.75, 0.31], [4.75, 0.5], [4.65, 0.6], [4.05, 0.61], [4.05, 0.8], [3.95, 0.9], [2.7, 0.92], [2.55, 1.3], [2.2, 1.5], [0.02, 1.5]], 60), '#BFE8E4', WHITE), P(CS.spin([[5.41, 0.02], [5.45, 0.1], [5.41, 0.18]], 60), BLUE), P(CS.spin([[4.06, 0.66], [4.1, 0.72], [4.06, 0.78]], 60), BLUE)]), PLAZA.x, Q, PLAZA.z);
        for (const [r, y] of [[5.35, 0.3], [4.7, 0.6], [4, 0.9]]) hard({ type: 'cyl', x: PLAZA.x, z: PLAZA.z, r, y0: Q - 1, y1: Q + y }); hard({ type: 'cyl', x: PLAZA.x, z: PLAZA.z, r: 1.7, y0: Q, y1: Q + 5.6, thin: true }); hard({ type: 'cyl', x: PLAZA.x, z: PLAZA.z, r: 2.6, y0: Q, y1: Q + 1.5, thin: true });
        const LEAN = [[0.72, 0.1], [-1.5, -0.16], [1.42, 0.2]];
        LEAN.forEach(([z, x], i) => {
          const n = new THREE.Group(); n.position.y = i ? H : 1.5; g.add(n); g = n; joints.push([n, z, x]);
          const parts = [CS.tone(CS.spin([[R, 0], [R, H]], 32), CS.shade(CORAL, -0.1), CS.shade(CORAL, 0.07)), ...[1.5, H - 1.95].map((y, k) => P(CS.spin([[R + 0.01, y], [R + 0.3, y + 0.1], [R + 0.3, y + 0.42], [R + 0.01, y + 0.52]], 34), k ? WHITE : i % 2 ? BLUE : DUCK)), ball(1.78, 0, 0, 0, WHITE, 4)];
          if (i === 0) for (const [s, c] of [[1, CORAL], [-1, BLUE]]) { parts.push(P(CS.put(CS.spin([[0.62, 0], [0.62, 2.5], [0.86, 2.65], [0.86, 3.2], [0.6, 3.4], [0.02, 3.45]], 24), 0, 2.16, 0, 0, 0, -s * Math.PI / 2), WHITE)); for (let k = 0; k < 4; k++) parts.push(CS.put(CS.merge([P(CS.spin([[0.23, 0], [0.23, 1.25]], 12), c), ball(0.4, 0, 1.35, 0, c)]), s * 2.95, 2.16, 0, (k * Math.PI) / 2 + 0.4)); }
          n.add(CS.mesh(CS.merge(parts), W.mat));
        });
        const top = new THREE.Group(), OUT = 6, holes = []; top.position.y = H; g.add(top); joints.push([top, -0.95, 0.3]);
        const neck = [[0, 0, 0], [0, 1.5, 0], [0, 3, 0.7], [0, 3.9, 2.5], [0, 3.5, 4.9], [0, 2.2, OUT]]; for (const [r, n] of [[0, 1], [1.3, 6], [2.55, 12], [3.8, 18]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r; holes.push(P(new THREE.SphereGeometry(0.21, 10, 6).scale(1, 0.5, 1).translate(Math.cos(a) * r, -0.62, OUT + Math.sin(a) * r), NAVY)); }
        top.add(CS.mesh(CS.merge([ball(1.78, 0, 0, 0, WHITE, 4), tube(neck, 1.24, CORAL, 40, 26), CS.tone(CS.spin([[0.02, 0], [4.7, 0], [5.05, 0.2], [5.05, 0.9], [4.5, 1.5], [2.2, 2.5], [1.6, 2.9], [1.6, 3.4], [0.02, 3.5]], 60).translate(0, -0.6, OUT), '#CDEBEA', WHITE), P(CS.spin([[5.05, 0.18], [5.28, 0.34], [5.28, 0.72], [5.05, 0.9]], 60).translate(0, -0.6, OUT), BLUE), P(CS.spin([[1.61, 2.94], [1.86, 3.02], [1.86, 3.3], [1.61, 3.38]], 32).translate(0, -0.6, OUT), DUCK), ...holes]), W.mat));
        /* the rain, once the pipe is straight */
        const N = 110, FROM = Q + 1.5 + H * LEGS - 0.7, z0 = PLAZA.z + OUT, drops = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.05, 1.25, 5), new THREE.MeshBasicMaterial({ color: '#DDF8FF', transparent: true, opacity: 0.8, depthWrite: false }), N), rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.8, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#9FE4F7', transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 30);
        const seeds = Array.from({ length: N }, (_, i) => { const a = i * 2.39996, d = Math.sqrt((i + 0.5) / N) * 4.5; return [Math.cos(a) * d, z0 + Math.sin(a) * d, (i * 0.618) % 1]; }); for (const m of [drops, rings]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 4; W.root.add(m); } W.rain = 0; let want = 0;
        K.part((dt, t) => {
          W.rain = damp(W.rain, want, 1.2, dt); const on = W.rain > 0.02 && K.away(0, z0) < 110; drops.visible = rings.visible = on; if (!on) return;
          seeds.forEach(([x, z, k], i) => { const u = (t * 0.9 + k) % 1, s = i / N < W.rain ? 1 : 0.0001; drops.setMatrixAt(i, CS.matrix(x, lerp(FROM, Q + 0.6, u), z, 0, 0, 0, s, s, s)); }); drops.instanceMatrix.needsUpdate = true;
          for (let i = 0; i < 30; i++) { const q = seeds[(i * 11 + Math.floor(t * 1.6 + i * 0.37) * 7) % N], u = (t * 1.6 + i * 0.37) % 1; rings.setMatrixAt(i, CS.matrix(q[0], hyp(q[0], q[1] - PLAZA.z) < 5.4 ? Q + 0.32 : Q + 0.03, q[1], 0, 0, 0, Math.max(0.001, W.rain * Math.sin(u * Math.PI) * 0.62))); } rings.instanceMatrix.needsUpdate = true;
        });
        K.tower({ set(k) { const c = 1 - k; joints.forEach(([n, z, x]) => { n.rotation.z = z * c; n.rotation.x = x * c; }); want = k > 0.99 ? 1 : 0; }, eye: [17, 17, 56], look: [0, 16, 13] });
        /* the first look round: tilted up a little, so the whole of it is in the picture */
        let seen = false; K.part(() => { if (seen || !G.playing()) return; seen = true; if (hyp(G.player.pos.x - W.spawn.x, G.player.pos.z - W.spawn.z) < 2) { G.cam.pitch = 0.13; G.cam.hold = 3; } }); }

      /* ================= everything that floats: soap to slide on, sponges to bounce on, foam, boats ================= */
      const sq = (w, d, y, p, n) => Array.from({ length: n || 40 }, (_, i) => { const a = (i / (n || 40)) * TAU, u = Math.cos(a), v = Math.sin(a); return [Math.sign(u) * Math.pow(Math.abs(u), p || 0.45) * w, y, Math.sign(v) * Math.pow(Math.abs(v), p || 0.45) * d]; });
      /* a soft block with its top at y = 0 */
      const pillow = (w, h, d, a, b, p) => { const r = Math.min(h * 0.5, 0.42), at = [[1, 0], [0.62, 0.08], [0.3, 0.3], [0.08, 0.62], [0, 1]], prof = [...at.map(([i, y]) => [i * r, -h + y * r]), ...at.slice().reverse().map(([i, y]) => [i * r, -y * r])]; return CS.tone(CS.loft(prof.map(([i, y]) => sq(w / 2 - i, d / 2 - i, y, p)), true, true), a, b); };
      const soap = (w, d, h, c) => CS.merge([pillow(w, h, d, CS.shade(c, -0.1), CS.shade(c, 0.22)), P(CS.loft([sq(w * 0.34, d * 0.32, 0.0, 0.8), sq(w * 0.34, d * 0.32, 0.045, 0.8), sq(w * 0.3, d * 0.27, 0.05, 0.8)], false, true), CS.shade(c, 0.5)), P(CS.loft([sq(w * 0.2, d * 0.15, 0.05, 0.8), sq(w * 0.19, d * 0.14, 0.075, 0.8)], false, true), CS.shade(c, 0.22))]);
      const sponge = (w, d, h, c) => { const g = [pillow(w, h, d, CS.shade(c, -0.16), CS.shade(c, 0.12), 0.3)], r = CS.rng(Math.round(w * 90 + d * 7)), dark = CS.shade(c, -0.24); for (let i = 0; i < 26; i++) { const s = 0.1 + r() * 0.17, side = i % 5, u = (r() - 0.5) * 0.82, v = (r() - 0.5) * 0.7, hole = new THREE.SphereGeometry(s, 9, 4); g.push(P(side < 1 ? CS.put(hole, u * w, -0.005, v * d, 0, 0, 0, 1, 0.12, 1) : side < 3 ? CS.put(hole, u * w, -h / 2 + v * h * 0.8, (side === 1 ? 0.5 : -0.5) * d, 0, 0, 0, 1, 1, 0.14) : CS.put(hole, (side === 3 ? 0.5 : -0.5) * w, -h / 2 + v * h * 0.8, u * d, 0, 0, 0, 0.14, 1, 1), dark)); } return CS.merge(g); };
      const cushion = (w, h, d, a, b) => CS.tone(CS.loft([sq(w / 2, d / 2, -h), sq(w / 2, d / 2, 0)], true, true), a, b);
      const glassy = (c, o, more) => new THREE.MeshPhongMaterial(Object.assign({ color: c || '#DDF7FF', transparent: true, opacity: o || 0.26, specular: '#FFFFFF', shininess: 110, side: THREE.DoubleSide, depthWrite: false }, more));
      const eyes = (x, y, z, r, tilt) => [1, -1].flatMap(s => [ball(r, x * s, y, z, WHITE), ball(r * 0.55, x * s * 0.94, y + r * 0.05, z + r * 0.62, NAVY)]);
      /* a toy boat with its deck at y = 0, bow towards +z */
      const boat = (c, sail) => {
        const row = (y, w, l) => Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * TAU, u = Math.cos(a), v = Math.sin(a), n = v > 0 ? 1 - Math.pow(v, 2.4) * 0.72 : 1; return [Math.sign(u) * Math.pow(Math.abs(u), 0.72) * w * n, y, v * l]; });
        return CS.merge([CS.tone(CS.loft([row(-1.7, 0.75, 2.5), row(-1.35, 1.15, 3), row(-0.35, 1.62, 3.6), row(0.22, 1.74, 3.8), row(0.3, 1.66, 3.72), row(0.22, 1.5, 3.5), row(0, 1.44, 3.42)], true, true), CS.shade(c, -0.16), c), P(CS.loft([row(-0.62, 1.565, 3.5), row(-0.3, 1.665, 3.66)], false, false), WHITE), P(CS.loft([row(0.015, 1.42, 3.4), row(0.02, 0.02, 0.05)], false, false), '#FFE9B8'),
          P(CS.spin([[0.15, 0], [0.13, 6.4]], 12).translate(0, 0, 0.5), WHITE), ball(0.26, 0, 6.5, 0.5, CORAL), ...[0, 1, 2, 3].map(i => { const y0 = 1 + i * 1.28, y1 = y0 + 1.28, w = y => 3.05 * (1 - (y - 1) / 5.3), a = [0, y0, 0.25], b = [0, y1, 0.25], e = [0.5, y0, 0.25 - w(y0)], f = [0.5, y1, 0.25 - w(y1) - 0.02], g = new THREE.BufferGeometry(), v = []; const T = (...q) => q.forEach(o => v.push(...o)); T(a, b, e, b, f, e, a, e, b, b, e, f); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(v.filter((_, k) => k % 3 === 0).map((_, k) => k)); g.computeVertexNormals(); return P(g, i % 2 ? WHITE : sail); })]);
      };
      /* a float that is never a place to be put back to. up: metres it throws you */
      const floats = [], afloat = (o, up) => {
        const f = K.float(o); f.c.brief = true; floats.push(f); if (!up) return f; let k = 0, t = 0; f.c.bounce = Math.sqrt(2 * CS.MOVE.gravity * up); f.c.land = () => { k = 1; t = 0; G.sfx('boing'); G.sfx('squelch'); };
        K.part(dt => { if (k < 0.01) return; t += dt; k = damp(k, 0, 4.2, dt); const s = Math.cos(t * 19) * k; f.mesh.scale.set(1 + s * 0.12, 1 - s * 0.34, 1 + s * 0.12); }); return f;
      };
      const soapAt = (x, z, w, d, yaw, c, more) => afloat(Object.assign({ x, z, w, d, h: 0.9, over: 0.5, yaw, slip: 0.86, geo: soap(w, d, 0.9, c) }, more));
      const spongeAt = (x, z, w, d, yaw, c, up, more) => afloat(Object.assign({ x, z, w, d, h: 1.5, over: 0.95, yaw, geo: sponge(w, d, 1.5, c) }, more), up);
      /* a way across the south-west: soap and a sponge, from the south slipway round to the west one. On the sand at low water */
      soapAt(-24, 43.5, 4.6, 3.2, 0.5, CORAL); soapAt(-29.5, 36, 4.6, 3.2, -0.4, BLUE); spongeAt(-36.5, 30, 4, 3.2, 0.3, DUCK, 5.4); K.mint(-24, 43.5, 0.5); K.mint(-29.5, 36, 0.5);
      /* the short cuts in the north: play island to the west, scrub island to the pipes */
      soapAt(-39.4, -5, 4.4, 3.1, 1.2, DUCK); soapAt(34.4, -19.4, 4.6, 3.2, 0.7, CORAL); soapAt(38, -27, 3.6, 2.6, -0.3, AQUA); soapAt(36.8, -1.4, 4.2, 3, 0.2, BLUE);
      spongeAt(-12, -14.6, 3.6, 3, 0.6, DUCK, 5.4); spongeAt(12.4, -14.4, 3.4, 3, -0.6, CORAL, 5.4);
      /* foam that drifts about in the quiet corners: one shape for all of it */
      { const L = [], r = CS.rng(5), blob = (x, z, s, n) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + x, d = Math.sqrt(i / n) * s * 1.35, q = s * (0.62 - 0.36 * (i / n)) * (0.8 + r() * 0.5); L.push(CS.put(new THREE.SphereGeometry(q, 11, 5, 0, TAU, 0, Math.PI * 0.55), x + Math.cos(a) * d * 1.4, -0.12, z + Math.sin(a) * d, 0, a, 0, 1, 0.86, 1)); } };
        for (const [x, z, s, n] of [[-72, -8, 2.2, 13], [-66, -56, 2.6, 16], [-58, -62, 1.7, 10], [-30, -66, 2.2, 13], [-18.6, 1.6, 1.3, 8], [-33, 4, 1.2, 8], [-9, -10, 1.1, 7], [16.4, 2.4, 1.3, 8], [33, 4.6, 1.2, 8], [62, -58, 1.8, 11], [70, -48, 2.4, 14], [24, -30, 1.6, 10], [60, -22, 1.5, 9], [-24, -30, 1.5, 10], [-36, -46, 1.3, 8], [72, 58, 2.3, 13], [54, 72, 2, 12], [20, 74, 1.9, 11], [-20, 76, 1.9, 11], [-75, 34, 2, 12], [12, 36, 1.4, 9], [-10, 38, 1.4, 9], [-60, 22, 1.7, 11]]) blob(x, z, s, n);
        const g = CS.merge(L.map(q => P(q, (x, y) => CS.mix('#BFE9F6', WHITE, smooth(-0.1, 0.75, y))))), m = K.mesh(g, 0, W.sea, 0); m.castShadow = false; m.frustumCulled = false; surf.push([m, 0]); K.part((dt, t) => { m.position.x = Math.sin(t * 0.23) * 0.5; m.position.z = Math.cos(t * 0.19) * 0.5; }); }
      /* things that rise and fall with the water and turn as they go round: closed: [[x, z], ...], speed in metres a second */
      const sail = (geo, closed, speed, o) => {
        o = Object.assign({ hx: 1.45, hz: 3.3, over: 1.35, h: 1.6, at: 0 }, o); const curve = new THREE.CatmullRomCurve3(closed.map(q => V(q[0], 0, q[1])), true, 'centripetal'), len = curve.getLength(), m = K.mesh(geo), p = V(0, 0, 0), d = V(0, 0, 0), c = hard({ type: 'box', x: 0, z: 0, hx: o.hx, hz: o.hz, yaw: 0, y0: 0, y1: 1, thin: true, brief: true, move: { x: 0, z: 0 }, spin: 0 }); let k = o.at, press = 0, first = true;
        K.part((dt, t) => { k = (k + (dt * speed) / len) % 1; curve.getPointAt(k, p); curve.getTangentAt(k, d); const yaw = Math.atan2(d.x, d.z); press = damp(press, G.player.on === c && G.player.grounded ? 1 : 0, 5, dt); const y = W.sea + o.over + Math.sin(t * 1.3 + p.x) * 0.06 - press * 0.12; c.move.x = first ? 0 : p.x - c.x; c.move.z = first ? 0 : p.z - c.z; c.spin = first ? 0 : CS.angDiff(c.yaw, yaw); first = false; c.x = p.x; c.z = p.z; c.yaw = yaw; c.y1 = y; c.y0 = y - o.h; m.position.set(p.x, y, p.z); m.rotation.set(Math.sin(t * 1.1) * 0.03, yaw, Math.sin(t * 0.9 + p.z) * 0.045, 'YXZ'); });
        return { c, mesh: m };
      };
      sail(boat(BLUE, CORAL), [[-24, -40], [-19, -46], [-20.5, -56], [-28, -61], [-36, -57], [-37, -48], [-32, -41]], 2.6); sail(boat(DUCK, AQUA), [[18.5, -35.2], [22.2, -38], [22.2, -44.4], [19.4, -48.8], [16.6, -45], [15.9, -39]], 2.2, { at: 0.4 });

      /* ================= 1. low water: the sea bed, and the glass that lies on its side ================= */
      const bedFoes = [];
      { const X = -64.6, Z = 54, y = BED - 0.15, lay = g => g.rotateZ(-Math.PI / 2), at = g => lay(g).translate(X, y + 3.5, Z), n = 48;
        const m = new THREE.Mesh(at(CS.spin([[0.02, 0], [3.3, 0], [3.55, 0.25], [3.62, 0.9], [4.15, 13.1], [4.2, 13.5], [4.05, 13.62], [3.92, 13.45], [3.42, 1.25], [3.2, 1], [0.02, 0.95]], n)), glassy('#CFF3FF', 0.28)); m.renderOrder = 6; W.root.add(m);
        const band = (a, b, c) => { const r = h => 3.62 + (h - 0.9) * 0.0434 + 0.03; K.deco(P(at(CS.spin([[r(a) - 0.02, a], [r(a) + 0.05, a + 0.06], [r(b) + 0.05, b - 0.06], [r(b) - 0.02, b]], n)), c), 0, 0, 0); K.deco(P(at(CS.spin([[r(b) - 0.22, b], [r(a) - 0.22, a]], n)), c), 0, 0, 0); }; band(10.6, 12, BLUE); band(8.9, 9.7, WHITE); band(7.2, 8, BLUE); K.deco(P(at(new THREE.TorusGeometry(4.1, 0.15, 10, 56).rotateX(Math.PI / 2).translate(0, 13.5, 0)), WHITE), 0, 0, 0); K.deco(P(at(new THREE.TorusGeometry(3.5, 0.13, 10, 48).rotateX(Math.PI / 2).translate(0, 0.3, 0)), WHITE), 0, 0, 0);
        K.deco(P(at(CS.spin([[0.02, 1.02], [3.4, 1.02], [3.4, 1.1], [0.02, 1.12]], n)), BLUE), 0, 0, 0); K.deco(P(at(CS.spin([[1.3, 1.13], [1.7, 1.13], [1.7, 1.14], [1.3, 1.16]], n)), WHITE), 0, 0, 0);
        const cx = X + 6.8, box = (x, z, hx, hz, y0, y1) => hard({ type: 'box', x, z, hx, hz, y0: BED + y0, y1: BED + y1, thin: true, brief: true }); for (const s of [1, -1]) box(cx, Z + s * 3.4, 6.8, 0.35, -2, 5.6); box(cx, Z, 6.8, 3.7, 5.6, 6.4); box(cx, Z, 6.8, 2.4, 6, 7.55); box(X + 0.5, Z, 0.5, 3.6, -2, 6);
        K.item('low', { at: [X + 3.2, bedLevel(X + 3.2, Z) + 1.5, Z], guard: false, place: 'Inside the glass on the sea bed' });
        K.mintLine([X + 6, bedLevel(X + 6, Z), Z], [X + 17, bedLevel(X + 17, Z), Z], 5);
        /* sunken things */
        const put = (geo, x, z, ry, up, rx, rz) => K.deco(geo, x, bedLevel(x, z) + (up || 0), z, ry, 1, rx, rz), post = (x, z, r, h) => hard({ type: 'cyl', x, z, r, y0: BED - 3, y1: bedLevel(x, z) + h, brief: true });
        put(boat(CORAL, DUCK), -40, 47.5, 0.7, 1.35, 0.06, 0.16); hard({ type: 'box', x: -40, z: 47.5, hx: 1.5, hz: 3.3, yaw: 0.7, y0: BED - 2, y1: bedLevel(-40, 47.5) + 1.45, brief: true });
        const comb = [P(CS.roundBox(11, 0.9, 0.5, 0.22), BLUE)]; for (let i = 0; i < 21; i++) if (i < 12 || i > 14) comb.push(P(CS.put(CS.spin([[0.02, 0], [0.17, 0.12], [0.2, 2.2]], 8), -5.1 + i * 0.51, -2.4, 0, 0, 0, 0, 1, 1, 1.1), i % 2 ? BLUE : '#35A8FF')); put(CS.merge(comb), -52, 68.5, -0.35, 2, Math.PI, 0); hard({ type: 'box', x: -53.6, z: 67.9, hx: 3.9, hz: 0.35, yaw: -0.35, y0: BED - 2, y1: BED + 2, brief: true });
        for (const [x, z, r, a, b] of [[-33.5, 47, 1.5, AQUA, WHITE], [-31, 50.2, 0.95, DUCK, CORAL], [-70, 47, 1.7, CORAL, WHITE], [-36, 72, 1.2, BLUE, WHITE]]) { put(P(new THREE.IcosahedronGeometry(r, 5), (px, py, pz) => (Math.sin((px * 1.3 + py + Math.sin(pz * 1.6 / r) * r * 0.5) * 2.6 / r) > 0.25 ? CS.color(b) : CS.color(a))), x, z, r, r * 0.86, 0, 0); post(x, z, r * 0.92, r * 1.7); }
        put(tube([[-2, -1, 0], [-2, 3, 0], [-1.4, 5, 0], [0, 5.7, 0], [1.4, 5, 0], [2, 3.4, 0], [2.4, 2.5, 0], [1.7, 1.6, 0], [2.3, 0.8, 0], [2, -1, 0]], 0.24, DUCK, 60, 12), -43.6, 57.6, Math.PI / 2 - 0.35, 0); for (const s of [2, -2]) post(-43.6 + Math.sin(0.35) * s, 57.6 + Math.cos(0.35) * s, 0.3, 4);
        { const L = [[0, 3.4, 0], [0, 2.4, 0.1], [0, 1.3, 0.1], [0, 0.55, 0.7], [0, 0.45, 1.9], [0, 0.45, 3]], g = [], c = new THREE.CatmullRomCurve3(L.map(q => V(...q))), rs = k => 0.62 + Math.sin(k * 3.1) * 0.16; for (let i = 0; i < 9; i++) { const pr = []; for (let j = 0; j <= 4; j++) { const k = (i + j / 4) / 9, p = c.getPointAt(k), t = c.getTangentAt(k), u = V(1, 0, 0), w = u.clone().cross(t), r = rs(k) * (k > 0.97 ? 0.5 : 1); pr.push(Array.from({ length: 16 }, (_, q) => { const a = (q / 16) * TAU; return [p.x + u.x * Math.cos(a) * r * 1.15 + w.x * Math.sin(a) * r, p.y + w.y * Math.sin(a) * r, p.z + w.z * Math.sin(a) * r]; })); } g.push(P(CS.loft(pr, i === 0, i === 8), i === 8 || i === 5 ? CORAL : i % 2 ? WHITE : AQUA)); } put(CS.merge(g), -57.5, 41.5, 2.4, 0.15, -1.2, 0); }
        for (const [x, z, s] of [[-41, 60.6, 1], [-71, 52, 1.1], [-30.5, 56.8, 0.8], [-49, 62.5, 0.9], [-62, 45.8, 1], [-47, 72, 1.2]]) put(reeds(s > 0.95 ? AQUA : TEAL).scale(s, s, s), x, z, x * 3, -0.1);
        K.mintRing(-40, 47.5, 3.6, 6, undefined); }
      /* ================= 6. the ghost wash: a belt north through drips, brushes, foam, a roller and two mops ================= */
      /* a brush of soft bristles, standing up. h tall, r across */
      const bristle = (h, r, a, b, turns) => { const N = 30, rows = []; for (let j = 0; j <= 10; j++) { const u = j / 10, tw = u * (turns || 1.4), e = j === 0 || j === 10 ? 0.8 : 1; rows.push(Array.from({ length: N }, (_, i) => { const q = (i / N) * TAU + tw, R = r * e * (i % 2 ? 1 : 0.7); return [Math.cos(q) * R, u * h, Math.sin(q) * R]; })); } const A = CS.color(a), B = CS.color(b); return P(CS.loft(rows, true, true), (x, y, z) => (hyp(x, z) > r * 0.76 ? A : B)); };
      const hoop = (w, h, r, cols, n) => { const R = Math.min(w / 2, 1.8), pts = []; for (let i = 0; i <= 6; i++) pts.push([-w / 2, (i / 6) * (h - R), 0]); for (let i = 1; i <= 8; i++) { const a = Math.PI - (i / 8) * (Math.PI / 2); pts.push([-w / 2 + R + Math.cos(a) * R, h - R + Math.sin(a) * R, 0]); } const half = pts.slice(); for (let i = half.length - 1; i >= 0; i--) pts.push([-half[i][0], half[i][1], 0]); const c = new THREE.CatmullRomCurve3(pts.map(q => V(...q)), false, 'centripetal'), g = []; for (let i = 0; i < n; i++) { const a = c.getPointAt(i / n), z = c.getPointAt((i + 1) / n), sub = Array.from({ length: 5 }, (_, k) => c.getPointAt((i + k / 4) / n)), q = new THREE.CatmullRomCurve3(sub), bent = a.distanceTo(z) < (c.getLength() / n) * 0.997; g.push(P(new THREE.TubeGeometry(q, bent ? 4 : 1, r, 12), cols[i % cols.length])); } return CS.merge(g); };
      { const X = -67.5, Z0 = 7.8, Z1 = -33.8, W2 = 3.1, SPEED = 4.2, run = { on: false, hits: 0, was: 0, best: false }, inn = { x: X, z: 11.6, w: 8.8, d: 7.6 }, out = { x: X, z: -37.7, w: 8.8, d: 7.8 };
        quay(inn, slab(inn, 2.4, 6), edge('c')); quay(out, slab(out, 2.4, 6), edge('c')); bridge([-54.8, 12], [-63.3, 12], 4, 0.12, 0, CORAL); bridge([-63.3, -37.4], [-56.2, -36.6], 4, 0.1, 0, DUCK);
        K.belt({ x: X, z: (Z0 + Z1) / 2, top: Q, w: W2 * 2, len: Z0 - Z1, yaw: Math.PI, speed: SPEED, color: TEAL, slat: '#E3F8F5' });
        for (const s of [1, -1]) { K.deco(CS.tone(CS.roundBox(0.62, 1.5, Z0 - Z1 + 0.5, 0.24), CS.shade(CORAL, -0.2), CORAL), X + s * 3.62, Q + 0.05, (Z0 + Z1) / 2); K.deco(P(CS.roundBox(0.66, 0.2, Z0 - Z1 + 0.5, 0.08), WHITE), X + s * 3.62, Q + 0.42, (Z0 + Z1) / 2); hard({ type: 'box', x: X + s * 3.62, z: (Z0 + Z1) / 2, hx: 0.31, hz: (Z0 - Z1) / 2, y0: Q - 1.2, y1: Q + 0.8, thin: true, brief: true }); for (let i = 0; i < 7; i++) { const z = Z0 - 3 - i * 6; K.deco(CS.merge([CS.tone(CS.spin([[0.5, -16], [0.5, -0.4]], 14), '#8FC6CC', WHITE), P(CS.spin([[0.51, -5.4], [0.66, -5.2], [0.66, -4.8], [0.51, -4.6]], 14), CORAL)]), X + s * 2.6, Q, z); foams.push(disc({ x: X + s * 2.6, z, r: 0.5 }, 14)); } }
        for (const [z, a, b, h] of [[7.2, CORAL, WHITE, 6.3], [-6, BLUE, WHITE], [-17, DUCK, WHITE], [-25, BLUE, WHITE], [-34, CORAL, WHITE]]) K.deco(hoop(8.1, h || 7.4, 0.3, [a, b], 21), X, Q - 0.3, z);
        /* the board over the way in */
        K.deco(CS.merge([CS.tone(CS.roundBox(7.4, 1.8, 0.3, 0.2), '#D9F1EE', WHITE), P(CS.roundBox(7.7, 2.1, 0.2, 0.24).translate(0, 0, -0.08), BLUE)]), X, Q + 6.35, 7.45); K.text('Ghost wash', { x: X, y: Q + 6.37, z: 7.64, size: 1.1, color: NAVY });

        /* drips: three spouts in a row, twice. A mark shows where the next one lands */
        const dropG = P(new THREE.IcosahedronGeometry(0.46, 3), (x, y) => CS.mix('#4FC3F0', '#D6F7FF', smooth(-0.4, 0.4, y))), dropM = CS.mat({ emissive: '#5FCBF0', emissiveIntensity: 0.2 }), wet = (W.wash = { X, br: null, rollY: null, t: 0, drops: [] });
        const spouts = []; for (const [k, z] of [[0, 2.6], [1, -2.6]]) { K.deco(CS.merge([P(CS.put(CS.spin([[0.2, -3.9], [0.2, 3.9]], 12), 0, 0, 0, 0, 0, Math.PI / 2), WHITE), ...[-1, 1].map(s => P(CS.spin([[0.2, -7.4], [0.2, 0.2], [0.02, 0.3]], 12).translate(s * 3.9, 0, 0), WHITE)), ...[-2.1, 0, 2.1].flatMap(x => [P(CS.spin([[0.34, 0.3], [0.34, -0.5], [0.5, -0.62], [0.5, -0.86], [0.3, -0.9]], 16).translate(x, 0, 0), CORAL), P(CS.spin([[0.02, 0.62], [0.3, 0.56], [0.34, 0.3]], 14).translate(x, 0, 0), DUCK)])]), X, Q + 7, z); [-2.1, 0, 2.1].forEach((x, i) => spouts.push({ x: X + x, z, k, i })); }
        let dripT = 0, dripN = 0; K.part(dt => { if (!G.playing() || K.away(X, 0) > 42) return; dripT -= dt; if (dripT > 0) return; dripT = 0.5; const n = dripN++, s = spouts[(n % 2) * 3 + [0, 2, 1, 0, 1, 2][Math.floor(n / 2) % 6]]; wet.drops.push([s.x, s.z, wet.t + 0.95]); if (wet.drops.length > 4) wet.drops.shift(); W.foes.shoot({ x: s.x, y: Q + 6.1, z: s.z, to: { x: s.x, y: Q + 0.05, z: s.z }, time: 0.95, g: 13.4, R: 1.15, r: 0.45, geo: dropG, mat: dropM, scale: 1, color: '#58C8F2', solid: true }); });

        /* standing brushes that slide from side to side */
        const br = [[-9, 1.35, BLUE, '#BFE4FF', t => Math.sin(t * 1.35) * 1.95], [-14.2, 1.2, CORAL, '#FFE0D8', t => 1.1 + (0.5 + 0.5 * Math.sin(t * 1.5)) * 1.45], [-14.2, 1.2, CORAL, '#FFE0D8', t => -1.1 - (0.5 + 0.5 * Math.sin(t * 1.5)) * 1.45]].map(([z, r, a, b, at], i) => { const g = K.mesh(CS.merge([bristle(4.7, r, a, b), P(CS.spin([[0.24, -0.1], [0.24, 6.8]], 12), WHITE), P(CS.spin([[r * 0.5, 4.7], [r * 0.56, 4.9], [r * 0.3, 5.2]], 20), DUCK)]), X, Q + 0.12, z); return { g, z, r, at, d: i === 2 ? -1 : 1 }; });
        wet.br = br; for (const z of [-9, -14.2]) K.deco(P(CS.put(CS.spin([[0.17, -4], [0.17, 4]], 12), 0, 0, 0, 0, 0, Math.PI / 2), NAVY), X, Q + 6.9, z);
        /* the roller comes down flat, then lifts. Under it, or over it */
        const roll = K.mesh(CS.merge([CS.put(bristle(6, 1.05, DUCK, '#FFF3BF', 2), 3, 0, 0, 0, 0, Math.PI / 2), P(CS.put(CS.spin([[0.22, -3.7], [0.22, 3.7]], 12), 0, 0, 0, 0, 0, Math.PI / 2), WHITE)]), X, Q + 4, -28), ROLL = 3.7; const rollY = t => { const u = t % ROLL; return Q + 1.05 + 3.3 * (u < 1.5 ? 1 : u < 1.95 ? 1 - smooth(1.5, 1.95, u) : u < 3 ? 0 : smooth(3, 3.6, u)); };
        for (const s of [1, -1]) K.deco(CS.merge([P(CS.roundBox(0.34, 6.2, 0.9, 0.14).translate(0, 3, 0), WHITE), P(CS.roundBox(0.4, 5, 0.3, 0.1).translate(0, 3, 0), NAVY)]), X + s * 3.72, Q, -28);
        wet.rollY = rollY; K.part((dt, t) => {
          wet.t = t; const far = K.away(X, -14) > 60; br.forEach(b => { b.x = X + b.at(t); b.g.visible = !far; b.g.position.x = b.x; b.g.rotation.y += dt * 4.2 * b.d; if (!far && G.player.hurt <= 0 && K.touch(b.x, Q, b.z, b.r * 0.82, 4.4)) { K.knock(G.player.pos.x + (b.x - G.player.pos.x) * 0.3, b.z - 2.6, { v: 12, up: 7 }); G.sfx('huff'); G.fx.puff(G.player.pos.x, G.player.pos.y + 1, G.player.pos.z, { n: 10, v: 3, up: 2, s: 0.3, life: 0.6 }); } });
          const y = rollY(t), p = G.player.pos; roll.visible = !far; roll.position.y = y; roll.rotation.x += dt * 5; if (!far && G.playing() && G.player.hurt <= 0 && Math.abs(p.x - X) < 3.4 && Math.abs(p.z + 28) < 1.1 && p.y < y + 0.8 && p.y + 1.55 > y - 0.85) { K.knock(p.x, p.z < -28.7 ? -27 : -30, { v: 11, up: 7 }); G.sfx('huff'); }
        });
        /* blinds that roll up and down. up(t): time to be open. The first one goes up when the blue brush is on the right, the second when the roller is up */
        const blindG = CS.merge(Array.from({ length: 9 }, (_, i) => P(CS.roundBox(6.7, 0.7, 0.16, 0.07, 1).translate(0, -0.33 - i * 0.655, 0), i % 2 ? WHITE : AQUA))), rollG = CS.merge([P(CS.put(CS.spin([[1, -3.5], [1, 3.5]], 26), 0, 0, 0, 0, 0, Math.PI / 2), AQUA), ...[1, -1].map(s => P(CS.put(CS.spin([[0.02, 0], [1.15, 0.02], [1.15, 0.3], [0.02, 0.32]], 26), s * 3.52 + 0.16, 0, 0, 0, 0, Math.PI / 2), WHITE))]);
        wet.blinds = [[-6, t => Math.sin(t * 1.35) > 0.02], [-25, t => { const u = t % ROLL; return u < 1.05 || u > 3.25; }]].map(([z, up]) => { const m = K.mesh(blindG, X, Q + 6, z), r = K.mesh(rollG, X, Q + 6.05, z), c = hard({ type: 'box', x: X, z, hx: 3.4, hz: 0.3, y0: Q - 1, y1: Q + 6.5, thin: true, brief: true }), b = { z, up, c, k: 1, was: null };
          K.part((dt, t) => { const o = up(t); if (o !== b.was) { if (b.was !== null) K.sfx(o ? 'whoosh' : 'thump', X, z); b.was = o; } b.k = damp(b.k, o ? 0 : 1, o ? 11 : 8, dt); m.scale.y = 0.03 + 0.97 * b.k; const s = 0.56 - 0.26 * b.k; r.scale.set(1, s, s); r.rotation.x = b.k * 9; c.on = !o; m.visible = r.visible = K.away(X, z) < 100; }); return b; });
        /* foam to wade through: it gives way, and comes back */
        { const r = CS.rng(9), N = 58, list = Array.from({ length: N }, (_, i) => ({ x: X + ((i % 6) - 2.5) * 1.05 + (r() - 0.5) * 0.5, z: -18.6 - Math.floor(i / 6) * 0.62 - r() * 0.4, s: 0.55 + r() * 0.42, k: 1 })), im = new THREE.InstancedMesh(P(new THREE.IcosahedronGeometry(1, 2), (x, y) => CS.mix('#BFE9F6', WHITE, smooth(-0.7, 0.5, y))), W.mat, N); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; W.root.add(im); let fz = 0;
          const lay = () => { list.forEach((q, i) => im.setMatrixAt(i, CS.matrix(q.x, Q + 0.18 + q.s * 0.36 * q.k, q.z, 0, 0, 0, Math.max(0.001, q.s * q.k)))); im.instanceMatrix.needsUpdate = true; }; lay();
          K.part(dt => { im.visible = K.away(X, -21) < 80; if (K.away(X, -21) > 14) return; const p = G.player.pos; fz -= dt; let hit = false; list.forEach(q => { const near = hyp(p.x - q.x, p.z - q.z) < 1.25 && p.y < Q + 1.6; if (near && q.k > 0.5) hit = true; q.k = near ? damp(q.k, 0.12, 14, dt) : Math.min(1, q.k + dt * 0.45); }); if (hit && fz <= 0) { fz = 0.22; G.sfx('fizzle'); G.fx.puff(p.x, p.y + 0.5, p.z, { n: 7, v: 2.4, up: 2.6, s: 0.26, life: 0.6 }); } lay(); });
          W.zones.push({ x: X, z: -21.4, hx: W2, hz: 3.4, y0: Q - 0.6, y1: Q + 0.8, slow: 0.66, slip: 0.7 }); }
        /* mops */
        const mop = () => { const g = [P(CS.spin([[0.02, 1.2], [0.5, 1.1], [0.62, 0.7], [0.5, 0.5]], 18), NAVY)]; for (let i = 0; i < 13; i++) { const a = i * 2.4, d = Math.sqrt(i / 13) * 0.78; g.push(P(CS.put(new THREE.CapsuleGeometry(0.2, 1.3, 4, 9), Math.cos(a) * d, -0.05, Math.sin(a) * d, Math.sin(a) * 0.32 * d, 0, -Math.cos(a) * 0.32 * d), i % 3 ? WHITE : '#8FD0FF')); } return CS.merge(g); };
        K.pendulum({ x: X, y: Q + 7.2, z: -31.6, len: 5.9, r: 1.05, amp: 0.56, speed: 2.05, yaw: Math.PI / 2, geo: mop() });

        /* out, clean, and dried off */
        const cage = K.cage({ x: X, z: -39, y: Q, r: 1.9, h: 3.4, color: BLUE }), open = K.once('wash', now => cage.open(now));
        K.item('wash', { at: [X, Q + 1.5, -39], place: 'At the end of the ghost wash', locked: () => !cage.isOpen });
        K.part(() => { const p = G.player, q = p.pos, on = Math.abs(q.x - X) < 4.4 && q.y > Q - 1; if (!on || p.sink > 0) { run.on = false; return; } if (!run.on && q.z < Z0 - 0.5 && q.z > 2) { run.on = true; run.hits = 0; } if (p.hurt > run.was + 0.5) run.hits++; run.was = p.hurt;
          if (q.z < Z1 - 0.4 && p.grounded) { if (run.on) { run.on = false; G.fx.puff(q.x, q.y + 0.8, q.z, { n: 16, v: 3, up: 4, s: 0.34, life: 0.9 }); if (!cage.isOpen) { open(); G.toast(run.hits ? 'Clean enough. Help yourself.' : 'Spotless. Not one knock.'); } if (!run.hits && !W.flags.spotless) { W.flags.spotless = 1; G.earn(8, q.x, q.y + 1.5, q.z); G.save(); } } else if (!cage.isOpen) G.tip('wash', 'It opens for whoever comes through the wash.'); } }); }

      /* ================= 3. bubbles: from one to the next, up to the top of the giant spout ================= */
      /* soap bubbles: thin in the middle, bright at the edge, with all the colours in them. aWarn: how close it is to popping */
      const bubbleMat = new THREE.ShaderMaterial({ uniforms: { uTime: CS.uni.uTime }, transparent: true, depthWrite: false,
        vertexShader: `attribute float aWarn; varying vec3 vN, vV; varying float vW, vY;
          void main(){ vec4 p = vec4(position, 1.); vec3 n = normal; vW = aWarn; vY = position.y;
            #ifdef USE_INSTANCING
              p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
            #endif
            vec4 m = modelViewMatrix * p; vV = -m.xyz; vN = normalMatrix * n; gl_Position = projectionMatrix * m; }`,
        fragmentShader: `varying vec3 vN, vV; varying float vW, vY; uniform float uTime;
          void main(){ vec3 n = normalize(vN), v = normalize(vV); float f = clamp(1. - abs(dot(n, v)), 0., 1.);
            vec3 c = .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + f * 1.25 + vY * .16 + uTime * .12)); c = mix(vec3(.60, .88, 1.), c, .42); c = mix(c, vec3(1., .49, .4), vW * .75);
            float s = pow(max(dot(n, normalize(v + vec3(-.5, .8, .3))), 0.), 70.) + .55 * pow(max(dot(n, normalize(v + vec3(.7, -.5, .2))), 0.), 40.);
            gl_FragColor = vec4(mix(c, vec3(1.), s), clamp(mix(.2, 1., pow(f, 1.7)) + s, 0., 1.));
            #include <colorspace_fragment>
          }` });
      const bubbleSet = n => { const g = new THREE.IcosahedronGeometry(1, 5), w = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aWarn', w); const m = new THREE.InstancedMesh(g, bubbleMat, n); m.frustumCulled = false; m.renderOrder = 9; W.root.add(m); for (let i = 0; i < n; i++) m.setMatrixAt(i, CS.matrix(0, -900, 0, 0, 0, 0, 0.0001)); return { m, w }; };
      const burst = (x, y, z, r) => { K.sfx('pop', x, z); G.fx.puff(x, y, z, { n: 14, v: 4.4, up: 2.5, s: 0.16 * r, life: 0.5, c: '#CFF4FF', fall: 12 }); };
      { const CX = -46, CZ = -42, TOP = 24.2, R = 1.5, T = 3.6, GROW = 0.8, LIFE = 4.7, V0 = 2.9, at = a => [CX + Math.cos(a) * 6.2, CZ + Math.sin(a) * 6.2];
        const S = [[Math.PI / 3, Q + 0.32, 0], [Math.PI * 2 / 3, 11, 2], [Math.PI, 16.8, 4]].map(([a, y, t]) => { const [x, z] = at(a); return { x, z, y, t }; }), set = bubbleSet(S.length * 2), list = [];
        /* the spout, with a knob on top to stand on */
        const neck = [[0, -1, 0], [0, 6, 0], [0, 13.4, 0], [0, 16.4, -0.8], [0, 17.5, -3.4], [0, 16.7, -6.2], [0, 14.8, -7.5], [0, 12.6, -7.8]];
        K.deco(CS.merge([tube(neck, 1.75, '#EAF7F6', 60, 30), CS.tone(CS.spin([[3.2, 0], [3.2, 0.5], [3, 0.8], [2.2, 1], [1.95, 1.6], [1.78, 1.7]], 44), '#CFEDEA', WHITE), P(CS.spin([[3.21, 0.12], [3.26, 0.26], [3.21, 0.4]], 44), DUCK), ...[4.2, 11.4].map(y => P(CS.spin([[1.77, y], [2.05, y + 0.14], [2.05, y + 0.6], [1.77, y + 0.74]], 36), BLUE)), P(CS.spin([[1.77, 12.2], [2.12, 12.35], [2.12, 13.1], [1.77, 13.2]], 36).translate(0, 0, -7.8), BLUE),
          P(CS.spin([[0.85, 16.4], [0.7, 17.6], [0.9, 18.3], [2.2, 18.6]], 30).translate(0, 0, -0.6), WHITE), CS.tone(CS.spin([[0.02, 18.4], [2.2, 18.42], [2.75, 18.7], [2.78, 19], [2.62, 19.18], [0.02, 19.2]], 48), CORAL, '#FF9A87'), P(CS.spin([[1.35, 19.2], [1.35, 19.23], [1.9, 19.23], [1.9, 19.2]], 40), WHITE),
          ...[1, -1].flatMap(s => { const c = s > 0 ? CORAL : BLUE; return [P(CS.put(CS.spin([[0.55, 0], [0.55, 3], [0.78, 3.1], [0.78, 3.7], [0.5, 3.9], [0.02, 3.95]], 24), 0, 2.7, 0, 0, 0, -s * Math.PI / 2), WHITE), ...[0, 1, 2, 3].map(k => CS.put(CS.merge([P(CS.spin([[0.22, 0], [0.22, 1.2]], 12), c), ball(0.38, 0, 1.3, 0, c)]), s * 3.45, 2.7, 0, (k * Math.PI) / 2 + 0.4))]; })]), CX, Q, CZ);
        hard({ type: 'cyl', x: CX, z: CZ, r: 1.8, y0: Q - 1, y1: 22, thin: true }); hard({ type: 'cyl', x: CX, z: CZ, r: 2.75, y0: TOP - 0.7, y1: TOP, thin: true, brief: true }); for (const s of [1, -1]) hard({ type: 'box', x: CX + s * 3, z: CZ, hx: 1.2, hz: 0.5, y0: Q - 1, y1: Q + 3.4, thin: true, brief: true });
        K.item('bubbles', { at: [CX, TOP + 1.5, CZ], place: 'On top of the giant spout' });
        /* what it pours into the tub */
        const pour = K.column({ x: CX, z: CZ - 7.8, r: 1.15, y0: 0, y1: 1, color: '#E9FBFF', a: 1.5, speed: -3, flare: 0.86 }); pour.position.y = Q + 12.5; const splash = K.motes({ x: CX, z: CZ - 7.8, r: 1.5, y0: 0, y1: 1.5, n: 16, size: 0.42, speed: 0.9, color: '#EAFBFF' }); K.part(() => { pour.scale.y = -(Q + 12.5 - W.sea); splash.mesh.position.y = W.sea - 0.6; });
        /* the grate you start on, and two blowers on the side of the spout */
        S.forEach((s, i) => {
          if (i) { const d = [CX - s.x, CZ - s.z], l = hyp(...d); K.deco(tube([[d[0] * (1 - 1.5 / l), -1.4, d[1] * (1 - 1.5 / l)], [d[0] * 0.4, -1.5, d[1] * 0.4], [d[0] * 0.09, -1.35, d[1] * 0.09], [0, -0.75, 0]], 0.42, WHITE, 26, 16), s.x, s.y, s.z); }
          K.deco(CS.merge(i ? [CS.tone(CS.spin([[0.02, -1], [0.5, -0.9], [0.8, -0.5], [1.3, -0.16], [1.36, 0], [1.2, 0.06], [1.05, -0.04], [0.02, -0.06]], 36), CS.shade(DUCK, -0.12), DUCK), P(CS.spin([[0.02, -0.03], [1.02, -0.03], [1.02, 0.0]], 30), NAVY)] : [CS.tone(CS.spin([[1.95, -0.4], [1.95, -0.12], [1.78, 0], [1.45, 0], [1.4, -0.08]], 40), CS.shade(DUCK, -0.12), DUCK), P(CS.spin([[0.02, -0.1], [1.42, -0.1]], 36), NAVY), ...[-0.9, -0.45, 0, 0.45, 0.9].map(x => P(CS.roundBox(0.14, 0.1, 2 * Math.sqrt(1.9 - x * x), 0.05, 1).translate(x, -0.04, 0), WHITE))]), s.x, s.y, s.z);
          hard({ type: 'cyl', x: s.x, z: s.z, r: i ? 1.25 : 1.85, y0: s.y - 0.9, y1: s.y, thin: true, brief: i > 0 });
          for (let k = 0; k < 2; k++) { const b = { s, i: i * 2 + k, t: -((s.t + (1 - k) * T) % (T * 2)), sq: 0, sv: 0, dead: true }; b.c = hard({ type: 'cyl', x: s.x, z: s.z, r: 1.3, y0: 0, y1: 0, on: false, thin: true, oneWay: true, brief: true, move: { x: 0, z: 0 }, land(slam) { b.sv = -5; K.sfx('bubble', s.x, s.z); if (slam) b.t = Math.max(b.t, LIFE - 0.05); } }); list.push(b); }
        });
        const wob = (b, t) => { const w = smooth(LIFE - 1.5, LIFE, b.t) * 0.14; return [Math.sin(t * 17 + b.i) * w, Math.cos(t * 14 + b.i) * w]; };
        W.streams = { S, list, T, LIFE, GROW, V0, TOP, at: [CX, CZ] };
        K.part((dt, t) => {
          const far = K.away(CX, CZ) > 100; set.m.visible = !far;
          for (const b of list) {
            b.t += dt; if (b.t >= T * 2) b.t -= T * 2; const s = b.s, c = b.c;
            if (b.t < 0 || b.t > LIFE) { if (!b.dead) { b.dead = true; c.on = false; if (!far) { burst(s.x, c.y1 - R, s.z, R); set.m.setMatrixAt(b.i, CS.matrix(0, -900, 0, 0, 0, 0, 0.0001)); } } continue; }
            if (b.dead) { b.dead = false; b.sq = b.sv = 0; K.sfx('bubble', s.x, s.z); }
            const g = clamp(b.t / GROW), r = R * (1 - Math.pow(1 - g, 2.2)), y = s.y + r + Math.max(0, b.t - GROW) * V0, ride = G.player.on === c && G.player.grounded; b.sv += (-140 * (b.sq + (ride ? 0.08 : 0)) - 9 * b.sv) * dt; b.sq += b.sv * dt; const [wx, wz] = wob(b, t), q = 1 + clamp(b.sq, -0.3, 0.3), x = s.x + wx, z = s.z + wz;
            c.move.x = x - c.x; c.move.z = z - c.z; c.x = x; c.z = z; c.on = r > 0.02; c.r = 0.5 + 0.8 * (r / R); c.y1 = y + r * 0.88 * q; c.y0 = y; if (far) continue;
            const e = 1 / Math.sqrt(q); set.m.setMatrixAt(b.i, CS.matrix(x, y, z, 0, 0, Math.sin(t * 3 + b.i) * 0.05, r * e, r * q, r * e)); set.w.setX(b.i, smooth(LIFE - 1.3, LIFE - 0.1, b.t) * (0.6 + 0.4 * Math.sin(t * 22)));
          }
          if (!far) { set.m.instanceMatrix.needsUpdate = true; set.w.needsUpdate = true; }
        });
        K.mint(S[1].x, S[1].z, 14.5); K.mint(S[1].x, S[1].z, 17.5); K.mint(S[2].x, S[2].z, 20.5); K.mint(S[2].x, S[2].z, 23.5); K.mintRing(CX, CZ, 5.2, 5, Q, 0.3); }

      /* ================= 7. scrub: eight patches of plaque on the mug, the tiles and the floor ================= */
      const GUNK = '#8A55AE', GUNK2 = '#B98BD6', GUNK3 = '#6B3E92';
      /* a grumpy lump: the small ones that hop about, and the pattern for the big one */
      const lump = (() => { const row = (r, y, k) => Array.from({ length: 34 }, (_, i) => { const a = (i / 34) * TAU, q = r * (1 + k * Math.sin(a * 5 + 0.6)); return [Math.cos(a) * q, y, Math.sin(a) * q]; });
        return CS.merge([CS.tone(CS.loft([row(0.92, 0, 0.1), row(1, 0.12, 0.09), row(0.93, 0.36, 0.05), row(0.8, 0.7, 0.02), row(0.6, 1.0, 0.01), row(0.3, 1.18, 0), row(0.06, 1.22, 0)], true, true), GUNK3, GUNK2), ball(0.2, 0.12, 1.28, -0.05, GUNK2), ball(0.12, -0.24, 1.24, 0.05, GUNK2), ...[1, -1].flatMap(s => [ball(0.23, 0.29 * s, 0.76, 0.6, WHITE), ball(0.12, 0.27 * s, 0.75, 0.78, NAVY), P(CS.put(CS.roundBox(0.46, 0.13, 0.2, 0.06, 1), 0.3 * s, 0.99, 0.66, -0.2, 0, 0.34 * s), GUNK3)])]); })();
      const slams = []; W.onSlam = (x, y, z) => { slams.forEach(f => f(x, y, z)); };
      { const MX = 26.5, MZ = -11.5, H = 6.2, AR = 8.9, C = SCRUB, seg = 9, a0 = -1.42, a1 = 0.02;
        K.deco(CS.merge([CS.tone(CS.spin([[3.44, 0], [3.56, 0.14], [3.5, 0.32], [3.3, 5.3], [3.16, 5.86], [2.8, 6.14], [2.5, 6.2], [0.02, 6.2]], 60), '#CFE8EC', WHITE), P(CS.spin([[3.49, 0.86], [3.52, 0.9], [3.49, 1.5], [3.46, 1.54]], 60), BLUE), P(CS.spin([[3.36, 4.3], [3.385, 4.34], [3.37, 4.66], [3.34, 4.7]], 60), DUCK), P(CS.spin([[2.05, 6.2], [2.05, 6.26], [2.45, 6.26], [2.45, 6.2]], 48), '#CFE8EC'), CS.put(tube([[3.2, 1.5, 0], [4.5, 1.4, 0], [5.2, 2.8, 0], [4.5, 4.3, 0], [3.05, 4.3, 0]], 0.42, WHITE, 40, 16), 0, 0, 0, 0, -0.5, 0)]), MX, Q, MZ);
        hard({ type: 'cyl', x: MX, z: MZ, r: 3.42, y0: Q - 1, y1: Q + H, thin: true, brief: true });
        /* a corner of a tiled wall */
        const pt = (a, r) => [C.x + Math.cos(a) * r, C.z + Math.sin(a) * r], cap = []; for (let i = 0; i < seg; i++) { const u = lerp(a0, a1, i / seg), v = lerp(a0, a1, (i + 1) / seg), A = pt(u, AR), B = pt(v, AR), O = pt(u, AR + 0.7), P2 = pt(v, AR + 0.7), l = hyp(B[0] - A[0], B[1] - A[1]), s0 = (i * l) / 6, s1 = ((i + 1) * l) / 6, h = Q + 5; wallT.quad([B[0], Q - 0.3, B[1]], [B[0], h, B[1]], [A[0], h, A[1]], [A[0], Q - 0.3, A[1]], [[s1, 0], [s1, 0.9], [s0, 0.9], [s0, 0]]); wallT.quad([O[0], Q - 0.6, O[1]], [O[0], h, O[1]], [P2[0], h, P2[1]], [P2[0], Q - 0.6, P2[1]], [[s0, 0], [s0, 0.9], [s1, 0.9], [s1, 0]], '#A9D3D6'); const m = pt((u + v) / 2, AR + 0.35); hard({ type: 'box', x: m[0], z: m[1], hx: l / 2 + 0.12, hz: 0.35, yaw: -(u + v) / 2 - Math.PI / 2, y0: Q - 1, y1: h + 0.2, thin: true, brief: true }); }
        for (let i = 0; i <= 14; i++) cap.push([...pt(lerp(a0, a1, i / 14), AR + 0.35)]); K.deco(tube(cap.map(q => [q[0], Q + 5.05, q[1]]), 0.48, WHITE, 60, 14), 0, 0, 0); for (const a of [a0, a1]) { const e = pt(a, AR + 0.35); K.deco(CS.merge([P(CS.spin([[0.5, -0.1], [0.5, 5.05]], 18), WHITE), ball(0.66, 0, 5.2, 0, CORAL)]), e[0], Q, e[1]); }
        K.bouncer({ x: 21.4, z: -8.4, top: Q + 1, h: 1, r: 1.5, up: 7.2, geo: sponge(2.7, 2.7, 1, DUCK).translate(0, 1, 0) });

        /* the patches: [where it is, which way it faces] */
        const on = (a, y) => { const r = 3.5 - (y / 6.2) * 0.24; return [[MX + Math.cos(a) * r, Q + y, MZ + Math.sin(a) * r], [Math.cos(a), 0.05, Math.sin(a)]]; }, tile = (a, y) => [[...pt(a, AR - 0.02)].flatMap((v, i) => (i ? [Q + y, v] : [v])), [-Math.cos(a), 0, -Math.sin(a)]];
        const spots = [[[30.6, Q + 0.03, -3.4], [0, 1, 0]], [[23.2, Q + 0.03, -17], [0, 1, 0]], on(1.75, 1.25), on(-0.75, 1.35), on(4.2, 3.5), tile(-1.0, 1.5), tile(-0.32, 3.4), [[MX, Q + H + 0.06, MZ], [0, 1, 0]]];
        const geo = (() => { const g = [], r = CS.rng(3); g.push(CS.put(new THREE.SphereGeometry(1, 24, 12), 0, 0, 0, 0, 0, 0, 1.12, 0.3, 1.06)); for (let i = 0; i < 9; i++) { const a = i * 0.72 + r() * 0.3, d = 0.86 + r() * 0.42, s = 0.26 + r() * 0.26; g.push(CS.put(new THREE.SphereGeometry(s, 12, 8), Math.cos(a) * d, 0, Math.sin(a) * d, 0, 0, 0, 1, 0.55, 1)); } for (const [x, z, s] of [[0.3, 0.2, 0.3], [-0.34, -0.12, 0.38], [0.1, -0.5, 0.22], [-0.2, 0.52, 0.2]]) g.push(CS.put(new THREE.SphereGeometry(s, 12, 8), x, 0.24, z, 0, 0, 0, 1, 0.6, 1)); return CS.merge(g.map(q => P(q, (x, y) => CS.mix(GUNK3, GUNK2, smooth(-0.05, 0.42, y))))); })();
        const im = new THREE.InstancedMesh(geo, W.mat, 8); im.frustumCulled = false; im.castShadow = true; W.root.add(im); const q = new THREE.Quaternion(), up = V(0, 1, 0), n = V(0, 0, 0), M4 = new THREE.Matrix4(), pos = V(0, 0, 0), sc = V(1, 1, 1);
        const list = spots.map(([p, d], i) => ({ x: p[0], y: p[1], z: p[2], n: d, i, dirty: true, t: 0, k: 1, sq: 0, sv: 0, paid: false })); let extra = 0, shown = false;
        const cage = K.cage({ x: 18.9, z: -13.2, y: Q, r: 1.9, h: 3.4, color: BLUE }), open = K.once('scrub', now => { cage.open(now); list.forEach(p => { p.dirty = false; p.k = 0; }); if (!now) { G.sfx('win'); G.toast('Spotless. For the moment.'); } });
        const left = () => list.filter(p => p.dirty).length, wipe = p => { if (K.flag('scrub') || (!p.dirty && p.k < 0.05)) return; const was = p.dirty; p.dirty = false; p.t = 0; p.k = Math.min(p.k, 0.5); G.sfx('squelch'); G.sfx('fizzle'); G.fx.puff(p.x + p.n[0] * 0.5, p.y + p.n[1] * 0.5, p.z + p.n[2] * 0.5, { n: 14, v: 4, up: 3, s: 0.32, life: 0.6 }); G.fx.puff(p.x, p.y + 0.2, p.z, { n: 6, v: 4, up: 3, s: 0.2, life: 0.5, c: GUNK, fall: 12 }); if (was && !p.paid) { p.paid = true; G.earn(1, p.x, p.y + 1, p.z); } if (!left()) open(); };
        W.scrub = { list, left };
        slams.push((x, y, z) => { list.forEach(p => { if (hyp(p.x - x, p.z - z) < 3.6 && p.y > y - 1 && p.y < y + 2.2) wipe(p); }); });
        K.part((dt, t) => {
          const d = K.away(C.x, C.z), near = d < 80; im.visible = near && !(K.flag('scrub') && list.every(p => p.k < 0.01)); if (!near) return; const P0 = G.player, p0 = P0.pos, dash = P0.dashing() && G.playing(), done = K.flag('scrub');
          for (const p of list) {
            if (dash && hyp(p.x - p0.x, p.z - p0.z) < 1.85 && Math.abs(p.y - p0.y - 0.8) < 1.7) wipe(p);
            if (!p.dirty && !done) { p.t += dt; if (p.t > 26 + extra) { p.dirty = true; extra = Math.min(40, extra + 3); K.sfx('squelch', p.x, p.z); } }
            const want = p.dirty ? 1 : !done && p.t > 21 + extra ? 0.34 : 0; p.k = damp(p.k, want, want > p.k ? 2.2 : 11, dt); const s = Math.max(0.001, p.k * (1 + Math.sin(t * 2.4 + p.i) * 0.03)); n.set(...p.n).normalize(); q.setFromUnitVectors(up, n); im.setMatrixAt(p.i, M4.compose(pos.set(p.x, p.y, p.z), q, sc.set(s, s * (1 + Math.sin(t * 3 + p.i * 2) * 0.08), s)));
          } im.instanceMatrix.needsUpdate = true;
          const l = left(), show = !done && l < 8 && d < 13 && G.player.pos.y > Q - 1; if (show) K.task(l + (l === 1 ? ' patch left' : ' patches left')); else if (shown) K.task(null); shown = show;
        });
        K.item('scrub', { at: [18.9, Q + 1.5, -13.2], place: 'Behind the big mug', locked: () => !cage.isOpen }); K.part(() => { if (!cage.isOpen && hyp(G.player.pos.x - 18.9, G.player.pos.z + 13.2) < 3.4) G.tip('scrub', 'It opens when all eight patches are gone.'); });
        for (const [x, z] of [[24, -2.6], [31.6, -10.2], [27.6, -17.4]]) W.foes.add({ geo: lump, x, z, y: Q, ai: 'hop', r: 0.8, h: 1.2, area: { x: C.x, z: C.z, r: 8.4 }, see: 8, leap: 4, high: 2.2, rest: 1.3, crouch: 0.55, back: 16, mints: 1, color: GUNK }); }

      /* ================= 5. the pipe maze: two valves, six pipes, four places. The way: red to C, blue valve, home, red to B, blue to D ================= */
      { const A = PIPES, B = { x: 69, z: -45, y: 11, r: 3.7, c: CORAL, n: 'B' }, C = { x: 54, z: -64, y: 15, r: 3.7, c: DUCK, n: 'C' }, D = { x: 31, z: -66, y: 21.5, r: 4, c: BLUE, n: 'D' }, R = 1.35, up = 1.4;
        for (const o of [B, C, D]) {
          K.deco(CS.merge([CS.tone(CS.spin([[0.95, -o.y - 9], [0.95, -2.2], [1.3, -1.6], [2.6, -1.1], [o.r - 0.1, -0.7], [o.r, -0.45]], 44), '#A9D9DC', WHITE), CS.tone(CS.spin([[o.r, -0.62], [o.r + 0.24, -0.52], [o.r + 0.3, -0.26], [o.r + 0.18, -0.02], [o.r - 0.1, 0.04], [o.r - 0.4, 0.02]], 48), CS.shade(o.c, -0.12), CS.shade(o.c, 0.1)), P(CS.spin([[0.02, 0.0], [o.r - 0.38, 0.0]], 48), '#F2FBFA'), P(CS.spin([[1.2, 0.012], [1.55, 0.014]], 40), o.c), ...[-o.y + 0.6, -o.y + 1.6].map(y => P(CS.spin([[0.96, y], [1.2, y + 0.12], [1.2, y + 0.42], [0.96, y + 0.54]], 28), o.c))]), o.x, o.y, o.z);
          hard({ type: 'cyl', x: o.x, z: o.z, r: o.r + 0.1, y0: o.y - 0.8, y1: o.y, brief: true }); foams.push(disc({ x: o.x, z: o.z, r: 0.95 }, 18));
        }
        const badge = (o, x, z, y) => { K.deco(CS.merge([P(CS.spin([[0.13, 0], [0.13, 3.4]], 10), NAVY), P(new THREE.CylinderGeometry(1, 1, 0.24, 36).rotateX(Math.PI / 2).translate(0, 4.2, 0), o.c), P(new THREE.TorusGeometry(1, 0.13, 10, 40).translate(0, 4.2, 0), WHITE)]), x, y, z, 0.12); for (const s of [1, -1]) K.text(o.n, { x: x + Math.sin(0.12) * 0.135 * s, y: y + 4.24, z: z + Math.cos(0.12) * 0.135 * s, yaw: 0.12 + (s < 0 ? Math.PI : 0), size: 1.25, color: o.c === DUCK ? NAVY : WHITE }); K.post(x, z, 0.2, 3, y); };
        badge(B, B.x + 2.7, B.z + 1.6, B.y); badge(C, C.x + 1.5, C.z - 2.9, C.y); badge(D, D.x - 2.2, D.z - 2.7, D.y);

        W.flags.red = W.flags.red || 1; W.flags.blue = W.flags.blue || 1; const red = i => () => W.flags.red === i, blue = i => () => W.flags.blue === i, pipes = [];
        /* the pipes come from the kit, but the rings round them are made here, with fewer corners */
        const hoop1 = new THREE.TorusGeometry(R + 0.03, 0.14, 7, 24), pipe = (path, c, tint, open, label) => { const deco = K.deco; K.deco = () => {}; const p = K.pipe({ path, r: R, speed: 20, ring: c, color: tint, label, verb: 'Slide', when: open }); K.deco = deco;
          { const n = Math.max(2, Math.round(p.len / 6)), q = V(0, 0, 0), t = new THREE.Quaternion(); for (let i = 0; i <= n; i++) { p.curve.getPointAt(i / n, q); t.setFromUnitVectors(V(0, 0, 1), p.curve.getTangentAt(i / n)); K.deco(P(hoop1.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(t)), i % n ? WHITE : c), q.x, q.y, q.z); } }
          p.open = open || (() => true); p.tint = CS.color(tint).clone(); p.c = c; p.k = -1; p.pts = Array.from({ length: 81 }, (_, i) => p.curve.getPointAt(i / 80)); pipes.push(p); return p; };
        const r0 = [51, Q + up, -40.4], r1 = [54.6, Q + up + 0.3, -43.4], b0 = [69.4, B.y + up, -47.8], b1 = [68.6, B.y + up + 0.7, -51.6];
        pipe([r0, r1, [59.4, 9.6, -46.4], [63.4, 14.6, -40], [59, 17.4, -34.6], [55.6, 15.6, -39.4], [60.4, 13.4, -43.6], [65.6, B.y + up + 0.2, -44]], CORAL, '#FFC3B8', red(1), 'Slide in. The red pipe goes to B');
        pipe([r0, r1, [57.6, 8.6, -48.6], [60.6, 13, -54], [58, 18, -57.2], [54.6, 17.6, -57.6], [54, C.y + up + 0.3, -60.6]], CORAL, '#FFC3B8', red(2), 'Slide in. The red pipe goes to C');
        pipe([[51.2, C.y + up, -64.8], [47.6, C.y + up, -65.4], [42.8, 14.4, -62], [42.6, 11, -55], [46.6, 8.4, -50], [44.6, Q + up + 0.4, -44]], DUCK, '#FFE9A6', null, 'Slide in. The yellow pipe goes home');
        pipe([b0, b1, [71.4, 12.6, -53.8], [73.4, 11.6, -47], [72.6, 10, -38], [67, 8.4, -30.6], [60, 7, -29.8], [54.6, Q + up + 0.3, -31.6]], BLUE, '#B8DFFF', blue(1), 'Slide in. The blue pipe goes home');
        pipe([b0, b1, [64.4, 14.4, -55.2], [58, 17.2, -52], [50.6, 21, -50.6], [44, 24.4, -54.6], [45.4, 27.4, -61], [51, 27.4, -60], [49, 25, -54.4], [42, 23.6, -58.6], [38.4, 23.4, -64.4], [34.4, D.y + up + 0.2, -65.6]], BLUE, '#B8DFFF', blue(2), 'Slide in. The blue pipe goes to D');
        pipe([[30, D.y + up, -63.2], [30.6, D.y + up - 0.7, -59], [30.6, 19.2, -53.8], [30, 14.8, -48.6], [31, 10.6, -44.4], [34, 7.6, -41.8], [38, Q + up + 0.4, -40.2]], WHITE, '#E8F7FB', null, 'Slide in. This one goes home');
        /* posts to hold them up, where there is only water below */
        for (const [n, ks] of [[0, [0.42, 0.66]], [1, [0.4, 0.62]], [2, [0.3, 0.58]], [3, [0.36, 0.62]], [4, [0.2, 0.34, 0.86]], [5, [0.36, 0.6]]]) for (const k of ks) { const q = pipes[n].curve.getPointAt(k); K.deco(CS.merge([CS.tone(CS.spin([[0.26, -q.y - 9], [0.26, -R - 0.2], [0.5, -R + 0.05]], 14), '#8FC6CC', WHITE), P(CS.spin([[0.5, -R - 0.3], [0.62, -R], [0.5, -R + 0.24]], 18), pipes[n].c)]), q.x, q.y, q.z); foams.push(disc({ x: q.x, z: q.z, r: 0.28 }, 12)); }
        /* beads of water run through whichever pipes are open */
        const PER = 9, beads = new THREE.InstancedMesh(P(new THREE.IcosahedronGeometry(0.3, 2), (x, y) => CS.mix('#29AEEF', '#DDF7FF', smooth(-0.25, 0.25, y))), W.mat, pipes.length * PER); beads.frustumCulled = false; beads.castShadow = false; W.root.add(beads); const grey = CS.color('#B7D2DA'), v = V(0, 0, 0);
        K.part((dt, t) => { const near = K.away(48, -50) < 85; beads.visible = near; if (!near) return; pipes.forEach((p, n) => { const want = p.open() ? 1 : 0; p.k = p.k < 0 ? want : damp(p.k, want, 6, dt); p.mesh.material.opacity = lerp(0.2, 0.5, p.k); p.mesh.material.color.copy(grey).lerp(p.tint, p.k); for (let j = 0; j < PER; j++) { const u = ((t * 9) / p.len + j / PER) % 1, f = u * 80, a = Math.floor(f), s = p.k * Math.min(1, u * 14, (1 - u) * 14); v.copy(p.pts[a]).lerp(p.pts[Math.min(80, a + 1)], f - a); const w = j * 2.4 + t * 1.5; beads.setMatrixAt(n * PER + j, CS.matrix(v.x + Math.cos(w) * 0.5, v.y - 0.45 + Math.sin(w * 1.3) * 0.25, v.z + Math.sin(w) * 0.5, 0, 0, 0, Math.max(0.0001, s * (0.6 + (j % 3) * 0.25)))); } }); beads.instanceMatrix.needsUpdate = true; });

        /* the valves */
        const valve = (x, z, y, yaw, c, flag, name, to) => {
          K.deco(CS.merge([CS.tone(CS.spin([[0.75, -0.05], [0.75, 0.24], [0.5, 0.4], [0.34, 0.5], [0.3, 1.5], [0.44, 1.6], [0.44, 1.95], [0.02, 2.1]], 22), '#CFEDEA', WHITE), P(new THREE.CylinderGeometry(0.17, 0.17, 0.7, 12).rotateX(Math.PI / 2).translate(0, 1.75, 0.35), NAVY)]), x, y, z, yaw); hard({ type: 'cyl', x, z, r: 0.66, y0: y - 1, y1: y + 2.4, thin: true, brief: true });
          const g = K.group(x + Math.sin(yaw) * 0.68, y + 1.75, z + Math.cos(yaw) * 0.68, yaw), s = [P(new THREE.TorusGeometry(0.82, 0.14, 12, 34), c), ball(0.24, 0, 0, 0.05, WHITE)]; for (let k = 0; k < 4; k++) s.push(P(CS.put(CS.spin([[0.08, 0], [0.08, 0.8]], 8), 0, 0, 0, 0, 0, (k * Math.PI) / 2), WHITE), ball(0.18, Math.sin((k * Math.PI) / 2) * 0.82, Math.cos((k * Math.PI) / 2) * 0.82, 0, WHITE)); const m = CS.mesh(CS.merge(s), W.mat); g.add(m); let a = W.flags[flag] === 2 ? Math.PI * 1.25 : 0;
          K.part(dt => { a = damp(a, W.flags[flag] === 2 ? Math.PI * 1.25 : 0, 5, dt); m.rotation.z = -a; });
          return K.use({ x: x + Math.sin(yaw) * 1.4, z: z + Math.cos(yaw) * 1.4, y, r: 2.3, top: 3.4, verb: 'Turn', label: () => 'The ' + name + ' pipe goes to ' + to[W.flags[flag] - 1] + '. Turn it to ' + to[2 - W.flags[flag]], act() { W.flags[flag] = 3 - W.flags[flag]; G.sfx('switch'); G.sfx('creak'); K.sfx('steam', x, z); G.save(); } });
        };
        valve(53.3, -35.4, Q, -Math.PI / 2, CORAL, 'red', 'red', ['B', 'C']); valve(56.6, -64.4, C.y, -Math.PI / 2, BLUE, 'blue', 'blue', ['home', 'D']);
        W.maze = { A, B, C, D, r0, b0, y0: [51.2, -64.8], v1: [51.6, -35.4], v2: [54.9, -64.4] };
        K.item('pipes', { at: [D.x, D.y + 1.5, D.z], place: 'At the end of the pipe maze' }); K.mintRing(B.x, B.z, 2.4, 4, B.y, 0.4); K.mintRing(D.x, D.z, 2.8, 5, D.y); }

      /* ================= 2. high: only at high water. The soap dish sails over, a sponge throws you up to the shelf, and a row of bottles falls into a ramp ================= */
      const ramps = [];
      { const S = 10.4, X = 76, TOP = S + 6.8;
        /* the shelf: a long bath rack, screwed to the wall of the tub. Falling off it puts you back on it, and from there you can always glide home */
        for (let i = 0; i < 48; i++) K.deco(CS.put(slats[i % 2].clone(), 0, 0, 0, 0, 0, 0, 9.6, 1.25, 1), X + 0.4, S, -25.4 + i * 1.08);
        for (const x of [71.5, 80.9]) K.deco(tube([[x, S - 0.22, -26.3], [x, S - 0.22, 0], [x, S - 0.22, 26.3]], 0.36, CORAL, 30, 14), 0, 0, 0); for (const z of [-26.2, 26.2]) K.deco(tube([[71.5, S - 0.22, z], [76, S - 0.22, z], [80.9, S - 0.22, z]], 0.36, CORAL, 8, 14), 0, 0, 0);
        for (const z of [-19, -6.4, 6.4, 19]) K.deco(CS.merge([tube([[8.6, -5.4, 0], [6.4, -4.9, 0], [2.6, -2.6, 0], [0.4, -0.7, 0]], 0.36, WHITE, 26, 14), ball(0.6, 0.3, -0.6, 0, DUCK), P(CS.put(CS.spin([[0.02, 0], [1, 0], [1, 0.3], [0.8, 0.46], [0.02, 0.5]], 24), 9.1, -5.4, 0, 0, 0, Math.PI / 2), DUCK)]), 71.6, S, z);
        hard({ type: 'box', x: X + 0.4, z: 0, hx: 5, hz: 26.3, y0: S - 0.6, y1: S });

        /* the soap dish. It waits at the quay, sails when you stand in it, and comes home by itself */
        const way = new THREE.CatmullRomCurve3([[58.3, 7], [62.2, 1.4], [64.6, -5], [64.4, -12.2]].map(q => V(q[0], 0, q[1])), false, 'centripetal'), L = way.getLength(), at = V(0, 0, 0);
        const dish = (W.dish = { k: 0, v: 0, to: 0, on: 0, idle: 9, ready: true, c: hard({ type: 'cyl', x: 58.3, z: 7, r: 2.85, y0: -1, y1: 0, thin: true, brief: true, move: { x: 0, z: 0 } }) });
        const dishM = K.mesh(CS.merge([CS.tone(CS.spin([[0.02, -0.95], [1.7, -0.95], [2.5, -0.66], [2.95, -0.1], [3.16, 0.36], [3.08, 0.5], [2.94, 0.44], [2.76, 0.03], [0.02, 0]], 52), '#BFE3E8', WHITE), P(new THREE.TorusGeometry(3.02, 0.14, 10, 56).rotateX(Math.PI / 2).translate(0, 0, 0), BLUE), ...[-1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8].map(x => P(CS.roundBox(0.26, 0.1, 2 * Math.sqrt(6.4 - x * x), 0.05, 1).translate(x, 0.0, 0), '#9ED9E6')), P(CS.spin([[0.1, 0], [0.09, 3.2]], 10).translate(0, 0, -2.3), WHITE), ball(0.19, 0, 3.26, -2.3, CORAL), P(CS.loft([[0, 3.05], [0.7, 2.86], [1.45, 2.5]].map(([z, y], i) => { const h = [0.62, 0.4, 0.03][i]; return [[-0.04, y - h, -2.3 + z], [0.04, y - h, -2.3 + z], [0.04, y, -2.3 + z], [-0.04, y, -2.3 + z]]; }), true, true), DUCK)]));
        K.part((dt, t) => {
          const P0 = G.player, on = P0.on === dish.c && P0.grounded, high = W.tide.i === 2 && !W.tide.moving, c = dish.c; if (on) { dish.on += dt; dish.idle = 0; } else { dish.on = 0; dish.idle += dt; if (dish.idle > 0.3) dish.ready = true; if (dish.idle > 6) dish.to = 0; }
          if (!high) { dish.to = 0; if (on && dish.on > 0.4 && dish.k < 0.05) G.tip('dish', 'The soap dish only sails at high water.'); } else if (on && dish.on > 0.45 && dish.ready) { dish.ready = false; dish.to = dish.k < 0.5 ? 1 : 0; G.sfx('bell'); }
          const left = (dish.to - dish.k) * L, v = Math.sign(left) * Math.min(5, Math.sqrt(3.4 * Math.abs(left)) + 0.05); dish.v = Math.abs(left) < 0.02 ? 0 : damp(dish.v, v, 3, dt); dish.k = clamp(dish.k + (dish.v * dt) / L); way.getPointAt(dish.k, at);
          c.move.x = at.x - c.x; c.move.z = at.z - c.z; c.x = at.x; c.z = at.z; const y = W.sea + 0.8 + Math.sin(t * 1.4) * 0.05 - (on ? 0.08 : 0); c.y1 = y; c.y0 = y - 1; dishM.position.set(at.x, y, at.z); dishM.rotation.set(Math.sin(t * 1.1) * 0.02 + dish.v * 0.008, 0, Math.sin(t * 0.9) * 0.02);
        });
        soapAt(67, -18.4, 4.2, 3, 0.3, AQUA); spongeAt(68.8, -23.6, 4, 3.6, 0.1, DUCK, 6.8);
        /* the board at the landing stage */
        K.deco(CS.merge([...[-2.1, 2.1].map(x => P(CS.spin([[0.15, 0], [0.13, 3.9], [0.2, 4], [0.02, 4.2]], 10).translate(x, 0, -0.3), NAVY)), CS.tone(CS.roundBox(5.4, 1.75, 0.24, 0.2).translate(0, 2.9, 0), '#DDF4F6', WHITE), P(CS.roundBox(5.66, 2.0, 0.16, 0.24).translate(0, 2.9, -0.06), BLUE)]), 52.9, Q, 4.9, -0.75);
        for (const [text, y, size, c] of [['Soap dish ferry', 3.27, 0.66, NAVY], ['High water only', 2.5, 0.5, BLUE]]) K.text(text, { x: 52.9 + Math.sin(-0.75) * 0.14, z: 4.9 + Math.cos(-0.75) * 0.14, y: Q + y, yaw: -0.75, size, color: c }); K.post(52.9, 4.9, 0.4, 3, Q);

        /* pump bottles that squirt foam */
        const pump = CS.merge([CS.tone(CS.spin([[0.02, 0], [0.74, 0], [0.86, 0.1], [0.88, 0.3], [0.88, 1.04], [0.78, 1.26], [0.42, 1.4], [0.3, 1.42]], 32), CS.shade(PLUM, -0.12), CS.shade(PLUM, 0.22)), P(CS.spin([[0.885, 0.3], [0.905, 0.33], [0.905, 0.5], [0.885, 0.53]], 32), WHITE), P(CS.spin([[0.3, 1.38], [0.4, 1.42], [0.4, 1.58], [0.3, 1.62], [0.11, 1.62], [0.11, 1.95]], 20), WHITE), P(CS.roundBox(0.46, 0.22, 1, 0.1, 2).translate(0, 2.02, 0.16), CORAL), P(CS.spin([[0.13, -0.16], [0.13, 0.05]], 12).translate(0, 1.96, 0.52), CORAL),
          ...[1, -1].flatMap(s => [ball(0.22, 0.29 * s, 0.98, 0.72, WHITE), ball(0.115, 0.27 * s, 0.97, 0.89, NAVY), P(CS.put(CS.roundBox(0.46, 0.12, 0.2, 0.06, 1), 0.3 * s, 1.2, 0.76, -0.2, 0, 0.32 * s), CS.shade(PLUM, -0.35))])]);
        for (const [x, z] of [[78.2, -14.6], [73.8, -11.6]]) W.foes.add({ geo: pump, ai: 'lob', x, z, y: S, r: 0.88, h: 2, see: 12, seeY: 5, every: 2.8, color: '#BFA8FF', back: 24, mints: 2, area: { x, z, r: 3 }, shot: { R: 1.9, r: 0.5, color: '#3FB8F2', puddle: { r: 1.9, life: 4, slow: 0.5, color: '#C9F0FC' } } });

        /* the bottles, lined up by height. Each one falls when the one before it leans on it; the last one makes the ramp */
        const bottle = (w, h, d, c, c2) => { const R = (y, i) => sq(w / 2 - i, d / 2 - Math.min(i, d * 0.22), y, 0.4, 36), drop = [[0.02, -1], [0.38, -0.93], [0.71, -0.71], [0.93, -0.38], [1, 0], [0.95, 0.34], [0.82, 0.66], [0.62, 0.99], [0.4, 1.32], [0.18, 1.62], [0.02, 1.8]];
          return CS.merge([CS.tone(CS.loft([R(0, 0.16), R(0.12, 0), R(h * 0.7, 0), R(h * 0.77, w * 0.05), R(h * 0.8, w * 0.15)], true, true), CS.shade(c, -0.14), CS.shade(c, 0.1)), CS.tone(CS.loft([R(h * 0.795, w * 0.1), R(h * 0.815, w * 0.07), R(h * 0.975, w * 0.07), R(h, w * 0.11)], true, true), '#D2ECEE', WHITE), ...[1, -1].flatMap(s => [P(CS.roundBox(w * 0.68, h * 0.4, 0.12, 0.06, 1).translate(0, h * 0.4, (s * d) / 2), WHITE), P(CS.put(CS.spin(drop, 24), 0, h * 0.375, s * (d / 2 + 0.05), 0, 0, 0, w * 0.15, w * 0.15, 0.07), c2)])]); };
        const G0 = 24, D = [[2.1, 2.6, 1, CORAL, BLUE], [2.8, 3.9, 1.1, DUCK, CORAL], [3.6, 5.8, 1.25, AQUA, DUCK], [4.4, 8.6, 1.4, BLUE, AQUA], [5.4, 14, 1.5, CORAL, BLUE]].map(([w, h, d, c, c2]) => ({ w, h, d, c, c2, th: 0, t0: 0, hit: false }));
        let z = -8.6; D.forEach((b, i) => { if (i) z += D[i - 1].h * 0.48 + D[i - 1].d / 2 + b.d / 2; b.z = z; b.p = z + b.d / 2; b.mesh = K.mesh(bottle(b.w, b.h, b.d, b.c, b.c2).translate(0, 0, -b.d / 2), X, S, b.p); b.box = hard({ type: 'box', x: X, z, hx: b.w / 2, hz: b.d / 2, y0: S - 0.2, y1: S + b.h, thin: true, brief: true }); });
        /* how far bottle b can lean before its top edge meets the back of the next one, which itself leans by th */
        const lean = (b, n, th) => { const u = Math.sin(th), v = Math.cos(th), bz = n.p - n.d * v, by = n.d * u; let lo = 0, hi = 1.54; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2, cz = b.p + b.h * Math.sin(m), cy = b.h * Math.cos(m); if ((cz - bz) * v - (cy - by) * u < 0) lo = m; else hi = m; } return lo; };
        const last = D[4], zs = last.p + 6.8 * 1.62, END = Math.atan((zs - last.p) / 6.8), fall = (b, t) => (0.85 / b.l) * Math.sinh(b.l * Math.max(0, t)); let T0 = 0; D.forEach((b, i) => { b.l = Math.sqrt((1.5 * G0) / b.h) * 0.62; b.t0 = T0; const m = i < 4 ? lean(b, D[i + 1], 0) : END; T0 += Math.asinh((m * b.l) / 0.85) / b.l; }); const TIME = T0;
        const pose = t => { let next = null; for (let i = 4; i >= 0; i--) { const b = D[i], f = fall(b, t - b.t0); let th = i === 4 ? Math.min(f, END) : Math.min(f, lean(b, next, next.th)); if (i === 4 && f > END) { const q = t - TIME; th = END - Math.abs(Math.sin(q * 9)) * 0.05 * Math.exp(-q * 4); } b.th = th; next = b; b.mesh.rotation.x = th; } };
        /* what you walk on once they lie there */
        const rest = []; pose(99); D.forEach(b => { const u = Math.sin(b.th), v = Math.cos(b.th), z0 = b.p - b.d * v, y0 = S + b.d * u; b.ramp = K.slope({ a: [X, y0, z0], b: [X, y0 + b.h * v, z0 + b.h * u], w: b.w * 0.94, geo: null, h: 1 }); b.ramp.on = false; b.ramp.brief = b.ramp.thin = true; rest.push(b.ramp); }); pose(0);
        let run = -1; const down = K.once('dominoes', quiet => { D.forEach(b => { b.box.on = false; }); if (quiet) { pose(99); rest.forEach(r => { r.on = true; }); } else { run = 0; G.sfx('thump'); } });
        slams.push((x, y, z1) => { if (Math.abs(x - X) < 3.4 && Math.abs(z1 - D[0].z) < 3.4 && Math.abs(y - S) < 1.5) down(); }); W.bottles = { D, X, S, zs, done: () => K.flag('dominoes') && run < 0 };
        K.part(dt => {
          const P0 = G.player, p = P0.pos; if (!K.flag('dominoes')) { const b = D[0]; if (P0.dashing() && G.playing() && Math.abs(p.x - X) < b.w / 2 + 0.75 && Math.abs(p.z - b.z) < 1.5 && Math.abs(p.y - S) < 2) down(); return; }
          if (run < 0) return; run += dt; pose(run);
          D.forEach((b, i) => { if (!b.hit && run > (i < 4 ? D[i + 1].t0 : TIME)) { b.hit = true; K.sfx(i < 3 ? 'thump' : 'thud', X, b.z); G.shake((0.1 + i * 0.14) * K.near(X, b.z, 40)); G.fx.puff(X, S + b.h * Math.cos(b.th), b.p + b.h * Math.sin(b.th), { n: 8 + i * 3, v: 3.5, up: 1.5, s: 0.3, life: 0.6 }); }
            if (b.th > 0.03) { const a = p.z - b.p, h = p.y + 0.8 - S, s = a * Math.sin(b.th) + h * Math.cos(b.th), n = a * Math.cos(b.th) - h * Math.sin(b.th); if (Math.abs(p.x - X) < b.w / 2 + 0.5 && s > 0 && s < b.h && n > -b.d - 0.7 && n < 0.8 && P0.hurt <= 0 && !P0.zip) P0.fling({ x: clamp(X + (p.x < X ? -1 : 1) * (b.w / 2 + 1.4), 72.3, 80), y: S, z: p.z - 0.6 }, 0.5); } });
          if (run > TIME + 1.1) { run = -1; pose(99); rest.forEach(r => { r.on = true; }); G.sfx('unlock'); G.save(); }
        });

        /* four bars of soap, and the aligner on top */
        const CZ = zs + 2.75; [[AQUA, 0.05], [DUCK, -0.06], ['#EAF6F8', 0.04], [BLUE, -0.03]].forEach(([c, yaw], i) => K.deco(soap(6.5 - i * 0.12, 5.6 - i * 0.08, 1.7, c), X, S + 1.7 * (i + 1), CZ, yaw)); hard({ type: 'box', x: X, z: CZ, hx: 3.12, hz: 2.72, y0: S - 0.2, y1: TOP, thin: true, brief: true });
        K.item('high', { at: [X + 0.4, TOP + 1.5, CZ], place: 'On the soap stack, up on the rim shelf' });

        /* the way down: a slide with a jump in it, once round the pole, and off the end onto the quay */
        const HC = { x: 62.5, z: 28.6, r: 6.5 }, pts = [[X - 2.6, TOP + 0.3, CZ], [71.4, TOP + 0.05, CZ], [68.8, 15.8, CZ + 0.2], [66.8, 15.15, CZ + 0.3], [64.6, 15.7, 22.3], [62.2, 14.5, 22.1]], round8 = Array.from({ length: 8 }, (_, i) => { const a = -Math.PI / 2 - ((i + 1) * Math.PI) / 4; return [HC.x + Math.cos(a) * HC.r, 14.4 - (i + 1) * 0.56, HC.z + Math.sin(a) * HC.r]; });
        const run2 = [[59.2, 9.5, 20.9], [57.3, 9.0, 18.6], [56.5, 9.15, 16.4]], curve = new THREE.CatmullRomCurve3([...pts, ...round8, ...run2].map(q => V(...q)), false, 'centripetal'), CL = curve.getLength(), kOf = q => { let best = 0, bd = 1e9; for (let i = 0; i <= 500; i++) { curve.getPointAt(i / 500, at); const d = hyp(at.x - q[0], at.y - q[1], at.z - q[2]); if (d < bd) { bd = d; best = i / 500; } } return best; };
        const chute = (k0, k1) => { const n = Math.round((k1 - k0) * CL / 0.8), R = 1.15, rows = [], M = 26, T = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 0, 0), W0 = 1.75; for (let i = 0; i <= n; i++) { const k = lerp(k0, k1, i / n); curve.getPointAt(k, at); curve.getTangentAt(k, T); side.set(T.z, 0, -T.x).normalize(); up.crossVectors(T, side).normalize(); if (up.y < 0) up.negate(); rows.push(Array.from({ length: M }, (_, j) => { const inn = j < M / 2, u = inn ? j / (M / 2 - 1) : 1 - (j - M / 2) / (M / 2 - 1), a = lerp(-W0, W0, u), r = inn ? R : R + 0.15; return [at.x + side.x * Math.sin(a) * r + up.x * (R - Math.cos(a) * r), at.y - 0.05 + side.y * Math.sin(a) * r + up.y * (R - Math.cos(a) * r), at.z + side.z * Math.sin(a) * r + up.z * (R - Math.cos(a) * r)]; })); } const cc = [CS.color('#BDEBF7'), CS.color(CORAL), CS.color(WHITE)]; let q = 0; return P(CS.loft(rows, true, true), () => { const j = q++ % M, e = j % (M / 2); return cc[e === 0 || e === M / 2 - 1 ? 2 : j < M / 2 ? 0 : 1]; }); };
        const ka = kOf(pts[3]), kb = kOf(pts[5]); K.deco(chute(0, ka + 0.004), 0, 0, 0); K.deco(chute(kb - 0.02, 1), 0, 0, 0);
        /* the pole that holds it, and its arms */
        K.deco(CS.merge([CS.tone(CS.spin([[0.62, -24], [0.62, -1], [0.5, 0], [0.5, 0.2]], 24), '#8FC6CC', WHITE), ball(1, 0, 0.7, 0, DUCK, 3), ...[-1.4, -4.2, -7].map(y => P(CS.spin([[0.6, y], [0.8, y + 0.14], [0.8, y + 0.6], [0.6, y + 0.74]], 24), BLUE))]), HC.x, 16.4, HC.z); foams.push(disc({ x: HC.x, z: HC.z, r: 0.66 }, 18)); hard({ type: 'cyl', x: HC.x, z: HC.z, r: 0.7, y0: -10, y1: 17.6, thin: true, brief: true });
        for (const i of [1, 3, 5, 7]) { const q = round8[i]; K.deco(tube([[HC.x, q[1] - 1.2, HC.z], [lerp(HC.x, q[0], 0.55), q[1] - 0.95, lerp(HC.z, q[2], 0.55)], [q[0], q[1] - 0.22, q[2]]], 0.24, WHITE, 14, 10), 0, 0, 0); } K.deco(tube([[69.2, 15.4, CZ + 0.15], [70.4, 13.4, CZ], [71.6, S - 0.2, CZ]], 0.26, WHITE, 14, 10), 0, 0, 0); K.deco(tube([[56.6, 8.8, 16.9], [55.8, 7.4, 16.6], [54.6, Q - 0.1, 16.2]], 0.26, WHITE, 14, 10), 0, 0, 0); hard({ type: 'cyl', x: 54.7, z: 16.2, r: 0.3, y0: Q - 1, y1: Q + 2.6, thin: true, brief: true });
        K.use({ x: X - 2.5, y: TOP, z: CZ, r: 2, top: 2.4, verb: 'Slide', label: 'Take the slide home', ready: () => !G.player.zip, act() { G.player.ride({ at: (k, out) => curve.getPointAt(clamp(k), out), len: CL, speed: 15, hang: 0, stay: true, out: { x: -6.4, y: 7.5, z: -6.5 }, sound: 'whoosh', end() { G.player.fling({ x: 50.4, y: Q, z: 11.2 }, 0.95); G.sfx('splash'); G.fx.puff(56.4, 9.3, 16.2, { n: 10, v: 4, up: 3, s: 0.24, life: 0.5, c: '#CFF4FF', fall: 12 }); } }); } });
        for (const k of [0.36, 0.44, 0.52, 0.6, 0.68, 0.76]) { curve.getPointAt(k, at); K.mint(at.x, at.z, at.y - 0.1); } K.mintLine([73, S, -22], [73, S, -2], 5); K.mintLine([79.4, S, 0], [79.4, S, 12], 3); W.slide = { x: X - 2.5, z: CZ, pole: HC }; }

      /* ================= 4. the duck: it goes where you lean. Five flags round the harbour, and it swims you to the lighthouse ================= */
      { const HX = () => 28.2 - 2 * W.sea, HZ = 62, R = 2.35, POLE = W.slide.pole, L = LIGHT, PARK = 7.7;
        /* cork lines close the harbour, so the duck stays where the fun is */
        const lines = [[[13.6, 49], [10.4, 34], [9.6, 21.4]], [[11.4, 19.4], [24, 21.6], [36.6, 20.4]], [[55.4, 20.6], [67, 24.2], [79.4, 24]]], corkG = [];
        for (const l of lines) { const c = new THREE.CatmullRomCurve3(l.map(q => V(q[0], 0, q[1]))), n = Math.round(c.getLength() / 1.25), p = V(0, 0, 0); corkG.push(P(new THREE.TubeGeometry(c, 30, 0.07, 6), WHITE)); for (let i = 1; i < n; i++) { c.getPointAt(i / n, p); corkG.push(P(new THREE.SphereGeometry(0.46, 10, 6).scale(1, 0.72, 1).translate(p.x, 0.08, p.z), i % 4 < 2 ? CORAL : WHITE)); } }
        const corks = K.mesh(CS.merge(corkG), 0, W.sea, 0); corks.castShadow = false; surf.push([corks, 0.02]);
        const box = (q, x, z) => Math.abs(x - q.x) < q.w / 2 + 0.35 && Math.abs(z - q.z) < q.d / 2 + 0.35, blocked = (x, z) => x < 9.6 || z < 20.6 || (x > 55 && z < 24.4) || rim(x, z) > 0.972 || box(SOUTH, x, z) || box(EAST, x, z) || hyp(x - L.x, z - L.z) < L.r + 0.35 || hyp(x - POLE.x, z - POLE.z) < 0.95 || (home.isOpen && onWay(x, z)) || K.y(x, z) > W.sea - 0.8;

        /* the way home from the lighthouse on foot: it stays out of the duck's way until all five flags are up */
        const WA = [51, Q, 20.4], WB = [57, Q, 42.4], onWay = (x, z) => { const ux = WB[0] - WA[0], uz = WB[2] - WA[2], k = clamp(((x - WA[0]) * ux + (z - WA[2]) * uz) / (ux * ux + uz * uz)); return hyp(x - WA[0] - ux * k, z - WA[2] - uz * k) < 1.9; };
        const plank = CS.merge([CS.tone(CS.roundBox(3.4, 0.34, 1.06, 0.1, 1).translate(0, -0.17, 0), '#CFE9E6', WHITE), ...[1, -1].flatMap(s => [P(new THREE.CylinderGeometry(0.18, 0.18, 1.2, 7, 1, true).rotateX(Math.PI / 2).translate(1.5 * s, -0.4, 0), CS.shade(DUCK, -0.12)), P(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 7, 1, true).rotateX(Math.PI / 2).translate(1.6 * s, 0.92, 0), DUCK), P(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 7, 1, true).translate(1.6 * s, 0.4, 0), WHITE)])]);
        const home = K.bridge({ a: WA, b: WB, w: 3.2, geo: plank }), homeM = W.root.children[W.root.children.length - 1]; K.part(() => { homeM.visible = home.isOpen && K.away(54, 31) < 110; });

        /* the duck. Its back is the deck, at y = 0 */
        const row = (y, w, l, o) => Array.from({ length: 34 }, (_, i) => { const a = (i / 34) * TAU, u = Math.cos(a), v = Math.sin(a); return [Math.sign(u) * Math.pow(Math.abs(u), 0.86) * w, y + (v < 0 ? Math.pow(-v, 3) * (o || 0) : 0), v * l]; });
        const duckG = CS.merge([CS.tone(CS.loft([row(-1.75, 0.9, 1.4), row(-1.5, 1.75, 2.3, 0.1), row(-0.9, 2.35, 3, 0.3), row(-0.3, 2.5, 3.25, 0.7), row(0.1, 2.38, 3.15, 1.1), row(0.2, 2.2, 2.9, 0.9), row(0.12, 2.02, 2.55, 0.3), row(0, 1.9, 2.2)], true, true), '#F2B51E', '#FFD94F'), P(CS.put(new THREE.SphereGeometry(0.62, 18, 12), 0, 0.75, -3.05, -0.7, 0, 0, 0.8, 1.35, 0.55), '#FFD94F'),
          ...[1, -1].map(s => CS.tone(CS.put(new THREE.SphereGeometry(1, 20, 14), 2.32 * s, -0.42, -0.35, 0.12, 0, 0, 0.42, 0.72, 1.55), '#EBAA14', '#FFD23C')), CS.tone(CS.spin([[1.05, 0], [0.9, 0.5], [0.86, 0.9]], 26).translate(0, -0.1, 2.15), '#F6BE28', '#FFD94F'), CS.tone(new THREE.SphereGeometry(1.34, 30, 22).translate(0, 1.72, 2.3), '#F9C52E', '#FFE06B'),
          P(CS.put(CS.loft([row(-0.12, 0.62, 0.5), row(0, 0.78, 0.66), row(0.14, 0.62, 0.5)], true, true), 0, 1.42, 3.6, 0.1), CORAL), P(CS.put(CS.loft([row(-0.1, 0.5, 0.4), row(0, 0.6, 0.48), row(0.1, 0.46, 0.36)], true, true), 0, 1.2, 3.5, 0.32), '#E85F4B'), ...[1, -1].flatMap(s => [ball(0.27, 0.58 * s, 2.05, 3.32, WHITE), ball(0.17, 0.6 * s, 2.06, 3.48, NAVY), ball(0.06, 0.65 * s, 2.13, 3.63, WHITE)]),
          P(new THREE.TorusGeometry(0.98, 0.16, 10, 32).rotateX(Math.PI / 2 + 0.12).translate(0, 0.52, 2.18), BLUE), ball(0.27, 0, 0.42, 3.24, '#FFE27A'), P(CS.put(CS.roundBox(0.3, 0.06, 0.08, 0.02, 1), 0, 0.36, 3.5), NAVY)]);
        const D = (W.duck = { x: HX(), z: HZ, vx: 0, vz: 0, yaw: 0, y: 0, mode: 'home', left: 0, dive: 0, to: null, lx: 0, lz: 0, on: false, quack: 0, wake: 0, c: hard({ type: 'cyl', x: 0, z: 0, r: 2.15, y0: 0, y1: 0, thin: true, brief: true, move: { x: 0, z: 0 } }), m: K.mesh(duckG) }); D.m.rotation.order = 'YXZ';
        /* it comes up somewhere else, with a splash */
        const pop = (x, z) => { D.to = { x, z }; D.dive = 0.8; D.left = 0; G.sfx('quack'); };

        /* the flags: down at first, and up the mast when the duck comes by */
        const F = [[42, 69], [61, 60], [70.6, 33], [45, 29], [21, 28]].map(([x, z], i) => ({ x, z, i, up: 0 })), got = i => ((W.flags.up5 || 0) >> i) & 1, left = () => F.filter(f => !got(f.i)).length; F.forEach(f => { f.up = got(f.i); });
        const buoyG = CS.merge([CS.tone(CS.spin([[0.02, -0.7], [0.8, -0.6], [1.05, -0.2], [1.1, 0.06], [0.95, 0.3], [0.5, 0.42], [0.2, 0.5], [0.02, 0.52]], 28), CS.shade(CORAL, -0.14), CORAL), P(new THREE.TorusGeometry(1.02, 0.1, 8, 28).rotateX(Math.PI / 2).translate(0, 0.14, 0), WHITE), P(CS.spin([[0.09, 0.4], [0.08, 3.9]], 10), WHITE), ball(0.19, 0, 3.98, 0, DUCK)]), flagG = (() => { const g = []; for (let i = 0; i < 6; i++) { const w = k => 1.7 * k, y = k => 0.52 * (1 - k * 0.8), a = i / 6, b = (i + 1) / 6, r = (k) => { const o = Math.sin(k * 5) * 0.12 * k; return [[w(k), -y(k), o - 0.03], [w(k), y(k), o - 0.03], [w(k), y(k), o + 0.03], [w(k), -y(k), o + 0.03]]; }; g.push(CS.loft([r(a), r(b)], i === 0, i === 5)); } return P(CS.merge(g.map(q => P(q, BLUE))), BLUE); })();
        const buoys = new THREE.InstancedMesh(buoyG, W.mat, 5), flagsM = new THREE.InstancedMesh(flagG, CS.mat({ emissive: BLUE, emissiveIntensity: 0.12 }), 5); for (const m of [buoys, flagsM]) { m.castShadow = true; m.frustumCulled = false; W.root.add(m); }

        /* the lighthouse: a stack of beakers with a night light on top. The lamp comes on when all the flags are up */
        const LX = L.x + 1.7, LZ = L.z + 1.4, band = (y0, y1, r0, r1, c) => P(CS.loft([disc({ x: 0, z: 0, r: r0 }, 32)(0).map(([x, z]) => [x, y0, z]), disc({ x: 0, z: 0, r: r1 }, 32)(0).map(([x, z]) => [x, y1, z])], false, false), c);
        K.deco(CS.merge([CS.tone(CS.spin([[2, 0], [2, 0.3], [1.8, 0.5], [1.62, 0.52]], 34), '#CFEDEA', WHITE), ...[0, 1, 2, 3, 4].map(i => band(0.5 + i * 1.3, 0.5 + (i + 1) * 1.3, 1.6 - i * 0.12, 1.6 - (i + 1) * 0.12, i % 2 ? WHITE : CORAL)), P(CS.spin([[1.0, 6.95], [1.5, 7.05], [1.6, 7.2], [1.5, 7.34], [0.02, 7.34]], 34), WHITE), P(CS.spin([[1.1, 8.95], [1.24, 9.0], [1.1, 9.4], [0.5, 9.95], [0.16, 10.1], [0.14, 10.5], [0.02, 10.6]], 30), BLUE), ...Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU; return P(CS.spin([[0.07, 7.3], [0.07, 9]], 8).translate(Math.cos(a) * 0.98, 0, Math.sin(a) * 0.98), WHITE); }), P(CS.put(CS.roundBox(1, 1.7, 0.3, 0.14, 2), 0, 1.3, 1.5), BLUE), ball(0.09, 0.28, 1.25, 1.68, DUCK), P(CS.put(new THREE.SphereGeometry(0.36, 16, 10), 0, 4.1, 1.24, 0, 0, 0, 1, 1, 0.3), '#8FD6F5')]), LX, Q, LZ, -2.3);
        hard({ type: 'cyl', x: LX, z: LZ, r: 1.7, y0: Q - 1, y1: Q + 7.3, thin: true, brief: true }); const lampM = CS.mat({ emissive: '#FFD98A', emissiveIntensity: 0 }), lamp = K.mesh(P(CS.spin([[0.02, 7.3], [0.4, 7.34], [0.44, 7.7], [0.72, 8.1], [0.68, 8.5], [0.4, 8.8], [0.02, 8.86]], 24), '#FFF1CC'), LX, Q, LZ, 0, lampM); lamp.castShadow = false;
        const cage = K.cage({ x: L.x - 1.7, z: L.z - 1.6, y: Q, r: 1.7, h: 3.2, color: DUCK }), lit = K.once('harbour', now => { cage.open(now); home.open(now); if (!now) { G.sfx('win'); G.toast('All five are up. Hold on tight.'); } }); K.item('duck', { at: [L.x - 1.7, Q + 1.5, L.z - 1.6], place: 'On the lighthouse island', guard: 1, locked: () => !cage.isOpen });
        K.part(() => { if (!cage.isOpen && hyp(G.player.pos.x - L.x, G.player.pos.z - L.z) < 5) G.tip('light', 'It opens when all five flags are up.'); });
        spongeAt(L.x - 4.4, L.z + 7.4, 4, 3.6, 0.5, CORAL, 10.6);

        /* bells that call it */
        const bellAt = (x, z, y, yaw) => { K.deco(CS.merge([CS.tone(CS.spin([[0.5, 0], [0.5, 0.16], [0.2, 0.3], [0.14, 0.5], [0.12, 2.5]], 16), NAVY, '#2B5EA8'), P(tube([[0, 2.45, 0], [0, 2.85, 0.12], [0, 2.9, 0.5], [0, 2.62, 0.72]], 0.09, NAVY, 14, 8), NAVY)]), x, y, z, yaw); K.post(x, z, 0.35, 3, y); const g = K.group(x + Math.sin(yaw) * 0.72, y + 2.6, z + Math.cos(yaw) * 0.72, yaw), m = CS.mesh(CS.merge([P(CS.spin([[0.02, 0], [0.16, -0.02], [0.3, -0.16], [0.36, -0.5], [0.52, -0.76], [0.5, -0.82], [0.3, -0.7], [0.02, -0.66]], 22), '#FFCB45'), ball(0.13, 0, -0.84, 0, CORAL)]), W.mat); g.add(m); let k = 0, t = 0; K.part(dt => { if (k < 0.005) return; t += dt; k = damp(k, 0, 1.8, dt); m.rotation.x = Math.sin(t * 13) * k * 0.8; }); return () => { k = 1; t = 0; }; };
        const ring1 = bellAt(12.4, 54.4, Q, 0.7), ring2 = bellAt(L.x - 3.1, L.z + 2.4, Q, -2.2);
        K.use({ x: 12.4, z: 54.4, y: Q, r: 2.6, top: 3, verb: 'Ring', label: 'Ring for the duck', act() { ring1(); G.sfx('bell'); if (hyp(D.x - HX(), D.z - HZ) > 4) pop(HX(), HZ); else { D.quack = 0.6; } } });
        K.use({ x: L.x - 3.1, z: L.z + 2.4, y: Q, r: 2.4, top: 3, verb: 'Ring', label: 'Ring for the duck', act() { ring2(); G.sfx('bell'); pop(L.x - PARK, L.z + 1); } });

        let shown = false;
        K.part((dt, t) => {
          const P0 = G.player, p = P0.pos, c = D.c, far = K.away(D.x, D.z) > 95; let ride = P0.on === c && P0.grounded && D.dive <= 0; const was = D.on; D.on = ride;
          if (ride && !was && D.mode !== 'swim') { if (D.mode === 'home') G.sfx('quack'); D.mode = 'free'; G.tip('duck', 'Lean the way you want to go. Dash to hurry it along.'); }
          /* where the rider stands is where it goes */
          let ax = 0, az = 0; D.lx = D.lz = 0; if (ride) { D.left = 0; let ox = p.x - D.x, oz = p.z - D.z; const l = hyp(ox, oz), m = 1.45; if (l > m) { ox *= m / l; oz *= m / l; } const back = Math.exp(-3.2 * dt); p.x = D.x + ox * back; p.z = D.z + oz * back; D.lx = ox / m; D.lz = oz / m; if (D.mode === 'free') { const q = P0.dashing() ? 30 : 12.5; ax = D.lx * q; az = D.lz * q; } } else if (D.mode === 'free') { D.left += dt; if (D.left > 12 && hyp(p.x - D.x, p.z - D.z) > 9) pop(HX(), HZ); }
          if (D.mode === 'swim') { const dx = D.to2.x - D.x, dz = D.to2.z - D.z, d = hyp(dx, dz); if (d < 0.5 || (D.swim -= dt) < 0) { D.mode = 'free'; D.left = 0; } else { const v = Math.min(9, 1.2 + d * 1.6); ax = ((dx / d) * v - D.vx) * 3; az = ((dz / d) * v - D.vz) * 3; } }
          if (D.mode === 'home') { ax = (HX() - D.x) * 6 - D.vx * 4; az = (HZ - D.z) * 6 - D.vz * 4; }
          const drag = Math.exp(-(ride || D.mode !== 'free' ? 0.95 : 2.4) * dt); D.vx = (D.vx + ax * dt) * drag; D.vz = (D.vz + az * dt) * drag; let sp = hyp(D.vx, D.vz); if (sp > 12) { D.vx *= 12 / sp; D.vz *= 12 / sp; sp = 12; }
          let nx = D.x + D.vx * dt, nz = D.z + D.vz * dt;
          /* it bumps softly off the quays, the corks and the wall */
          if (D.dive <= 0 && D.mode !== 'home') { if (blocked(nx, nz) && blocked(D.x, D.z)) pop(HX(), HZ); let bx = 0, bz = 0, n = 0; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, u = Math.cos(a), v = Math.sin(a); if (blocked(nx + u * R, nz + v * R)) { bx -= u; bz -= v; n++; } } if (n && n < 16) { const l = hyp(bx, bz) || 1; bx /= l; bz /= l; const into = D.vx * bx + D.vz * bz; if (into < 0) { D.vx -= bx * into * 1.5; D.vz -= bz * into * 1.5; if (into < -3 && !far) { G.sfx('squelch'); if (D.quack <= 0) D.quack = 0.01; } } nx += bx * 2.4 * dt * Math.min(n, 4); nz += bz * 2.4 * dt * Math.min(n, 4); } }
          /* gone under, and up again somewhere else */
          let sink = 0; if (D.dive > 0) { const d0 = D.dive; D.dive -= dt; if (d0 > 0.4 && D.dive <= 0.4) { G.fx.splash(D.x, D.z, W.sea, 26); nx = D.to.x; nz = D.to.z; D.vx = D.vz = 0; D.mode = hyp(nx - HX(), nz - HZ) < 2 ? 'home' : 'free'; D.left = 0; } if (D.dive <= 0) { K.sfx('splash', nx, nz); G.fx.splash(nx, nz, W.sea, 26); K.sfx('quack', nx, nz); } sink = Math.sin(clamp(D.dive / 0.8) * Math.PI) * 4.6; }
          D.quack -= dt; if (D.quack > -dt && D.quack <= 0) K.sfx('quack', D.x, D.z);
          c.on = D.dive <= 0; c.move.x = nx - c.x; c.move.z = nz - c.z; if (D.dive > 0) c.move.x = c.move.z = 0; c.x = D.x = nx; c.z = D.z = nz; const y = W.sea + 1.15 + Math.sin(t * 1.5) * 0.07 - (ride ? 0.1 : 0) - sink; D.y = c.y1 = y; c.y0 = y - 1.6;
          const face = D.mode === 'home' ? Math.PI / 2 : sp > 0.7 ? Math.atan2(D.vx, D.vz) : D.yaw; D.yaw = CS.dampAng(D.yaw, face, 3.4, dt); D.m.visible = !far; if (far) return;
          const sn = Math.sin(D.yaw), cs = Math.cos(D.yaw), fore = D.lx * sn + D.lz * cs, side = D.lx * cs - D.lz * sn; D.pitch = damp(D.pitch || 0, fore * 0.07 - sp * 0.006, 5, dt); D.roll = damp(D.roll || 0, -side * 0.1, 5, dt); D.m.position.set(nx, y, nz); D.m.rotation.set(D.pitch + Math.sin(t * 1.3) * 0.02, D.yaw, D.roll + Math.sin(t * 1.1) * 0.03);
          D.wake -= dt * sp; if (D.wake < 0 && sp > 2 && D.dive <= 0) { D.wake = 1.3; G.fx.puff(nx - sn * 3, W.sea + 0.1, nz - cs * 3, { n: 2, v: 1, up: 0.5, s: 0.26, life: 0.8 }); }
        });
        K.part((dt, t) => {
          const near = K.away(48, 46) < 96, P0 = G.player, p = P0.pos; buoys.visible = flagsM.visible = near; lampM.emissiveIntensity = damp(lampM.emissiveIntensity, K.flag('harbour') ? 0.95 + Math.sin(t * 2.2) * 0.25 : 0, 3, dt); if (!near) return; const done = K.flag('harbour');
          for (const f of F) {
            if (!got(f.i) && G.playing() && (hyp(D.x - f.x, D.z - f.z) < 3.9 && D.on || hyp(p.x - f.x, p.z - f.z) < 1.8 && Math.abs(p.y - W.sea) < 3)) { W.flags.up5 = (W.flags.up5 || 0) | (1 << f.i); const l = left(); G.sfx('ping'); G.sfx('collect', 5 - l); G.pulse(f.x, W.sea + 2, f.z, 0.3); G.earn(1, f.x, W.sea + 3, f.z); G.save(); if (!l) { lit(); D.mode = 'swim'; D.swim = 14; const dx = D.x - L.x, dz = D.z - L.z, d = hyp(dx, dz) || 1; D.to2 = dx < 0 && dz < 4 ? { x: L.x - PARK, z: L.z + 1 } : { x: L.x + (dx / d) * PARK, z: L.z + (dz / d) * PARK }; D.quack = 0.5; } }
            f.up = damp(f.up, got(f.i), 5, dt); const y = W.sea + Math.sin(t * 1.3 + f.i * 2) * 0.1, a = Math.sin(t * 0.9 + f.i) * 0.05, b = Math.sin(t * 1.1 + f.i * 3) * 0.05; buoys.setMatrixAt(f.i, CS.matrix(f.x, y, f.z, a, 0, b)); flagsM.setMatrixAt(f.i, CS.matrix(f.x, y + 1.15 + f.up * 2.2, f.z, a, Math.sin(t * 1.2 + f.i) * 0.35 * f.up + 0.6, b - (1 - f.up) * 1.15, 0.55 + f.up * 0.45));
          } buoys.instanceMatrix.needsUpdate = flagsM.instanceMatrix.needsUpdate = true;
          const l = left(), show = !done && (D.on || (l < 5 && hyp(p.x - 48, p.z - 46) < 45 && p.y < Q - 1)); if (show) K.task(l + (l === 1 ? ' flag to go' : ' flags to go')); else if (shown) K.task(null); shown = show;
        }); W.harbour = { F, got, left, L, HX, HZ }; }

      /* ================= the wash basin, the bath mat that rolls down from it, and the Big Clog ================= */
      { const BX = BASIN.x, BZ = BASIN.z, Y = BASIN.y, GAP = Math.PI / 2, notch = a => smooth(0.29, 0.2, Math.abs(CS.angDiff(a, GAP))), N = 96, turnRow = (r, y) => Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU, h = y > Y ? lerp(y, Y, notch(a)) : y; return [Math.cos(a) * r, h, Math.sin(a) * r]; }), sheetOf = (prof, c) => P(CS.loft(prof.map(q => turnRow(...q)), false, false), c);
        K.deco(P(CS.loft([[5.6, -24], [5.6, 3.4], [6.3, 4.9], [9.6, 6.8], [14.8, 8.3], [17.8, 10.2], [18.8, 12.4], [19.1, 13.5], [18.7, 14.1], [18, 14.2], [17.3, 13.8], [16.8, 12.8], [16.2, 11.4], [15.7, 10.5], [15.1, 10.06], [14.4, 10], [8, 9.98], [3.95, 9.96]].map(q => turnRow(...q)), false, false), (x, y) => (y > 9.9 && y < 10.3 ? CS.color('#BFE5E3') : CS.mix('#A9DDE2', WHITE, smooth(-2, 9.6, y)))), BX, 0, BZ); foams.push(disc({ x: BX, z: BZ, r: 5.6 }, 40));
        K.deco(CS.merge([sheetOf([[18.62, 11.6], [18.98, 12.7]], BLUE), P(new THREE.RingGeometry(11, 11.6, 90).rotateX(-Math.PI / 2).translate(0, Y + 0.02, 0), '#9BE5DB'), P(new THREE.RingGeometry(6.9, 7.2, 80).rotateX(-Math.PI / 2).translate(0, Y + 0.02, 0), '#8FD0FF'), P(CS.loft([disc({ x: 0, z: 0, r: 3.4 }, 40)(0).map(([x, z]) => [x, Y - 0.02, z]), disc({ x: 0, z: 0, r: 3.4 }, 40)(0).map(([x, z]) => [x, Y - 1.8, z])], false, false), '#7FA9BD'), P(new THREE.CircleGeometry(3.4, 40).rotateX(-Math.PI / 2).translate(0, Y - 1.8, 0), '#0B2C57'),
          CS.tone(new THREE.TorusGeometry(3.7, 0.36, 12, 60).rotateX(Math.PI / 2).scale(1, 0.5, 1).translate(0, Y, 0), '#F2B632', '#FFE08A'), ...[0, 1, 2].map(i => P(CS.put(CS.roundBox(7, 0.16, 0.42, 0.08, 1), 0, Y - 0.1, 0, 0, (i * Math.PI) / 3), '#FFD25E')), P(new THREE.CylinderGeometry(0.9, 0.9, 0.2, 24).translate(0, Y - 0.09, 0), '#FFD25E')]), BX, 0, BZ);
        hard({ type: 'cyl', x: BX, z: BZ, r: 15.4, y0: 6, y1: Y, thin: true, brief: true }); hard({ type: 'box', x: BX, z: BZ + 16.9, hx: 3.1, hz: 2.3, y0: 6, y1: Y, thin: true, brief: true }); K.ring({ x: BX, z: BZ, r0: 15.4, r1: 18.3, y0: 7, y1: 13.7, gap: [GAP, 0.205], thin: true }).brief = true;
        /* the spout of the basin and its two handles */
        const behind = [], shy = (geo, a, ...at) => { const m = K.mesh(geo, ...at); behind.push([m, a]); }; K.part(() => { const c = G.cam.cam.position, a = Math.atan2(c.z - BZ, c.x - BX), o = W.boss && W.boss.on; for (const [m, q] of behind) m.visible = !o || Math.abs(CS.angDiff(a, q)) > 0.74; });
        shy(CS.merge([tube([[0, 13, 0], [0, 19, 0], [0, 22.4, 1.2], [0, 23.6, 4.4], [0, 22.6, 7.2], [0, 20.2, 8]], 1.5, '#F1FAF9', 50, 26), P(CS.spin([[1.52, 14.2], [2.4, 14.3], [2.4, 14.9], [1.52, 15.4]], 32), BLUE), P(CS.spin([[1.5, 19.6], [1.84, 19.7], [1.84, 20.5], [1.5, 20.6]], 30).translate(0, 0, 8), CORAL)]), -Math.PI / 2, BX, 0, BZ - 18.2);
        for (const s of [1, -1]) { const a = -Math.PI / 2 + s * 0.66, c = s > 0 ? BLUE : CORAL; shy(CS.merge([CS.tone(CS.spin([[1.3, 0], [1.2, 0.4], [0.7, 0.7], [0.6, 1.9], [0.95, 2.1], [0.95, 2.8], [0.02, 3.1]], 26), '#CFEDEA', WHITE), ball(0.5, 0, 3.05, 0, c), ...[0, 1, 2, 3].map(i => CS.put(CS.merge([P(CS.spin([[0.36, 0], [0.3, 1.7]], 14), WHITE), ball(0.52, 0, 1.8, 0, c)]), 0, 2.45, 0, 0, (i * Math.PI) / 2 + 0.5, Math.PI / 2))]), a, BX + Math.cos(a) * 18.2, 13.9, BZ + Math.sin(a) * 18.2, s * 0.4); }

        /* the bath mat: rolled up at the edge, and down it comes */
        const A = [0, Q + 0.03, -29.3], E = [0, Y + 0.05, -41.05], ML = hyp(E[2] - A[2], E[1] - A[1]), tilt = Math.atan2(E[1] - A[1], A[2] - E[2]), RIBS = 44, rib = (i, c) => CS.put(CS.tone(CS.roundBox(5.5, 0.42, (ML / RIBS) * 1.16, 0.17, 1), CS.shade(c, -0.12), c), 0, lerp(E[1], A[1], (i + 0.5) / RIBS) - 0.13, lerp(E[2], A[2], (i + 0.5) / RIBS), tilt, 0, 0);
        const matG = CS.merge(Array.from({ length: RIBS }, (_, i) => rib(i, i % 8 < 4 ? '#FF8B78' : '#FFF6EC'))), per = matG.index.count / RIBS, mat = K.mesh(matG); mat.frustumCulled = false; matG.setDrawRange(0, 0);
        const roll = K.mesh(CS.merge([...Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * TAU; return P(CS.roundBox(5.5, 0.62, 0.5, 0.2, 1).rotateX(-a).translate(0, Math.cos(a) * 1.12, -Math.sin(a) * 1.12), i % 4 < 2 ? '#FF8B78' : '#FFF6EC'); }), P(new THREE.CylinderGeometry(1.14, 1.14, 5.3, 28).rotateZ(Math.PI / 2), '#FFD9CF'), ...[1, -1].flatMap(s => [0.95, 0.55, 0.22].map((r, i) => P(new THREE.TorusGeometry(r, 0.1, 8, 26).rotateY(Math.PI / 2).translate(s * 2.68, 0, 0), i % 2 ? '#FFF6EC' : '#FF8B78')))]), E[0], E[1] + 1.32, E[2] - 0.6); K.deco(CS.merge(Array.from({ length: 8 }, (_, i) => CS.put(CS.tone(CS.roundBox(5.5, 0.34, 0.38, 0.14, 2), CS.shade((i + 4) % 8 < 4 ? '#FF8B78' : '#FFF6EC', -0.12), (i + 4) % 8 < 4 ? '#FF8B78' : '#FFF6EC'), 0, E[1] - 0.12, E[2] - 0.05 - i * 0.33))));
        const slope = K.slope({ a: [A[0], A[1], A[2] + 0.5], b: E, w: 5.4, geo: null, thin: true }); slope.on = false; slope.brief = true; let un = -1, gate = false; const putMat = k => { matG.setDrawRange(0, Math.floor(k * RIBS + 0.001) * per); const s = lerp(1, 0.2, k); roll.visible = k < 0.999; roll.scale.set(1, s, s); roll.position.set(0, lerp(E[1], A[1], k) + 1.32 * s, lerp(E[2] - 0.6, A[2], k)); roll.rotation.x = k * 26; };
        K.way({ need: 5, open(now) { gate = true; if (now) { putMat(1); slope.on = true; } else un = 0; }, eye: [14, 15, -14], look: [0, 8, -38], goal: [0, Y, BZ + 14], text: 'The bath mat has rolled down. The Big Clog is at the top.' });
        K.part(() => { const p = G.player.pos; if (!gate && p.z < -25.6 && p.z > -31 && Math.abs(p.x) < 5 && p.y > Q - 0.5) G.tip('mat', 'The bath mat is still rolled up. Five aligners will bring it down.'); });
        K.part(dt => { if (un < 0) return; const was = un; un += dt / 1.7; const k = ease.inOut(clamp(un)); putMat(k); if (Math.floor(was * 9) !== Math.floor(un * 9)) K.sfx('thump', 0, -36); if (un >= 1) { un = -1; slope.on = true; K.sfx('thud', 0, -30); G.fx.puff(0, Q + 0.2, -28.6, { n: 16, v: 4, up: 1, s: 0.3, life: 0.6 }); } });

        /* three wheels, each with a nozzle that points at the middle */
        const JET = new THREE.ShaderMaterial({ uniforms: { uTime: CS.uni.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.); vV = -m.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * m; }',
          fragmentShader: `varying vec2 vUv; varying vec3 vN, vV; uniform float uTime; void main(){ float f = abs(dot(normalize(vN), normalize(vV))), y = vUv.x * 9. - uTime * 7.; float s = sin(vUv.y * 18.85 + sin(y * .8) * 1.3) * .5 + .5, b = sin(y * 2.3 + vUv.y * 12.57) * .5 + .5; vec3 c = mix(vec3(.16, .68, .96), vec3(1.), smoothstep(.45, .9, s * .5 + b * .5)); gl_FragColor = vec4(c, mix(.95, .62, f));
            #include <colorspace_fragment>
          }` });
        const ST = [-1.24, 0.854, 2.949].map((a, i) => {
          const c = [CORAL, DUCK, BLUE][i], x = BX + Math.cos(a) * 9.2, z = BZ + Math.sin(a) * 9.2, yaw = Math.atan2(BX - x, BZ - z), u = Math.sin(yaw), v = Math.cos(yaw);
          K.deco(CS.merge([CS.tone(CS.spin([[1.15, 0], [1.1, 0.24], [0.72, 0.44], [0.6, 0.6], [0.6, 2.3], [0.8, 2.42], [0.8, 2.9], [0.5, 3.2], [0.02, 3.3]], 26), CS.shade(c, -0.14), CS.shade(c, 0.12)), P(CS.spin([[0.61, 0.9], [0.7, 0.96], [0.7, 1.16], [0.61, 1.22]], 26), WHITE), tube([[0, 2.6, 0], [0, 2.85, 0.9], [0, 3.25, 1.7]], 0.36, WHITE, 18, 18), P(CS.put(CS.spin([[0.36, 0], [0.56, 0.1], [0.62, 0.55], [0.36, 0.5]], 20), 0, 3.2, 1.62, Math.PI / 2 - 0.42), c)]), x, Y, z, yaw); hard({ type: 'cyl', x, z, r: 0.95, y0: Y - 1, y1: Y + 3.2, thin: true, brief: true });
          const g = K.group(x - u * 0.74, Y + 1.5, z - v * 0.74, yaw + Math.PI), s = [P(new THREE.TorusGeometry(0.86, 0.15, 12, 36), WHITE), ball(0.28, 0, 0, 0.08, c)]; for (let k = 0; k < 4; k++) { const q = (k * Math.PI) / 2; s.push(P(CS.put(CS.spin([[0.09, 0], [0.09, 0.84]], 8), 0, 0, 0, 0, 0, q), WHITE), ball(0.22, Math.sin(q) * 0.86, Math.cos(q) * 0.86, 0, c)); } const wheel = CS.mesh(CS.merge(s), W.mat); g.add(wheel);
          const gunk = CS.mesh(CS.merge([0, 1, 2, 3, 4].map(k => CS.tone(CS.put(new THREE.SphereGeometry(0.62 - (k % 3) * 0.12, 14, 10), Math.sin(k * 1.4) * 0.5 * (k ? 1 : 0), Math.cos(k * 1.4) * 0.55 * (k ? 1 : 0), 0.1, 0, 0, 0, 1, 1, 0.45), GUNK3, GUNK2))), W.mat); gunk.scale.setScalar(0.001); g.add(gunk);
          const at = (d, y) => V(x + u * d, y, z + v * d), curve = new THREE.CatmullRomCurve3([at(1.75, Y + 3.3), at(3.2, Y + 4.5), at(5, Y + 4.7), at(6.7, Y + 3.2)], false, 'centripetal'), geo = new THREE.TubeGeometry(curve, 30, 0.46, 14), jet = new THREE.Mesh(geo, JET); jet.visible = false; jet.renderOrder = 8; jet.frustumCulled = false; W.root.add(jet); const all = geo.index.count, step = 14 * 6;
          const o = { i, a, x, z, sx: x - u * 2.1, sz: z - v * 2.1, on: false, busy: false, turn: 0, k: 0, gunk: 0, tick: 0,
            shut(dirty) { if (o.on && dirty) { o.gunk = 1; K.sfx('squelch', x, z); } o.on = o.busy = false; o.turn = 0; },
            step(dt, live) { const p = G.player.pos; if (o.busy) { const near = live && hyp(p.x - o.sx, p.z - o.sz) < 2.9 && G.player.hurt <= 0; o.turn += near ? dt / 0.85 : -dt * 1.6; o.tick -= dt; if (near && o.tick < 0) { o.tick = 0.17; G.sfx('creak'); } if (o.turn >= 1) { o.turn = 1; o.on = true; o.busy = false; o.gunk = 0; G.sfx('pour'); G.sfx('press'); G.pulse(x, Y, z, 0.35); } else if (o.turn <= 0) { o.turn = 0; o.busy = false; } }
              wheel.rotation.z = damp(wheel.rotation.z, -o.turn * 7.4, 9, dt); o.k = o.on ? Math.min(1, o.k + dt * 3.4) : Math.max(0, o.k - dt * 5); jet.visible = o.k > 0.02; if (jet.visible) { const n = Math.max(1, Math.round((all / step) * o.k)); geo.setDrawRange(0, n * step); if (o.k > 0.95 && Math.random() < dt * 9) { const q = curve.getPointAt(1); G.fx.puff(q.x, q.y, q.z, { n: 2, v: 3, up: 2, s: 0.24, life: 0.45, c: '#CFF4FF', fall: 12 }); } } gunk.scale.setScalar(Math.max(0.001, damp(gunk.scale.x, o.gunk, 8, dt))); } };
          K.use({ x: o.sx, z: o.sz, y: Y, r: 2.4, top: 3.5, verb: 'Turn', label: 'Turn on the water', fight: true, ready: () => W.boss.on && !o.on && !o.busy && b.s !== 'held', act() { o.busy = true; o.turn = 0.05; } }); return o;
        });

        /* ---------- the Big Clog: a heap of bath jelly with everything in it that ever got lost ---------- */
        const jelly = m => { const old = m.onBeforeCompile; m.onBeforeCompile = sh => { if (old) old.call(m, sh); sh.uniforms.uWob = wob; sh.uniforms.uWt = CS.uni.uTime; sh.vertexShader = 'uniform float uWob, uWt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float a = atan(position.z, position.x), h = position.y; transformed.xz *= 1. + uWob * (sin(a * 3. + uWt * 3.1 + h * 1.3) + .6 * sin(a * 5. - uWt * 4.3 + h * 2.1)); transformed.y += uWob * 1.6 * sin(uWt * 3.7 + position.x * 1.1 + position.z * .9) * smoothstep(0., 2., h); }'); }; m.customProgramCacheKey = () => 'clog' + m.type; return m; }, wob = { value: 0.03 };
        const heapG = (() => { const row = (r, y, k) => Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * TAU, q = r * (1 + k * (Math.sin(a * 5 + 0.7) + 0.5 * Math.sin(a * 8 + y))); return [Math.cos(a) * q, y, Math.sin(a) * q]; }), g = [CS.loft([row(3.9, -0.3, 0.05), row(4.35, 0.2, 0.06), row(4.3, 0.8, 0.055), row(3.95, 1.7, 0.04), row(3.55, 2.7, 0.03), row(3.05, 3.6, 0.025), row(2.35, 4.4, 0.02), row(1.45, 5, 0.02), row(0.5, 5.3, 0.01), row(0.05, 5.36, 0)], false, true)], r = CS.rng(8);
          for (let i = 0; i < 10; i++) { const a = 0.2 + i * 0.63, s = 0.95 + r() * 0.55; if (Math.abs(CS.angDiff(a, Math.PI / 2)) < 0.4) continue; g.push(CS.put(new THREE.SphereGeometry(s, 20, 14), Math.cos(a) * 3.7, 0.35 + r() * 0.4, Math.sin(a) * 3.7, 0, 0, 0, 1, 0.8, 1)); } for (const [x, y, z, s] of [[0.5, 5.3, -0.3, 0.85], [-0.7, 5.0, 0.2, 0.7], [0.1, 5.9, -0.2, 0.42], [2.5, 3.6, -0.9, 0.8], [-2.6, 3.2, -0.6, 0.9], [-1.6, 4.4, -0.9, 0.7], [1.7, 4.5, -1.2, 0.62]]) g.push(CS.put(new THREE.SphereGeometry(s, 20, 14), x, y, z)); return CS.merge(g.map(q => P(q, (x, y, z) => CS.mix(CS.mix(GUNK3, GUNK, smooth(-0.2, 2.4, y)), GUNK2, smooth(2.2, 5.8, y))))); })();
        const clog = K.group(BX, Y, BZ), skin1 = CS.mesh(heapG, jelly(CS.mat({ emissive: '#5B2E84', emissiveIntensity: 0.1 }))), skin2 = new THREE.Mesh(heapG, jelly(new THREE.MeshPhongMaterial({ color: '#E3C8F7', transparent: true, opacity: 0.2, shininess: 70, specular: '#FFFFFF', depthWrite: false }))); skin2.scale.setScalar(1.025); skin2.renderOrder = 4; clog.add(skin1, skin2);
        const lid = [1, -1].map(s => { const g = new THREE.Group(); g.position.set(1.12 * s, 3.35, 2.72); const w = CS.mesh(P(new THREE.SphereGeometry(0.86, 26, 18).scale(1, 1, 0.62), WHITE), W.mat), q = CS.mesh(CS.merge([P(new THREE.SphereGeometry(0.42, 20, 14).scale(1, 1, 0.5), NAVY), ball(0.12, 0.13, 0.16, 0.2, WHITE)]), W.mat); q.position.z = 0.46; g.add(w, q); clog.add(g); const brow = CS.mesh(CS.tone(CS.roundBox(1.9, 0.56, 0.75, 0.26, 3), GUNK3, '#7D4AA3'), W.mat); brow.position.set(1.08 * s, 4.18, 2.72); clog.add(brow); return { g, q, brow, s }; });
        const mouth = CS.mesh(P(new THREE.SphereGeometry(1, 24, 16), '#3B1D57'), W.mat); mouth.position.set(0, 1.95, 3.7); mouth.castShadow = false; clog.add(mouth); const snore = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), glassy('#D3F4FF', 0.42)); snore.position.set(0.75, 2.5, 4.1); snore.renderOrder = 9; clog.add(snore);
        const comb = CS.merge([P(CS.roundBox(2.5, 0.5, 0.2, 0.09, 2).translate(0, 0.35, 0), DUCK), ...Array.from({ length: 10 }, (_, i) => P(CS.roundBox(0.13, 0.85, 0.15, 0.05, 1).translate(-1.1 + i * 0.244, -0.2, 0), '#FFE07A'))]), ringG = CS.merge(Array.from({ length: 8 }, (_, i) => P(new THREE.TorusGeometry(0.85, 0.27, 12, 8, TAU / 8).rotateZ((i / 8) * TAU), i % 2 ? WHITE : CORAL)));
        const toys = [[comb, [2.9, 3.1, 1.75], [0.5, 0.9, 0.7], [8.4, -4.6, 0.4], 0.2, Math.PI / 2], [soap(1.9, 1.25, 0.6, '#FF9FB2'), [-2.7, 3.9, 1.0], [0.5, -0.6, 0.6], [-8, -5.4, 0.8], 0.62, 0], [ringG, [-3.3, 1.7, 2.0], [0.2, -1.0, 0], [-4.2, 9, 0], 0.3, Math.PI / 2], [brush(AQUA).scale(0.34, 0.34, 0.34).translate(0, -0.6, 0), [0.6, 5.2, -0.7], [-0.35, 0, -0.3], [-8.6, 5.6, 0.4], 0.32, Math.PI / 2]].map(([g, at, rot, rest, h, flat]) => { const m = K.mesh(g); m.rotation.order = 'YXZ'; return { m, at, rot, rest, h, flat, u: 0, from: null }; });
        const fly = (q, u, yaw) => { const s = 1 - Math.pow(1 - u, 2); if (!q.from) q.from = q.m.position.clone(); q.m.position.set(lerp(q.from.x, BX + q.rest[0], s), lerp(q.from.y, Y + q.h, u) + Math.sin(u * Math.PI) * 5, lerp(q.from.z, BZ + q.rest[1], s)); q.m.rotation.set(lerp(q.rot[0], q.flat, u) + (1 - u) * 6, lerp(yaw, q.rest[2], u), 0); };
        const whirl = (() => { const c = CS.canvas(512, 512), g = c.getContext('2d'); g.translate(256, 256); g.lineCap = 'round'; for (let k = 0; k < 6; k++) for (const [w, col] of [[20, 'rgba(120,214,246,.5)'], [7, 'rgba(255,255,255,.85)']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 60; i++) { const r = 62 + i * 3.05, a = (k / 6) * TAU + i * 0.055; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); } const m = new THREE.Mesh(new THREE.CircleGeometry(14.6, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: CS.texture(c), transparent: true, opacity: 0, depthWrite: false })); m.position.set(BX, Y + 0.05, BZ); m.renderOrder = 2; W.root.add(m); return m; })();
        const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 80).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: CS.color('#0A7FE0'), transparent: true, opacity: 0.8, depthWrite: false })); m.position.set(BX, Y + 0.07, BZ); m.renderOrder = 3; m.visible = false; W.root.add(m); return m; }), ripple = () => rings.forEach((m, i) => { const w = b.waves[b.waves.length - 1 - i], r = w === undefined || !W.boss.on ? 99 : 0.6 + (b.clock - w) * 8.6; m.visible = r < 15.2; if (m.visible) { m.scale.set(r, 1, r); m.material.opacity = 0.85 * smooth(15.2, 12, r); } });
        const core = hard({ type: 'cyl', x: BX, z: BZ, r: 3.7, y0: Y - 1, y1: Y + 4.4, thin: true, brief: true });

        const SIZE = [1, 0.92, 0.84], b = { x: BX, y: Y, z: BZ, h: 4, gone: 0, s: 'sleep', act: '', t: 0, seq: 0, hold: 0, yaw: 0, size: 1, sq: 0, sv: 0, gape: 0, wake: 0, spin: 0, whirl: 0, later: [], waves: [], shots: [], over: false,
          /* one of its own gobs, sent back */
          onReturn() { if (!W.boss.on) return; G.sfx('squelch'); G.sfx('huff'); b.sv = -9; if (b.s !== 'held') { b.s = 'dizzy'; b.t = 2; } G.tip('bat', 'Straight back in its face. It needs a moment.'); } };
        W.clog = { b, ST, x: BX, z: BZ, y: Y, r: BASIN.r };
        const P1 = () => G.player.pos, on = () => ST.filter(o => o.on).length, blobs = () => W.foes.list.filter(f => f.boss && f.gone <= 0), clear = () => W.foes.list.filter(f => f.boss).forEach(f => W.foes.remove(f)), inside = (x, z) => { const d = hyp(x - BX, z - BZ), k = d > 13.4 ? 13.4 / d : d < 5.4 ? 5.4 / (d || 1) : 1; return [BX + (x - BX) * k, BZ + (z - BZ) * k]; };
        const spit = (to, o) => { const T = o.T || 1.05, s = b.size; b.shots.push({ x: to[0], z: to[1], t: b.clock + T, R: o.R || 1.9 }); if (b.shots.length > 8) b.shots.shift(); W.foes.shoot(Object.assign({ from: b, x: BX + Math.sin(b.yaw) * 3.6 * s, y: Y + 2.4 * s, z: BZ + Math.cos(b.yaw) * 3.6 * s, to: { x: to[0], y: Y, z: to[1] }, time: T, R: 1.9, r: 0.6, color: '#A566CC', puddle: { r: 1.8, life: 3.2, slow: 0.55, color: GUNK2 } }, o)); };
        const aim = (lead, off) => { const p = P1(), v = G.player.vel, x = p.x + clamp(v.x, -9, 9) * lead, z = p.z + clamp(v.z, -9, 9) * lead, a = Math.atan2(z - BZ, x - BX) + off, d = hyp(x - BX, z - BZ); return inside(BX + Math.cos(a) * d, BZ + Math.sin(a) * d); };
        const wave = () => { b.waves.push(b.clock); if (b.waves.length > 4) b.waves.shift(); W.foes.wave({ x: BX, y: Y, z: BZ, R: 15.4, v: 8.6, h: 0.95, color: '#2AA9EE' }); G.sfx('slam'); G.sfx('splash'); G.shake(0.4); b.sv = -7; G.fx.puff(BX, Y + 0.3, BZ, { n: 18, v: 9, up: 3, s: 0.3, life: 0.5, c: '#CFF4FF', fall: 14 }); };
        const PLAN = [['spit', 'spit', 'slap'], ['spit2', 'gob', 'slap', 'spit2', 'gob', 'slap'], ['spit3', 'pull', 'slap2', 'gob', 'spit3', 'pull', 'gob', 'slap2']], WIND = { spit: 0.45, spit2: 0.5, spit3: 0.55, slap: 0.8, slap2: 0.8, gob: 0.7, pull: 0.75 };
        const blob = a => W.foes.add({ geo: lump, ai: 'hop', x: BX + Math.cos(a) * 8, z: BZ + Math.sin(a) * 8, y: Y, r: 0.8, h: 1.2, area: { x: BX, z: BZ, r: 13.2 }, see: 40, seeY: 4, leap: 4.4, high: 2.2, rest: 1.5, crouch: 0.6, back: 0, s: 0, grace: 1.2, mints: 1, color: GUNK, boss: true });
        const strike = B => { if (b.s !== 'held' || !B.hit()) return; ST.forEach(o => o.shut()); G.fx.puff(BX, Y + 3, BZ, { n: 30, v: 9, up: 6, s: 0.42, life: 0.9, c: GUNK2, fall: 14 }); G.sfx('splat'); if (!B.on) return; b.s = 'back'; b.t = 1.3; b.sv = 8; b.seq = 0; for (let i = 0; i < B.phase; i++) blob(1.2 + i * 2.6); if (B.phase === 1) G.tip('clog1', 'It can shut a wheel now. Dash into a big gob to send it back.'); };
        slams.push((x, y, z) => { if (W.boss.on && hyp(x - BX, z - BZ) < 7.4) strike(W.boss); });

        /* how it looks, every frame */
        const pose = (dt, t, B) => {
          const held = b.s === 'held', awake = b.wake, p = P1(), want = SIZE[Math.min(2, B.phase)] * (held ? 0.66 : 1); b.size = damp(b.size, want, held ? 5 : 6, dt); b.sv += (-150 * (b.sq - b.goal) - 11 * b.sv) * dt; b.sq = clamp(b.sq + b.sv * dt, -0.45, 0.6);
          wob.value = damp(wob.value, held ? 0.055 : b.s === 'wind' ? 0.05 : 0.026, 6, dt); const br = Math.sin(t * (awake ? 2.6 : 1.4)) * 0.03, sy = b.size * (1 + b.sq + br), sx = b.size * (1 - b.sq * 0.42 - br * 0.5); clog.scale.set(sx, sy, sx); clog.rotation.y = b.yaw; clog.position.set(BX + (held ? Math.sin(t * 47) * 0.07 : 0), Y + (b.drop || 0), BZ);
          const cs = Math.cos(b.yaw), sn = Math.sin(b.yaw), dx = p.x - BX, dz = p.z - BZ, lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, dd = hyp(dx, dz) || 1, dizzy = b.s === 'dizzy' || held; for (const e of lid) { const op = lerp(0.1, held ? 0.34 : 1, awake) * (Math.sin(t * 0.9 + 1) > 0.985 && awake > 0.9 ? 0.15 : 1); e.g.scale.set(1, damp(e.g.scale.y, op, 14, dt), 1); e.q.position.x = dizzy ? Math.cos(t * 11 + e.s) * 0.26 : damp(e.q.position.x, clamp(lx / dd, -1, 1) * 0.36, 8, dt); e.q.position.y = dizzy ? Math.sin(t * 11 + e.s) * 0.26 : damp(e.q.position.y, awake > 0.5 ? clamp((p.y - Y - 1.5) * 0.08, -0.22, 0.25) - (lz > 0 ? 0.08 : 0) : 0, 8, dt); e.brow.rotation.z = damp(e.brow.rotation.z, awake < 0.5 ? -0.12 * e.s : held ? -0.42 * e.s : 0.36 * e.s, 9, dt); e.brow.position.y = damp(e.brow.position.y, awake < 0.5 ? 3.95 : held ? 4.4 : 4.08, 9, dt); }
          b.gape = damp(b.gape, b.s === 'wind' && b.act !== 'slap' && b.act !== 'slap2' ? 1 : held ? 0.55 : 0, 12, dt); mouth.scale.set(0.85 + b.gape * 0.35, 0.16 + b.gape * 0.62, 0.4); const sn2 = awake < 0.4 && !b.over ? 0.32 + 0.3 * Math.sin(t * 1.4 - 1) : 0; snore.visible = sn2 > 0.03; snore.scale.setScalar(Math.max(0.01, sn2)); core.r = 3.75 * b.size; core.y1 = Y + 4.5 * sy; core.on = !b.over;
          if (!b.over) for (const [i, q] of toys.entries()) { if (i < B.phase) { if (q.u < 1) { q.u = Math.min(1, q.u + dt / 0.75); fly(q, q.u, b.yaw); if (q.u === 1) K.sfx('thud', BX + q.rest[0], BZ + q.rest[1]); } continue; } const [x, y, z] = q.at, u = x * sx, w = z * sx, o = Math.sin(t * 2.1 + x) * 0.06; q.m.position.set(BX + u * cs + w * sn, Y + y * sy + o, BZ - u * sn + w * cs); q.m.rotation.set(q.rot[0], b.yaw + q.rot[1], q.rot[2] + Math.sin(t * 1.7 + z) * 0.08); }
          whirl.material.opacity = damp(whirl.material.opacity, b.whirl * 0.9, 5, dt); whirl.visible = whirl.material.opacity > 0.01; whirl.rotation.y += dt * (1.2 + b.whirl * 3.4); ripple(); }; b.goal = 0; b.clock = 0;
        const quiet = () => { Object.assign(b, { s: 'sleep', act: '', t: 0, seq: 0, hold: 0, size: 1, sq: 0, sv: 0, goal: 0, wake: 0, whirl: 0, later: [], waves: [], shots: [], drop: 0, over: false, yaw: 0 }); clog.visible = true; toys.forEach(q => { q.u = 0; q.from = null; }); ST.forEach(o => { o.shut(); o.gunk = 0; }); clear(); };
        const lie = q => { q.m.position.set(BX + q.rest[0], Y + q.h, BZ + q.rest[1]); q.m.rotation.set(q.flat, q.rest[2], 0); };

        K.boss({
          name: 'The Big Clog', line: 'Turn on all three jets, then dash into it.', hp: 3, x: BX, z: BZ, y: Y, r: BASIN.r, back: [0, -24, Math.PI, Q], eye: [-3.4, Y + 6.6, BZ + 15], look: [0, Y + 2.9, BZ], prize: [BX, Y, BZ], at: () => b, home: [9.3, BZ - 7.6, -0.85], post: null, pitch: 0.62, time: 4.2, safe: 1.2,
          idle(dt, t, B) { b.wake = damp(b.wake, B.state === 'intro' ? 1 : 0, 4, dt); if (B.state === 'intro' && b.s === 'sleep') { b.s = 'up'; b.sv = 6; G.sfx('yawn'); } b.yaw = CS.dampAng(b.yaw, B.state === 'intro' ? -0.18 : 0, 2, dt); pose(dt, t, B); ST.forEach(o => o.step(dt, false)); },
          start() { b.s = 'rest'; b.t = 1.2; b.wake = 1; b.clock = 0; },
          step(dt, t, B) {
            const p = P1(), n = B.phase, dx = p.x - BX, dz = p.z - BZ, d = hyp(dx, dz) || 1, was = on(); b.clock += dt; b.t -= dt; b.wake = 1; b.goal = 0; b.whirl = 0; ST.forEach(o => o.step(dt, true)); if (b.s !== 'held') b.yaw = CS.dampAng(b.yaw, Math.atan2(dx, dz), 3.2, dt);
            for (let i = b.later.length - 1; i >= 0; i--) if ((b.later[i].t -= dt) <= 0) b.later.splice(i, 1)[0].f();
            const now2 = on(); if (now2 > was && now2 < 3 && b.s !== 'held') { b.sv = -5; G.sfx('huff'); } if (now2 === 3 && b.s !== 'held') { b.s = 'held'; b.hold = 6 - n * 0.6; b.later.length = b.shots.length = b.waves.length = 0; W.foes.clear(); G.sfx('steam'); G.sfx('squelch'); G.shake(0.5); G.tip('clog0', 'It is stuck. Dash into it now.'); }
            for (const o of ST) { const ex = p.x - o.x, ez = p.z - o.z, e = hyp(ex, ez); if (e < 1.75 && G.player.grounded && !o.busy) { const w = G.player.vel, q = -(w.x * ex + w.z * ez) / (e || 1), s = ex * w.z - ez * w.x > 0 ? 1 : -1; if (q > 1) { p.x += (-ez / e) * s * 5 * dt; p.z += (ex / e) * s * 5 * dt; } } }
            if (b.s === 'held') {
              b.hold -= dt; b.goal = -0.12 + Math.sin(t * 30) * 0.03; const reach = 4.1 * b.size + 1.7, over = p.y > Y + 2.4 * b.size && d < 3.6 * b.size + 0.5 && G.player.vel.y < -1; if ((G.player.dashing() && d < reach) || over) { strike(B); if (over) { G.player.vel.y = 12; G.player.jumps = 1; } }
              else if (b.hold <= 0) { let keep = null; ST.forEach(o => { if (!keep || hyp(o.x - p.x, o.z - p.z) > hyp(keep.x - p.x, keep.z - p.z)) keep = o; }); ST.forEach(o => { if (o !== keep) o.shut(true); }); b.s = 'back'; b.t = 1; b.sv = 8; wave(); G.sfx('fizzle'); }
            } else if (b.s === 'back' || b.s === 'dizzy') { if (b.t <= 0) { b.s = 'rest'; b.t = 0.5; } }
            else if (b.s === 'rest') { if (b.t <= 0) { const L = PLAN[Math.min(2, n)]; b.act = L[b.seq++ % L.length]; if (b.act === 'gob' && !now2) b.act = n > 1 ? 'spit3' : 'spit2'; b.s = 'wind'; b.t = WIND[b.act]; if (b.act.startsWith('slap')) G.sfx('windup'); else if (b.act === 'pull') G.sfx('whoosh'); else G.sfx('babble'); } }
            else if (b.s === 'wind') {
              b.goal = b.act.startsWith('slap') ? 0.34 : b.act === 'pull' ? -0.16 : 0.12; if (b.act === 'pull') b.whirl = 0.6;
              if (b.t <= 0) { const a = b.act; b.s = 'rest'; b.t = [1.25, 1, 0.8][Math.min(2, n)]; b.sv = -5;
                if (a.startsWith('spit')) { G.sfx('spit'); const k = +a[4] || 1; for (let i = 0; i < k; i++) spit(aim(0.42, k === 1 ? 0 : (i - (k - 1) / 2) * 0.5), { T: 1.05 + i * 0.12 }); }
                else if (a.startsWith('slap')) { wave(); if (a === 'slap2') b.later.push({ t: 0.95, f: wave }); b.t += 0.35; }
                else if (a === 'gob') { const o = ST.filter(q => q.on).sort((q, w) => hyp(q.x - p.x, q.z - p.z) - hyp(w.x - p.x, w.z - p.z))[0]; if (o) { G.sfx('spit'); spit([o.sx, o.sz], { T: 1.5, r: 0.95, R: 2.1, color: '#7C3FA8', land: s => { if (!s.back && b.s !== 'held') o.shut(true); } }); } b.t += 0.5; }
                else { b.s = 'pull'; b.t = 2.1; }
              }
            } else if (b.s === 'pull') { b.whirl = 1; b.goal = -0.1; if (G.player.hurt <= 0.6 && d < 14.4) { const v = 5.4 * smooth(0, 0.4, 2.1 - b.t) * (G.player.grounded ? 1 : 0.6); p.x -= (dx / d) * v * dt - (-dz / d) * 1.6 * dt; p.z -= (dz / d) * v * dt - (dx / d) * 1.6 * dt; } if (b.t <= 0) { b.s = 'rest'; b.t = 0.7; } }
            if (b.s !== 'held' && b.s !== 'back' && K.touch(BX, Y, BZ, 4.05 * b.size, 4.2 * b.size)) { if (G.player.dashing()) { G.tip('clogx', 'Too much jelly. It needs all three jets.'); G.sfx('boing'); b.sv = -8; const k = 6.9; G.player.fling({ x: BX + (dx / d) * k, y: Y, z: BZ + (dz / d) * k }, 0.55); } else K.knock(BX, BZ, { v: 12, up: 7 }); }
            pose(dt, t, B);
          },
          reset() { quiet(); },
          down(k, dt, B) {
            if (k >= 1) { b.over = true; clog.visible = false; core.on = false; b.whirl = 0; b.wake = 0; ST.forEach(o => { o.on = false; o.k = 0; o.step(0.016, false); }); toys.forEach(lie); if (dt === 0) { whirl.material.opacity = 0; whirl.visible = false; } clear(); return; }
            const t = G.clock, e = k * k; b.over = true; b.whirl = 1; b.spin += dt * (3 + 20 * k); ST.forEach(o => { o.on = k < 0.72; o.gunk = 0; o.step(dt, false); }); b.drop = -5.6 * e; b.size = lerp(SIZE[2] * 0.7, 0.24, e); b.yaw += dt * (3 + 20 * k); wob.value = 0.06; clog.scale.set(b.size, b.size * (1 + 0.5 * e), b.size); clog.rotation.y = b.yaw; clog.position.set(BX, Y + b.drop, BZ); clog.visible = k < 0.9; core.on = false; ripple(); for (const q of lid) { q.g.scale.y = 1; q.q.position.x = Math.cos(t * 13 + q.s) * 0.3; q.q.position.y = Math.sin(t * 13 + q.s) * 0.3; q.brow.rotation.z = -0.4 * q.s; } mouth.scale.set(0.8, 0.8, 0.4);
            toys.forEach((q, i) => { if (q.u >= 1) return; const u = clamp((k - i * 0.08) / 0.3); if (u > 0) fly(q, u, b.yaw); });
            if ((b.gurgle = (b.gurgle || 0) - dt) < 0) { b.gurgle = 0.34 - k * 0.16; G.sfx(k > 0.8 ? 'pour' : 'bubble'); G.fx.puff(BX, Y + 1.5 * (1 - k), BZ, { n: 8, v: 5, up: 4, s: 0.26, life: 0.5, c: k % 0.1 < 0.05 ? GUNK2 : '#CFF4FF', fall: 14 }); } pose2(dt);
          }
        });
        const pose2 = dt => { whirl.material.opacity = damp(whirl.material.opacity, 0.95, 5, dt); whirl.visible = true; whirl.rotation.y += dt * 7; }; K.part(dt => { if (b.over && W.boss.state !== 'down' && whirl.visible) { whirl.material.opacity = damp(whirl.material.opacity, 0, 1.6, dt); whirl.rotation.y += dt * 2; whirl.visible = whirl.material.opacity > 0.01; } }); }

      /* ================= who gets in the way ================= */
      const crab = (() => { const g = [CS.tone(new THREE.SphereGeometry(1, 26, 16, 0, TAU, 0, Math.PI * 0.56).scale(1.12, 0.86, 0.92).translate(0, 0.42, 0), '#E9583F', '#FF8A72'), CS.tone(new THREE.SphereGeometry(1, 22, 10, 0, TAU, Math.PI * 0.5, Math.PI * 0.5).scale(1, 0.42, 0.82).translate(0, 0.44, 0), '#FFD9C9', WHITE), P(CS.spin([[1.02, 0.3], [1.16, 0.4], [1.02, 0.52]], 28).scale(1.04, 1, 0.86), WHITE)];
        for (const [x, y, z, r] of [[0, 1.27, -0.1, 0.2], [0.55, 1.08, 0.1, 0.15], [-0.55, 1.08, 0.1, 0.15], [0.3, 1.05, -0.55, 0.14], [-0.3, 1.05, -0.55, 0.14]]) g.push(P(new THREE.SphereGeometry(r, 10, 8).scale(1, 0.5, 1).translate(x, y, z), WHITE));
        for (const s of [1, -1]) { for (let i = 0; i < 3; i++) g.push(tube([[s * 0.8, 0.35, -0.45 + i * 0.4], [s * 1.35, 0.42, -0.6 + i * 0.5], [s * 1.55, 0.02, -0.7 + i * 0.55]], 0.1, '#E9583F', 8, 7)); g.push(tube([[s * 0.8, 0.5, 0.55], [s * 1.2, 0.62, 0.95], [s * 0.98, 0.72, 1.25]], 0.13, '#FF8A72', 8, 8)); g.push(P(CS.put(new THREE.SphereGeometry(0.42, 16, 10, 0, TAU, 0, Math.PI / 2), s * 0.86, 0.76, 1.42, 0.35, 0, 0, 1, 1, 1.35), CORAL)); g.push(P(CS.put(new THREE.SphereGeometry(0.36, 16, 10, 0, TAU, Math.PI / 2, Math.PI / 2), s * 0.86, 0.66, 1.42, -0.15, 0, 0, 1, 0.8, 1.3), WHITE)); g.push(P(CS.spin([[0.07, 0], [0.06, 0.5]], 8).translate(s * 0.3, 1, 0.62), CORAL)); }
        return CS.merge([...g, ...eyes(0.3, 1.58, 0.66, 0.2)]); })();
      for (const [x, z, r] of [[-45, 60, 8], [-52, 47, 8], [-37, 54, 7]]) bedFoes.push(W.foes.add({ geo: crab, x, z, y: bedLevel(x, z), ai: 'charge', armor: true, r: 1.05, h: 1.35, area: { x, z, r }, see: 9, rush: 13, daze: 2.4, mints: 3, color: CORAL }));
      K.part(() => { if (W.sea > BED - 0.4) bedFoes.forEach(f => { f.gone = Math.max(f.gone, 0.2); }); });
      { /* six more up on the quays and bridges, four kinds. Where they stand: see each one */
        const p0 = G.player, brow = (x, y, z, w, c) => [1, -1].map(s => P(CS.put(CS.roundBox(w, w * 0.28, w * 0.44, w * 0.13, 1), x * s, y, z, -0.15, 0, 0.32 * s), c));
        const oval = (rows, n) => CS.loft(rows.map(([w, h, y, up]) => Array.from({ length: n || 26 }, (_, i) => { const a = (i / (n || 26)) * TAU; return [Math.cos(a) * w, y, Math.sin(a) * h - (up || 0)]; })), true, true).rotateX(Math.PI / 2);

        /* 1. the squeezer: a wet sponge that squeezes itself and sends out a ring of water to jump over. It stays where it is */
        const squeezer = CS.merge([(() => { const g = sponge(2.3, 1.7, 1.25, '#3FA9F5'); return g.translate(0, 1.27, 0); })(), pillow(2.42, 0.42, 1.82, '#0B5FB0', '#1C86E0', 0.3).translate(0, 1.6, 0), ...eyes(0.42, 0.84, 0.84, 0.29), ...brow(0.44, 1.19, 0.94, 0.56, '#0B4E92'), P(CS.spin([[1.55, 0.005], [1.5, 0.05], [0.02, 0.06]], 36).scale(1, 1, 0.82), '#BDEBFA')]);
        for (const [x, z, reach] of [[-42.4, 7.6, 7.6], [4.2, -18.4, 7]]) W.foes.add({ geo: squeezer, ai: 'ring', x, z, y: Q, r: 1.15, h: 1.6, area: { x, z, r: 8.5 }, see: 8.5, every: 2.6, fast: 7.5, reach, wave: BLUE, color: '#8FD0FF', mints: 3, back: 30, keep: 46, yaw: 0.6,
          pose(f, dt) { const k = f.mode === 1 ? smooth(0.8, 0.12, f.wait) : 0; f.obj.scale.y *= 1 - k * 0.45; f.obj.scale.x *= 1 + k * 0.2; f.obj.scale.z *= 1 + k * 0.2; if (k > 0.1 && (f.dr = (f.dr || 0) - dt) < 0) { f.dr = 0.12; const a = Math.random() * TAU; G.fx.puff(f.x + Math.cos(a) * 1.4, f.y + 0.3, f.z + Math.sin(a) * 1.2, { n: 3, v: 2, up: 2.4, s: 0.16, life: 0.4, c: '#8FDDFA', fall: 12 }); } } });

        /* 2. the soap bar: waits at one end of the south bridge, shakes, then shoots along the whole of it. Step aside, hop over it, or dash into it */
        const bar = CS.merge([soap(1.7, 2.5, 0.95, '#B79BFF').translate(0, 1.12, 0), ...eyes(0.36, 0.74, 1.2, 0.25), ...brow(0.38, 1.04, 1.24, 0.46, '#5E3FB5'), heap(Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * TAU; return [Math.cos(a) * 0.92, 0.1, Math.sin(a) * 1.3 - 0.05, 0.27 + (i % 3) * 0.06]; }), '#D9F3FA', WHITE)]);
        const LANE = [25.8, 47], onLane = p => Math.abs(p.x) < 3.4 && p.z > 24 && p.z < 50.4 && p.y > Q - 0.5;
        W.foes.add({ geo: bar, x: 0, z: LANE[0], y: Q, yaw: 0, r: 0.95, h: 1.15, mints: 3, color: '#CDBBFF', back: 30, keep: 70, area: { x: 0, z: 37, r: 14 }, bounce: 0,
          ai(f, dt, c) {
            f.wait -= dt; const end = f.z > 36 ? 1 : 0, dir = end ? -1 : 1, p = p0.pos;
            if (f.mode === 0) { f.want = end ? Math.PI : 0; f.yaw = CS.dampAng(f.yaw, f.want + Math.sin(f.t * 1.4) * 0.35, 4, dt); f.sq = Math.sin(f.t * 2.6) * 0.04; if (f.wait <= 0 && G.playing() && p0.hurt <= 0 && onLane(p) && (p.z - f.z) * dir > 5) { f.mode = 1; f.wait = 0.85; f.lane = clamp(p.x, -1.7, 1.7); K.sfx('huff', f.x, f.z); } }
            else if (f.mode === 1) { f.yaw = CS.dampAng(f.yaw, f.want, 9, dt); f.x = damp(f.x, f.lane, 5, dt); f.sq = -0.1 + Math.sin(f.t * 45) * 0.06; f.shake = 1; if (f.wait <= 0) { f.mode = 2; f.shake = 0; f.go = dir; f.pf = 0; K.sfx('swoop', f.x, f.z); } }
            else if (f.mode === 2) { f.sq = -0.08; f.x += clamp(p.x - f.x, -1, 1) * dt * 0.5; f.z += f.go * 13 * dt; f.pf -= dt; if (f.pf < 0) { f.pf = 0.07; G.fx.puff(f.x, f.y + 0.2, f.z - f.go * 1.3, { n: 3, v: 1.4, up: 1.6, s: 0.26, life: 0.6 }); } const e = f.go > 0 ? LANE[1] : LANE[0]; if ((f.z - e) * f.go >= 0) { f.z = e; f.mode = 3; f.wait = 2.2; f.sq = -0.3; K.sfx('thud', f.x, f.z); } }
            else { f.shake = 0; f.sq = damp(f.sq, 0, 6, dt); f.yaw += dt * 7 * clamp(f.wait / 2.2); if (f.wait <= 0) { f.mode = 0; f.wait = 0.5; } }
            f.y = CS.col.floor(f.x, f.z, Q + 1.2).y;
          },
          onTouch(f, c) { if (f.mode !== 3 && p0.hurt <= 0) p0.bump(c.dx / (c.d || 1), c.dz / (c.d || 1)); } });

        /* 3. the rubber glove: runs about the plaza on its fingers, takes mints and makes off with them round the Big Shower */
        { const Y1 = '#F8C024', finger = (x, z, l) => CS.merge([CS.tone(CS.spin([[0.02, 0], [0.14, 0.02], [0.2, 0.12], [0.215, 0.3], [0.19, l * 0.55], [0.215, l], [0.1, l + 0.1], [0.02, l + 0.12]], 14), Y1, DUCK).translate(x, 0, z)]), g = new THREE.Group();
          const palm = CS.merge([CS.tone(CS.loft([[0.5, 0.3, 0.56], [0.66, 0.4, 0.66], [0.72, 0.44, 0.9], [0.68, 0.42, 1.2], [0.5, 0.38, 1.5], [0.46, 0.4, 1.66], [0.54, 0.48, 2.02]].map(([w, d, y]) => sq(w, d, y, 0.8, 26)), true, false), Y1, DUCK), P(CS.loft([[0.5, 0.44, 2.02], [0.42, 0.36, 1.7], [0.02, 0.02, 1.66]].map(([w, d, y]) => sq(w, d, y, 0.8, 26)), false, true), '#C98F06'), P(CS.put(new THREE.TorusGeometry(0.52, 0.075, 8, 30), 0, 2.03, 0, Math.PI / 2, 0, 0, 1, 0.9, 1), WHITE), P(CS.loft([[0.475, 0.415, 1.6], [0.53, 0.47, 1.68], [0.55, 0.49, 1.76], [0.5, 0.44, 1.84]].map(([w, d, y]) => sq(w, d, y, 0.8, 26)), false, false), CORAL),
            CS.put(CS.tone(new THREE.CapsuleGeometry(0.19, 0.5, 5, 12), Y1, DUCK), 0.82, 1.12, 0.05, 0, 0, -0.85), ...eyes(0.27, 1.08, 0.42, 0.21), ...brow(0.28, 1.36, 0.44, 0.38, '#B07A00')]).translate(0, 0.27, 0);
          const legs = [[finger(-0.57, 0, 0.92), finger(0.19, 0.04, 0.98)], [finger(-0.19, 0.04, 0.98), finger(0.57, 0, 0.92)]].map(l => { const m = CS.mesh(CS.merge(l).translate(0, -0.95, 0), W.mat); m.position.y = 0.95; g.add(m); return m; }); g.add(CS.mesh(palm, W.mat));
          const loot = CS.mesh(CS.merge([[-0.2, 2.42, 0.08, 0.5], [0.22, 2.38, -0.06, -0.4], [0.02, 2.62, 0.02, 0.1]].map(([x, y, z, a]) => P(CS.put(new THREE.TorusGeometry(0.25, 0.11, 8, 18), x, y, z, 0, a, a), (u, v) => CS.mix('#0FBFA0', '#7DF5DE', smooth(2.1, 2.8, v))))), W.mat); loot.visible = false; loot.castShadow = false; g.add(loot);
          W.foes.add({ mesh: g, ai: 'thief', x: -8.6, z: 15.5, y: Q, r: 0.75, h: 2.2, area: { x: 0, z: 12, r: 11.2 }, see: 7.5, speed: 5.4, flee: 7.4, takes: 5, mints: 3, color: DUCK, back: 45, keep: 50, bounce: 0.2, tell: 'A rubber glove has your mints. Chase it and dash.',
            pose(f, dt) { /* a head start, or it would be caught in the same moment it grabs them */ if (f.loot && !loot.visible) f.grace = 0.9; loot.visible = !!f.loot; const v = hyp(f.x - (f.ox || f.x), f.z - (f.oz || f.z)) / Math.max(dt, 0.001); f.ox = f.x; f.oz = f.z; f.st = (f.st || 0) + Math.min(v, 9) * dt * 2.6; const a = Math.sin(f.st) * 0.55 * clamp(v / 2); legs[0].rotation.x = a; legs[1].rotation.x = -a; } }); }

        /* 4. the wind-up fish: swims beside a bridge. A mark shows where it will jump. On the planks it only flops, and that is the time to dash */
        const fish = (() => { const body = oval([[0.05, 0.08, -1.25], [0.2, 0.34, -1.02], [0.44, 0.6, -0.6], [0.6, 0.74, -0.05], [0.62, 0.72, 0.45], [0.5, 0.58, 0.88], [0.28, 0.34, 1.14], [0.05, 0.08, 1.24]]), fin = (list, d, c) => { const s = new THREE.Shape(); s.moveTo(...list[0]); s.quadraticCurveTo(...list[1], ...list[2]); s.quadraticCurveTo(...list[3], ...list[0]); return P(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -d / 2).rotateY(-Math.PI / 2), c); };
          const parts = [P(body, (x, y) => CS.mix('#FFFFFF', CORAL, smooth(-0.3, -0.12, y))), fin([[-0.95, 0], [-1.5, 0.95], [-1.85, 0.8], [-1.5, 0.1]], 0.08, DUCK), fin([[-0.95, 0], [-1.5, -0.95], [-1.85, -0.8], [-1.5, -0.1]], 0.08, DUCK), fin([[0.35, 0.62], [-0.1, 1.35], [-0.62, 1.1], [-0.5, 0.7]], 0.08, DUCK), P(CS.put(new THREE.TorusGeometry(0.2, 0.075, 8, 18), 0, -0.02, 1.2, 0, 0, 0, 1, 0.85, 1), '#FFD9C9')];
          for (const s of [1, -1]) parts.push(ball(0.24, 0.42 * s, 0.24, 0.72, WHITE), ball(0.13, 0.53 * s, 0.26, 0.86, NAVY), CS.put(P(new THREE.SphereGeometry(0.32, 12, 8), DUCK), 0.66 * s, -0.12, 0.05, 0.5, 0.5 * s, -0.5 * s, 0.9, 0.22, 0.6));
          return CS.merge(parts).translate(0, 0.72, 0); })();
        const key = CS.merge([P(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 10).translate(0, 0.25, 0), NAVY), P(new THREE.TorusGeometry(0.2, 0.075, 8, 20).translate(0.2, 0.66, 0), BLUE), P(new THREE.TorusGeometry(0.2, 0.075, 8, 20).translate(-0.2, 0.66, 0), BLUE)]);
        const splash = (x, z) => { G.fx.puff(x, W.sea + 0.2, z, { n: 14, v: 4, up: 6, s: 0.24, life: 0.7, c: '#DDFBFF', fall: 14 }); K.sfx('splash', x, z); };
        for (const [a, b] of [[[46, 3], [46, -26.4]], [[-7.7, -24], [-35.6, -33]]]) {
          const L = hyp(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, g = new THREE.Group(), turnkey = CS.mesh(key, W.mat); g.add(CS.mesh(fish, W.mat), turnkey); turnkey.castShadow = false; turnkey.position.set(0, 1.42, -0.35); turnkey.rotation.x = -0.3;
          const side = (s, k) => [mx + uz * 4.4 * s + ux * k, mz - ux * 4.4 * s + uz * k], /* high enough to clear the planks and the rail at any water level */
            fly = (f, k) => { const hi = Math.max(2.6, 7.6 - (f.a[1] + f.b[1]) / 2), q = clamp(k); f.x = lerp(f.a[0], f.b[0], q); f.z = lerp(f.a[2], f.b[2], q); f.y = lerp(f.a[1], f.b[1], q) + 4 * q * (1 - q) * hi; const e = clamp(k + 0.04), y1 = lerp(f.a[1], f.b[1], e) + 4 * e * (1 - e) * hi, dx = (f.b[0] - f.a[0]) * 0.04, dz = (f.b[2] - f.a[2]) * 0.04; f.tilt = -Math.atan2(y1 - f.y, hyp(dx, dz) + 0.05) * 0.8; };
          const h0 = side(1, 0);
          W.foes.add({ mesh: g, x: h0[0], z: h0[1], y: 0, r: 0.95, h: 1.35, mints: 4, color: CORAL, back: 28, keep: 46, bounce: 0, slam: false, stomp: true, sd: 1, al: 0, tilt: 0, roll: 0, touch: false, area: { x: mx, z: mz, r: 9 },
            ai(f, dt) {
              const p = p0.pos, al = (p.x - mx) * ux + (p.z - mz) * uz, off = Math.abs((p.x - mx) * uz - (p.z - mz) * ux), here = G.playing() && p0.hurt <= 0 && off < 2.6 && Math.abs(al) < 11 && p.y > Q - 0.5 && p.y < Q + 5; f.wait -= dt;
              if (f.mode === 0) { /* in the water, round and round */
                f.touch = false; f.slam = false; const near = Math.abs(al) < 14 && off < 9; f.al = damp(f.al, near ? clamp(al, -5, 5) : Math.sin(f.t * 0.5) * 4, 1.6, dt); const [x, z] = side(f.sd, f.al), a = f.t * 1.7; const ox = f.x, oz = f.z; f.x = x + Math.cos(a) * 1.1; f.z = z + Math.sin(a) * 1.1; f.y = W.sea - 0.95 + Math.sin(f.t * 2.3) * 0.12; if (hyp(f.x - ox, f.z - oz) > 0.001) f.yaw = CS.dampAng(f.yaw, Math.atan2(f.x - ox, f.z - oz), 6, dt); f.tilt = damp(f.tilt, 0, 6, dt); f.roll = damp(f.roll, 0, 6, dt);
                if (f.wait <= 0 && here) { const k = clamp(al + ((p0.vel.x * ux + p0.vel.z * uz) * 0.55), -6.5, 6.5), hop = Math.sin((k / L + 0.5) * Math.PI) * 0.7, t = [mx + ux * k, Q + hop, mz + uz * k]; f.mode = 1; f.wait = 0.55; f.a = [f.x, f.y, f.z]; f.b = t; W.foes.mark(t[0], t[1] + 0.05, t[2], 1.5, 1.4, CORAL); K.sfx('bubble', f.x, f.z); }
              } else if (f.mode === 1) { f.yaw = CS.dampAng(f.yaw, Math.atan2(f.b[0] - f.x, f.b[2] - f.z), 10, dt); f.y = damp(f.y, W.sea - 1.5, 6, dt); if (f.wait <= 0) { f.mode = 2; f.k = 0; f.a = [f.x, f.y, f.z]; splash(f.x, f.z); K.sfx('swoop', f.x, f.z); } }
              else if (f.mode === 2) { f.touch = true; f.slam = true; f.k += dt / 0.85; fly(f, f.k); if (f.k >= 1) { f.mode = 3; f.wait = 2.8; f.grace = 0.75; f.sq = -0.3; f.n = 0; K.sfx('squelch', f.x, f.z); G.fx.puff(f.x, f.y + 0.2, f.z, { n: 10, v: 4, up: 3, s: 0.2, life: 0.5, c: '#DDFBFF', fall: 12 }); G.tip('fish', 'A fish on dry planks. Dash before it flops back in.'); } }
              else if (f.mode === 3) { f.y = f.b[1]; f.tilt = damp(f.tilt, 0, 10, dt); const h = Math.abs(Math.sin(f.t * 7)); f.roll = damp(f.roll, 1.35, 9, dt); f.lift = h * 0.45; f.yaw += dt * 1.6; f.sq = damp(f.sq, 0, 8, dt); if (f.wait <= 0) { f.lift = 0; f.mode = 4; f.k = 0; f.sd *= -1; const [x, z] = side(f.sd, 0); f.a = [f.x, f.y, f.z]; f.b = [x + ux * f.al, W.sea - 1, z + uz * f.al]; f.yaw = Math.atan2(f.b[0] - f.x, f.b[2] - f.z); } }
              else { f.touch = false; f.slam = false; f.roll = damp(f.roll, 0, 8, dt); f.k += dt / 0.8; fly(f, f.k); if (f.k >= 1) { splash(f.x, f.z); f.mode = 0; f.wait = 2.2; } }
            },
            onTouch(f, c) { if (f.mode === 2 && f.k > 0.55 && p0.hurt <= 0) p0.bump(c.dx / (c.d || 1), c.dz / (c.d || 1)); },
            pose(f, dt) { f.obj.rotation.set(0, f.yaw, 0); f.body.rotation.set(f.tilt, 0, f.roll + (f.mode === 3 ? Math.sin(f.t * 14) * 0.2 : 0)); f.body.position.y = f.mode === 3 ? 0.55 : 0; turnkey.rotation.y += dt * (f.mode === 1 ? 22 : 3); } });
        }
      }
      /* ================= who lives here, what they say, and the signs ================= */
      { const lvl = i => W.tide.i === i, found = () => (W.items ? W.items.list.filter(o => o.found).length : 0), F = W.flags;
        const who = (hat, x, z, look, say, hear) => K.person({ hat, x, z, y: Q, yaw: Math.atan2(look[0] - x, look[1] - z), hear, say });
        who('sailor', 4.4, 55.6, [0, 64], [
          [() => found() < 5, 'Low, middle, high. Turn a wheel and the sea does as it is told.'],
          [() => !W.book.piece, 'That will do it. Go north and up the bath mat. Something up there is in a mood.'],
          [() => found() < 7, 'The Clog has gone. The last aligners have not. Try the signs.'],
          [() => true, 'Hear that? A shower with good posture.']]);
        who('straw', -12.2, 55.3, [-8, 62], [
          [() => !has('low') && !lvl(0), 'There is a big glass on the sea bed. Set the water to low and you can walk there.'],
          [() => !has('low'), 'Down the slope and into the big glass. Hit the crabs when they are dizzy, not before.'],
          [() => true, 'It was in a glass? Mine live in their case. Less splashing.']], 7);
        who('bobble', 11.4, 69.2, [10, 60], [
          [() => !has('duck') && !F.up5, 'Stand on the duck and lean. It goes where you do. Five flags, then the lighthouse.'],
          [() => !has('duck'), 'Lost the duck? Ring the bell. It always comes back, and it is never sorry.'],
          [() => true, 'It wants a captain\u2019s hat now. You did this.']], 7);
        who('helmet', -70.4, 13.8, [-64, 11], [
          [() => !has('wash'), 'The belt does the walking. Wait for each brush to swing away, then run.'],
          [() => true, 'Cool water and a soft brush. Your aligners would say the same.']]);
        who('night', -40.8, -28.8, [-37, -33], [
          [() => !has('bubbles'), 'Stand on the grate and a bubble will fetch you. Be on the next one before it pops.'],
          [() => true, 'I once waited all night for a square one.']], 6.5);
        who('chef', 21, -0.9, [17.5, -3], [
          [() => !K.flag('scrub'), 'Eight patches. Dash at them or slam them, and be quick. They grow back.'],
          [() => true, 'A clean mug. I hardly know what to put in it.']]);
        who('cap', 42.8, -29, [46, -27], [
          [() => !has('pipes') && F.blue !== 2, 'You want D. Only the blue pipe goes there, once you turn the blue wheel up at C.'],
          [() => !has('pipes'), 'Blue goes to D now. Send red to B, and blue does the rest.'],
          [() => true, 'In one end, out where you started. I call it a commute.']], 6.5);
        who('sailor', 48.9, 6.6, [44, 9], [
          [() => !has('high') && !lvl(2), 'The soap dish only sails at high water. There is a wheel at the other end of this quay.'],
          [() => !has('high') && !K.flag('dominoes'), 'Step in and stand still. Up on the shelf, dash into the smallest bottle.'],
          [() => true, 'Five bottles, all standing nicely. And then you came along.']]);
        /* people far away are not drawn: they grow in as you come near */
        K.part(() => { if (!W.folk) return; const c = G.camera.position; for (const f of W.folk.list) { const s = smooth(56, 48, hyp(c.x - f.x, c.z - f.z)); f.g.tilt.visible = s > 0.02; if (s > 0.02) f.g.tilt.scale.setScalar(s); } });

        /* signposts like the ones the kit makes, but yellow, never turned so far that you cannot read them, and with every board in one shape and all the words on one picture */
        const SIGNS = [[-4.8, 54.2, [['Sea bed', -50, 60], ['Rubber duck', 30, 62]]], [4.4, 23.2, [['Ghost wash', -67, 12], ['Playground', -25, -9], ['Soap dish', 58, 7], ['Big mug', 25, -9]]], [-4, -17.2, [['Bubbles', -46, -36], ['Pipe maze', 46, -36]]]];
        const N = SIGNS.reduce((a, s) => a + s[2].length, 0), TW = 512, TH = 80, c = CS.canvas(TW, TH * N), g = c.getContext('2d'), pos = [], nor = [], uv = [], idx = []; let row = 0;
        g.fillStyle = DUCK; g.fillRect(0, 0, TW, TH * N); g.font = '600 58px Outfit, system-ui, sans-serif'; g.fillStyle = '#0D1440'; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const [x, z, boards] of SIGNS) {
          K.deco(P(CS.spin([[0.15, 0], [0.12, 3.5], [0.2, 3.55], [0.02, 3.8]], 9), NAVY), x, Q - 0.1, z); hard({ type: 'cyl', x, z, r: 0.25, y0: Q - 1, y1: Q + 3.6, thin: true });
          boards.forEach(([text, tx, tz], i) => {
            const px = Math.min(TW, g.measureText(text).width + 68), w = Math.max(2.6, (px / 75) * 0.7), hh = 0.74, s = new THREE.Shape(), r1 = clamp(Math.atan2(-(tz - z), Math.abs(tx - x)), -0.8, 0.8), ry = tx > x ? r1 : Math.PI - r1, y = Q + 2.95 - i * 0.86, pw = (px / 75) * 0.62, cx = w / 2 - 0.12;
            s.moveTo(-0.5, -hh / 2); s.lineTo(w - 0.3, -hh / 2); s.lineTo(w + 0.15, 0); s.lineTo(w - 0.3, hh / 2); s.lineTo(-0.5, hh / 2);
            K.deco(P(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.07), DUCK), x, y, z, ry);
            g.fillText(text, TW / 2, (row + 0.54) * TH); const u0 = 0.5 - px / 2 / TW, u1 = 0.5 + px / 2 / TW, v1 = 1 - (row * TH + 2) / (TH * N), v0 = 1 - ((row + 1) * TH - 2) / (TH * N), co = Math.cos(ry), si = Math.sin(ry);
            for (const f of [1, -1]) { const b = pos.length / 3; for (const [e, h, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { const lx = cx + (e * f * pw) / 2, lz = 0.08 * f; pos.push(x + lx * co + lz * si, y + h * 0.31, z - lx * si + lz * co); nor.push(si * f, 0, co * f); uv.push(u, v); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
            row++;
          });
        }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
        W.root.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: CS.texture(c) }))); }
      /* ================= toys, soap boxes, mints and dressing ================= */
      const rnd90 = CS.rng(90), wet = (x, y, z, n, c) => G.fx.puff(x, y, z, { n, v: 3.6, up: 6, s: 0.22, life: 0.7, c: c || '#CFF4FF', fall: 14 });
      const near90 = [], small = (m, x, z, d) => { near90.push([m, x, z, d || 70]); return m; }; K.part(() => { for (const [m, x, z, d] of near90) m.visible = K.away(x, z) < d; });
      const over = [];                 // still things that hang over the water: joined into one shape at the end

      /* ---------- the sponges on the play island: each throws you higher than the last ---------- */
      for (const [x, z, s, up, c, yaw] of [[-32, -7.6, 2.6, 4.6, DUCK, 0.4], [-30.6, -3.2, 2.9, 6.4, CORAL, -0.3], [-25.6, -1.6, 3.2, 8.4, AQUA, 0.15]]) {
        const b = K.bouncer({ x, z, top: Q + 0.95, h: 0.95, r: s * 0.56, up, geo: sponge(s, s, 0.95, c).translate(0, 0.95, 0).rotateY(yaw), act() { G.sfx('squelch'); } }); b.mesh.castShadow = false; small(b.mesh, x, z); K.mint(x, z, Q + up - 0.4);
      }

      /* ---------- the jet: turn the wheel and the water carries you up to the soap dish ---------- */
      const PERCH = { x: -29, z: -21, y: 12.8, r: 2.7 };
      { const X = -29.6, Z = -15.3, VX = -25.6, VZ = -16.2; let left = 0, a = 0;
        K.deco(CS.merge([CS.tone(CS.spin([[1.95, -0.05], [1.95, 0.1], [1.75, 0.2], [1.5, 0.2], [1.45, 0.1], [0.02, 0.1]], 40), '#CFEDEA', WHITE), P(CS.spin([[1.42, 0.11], [1.42, 0.14], [0.02, 0.14]], 34), BLUE), ...[0.35, 0.8, 1.2].map(r => P(new THREE.TorusGeometry(r, 0.07, 4, 20).rotateX(Math.PI / 2).translate(0, 0.15, 0), WHITE)), tube([[1.8, 0.12, 0], [2.6, 0.16, -0.2], [3.4, 0.16, -0.7], [4, 0.3, -0.9]], 0.24, WHITE, 16, 10)]), X, Q, Z);
        K.deco(CS.merge([CS.tone(CS.spin([[0.85, -0.05], [0.85, 0.2], [0.6, 0.35], [0.4, 0.5], [0.36, 1.5], [0.52, 1.6], [0.52, 2.0], [0.3, 2.2], [0.02, 2.3]], 24), CS.shade(DUCK, -0.14), DUCK), P(CS.spin([[0.41, 0.75], [0.46, 0.85], [0.41, 1.1]], 24), WHITE), P(new THREE.CylinderGeometry(0.15, 0.15, 0.7, 12).rotateX(Math.PI / 2).translate(0, 1.8, 0.45), NAVY)]), VX, Q, VZ);
        K.post(VX, VZ, 0.7, 2.2, Q);
        const wg = [P(new THREE.TorusGeometry(0.72, 0.13, 10, 30), CORAL), ball(0.2, 0, 0, 0.05, WHITE)]; for (let i = 0; i < 3; i++) wg.push(P(CS.put(CS.spin([[0.07, -0.7], [0.07, 0.7]], 7), 0, 0, 0, 0, 0, (i * Math.PI) / 3), WHITE)); const wh = K.mesh(CS.merge(wg), VX, Q + 1.8, VZ + 0.85); wh.castShadow = false; small(wh, VX, VZ, 60);
        K.lift({ x: X, z: Z, r: 1.6, y0: Q - 0.3, y1: 14.2, v: 9.5, color: '#BFEFFF', kind: 'bubbles', when: () => left > 0 });
        K.use({ x: VX, y: Q, z: VZ + 1.5, r: 2.2, top: 3.3, verb: 'Turn', label: 'Turn on the jet', ready: () => left < 6, act() { left = 11; G.sfx('creak'); G.sfx('pour'); wet(X, Q + 0.3, Z, 20); } });
        K.part(dt => { if (left <= 0) return; left -= dt; a += dt * Math.min(5, left * 2); wh.rotation.z = a; });
        for (const y of [7.4, 10, 12.6]) K.mint(X, Z, y); }

      /* the soap dish on its post, and the long slide from there to the south quay */
      { const { x, z, y, r } = PERCH, S0 = [x + 1.2, y + 1.45, z + 1.4], PATH = [S0, [-25.4, 13.9, -14.6], [-21.6, 13.2, -4], [-20.6, 12.2, 8], [-22.4, 11, 20], [-21, 9.6, 31], [-14.6, 8.2, 40], [-10, 7, 46.5], [-9, 6.5, 51]];
        K.deco(CS.merge([CS.tone(CS.spin([[0.62, -y - 9], [0.62, -2.2], [0.9, -1.4], [2, -0.8], [r - 0.1, -0.5], [r, -0.3]], 36), '#A9D9DC', WHITE), CS.tone(CS.spin([[r, -0.5], [r + 0.24, -0.4], [r + 0.3, -0.2], [r + 0.16, 0], [r - 0.12, 0.03], [r - 0.4, 0]], 44), CS.shade(PLUM, -0.1), PLUM), P(CS.spin([[r - 0.3, 0.0], [0.02, 0.001]], 44), '#F0EBFF'), P(CS.spin([[1.5, 0.004], [1.5, 0.012], [0.02, 0.014]], 36), LILAC)]), x, y, z);
        foams.push(disc({ x, z, r: 0.62 }, 16)); hard({ type: 'cyl', x, z, r: r + 0.1, y0: y - 0.6, y1: y, brief: true, thin: true });
        for (const [dx, dz] of [[-1.5, -0.4], [-0.6, -1.5], [0.9, -1.5]]) K.mint(x + dx, z + dz, y);
        const curve = new THREE.CatmullRomCurve3(PATH.map(q => V(...q)), false, 'centripetal'), len = curve.getLength(), R = 1.32, m = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, R, 16), glassy('#CDBBFF', 0.3)); m.renderOrder = 6; W.root.add(m);
        const g = new THREE.TorusGeometry(R + 0.03, 0.13, 6, 20), f = V(0, 0, 1), turn90 = new THREE.Quaternion(), n = Math.round(len / 7); for (let i = 0; i <= n; i++) { const p = curve.getPointAt(i / n); turn90.setFromUnitVectors(f, curve.getTangentAt(i / n)); over.push(P(g.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(turn90)).translate(p.x, p.y, p.z), i === 0 || i === n ? DUCK : i % 2 ? PLUM : WHITE)); }
        for (const k of [0.54, 0.7, 0.86]) { const q = curve.getPointAt(k), ok = Math.abs(q.z - 12) > 3.6 && hyp(q.x - PLAY.x, q.z - PLAY.z) > 10.5; if (!ok) continue; over.push(CS.tone(CS.spin([[0.24, -9], [0.24, q.y - R - 0.2], [0.46, q.y - R + 0.06]], 12).translate(q.x, 0, q.z), '#8FC6CC', WHITE)); foams.push(disc({ x: q.x, z: q.z, r: 0.26 }, 12)); }
        K.use({ x: S0[0] - 0.3, y, z: S0[2] - 0.4, r: 1.9, top: 2.9, verb: 'Slide', label: 'Slide home to the south quay', ready: () => !G.player.zip, act() { G.player.ride({ at: (k, out) => curve.getPointAt(clamp(k), out), len, speed: 19, hang: 0.95, stay: true, out: { x: 0, y: 5, z: 8 }, sound: 'whoosh', end() { G.player.fling({ x: -8.6, y: Q, z: 56 }, 0.7); G.sfx('splash'); wet(-9, 6.4, 51.6, 14); } }); } }); }

      /* ---------- the echo cup ---------- */
      { const X = -19.4, Z = -14.4, yaw = Math.atan2(-5.6, 5.4), s = Math.sin(yaw), c = Math.cos(yaw), at = (a, b) => [X + c * a + s * b, Z - s * a + c * b], prof = [[0.02, 0], [1.95, 0], [2.25, 0.16], [2.36, 0.5], [2.42, 4.3], [2.5, 4.5], [2.4, 4.62], [2.24, 4.5], [2.12, 0.6], [1.9, 0.42], [0.02, 0.4]];
        const lay = g => g.rotateX(Math.PI / 2).translate(0, 2.2, -2.2), hoop = (a, b, col) => P(lay(CS.loft([[2.37 + a * 0.013, a], [2.44 + a * 0.013, a + 0.07], [2.44 + b * 0.013, b - 0.07], [2.37 + b * 0.013, b]].map(([r, y]) => Array.from({ length: 34 }, (_, i) => [Math.cos((i / 34) * TAU) * r, y, Math.sin((i / 34) * TAU) * r])), false, false)), col);
        K.deco(CS.merge([P(lay(CS.spin(prof, 34)), (x, y, z) => (hyp(x, y - 2.2) < 2.26 && z > -1.9 ? CS.mix('#BFE6F2', '#F4FDFF', smooth(-1.8, 2.2, z)) : CS.mix('#CFEDEA', '#FFFFFF', smooth(0, 4, y)))), hoop(0.9, 1.5, CORAL), hoop(1.8, 2.1, CORAL), hoop(3.4, 3.9, BLUE), tube([[0, 4.55, -1.4], [0, 5.5, -1.3], [0, 5.9, -0.2], [0, 5.5, 0.9], [0, 4.6, 1.1]], 0.28, CORAL, 26, 10)]), X, Q, Z, yaw);
        const box = (a, b, hx, hz, y0, y1) => { const q = at(a, b); hard({ type: 'box', x: q[0], z: q[1], hx, hz, yaw, y0: Q + y0, y1: Q + y1, thin: true, brief: true }); }; for (const e of [1, -1]) box(e * 2.2, 0, 0.32, 2.25, -1, 3.4); box(0, -2.05, 2.3, 0.3, -1, 4.4); box(0, 0, 1.7, 2.3, 4.1, 4.62);
        const SAY = ['Hello. Hello. Hello.', 'Anyone in? Anyone in? Yes, you.', 'You are the best. The best. The best.', 'Echo. Echo. Is that all you have?']; let n = 0, t = -1, k = 0; const mouth = at(0, 2.4), u = at(0, 0.9);
        K.use({ x: u[0], y: Q, z: u[1], r: 2.2, top: 2.9, verb: 'Shout', label: 'Shout into the cup', ready: () => t < 0, act() { t = 0; k = 0; } });
        K.part(dt => { if (t < 0) return; t += dt; if (k < 3 && t > k * 0.42) { G.sfx('babble'); G.pulse(mouth[0], Q + 0.05, mouth[1], 0.32 - k * 0.09); if (k === 1) G.toast(SAY[n++ % SAY.length]); k++; } if (t > 2.4) t = -1; });
        const b = at(-0.6, -0.9), d = at(0.6, -0.9); K.mint(b[0], b[1], Q); K.mint(d[0], d[1], Q); }

      /* ---------- the plug on its chain: a slow swing between the play island and the yellow bridge ---------- */
      { const X = -39.6, Z = -9, TOP90 = 18.8, L = TOP90 - 6.2, A = 0.25, W0 = 0.92, g = [CS.tone(CS.spin([[1.1, -1.0], [1.22, -0.92], [1.45, -0.3], [1.78, -0.24], [1.86, -0.12], [1.78, 0], [0.02, 0]], 34), CS.shade(NAVY, -0.05), '#2C62A8'), P(CS.spin([[1.38, 0.005], [1.38, 0.03], [1.1, 0.035]], 32), WHITE), P(new THREE.TorusGeometry(0.3, 0.09, 8, 18).translate(0, 0.3, 0), DUCK)];
        const nL = 24; for (let i = 0; i < nL; i++) g.push(P(new THREE.TorusGeometry(0.26, 0.08, 5, 9).scale(0.72, 1.1, 1).rotateY(i % 2 ? Math.PI / 2 : 0).translate(0, 0.75 + (i * (L - 0.9)) / (nL - 1), 0), i % 2 ? '#FFE48A' : DUCK));
        const m = K.mesh(CS.merge(g).translate(0, -L, 0), X, TOP90, Z), c = hard({ type: 'cyl', x: X, z: Z, r: 1.7, y0: 5.2, y1: 6.2, thin: true, brief: true, move: { x: 0, z: 0 } }); m.castShadow = false; let t = 0, kick = 0, was = null;
        K.part(dt => { t += dt; const a = Math.sin(t * W0) * A, x = X + Math.sin(a) * L, y = TOP90 - Math.cos(a) * L; c.move.x = x - c.x; c.move.z = 0; c.x = x; c.y1 = y; c.y0 = y - 1; const on = G.player.on === c && G.player.grounded; if (on && !was) { kick = 1; G.sfx('creak'); } was = on; kick = damp(kick, 0, 3, dt); m.rotation.set(Math.sin(t * 8) * kick * 0.012, 0, a); });
        over.push(tube([[X, -9, Z - 6], [X, 12, Z - 6], [X, 17.6, Z - 5.4], [X, 19.4, Z - 3], [X, 19.6, Z - 0.8], [X, 19.3, Z + 0.2]], 0.36, WHITE, 30, 12), P(CS.spin([[0.02, -0.5], [0.42, -0.46], [0.5, 0], [0.42, 0.4], [0.02, 0.5]], 18).translate(X, 19.1, Z), DUCK), P(CS.spin([[0.4, 0], [0.62, 0.12], [0.62, 0.6], [0.4, 0.72]], 18).translate(X, 5, Z - 6), CORAL), P(CS.spin([[0.38, 0], [0.55, 0.1], [0.55, 0.3], [0.38, 0.4]], 18).translate(X, 13, Z - 6), CORAL));
        foams.push(disc({ x: X, z: Z - 6, r: 0.36 }, 14)); hard({ type: 'cyl', x: X, z: Z - 6, r: 0.4, y0: -9, y1: 16, thin: true, brief: true }); K.mint(X - 3, Z, 6.7); K.mint(X + 3, Z, 6.7); }

      /* ---------- running water: run with it and it takes you across the bridge ---------- */
      { const p = [], u = [], q = [], RUN = [[-46, 9.8, 0, -1, 6.4], [44.4, 12, -1, 0, 7]], H = 1.25; let wait = 0;
        for (const [x, z, dx, dz, l] of RUN) { const o = p.length / 3, nx = -dz * H, nz = dx * H; for (const [k, e] of [[0, -1], [0, 1], [1, 1], [1, -1]]) { p.push(x + dx * l * k + nx * e, Q + 0.07, z + dz * l * k + nz * e); u.push((e + 1) / 2, (k * l) / 2.4); } q.push(o, o + 1, o + 2, o, o + 2, o + 3); const yaw = Math.atan2(dx, dz); for (const e of [1, -1]) K.deco(CS.tone(CS.roundBox(0.3, 0.3, l, 0.13), PALE, WHITE), x + (dx * l) / 2 + nx * e * 1.1, Q + 0.05, z + (dz * l) / 2 + nz * e * 1.1, yaw); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(q);
        const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: CS.uni.uTime, uA: { value: CS.color('#1E9BFF').clone() }, uB: { value: CS.color('#7FE0FF').clone() } }, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `varying vec2 vU; uniform float uTime; uniform vec3 uA, uB; void main(){ float x = abs(vU.x - .5), y = vU.y + x * 1.1 - uTime * 1.7, f = fract(y), w = sin(vU.x * 17. + sin(vU.y * 3. - uTime * 7.) * 1.3) * .5 + .5; vec3 c = mix(uA, uB, w * .45); c = mix(c, vec3(1.), smoothstep(.5, .56, f) * smoothstep(.84, .78, f) * smoothstep(.44, .38, x)); gl_FragColor = vec4(c, 1.);
            #include <colorspace_fragment>
            }` })); W.root.add(m);
        K.part(dt => { wait -= dt; const P0 = G.player, o = P0.pos; if (wait > 0 || !P0.grounded || !G.playing() || Math.abs(o.y - Q) > 0.6) return; for (const [x, z, dx, dz, l] of RUN) { const a = (o.x - x) * dx + (o.z - z) * dz, b = (o.x - x) * -dz + (o.z - z) * dx; if (a < 0 || a > l || Math.abs(b) > 1.4 || P0.vel.x * dx + P0.vel.z * dz < 3) continue; wait = 1; P0.turbo = 1.2; P0.yaw = Math.atan2(dx, dz); P0.vel.set(dx * 16, 0, dz * 16); G.sfx('whoosh'); G.sfx('pour'); P0.ghost.kick(3); wet(o.x, Q + 0.2, o.z, 14); } }); }

      /* ---------- soap boxes: dash into them or slam ---------- */
      { const S = 1.55, spots90 = [[-53.3, 19.2, 0.2], [-51.2, 19.6, -0.3], [11.9, 71.9, 0.3], [9.6, 72.5, -0.1], [-53.4, -41, 0.6], [48.9, -43.9, 0.3], [5.8, -17.6, 0.5], [53.4, 19.2, -0.2]], list = [], ov = (w, d) => sq(w, d, 0, 0.8, 12);
        const flat = (w, d, h, col) => P(CS.loft([ov(w, d), ov(w, d).map(q => [q[0], h, q[2]])], false, true), col), g = [CS.tone(CS.roundBox(S, S, S, 0.18, 1).translate(0, S / 2, 0), CS.shade(CORAL, -0.14), CORAL), P(CS.roundBox(S + 0.05, 0.34, S + 0.05, 0.1, 1).translate(0, S * 0.5, 0), WHITE), flat(0.5, 0.36, 0.05, WHITE).translate(0, S, 0), flat(0.3, 0.2, 0.08, BLUE).translate(0, S, 0)];
        for (const y of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) g.push(flat(0.3, 0.3, 0.06, DUCK).rotateX(Math.PI / 2).translate(0, S * 0.5, S / 2 + 0.02).rotateY(y));
        const im = new THREE.InstancedMesh(CS.merge(g), W.mat, spots90.length); im.castShadow = true; im.frustumCulled = false; W.root.add(im); const gone = CS.matrix(0, -900, 0, 0, 0, 0, 0.0001), put = b => { im.setMatrixAt(b.i, b.off > 0 ? gone : CS.matrix(b.x, Q, b.z, 0, b.yaw, 0, 1)); im.instanceMatrix.needsUpdate = true; };
        spots90.forEach(([x, z, yaw], i) => { const b = { x, z, yaw, i, off: 0 }, smash = () => { if (b.off > 0) return; b.off = 45; b.c.on = false; put(b); G.sfx('crunch'); G.sfx('bubble'); G.shake(0.2); G.fx.puff(x, Q + 0.8, z, { n: 12, v: 5, up: 5, s: 0.3, life: 0.7, c: CORAL, fall: 14 }); G.fx.puff(x, Q + 0.9, z, { n: 14, v: 3, up: 3, s: 0.34, life: 1, c: '#E9FBFF', fall: 1 }); G.earn(2, x, Q + 1, z); }; b.c = hard({ type: 'box', x, z, hx: S / 2, hz: S / 2, yaw, y0: Q - 0.4, y1: Q + S, thin: true, brief: true, hit() { if (G.player.dashing()) smash(); }, slam: smash, smash }); list.push(b); put(b); });
        K.part(dt => { for (const b of list) if (b.off > 0 && (b.off = Math.max(0.01, b.off - dt)) <= 0.01 && K.away(b.x, b.z) > 32) { b.off = 0; b.c.on = true; put(b); } }); }

      /* ---------- the rubber stamp: hop on the handle, slam, and it prints a splash ---------- */
      { const X = 41.2, Z = 16.9, H = 1.7, INK = [BLUE, CORAL, PLUM, AQUA, '#F2B400'], N = 96, s = new THREE.Shape(); for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, r = 2.55 + 0.75 * Math.pow(Math.abs(Math.sin(a * 5.5)), 1.6) * (0.75 + 0.25 * Math.sin(a * 3 + 1)); if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
        const dots = [[0.3, 3.55, 0.2], [1.55, 3.6, 0.26], [2.7, 3.5, 0.18], [3.9, 3.6, 0.24], [5.3, 3.55, 0.2]].map(([a, r, w]) => new THREE.CircleGeometry(w, 16).translate(Math.cos(a) * r, Math.sin(a) * r, 0)), bare = g => { g.deleteAttribute('uv'); return P(g.index ? g.toNonIndexed() : g, WHITE); };
        const ink = K.mesh(CS.merge([bare(new THREE.ShapeGeometry(s, 1)), ...dots.map(bare)]).rotateX(-Math.PI / 2), X, Q + 0.035, Z, 0, new THREE.MeshLambertMaterial({ color: BLUE, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); ink.castShadow = false; ink.visible = false;
        const m = K.mesh(CS.merge([CS.tone(CS.spin([[1.6, 0.05], [1.72, 0.12], [1.72, 0.36], [1.6, 0.46]], 38), CS.shade(CORAL, -0.2), CORAL), CS.tone(CS.spin([[1.58, 0.44], [1.6, 0.66], [1.3, 0.84], [0.62, 1.0], [0.55, 1.2], [0.9, 1.36], [1.28, 1.46], [1.3, 1.6], [1.18, 1.7], [0.02, 1.72]], 38), '#E3A45C', '#FFCF8E'), P(CS.spin([[0.8, 1.725], [0.8, 1.75], [0.02, 1.755]], 30), WHITE), P(CS.spin([[0.5, 1.756], [0.5, 1.78], [0.02, 1.782]], 26), BLUE)]), X, Q, Z); m.castShadow = false; small(m, X, Z, 80);
        let k = 0, n = 0, show = 0, paid = false; const slam = () => { k = 1; ink.visible = true; show = 0.001; ink.material.color.copy(CS.color(INK[n % INK.length])); ink.rotation.y = n * 0.9; n++; G.sfx('press'); G.sfx('splat'); wet(X, Q + 0.3, Z, 22, INK[(n - 1) % INK.length]); if (!paid) { paid = true; G.earn(5, X, Q + 2.4, Z); } };
        hard({ type: 'cyl', x: X, z: Z, r: 1.5, y0: Q - 0.5, y1: Q + H, thin: true, brief: true, slam, smash: slam, land(sl) { if (!sl) { k = Math.max(k, 0.3); G.tip('slam', G.ui.touch ? 'This one needs a slam. Jump, then tap Slam.' : 'This one needs a slam. Jump, then press E in the air.'); } } });
        K.part(dt => { if (k > 0.002) { k = damp(k, 0, 7, dt); m.scale.set(1 + k * 0.16, 1 - k * 0.42, 1 + k * 0.16); } if (show > 0 && show < 1) { show = Math.min(1, show + dt * 5); ink.scale.setScalar(0.5 + 0.5 * smooth(0, 1, show)); } }); }

      /* ---------- the squeaky whale ---------- */
      { const X = 41, Z = 6.6, g = [CS.tone(CS.put(new THREE.SphereGeometry(1, 24, 14), 0, 0.95, 0, 0, 0, 0, 1.42, 1.02, 1.62), '#0B7FE0', '#4DB6FF'), P(CS.put(new THREE.SphereGeometry(1, 24, 8, 0, TAU, Math.PI * 0.52, Math.PI * 0.48), 0, 0.93, 0.05, 0, 0, 0, 1.45, 0.96, 1.63), WHITE), CS.tone(CS.put(CS.spin([[0.5, 0], [0.34, 0.6], [0.18, 1.1], [0.02, 1.2]], 16), 0, 1.0, -1.3, -0.95), '#1C95F2', '#4DB6FF'), P(CS.spin([[0.3, 1.94], [0.34, 2.02], [0.2, 2.06], [0.02, 1.98]], 18), NAVY)];
        for (const e of [1, -1]) g.push(P(CS.put(new THREE.SphereGeometry(1, 16, 10), e * 0.5, 1.86, -2.35, -0.2, e * 0.5, e * 0.25, 0.62, 0.14, 0.36), '#4DB6FF'), P(CS.put(new THREE.SphereGeometry(1, 14, 8), e * 1.45, 0.72, 0.35, 0, e * 0.5, e * -0.4, 0.5, 0.12, 0.34), '#1C95F2'), ball(0.2, e * 0.82, 1.32, 1.12, WHITE), ball(0.12, e * 0.86, 1.34, 1.24, NAVY)); 
        const m = K.mesh(CS.merge(g), X, Q, Z, 0.7); m.castShadow = false; small(m, X, Z); let k = 0, t = 0, wait = 0; const squeak = () => { if (wait > 0) return; wait = 0.35; k = 1; t = 0; G.sfx('quack'); G.sfx('boing'); wet(X, Q + 2.2, Z, 18); };
        hard({ type: 'cyl', x: X, z: Z, r: 1.45, y0: Q - 0.5, y1: Q + 1.85, thin: true, brief: true, bounce: Math.sqrt(2 * CS.MOVE.gravity * 5), land: squeak, hit() { if (G.player.dashing()) squeak(); }, slam: squeak, smash: squeak });
        K.part(dt => { wait -= dt; if (k < 0.01) return; t += dt; k = damp(k, 0, 4.4, dt); const s = Math.cos(t * 20) * k; m.scale.set(1 + s * 0.2, 1 - s * 0.36, 1 + s * 0.2); }); K.mint(X, Z, Q + 5); }

      /* ---------- the bath bomb: it fizzes when you touch it, then it takes you up ---------- */
      { const X = -51.4, Z = -30.6, geo = CS.merge([CS.tone(new THREE.SphereGeometry(1.2, 30, 10, 0, TAU, 0, Math.PI / 2), CORAL, '#FFB3A4'), CS.tone(new THREE.SphereGeometry(1.2, 30, 10, 0, TAU, Math.PI / 2, Math.PI / 2), '#7A55D6', '#A487F0'), P(new THREE.TorusGeometry(1.19, 0.13, 8, 34).rotateX(Math.PI / 2).scale(1, 1.3, 1), WHITE)]);
        const spots1 = []; for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 1 - ((i + 0.5) / 16) * 1.7, r = Math.sqrt(Math.max(0, 1 - y * y)); spots1.push(ball(0.1 + rnd90() * 0.07, Math.cos(a) * r * 1.17, y * 1.17, Math.sin(a) * r * 1.17, i % 3 ? WHITE : DUCK, 1)); }
        const m = K.mesh(CS.merge([geo, ...spots1]), X, Q + 1.3, Z, 0.4), c = hard({ type: 'cyl', x: X, z: Z, r: 1.15, y0: Q - 0.5, y1: Q + 2.4, thin: true, brief: true, hit: () => go(), land: () => go(), slam: () => go(), smash: () => go() }); m.castShadow = false;
        K.deco(CS.tone(CS.spin([[2.0, -0.05], [2.05, 0.1], [1.9, 0.24], [1.5, 0.2], [1.2, 0.1], [0.02, 0.08]], 40), LILAC, '#F0EBFF'), X, Q, Z);
        let st = 0, t = 0, pop = 0; const go = () => { if (st) return; st = 1; t = 0; G.sfx('fizzle'); }; K.lift({ x: X, z: Z, r: 1.9, y0: Q - 0.3, y1: 14, v: 10, color: '#CDBBFF', kind: 'bubbles', when: () => st === 2 });
        K.part(dt => { t += dt; if (st < 2) m.visible = K.away(X, Z) < 80; if (st === 0) { if (pop < 1) { pop = Math.min(1, pop + dt * 2.5); m.scale.setScalar(smooth(0, 1, pop)); } return; }
          if (st === 1) { const k = t / 1.1; m.position.set(X + Math.sin(t * 60) * 0.07 * k, Q + 1.3 + Math.sin(t * 47) * 0.05 * k, Z); m.scale.setScalar(1 + k * 0.16); if (Math.floor(t * 9) !== Math.floor((t - dt) * 9)) G.fx.puff(X, Q + 0.6, Z, { n: 5, v: 3, up: 2, s: 0.26, life: 0.7, c: t % 0.4 < 0.2 ? '#FFC3B8' : LILAC, fall: 2 }); if (t > 1.1) { st = 2; t = 0; m.visible = false; c.on = false; G.sfx('pop'); G.sfx('pour'); G.shake(0.3); G.fx.puff(X, Q + 1.2, Z, { n: 26, v: 7, up: 6, s: 0.32, life: 0.9, c: CORAL, fall: 9 }); const o = G.player.pos; if (hyp(o.x - X, o.z - Z) < 3.4 && o.y < Q + 4) { G.player.fling({ x: X, y: Q + 2.4, z: Z }, 0.45); } } }
          else if (st === 2 && t > 5.5) { st = 3; t = 0; } else if (st === 3 && t > 5 && hyp(G.player.pos.x - X, G.player.pos.z - Z) > 2.6) { st = 0; pop = 0; c.on = true; m.position.set(X, Q + 1.3, Z); } });
        for (const y of [7.6, 10.4, 13.2]) K.mint(X, Z, y); }

      /* ---------- once round the harbour, against the clock ---------- */
      K.race({ x: -52, z: 6.2, y: Q, r: 1.8, time: 27, color: CORAL, best: 'bath', label: 'Race round the quays', lose: 'Out of time. The water is not going anywhere.', win() { G.sfx('win'); }, rings: [[-46, 6.8, 0.5], [-46, 8.5, -11.5], [-40, 6.8, -31.6], [-21.6, 8.4, -28.5], [-1.5, 6.8, -21.6], [0, 7.9, -7.5], [-8.6, 6.8, 7.6], [-25, 8.3, 12], [-39.4, 6.8, 12]] });

      /* ---------- things that float in the empty water, all in one shape that rises and falls with it ---------- */
      { const T = [[-9.6, 41, 'ring', 2.3], [-13.4, 33.4, 'soap', 2.2], [-17.2, 25.8, 'ring', 2.1], [-10.4, -35, 'soap', 2.2], [-12.2, -42.2, 'ring', 2.1], [10.6, -34.8, 'ring', 2.1], [-57.4, 1.4, 'ring', 2.1], [-56.8, -17, 'puff', 1.6], [59, -12, 'ring', 2.3], [31, 24, 'x', 0], [-32.6, 21, 'puff', 1.7], [8.8, 30, 'puff', 1.5], [-29, -39, 'x', 0]].filter(q => q[3]), g = [], cs = [], col90 = [[CORAL, WHITE], [BLUE, WHITE], [DUCK, WHITE], [AQUA, WHITE]];
        T.forEach(([x, z, kind, r], i) => { const [a, b] = col90[i % 4], top = 0.55, yaw = i * 1.3, part90 = [];
          if (kind === 'ring') { const n = 8; for (let j = 0; j < n; j++) part90.push(P(new THREE.TorusGeometry(r - 0.55, 0.55, 9, 4, TAU / n).rotateX(Math.PI / 2).rotateY((j / n) * TAU), j % 2 ? b : a)); part90.push(P(CS.spin([[r - 0.6, 0.28], [0.02, 0.28]], 26), CS.shade(a, 0.45))); }
          else if (kind === 'soap') part90.push(soap(r * 1.9, r * 1.35, 0.9, a).translate(0, top, 0));
          else for (let j = 0; j < 3; j++) { const R0 = r * (1 - j * 0.29), y0 = j * r * 0.24 - 0.25, row = (k, y, w) => Array.from({ length: 40 }, (_, q) => { const t90 = (q / 40) * TAU, o = R0 * k * (1 + w * Math.sin(t90 * 8 + j * 1.6)); return [Math.cos(t90) * o, y0 + y + w * 0.7 * R0 * Math.cos(t90 * 8 + j * 1.6), Math.sin(t90) * o]; }); part90.push(CS.tone(CS.loft([row(0.55, 0, 0), row(0.92, 0.05, 0.07), row(1, 0.2, 0.1), row(0.86, 0.34, 0.07), row(0.3, 0.3, 0)], true, true), j % 2 ? CS.shade(a, 0.35) : a, j % 2 ? CS.shade(a, 0.7) : CS.shade(a, 0.4))); }
          g.push(CS.merge(part90).rotateY(yaw).translate(x, 0, z)); const c = kind === 'soap' ? { type: 'box', x, z, hx: r * 0.92, hz: r * 0.65, yaw } : { type: 'cyl', x, z, r: r * 0.94 }, h = kind === 'puff' ? r * 0.72 : top; if (kind === 'puff') c.bounce = Math.sqrt(2 * CS.MOVE.gravity * 5.4), c.land = () => { G.sfx('boing'); G.sfx('squelch'); };
          cs.push([hard(Object.assign(c, { y0: W.sea - 1, y1: W.sea + h, thin: true, brief: true })), h]); if (kind !== 'puff' && z < 34) K.mint(x, z, top); });
        const m = K.mesh(CS.merge(g), 0, W.sea, 0); m.castShadow = false; surf.push([{ position: { set y(v) { m.position.y = v; for (const [c, h] of cs) { c.y1 = v + h; c.y0 = v - 1; } } } }, 0]); }

      /* ---------- dressing ---------- */
      for (const [x, z, c, s, yaw] of [[-12.3, 72.3, AQUA, 1.1, 2.6], [-4.6, -27.6, DUCK, 1, 0.3], [51.8, -28.8, AQUA, 1, -0.4], [-49.4, -27.3, BLUE, 1, 0.4]]) { K.deco(brush(c).scale(s, s, s), x, Q, z, yaw); hard({ type: 'cyl', x, z, r: 0.62 * s, y0: Q - 0.5, y1: Q + 5 * s, thin: true, brief: true }); }
      for (const [x, z, c] of [[-54, 4.6, AQUA], [38.4, 4.2, TEAL], [-33.4, -12.4, TEAL], [54.2, -40.4, AQUA]]) K.deco(CS.merge([reeds(c).translate(0, 0.5, 0), CS.tone(CS.spin([[0.6, 0], [0.72, 0.1], [0.78, 0.66], [0.9, 0.78], [0.78, 0.86], [0.66, 0.7], [0.02, 0.62]], 14), CS.shade(LILAC, -0.1), '#F0EBFF')]), x, Q, z, x);
      if (over.length) K.deco(CS.merge(over), 0, 0, 0);

      /* ---------- mints along the ways people take ---------- */
      const arc90 = (a, b, n, up) => K.mintLine([a[0], Q + 0.3, a[1]], [b[0], Q + 0.3, b[1]], n, up);
      arc90([0, 45], [0, 30], 3, 0.4); arc90([46, -4], [46, -18], 3, 0.4); arc90([12, -25.4], [30, -31.2], 3, 0.4); arc90([22, 12], [30, 12], 2, 0.4); arc90([-61, 12], [-57, 12], 2, 0.1); K.mintRing(0, 12, 10.6, 3, Q, 0.31);
      /* ================= last of all: the tiles of every quay, and the white water round everything that stands in the sea ================= */
      { const m = K.mesh(floorT.build(), 0, 0, 0, 0, floorMat); m.castShadow = false; const w = K.mesh(wallT.build(), 0, 0, 0, 0, wallMat); w.castShadow = false; }
      /* white water round everything that stands in it */
      { const p = [], u = [], q = []; for (const f of foams) { const a = f(-0.06), b = f(1.5), n = a.length, o = p.length / 3; let t = 0; for (let i = 0; i <= n; i++) { const c = a[i % n], d = b[i % n], e = a[(i + 1) % n]; p.push(c[0], 0, c[1], d[0], 0, d[1]); u.push(t, 0, t, 1); t += hyp(e[0] - c[0], e[1] - c[1]); if (i < n) q.push(o + i * 2, o + i * 2 + 2, o + i * 2 + 3, o + i * 2, o + i * 2 + 3, o + i * 2 + 1); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(q);
        const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: CS.uni.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
          fragmentShader: `varying vec2 vU; varying vec3 vW; uniform float uTime;
            void main(){ float a = vW.x * .9 + vW.z * .7, w = .24 + .09 * sin(a * 1.9 + uTime * 1.3) + .07 * sin(a * 3.7 - uTime * 1.7 + vW.z), r = fract(uTime * .22 + .12 * sin(a * .6));
              float k = smoothstep(w + .05, w - .03, vU.y) * .95; k = max(k, smoothstep(.055, .02, abs(vU.y - mix(.3, 1., r) - .04 * sin(a * 2.3))) * (1. - r) * .7);
              gl_FragColor = vec4(1., 1., 1., k * smoothstep(190., 60., distance(vW, cameraPosition)));
              #include <colorspace_fragment>
            }` })); m.renderOrder = 0; W.root.add(m); surf.push([m, 0.03]); m.position.y = W.sea + 0.03; }

      /* ================= fire, steam, spray and what grows on the bottom ================= */
      { const G3 = CS.grow;
        /* the boiler: gas under a copper tank, and a valve that lets off steam now and then */
        { const x = 41.2, z = -41.2, y = Q, needle = CS.put(CS.roundBox(0.09, 0.62, 0.06, 0.03), 0, 0.22, 0);
          K.deco(CS.merge([CS.tone(CS.spin([[0.02, 1.32], [0.9, 1.36], [1.42, 1.62], [1.5, 2], [1.5, 4.6], [1.42, 5.1], [1.05, 5.62], [0.42, 5.92], [0.36, 6.3], [0.02, 6.32]], 40), '#C9714A', '#FFC49A'), ...[2.15, 4.5].map(q => P(CS.spin([[1.5, q], [1.6, q + 0.06], [1.6, q + 0.36], [1.5, q + 0.42]], 40), AQUA)), ...[0, 1, 2, 3].map(k => { const a = (k / 4) * TAU + 0.5; return CS.tone(tube([[Math.cos(a) * 1.75, 0, Math.sin(a) * 1.75], [Math.cos(a) * 1.7, 0.5, Math.sin(a) * 1.7], [Math.cos(a) * 1.35, 1.2, Math.sin(a) * 1.35], [Math.cos(a) * 1.3, 1.8, Math.sin(a) * 1.3]], 0.17, NAVY, 10, 10), NAVY, '#2C5A8C'); }),
            tube([[0, 6.2, 0], [0, 7.1, 0], [-0.5, 7.7, -0.3], [-1.5, 7.8, -0.9], [-2.3, 7.5, -1.4], [-2.5, 6.4, -1.5], [-2.5, 2.2, -1.5], [-2.5, 0, -1.5]], 0.3, WHITE, 40, 14), CS.tone(CS.spin([[0.3, 7], [0.5, 7.1], [0.5, 7.5], [0.3, 7.62]], 20), CORAL, '#FF9A87')]), x, y, z);
          const face = K.group(x, y + 3.4, z, 0.62); face.add(CS.mesh(CS.merge([P(new THREE.CylinderGeometry(0.72, 0.72, 0.24, 34).rotateX(Math.PI / 2).translate(0, 0, 1.52), WHITE), P(new THREE.TorusGeometry(0.72, 0.1, 10, 36).translate(0, 0, 1.64), NAVY)]), W.mat)); const arm = CS.mesh(P(needle, CORAL), W.mat); arm.position.z = 1.7; face.add(arm);
          hard({ type: 'cyl', x, z, r: 1.85, y0: y - 1, y1: y + 6.2 }); K.hob({ x, z, y, r: 0.95, n: 12, s: 1.25 }); K.hob({ x, z, y, r: 0.45, n: 5, s: 1.1 });
          const puff = K.steam({ x: x - 0.3, y: y + 7.7, z: z - 0.1, n: 26, r: 0.2, life: 2.2, size: [0.5, 2.9], v: [0.5, 2.6, 0.2], fan: 0.4, a: 0.5, k: 0.12 }); let was = 0;
          K.part((dt, t) => { if (K.away(x, z) > 90) return; const u = (t * 0.17) % 1, go = u > 0.72 ? 1 : 0; if (go && !was) K.sfx('steam', x, z); was = go; puff.k = CS.damp(puff.k, go ? 1 : 0.1, go ? 9 : 2, dt); arm.rotation.z = go ? lerp(-1.9, 1.7, clamp((u - 0.72) / 0.28)) : lerp(1.7, -1.9, clamp(u / 0.72)) + Math.sin(t * 9) * 0.03; }); }
        /* fire on the rim of the basin, in the colour of the gas */
        for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + ((i + 1) / 7) * TAU; K.torch({ x: BASIN.x + Math.cos(a) * 18.3, y: 14, z: BASIN.z + Math.sin(a) * 18.3, color: i % 2 ? 'blue' : 'aqua', s: 2.2, tall: 0.5, a: WHITE, b: NAVY, free: true, embers: 8, light: 12 }); }
        /* spray where the giant spout meets the water, whatever the level */
        const spray = K.steam({ x: SPOUT.x, y: 0, z: -49.8, n: 46, r: 1.6, out: 3, life: 1.7, size: [1, 4.4], v: [0, 3, 0], up: -2.6, fan: 1, color: ['#FFFFFF', '#E2F8FF'], a: 0.6, fade: [0.06, 0.3] }), drops = K.emit({ x: SPOUT.x, y: 0, z: -49.8, n: 30, r: 1, out: 2.4, life: 1.1, shape: 'drop', size: [0.16, 0.1], v: [0, 6, 0], up: -11, fan: 1.6, wob: 0, color: ['#FFFFFF', '#BDEBFF'], a: 0.95, soft: 0.2, spin: 0, fade: [0.02, 0.8] });
        /* warm mist under the big shower */
        const warm = K.steam({ x: 0, y: Q + 0.3, z: 17, n: 30, r: 4, out: 1.3, life: 3, size: [0.9, 3], v: [0, 0.7, 0], a: 0.36, k: 0 });
        /* soap bubbles drift over the whole bath */
        const soapy = K.emit({ x: 0, y: 0.3, z: 6, n: 110, r: 72, tall: 4, life: 10, shape: 'bubble', size: [0.22, 0.62], v: [0.35, 0.8, 0.15], fan: 0.4, wob: 1.5, color: ['#FFFFFF', '#D9F6FF'], a: 0.9, soft: 0.3, spin: 0, far: 400, fade: [0.12, 0.9] });
        K.part(() => { spray.move(SPOUT.x, W.sea + 0.3, -49.8); drops.move(SPOUT.x, W.sea + 0.2, -49.8); soapy.move(0, W.sea + 0.3, 6); warm.k = clamp((W.rain || 0) * 1.2); });
        /* coral, sponges and weed on the sand. Pull the plug and you can walk among them */
        const sand = (x, z, h, s) => h < -3.5 && h > -4.6 && s < 0.35, reef = [[611, '#E0445E', '#FF8FA0', '#FFE9E4'], [612, '#E8842A', '#FFC066', '#FFF3D0'], [613, '#7A55D8', '#C3A0FF', '#F1E6FF']].map(([q, ...colors]) => G3.branches(q, { h: 0.62, r: 0.15, depth: 3, split: [2, 3], angle: 0.6, bend: 0.32, up: 0.18, thin: 0.76, short: 0.86, sides: 6, stems: 2, colors }));
        const at90 = { x: -46, z: 52, r: 38, ok: sand };
        K.grow(reef, 26, Object.assign({}, at90, { gap: 5, pad: 1.8, seed: 97, size: [0.9, 1.7], post: 0.42, cast: true, sway: 0.03 }));
        K.grow([621, 622].map((q, i) => G3.tubes(q, { n: 5, h: 1.2, r: 0.26, colors: i ? ['#DB8A1E', '#FFE3A6'] : ['#1C8F95', '#B4FFF0'] })), 18, Object.assign({}, at90, { gap: 4, pad: 1.6, seed: 98, size: [0.8, 1.6], post: 0.5, cast: true }));
        K.grow([631, 632, 633].map(q => G3.weed(q, { n: 7, h: 2.1, w: 0.17 })), 60, Object.assign({}, at90, { gap: 2.2, pad: 0.9, seed: 99, size: [0.7, 1.35], sway: 0.16 }));
        K.grow([641, 642].map(q => G3.stone(q, 0.7, { colors: ['#8FB9C9', '#E6F6F8'] })), 26, Object.assign({}, at90, { gap: 3, pad: 1.1, seed: 100, size: [0.5, 1.3], cast: true, sink: 0.12 })); }
    }
  });
})();
