/* Level 7, Carry On: get five aligners in their cases across a busy airport, one to each gate. Mind the trolleys on the floor,
   then hop from suitcase to suitcase over the belts, which take you with them. The clock is running. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, TAU } = CS;
  const P = CS.paint, T = 2, HOP = 0.14, TIME = 17;      // metres to a step, seconds for a hop, seconds for each case

  function build(K) {
    const { G, A, root, V, tall, rnd } = K, NC = tall ? 11 : 15, W = NC * T, X = c => (c - (NC - 1) / 2) * T;
    /* the rows from the bottom up: floor, four lanes of trolleys, a bench in the middle, four belts, the gates */
    const ROWS = [{ kind: 'floor' }, { kind: 'road', dir: 1, v: 4.4, kit: 'cart', gap: 7.4 }, { kind: 'road', dir: -1, v: 6, kit: 'bug', gap: 8 }, { kind: 'road', dir: 1, v: 5.2, kit: 'train', gap: 13 }, { kind: 'road', dir: -1, v: 9.4, kit: 'bug', gap: 11.5 }, { kind: 'rest' }, { kind: 'belt', dir: -1, v: 3.1, len: [2, 3], gap: 2.6 }, { kind: 'belt', dir: 1, v: 4.3, len: [2, 2], gap: 3.4 }, { kind: 'belt', dir: -1, v: 2.5, len: [3, 2], gap: 2.6 }, { kind: 'belt', dir: 1, v: 5.1, len: [2, 3], gap: 3.8 }, { kind: 'gate' }], NR = ROWS.length, H = NR * T, Z = r => H / 2 - T / 2 - r * T, y0 = 0;
    const GATES = tall ? [1, 3, 5, 7, 9] : [1, 4, 7, 10, 13], LOOP = W + 12;
    K.table(-1.5, 24);
    /* the floor of every row */
    K.board(W + 1.4, H, ['#E3EBF7', '#D3DEF0'], '#7E9CD0', g => {
      const band = (r, c) => { g.fillStyle = c; g.fillRect(-W / 2 - 1, Z(r) - T / 2, W + 2, T); }; ROWS.forEach((q, r) => band(r, q.kind === 'road' ? '#4B5B8C' : q.kind === 'belt' ? '#1C2246' : q.kind === 'rest' ? '#F7C9CF' : q.kind === 'gate' ? '#0078DE' : '#F7C9CF'));
      g.fillStyle = '#FFFFFF'; g.globalAlpha = 0.9; for (const r of [1, 2, 3]) g.fillRect(-W / 2 - 1, Z(r) - T / 2 - 0.04, W + 2, 0.08); g.globalAlpha = 1; g.fillStyle = '#FFD23F'; for (const r of [0, 4]) g.fillRect(-W / 2 - 1, Z(r) - T / 2 - 0.09, W + 2, 0.18);
    });
    /* the luggage halls on both sides: everything comes out of one and goes into the other */
    { const L = 7.5, d = T * 9 + 1, z0 = (Z(1) + Z(9)) / 2, parts = []; for (const s of [-1, 1]) { const x = s * (W / 2 + 0.55 + L / 2); parts.push(CS.tone(CS.put(CS.roundBox(L, 2.7, d, 0.5, 5), x, 1.1, z0), '#5F9BE6', '#D8ECFF'), CS.tone(CS.put(CS.roundBox(0.5, 0.5, d + 0.2, 0.2, 4), s * (W / 2 + 0.62), 2.42, z0), '#FFFFFF', '#FFFFFF')); for (const r of [1, 2, 3, 4, 6, 7, 8, 9]) parts.push(P(CS.put(CS.roundBox(0.12, 1.86, T - 0.36, 0.05, 2), s * (W / 2 + 0.52), 0.98, Z(r)), '#121A44')); } for (const s of [-1, 1]) for (const z of [-0.36, -0.12, 0.12, 0.36]) parts.push(CS.tone(CS.put(CS.roundBox(4.6, 0.3, 2.5, 0.14, 4), s * (W / 2 + 4.6), 2.42, z0 + z * d), '#1E7FDD', '#66BBFF')); K.add(CS.merge(parts)); }
    /* rollers under the belts: ribs that run along */
    const ribs = []; ROWS.forEach((q, r) => { if (q.kind !== 'belt') return; const m = K.many(P(CS.roundBox(0.34, 0.1, T - 0.24, 0.04, 2).translate(0, 0.02, 0), '#3A4478'), Math.ceil((W + 2) / 0.9) + 1, null, false, true); ribs.push({ m, q, r }); });
    { const rail = []; for (const r of [6, 7, 8, 9]) for (const s of [-1, 1]) rail.push(CS.put(CS.roundBox(W + 1.4, 0.24, 0.16, 0.07, 2), 0, 0.1, Z(r) + s * (T / 2 - 0.02))); K.add(CS.tone(CS.merge(rail), '#8FA3CF', '#E4ECFA')); }

    /* the gates */
    const gates = GATES.map((c, i) => ({ c, x: X(c), full: false, k: 0 })), gz = Z(NR - 1); { const parts = [], wall = (x0, x1) => { if (x1 - x0 > 0.05) parts.push(CS.tone(CS.put(CS.roundBox(x1 - x0, 1.9, T + 0.5, 0.3, 4), (x0 + x1) / 2, 0.9, gz - 0.35), '#0062B8', '#38A6FF')); }; let last = -W / 2 - 0.6; for (const g of gates) { wall(last, g.x - 1.12); last = g.x + 1.12; } wall(last, W / 2 + 0.6); parts.push(CS.tone(CS.put(CS.roundBox(W + 1.2, 0.9, 0.7, 0.28, 4), 0, 2.15, gz - 1.2), '#FFFFFF', '#FFFFFF')); K.add(CS.merge(parts)); }
    const num = gates.map((g, i) => { const w = CS.words('Gate ' + (i + 1), { size: 92, weight: 800, color: '#0D1440' }), m = new THREE.Mesh(new THREE.PlaneGeometry(0.62 * w.w / w.h, 0.62), new THREE.MeshBasicMaterial({ map: w.map, transparent: true, depthWrite: false })); m.rotation.x = -0.9; m.position.set(g.x, 2.55, gz - 0.92); m.renderOrder = 3; root.add(m); return m; });
    const home = gates.map(g => { const o = K.good('case', 1.7), halo = K.glow('#5FEBD0', 3.4, true); o.position.set(g.x, 0.1, gz + 0.1); o.rotation.set(0.35, Math.PI, 0); halo.position.set(g.x, 0.08, gz); return { o, halo }; });

    /* what drives about: a trolley with bags, a fast little sweet cart, a train of three trolleys */
    const bag = (w, h, d, c) => CS.merge([CS.tone(CS.roundBox(w, h, d, 0.16, 3), CS.shade(c, -0.18), CS.shade(c, 0.16)), P(CS.put(CS.roundBox(w * 0.34, 0.12, 0.12, 0.05, 2), 0, h / 2 + 0.05, 0), '#0D1440')]), wheels = (w, d) => [-1, 1].flatMap(a => [-1, 1].map(b => P(CS.put(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 14).rotateX(Math.PI / 2), a * w, 0.2, b * d), '#20264A')));
    const cart = c => CS.merge([CS.tone(CS.put(CS.roundBox(2.5, 0.24, 1.3, 0.1, 3), 0, 0.42, 0), '#C9D3EA', '#FFFFFF'), ...wheels(0.95, 0.52), CS.put(bag(1.05, 0.95, 1.05, c), -0.62, 1.02, 0), CS.put(bag(1, 0.66, 1, '#FFD23F'), 0.55, 0.88, 0), CS.tone(CS.put(CS.roundBox(0.14, 1.25, 1.2, 0.06, 2), 1.2, 1.05, 0), '#8FA3CF', '#E4ECFA')]);
    const bug = CS.merge([CS.tone(CS.put(CS.roundBox(1.75, 0.6, 1.15, 0.26, 4), 0, 0.5, 0), '#C22C58', '#FF6F91'), ...wheels(0.6, 0.5), CS.put(CS.sweets.swirl(0.52, '#FF5C7A', '#FFFFFF', 4, 1.5), -0.1, 1.15, 0)]), GEO = { cart: [cart('#787FF9'), 1.25, 1.9], bug: [bug, 0.88, 2.2], train: [CS.merge([CS.put(cart('#5FEBD0'), -2.9, 0, 0), cart('#FF8A5C'), CS.put(cart('#787FF9'), 2.9, 0, 0), ...[-1.45, 1.45].map(x => P(CS.put(new THREE.BoxGeometry(0.6, 0.1, 0.12), x, 0.42, 0), '#20264A'))]), 4.2, 1.9] };
    const lanes = ROWS.map((q, r) => { if (q.kind !== 'road') return null; const [geo, half] = GEO[q.kit], n = Math.max(2, Math.floor(LOOP / (half * 2 + q.gap))), m = K.many(geo.clone(), n); return { q, r, m, half, n, off: rnd() * 9, at: i => ((i * LOOP) / n + 0) }; });
    /* suitcases on the belts */
    const paints = ['#0092FF', '#FF6F91', '#5FEBD0', '#FFD23F', '#A58BFF', '#FF9C4A'], caseGeo = n => { const w = n * T - 0.3, g = [CS.tone(CS.put(CS.roundBox(w, 0.62, T - 0.42, 0.2, 4), 0, 0.4, 0), '#C3CBDD', '#FFFFFF')]; for (const x of [-w * 0.3, w * 0.3]) g.push(P(CS.put(CS.roundBox(0.18, 0.66, T - 0.38, 0.05, 2), x, 0.4, 0), '#8F9ABB')); g.push(P(CS.put(CS.roundBox(0.7, 0.16, 0.16, 0.06, 2), 0, 0.42, T / 2 - 0.12), '#5A648A')); return CS.merge(g); };
    const belts = ROWS.map((q, r) => { if (q.kind !== 'belt') return null; const list = []; let x = 0; while (x < LOOP - 6) { const n = q.len[list.length % 2]; list.push({ x: x + n * T / 2, n }); x += n * T + q.gap; } const loop = x, by = [2, 3].map(n => { const l = list.filter(e => e.n === n), m = l.length ? K.many(caseGeo(n), l.length) : null; if (m) l.forEach((_, i) => m.tint(i, paints[(i * 2 + r) % paints.length])); return { n, l, m }; }); return { q, r, list, by, loop, off: 0, sink: list.map(() => 0) }; });
    /* sweets that fell off a trolley wait on the bench: a bonus for a detour */
    const bonus = K.whole(1.05), bh = K.glow('#0092FF', 3.4, true); let gift = null;
    const carry = K.good('case', 1.25); K.ghost({ pack: true });
    const you = { c: 0, r: 0, x: 0, z: 0, fx: 0, fz: 0, tx: 0, tz: 0, k: 1, yaw: Math.PI, want: -1, age: 9, held: 0 }, l = { view: { box: [W / 2 + 0.7, H / 2 + 0.4, -0.3, 1.8], pitch: 1 }, you, single: true }; let time = TIME, done = 0, far = 0, tick = 0, sunk = 0; const log = [], why = s => { log.push(s); };
    const start = () => { Object.assign(you, { c: (NC - 1) / 2, r: 0, k: 1, yaw: Math.PI, want: -1, held: 0 }); you.x = you.fx = you.tx = X(you.c); you.z = you.fz = you.tz = Z(0); time = TIME; far = 0; sunk = 0; };
    l.reset = full => { if (full) { done = 0; for (const g of gates) { g.full = false; g.k = 0; } gift = null; lanes.forEach(q => { if (q) q.off = rnd() * 9; }); } start(); place(); };
    const place = () => { if (!gift) { const free = gates.filter(g => !g.full); gift = { r: done % 2 ? 5 : 8, c: Math.floor(rnd() * NC), t: 0 }; if (gift.r === 8) gift.belt = Math.floor(rnd() * belts[8].list.length); } };
    l.say = () => ({ text: done + ' of 5 delivered', k: done / 5 }); l.hot = () => ({ text: Math.ceil(time) + (Math.ceil(time) === 1 ? ' second' : ' seconds') + ' for this one', k: time / TIME }); l.lost = () => done + ' of the 5 aligners ' + (done === 1 ? 'was' : 'were') + ' at ' + (done === 1 ? 'its gate.' : 'their gates.'); l.begin = q => q.step >= 0;
    const caseX = (b, i) => ((b.list[i].x + b.q.dir * b.off) % b.loop + b.loop) % b.loop - b.loop / 2, cartX = (n, i) => ((n.at(i) + n.q.dir * n.off) % LOOP + LOOP) % LOOP - LOOP / 2;
    /* which suitcase is under this spot, if any */
    const under = (r, x) => { const b = belts[r]; if (!b) return -1; for (let i = 0; i < b.list.length; i++) if (Math.abs(caseX(b, i) - x) < b.list[i].n * T / 2 + 0.12) return i; return -1; };
    function hop(d) {
      const [dx, dy] = [[0, 1], [1, 0], [0, -1], [-1, 0]][d], r = you.r + dy, x = you.x + dx * T; if (r < 0 || Math.abs(x) > W / 2 - 0.5) { you.yaw = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][d]; return false; } if (r === NR - 1) { const g = gates.find(g => Math.abs(g.x - x) < 1.15); if (!g || g.full) { you.yaw = Math.PI; G.sfx('no'); return false; } you.tx = g.x; } else you.tx = belts[r] ? x : X(clamp(Math.round(x / T + (NC - 1) / 2), 0, NC - 1));
      you.fx = you.x; you.fz = you.z; you.tz = Z(r); you.r = r; you.k = 0; you.yaw = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][d]; G.sfx('hop'); K.you.g.kick(2.2); if (r > far) { far = r; K.score(10); } return true;
    }
    l.step = (dt, q) => {
      const pace = K.pace() * lerp(1.25, 1.85, done / 4); lanes.forEach(n => { if (n) n.off += n.q.v * pace * dt; }); belts.forEach(b => { if (b) b.off += b.q.v * pace * dt; });
      time -= dt; if (time < 6 && Math.ceil(time) !== tick) { tick = Math.ceil(time); if (tick > 0) G.sfx('tock', 8); } if (time <= 0) { why('time'); K.write('Too late', you.x, 2, you.z); return K.lose(); }
      if (q.step >= 0) { you.want = q.step; you.age = 0; you.held = 0; } else { you.age += dt; if (q.way >= 0 && !q.ptr.on) { you.held += dt; if (you.held > 0.24 && you.k >= 1) { you.want = q.way; you.age = 0; } } else you.held = 0; if (q.up && q.short) { you.want = 0; you.age = 0; } }
      if (you.k < 1) { you.k = Math.min(1, you.k + dt / HOP); const b = belts[you.r]; if (b) you.tx += b.q.dir * b.q.v * pace * dt * 0.5; you.x = lerp(you.fx, you.tx, you.k); you.z = lerp(you.fz, you.tz, you.k); if (you.k >= 1) arrive(); }
      else if (you.want >= 0 && you.age < 0.22) { const d = you.want; you.want = -1; hop(d); }
      if (A.at !== 'run') return; const row = ROWS[you.r], b = belts[you.r];
      if (b && you.k >= 1) { const i = under(you.r, you.x); if (i < 0) { sunk = 0.01; why('belt ' + you.r); G.sfx('splash'); return K.lose(); } you.x += b.q.dir * b.q.v * pace * dt; b.sink[i] = Math.min(1, b.sink[i] + dt * 9); if (Math.abs(you.x) > W / 2 + 0.3) { why('edge'); G.sfx('clank'); return K.lose(); } }
      /* anything on wheels, also while you are still in the air between two lanes */
      for (const r of [you.r, you.k < 0.5 ? Math.round((H / 2 - T / 2 - you.fz) / T) : you.r]) { const n = lanes[r]; if (n) for (let i = 0; i < n.n; i++) if (Math.abs(cartX(n, i) - you.x) < n.half + 0.52 && Math.abs(you.z - Z(r)) < 1.05) { why('road ' + r); K.burst(you.x, 0.8, you.z, '#7CCBFF', 12); G.sfx('clank'); return K.lose(); } }
      if (gift) { gift.t += dt; const gb = gift.belt !== undefined, x = gb ? caseX(belts[8], gift.belt) : X(gift.c); if (you.r === gift.r && Math.abs(you.x - x) < 1.2 && you.k > 0.6) { gift = null; time = Math.min(TIME, time + 6); K.score(300, you.x, 2, you.z); G.sfx('unlock'); G.lens.ring(you.x, 1, you.z, 0.5); } }
    };
    function arrive() {
      if (ROWS[you.r].kind !== 'gate') { K.puff(you.x, 0.2, you.z, { n: 2, v: 1.6, up: 0.5, s: 0.22, life: 0.3, c: '#FFFFFF' }); return; }
      const g = gates.find(g => Math.abs(g.x - you.x) < 0.8); g.full = true; done++; const left = Math.ceil(time); K.score(200 + left * 20, g.x, 2.4, gz); G.sfx('seat'); G.sfx('ringpass', 4 + done); K.burst(g.x, 1, gz, '#5FEBD0', 14); G.shake(0.2); K.you.g.kick(4); if (done >= 5) return K.win(); gift = null; start(); place();
    }
    l.draw = dt => {
      const t = G.clock; if (A.at === 'ready') { lanes.forEach(n => { if (n) n.off += n.q.v * 0.8 * dt; }); belts.forEach(b => { if (b) b.off += b.q.v * 0.8 * dt; }); }
      lanes.forEach(n => { if (n) for (let i = 0; i < n.n; i++) n.m.put(i, cartX(n, i), Math.abs(Math.sin(t * 11 + i * 2 + n.r)) * 0.04, Z(n.r), 1, n.q.dir > 0 ? 0 : Math.PI); });
      belts.forEach(b => { if (!b) return; b.sink.forEach((v, i) => { b.sink[i] = Math.max(0, v - dt * 4); }); for (const g of b.by) if (g.m) g.l.forEach((e, i) => { const k = b.list.indexOf(e); g.m.put(i, caseX(b, k), 0.04 - b.sink[k] * 0.1, Z(b.r), 1); }); });
      for (const e of ribs) { const b = belts[e.r], off = ((e.q.dir * b.off) % 0.9 + 0.9) % 0.9; for (let i = 0; i < e.m.count; i++) { const x = -W / 2 - 0.9 + i * 0.9 + off; if (Math.abs(x) > W / 2 + 0.5) e.m.hide(i); else e.m.put(i, x, 0, Z(e.r)); } }
      gates.forEach((g, i) => { g.k = damp(g.k, g.full ? 1 : 0, 9, dt); home[i].o.visible = g.k > 0.02; home[i].o.scale.setScalar(Math.max(0.001, g.k * (1 + Math.sin(g.k * Math.PI) * 0.3))); home[i].halo.material.opacity = g.full ? 0.5 : 0.35 + Math.sin(t * 3 + i) * 0.15; home[i].halo.material.color.set(g.full ? '#5FEBD0' : '#FFFFFF'); });
      bonus.visible = bh.visible = !!gift; if (gift) { const gb = gift.belt !== undefined, x = gb ? caseX(belts[8], gift.belt) : X(gift.c), z = Z(gift.r); bonus.position.set(x, (gb ? 0.8 : 0.1) - bonus.low + 0.25 + Math.sin(t * 2.6) * 0.1, z); bonus.rotation.y = Math.sin(t * 1.2) * 0.6; bh.position.set(x, gb ? 0.8 : 0.06, z); }
      const up = you.k < 1 ? Math.sin(you.k * Math.PI) * 1.15 : 0, base = belts[you.r] ? 0.66 : 0.05, fall = sunk ? (sunk += dt) * -2.4 : 0, y = lerp(belts[Math.round((H / 2 - T / 2 - you.fz) / T)] ? 0.66 : 0.05, base, you.k) + up + fall;
      K.pose(dt, { x: you.x, y, z: you.z, yaw: you.yaw, speed: you.k < 1 ? 8 : 0, pitch: you.k < 1 ? 0.22 : 0, stretch: you.k < 1 ? 0.12 : 0, scale: 0.86, lean: -0.3 }); const g = K.you.lean; carry.visible = g.children[0].visible && A.at !== 'clear'; carry.position.set(you.x, y + 1.72 + Math.sin(t * 5) * 0.02, you.z - 0.5); carry.rotation.set(0.42, Math.PI, 0);
    };
    l.t = { ROWS, NC, T, W, X, Z, lanes, belts, cartX, caseX, under, gates, pace: () => K.pace() * lerp(1.25, 1.85, done / 4), time: () => time, HOP, log }; return l;
  }

  CS.LEVELS[6] = {
    name: 'Carry On', song: 'breakfast', look: { table: '#9FD6FF' }, build,
    tip: 'Take one aligner to each gate. Keep clear of the trolleys, and ride the suitcases over the belts.', keys: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to hop.', thumbs: 'Swipe to hop. A tap hops forward.'
  };
})();
