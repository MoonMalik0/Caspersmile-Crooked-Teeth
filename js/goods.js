/* The products as 3D models. Only the first one, the Dental Impression Kit, is used here: it is what holds the sweets still in the mazes. Shapes and print are copied by eye from the photos on
   their pages in the shop, so check them against the real thing before the game goes public.
   CS.makeGood(i): the whole product, just fitting inside a ball of radius 1.
   CS.goodPart(name): one piece of it for the games, its longest side 1: tray, led, pen, puller, chewie, sonic, tablet, bottle, brush. */
(function () {
  'use strict';
  const CS = window.CS;
  const { lerp, smooth, clamp, TAU } = CS;
  const BLUE = '#0092FF', WHITE = '#F7F9FC', PI = Math.PI, FONT = 'Outfit, system-ui, sans-serif', PLAIN = 'Arial, Helvetica, sans-serif';

  /* ---------- a small photo studio for them to reflect, and what they are made of ---------- */
  let M = null;
  function mats() {
    if (M) return M;
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16);
    CS.paint(g, (x, y) => (y > 0 ? CS.mix('#B9CFEA', '#F4F9FF', smooth(0, 8, y)) : CS.mix('#B9CFEA', '#7F9CC6', smooth(0, -7, y))));
    s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const lamp = (x, y, z, w, h, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    lamp(-5, 6, 5, 4, 6, 4.5); lamp(7, 3, 1, 1.6, 8, 4); lamp(0, 3, -8, 9, 1.4, 2);
    const p = new THREE.PMREMGenerator(CS.game.renderer), envMap = p.fromScene(s, 0.015).texture; p.dispose();
    const std = o => new THREE.MeshStandardMaterial(Object.assign({ envMap, envMapIntensity: 0.5, roughness: 0.5, vertexColors: true }, o));
    return (M = { std, envMap, solid: std(), gloss: std({ roughness: 0.2, envMapIntensity: 0.6 }), metal: std({ color: '#C4CAD6', metalness: 1, roughness: 0.2, envMapIntensity: 1.25 }), clear: CS.clearMat({ alpha: 0.2, edge: 0.7, tint: '#DCEEFC', rim: '#FFFFFF' }), smoke: CS.clearMat({ alpha: 0.34, edge: 0.6, tint: '#9FB2C6', rim: '#EAF3FB' }), frost: CS.frostMat() });
  }

  /* ---------- print ---------- */
  const TEX = {};
  /* w x h in the units it is drawn in, px: how many pixels wide. Drawn once, the first time it is needed */
  function ink(key, w, h, px, draw) {
    if (TEX[key]) return TEX[key]; const c = CS.canvas(px, Math.round((px * h) / w)), g = c.getContext('2d'); g.scale(px / w, px / w); g.textBaseline = 'alphabetic'; draw(g, w, h); return (TEX[key] = CS.texture(c));
  }
  const logo = (g, cx, cy, w, color) => { const k = w / 214, b = CS.brand; g.save(); g.translate(cx - w / 2, cy - 17 * k); g.scale(k, k); g.fillStyle = color; g.fill(new Path2D(b.ghostBody + b.ghostSmile)); b.word.forEach(d => g.fill(new Path2D(d))); g.restore(); };
  const mark = (g, cx, cy, h, color) => { const k = h / 33.5, b = CS.brand; g.save(); g.translate(cx - 14.45 * k, cy - h / 2); g.scale(k, k); g.fillStyle = color; g.fill(new Path2D(b.ghostBody + b.ghostSmile)); g.restore(); };
  const say = (g, t, x, y, size, color, o) => { o = o || {}; g.save(); g.translate(x, y); if (o.turn) g.rotate(o.turn); g.font = (o.w || 600) + ' ' + size + 'px ' + (o.font || FONT); g.fillStyle = color; g.textAlign = o.align || 'left'; if (o.sx) g.scale(o.sx, 1); g.fillText(t, 0, 0); g.restore(); };
  const fade = (g, x0, y0, x1, y1, stops) => { const f = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([k, c]) => f.addColorStop(k, c)); return f; };
  /* the vertical words on the foam cleaner and its box */
  const upright = (g, x, y, k, c) => { say(g, 'aligner', x - 0.1 * k, y, 1.04 * k, c, { turn: PI / 2, w: 400 }); say(g, 'Cleaner+Whitening', x + 0.72 * k, y + 0.03 * k, 0.375 * k, c, { turn: PI / 2, w: 400 }); };
  /* a thin drawing of an aligner, as on the carton */
  const sketch = (g, cx, cy, r, c) => { g.save(); g.translate(cx, cy); g.strokeStyle = c; g.lineWidth = r * 0.05; for (let i = 0; i < 13; i++) { const a = PI * (0.06 + (i / 12) * 0.88), x = Math.cos(a) * r, y = -Math.sin(a) * r * 0.55; g.beginPath(); g.ellipse(x, y, r * 0.13, r * 0.17, -a, 0, TAU); g.stroke(); } g.restore(); };

  /* ---------- shapes ---------- */
  /* makes sure a closed shape faces outwards */
  const outward = g => {
    const p = g.attributes.position, ix = g.index.array; let v = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < ix.length; i += 3) { a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); c.fromBufferAttribute(p, ix[i + 2]); v += a.dot(b.cross(c)); }
    if (v < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } g.computeVertexNormals(); return g;
  };
  /* a smooth closed outline through some points, as n evenly spaced [x, y] */
  const outline = (pts, n) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.5).getSpacedPoints(n).slice(0, n).map(p => [p.x, p.y]);
  /* a pillow: flat at the back, domed at the front, facing +z. steps: [how far forward, how big] */
  const PILLOW = [[-1, 0.9], [-0.94, 0.965], [-0.7, 0.995], [-0.3, 1], [0, 1], [0.3, 0.985], [0.56, 0.94], [0.76, 0.85], [0.9, 0.68], [0.98, 0.42], [1, 0.14]];
  const pillow = (o, d, steps) => outward(CS.loft((steps || PILLOW).map(([z, k]) => o.map(([x, y]) => [x * k, y * k, z * d])), true, true));
  /* a flat shape with thickness, facing +z and smooth round the edge */
  const slab = (o, d) => pillow(o, d / 2, [[-1, 0.97], [-0.7, 1], [0.7, 1], [1, 0.97]]);
  const flat = (shape, d) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: d * 0.2, bevelSize: d * 0.2, bevelSegments: 2, curveSegments: 14 });
  const rod = (r, len, n) => new THREE.CylinderGeometry(r, r, len, n || 20);
  /* a softly squared bar standing up: rows of [half width, height] */
  const bar = (rows, n, deep) => outward(CS.loft(rows.map(([r, y]) => Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * TAU, c = Math.cos(a), s = Math.sin(a), e = 2 / n; return [Math.sign(c) * Math.pow(Math.abs(c), e) * r, y, Math.sign(s) * Math.pow(Math.abs(s), e) * r * (deep || 1)]; })), true, true));

  /* ---------- putting one together ---------- */
  function builder() {
    const S = { solid: [], gloss: [], metal: [], clear: [], smoke: [], frost: [] }, prints = [], stack = [new THREE.Matrix4()], top = () => stack[stack.length - 1], B = { S, prints };
    for (const k in S) B[k] = (g, c) => { CS.paint(g, c || '#FFFFFF'); g.applyMatrix4(top()); S[k].push(g); return B; };
    const lay = film => (tex, w, h, ...m) => { const g = new THREE.PlaneGeometry(w, h); if (m.length) CS.put(g, ...m); g.applyMatrix4(top()); prints.push([g, tex, film]); return B; };
    B.print = lay(false); B.film = lay(true);      // print on something solid, print on something you can see through
    B.wrap = (tex, g, film) => { g.applyMatrix4(top()); prints.push([g, tex, film]); return B; };
    B.at = (m, fn) => { stack.push(top().clone().multiply(CS.matrix(...m))); fn(); stack.pop(); return B; };
    /* a carton: faces with something printed on them get it, the rest are plain */
    B.carton = (w, h, d, color, f) => {
      B.solid(CS.roundBox(w, h, d, 0.05), color); const e = 0.012, at = { front: [w, h, 0, 0, d / 2 + e], back: [w, h, 0, 0, -d / 2 - e, 0, PI], right: [d, h, w / 2 + e, 0, 0, 0, PI / 2], left: [d, h, -w / 2 - e, 0, 0, 0, -PI / 2], top: [w, d, 0, h / 2 + e, 0, -PI / 2] };
      for (const k in f) { const [a, b, ...m] = at[k]; B.print(f[k], a - 0.05, b - 0.05, ...m); } return B;
    };
    return B;
  }
  /* o.ball: fit inside a ball of radius 1, else its longest side becomes 1 */
  function finish(B, ball) {
    const m = mats(), parts = []; for (const k in B.S) if (B.S[k].length) parts.push([CS.merge(B.S[k]), m[k], k]);
    B.prints.forEach(([g, map, film]) => { if (!map.csMat) map.csMat = m.std({ map, vertexColors: false, transparent: true, depthWrite: false, roughness: 0.55, envMapIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); parts.push([g, map.csMat, film ? 'film' : 'print']); });
    const box = new THREE.Box3(), c = new THREE.Vector3(), v = new THREE.Vector3(); parts.forEach(([g]) => { g.computeBoundingBox(); box.union(g.boundingBox); }); box.getCenter(c); let r = 0;
    if (ball) parts.forEach(([g]) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) r = Math.max(r, v.fromBufferAttribute(p, i).distanceToSquared(c)); }); else { box.getSize(v); r = Math.pow(Math.max(v.x, v.y, v.z), 2); }
    const k = 1 / Math.sqrt(r); parts.forEach(([g]) => { g.translate(-c.x, -c.y, -c.z).scale(k, k, k); g.computeBoundingSphere(); }); return { parts, low: (box.min.y - c.y) * k, high: (box.max.y - c.y) * k, k };
  }
  const ORDER = { solid: 0, gloss: 0, metal: 0, print: 1, frost: 3, clear: 4, smoke: 4, film: 5 };
  function group(d) {
    const g = new THREE.Group(); d.parts.forEach(([geo, mat, k]) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = ORDER[k]; m.castShadow = ORDER[k] === 0 || k === 'frost'; m.userData.keep = true; g.add(m); }); g.low = d.low; g.high = d.high; return g;
  }

  /* ==================== the pieces ==================== */
  const D = {};
  /* the blue impression tray with its putty. The handle points to +z */
  D.tray = B => {
    const s = new THREE.Shape(); s.moveTo(-1.08, 0.98); s.bezierCurveTo(-1.3, -0.45, -0.78, -1.2, 0, -1.2); s.bezierCurveTo(0.78, -1.2, 1.3, -0.45, 1.08, 0.98); s.quadraticCurveTo(0.55, 0.8, 0, 0.62); s.quadraticCurveTo(-0.55, 0.8, -1.08, 0.98);
    const h = new THREE.Shape(); h.moveTo(-0.36, 0); h.lineTo(-0.25, 1.35); h.quadraticCurveTo(-0.22, 1.62, 0, 1.62); h.quadraticCurveTo(0.22, 1.62, 0.25, 1.35); h.lineTo(0.36, 0); h.closePath(); const o = new THREE.Path(); o.absarc(0, 1.36, 0.085, 0, TAU, true); h.holes.push(o);
    B.gloss(flat(s, 0.09).rotateX(-PI / 2), '#0F5BDD').gloss(flat(h, 0.12).rotateX(PI / 2).rotateX(-0.1).translate(0, 0.12, 1.1), '#0F5BDD');
    /* the rim that holds the putty in */
    const at = (t, q) => { const a = PI * t, c = Math.cos(a), n = Math.sin(a); return [-Math.sign(c) * Math.pow(Math.abs(c), 0.72) * q, -0.9 + Math.pow(n, 0.8) * (q + 1.02)]; };
    const ribbon = (f, rows, cols) => { const pos = [], idx = []; for (let i = 0; i <= rows; i++) for (let j = 0; j < cols; j++) pos.push(...f(i / rows, j / cols)); for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = a + cols, d = b + cols; idx.push(a, b, c, b, d, c); } for (const [r, w] of [[0, 1], [rows, -1]]) for (let j = 1; j < cols - 1; j++) idx.push(r * cols, r * cols + (w > 0 ? j + 1 : j), r * cols + (w > 0 ? j : j + 1)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return outward(g); };
    B.gloss(ribbon((t, v) => { const a = v * TAU, [x, z] = at(t, 1.03 + Math.cos(a) * 0.035); return [x, 0.26 + Math.sin(a) * 0.24, z]; }, 60, 8), '#1467E8');
    /* the putty, with a dent for every tooth */
    B.solid(ribbon((t, v) => {
      const a = v * TAU, up = Math.sin(a), out = Math.cos(a), end = Math.pow(Math.sin(PI * clamp(t, 0.012, 0.988)), 0.16), tooth = 0.5 + 0.5 * Math.cos(t * TAU * 13), [x, z] = at(t, 0.74 + out * 0.27 * end + (CS.noise(t * 22, v * 5) - 0.5) * 0.07);
      const dent = up > 0 ? Math.pow(up, 6) * (0.2 + 0.13 * tooth) : 0; return [x, 0.3 + (up > 0 ? up * 0.42 - dent : up * 0.22) * end + (CS.noise(t * 17 + 4, v * 4) - 0.5) * 0.05, z];
    }, 150, 26), (x, y) => CS.mix('#0E6FD8', '#2C9BF6', smooth(0.25, 0.62, y)));
    B.solid(new THREE.SphereGeometry(1, 28, 14).scale(0.56, 0.24, 0.5).translate(0, 0.14, 0.12), '#1C86EC');
  };
  /* a tub of putty. word: Base or Catalyst */
  D.tub = (B, word, turn) => {
    B.solid(CS.spin([[0.54, 0], [0.6, 0.05], [0.6, 0.42]], 32), (x, y) => CS.mix('#C9D6E8', WHITE, smooth(0, 0.3, y))).gloss(CS.spin([[0.64, 0.42], [0.67, 0.45], [0.67, 0.6], [0.63, 0.65]], 36), WHITE).gloss(CS.roundBox(0.3, 0.07, 0.2, 0.03).translate(Math.sin(turn + 2.4) * 0.72, 0.58, Math.cos(turn + 2.4) * 0.72), WHITE);
    B.print(ink('tub' + word, 2, 2, 256, g => { mark(g, 1, 0.72, 0.62, BLUE); say(g, word, 1, 1.5, 0.4, BLUE, { align: 'center', w: 600 }); }), 1.16, 1.16, 0, 0.662, 0, -PI / 2, turn, 0);
  };
  /* the whitening light. Stands up, facing +z */
  const LED = [[-1.43, 1.74], [-0.95, 1.7], [-0.2, 1.53], [0.42, 1.34], [0.86, 1.52], [1.38, 1.76], [1.41, 1.2], [1.47, 0.6], [1.55, 0], [1.5, -0.55], [1.2, -1.2], [0.6, -1.66], [0, -1.76], [-0.6, -1.66], [-1.2, -1.2], [-1.5, -0.55], [-1.55, 0], [-1.47, 0.6], [-1.41, 1.2]];
  D.led = B => {
    B.gloss(pillow(outline(LED, 96), 0.52, [[-1, 0.86], [-0.9, 0.94], [-0.6, 0.985], [-0.2, 1], [0.1, 0.995], [0.4, 0.965], [0.66, 0.9], [0.85, 0.77], [0.96, 0.52], [1, 0.2]]), (x, y, z) => CS.mix('#CBD9EC', '#FFFFFF', smooth(-0.6, 0.1, z)));
    const cup = d => { const pos = [], n = 30, e = []; for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1; e.push([u * 1.68, 1.86 + 0.62 * Math.pow(Math.abs(u), 1.9)]); } const o = [...e, ...e.slice().reverse().map(([x, y]) => [x * 0.985, y + 0.1])]; return CS.put(slab(o, d), 0, 0, 0); };
    B.clear(cup(1.25)).clear(slab(outline([[-1.32, 1.6], [0, 1.4], [1.3, 1.6], [1.26, 2.02], [0, 1.9], [-1.28, 2.02]], 40), 0.7));
    for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5; B.gloss(new THREE.SphereGeometry(0.07, 10, 8).translate(u * 1.0, 1.72 + 0.14 * u * u, 0), '#6FD6FF'); }
    B.solid(CS.spin([[0.41, 0], [0.4, 0.03]], 40).rotateX(PI / 2).translate(-0.02, -0.22, 0.5), '#D3DEEC').gloss(CS.spin([[0.34, 0], [0.34, 0.06], [0.3, 0.1]], 40).rotateX(PI / 2).translate(-0.02, -0.22, 0.5), WHITE);
    B.print(ink('logoB', 214, 34, 1024, g => logo(g, 107, 17, 214, BLUE)), 1.95, 0.31, 0, 0.88, 0.5, -0.1);
  };
  /* the clear tray that goes in your mouth. Lies flat, open to -z */
  D.gum = B => { const g = CS.trayGeo({ I: 7.6, L: 7.2, C: 8.8, P1: 9.6, P2: 9.8, M1: 11.8, M2: 11.4 }, { I: 11, L: 11, C: 11, P1: 11, P2: 11, M1: 11, M2: 11 }, { pinch: 0.96, scallop: 0 }).translate(0, -1, -3).rotateY(PI).scale(0.0186, 0.03, 0.0186); B.clear(g).clear(CS.roundBox(0.7, 0.16, 0.3, 0.06).translate(0, 0.16, -0.78)); };
  /* a gel syringe. Lies along x, nozzle to -x */
  D.syringe = B => {
    const lie = (r, len, x) => rod(r, len, 20).rotateZ(PI / 2).translate(x, 0, 0);
    B.frost(CS.spin([[0.13, 0], [0.17, 0.08], [0.2, 0.5], [0.22, 0.62]], 18).rotateZ(-PI / 2).translate(-2.35, 0, 0)).smoke(lie(0.21, 1.5, -1.0)).solid(lie(0.13, 1.46, -1.0), '#C6D3E2').solid(lie(0.225, 0.12, -0.22), WHITE).frost(lie(0.17, 1.9, 0.75)).solid(lie(0.09, 1.86, 0.75), '#E6EDF5').frost(CS.roundBox(0.09, 0.3, 0.86, 0.04).translate(-0.1, 0, 0)).solid(lie(0.23, 0.08, 1.74), WHITE);
    B.film(ink('logoB', 214, 34, 1024, g => logo(g, 107, 17, 214, BLUE)), 1.12, 0.178, -1.02, 0.226, 0, -PI / 2);
  };
  /* the whitening pen. Stands up, brush at the top */
  D.pen = B => {
    B.frost(CS.spin([[0.2, 0], [0.255, 0.03], [0.262, 0.14], [0.255, 1.18]], 24)).solid(CS.spin([[0.15, 0.1], [0.15, 1.16]], 16), '#DCE7F3').frost(CS.spin([[0.262, 1.2], [0.27, 1.24], [0.27, 3.5], [0.25, 3.53]], 28)).solid(CS.spin([[0.17, 1.24], [0.17, 2.25], [0.172, 2.27], [0.172, 3.46]], 18), (x, y) => (y < 2.26 ? CS.color('#E4EDF7') : CS.color('#CFDDEC'))).frost(CS.spin([[0.235, 3.53], [0.235, 4.0], [0.22, 4.04]], 24)).solid(CS.spin([[0.13, 3.53], [0.13, 4.0]], 14), '#E6EEF7');
    B.gloss(CS.spin([[0.205, 4.04], [0.195, 4.1], [0.135, 4.58], [0.12, 4.62]], 24), WHITE).solid(bar([[0.1, 4.6], [0.115, 4.72], [0.125, 5.02], [0.12, 5.06]], 3, 0.45), '#FFFFFF');
    B.film(ink('logoB', 214, 34, 1024, g => logo(g, 107, 17, 214, BLUE)), 1.32, 0.21, 0, 2.55, 0.274, 0, 0, PI / 2);
  };
  D.penBox = B => B.carton(1.02, 5.5, 0.92, '#1273D6', { front: ink('penbox', 1.02, 5.5, 256, (g, w, h) => { g.fillStyle = fade(g, 0, 0, w, h, [[0, '#1A86EA'], [1, '#0F6CCB']]); g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2); g.rotate(-PI / 2); mark(g, -1.62, 0, 0.62, '#FFFFFF'); const b = CS.brand, k = 0.0152; g.save(); g.translate(-1.2 - 41 * k, -0.43); g.scale(k, k); g.fillStyle = '#FFFFFF'; b.word.forEach(d => g.fill(new Path2D(d))); g.restore(); say(g, 'Teeth whitening pen', -1.2, 0.33, 0.27, '#FFFFFF', { w: 500 }); }), right: ink('penside', 1, 6, 32, (g, w, h) => { g.fillStyle = '#0E63BE'; g.fillRect(0, 0, w, h); }) });
  /* the tool for taking aligners out. Lies flat along x, hook at +x */
  D.puller = (B, c) => {
    const ring = [], n = 44; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; ring.push(new THREE.Vector3(-1.35 + Math.cos(a) * 0.66, 0, Math.sin(a) * 0.48)); }
    const tube = (pts, r, k, closed) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), k, r, 10, closed);
    B.gloss(tube(ring.slice(0, n), 0.12, 60, true).scale(1, 1.15, 1), c);
    B.gloss(bar([[0.19, 0], [0.15, 0.25], [0.115, 0.8], [0.09, 1.7], [0.075, 2.02], [0.05, 2.06]], 3.4, 1.25).rotateZ(-PI / 2).translate(-0.72, 0, 0), c).gloss(tube([[1.24, 0, 0], [1.4, 0.02, 0.02], [1.5, 0.1, 0.03], [1.49, 0.21, 0.03]].map(p => new THREE.Vector3(...p)), 0.066, 12, false), c).gloss(new THREE.SphereGeometry(0.085, 12, 10).translate(1.48, 0.23, 0.03), c);
  };
  /* a chewie: a soft ribbed cylinder, along x */
  D.chewie = B => { const n = 48, ring = (r, y, k) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, q = r * (1 + k * Math.cos(a * 12)); return [Math.cos(a) * q, y, Math.sin(a) * q]; }); B.solid(outward(CS.loft([ring(0.12, -0.72, 0), ring(0.24, -0.74, 0.02), ring(0.29, -0.7, 0.05), ring(0.3, 0, 0.05), ring(0.29, 0.7, 0.05), ring(0.24, 0.74, 0.02), ring(0.12, 0.72, 0)], true, true)).rotateZ(PI / 2), (x, y, z) => CS.mix('#D9DDE0', '#FFFEFA', smooth(-0.3, 0.2, y))); for (const s of [1, -1]) B.solid(rod(0.085, 0.02, 14).rotateZ(PI / 2).translate(s * 0.745, 0, 0), '#9AA6B4'); };
  /* the frosted case with one line of logo along the hinge, shut, lying flat with the hinge at +z */
  D.case = B => {
    const c = CS.makeCase(); c.open(0); c.group.updateMatrixWorld(true); c.group.traverse(m => { if (m.isMesh && m.material === c.mat) B.frost(m.geometry.clone().applyMatrix4(m.matrixWorld)); });
    B.film(ink('logoB', 214, 34, 1024, g => logo(g, 107, 17, 214, BLUE)), 1.16, 0.184, 0, 0.752, -0.36, -PI / 2, PI, 0);
  };
  /* the ultrasonic cleaner */
  D.sonic = B => {
    B.gloss(CS.spin([[1.6, 0.03], [1.84, 0.05], [2.0, 0.2], [2.09, 0.46], [2.09, 0.62], [2.06, 0.65]], 64), (x, y) => CS.mix('#C2D1E6', '#F2F6FB', smooth(0, 0.42, y))).solid(CS.spin([[2.05, 0.64], [2.05, 0.69]], 64), '#B9C7DB');
    B.gloss(CS.spin([[2.07, 0.69], [2.09, 0.73], [2.06, 1.2], [2.02, 1.9], [1.97, 2.6], [1.945, 2.94], [1.92, 2.96]], 64), WHITE).metal(CS.spin([[1.93, 2.95], [1.965, 2.97], [1.965, 3.05], [1.93, 3.07]], 64));
    B.gloss(CS.spin([[1.94, 3.07], [1.975, 3.1], [1.97, 3.26], [1.88, 3.44], [1.66, 3.57], [1.36, 3.63], [1.26, 3.62], [1.24, 3.56]], 64), WHITE).gloss(CS.spin([[1.25, 3.56], [0.5, 3.575], [0.001, 3.58]], 48), (x, y, z) => CS.mix('#7C74E8', '#33456E', smooth(0.2, 1.2, Math.hypot(x, z))));
    /* the silver V under the lid */
    const pos = [], idx = [], n = 28, rows = 6, wide = 0.6; for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, a = u * wide, deep = 0.8 * Math.pow(1 - Math.abs(u), 1.25); for (let j = 0; j <= rows; j++) { const y = 2.96 - (j / rows) * deep, r = (y > 2.6 ? lerp(1.97, 1.945, (y - 2.6) / 0.34) : lerp(2.02, 1.97, (y - 1.9) / 0.7)) + 0.012; pos.push(Math.sin(a) * r, y, Math.cos(a) * r); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j, b = a + rows + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); B.metal(g);
    B.print(ink('drop', 1, 1.4, 256, c => { c.fillStyle = fade(c, 0, 0, 0, 1.4, [[0, '#CFDDF0'], [1, '#A9C1E4']]); c.beginPath(); c.moveTo(0.5, 0.04); c.bezierCurveTo(0.6, 0.36, 0.95, 0.56, 0.95, 0.9); c.arc(0.5, 0.9, 0.45, 0, PI); c.bezierCurveTo(0.05, 0.56, 0.4, 0.36, 0.5, 0.04); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(0.5, 0.9, 0.3, 0, TAU); c.fill(); }), 0.62, 0.868, 0, 1.24, 2.075, -0.05);
  };
  /* a cleansing tablet, lying flat */
  D.tablet = B => {
    B.solid(CS.spin([[0.46, 0], [0.54, 0.035], [0.56, 0.08], [0.56, 0.12], [0.54, 0.165], [0.46, 0.2]], 36), (x, y) => CS.mix('#B9CBE0', '#EDF4FB', smooth(0, 0.16, y)));
    const t = ink('tab', 2, 2, 256, g => { g.beginPath(); g.arc(1, 1, 0.96, 0, TAU); g.clip(); g.fillStyle = '#E9F2FB'; g.fillRect(0, 0, 2, 2); const R = CS.rng(7); for (let i = 0; i < 900; i++) { g.fillStyle = i % 3 ? 'rgba(255,255,255,.8)' : 'rgba(150,180,214,.55)'; const s = 0.012 + R() * 0.028; g.fillRect(R() * 2, R() * 2, s, s); } });
    B.wrap(t, new THREE.CircleGeometry(0.47, 32).rotateX(-PI / 2).translate(0, 0.204, 0)).wrap(t, new THREE.CircleGeometry(0.47, 32).rotateX(PI / 2).translate(0, -0.004, 0));
  };
  /* the foam cleaner. Stands up, label to +z */
  D.bottle = B => {
    const foot = '#1656C8';
    B.gloss(CS.spin([[0.58, 0], [0.7, 0.025], [0.74, 0.1], [0.74, 3.32], [0.735, 3.42]], 48), (x, y) => CS.mix('#C8D8EC', WHITE, smooth(0, 0.35, y))).solid(CS.spin([[0.7, 3.42], [0.7, 3.46]], 40), '#8C9DB4');
    B.wrap(ink('foam', 4.65, 3.32, 1024, (g, w, h) => {
      const a = h - 2.98, b = h - 0.78, c = w / 2; g.clearRect(0, 0, w, h); g.fillStyle = fade(g, c - 1.3, a, c + 1.2, b, [[0, '#0A55D2'], [0.42, '#0B8AF0'], [1, '#12C4F4']]); g.fillRect(0, a, w, b - a);
      logo(g, c, a + 0.3, 0.98, '#FFFFFF'); upright(g, c - 0.3, a + 0.6, 0.45, '#FFFFFF'); say(g, 'CLEANER+WHITENING', c, b + 0.22, 0.125, foot, { align: 'center', w: 600 }); say(g, 'Kills 99.9% of bacteria', c, b + 0.37, 0.115, foot, { align: 'center', w: 500 }); say(g, '50ml', c, b + 0.54, 0.14, foot, { align: 'center', w: 500 });
      for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(c + 1.15, a + 0.25 + i * 0.07, 0.3 + ((i * 7) % 5) * 0.09, 0.022); }
    }), new THREE.CylinderGeometry(0.746, 0.746, 3.32, 64, 1, true).rotateY(PI).translate(0, 1.66, 0));
    B.solid(CS.spin([[0.66, 3.46], [0.64, 3.56], [0.5, 3.74], [0.3, 3.86], [0.2, 3.9], [0.2, 4.12]], 32), WHITE).gloss(CS.roundBox(0.5, 0.36, 0.86, 0.12).translate(0, 4.26, 0.1), WHITE);
    B.smoke(CS.spin([[0.735, 3.47], [0.735, 4.68], [0.71, 4.73], [0.6, 4.75], [0.001, 4.755]], 48));
  };
  D.foamBox = B => B.carton(1.62, 5.15, 1.2, '#F3F7FC', {
    front: ink('foambox', 1.62, 5.15, 512, (g, w, h) => { g.fillStyle = '#EEF4FB'; g.fillRect(0, 0, w, h); const e = h * 0.625; g.fillStyle = fade(g, w * 0.1, 0, w, e, [[0, '#0A3FC4'], [0.55, '#0B62E4'], [1, '#0A45CC']]); g.fillRect(0, 0, w, e); logo(g, w / 2, 0.42, 1.12, '#FFFFFF'); upright(g, 0.56, 0.96, 0.66, '#E3ECF8'); sketch(g, w * 0.42, e + 0.62, 0.52, '#8FA5C0'); say(g, 'CLEANER+WHITENING', w / 2, h - 0.72, 0.14, '#1656C8', { align: 'center', w: 500 }); say(g, 'Kills 99.9% of bacteria', w / 2, h - 0.52, 0.13, '#1656C8', { align: 'center', w: 500 }); say(g, '50ml', w / 2, h - 0.3, 0.16, '#1656C8', { align: 'center', w: 500 }); }),
    right: ink('foamside', 1.2, 5.15, 128, (g, w, h) => { g.fillStyle = fade(g, 0, 0, w, h, [[0, '#2AC6F2'], [0.6, '#1FA9EC'], [1, '#5FB0EA']]); g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 9; i++) g.fillRect(0.4 + (i % 2) * 0.16, 0.8 + i * 0.3, 0.05, 0.2); }), top: ink('foamtop', 1.62, 1.2, 32, (g, w, h) => { g.fillStyle = '#0B4FD6'; g.fillRect(0, 0, w, h); }), left: ink('foamleft', 1, 4, 32, (g, w, h) => { g.fillStyle = '#0A46C8'; g.fillRect(0, 0, w, h); })
  });
  /* the electric toothbrush. Stands up, bristles to +z */
  D.brush = B => {
    B.gloss(bar([[0.36, 0], [0.41, 0.04], [0.425, 0.3], [0.425, 4.6], [0.41, 4.95], [0.36, 5.18], [0.27, 5.3], [0.25, 5.32]], 2.7), (x, y) => CS.mix('#CFDCEC', WHITE, smooth(0, 0.7, y))).metal(CS.spin([[0.255, 5.31], [0.272, 5.33], [0.265, 5.41], [0.25, 5.43]], 32));
    B.gloss(CS.spin([[0.25, 5.43], [0.2, 5.68], [0.135, 6.2], [0.105, 6.8], [0.1, 7.2]], 24), WHITE).gloss(CS.put(slab(outline([[-0.1, -0.62], [-0.19, -0.36], [-0.2, 0.36], [0, 0.6], [0.2, 0.36], [0.19, -0.36], [0.1, -0.62]], 40), 0.15), 0, 7.68, 0), WHITE);
    for (let r = 0; r < 8; r++) for (let c = -1; c <= 1; c++) { const y = 7.22 + r * 0.125, x = c * 0.105; if ((r === 0 || r === 7) && c) continue; B.solid(rod(0.052, 0.42, 9).rotateX(PI / 2).translate(x, y, 0.28), (a, b, z) => CS.mix(c === 0 ? (r % 2 ? '#1E9BE6' : '#EAF6FF') : r % 3 === 1 ? '#F2FBFF' : '#35D3C0', '#FFFFFF', smooth(0.2, 0.52, z) * 0.18)); }
    B.metal(new THREE.TorusGeometry(0.2, 0.034, 10, 40).translate(0, 3.6, 0.42)).gloss(CS.spin([[0.17, 0], [0.16, 0.02]], 30).rotateX(PI / 2).translate(0, 3.6, 0.415), WHITE);
    B.print(ink('logoB', 214, 34, 1024, g => logo(g, 107, 17, 214, BLUE)), 0.66, 0.105, 0, 4.36, 0.428);
  };
  D.brushCase = B => {
    const o = [], r = 1, h = 2.55, n = 26; for (let i = 0; i <= n; i++) { const a = (i / n) * PI; o.push([Math.cos(a) * r, h + Math.sin(a) * r]); } for (let i = 1; i < 14; i++) o.push([-r, h - (i / 14) * 2 * h]); for (let i = 0; i <= n; i++) { const a = PI + (i / n) * PI; o.push([Math.cos(a) * r, -h + Math.sin(a) * r]); } for (let i = 1; i < 14; i++) o.push([r, -h + (i / 14) * 2 * h]);
    /* the shape shrinks by the same amount all round, not towards the middle */
    const inset = (z, q) => o.map(([x, y]) => { const c = clamp(y, -h, h), l = Math.hypot(x, y - c) || 1; return [(x / l) * (l - q), c + ((y - c) / l) * (l - q), z]; });
    B.gloss(outward(CS.loft([inset(-0.5, 0.3), inset(-0.46, 0.14), inset(-0.32, 0.03), inset(-0.02, 0), inset(0.2, 0.02), inset(0.34, 0.09), inset(0.45, 0.24), inset(0.51, 0.46), inset(0.54, 0.75), inset(0.545, 0.97)], true, true)), (x, y, z) => CS.mix('#C9D7E9', WHITE, smooth(-0.5, 0.05, z))).solid(CS.roundBox(0.05, 4.1, 0.16, 0.02).translate(1.02, 0, -0.02), '#D8E3F0');
    B.print(ink('logoB', 214, 34, 1024, g => logo(g, 107, 17, 214, BLUE)), 1.2, 0.19, 0, 0, 0.553, 0, 0, PI / 2);
  };
  /* the box of cleansing tablets */
  const spray = (g, w, h, seed, n, cx, cy) => { const R = CS.rng(seed); for (let i = 0; i < n; i++) { const a = R() * TAU, q = Math.pow(R(), 0.7), x = cx + Math.cos(a) * q * w * 0.62, y = cy + Math.sin(a) * q * h * 0.36, s = 0.006 + Math.pow(R(), 5) * 0.045; g.fillStyle = 'rgba(255,255,255,' + (0.25 + R() * 0.7).toFixed(2) + ')'; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); } };
  D.tabBox = B => B.carton(3.2, 4.7, 1.95, '#F1F5FA', {
    front: ink('tabs', 3.2, 4.7, 768, (g, w, h) => {
      g.fillStyle = fade(g, 0, 0, 0, h, [[0, '#F4F6FA'], [0.24, '#E4E7F1'], [0.36, '#9DACD4'], [0.48, '#3F6CB8'], [0.66, '#2C86C8'], [0.84, '#2FA2DC'], [1, '#1C86CC']]); g.fillRect(0, 0, w, h);
      const v = g.createRadialGradient(w * 0.66, h * 0.62, 0, w * 0.66, h * 0.62, w * 0.62); v.addColorStop(0, 'rgba(205,240,255,.85)'); v.addColorStop(1, 'rgba(205,240,255,0)'); g.fillStyle = v; g.fillRect(0, h * 0.3, w, h * 0.7); spray(g, w, h, 3, 1500, w * 0.66, h * 0.58); spray(g, w, h * 0.6, 9, 500, w * 0.8, h * 0.4);
      g.fillStyle = '#35ACE2'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.77, 0); g.quadraticCurveTo(w * 0.72, 0.06, w * 0.71, 0.2); g.quadraticCurveTo(w * 0.7, 0.36, w * 0.64, 0.37); g.lineTo(0, 0.37); g.fill(); say(g, 'Daily Care for Your Dental Appliances', 0.16, 0.24, 0.112, '#FFFFFF', { font: PLAIN, w: 700 });
      const T = '#33363D'; say(g, 'Aligner, Retainer & Denture', 0.17, 0.78, 0.213, T, { font: PLAIN, w: 700 }); say(g, 'Cleansing tablets', 0.17, 1.02, 0.213, T, { font: PLAIN, w: 700 }); say(g, 'Cleans | Whitens | Freshens', 0.17, 1.24, 0.118, T, { font: PLAIN, w: 700 }); g.fillStyle = T; g.fillRect(0.17, 1.33, w * 0.83, 0.018);
      g.beginPath(); g.roundRect(0.17, 1.47, 1.93, 0.17, 0.04); g.fill(); say(g, 'Eliminates 99.9% of Common Oral Bacteria', 0.23, 1.59, 0.086, '#FFFFFF', { font: PLAIN, w: 700 });
      ['Cleans and sterilizes in just 5 minutes', 'Removes tough tea, coffee, and tobacco stains', 'Eliminates odors and plaque for a fresh, clean feel'].forEach((t, i) => { say(g, t, 0.31, 1.88 + i * 0.125, 0.088, '#20242C', { w: 500 }); g.strokeStyle = '#20242C'; g.lineWidth = 0.012; g.beginPath(); g.moveTo(0.19, 1.82 + i * 0.125); g.lineTo(0.23, 1.85 + i * 0.125); g.lineTo(0.19, 1.88 + i * 0.125); g.stroke(); });
      g.fillStyle = '#F6FAFD'; g.strokeStyle = '#20242C'; g.lineWidth = 0.02; g.beginPath(); g.roundRect(0.27, 2.42, 0.74, 0.38, 0.06); g.fill(); g.stroke(); g.fillStyle = '#58B9E8'; g.fillRect(0.32, 2.48, 0.26, 0.26); ['Cleaner', 'Brighter', 'Fresher', 'Healthier'].forEach((t, i) => say(g, t, 0.63, 2.53 + i * 0.075, 0.066, '#20242C', { font: PLAIN, w: 700 }));
      g.save(); g.translate(0.86, 3.96); g.rotate(0.42); g.fillStyle = '#A9BACB'; g.beginPath(); g.ellipse(0, 0.09, 0.42, 0.2, 0, 0, TAU); g.fill(); g.fillStyle = '#EDF1F5'; g.beginPath(); g.ellipse(0, 0, 0.42, 0.2, 0, 0, TAU); g.fill(); g.restore();
      g.fillStyle = '#F7FBFE'; g.beginPath(); g.roundRect(2.5, 3.94, 0.46, 0.46, 0.04); g.fill(); g.fillStyle = '#23272F'; g.fillRect(2.5, 4.18, 0.46, 0.2); say(g, '120', 2.73, 4.13, 0.19, '#35ACE2', { font: PLAIN, w: 'italic 700', align: 'center' }); say(g, 'pcs', 2.73, 4.33, 0.16, '#FFFFFF', { font: PLAIN, w: 'italic 700', align: 'center' });
    }),
    left: ink('tabside', 1.95, 4.7, 256, (g, w, h) => { g.fillStyle = fade(g, 0, 0, 0, h, [[0, '#EEF1F6'], [0.16, '#DDE2EE'], [0.32, '#5F77A8'], [0.6, '#2B5C9E'], [1, '#2B84BC']]); g.fillRect(0, 0, w, h); const R = CS.rng(5); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(140,215,250,' + (0.12 + R() * 0.4).toFixed(2) + ')'; g.beginPath(); g.arc(R() * w, h * (0.42 + R() * 0.5), 0.02 + R() * 0.13, 0, TAU); g.fill(); } }),
    right: ink('tabright', 1.95, 4.7, 128, (g, w, h) => { g.fillStyle = fade(g, 0, 0, 0, h, [[0, '#EEF1F6'], [0.16, '#DDE2EE'], [0.34, '#5F77A8'], [0.62, '#2B5C9E'], [1, '#2B84BC']]); g.fillRect(0, 0, w, h); }),
    top: ink('tabtop', 3.2, 1.95, 256, (g, w, h) => { g.fillStyle = '#F2F6FA'; g.fillRect(0, 0, w, h); logo(g, w / 2, h / 2, 1.3, BLUE); })
  });
  /* the carton in the care pack, lying down along x with the print on top and in front */
  D.lieBox = B => {
    const w = 5.3, h = 1.62, d = 1.62, cut = w * 0.7, face = (key, to, draw) => ink(key, w, h, 768, g => { g.fillStyle = '#EEF3FA'; g.fillRect(0, 0, w, h); g.fillStyle = fade(g, 0, 0, to, h, [[0, '#0B52D2'], [0.6, '#0B62E4'], [1, '#0A45CC']]); g.fillRect(0, 0, to, h); draw(g); });
    B.solid(CS.roundBox(w, h, d, 0.05), '#0B52D2'); const e = 0.014;
    B.print(face('lietop', cut, g => { g.save(); g.translate(0.36, h / 2); g.rotate(-PI / 2); logo(g, 0, 0, 0.98, '#FFFFFF'); g.restore(); say(g, 'Cleaner+Whitening', 1.12, 0.58, 0.272, '#EAF2FF', { w: 400 }); say(g, 'aligner', 1.1, 1.2, 0.77, '#EAF2FF', { w: 400 }); sketch(g, cut + 0.76, 0.92, 0.5, '#8FA5C0'); say(g, 'CLEANER+WHITENING', cut + 0.8, 1.18, 0.12, '#1656C8', { align: 'center', w: 500 }); say(g, 'Kills 99.9% of bacteria', cut + 0.8, 1.33, 0.11, '#1656C8', { align: 'center', w: 500 }); say(g, '50ml', cut + 0.8, 1.49, 0.13, '#1656C8', { align: 'center', w: 500 }); }), w - 0.06, d - 0.06, 0, h / 2 + e, 0, -PI / 2);
    B.print(face('liefront', w, g => { [['WHITENING'], ['FRESHENS', 'BREATH'], ['KILLS VIRUSES', '& BACTERIA']].forEach((t, i) => { const x = 0.72 + i * 1.12, q = 0.24 + t.length * 0.13; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.02; g.beginPath(); g.roundRect(x, 0.3, q, 1.04, 0.1); g.stroke(); t.forEach((s, k) => say(g, s, x + 0.215 + k * 0.14, 1.25, 0.11, '#FFFFFF', { turn: -PI / 2, w: 500 })); }); }), w - 0.06, h - 0.06, 0, 0, d / 2 + e);
    B.print(ink('lieend', d, h, 256, (g, a, b) => { g.fillStyle = '#0B52D2'; g.fillRect(0, 0, a, b); logo(g, a / 2, b / 2, 1.2, '#FFFFFF'); }), d - 0.06, h - 0.06, -w / 2 - e, 0, 0, 0, -PI / 2);
  };

  /* ==================== the nine products ==================== */
  const WHOLE = [
    /* Dental Impression kit */
    B => {
      B.at([0, 2.52, -2.62, -0.13], () => B.carton(7.5, 5, 0.72, '#EDF2F8', { front: ink('kitbox', 7.5, 5, 768, (g, w, h) => { g.fillStyle = fade(g, 0, 0, w, h, [[0, '#F6F9FC'], [1, '#E3EAF3']]); g.fillRect(0, 0, w, h); say(g, 'Your smile’s', 0.5, 1.05, 0.66, '#2A86F0', { w: 600 }); say(g, 'new bestfriend', 0.5, 1.86, 0.66, '#2A86F0', { w: 600 }); mark(g, 6.72, 4.2, 0.82, '#2A86F0'); }) }));
      const tubs = [[-2.95, -1.35, 'Base', 1.2], [-1.45, -1.45, 'Catalyst', -0.3], [0.05, -1.45, 'Base', 0.7], [1.55, -1.5, 'Catalyst', 2.4], [0.02, 0.02, 'Base', 0.1], [0.62, 1.42, 'Catalyst', 0.8]];
      const rim = new THREE.Shape(), hole = new THREE.Path(), rr = (p, a, b, r) => { p.moveTo(-a + r, -b); p.lineTo(a - r, -b); p.quadraticCurveTo(a, -b, a, -b + r); p.lineTo(a, b - r); p.quadraticCurveTo(a, b, a - r, b); p.lineTo(-a + r, b); p.quadraticCurveTo(-a, b, -a, b - r); p.lineTo(-a, -b + r); p.quadraticCurveTo(-a, -b, -a + r, -b); };
      rr(rim, 3.86, 2.36, 0.4); rr(hole, 3.72, 2.22, 0.3); rim.holes.push(hole); B.clear(new THREE.ExtrudeGeometry(rim, { depth: 0.46, bevelEnabled: false, curveSegments: 6 }).rotateX(-PI / 2)).clear(CS.roundBox(7.5, 0.06, 4.5, 0.03).translate(0, 0.03, 0));
      tubs.forEach(([x, z, w, t]) => { B.at([x, 0.1, z], () => D.tub(B, w, t)); });
      B.at([-1.75, 0.3, 0.62, 0.1, -0.22, 0, 0.96], () => D.tray(B)); B.at([2.55, 0.42, 0.05, 0.1, 0.6, 0, 0.96], () => D.tray(B));
    },
    /* Teeth Whitening Kit */
    B => {
      const w = 6.8, h = 1.3, d = 3.3, wall = 0.13, shell = (H, f) => { B.solid(CS.roundBox(w, 0.12, d, 0.04).translate(0, 0.06, 0), WHITE); for (const s of [1, -1]) B.solid(CS.roundBox(w, H, wall, 0.04).translate(0, H / 2, s * (d - wall) / 2), WHITE).solid(CS.roundBox(wall, H, d, 0.04).translate(s * (w - wall) / 2, H / 2, 0), WHITE); B.solid(CS.roundBox(w - wall * 2, H - 0.16, d - wall * 2, 0.02).translate(0, H / 2 - 0.02, 0), '#E7EEF7'); f(H - 0.09); };
      /* the soft shadow round something that sits in the foam */
      const sunk = (key, draw) => ink(key, w, d, 512, g => { g.filter = 'blur(5px)'; g.fillStyle = 'rgba(92,120,164,.62)'; draw(g); g.filter = 'none'; });
      shell(h, y => {
        B.print(sunk('nest', g => { g.beginPath(); LED.forEach(([x, q], i) => g[i ? 'lineTo' : 'moveTo'](w / 2 - 1.62 + x * 0.73, d / 2 + 0.32 - q * 0.73)); g.fill(); g.beginPath(); g.ellipse(w / 2 + 1.75, d / 2 + 0.05, 1.12, 0.98, 0, 0, TAU); g.fill(); }), w - 0.3, d - 0.3, 0, y + 0.008, 0, -PI / 2);
        B.at([-1.62, y + 0.08, 0.3, -PI / 2, 0, 0, 0.66], () => D.led(B)); B.at([1.75, y + 0.02, 0.62, 0, PI, 0, 0.98], () => D.gum(B));
      });
      B.at([0, h, -d / 2, PI / 2 - 0.24], () => B.at([0, 0.02, -d / 2 + 0.02, 0, 0, 0], () => shell(0.8, y => { B.print(sunk('rack', g => { for (const z of [-0.95, 0, 0.95]) { g.beginPath(); g.roundRect(w / 2 - 2.7, d / 2 + z - 0.17, 5.1, 0.46, 0.22); g.fill(); } }), w - 0.3, d - 0.3, 0, y + 0.008, 0, -PI / 2); for (const z of [-0.95, 0, 0.95]) B.at([0.24, y + 0.16, z, 0, 0, 0, 1.18], () => D.syringe(B)); })));
    },
    /* Aligner Care Pack */
    B => {
      B.at([-1.45, 0.82, -1.5, 0, 0.4, 0], () => D.lieBox(B)); B.at([1.9, 0, -0.85, 0, PI - 0.42, 0, 1.75], () => D.case(B));
      B.clear(CS.spin([[1.02, 0], [1.1, 0.06], [1.12, 0.92]], 44).translate(-0.7, 0, 1.0)).clear(CS.spin([[1.18, 0.86], [1.2, 0.9], [1.2, 1.16], [1.12, 1.22], [0.001, 1.24]], 44).translate(-0.7, 0, 1.0));
      B.at([-0.78, 1.5, 0.95, 0, 0.95, 0.03, 0.95], () => D.chewie(B)); B.at([-0.52, 2.0, 1.02, 0, -0.35, 0.16, 0.95], () => D.chewie(B)); B.at([1.9, 0.14, 1.35, 0, 0.12, 0, 0.95], () => D.puller(B, '#A9CBEA')); B.at([1.75, 0.14, 2.3, 0, PI + 0.08, 0, 0.95], () => D.puller(B, '#F4F4EF'));
    },
    /* Teeth Whitening Pen */
    B => { B.at([-0.62, 0, 0.35, 0, 0.2, 0.07, 1.06], () => D.pen(B)); B.at([0.78, 2.75, -0.3, 0, -0.3, -0.05], () => D.penBox(B)); },
    /* UV Ultrasonic Cleaner */
    B => D.sonic(B),
    /* Cleansing tablets */
    B => { B.at([0, 2.35, 0], () => D.tabBox(B)); B.at([-1.5, 0.56, 1.62, PI / 2 - 0.2, 0.25, 0, 1.06], () => D.tablet(B)); B.at([-0.55, 0.52, 1.75, PI / 2 - 0.42, -0.22, 0, 1.06], () => D.tablet(B)); },
    /* Travel Case, never without an aligner */
    B => { B.at([0, 1.5, 0, 0, 0, 0], () => { const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)); const T = builder(); D.case(T); T.S.frost.forEach(g => B.frost(g.applyMatrix4(m))); T.prints.forEach(([g, t, f]) => B.wrap(t, g.applyMatrix4(m), f)); }); B.clear(CS.alignerGeo().clone().rotateX(0.62).translate(0.78, 0.36, 1.35)); },
    /* Aligner Cleaner + Whitener */
    B => { B.at([-0.75, 0, 0.55, 0, 0.16, 0], () => D.bottle(B)); B.at([0.95, 2.58, -0.55, 0, -0.34, 0], () => D.foamBox(B)); },
    /* Electric Sonic Toothbrush */
    B => { B.at([-1.0, 0, 0.3, 0, 0.14, 0], () => D.brush(B)); B.at([1.05, 3.55, -0.2, 0, -0.14, 0], () => D.brushCase(B)); }
  ];

  const made = {}, pieces = {};
  CS.makeGood = i => { if (!made[i]) { const B = builder(); WHOLE[i](B); made[i] = finish(B, true); } return group(made[i]); };
  /* color: only for the pull tool */
  CS.goodPart = (name, color) => { const key = name + (color || ''); if (!pieces[key]) { const B = builder(); D[name](B, color || '#A9CBEA'); pieces[key] = finish(B, false); } return group(pieces[key]); };
  CS.goodMats = mats;
})();
