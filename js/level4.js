/* Level 4, Bright Lines: a big stained tooth and the whitening pen. Draw a line from white to white and the part you closed off turns white.
   The stains bounce about in what is left. If one touches your line before it is closed, the line is gone. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, TAU } = CS;
  const P = CS.paint, C = 0.43, SPEED = 17.5, GOAL = 0.7, SLOW = 6;      // metres across a square, squares a second, how much has to be white, seconds
  const STAIN = 0, WHITE = 1, LINE = 2, OUT = 9, DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  function build(K) {
    const { G, A, root, V, tall } = K, NX = tall ? 42 : 62, NY = tall ? 60 : 44, bw = NX * C, bh = NY * C, cx = (NX - 1) / 2, cy = (NY - 1) / 2, X = c => (c - cx) * C, Z = r => (r - cy) * C;
    /* the tooth from above: a square with very round corners and a dent in each side */
    const inside = (c, r, m) => { const x = Math.abs(c - cx) / (NX / 2 - m), y = Math.abs(r - cy) / (NY / 2 - m), dent = 1 - 0.035 * Math.exp(-Math.pow((r - cy) / (NY * 0.16), 2)), dent2 = 1 - 0.05 * Math.exp(-Math.pow((c - cx) / (NX * 0.13), 2)); return Math.pow(x / dent, 4) + Math.pow(y / dent2, 4) <= 1; };
    const cell = new Uint8Array(NX * NY), data = new Uint8Array(NX * NY * 4), soft = new Float32Array(NX * NY), soft2 = new Float32Array(NX * NY), fresh = new Float32Array(NX * NY), at = (c, r) => (c < 0 || r < 0 || c >= NX || r >= NY ? OUT : cell[r * NX + c]); let total = 0;

    K.table(-2.6, 23);
    /* the gum round it, and the body of the tooth */
    { const ring = [], n = 96, line = m => { const p = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, dx = Math.cos(a), dy = Math.sin(a); let lo = 0, hi = 60; for (let k = 0; k < 18; k++) { const q = (lo + hi) / 2; if (inside(cx + dx * q, cy + dy * q, m)) lo = q; else hi = q; } p.push([dx * lo * C, dy * lo * C]); } return p; }, edge = line(0.1);
      for (const [y, k] of [[-2.8, -0.3], [-1.2, 0.05], [-0.4, 0.14], [-0.12, 0.08], [0.02, -0.04]]) ring.push(edge.map(([x, z]) => { const l = Math.hypot(x, z); return [x + (x / l) * k, y, z + (z / l) * k]; }));
      K.add(P(CS.loft(ring, false, true), (x, y) => CS.mix('#E9D9C0', '#FFFFFF', smooth(-2, -0.2, y))));
      const gum = []; for (const [y, k] of [[-3, 6.4], [-1.9, 5.9], [-1.1, 4.4], [-0.8, 2.6], [-0.9, 0.9], [-1.5, 0]]) gum.push(edge.map(([x, z]) => { const l = Math.hypot(x, z); return [x + (x / l) * k, y, z + (z / l) * k]; })); K.add(P(CS.loft(gum, false, false), (x, y) => CS.mix('#EE7690', '#FFA3B0', smooth(-1.9, -1, y)))); }
    /* what is stained and what is white is a small picture that the shader smooths out */
    const map = new THREE.DataTexture(data, NX, NY); map.magFilter = map.minFilter = THREE.LinearFilter; map.flipY = false;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, uniforms: { map: { value: map }, uN: { value: new THREE.Vector2(NX, NY) }, uT: CS.uni.uTime, uDent: { value: new THREE.Vector2(NY * 0.16, NX * 0.13) } },
      vertexShader: 'varying vec2 vU; void main(){ vU = vec2(uv.x, 1. - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vU; uniform sampler2D map; uniform vec2 uN, uDent; uniform float uT;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        void main(){
          vec2 e = .62 / uN; vec4 t = texture2D(map, vU) * .28; t += (texture2D(map, vU + vec2(e.x, 0.)) + texture2D(map, vU - vec2(e.x, 0.)) + texture2D(map, vU + vec2(0., e.y)) + texture2D(map, vU - vec2(0., e.y))) * .18;
          vec2 q = vU * uN, o = abs(q - uN * .5); vec2 z = q + 5. * vec2(ns(q * .13 + 3.), ns(q * .13 + 19.)); z = mat2(.8, .6, -.6, .8) * z; float w = smoothstep(.46, .54, t.r), n = ns(z * .13) * .6 + ns(z.yx * .31 + 5.) * .4, edge = smoothstep(.2, .5, t.r) * (1. - w);
          /* the outline of the tooth, the same shape as in inside() */
          vec2 g = o / (uN * .5) / vec2(1. - .035 * exp(-pow(o.y / uDent.x, 2.)), 1. - .05 * exp(-pow(o.x / uDent.y, 2.))); float rim = pow(pow(g.x, 4.) + pow(g.y, 4.), .25);
          vec3 st = mix(vec3(.93, .72, .36), vec3(.76, .47, .16), smoothstep(.3, .8, n)); st = mix(st, vec3(.55, .30, .09), smoothstep(.6, .85, ns(z * .09 + 7.)) * .5); st *= 1. - edge * .38;
          vec3 wh = mix(vec3(.86, .93, 1.), vec3(1.), smoothstep(-.2, .8, 1. - vU.y + (vU.x - .5) * .3)); wh = mix(wh, vec3(.60, .97, .93), t.b * .85);
          vec3 c = mix(st, wh, w); float l = smoothstep(.3, .62, t.g); c = mix(c, vec3(.35, .86, 1.) + .25 * sin(uT * 9. + q.x * .8 + q.y * .8), l * (1. - w));
          c = c * c; gl_FragColor = vec4(c, 1. - smoothstep(-.6, .6, (rim - 1.) / fwidth(rim)));
          #include <colorspace_fragment>
        }` })); top.position.y = 0.03; root.add(top);

    /* the stains: berries roll fast, sauce slides slowly. A donut rolls round on what is already white */
    const berry = CS.put(CS.mess.berry(), 0, -0.52, 0), drop = CS.mess.drop('#B9541B', '#F2A04B'), nut = CS.sweets.donut(0.62, 0.3, '#E9B36A', '#F0528E');
    const list = [[berry, 1.5, 8.8, 'berry'], [berry, 1.5, 7.6, 'berry'], [drop, 1.7, 5.8, 'drop']].map(([g, s, v, kind]) => { const o = new THREE.Group(), m = CS.mesh(g.clone(), K.mat); o.add(m); m.scale.setScalar(s); if (kind === 'berry') m.position.y = 0.55 * s; root.add(o); const sh = K.glow('#3A1B05', 2.6 * s, true, true); sh.position.y = 0.05; return { o, m, s, v, kind, on: true, c: 0, r: 0, vx: 0, vy: 0, sh, size: 1 }; });
    const rings = [0, 1].map(k => { const o = new THREE.Group(), m = CS.mesh(CS.put(nut.clone(), 0, 0, 0, Math.PI / 2 * 0, 0, 0), K.mat); o.add(m); root.add(o); m.position.y = 0.9; const sh = K.glow('#3A1B05', 2.4, true, true); sh.position.y = 0.05; return { o, m, c: 0, r: 0, d: k ? 3 : 1, k: 0, v: 8.4, sh, wait: k * 6 }; });
    const mints = [0, 1].map(() => { const o = K.add(P(new THREE.TorusGeometry(0.5, 0.24, 10, 22), (x, y) => CS.mix('#0FBFA0', '#8CF9E4', smooth(-0.6, 0.6, y))), CS.mat({ emissive: '#0E8F7C', emissiveIntensity: 0.3 })); return { o, on: false, c: 0, r: 0 }; });
    const back = V(), down = V(), UP = V(0, 1, 0), pen = K.good('pen', 3.5), dot = K.glow('#7FE0FF', 2.2, true); K.ghost();

    const you = { c: 0, r: 0, d: -1, k: 0, x: 0, z: 0, hx: 0, hz: 1, going: -1 }, l = { view: { box: [bw / 2 + 0.6, bh / 2 + 0.5, -0.8, 1.2], pitch: 1.12 }, you }; let line = [], home = null, won = 0, white = 0, slow = 0, big = 0, wave = null;
    const paint = i => { const v = cell[i]; data[i * 4 + 1] = v === LINE ? 255 : 0; data[i * 4 + 2] = Math.round(clamp(fresh[i]) * 255); data[i * 4 + 3] = v === OUT ? 0 : 255; };
    /* white is blurred a little, and the shader draws the line where it is half white. That makes round corners out of squares */
    const bake = () => { for (let i = 0; i < cell.length; i++) soft[i] = cell[i] === WHITE || cell[i] === OUT ? 1 : 0; let a = soft, b = soft2; for (let n = 0; n < 2; n++) { for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) { let s = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const q = c + x, p = r + y; s += (q < 0 || p < 0 || q >= NX || p >= NY ? 1 : a[p * NX + q]) * (x ? 1 : 2) * (y ? 1 : 2); } b[r * NX + c] = s / 16; } [a, b] = [b, a]; } for (let i = 0; i < cell.length; i++) data[i * 4] = Math.round(a[i] * 255); map.needsUpdate = true; };
    const share = () => white / total; const edge0 = []; for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) if (inside(c, r, 0)) { total++; if (!inside(c, r, 2.4)) edge0.push(r * NX + c); } total -= edge0.length;
    l.reset = full => {
      if (full) { white = 0; slow = 0; fresh.fill(0); for (let r = 0; r < NY; r++) for (let c = 0; c < NX; c++) cell[r * NX + c] = inside(c, r, 0) ? STAIN : OUT; for (const i of edge0) cell[i] = WHITE; for (let i = 0; i < cell.length; i++) paint(i); bake(); let c = Math.round(cx), r = NY - 1; while (at(c, r) !== WHITE) r--; Object.assign(you, { c, r }); home = [c, r]; big = 0;
        const S = [[0.28, 0.3], [0.72, 0.34], [0.5, 0.55], [0.3, 0.66]]; list.forEach((e, i) => { const a = (i * 1.9 + 0.7) % TAU; Object.assign(e, { on: true, size: 1, c: S[i][0] * NX, r: S[i][1] * NY, vx: Math.cos(a) * e.v, vy: Math.sin(a) * e.v }); }); mints.forEach((m, i) => { m.on = true; [m.c, m.r] = i ? [Math.round(NX * 0.78), Math.round(NY * 0.7)] : [Math.round(NX * 0.2), Math.round(NY * 0.34)]; });
        let tr = 0; while (at(Math.round(cx), tr) !== WHITE) tr++; rings.forEach((e, i) => Object.assign(e, { c: Math.round(cx) + (i ? -3 : 3), r: tr, d: i ? 3 : 1, k: 0, wait: i ? 1e9 : 1 }));
      } else { for (const i of line) { cell[i] = STAIN; paint(i); } map.needsUpdate = true; if (home) [you.c, you.r] = home; rings.forEach(e => { if (Math.hypot(e.c - you.c, e.r - you.r) < 12) { e.d = (e.d + 2) % 4; e.wait = 2.2; } }); }
      line = []; you.k = 0; you.d = you.going = -1; you.x = X(you.c); you.z = Z(you.r); won = 0;
    };
    l.say = () => ({ text: Math.floor(share() * 100) + '% of ' + GOAL * 100 + '%', k: clamp(share() / GOAL) }); l.hot = () => (slow > 0 ? { text: 'The stains are slow', k: slow / SLOW } : null); l.lost = () => Math.floor(share() * 100) + '% of the tooth was white. It takes ' + GOAL * 100 + '%.'; l.begin = q => q.way >= 0;

    /* everything a stain can still reach stays stained. A stain with hardly any room left is gone */
    function close() {
      const mark = new Int16Array(NX * NY).fill(-1), room = [], stack = []; for (const i of line) cell[i] = WHITE; const n0 = white; white += line.length; let got = line.length;
      list.forEach((e, k) => { if (!e.on) return; const s = Math.round(e.r) * NX + Math.round(e.c); if (cell[s] !== STAIN || mark[s] >= 0) { if (mark[s] >= 0) room[mark[s]].who.push(e); else e.on = false; return; } const id = room.length; room.push({ n: 0, who: [e], all: [] }); stack.push(s); mark[s] = id; while (stack.length) { const i = stack.pop(); room[id].n++; room[id].all.push(i); for (const j of [i - 1, i + 1, i - NX, i + NX]) if (cell[j] === STAIN && mark[j] < 0) { mark[j] = id; stack.push(j); } } });
      const small = Math.max(40, total * 0.035); for (const q of room) if (q.n < small) { for (const e of q.who) { e.on = false; K.burst(X(e.c), 0.8, Z(e.r), e.kind === 'berry' ? '#8F3FD6' : '#E07A2A', 18); K.score(400, X(e.c), 1.5, Z(e.r)); G.sfx('pop'); G.shake(0.35); } for (const i of q.all) mark[i] = -1; }
      for (let i = 0; i < cell.length; i++) if (cell[i] === STAIN && mark[i] < 0) { cell[i] = WHITE; fresh[i] = 1; white++; got++; } for (const i of line) fresh[i] = 1; for (let i = 0; i < cell.length; i++) paint(i); bake(); line = []; wave = true;
      const part = (white - n0) / total, pts = Math.round(part * 1000) * (part > 0.12 ? 3 : part > 0.06 ? 2 : 1); if (pts > 9) K.score(pts, you.x, 1.6, you.z); else K.score(pts); G.sfx('mint', 3 + Math.min(7, Math.floor(part * 40))); if (part > 0.06) { G.sfx('ringpass', 6); K.you.g.kick(3); G.lens.ring(you.x, 0.5, you.z, 0.6); }
      for (const m of mints) if (m.on && at(m.c, m.r) === WHITE) { m.on = false; slow = SLOW; G.sfx('unlock'); K.score(150, X(m.c), 1.6, Z(m.r)); } home = [you.c, you.r];
      if (share() >= GOAL || !list.some(e => e.on)) { for (let i = 0; i < cell.length; i++) if (cell[i] === STAIN) { cell[i] = WHITE; fresh[i] = 1; paint(i); } bake(); for (const e of list) if (e.on) { e.on = false; K.burst(X(e.c), 0.8, Z(e.r), '#8F3FD6', 12); } K.win(); }
    }
    l.step = (dt, q) => {
      if (q.way >= 0) you.d = q.way; else if (!q.ptr.on && !q.hold) you.d = -1; slow = Math.max(0, slow - dt); const pace = K.pace() * (slow > 0 ? 0.32 : 1);
      /* one square after another. Back along your own line is not a way */
      let left = SPEED * dt; while (left > 0 && A.at === 'run') {
        if (you.going < 0) {
          let d = you.d; if (d < 0) break; let [dx, dy] = DIR[d], v = at(you.c + dx, you.r + dy); const prev = line.length > 1 ? line[line.length - 2] : -1; if (line.length && (you.r + dy) * NX + you.c + dx === prev) break;
          /* along the rim of the tooth you slide round the corner */
          if (v === OUT) { const s = dx ? [0, Math.sign(cy - you.r)] : [Math.sign(cx - you.c), 0]; if ((s[0] || s[1]) && at(you.c + s[0], you.r + s[1]) === WHITE && !line.length && Math.abs(dx ? you.r - cy : you.c - cx) > 1) d = s[1] ? (s[1] > 0 ? 2 : 0) : s[0] > 0 ? 1 : 3; else break; }
          you.going = d; you.k = 0;
        }
        const go = Math.min(left, 1 - you.k); you.k += go; left -= go; const [dx, dy] = DIR[you.going]; you.hx = dx; you.hz = dy;
        if (you.k >= 0.9999) { const was = at(you.c, you.r); you.c += dx; you.r += dy; you.k = 0; you.going = -1; const i = you.r * NX + you.c, v = cell[i]; if (v === STAIN) { if (!line.length) { home = [you.c - dx, you.r - dy]; G.sfx('pick'); } cell[i] = LINE; line.push(i); paint(i); map.needsUpdate = true; if (line.length % 6 === 0) G.sfx('hop'); } else if (v === WHITE) { if (line.length) close(); else if (was === WHITE) home = [you.c, you.r]; } }
      }
      const gx = you.going >= 0 ? DIR[you.going] : [0, 0]; you.x = X(you.c + gx[0] * you.k); you.z = Z(you.r + gx[1] * you.k); if (A.at !== 'run') return;
      const wall = (c, r) => { const v = at(Math.round(c), Math.round(r)); return v === WHITE || v === OUT; };
      for (const e of list) if (e.on) {
        for (let s = 0; s < 2; s++) { const h = dt / 2 * pace, r = 0.9; let hit = false; if (wall(e.c + e.vx * h + Math.sign(e.vx) * r, e.r)) { e.vx *= -1; hit = true; } else e.c += e.vx * h; if (wall(e.c, e.r + e.vy * h + Math.sign(e.vy) * r)) { e.vy *= -1; hit = true; } else e.r += e.vy * h;
          /* never exactly the same way twice */
          if (hit) { const a = Math.atan2(e.vy, e.vx) + (Math.random() - 0.5) * 0.5; let x = Math.cos(a), y = Math.sin(a); if (Math.abs(x) < 0.3) x = 0.3 * Math.sign(x || 1); if (Math.abs(y) < 0.3) y = 0.3 * Math.sign(y || 1); const n = Math.hypot(x, y); e.vx = (x / n) * e.v; e.vy = (y / n) * e.v; } }
        if (line.length) { const R = e.s * 0.62 / C, c0 = Math.round(e.c), r0 = Math.round(e.r), n = Math.ceil(R); for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) if (x * x + y * y <= R * R && at(c0 + x, r0 + y) === LINE) { K.burst(X(c0 + x), 0.4, Z(r0 + y), '#7FE0FF', 16); return K.lose(); } if (Math.hypot(e.c - you.c, e.r - you.r) < R + 0.9) return K.lose(); }
      }
      if (rings[1].wait > 1e6 && share() > 0.36) { rings[1].wait = 1.4; G.sfx('follow'); }      // the second donut only joins in later
      for (const e of rings) {
        if ((e.wait -= dt) > 0) continue; e.k += e.v * dt * pace; while (e.k >= 1) { e.k -= 1; e.c += DIR[e.d][0]; e.r += DIR[e.d][1]; const ok = d => at(e.c + DIR[d][0], e.r + DIR[d][1]) === WHITE, L = (e.d + 3) % 4, R = (e.d + 1) % 4; const w = [e.d, L, R].filter(ok); if (!w.length) e.d = (e.d + 2) % 4; else if (!ok(e.d) || (w.length > 1 && Math.random() < 0.07)) { const near = d => Math.hypot(e.c + DIR[d][0] * 4 - you.c, e.r + DIR[d][1] * 4 - you.r); const s = w.filter(d => d !== e.d); e.d = (s.length ? s : w).sort((a, b) => near(a) - near(b))[Math.random() < 0.7 ? 0 : (s.length ? s : w).length - 1]; } if (!ok(e.d)) { e.k = 0; break; } }
        const x = e.c + DIR[e.d][0] * e.k, y = e.r + DIR[e.d][1] * e.k; if (Math.hypot(x - you.c - gx[0] * you.k, y - you.r - gx[1] * you.k) < 2.5 && !line.length) { if (K.lose()) return; }
      }
    };
    l.draw = dt => {
      const t = G.clock; if (wave) { let any = false; for (let i = 0; i < fresh.length; i++) if (fresh[i] > 0) { fresh[i] = Math.max(0, fresh[i] - dt * 1.5); data[i * 4 + 2] = Math.round(fresh[i] * 255); any = true; } map.needsUpdate = true; wave = any; }
      for (const e of list) { e.size = damp(e.size, e.on ? 1 : 0, 14, dt); e.o.visible = e.sh.visible = e.size > 0.02; const x = X(e.c), z = Z(e.r), v = (slow > 0 ? 0.32 : 1) * (A.at === 'run' ? 1 : 0); e.o.position.set(x, 0.05, z); e.o.scale.setScalar(Math.max(0.001, e.size)); e.sh.position.x = x; e.sh.position.z = z + 0.2; if (e.kind === 'berry') { e.m.rotation.x += e.vy * C * dt * v * 0.9; e.m.rotation.z -= e.vx * C * dt * v * 0.9; } else { const w = Math.sin(t * 8 + e.s) * 0.08; e.m.scale.set(e.s * (1 + w), e.s * (0.85 - w), e.s * (1 + w)); e.m.rotation.z = -e.vx * 0.012; e.m.rotation.x = e.vy * 0.012; } }
      for (const e of rings) { const x = X(e.c + DIR[e.d][0] * e.k), z = Z(e.r + DIR[e.d][1] * e.k), wait = e.wait > 0; e.o.visible = e.sh.visible = e.wait < 1e6; e.o.position.set(x, 0, z); e.sh.position.x = x; e.sh.position.z = z; e.o.rotation.y = CS.dampAng(e.o.rotation.y, Math.atan2(-DIR[e.d][1], DIR[e.d][0]), 14, dt); e.m.rotation.x = 1.25; e.m.rotation.z -= wait ? 0 : e.v * C * dt; e.o.scale.setScalar(wait && A.at === 'run' ? 0.8 + Math.sin(t * 9) * 0.05 : 1); }
      for (const m of mints) { m.o.visible = m.on; if (m.on) { m.o.position.set(X(m.c), 0.75 + Math.sin(t * 2.4 + m.c) * 0.1, Z(m.r)); m.o.rotation.set(-0.9, 0, Math.sin(t * 1.4) * 0.3); } }
      /* the pen leads and you follow */
      const go = you.going >= 0 && A.at === 'run', yaw = Math.atan2(you.hx, you.hz); K.pose(dt, { x: you.x - you.hx * 1.6 + you.hz * 0.45, y: 0.42, z: you.z - you.hz * 1.6 - you.hx * 0.45, yaw: A.at === 'ready' ? 0 : yaw, speed: go ? 7 : 0, scale: 0.86, happy: slow > 0 });
      pen.visible = A.at !== 'caught'; /* its tip is where the line ends, and the rest leans back over your shoulder */ const y0 = K.you.yaw, s0 = Math.sin(y0), c0 = Math.cos(y0); back.set(-s0 * 0.7 - c0 * 0.5, 0.62, -c0 * 0.7 + s0 * 0.5).normalize(); pen.quaternion.setFromUnitVectors(UP, down.copy(back).negate()); pen.position.set(you.x, 0.12, you.z).addScaledVector(back, pen.high);
      dot.position.set(you.x, 0.08, you.z); dot.material.opacity = line.length ? 0.95 : 0.35;
    };
    l.t = { cell, NX, NY, at, list, rings, line: () => line, share, DIR, mints }; return l;
  }

  CS.LEVELS[3] = {
    name: 'Bright Lines', song: 'dream', look: { table: '#6FC0FF' }, build,
    tip: 'Draw a line from white to white and what you close off turns white. Keep the stains away from a line you have not closed.', keys: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to draw.', thumbs: 'Swipe to draw, and keep your thumb down to keep going.'
  };
})();
