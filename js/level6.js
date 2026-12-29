/* Level 6, Fizz Pop: fizzy tablets hang from the ceiling with five aligners stuck between them. Shoot a tablet at two or more of the same colour
   and they fizz away. Whatever then hangs in the air falls down. The ceiling keeps coming lower. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, TAU } = CS;
  const P = CS.paint, D = 1.9, RH = D * 0.866, FLY = 34, COLORS = ['#FFFFFF', '#4FE3C4', '#FFD23F', '#FF6F91', '#A58BFF'];      // a tablet across, one row, speed

  function build(K) {
    const { G, A, root, V, tall } = K, NC = tall ? 9 : 13, ROWS = 14, W = NC * D + D / 2 + 0.3, H = tall ? 28 : 21.5, top = -H / 2 + 0.6, SY = H / 2 - 2.1, LINE = SY - 3.6, lim = W / 2 - D / 2, START = tall ? 8 : 7, SHOTS = 7;
    K.table(-1.6, 23);
    K.board(W, H, ['#1B7FDE', '#0F5DB4'], '#7CC6FF', g => { g.fillStyle = '#FF8FA8'; g.beginPath(); g.roundRect(-W / 2 + 0.4, LINE + 0.55, W - 0.8, 0.22, 0.11); g.fill(); });
    { const wall = (w, d, x, z) => CS.put(CS.roundBox(w, 1.6, d, 0.45, 4), x, 0.3, z); K.add(CS.tone(CS.merge([wall(1, H + 1, -W / 2 - 0.5, 0), wall(1, H + 1, W / 2 + 0.5, 0)]), '#8CCBFF', '#E3F4FF')); }
    /* the ceiling is a plunger that comes down */
    const lid = K.add(CS.merge([CS.tone(CS.roundBox(W - 0.1, 1.5, 1.5, 0.5, 4).translate(0, 0.62, -0.75), '#C9DCF5', '#FFFFFF'), ...[-1, 1].map(s => CS.tone(CS.put(new THREE.CylinderGeometry(0.42, 0.42, 24, 18).rotateX(Math.PI / 2), s * W * 0.3, 0.6, -12), '#8FB4DC', '#FFFFFF'))]));

    /* one tablet: a disc with a groove across, the shape of the ones in the tub */
    const disc = CS.spin([[0.02, 0.02], [0.72, 0.02], [0.88, 0.14], [0.9, 0.3], [0.86, 0.44], [0.74, 0.52], [0.66, 0.5], [0.62, 0.45], [0.02, 0.45]], 34); P(disc, (x, y, z) => { const r = Math.hypot(x, z), g = Math.min(1, smooth(0.05, 0.1, Math.abs(z)) + smooth(0.5, 0.6, r)); return CS.mix('#C9D3E6', '#FFFFFF', Math.min(smooth(0, 0.42, y) * 0.6 + 0.4, lerp(0.62, 1, g))); });
    const MAX = NC * (ROWS + 2) + 40, tabM = K.many(disc, MAX, null, true, true); for (let i = 0; i < MAX; i++) tabM.tint(i, '#FFFFFF');
    /* the aligners, each in its clear box between the tablets */
    const stuck = Array.from({ length: 5 }, () => { const g = K.good('case', 1.86), o = g, halo = K.glow('#5FEBD0', 3.9, true); return { g, o, halo, r: 0, c: 0, on: true, x: 0, z: 0, vy: 0, y: 0, vz: 0 }; });

    const grid = [], you = { x: 0, z: SY + 0.4, a: 0 }, l = { view: { box: [W / 2 + 1.2, H / 2 + 0.7, -0.3, 1.2], pitch: 1.2 }, you }, drops = [], fizz = []; let shift = 0, shiftTo = 0, odd = 0, cur = 0, next = 0, fly = null, shots = 0, freed = 0, load = 1, row = 0, streak = 0, warn = 0, seed = 0;
    const cols = r => (((r + odd) % 2 + 2) % 2 ? NC - 1 : NC), px = (r, c) => (c - (cols(r) - 1) / 2) * D, pz = r => top + D / 2 + r * RH + shift;
    const get = (r, c) => (grid[r] || {})[c], set = (r, c, v) => { (grid[r] = grid[r] || {})[c] = v; };
    const around = (r, c) => { const s = cols(r) === NC ? -1 : 0; return [[r, c - 1], [r, c + 1], [r - 1, c + s], [r - 1, c + s + 1], [r + 1, c + s], [r + 1, c + s + 1]].filter(([a, b]) => a >= 0 && b >= 0 && b < cols(a)); };
    const each = f => grid.forEach((q, r) => { for (const c in q) if (q[c]) f(q[c], r, +c); });
    const colours = () => { const s = new Set(); each(t => { if (t.k >= 0) s.add(t.k); }); return [...s]; }, draw = () => { const s = colours(); return s.length ? s[Math.floor(Math.random() * s.length)] : 0; };
    l.reset = full => {
      if (full) {
        grid.length = 0; shift = shiftTo = 0; odd = 0; freed = 0; shots = 0; streak = 0; const q = CS.rng(40 + seed++); for (let r = 0; r < START; r++) for (let c = 0; c < cols(r); c++) { const n = around(r, c).map(([a, b]) => get(a, b)).filter(Boolean); set(r, c, { k: n.length && q() < 0.42 ? n[Math.floor(q() * n.length)].k : Math.floor(q() * COLORS.length), s: 0, y: 0 }); }
        const spot = tall ? [[1, 1], [1, 6], [3, 4], [4, 1], [4, 6]] : [[1, 2], [1, 9], [3, 6], [4, 2], [4, 9]]; stuck.forEach((e, i) => { Object.assign(e, { on: true, r: spot[i][0], c: spot[i][1], vy: 0, y: 0, vz: 0 }); set(e.r, e.c, { k: -1, a: e, s: 0, y: 0 }); }); cur = draw(); next = draw();
      } else { /* one more chance: the ceiling goes back up, and the lowest rows go with it */ const low = lowest(); shiftTo = 0; shift = Math.max(shift, 0); let cut = 0; for (let r = grid.length - 1; r >= 0 && pz(r) - shift > LINE - 5.5; r--) { for (const c in grid[r] || {}) { const t = grid[r][c]; if (t && t.k >= 0) { fall(t, r, +c); grid[r][c] = null; cut++; } } } loose(); }
      fly = null; load = 1; you.a = 0; warn = 0;
    };
    const lowest = () => { let m = -1; each((t, r) => { m = Math.max(m, r); }); return m; };
    l.say = () => ({ text: freed + ' of 5 aligners free', k: freed / 5 }); l.hot = () => (warn > 0.75 ? { text: 'Nearly at the line', k: warn } : null); l.lost = () => freed + ' of the 5 aligners ' + (freed === 1 ? 'was' : 'were') + ' free.'; l.begin = q => q.any;
    function fall(t, r, c) { drops.push({ k: t.k, a: t.a, x: px(r, c), z: pz(r), y: 0.1, vx: (Math.random() - 0.5) * 3, vz: 2 + Math.random() * 3, vy: 3 + Math.random() * 3, t: 0 }); }
    /* everything that no longer hangs on to the ceiling comes down */
    function loose() {
      const seen = new Set(), todo = []; for (let c = 0; c < cols(0); c++) if (get(0, c)) { todo.push([0, c]); seen.add('0,' + c); } while (todo.length) { const [r, c] = todo.pop(); for (const [a, b] of around(r, c)) { const n = a + ',' + b; if (get(a, b) && !seen.has(n)) { seen.add(n); todo.push([a, b]); } } }
      let n = 0; each((t, r, c) => { if (seen.has(r + ',' + c)) return; if (t.a) free(t.a, r, c); else { fall(t, r, c); n++; } grid[r][c] = null; }); return n;
    }
    function free(e, r, c) { e.on = false; e.x = px(r, c); e.z = pz(r); e.y = 0.3; e.vy = 9; e.vz = 0; freed++; K.score(500, e.x, 2, e.z); G.sfx('collect'); G.lens.ring(e.x, 1, e.z, 0.7); K.you.g.kick(4); }
    function land(r, c, k) {
      set(r, c, { k, s: 0.6, y: 0 }); G.sfx('seat'); const seen = new Set([r + ',' + c]), todo = [[r, c]], same = [[r, c]]; while (todo.length) { const [a, b] = todo.pop(); for (const [p, q] of around(a, b)) { const n = p + ',' + q, t = get(p, q); if (t && t.k === k && !seen.has(n)) { seen.add(n); todo.push([p, q]); same.push([p, q]); } } }
      for (const [a, b] of around(r, c)) { const t = get(a, b); if (t) t.y = 0.25; }
      if (same.length > 2) {
        streak++; same.forEach(([a, b], i) => { const x = px(a, b), z = pz(a); grid[a][b] = null; fizz.push({ x, z, t: -i * 0.045, k }); }); const n = loose(), pts = same.length * 20 + n * n * 10 + n * 20 + (streak > 1 ? streak * 20 : 0); K.score(pts, px(r, c), 1.8, pz(r)); G.sfx('pour'); G.sfx('ringpass', Math.min(12, 2 + streak + n)); if (n > 3) G.shake(0.3); K.you.g.kick(2.5); if (freed >= 5) { each((t, r, c) => { fall(t, r, c); grid[r][c] = null; }); return K.win(); }
      } else streak = 0;
      /* every few shots the ceiling comes down a row, sooner the longer it takes */
      if (++shots >= Math.max(4, SHOTS - Math.floor((START * NC - 0) / 200) - Math.floor(freed / 2))) { shots = 0; if (Math.random() < 0.55 || lowest() < 5) extra(); else { shiftTo += RH; } G.sfx('press'); G.shake(0.25); }
    }
    /* or a whole new row comes in at the top */
    function extra() { odd = 1 - odd; grid.unshift({}); for (const e of stuck) if (e.on) e.r++; shift -= RH; for (let c = 0; c < cols(0); c++) { const n = [get(1, c), get(1, c - 1)].filter(t => t && t.k >= 0); set(0, c, { k: n.length && Math.random() < 0.45 ? n[0].k : Math.floor(Math.random() * COLORS.length), s: 0.4, y: 0 }); } }
    /* where a shot at this angle goes: its corners, and where it ends */
    function trace(a) { let x = 0, z = SY - 0.6, dx = Math.sin(a), dz = -Math.cos(a), out = [[x, z]], n = 0, w = lim; while (n++ < 900) { x += dx * 0.12; z += dz * 0.12; if (Math.abs(x) > w) { x = Math.sign(x) * w; dx *= -1; out.push([x, z]); if (out.length > 6) break; } if (z <= pz(0) - 0.02 || touch(x, z)) break; } out.push([x, z]); return out; }
    const touch = (x, z) => { const r0 = Math.round((z - pz(0)) / RH); for (let r = Math.max(0, r0 - 1); r <= r0 + 1; r++) { const q = grid[r]; if (!q) continue; for (const c in q) if (q[c]) { const dx = x - px(r, +c), dz = z - pz(r); if (dx * dx + dz * dz < D * D * 0.72) return true; } } return false; };
    function home(x, z) { let best = null, bd = 1e9; const r0 = Math.round((z - pz(0)) / RH); for (let r = Math.max(0, r0 - 1); r <= r0 + 1; r++) for (let c = 0; c < cols(r); c++) { if (get(r, c)) continue; if (r > 0 && !around(r, c).some(([a, b]) => get(a, b))) continue; const d = (x - px(r, c)) ** 2 + (z - pz(r)) ** 2; if (d < bd) { bd = d; best = [r, c]; } } return best; }
    l.step = (dt, q) => {
      /* aim with the keys, or at the pointer */
      if (q.x) you.a = clamp(you.a + q.x * dt * (Math.abs(you.held = clamp((you.held || 0) + dt, 0, 0.6)) < 0.25 ? 0.75 : 1.7), -1.32, 1.32); else you.held = 0;
      if (q.ptr.on && (q.ptr.mouse || q.ptr.down || q.up)) { const w = K.point(0.4); if (w) you.a = clamp(Math.atan2(w.x, Math.max(0.4, SY - 0.6 - w.z)), -1.32, 1.32); }
      const shoot = q.ptr.on && !q.ptr.mouse ? q.up : q.tap; load = Math.min(1, load + dt * 5.5); if (q.dash && !fly) { [cur, next] = [next, cur]; load = 0.4; G.sfx('switch'); }
      if (shoot && !fly && load >= 1) { fly = { x: 0, z: SY - 0.6, dx: Math.sin(you.a), dz: -Math.cos(you.a), k: cur }; const s = colours(); cur = s.includes(next) || !s.length ? next : draw(); next = draw(); load = 0; G.sfx('cannon'); K.you.g.kick(3); K.puff(0, 0.7, SY - 1.4, { n: 5, v: 2, up: 1.5, s: 0.25, life: 0.35, c: '#FFFFFF' }); }
      shift += clamp(shiftTo - shift, -9 * dt, 9 * dt);
      if (fly) { let left = FLY * dt; while (left > 0) { left -= 0.12; fly.x += fly.dx * 0.12; fly.z += fly.dz * 0.12; if (Math.abs(fly.x) > lim) { fly.x = Math.sign(fly.x) * lim; fly.dx *= -1; G.sfx('tock', 1); } if (fly.z <= pz(0) || touch(fly.x, fly.z)) { const h = home(fly.x, fly.z), k = fly.k; fly = null; if (h) land(h[0], h[1], k); break; } } }
      const m = lowest(), z = m < 0 ? -99 : pz(m) + D / 2; warn = clamp(1 - (LINE - z) / (RH * 2.6)); if (z > LINE + 0.7 && A.at === 'run' && !fly) K.lose();
    };
    /* the aim: one thin line that bounces off the walls */
    const aimM = K.many(P(new THREE.BoxGeometry(0.12, 0.05, 1), '#FFFFFF'), 7, new THREE.MeshBasicMaterial({ color: '#BFE6FF', fog: false }), false), shotM = K.many(disc.clone(), 2, null, true); shotM.tint(0, '#FFFFFF'); shotM.tint(1, '#FFFFFF');
    const flyM = K.many(disc.clone(), 1, null, true); flyM.tint(0, '#FFFFFF'); const tub = K.add(CS.tone(CS.spin([[0.02, 0], [1.5, 0], [1.62, 0.12], [1.66, 0.5], [1.55, 0.62], [1.32, 0.6], [1.28, 0.34], [0.02, 0.3]], 44), '#B9D4F5', '#FFFFFF')); tub.position.set(0, 0, SY - 0.6);
    const tabs = K.good('tabBox', 3.4); tabs.rotation.set(-0.5, 0.45, 0); tabs.position.set(-W / 2 + 2.6, 1.7, SY + 0.6); K.ghost();
    l.draw = dt => {
      const t = G.clock; let n = 0; lid.position.z = pz(0) - D / 2;
      each((q, r, c) => { q.s = damp(q.s, 0, 9, dt); q.y = damp(q.y, 0, 8, dt); const x = px(r, c), z = pz(r), low = warn > 0.75 && r === lowest() ? Math.sin(t * 22) * 0.05 : 0; if (q.a) { const e = q.a; e.x = x; e.z = z; e.y = 0.12 + Math.sin(t * 1.7 + r) * 0.05; return; } if (n < MAX) { tabM.put(n, x + low, q.y, z, 1 - q.s * 0.3, (r * 5 + c * 3) % 7); tabM.tint(n++, COLORS[q.k]); } });
      for (let i = fizz.length - 1; i >= 0; i--) { const f = fizz[i]; const was = f.t; f.t += dt; if (was < 0 && f.t >= 0) { K.burst(f.x, 0.5, f.z, COLORS[f.k], 6); G.sfx('pop'); } if (f.t < 0 && n < MAX) { tabM.put(n, f.x, 0, f.z, 1); tabM.tint(n++, COLORS[f.k]); } if (f.t >= 0) fizz.splice(i, 1); }
      for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t += dt; d.vy -= 26 * dt; d.y += d.vy * dt; d.vz += 22 * dt; d.x += d.vx * dt; d.z += d.vz * dt; if (d.y < 0 && d.vy < 0) { d.y = 0; d.vy *= -0.4; } if (d.z > H / 2 + 5 || d.t > 3) { drops.splice(i, 1); continue; } if (n < MAX) { tabM.put(n, d.x, d.y, d.z, 1, d.t * 3, 1, d.t * 2); tabM.tint(n++, COLORS[d.k]); } } for (; n < MAX; n++) tabM.hide(n);
      for (const e of stuck) { if (!e.on) { e.vy -= 13 * dt; e.y += e.vy * dt; e.z = damp(e.z, SY, 2.2, dt); e.x = damp(e.x, 0, 2.2, dt); } e.g.visible = e.on || e.y > 0; e.halo.visible = e.on; e.g.position.set(e.x, e.y, e.z); e.g.rotation.set(0.3, Math.PI + Math.sin(t * 1.1 + e.x) * 0.25 + (e.on ? 0 : t * 7), 0); e.halo.position.set(e.x, 0.08, e.z); }
      const path = A.at === 'run' || A.at === 'ready' ? trace(you.a) : []; for (let i = 0; i < 7; i++) { const a = path[i], b = path[i + 1]; if (!b) { aimM.hide(i); continue; } const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.max(0.01, Math.hypot(dx, dz)); aimM.setMatrixAt(i, CS.matrix((a[0] + b[0]) / 2, 0.42, (a[1] + b[1]) / 2, 0, Math.atan2(dx, dz), 0, 1, 1, len)); } aimM.instanceMatrix.needsUpdate = true;
      const k = smooth(0, 1, load); shotM.put(0, 0, 0.36, SY - 0.6, 0.4 + 0.6 * k, you.a); shotM.tint(0, COLORS[cur]); shotM.put(1, 3.1, 0.1, SY + 0.3, 0.66, 0.4); shotM.tint(1, COLORS[next]); if (fly) { flyM.put(0, fly.x, 0.3, fly.z, 1, t * 9); flyM.tint(0, COLORS[fly.k]); } else flyM.hide(0);
      K.pose(dt, { x: -Math.sin(you.a) * 0.9, y: 0.35, z: SY + 1.35, yaw: Math.PI - you.a, scale: 0.95, happy: streak > 1 });
    };
    l.t = { trace, get, around, cols, px, pz, colours, cur: () => cur, next: () => next, busy: () => !!fly || load < 1, stuck, home, each, SY, you }; return l;
  }

  CS.LEVELS[5] = {
    name: 'Fizz Pop', song: 'candy', look: { table: '#5BB9FF' }, build,
    tip: 'Match three or more tablets to fizz them away and free the five aligners, before the ceiling pushes everything over the line.', keys: 'Aim with the mouse or <kbd>A</kbd><kbd>D</kbd>, shoot with a click or <kbd>Space</kbd>, swap with <kbd>F</kbd>.', thumbs: 'Drag to aim and let go to shoot.'
  };
})();
