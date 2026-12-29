/* Level 9, Brush Rush: stand on the electric toothbrush and race down the gum line between the teeth. Three lanes, faster and faster.
   Jump over the low sweets, duck under the canes, steer round the tall ones. Mints charge the brush: when it is full it runs at full power for a while and goes through everything. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, ease, TAU } = CS;
  const P = CS.paint, LANE = 3.5, LONG = 1750, V0 = 19, V1 = 37, FAR = 175, FULL = 45, BOOST = 4.5;      // metres between lanes, the whole way, first and last speed, how far you see, mints for a boost, seconds of it
  const JUMP = 13.4, FALL = 40, DUCK = 0.62, HARD = ['F.F', 'FLF', 'LFF', 'FFL', 'FHF', 'HFF', 'FFH', 'LFH', 'HFL', 'FRF', 'RFF', 'FFR', 'LLL', 'HHH', 'RLF', 'FLR'], EASY = ['F..', '.F.', '..F', 'FF.', '.FF', 'F.F', 'LLL', 'HHH', 'L.F', 'F.L', 'H.F', 'F.H', '.RF', 'FR.'];

  function build(K) {
    const { G, A, root, V, tall } = K, mat = CS.mat({ curve: 1 }), B = CS.uni.uCurve.value, l = { you: { x: 0, z: 0 }, single: true, focus: V(0, 0, -16), span: 26 };
    /* the road, the gums on both sides, and what lies beyond */
    { const strip = (pts, c, n) => { const g = new THREE.PlaneGeometry(1, 1, pts.length - 1, n), p = g.attributes.position; for (let j = 0; j <= n; j++) for (let i = 0; i < pts.length; i++) p.setXYZ(j * pts.length + i, pts[i][0], pts[i][1], lerp(-FAR - 15, 16, j / n)); g.computeVertexNormals(); return CS.paint(g, c); };
      const half = LANE * 1.5 + 0.5, road = []; for (let i = 0; i <= 12; i++) { const x = lerp(-half, half, i / 12); road.push([x, -0.02 + 0.12 * Math.pow(Math.abs(x) / half, 6)]); } K.add(strip(road, (x, y) => CS.mix('#2F9BFF', '#1277DD', smooth(half * 0.5, half, Math.abs(x))), 60), mat, false, true);
      for (const s of [-1, 1]) { const gum = []; for (let i = 0; i <= 18; i++) { const k = i / 18, x = half - 0.15 + k * 15; gum.push([x, Math.sin(Math.min(1, k * 4.4) * Math.PI / 2) * 1.35 - smooth(0.55, 1, k) * 5]); } const q = s > 0 ? gum : gum.map(([x, y]) => [-x, y]).reverse(); K.add(strip(q, (x, y) => CS.mix('#E8567F', '#FFA6BE', smooth(-0.6, 1.3, y)), 60), mat, false, true); } }
    /* stripes between the lanes run towards you, and so do the teeth on both sides */
    const DASH = 9, stripeM = K.many(P(CS.roundBox(0.2, 0.05, 3.6, 0.024, 2), '#CFE8FF'), 2 * Math.ceil((FAR + 16) / DASH), mat, false, true), GAP = 5.9, ROW = ['M', 'M', 'P', 'P', 'C', 'I', 'I', 'I', 'I', 'C', 'P', 'P'], SIZE = { M: [5.4, 5.2, 6.4], P: [4.7, 4.6, 6.7], C: [4.6, 4.4, 8], I: [5, 3.6, 7.6] }, NT = Math.ceil((FAR + 20) / GAP), teeth = {};
    for (const k of ['M', 'P', 'C', 'I']) teeth[k] = K.many(P(CS.toothGeo(CS.SHAPES[k], SIZE[k][0], SIZE[k][1], SIZE[k][2], { around: 30, wall: 6, y0: -1.2 }), (x, y) => CS.mix('#C9DBF7', '#FFFFFF', smooth(0, 3.5, y))), NT * 2, mat, true, true);

    /* what is in the way. L: low, jump over it. H: high, duck under it. F: too tall, go round. R: a donut that rolls at you */
    const low = CS.merge([-1, 0, 1].map(i => CS.put(CS.sweets.gumdrop(['#FF9C4A', '#FF5C8A', '#FFD23F'][i + 1], 0.56), i * 1.02, 0, 0))), bar = CS.merge([...[-1, 1].map(s => CS.put(CS.sweets.cane(3.4, 0.2, '#FF4F72', '#FFFFFF'), s * 1.5, 0, 0, 0, s > 0 ? 0 : Math.PI, 0)), CS.tone(CS.put(CS.roundBox(3.5, 1.15, 0.5, 0.24, 4), 0, 2.45, 0), '#E8386A', '#FF7FA3'), P(CS.put(CS.roundBox(2.7, 0.24, 0.12, 0.05, 2), 0, 2.45, 0.24), '#FFFFFF')]);
    const tallOne = CS.merge([CS.put(CS.sweets.donut(1.12, 0.5, '#E9A85C', '#FF8FB0'), 0, 0.5, 0), CS.put(CS.sweets.donut(1.05, 0.48, '#E9A85C', '#8C5BFF'), 0.08, 1.42, 0.05), CS.put(CS.sweets.donut(0.98, 0.46, '#E9A85C', '#FFD23F'), -0.05, 2.3, 0), CS.put(CS.sweets.swirl(0.72, '#FF4F72', '#FFFFFF', 5, 1.4), 0, 3.3, 0)]), rolling = CS.put(CS.sweets.donut(1.05, 0.52, '#E9A85C', '#7A46E8'), 0, 0, 0, 0, 0, Math.PI / 2);
    const NO = 46, kinds = { L: K.many(low, NO, mat, true, true), H: K.many(bar, NO, mat, true, true), F: K.many(tallOne, NO, mat, true, true), R: K.many(rolling, 20, mat, true, true) }, NM = 130, mint = CS.tone(new THREE.TorusGeometry(0.42, 0.19, 12, 26), '#2CCDB0', '#8FF6E2'), mintM = K.many(mint, NM, mat, true, true);
    /* the finish: an arch of candy with the word on it */
    const arch = new THREE.Group(); root.add(arch); { const h = LANE * 1.5 + 0.6, m = CS.mesh(CS.merge([...[-1, 1].map(s => CS.put(CS.sweets.cane(9.4, 0.52, '#0092FF', '#FFFFFF'), s * h, 0, 0, 0, s > 0 ? 0 : Math.PI, 0)), CS.tone(CS.put(CS.roundBox(h * 2 + 1.5, 2.5, 0.9, 0.5, 5), 0, 8.2, 0), '#FFFFFF', '#FFFFFF')]), mat); arch.add(m); const w = CS.words('Finish', { size: 150, weight: 800, color: '#0D1440' }), t = new THREE.Mesh(new THREE.PlaneGeometry(1.75 * w.w / w.h, 1.75), CS.mat({ curve: 1, vertexColors: false, map: w.map, transparent: true, depthWrite: false })); t.position.set(0, 8.2, 0.48); arch.add(t); m.frustumCulled = t.frustumCulled = false; }

    const brush = K.good('brush', 5.4), glow = K.glow('#5FEBD0', 6, true), halo = K.glow('#FFFFFF', 3, true); K.ghost(); const rows = [], mints = []; let dist = 0, v = V0, lane = 0, x = 0, y = 0, vy = 0, duck = 0, want = '', wantT = 0, power = 0, boost = 0, slow = 1, combo = 0, bank = 0, bend = 0, bendTo = 0, down = 0.0011, tick = 0, over = 0;
    const rnd = Math.random;
    /* the way is made anew each time: a row every so often, always with a way through */
    function lay() {
      rows.length = mints.length = 0; let d = 62, last = '', n = 0; while (d < LONG - 40) {
        const k = d / LONG, list = rnd() < smooth(0.02, 0.62, k) ? HARD : EASY; let p; do p = list[Math.floor(rnd() * list.length)]; while (p === last || (k < 0.06 && /[RH]/.test(p))); last = p; const things = [...p].map((c, i) => ({ c, lane: i - 1 })).filter(q => q.c !== '.'); rows.push({ d, p, things: things.map(q => ({ ...q, hit: false })) });
        const gap = lerp(36, 27, smooth(0, 0.8, k)) * (0.94 + rnd() * 0.2), way = [...p].map((c, i) => [c, i - 1]).filter(([c]) => c !== 'F' && c !== 'R'), [c, at] = way[Math.floor(rnd() * way.length)] || ['.', 0];
        /* mints show a good way through */
        if (n++ % 2 === 0 || rnd() < 0.35) { if (c === 'L') for (let i = -3; i <= 3; i++) mints.push({ d: d + i * 2, lane: at, y: 1 + (1 - (i / 3.6) ** 2) * 2, on: true }); else for (let i = 0; i < 6; i++) mints.push({ d: d - 5 + i * 2.2, lane: at, y: 0.95, on: true }); } d += gap;
      }
    }
    l.reset = full => { if (full) { lay(); dist = 0; power = 0; combo = 0; } v = V0; lane = 0; x = 0; y = vy = duck = 0; want = ''; boost = 0; slow = 1; over = 0; };
    l.begin = q => q.any; l.say = () => { const m = Math.max(0, Math.ceil((LONG - dist) / 10) * 10); return { text: m + ' metres to go', k: clamp(dist / LONG) }; }; l.hot = () => (boost > 0 ? { text: 'Full power', k: boost / BOOST } : null); l.lost = () => 'You had ' + Math.max(10, Math.ceil((LONG - dist) / 10) * 10) + ' metres to go.';
    l.step = (dt, q) => {
      const go = q.step >= 0 ? 'nesw'[q.step] : q.tap && !(q.ptr.down && !q.ptr.mouse) ? 'n' : q.up && q.short && !q.ptr.mouse ? 'n' : ''; if (go) { want = go; wantT = 0; } else wantT += dt;
      if (want && wantT < 0.24) { if (want === 'e' || want === 'w') { const to = clamp(lane + (want === 'e' ? 1 : -1), -1, 1); if (to !== lane) { lane = to; G.sfx('swoop'); bank = want === 'e' ? 1 : -1; } want = ''; } else if (want === 'n') { if (y <= 0.02) { vy = JUMP; duck = 0; want = ''; G.sfx('jump'); K.you.g.kick(3); } } else { if (y > 0.4) vy = Math.min(vy, -20); else { duck = DUCK; want = ''; G.sfx('whoosh'); } } }
      boost = Math.max(0, boost - dt); slow = Math.min(1, slow + dt * 0.45); duck = Math.max(0, duck - dt); v = lerp(V0, V1, Math.pow(clamp(dist / LONG), 0.8)) * K.pace() * slow * (boost > 0 ? 1.25 : 1); dist += v * dt; vy -= FALL * dt; y += vy * dt; if (y <= 0) { if (vy < -8) { K.puff(x, 0.2, 0.6, { n: 5, v: 3, up: 1, s: 0.35, life: 0.35, c: '#FFFFFF' }); G.sfx('land', 9); } y = 0; vy = 0; } const px = x; x = damp(x, lane * LANE, 15, dt); l.you.x = x;
      for (const r of rows) { const near = r.d - dist; if (near < -3 || near > 26) continue; for (const o of r.things) {
        if (o.hit) continue; const z = o.c === 'R' ? near * 1.5 : near, ox = o.lane * LANE; if (Math.abs(ox - x) > (o.c === 'H' ? 1.75 : 1.55) || z > 1 || z < -1.1) continue;
        if (boost > 0) { o.hit = true; K.score(150, ox, 3, -2); K.burst(ox, 1.2, -1.5, ['#FF8FB0', '#FFD23F', '#A07BFF'][Math.floor(rnd() * 3)], 14); G.sfx('crumble'); G.shake(0.25); continue; }
        const clear = o.c === 'L' ? y > 0.85 : o.c === 'R' ? y > 1.75 : o.c === 'H' ? duck > 0 && y < 0.5 : false; if (clear) { if (!o.done) { o.done = true; K.score(30); } continue; }
        o.hit = true; if (A.safe > 0) continue; K.burst(x, 1.4, -1, '#FFFFFF', 12); combo = 0; power = Math.max(0, power - 15); slow = 0.62; K.lose(true); if (A.at !== 'run') return; } }
      for (const m of mints) { if (!m.on) continue; const z = m.d - dist; if (z > 1.2 || z < -1.2) continue; const pull = boost > 0 ? 9 : 1.5; if (Math.abs(m.lane * LANE - x) < pull && Math.abs(m.y - (y + 1)) < (boost > 0 ? 9 : 1.7)) { m.on = false; combo++; A.score += 10; G.sfx('mint', Math.min(24, combo % 25)); K.puff(m.lane * LANE, m.y, -0.4, { n: 3, v: 2, up: 2, s: 0.2, life: 0.3, c: '#5FEBD0' }); if (boost <= 0 && ++power >= FULL) { power = 0; boost = BOOST; G.sfx('unlock'); G.sfx('dash'); G.lens.ring(x, 1.4, -1, 0.9); K.you.g.kick(5); K.write('Full power', x, 3.4, -2); } } else if (z < -1) { m.on = false; combo = 0; } }
      if (dist >= LONG) { over = 0.01; K.win(); }
    };
    l.draw = dt => {
      const t = G.clock; if (A.at === 'ready') dist = 0; else if (A.at === 'clear') { over += dt; dist += v * dt * Math.max(0, 1 - over * 0.6); }
      bendTo = Math.sin(dist * 0.0061) * 0.00115; bend = damp(bend, bendTo, 1.4, dt); B.set(G.calm ? 0 : bend, down);
      let n = 0; const cut = -15; for (let i = Math.floor((dist - 14) / DASH); n + 1 < stripeM.count; i++) { const z = -(i * DASH - dist); stripeM.put(n++, -LANE / 2, 0.02, z, 1); stripeM.put(n++, LANE / 2, 0.02, z, 1); }
      const used = { M: 0, P: 0, C: 0, I: 0 }, i0 = Math.floor((dist - 16) / GAP); for (let i = i0; i < i0 + NT; i++) { const k = ROW[((i % ROW.length) + ROW.length) % ROW.length], z = -(i * GAP - dist); for (const s of [-1, 1]) teeth[k].put(used[k]++, s * 10.4, 0.75, z, 1, s * Math.PI / 2); } for (const k in teeth) while (used[k] < teeth[k].count) teeth[k].hide(used[k]++);
      const c = { L: 0, H: 0, F: 0, R: 0 }; for (const r of rows) { const near = r.d - dist; if (near < -12 || near > FAR) continue; for (const o of r.things) { const m = kinds[o.c], z = -(o.c === 'R' ? near * 1.5 : near); if (o.hit && boost > 0 || c[o.c] >= m.count || z < -FAR) continue; if (o.hit && near < 0 && o.gone === undefined) o.gone = 0; if (o.c === 'R') m.put(c.R++, o.lane * LANE, 1.55, z, 1, 0, 1, t * 7 + r.d); else m.put(c[o.c]++, o.lane * LANE, 0.02, z, 1, 0); } } for (const k in kinds) while (c[k] < kinds[k].count) kinds[k].hide(c[k]++);
      n = 0; for (const m of mints) { const z = m.d - dist; if (!m.on || z < -8 || z > 120 || n >= NM) continue; mintM.put(n++, m.lane * LANE, m.y + Math.sin(t * 4 + m.d) * 0.06, -z, 1, t * 2.4 + m.d); } while (n < NM) mintM.hide(n++);
      arch.position.z = -(LONG - dist); arch.visible = LONG - dist < FAR; if (v > 24 && A.at === 'run' && (tick += dt * v) > 12) { tick = 0; K.puff(x + (rnd() - 0.5) * 0.6, 0.35, 2.6, { n: 2, v: 1.5, up: 1.2, s: 0.3, life: 0.4, c: boost > 0 ? '#5FEBD0' : '#FFFFFF' }); }
      /* the brush buzzes, tips into the turns and lifts its nose in a jump */
      bank = damp(bank, 0, 7, dt); const low = duck > 0 ? 1 : 0, roll = clamp((x - lane * LANE) * 0.13, -0.42, 0.42), hover = 0.42 + Math.sin(t * 5) * 0.03 + (A.at === 'run' ? Math.sin(t * 90) * 0.012 : 0), nose = clamp(vy * 0.022, -0.24, 0.3); squash = damp(squash, low, 18, dt);
      const show = !(A.safe > 0 && A.at === 'run' && Math.sin(A.safe * 40) > 0.4); brush.visible = show && !(A.at === 'caught' && A.t > 0.9); brush.rotation.set(-Math.PI / 2 + nose, Math.PI, 0, 'YXZ'); brush.rotation.order = 'YXZ'; brush.rotation.set(-Math.PI / 2 - nose, 0, 0); brush.rotateY(Math.PI + roll); brush.position.set(x, y + hover + 0.16, 0.5); halo.position.set(x, 0.05, 0.3); halo.scale.set(3.4, 1, 6); halo.material.opacity = 0.35; glow.visible = boost > 0; glow.position.set(x, 0.07, 0.4); glow.scale.set(7 + Math.sin(t * 20), 1, 10);
      K.pose(dt, { x: x - Math.sin(roll) * 0.5, y: y + hover + 0.36 + (nose > 0 ? nose * 0.5 : 0), z: 0.75, yaw: Math.PI, speed: 9, pitch: 0.16 + nose * 0.4 + squash * 0.5, roll, stretch: -squash * 0.42 + clamp(vy * 0.012, -0.1, 0.14), scale: 0.98, lean: 0, happy: boost > 0 });
    };
    let squash = 0, ex = 0; l.eye = (dt, eye, aim, now, k) => { ex = now ? x : damp(ex, x, 9, dt); const far = lerp(6, tall ? 11.5 : 9.4, k), fast = boost > 0 ? 1 : 0; eye.set(ex * 0.62, lerp(3.2, tall ? 7 : 5.5, k) + y * 0.16, far); aim.set(ex * 0.5 + bend * 900, lerp(1.4, 1, k), -10); wide = now ? 0 : damp(wide, fast, 4, dt); return (tall ? 68 : 54) + (v - V0) * 0.28 + wide * 9; }; let wide = 0;
    l.gone = () => { B.set(0, 0); };
    l.t = { rows, mints, LANE, get dist() { return dist; }, get v() { return v; }, get lane() { return lane; }, get y() { return y; }, get duck() { return duck; }, get boost() { return boost; } }; return l;
  }

  CS.LEVELS[8] = {
    name: 'Brush Rush', song: 'run', look: { table: '#8FD0FF', sky: { top: '#3FA2FF', mid: '#8FD0FF', low: '#FFD9E4', disc: 0 }, fog: [70, 190] }, build,
    tip: 'Ride the brush all the way to the finish. Mints charge it, and at full power nothing can stop you.', keys: '<kbd>A</kbd><kbd>D</kbd> to change lane, <kbd>W</kbd> or <kbd>Space</kbd> to jump, <kbd>S</kbd> to duck.', thumbs: 'Swipe left or right to change lane, up to jump, down to duck.'
  };
})();
