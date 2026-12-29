/* What the worlds beyond the town are built from: ground, platforms, people, mints and signs.
   Each world file gets one kit, called K. The machines and challenges are added to it by props.js, and bosses by boss.js. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, TAU } = CS;
  const P = CS.paint;

  /* ---------- colour helpers ---------- */
  /* paints a shape from a at the bottom to b at the top */
  CS.tone = function (g, a, b, glow) {
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, A = CS.color(a), B = CS.color(b === undefined ? a : b);
    return P(g, (x, y) => A.clone().lerp(B, smooth(y0, y1, y)), glow);
  };
  /* columns for a striped shape made with CS.loft: n stripes of each colour. at: the angles, in pairs that nearly touch where the colour changes, so the edge is sharp. paint(shape, a, b) */
  CS.bands = n => {
    const at = [], who = [], w = TAU / (n * 2); for (let k = 0; k < n * 2; k++) for (const q of [0.012, 0.25, 0.5, 0.75, 0.988]) { at.push((k + q) * w); who.push(k % 2); }
    return { at, n: at.length, paint(g, a, b) { let i = 0; const m = at.length, A = CS.color(a), B = CS.color(b); return P(g, () => (who[i++ % m] ? B : A)); } };
  };
  /* k below 0 is darker, above 0 is lighter */
  CS.shade = (c, k) => CS.mix(c, k < 0 ? '#1A1440' : '#FFFFFF', Math.abs(k));
  /* flat text on a clear background, as a texture. Returns { map, w, h } with the size in pixels */
  CS.words = function (text, o) {
    o = Object.assign({ size: 96, weight: 700, color: '#0D1440', pad: 24 }, o);
    const m = CS.canvas(8, 8).getContext('2d'), font = o.weight + ' ' + o.size + 'px Outfit, system-ui, sans-serif'; m.font = font;
    const w = Math.ceil(m.measureText(text).width + o.pad * 2), h = Math.ceil(o.size * 1.3), c = CS.canvas(w, h), g = c.getContext('2d');
    if (o.back) { g.fillStyle = o.back; g.fillRect(0, 0, w, h); }
    g.font = font; g.fillStyle = o.color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h * 0.54);
    return { map: CS.texture(c), w, h };
  };

  CS.kitParts = [];
  CS.makeKit = function (W, G, quality) {
    const pal = W.pal, M = W.mat, root = W.root, K = { pal, mat: M, quality };
    const part = (K.part = f => { W.parts.push(f); return f; });
    const V = (x, y, z) => new THREE.Vector3(x, y, z);

    /* ---------- finding your way about ---------- */
    K.y = (x, z) => W.heightAt(x, z);
    /* 1 beside the player, 0 at distance r */
    K.near = (x, z, r) => smooth(r || 30, (r || 30) * 0.25, Math.hypot(G.player.pos.x - x, G.player.pos.z - z));
    K.away = (x, z) => Math.hypot(G.player.pos.x - x, G.player.pos.z - z);
    /* a sound that only plays if the player is close enough to hear it */
    K.sfx = (name, x, z, n) => { if (K.near(x, z, 42) > 0.12) G.sfx(name, n); };
    /* something that happens once and is remembered. Call the result to make it happen. fn(now): now is true when it is being put back from a save, so skip the show. */
    K.once = (flag, fn) => {
      const go = () => { if (W.flags[flag]) return; W.flags[flag] = 1; fn(false); G.save(); };
      W.onces.push({ flag, fn }); return go;
    };
    K.flag = f => !!W.flags[f];

    /* ---------- ground and water: see air.js for the options ---------- */
    K.ground = o => {
      const L = CS.makeLand(root, Object.assign({ half: W.half }, o), quality);
      W.land = L; W.heightAt = CS.heightAt = L.height; W.slopeAt = CS.slopeAt = L.slope; return L;
    };
    /* smoke, steam, bubbles and so on: see smoke.js. Fire: see fire.js */
    K.emit = o => W.emit.add(o); K.fire = o => W.fires.add(o);
    K.liquid = o => CS.makeLiquid(root, Object.assign({ y: W.sea, fogTo: W.def.air.low, fog: W.def.air.fog || [90, 330], land: W.land }, o));

    /* ---------- shapes that never move are joined together, a patch at a time ---------- */
    const CELL = 44, bins = {};
    /* the shape is copied, so one shape can be used many times */
    K.deco = (g, x, y, z, ry, s, rx, rz) => {
      g = g.clone(); if (!g.attributes.color) P(g, pal.b); CS.put(g, x || 0, y || 0, z || 0, rx, ry, rz, s);
      const key = Math.floor((x || 0) / CELL) + ',' + Math.floor((z || 0) / CELL); (bins[key] = bins[key] || []).push(g);
    };
    /* a shape of its own, for things that move */
    K.mesh = (g, x, y, z, ry, mat) => { if (!g.attributes.color && !mat) P(g, pal.b); const m = CS.mesh(g, mat || M); m.position.set(x || 0, y || 0, z || 0); m.rotation.y = ry || 0; root.add(m); return m; };
    K.group = (x, y, z, ry) => { const g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0); g.rotation.y = ry || 0; root.add(g); return g; };
    /* the same shape in many places. spots: [x, z, turn, size, y]. y defaults to the ground. o: { sway, see, cast, sink } */
    K.many = (g, spots, o) => {
      o = Object.assign({ see: 2, sink: 0.05 }, o); if (!spots.length) return null;
      const m = CS.instances(g, CS.mat({ sway: o.sway, bend: o.bend === undefined ? o.sway >= 0.04 : o.bend, see: o.see || undefined }), spots.map(s => ({ m: CS.matrix(s[0], (s[4] === undefined ? K.y(s[0], s[1]) : s[4]) - o.sink, s[1], 0, s[2] || 0, 0, s[3] || 1) })), o.cast); root.add(m); return m;
    };
    /* places to plant things: { n, x, z, r, gap, size: [from, to], seed, ok(x, z, height, slope) } */
    K.scatter = o => {
      o = Object.assign({ n: 20, x: 0, z: 0, r: W.half - 6, gap: 2, size: [0.8, 1.2], seed: 7, ok: () => true }, o); const rnd = CS.rng(o.seed), out = [];
      for (let i = 0; i < o.n * 40 && out.length < o.n; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * o.r, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, s = W.slopeAt(x, z);
        if (out.some(q => Math.hypot(q[0] - x, q[1] - z) < o.gap) || !o.ok(x, z, K.y(x, z), Math.hypot(s.x, s.z))) continue;
        out.push([x, z, rnd() * TAU, lerp(o.size[0], o.size[1], rnd())]);
      }
      return out;
    };

    /* ---------- things to stand on. top is the height of the surface, h how thick it is ---------- */
    const hard = (K.hard = c => CS.col.add(c));
    const flags = o => ({ thin: o.thin, oneWay: o.oneWay, slip: o.slip, slow: o.slow, tag: o.tag });
    K.plate = o => (o.geo ? o.geo : CS.tone(o.r ? CS.spin([[o.r * 0.9, -o.h], [o.r, -o.h * 0.78], [o.r, -o.h * 0.2], [o.r * 0.95, 0]], o.r > 3 ? 44 : 30) : CS.roundBox(o.w, o.h, o.d, Math.min(0.3, o.h * 0.4)).translate(0, -o.h / 2, 0), CS.shade(o.color || pal.a, -0.18), o.color || pal.a));
    /* a box: { x, z, top, w, d, h, yaw, color, geo } or, with r instead of w and d, a round one. geo: your own shape, with its surface at y = 0. geo: null for no shape */
    K.block = o => {
      o = Object.assign({ w: 4, d: 4, h: 1, yaw: 0 }, o); if (o.top === undefined) o.top = K.y(o.x, o.z) + o.h;
      if (o.geo !== null) K.deco(K.plate(o), o.x, o.top, o.z, o.yaw);
      return hard(Object.assign(o.r ? { type: 'cyl', x: o.x, z: o.z, r: o.r, y0: o.top - o.h, y1: o.top } : { type: 'box', x: o.x, z: o.z, hx: o.w / 2, hz: o.d / 2, yaw: o.yaw, y0: o.top - o.h, y1: o.top }, flags(o)));
    };
    /* a ramp or a sloping bridge from a to b, both [x, y, z] on its surface: { a, b, w, h, color, geo: null to hide it } */
    K.slope = o => {
      o = Object.assign({ w: 3, h: 0.5 }, o); const [ax, ay, az] = o.a, [bx, by, bz] = o.b, len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az), x = (ax + bx) / 2, z = (az + bz) / 2;
      if (o.geo !== null) { const s = Math.hypot(len, by - ay), g = o.geo || CS.tone(CS.roundBox(o.w, o.h, s, 0.16).translate(0, -o.h / 2, 0), CS.shade(o.color || pal.a, -0.18), o.color || pal.a); K.deco(g, x, (ay + by) / 2, z, yaw, 1, -Math.atan2(by - ay, len)); }
      return hard(Object.assign({ type: 'ramp', x, z, hx: o.w / 2, hz: len / 2, yaw, y0: Math.min(ay, by) - (o.deep || o.h + 0.6), ya: ay, yb: by }, flags(o)));
    };
    /* the wall of a cup, bowl or arena: { x, z, r0, r1, y0, y1, gap: [angle, half width] }. No shape of its own */
    K.ring = o => hard(Object.assign({ type: 'ring', x: o.x, z: o.z, r0: o.r0, r1: o.r1, y0: o.y0, y1: o.y1, gap: o.gap }, flags(o)));
    /* a rounded heap you can walk up: { x, z, r, y0, h, p }. No shape of its own */
    K.dome = o => hard(Object.assign({ type: 'dome', x: o.x, z: o.z, r: o.r, y0: o.y0, h: o.h, p: o.p }, flags(o)));
    /* a thin post nobody can walk through, that the camera ignores */
    K.post = (x, z, r, h, y) => { y = y === undefined ? K.y(x, z) : y; return hard({ type: 'cyl', x, z, r: r || 0.3, y0: y - 1, y1: y + (h || 4), thin: true }); };

    /* ---------- people, aligners and mints ---------- */
    /* { hat, x, z, y, yaw, color, say: [[test, text], ...] } */
    K.person = o => { W.cast.push(Object.assign({ at: [o.x, o.z] }, o)); };
    /* key must be one of the world's keys. { at: [x, y, z] or pos(), place: 'On the cake', unlocked(), hint(), locked() } */
    K.item = (key, o) => { const at = o.at ? V(...o.at) : null; W.specs[key] = Object.assign({ kind: W.def.kind || 'day', pos: () => at }, o); };
    /* y is the ground the mint hovers over */
    K.mint = (x, z, y) => { W.spots.push({ x, y: (y === undefined ? K.y(x, z) : y) + 1, z }); };
    K.mintLine = (a, b, n, up) => { for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) : 0, x = lerp(a[0], b[0], k), z = lerp(a[a.length - 1], b[b.length - 1], k); K.mint(x, z, a.length > 2 ? lerp(a[1], b[1], k) + (up ? Math.sin(k * Math.PI) * up : 0) : undefined); } };
    K.mintRing = (x, z, r, n, y, from) => { for (let i = 0; i < n; i++) { const a = (from || 0) + (i / n) * TAU; K.mint(x + Math.cos(a) * r, z + Math.sin(a) * r, y); } };

    /* ---------- signposts: boards [[text, towards x, towards z], ...] ---------- */
    K.sign = (x, z, boards, o) => {
      o = Object.assign({ post: pal.d, board: '#FFFFFF' }, o); const y = o.y === undefined ? K.y(x, z) : o.y;
      K.deco(P(CS.spin([[0.15, 0], [0.12, 3.5], [0.2, 3.55], [0.02, 3.8]], 9), o.post), x, y - 0.1, z);
      boards.forEach(([text, tx, tz], i) => {
        const t = CS.words(text, { size: 58, weight: 600, back: o.board, pad: 34 }), w = Math.max(2.6, (t.w / t.h) * 0.7), hh = 0.74, s = new THREE.Shape(), ry = Math.atan2(-(tz - z), tx - x), b = K.group(x, y + 2.95 - i * 0.86, z, ry);
        s.moveTo(-0.5, -hh / 2); s.lineTo(w - 0.3, -hh / 2); s.lineTo(w + 0.15, 0); s.lineTo(w - 0.3, hh / 2); s.lineTo(-0.5, hh / 2);
        b.add(CS.mesh(P(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.07), o.board), M));
        for (const f of [1, -1]) { const l = new THREE.Mesh(new THREE.PlaneGeometry((t.w / t.h) * 0.62, 0.62), new THREE.MeshLambertMaterial({ map: t.map })); l.position.set(w / 2 - 0.12, 0, 0.078 * f); if (f < 0) l.rotation.y = Math.PI; b.add(l); }
      });
      hard({ type: 'cyl', x, z, r: 0.25, y0: y - 1, y1: y + 3.6, thin: true });
    };
    /* words standing on their own: { x, y, z, yaw, size: height in metres, color, both: readable from behind too } */
    K.text = (text, o) => {
      o = Object.assign({ size: 1, yaw: 0, color: '#FFFFFF' }, o); const t = CS.words(text, { size: 110, color: o.color, weight: 800 }), m = new THREE.Mesh(new THREE.PlaneGeometry((t.w / t.h) * o.size * 1.3, o.size * 1.3), new THREE.MeshBasicMaterial({ map: t.map, transparent: true, depthWrite: false, side: o.both ? THREE.DoubleSide : THREE.FrontSide }));
      m.position.set(o.x, o.y, o.z); m.rotation.y = o.yaw; m.renderOrder = 3; root.add(m); return m;
    };

    /* ---------- the crooked landmark, and the way to the boss ---------- */
    /* { set(k): 0 is crooked, 1 is straight. eye, look: [x, y, z], where to watch it from } */
    K.tower = o => { W.tower = o; };
    /* { need: aligners before it opens, open(now), eye, look, text, goal: [x, y, z] } */
    K.way = o => { W.way = Object.assign({ need: 5 }, o); };

    /* called once, after the world file has finished */
    K.finish = () => { for (const k in bins) { const m = CS.mesh(CS.merge(bins[k]), M); root.add(m); delete bins[k]; } };
    CS.kitParts.forEach(f => f(K, W, G));
    return K;
  };
})();
