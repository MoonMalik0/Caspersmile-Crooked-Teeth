/* Level 2, Blue Light: the whitening light against three waves of things that stain, and then the mug they came in.
   What drips on a tooth stains it, and your light whitens it again. The gel from the kit widens the light for a while. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, TAU } = CS;
  const P = CS.paint;
  const WAVES = [{ rows: 3, v: 2.1, drip: 1.25, dive: 0 }, { rows: 4, v: 2.6, drip: 0.95, dive: 6.5 }, { rows: 4, v: 3.1, drip: 0.74, dive: 4.2 }];
  const FIRE = 0.27, WIDE = 7, HP = 34, SHADE = ['#FFFFFF', '#FFF0BE', '#F0C766', '#B9782F', '#6E4222'];
  const JUICE = ['#8B4A22', '#8F3FD6', '#F08A1C'];

  function build(K) {
    const { G, A, root, tall } = K, W = tall ? 17 : 28, H = tall ? 27 : 20.5, COLS = tall ? 6 : 10, GX = tall ? 2.2 : 2.25, GZ = 2.05, TEETH = tall ? 4 : 7, top = -H / 2 + 1.7, TZ = H / 2 - 5.6, YZ = H / 2 - 2.6, lim = W / 2 - 1.5;
    K.table(-1.5, 24);
    K.board(W, H, ['#2B3AA0', '#1B2576'], '#3F62DB', g => {
      /* the gum the teeth stand in, and the light of the device on the floor */
      g.fillStyle = '#E86A86'; g.beginPath(); g.roundRect(-W / 2 + 0.5, TZ - 0.95, W - 1, 1.9, 0.95); g.fill(); g.fillStyle = '#FF93A6'; g.beginPath(); g.roundRect(-W / 2 + 0.7, TZ - 0.82, W - 1.4, 1.25, 0.62); g.fill();
    });
    { const d = [], cup = (x, z, s, c, r) => d.push(CS.put(CS.mess.cup(c), x, -1.5, z, 0, r, 0, s, s, s)), berry = (x, z, s) => d.push(CS.put(CS.mess.berry(), x, -1.5, z, 0, x, 0, s, s, s)), hw = W / 2 + 1; for (const s of [-1, 1]) { cup(s * (hw + 4.4), -H / 2 + 3, 5, s > 0 ? '#FF7FA8' : '#5FE0C4', s > 0 ? 0.4 : 2.7); berry(s * (hw + 3.6), 1.5, 2.6); berry(s * (hw + 6.4), 3.4, 2); cup(s * (hw + 5), H / 2 - 1.5, 3.4, s > 0 ? '#FFD23F' : '#FF7FA8', s > 0 ? 2 : 0.6); } K.add(CS.merge(d)); }

    /* the teeth */
    const teeth = [], tooth = K.many(P(CS.toothGeo(CS.SHAPES.M, 2.5, 1.35, 1.7, { around: 30, wall: 6, y0: -0.2 }), (x, y) => CS.mix('#DCE6FF', '#FFFFFF', smooth(0, 1.2, y))), TEETH); for (let i = 0; i < TEETH; i++) { teeth.push({ x: (i - (TEETH - 1) / 2) * ((W - 1.4) / TEETH), s: 0, k: 0, hit: 0 }); tooth.tint(i, SHADE[0]); }
    /* the rows: coffee, berries, sauce */
    const kinds = [K.many(CS.put(CS.mess.cup(), 0, 0, 0, 0, -0.5, 0, 1.32, 1.32, 1.32), COLS * 2), K.many(CS.put(CS.mess.berry(), 0, 0, 0, 0, 0, 0, 1.38, 1.38, 1.38), COLS * 2), K.many(CS.put(CS.mess.drop(), 0, 0, 0, 0, 0, 0, 1.36, 1.2, 1.36), COLS * 2)];
    const shotGeo = P(new THREE.CapsuleGeometry(0.13, 0.75, 4, 10).rotateX(Math.PI / 2), '#FFFFFF'), shots = [], shotM = K.many(shotGeo, 60, new THREE.MeshBasicMaterial({ color: '#A8E2FF', fog: false }), false), drips = [], dripM = K.many(CS.mess.drip(), 60, CS.mat({ emissive: '#2A2A2A' }), true); for (let i = 0; i < 60; i++) dripM.tint(i, '#FFFFFF');
    const gels = [0, 1, 2].map(() => { const o = K.good('syringe', 2.3); o.visible = false; return { o, on: false, x: 0, z: 0, t: 0 }; });
    /* the mug at the end */
    const mug = new THREE.Group(), mugMat = CS.mat({ emissive: '#000000' }); mug.add(CS.mesh(CS.put(CS.mess.cup('#FF5C7A'), 0, 0, 0, 0, 0, 0, 5.2, 5.2, 5.2), mugMat)); root.add(mug); mug.visible = false;
    /* you, behind the light */
    const you = { x: 0, z: YZ, v: 0 }, led = K.good('led', 3); led.rotation.x = -Math.PI / 2 + 0.16; const beam = K.glow('#3FA9FF', 9, true), tip = K.glow('#8FD8FF', 3.4); beam.scale.z = 13; K.ghost();

    const l = { view: { box: [W / 2 + 1, H / 2 + 0.7, -0.4, 1.4], pitch: 1.02 }, you }, f = { x: 0, z: 0, dir: 1, in: 0 };
    let list = [], wave = 0, reload = 0, dripT = 0, diveT = 0, wide = 0, boss = null, rest = 0, step = 0, kills = 0, combo = 0;
    const total = WAVES.reduce((n, w) => n + w.rows * COLS, 0);
    function fill(n) {
      wave = n; const w = WAVES[n]; Object.assign(f, { x: 0, z: top + (n ? 0.4 : 0), dir: n % 2 ? -1 : 1, in: 1, drop: 0 }); list = []; const gifts = new Set([Math.floor(COLS * w.rows * 0.28), Math.floor(COLS * w.rows * 0.7)]);
      for (let r = 0; r < w.rows; r++) for (let c = 0; c < COLS; c++) list.push({ r, c, kind: (w.rows - 1 - r) % 3, on: true, x: 0, z: 0, gift: gifts.has(list.length), t: (r * 7 + c * 3) % 5, dive: 0, k: 1 }); dripT = 1.4; diveT = w.dive; boss = null; mug.visible = false;
    }
    l.reset = full => { if (full) { kills = 0; wide = 0; fill(0); for (const t of teeth) t.s = 0; } else if (boss) { boss.t = 0; } else { f.z = top; f.in = 1; for (const s of list) s.dive = 0; } shots.length = drips.length = 0; for (const g of gels) g.on = false; Object.assign(you, { x: 0, v: 0 }); reload = 0; rest = 0; combo = 0; };
    l.say = () => ({ text: boss ? 'The last mug' : 'Wave ' + (wave + 1) + ' of 3', k: boss ? 0.78 + 0.22 * (1 - boss.hp / HP) : (kills / total) * 0.78 }); l.hot = () => (wide > 0 ? { text: 'Wider light', k: wide / WIDE } : null);
    l.lost = () => (boss ? 'You were ' + boss.hp + ' hits away from the end of it.' : 'You got to wave ' + (wave + 1) + ' of 3.'); l.begin = q => q.any;
    const juice = (x, z, kind, v, vx) => { if (drips.length < 58) drips.push({ x, z, kind, v, vx: vx || 0 }); };

    l.step = (dt, q) => {
      const w = WAVES[wave], pace = K.pace(), was = you.x; you.x = K.slide(q, you.x, dt, 14.5, -lim, lim); you.v = damp(you.v, (you.x - was) / Math.max(dt, 1e-3), 14, dt);
      /* the light */
      reload -= dt; wide = Math.max(0, wide - dt); if (q.hold && reload <= 0) { reload = FIRE; for (const o of wide > 0 ? [-1.05, 0, 1.05] : [0]) if (shots.length < 58) shots.push({ x: you.x + o, z: YZ - 2, x0: o }); G.sfx('beam'); K.you.g.kick(0.35); }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i], z0 = s.z; s.z -= 30 * dt; let gone = s.z < -H / 2 + 0.4;
        /* a stained tooth takes the light, and gets whiter */
        if (!gone && z0 > TZ - 0.4 && s.z < TZ + 0.7) { const t = teeth.find(t => Math.abs(t.x - s.x) < 1.35); if (t && t.s > 0) { t.s--; t.hit = 1; gone = true; K.score(5); G.sfx('mint', 6 + (4 - t.s)); K.puff(s.x, 1.5, TZ, { n: 5, v: 2, up: 2.4, s: 0.22, life: 0.45, c: '#FFFFFF' }); } }
        if (!gone) for (const e of list) if (e.on && Math.abs(e.x - s.x) < 0.95 && e.z > s.z - 0.8 && e.z < z0 + 0.8) { gone = true; pop(e); break; }
        if (!gone && boss && boss.in <= 0 && Math.abs(boss.x - s.x) < 2.9 && s.z < boss.z + 2.2) { gone = true; boss.hp--; boss.hit = 1; K.score(15); G.sfx(boss.hp % 4 ? 'tock' : 'bosshit', 3); K.puff(s.x, 2, boss.z + 2.4, { n: 4, v: 3, up: 2, s: 0.2, life: 0.4, c: '#C98A55' }); if (boss.hp <= 0) { K.burst(boss.x, 2, boss.z, '#FF5C7A', 40); K.burst(boss.x, 2.5, boss.z, '#8B4A22', 30); G.sfx('bossdown'); G.shake(1); mug.visible = false; boss = null; K.score(1500, you.x, 3, 0); K.win(); return; } }
        if (gone) shots.splice(i, 1);
      }
      /* the rows go from side to side, and one step nearer at each edge. The fewer there are, the faster they go */
      const alive = list.filter(e => e.on); f.in = Math.max(0, f.in - dt / 0.9);
      if (alive.length) {
        const fast = w.v * pace * lerp(1, 3.5, Math.pow(1 - alive.length / list.length, 1.7)), march = alive.filter(e => !e.dive), hw = (COLS - 1) / 2; if (!f.in) { f.x += f.dir * fast * dt; step += fast * dt; } f.z = damp(f.z, f.z + f.drop, 9, dt); f.drop = damp(f.drop, 0, 9, dt);
        let edge = false, low = -99; for (const e of march) { const x = f.x + (e.c - hw) * GX; if (f.dir > 0 ? x > lim + 0.2 : x < -lim - 0.2) edge = true; low = Math.max(low, f.z + e.r * GZ); } if (edge) { f.dir *= -1; f.x += f.dir * 0.05; f.z += 0.86; G.sfx('thud'); }
        for (const e of alive) { if (!e.dive) { e.x = f.x + (e.c - hw) * GX; e.z = f.z + e.r * GZ - smooth(0, 1, f.in) * 9; } }
        if (low > TZ - 1.5) { for (const e of march) K.puff(e.x, 0.5, e.z, { n: 2 }); return K.lose(); }
        /* drips, from the lowest of a column, more often over your head */
        if (!f.in && (dripT -= dt) <= 0) { dripT = (w.drip * lerp(0.75, 1.25, Math.random())) / pace; const near = Math.random() < 0.45, cols = [...new Set(march.map(e => e.c))]; if (cols.length) { cols.sort((a, b) => Math.abs(f.x + (a - hw) * GX - you.x) - Math.abs(f.x + (b - hw) * GX - you.x)); const c = near ? cols[0] : cols[Math.floor(Math.random() * cols.length)], e = march.filter(e => e.c === c).sort((a, b) => b.r - a.r)[0]; juice(e.x, e.z + 0.8, e.kind, (9 + wave * 1.6) * pace); G.sfx('bud'); } }
        if (w.dive && !f.in && (diveT -= dt) <= 0) { diveT = w.dive / pace; const c = march.filter(e => e.r === 0 || march.length < 9); if (c.length) { const e = c[Math.floor(Math.random() * c.length)]; e.dive = 0.001; e.x0 = e.x; e.z0 = e.z; e.side = e.x > you.x ? -1 : 1; G.sfx('swoop'); } }
        for (const e of alive) if (e.dive) { e.dive += dt; const k = e.dive; e.z += (3 + k * 5.4) * pace * dt; e.x = clamp(e.x + (Math.sin(k * 3.1) * 7.5 * e.side + clamp(you.x - e.x, -1, 1) * 3.8) * dt, -lim, lim); if (e.z > H / 2 + 1) { e.dive = 0; } }
      } else if (!boss) { if (!rest) { rest = 1.1; G.sfx('ringpass', wave + 3); for (const t of teeth) if (t.s) { t.s--; t.hit = 1; } } else if ((rest -= dt) <= 0) { rest = 0; if (wave < 2) fill(wave + 1); else { boss = { hp: HP, x: 0, z: top + 1.4, t: 0, in: 1, hit: 0, n: 0, wait: 1.2 }; mug.visible = true; G.sfx('bossin'); G.audio.tune('boss'); } } }

      if (boss) {
        boss.t += dt; boss.in = Math.max(0, boss.in - dt / 1.1); boss.hit = Math.max(0, boss.hit - dt * 6); const mad = 1 - boss.hp / HP; boss.x = Math.sin(boss.t * lerp(0.75, 1.3, mad)) * (W / 2 - 3.6); boss.z = top + 1.4 + Math.sin(boss.t * 0.55) * 1.6 - smooth(0, 1, boss.in) * 9;
        if (!boss.in && (boss.wait -= dt) <= 0) {
          const v = 9.5 * pace, n = boss.n++ % 4; if (n === 1) { boss.wait = lerp(1.5, 0.95, mad); for (let i = -2; i <= 2; i++) juice(boss.x + i * 0.8, boss.z + 2.4, 0, v, i * 2.5); G.sfx('pour'); }
          else if (n === 3) { boss.wait = lerp(1.7, 1.1, mad); for (const s of [-1, 1]) list.push({ r: 0, c: 0, kind: 1, on: true, x: boss.x + s * 2, z: boss.z + 1, dive: 0.001, side: s, t: 0, k: 1, extra: true, gift: s > 0 && mad > 0.25 && !gels.some(g => g.on) && wide <= 0 }); G.sfx('swoop'); }
          else { boss.wait = lerp(1, 0.6, mad); const d = you.x - boss.x; for (const o of [-0.5, 0.5]) juice(boss.x + o, boss.z + 2.4, 0, v * 1.1, clamp(d * 0.6, -6, 6)); G.sfx('spit'); }
        }
      }

      for (let i = drips.length - 1; i >= 0; i--) {
        const d = drips[i], z0 = d.z; d.z += d.v * dt; d.x += d.vx * dt; let gone = d.z > H / 2 + 0.6 || Math.abs(d.x) > W / 2 + 0.4;
        if (!gone && z0 < TZ && d.z >= TZ - 0.5) { const t = teeth.find(t => Math.abs(t.x - d.x) < 1.35); if (t && t.s < 4) { t.s++; t.hit = 1; gone = true; G.sfx('splat'); K.puff(d.x, 1.7, TZ, { n: 6, v: 2.4, up: 2, s: 0.22, life: 0.45, c: JUICE[d.kind], fall: 12 }); } }
        if (!gone && Math.abs(d.x - you.x) < 1.25 && Math.abs(d.z - YZ) < 1.4) { gone = true; if (K.lose(true)) { combo = 0; drips.length = 0; break; } }
        if (gone) drips.splice(i, 1);
      }
      for (const e of list) if (e.on && e.dive && Math.abs(e.x - you.x) < 1.6 && Math.abs(e.z - YZ) < 1.6) { if (K.lose(true)) { pop(e, true); break; } }
      if (list.length && list[0].extra) list = list.filter(e => e.on && e.z < H / 2 + 0.8);
      for (const g of gels) if (g.on) { g.t += dt; g.z += 5.6 * dt; if (Math.abs(g.x - you.x) < 2 && Math.abs(g.z - YZ) < 1.7) { g.on = false; wide = WIDE; K.score(100, you.x, 2.4, YZ - 2); G.sfx('unlock'); K.you.g.kick(3); G.lens.ring(you.x, 1, YZ, 0.7); } else if (g.z > H / 2 + 1) g.on = false; }
    };
    function pop(e, quiet) { e.on = false; if (!e.extra) kills++; if (!quiet) { const n = e.dive ? 120 : 20 + (2 - e.kind) * 10; if (e.dive) K.score(n, e.x, 1.8, e.z); else K.score(n); G.sfx('pop'); } K.burst(e.x, 0.8, e.z, JUICE[e.kind], 9); if (e.gift) { const g = gels.find(g => !g.on); if (g) { g.on = true; g.x = e.x; g.z = e.z; g.t = 0; } } }

    l.draw = dt => {
      const t = G.clock, n = [0, 0, 0], beat = Math.floor(step / 0.9) % 2;
      for (const e of list) if (e.on) { const q = e.dive ? e.dive * 9 : 0, up = Math.abs(Math.sin(t * 5 + e.c * 0.7 + e.r)) * 0.18; kinds[e.kind].put(n[e.kind]++, e.x, up + (e.dive ? 0.5 : 0), e.z, 1, e.dive ? Math.sin(q) * 0.8 : 0, 1 + up * 0.35, e.dive ? 0.4 : 0, (beat ? 1 : -1) * 0.12); }
      kinds.forEach((m, i) => { for (let k = n[i]; k < m.count; k++) m.hide(k); });
      for (let i = 0; i < 60; i++) { const s = shots[i], d = drips[i]; if (s) shotM.put(i, s.x, 0.9, s.z); else shotM.hide(i); if (d) { dripM.put(i, d.x, 0.7, d.z, 1.5, Math.atan2(d.vx, d.v)); dripM.tint(i, JUICE[d.kind]); } else dripM.hide(i); }
      teeth.forEach((q, i) => { q.k = damp(q.k, q.s, 10, dt); q.hit = Math.max(0, q.hit - dt * 4); const a = Math.floor(q.k), c = CS.mix(SHADE[a], SHADE[Math.min(4, a + 1)], q.k - a); tooth.put(i, q.x, 0, TZ, 1 + q.hit * 0.07); tooth.tint(i, c); });
      for (const g of gels) { g.o.visible = g.on; if (g.on) { g.o.position.set(g.x, 1.3, g.z); g.o.rotation.set(0.5, Math.sin(g.t * 3) * 0.6, 0.35); } }
      if (boss) { mug.position.set(boss.x, 0.1 + Math.abs(Math.sin(t * 3)) * 0.3, boss.z); mug.rotation.set(0.16 + boss.hit * 0.1, Math.PI * 0.9 + Math.sin(t * 1.3) * 0.25, Math.sin(t * 3) * 0.06); mug.scale.setScalar(1 + boss.hit * 0.05); mugMat.emissive.setRGB(boss.hit * 0.5, boss.hit * 0.5, boss.hit * 0.5); }
      const on = A.at === 'run' ? 1 : 0.5, lit = 0.55 + clamp(reload / FIRE) * 0.45; led.position.set(you.x, 1.15, YZ); led.rotation.z = clamp(-you.v * 0.016, -0.24, 0.24); beam.position.set(you.x, 0.04, YZ - 7); beam.scale.x = damp(beam.scale.x, wide > 0 ? 10 : 6, 8, dt); beam.material.opacity = 0.42 * on * lit; tip.position.set(you.x, 1.4, YZ - 1.8); tip.material.opacity = lit * on;
      K.pose(dt, { x: you.x, y: 0.3, z: YZ + 2.35, yaw: Math.PI + clamp(-you.v * 0.03, -0.5, 0.5), speed: Math.abs(you.v) * 0.7, scale: 1.02, pitch: 0.1, happy: wide > 0 });
    };
    l.gone = () => {}; l.t = { teeth, drips, shots, list: () => list, boss: () => boss, gels, wide: () => wide, f, YZ, lim }; return l;      // for the test player
  }

  CS.LEVELS[1] = {
    name: 'Blue Light', song: 'bath', look: { table: '#141C58', dark: 1 }, build,
    tip: 'Clear the stains before they reach the teeth. Light on a stained tooth whitens it again.', keys: '<kbd>A</kbd><kbd>D</kbd> or the mouse to move, hold <kbd>Space</kbd> or the button to shine.', thumbs: 'Drag to move. The light shines while you touch.'
  };
})();
