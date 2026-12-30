/* Townsfolk, mints, and the mints you carry to spend. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, damp, smooth, TAU } = CS;
  const P = CS.paint;

  /* ---------- people to talk to ----------
     cast: [{ hat, at: [x, z], y, color, yaw, say: [[test, text], ...], hear: how far off they start talking, up: how high their words stand }]. The first line whose test passes is the one they say.
     o.lean(): how crooked they stand, from 1 to 0. */
  CS.makeFolk = function (scene, cast, G, o) {
    o = Object.assign({ lean: () => 0 }, o);
    const folk = cast.map((c, i) => {
      const [x, z] = c.at, y = c.y === undefined ? CS.heightAt(x, z) : c.y, g = CS.makeGhost({ color: c.color || '#E3EBF5', hat: c.hat });
      g.root.scale.setScalar(0.82); g.root.position.set(x, y, z); scene.add(g.root);
      const a = (i * 2.4) % TAU, home = c.yaw !== undefined ? c.yaw : o.face ? Math.atan2(o.face.x - x, o.face.z - z) : 0;
      g.root.rotation.y = home;
      CS.col.add({ type: 'cyl', x, z, r: 0.55, y0: y - 1, y1: y + 1.4, thin: true });
      return { g, c, x, y, z, home, lean: [Math.cos(a) * 0.3, Math.sin(a) * 0.3], near: false, hop: 0 };
    });
    const api = {
      list: folk, talking: null,
      update(dt) {
        const p = G.player.pos, hush = G.here.hush && G.here.hush(); let best = null, bd = 1e9;
        for (const f of folk) {
          const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz);
          f.g.root.visible = Math.hypot(G.camera.position.x - f.x, G.camera.position.z - f.z) < 85;
          if (!f.g.root.visible) continue;
          if (d < bd && d < (f.c.hear || 5.2) && Math.abs(p.y - f.y) < 4) { bd = d; best = f; }
          f.g.root.rotation.y = CS.dampAng(f.g.root.rotation.y, d < 9 ? Math.atan2(dx, dz) : f.home, 4, dt);
          const l = o.lean();
          f.g.update(dt, { pitch: f.lean[0] * l, roll: f.lean[1] * l });
        }
        if (G.boss || hush) best = null;
        if (best !== api.talking) { if (best) { best.g.kick(2.4); G.sfx('babble'); } api.talking = best; }
      },
      line(f) { for (const [test, text] of f.c.say) if (test()) return text; return ''; },
      cheer() { folk.forEach((f, i) => setTimeout(() => f.g.kick(4), i * 90)); }
    };
    return api;
  };

  /* the town's twelve */
  CS.townCast = function (town, places, G) {
    const has = k => G.has(k), n = () => G.count(), night = () => G.night > 0.6, L = CS.PLACES;
    const by = (i, d, along) => { const h = town.houses[i], p = CS.arch.off(h.s + (along || 0), d); return [p.x, p.z]; };
    const st = places.stonePath;
    const CAST = [
      { hat: 'beret', at: [-5.2, 56.2], say: [[() => n() === 0, 'Welcome to Crooked Town. Every house here leans, and so do I.'], [() => n() < 4, 'Did you feel that? The whole street just moved.'], [() => n() < 12, 'I hung a picture today. It stayed level for a whole hour.'], [() => true, 'Dead straight. I keep walking out just to look at it.']] },
      { hat: 'cap', at: [11.4, 48.4], hear: 3.6, say: [[night, 'Moon\u2019s up, so the Nightlong aligners are out. Look high, and look far.'], [() => !(has('moon') && has('stones') && has('snore') && has('lamps')), 'Some aligners only come out after dark. Ring the bell and see.'], [() => true, 'Day or night, it\u2019s still a lovely bell.']] },
      { hat: 'chef', at: by(6, 7.6, -0.012), say: [[() => n() < 5, 'Every cake I bake slides off the table. Every single one.'], [() => n() < 10, 'Flat cakes! Well. Flatter cakes.'], [() => true, 'Look at that. A cake that sits where you put it.']] },
      { hat: 'straw', at: [47.4, 5.2], say: [[() => !has('garden'), 'One of my mint buds is humming. Give them a nudge and find out which.'], [night, 'Midnight snacks about. They\u2019re the ones with wings.'], [() => true, 'You found it. The other buds are only mints. Help yourself.']] },
      { hat: 'helmet', at: [-46.4, 1.2], say: [[() => !has('quarry'), 'Sugar wall at the back. It won\u2019t budge if you push it. Dash at it.'], [() => true, 'Mind the sugar bugs. Dash into them and they go to bits.']] },
      { hat: 'sailor', at: [2.6, 22.6], say: [[() => !has('isle'), 'The lozenges drift in and out. Wait for one, then hop.'], [() => true, 'Ghosts can\u2019t swim. Ask me how I know.']] },
      { hat: 'cap', at: [L.brush.x + 4.4, L.brush.z + 3], say: [[() => !has('brush'), 'It\u2019s right at the top. Hop up the bristles, round and round.'], [() => !has('floss'), 'Take the floss down. There\u2019s something halfway along the line.'], [() => true, 'Lovely view up there, isn\u2019t it?']] },
      { hat: 'night', at: by(2, 7.7, 0.024), say: [[() => night() && !has('snore'), 'Zzz\u2026 hop on the gum\u2026 zzz\u2026 ride the snore\u2026'], [() => !has('snore'), 'I snore. After dark it could lift you clean off my roof.'], [() => true, 'Best sleep in years. My bed\u2019s stopped sliding.']] },
      { hat: 'beret', at: [L.hill.x + 2.6, L.hill.z + 2.8], say: [[() => has('moon'), 'You went up there? What does the moon smell like?'], [night, 'There they are. Cloud stairs, all the way up to the moon.'], [() => true, 'When the moon\u2019s out, the clouds come down like stairs.']] },
      { hat: 'straw', at: [30, -30.4], say: [[() => !has('falls'), 'I keep hearing a hum behind that water.'], [() => true, 'So that\u2019s what was humming.']] },
      { hat: 'sailor', at: [st.x - st.uz * 1.8, st.z + st.ux * 1.8], say: [[() => has('stones'), 'You made it across and back. I just watched.'], [night, 'There. Stones, right across the water.'], [() => true, 'After dark, stones come up out of the sea. They go somewhere.']] },
      { hat: 'chef', at: [6.8, 62.6], say: [[() => has('lamps'), 'All five at once. I\u2019ve never managed that.'], [night, 'Five lanterns. Touch them all before the first one goes out.'], [() => true, 'My five lanterns only light at night, and never for long.']] }
    ];
    return CAST;
  };

  /* ---------- mints: a trail to follow, and something to lose ----------
     spots: [{ x, y, z }]. o.where(spot, m): moves the ones that sit on something that moves. o.hidden(spot): not there yet. */
  const mintGeo = () => CS.merge([P(new THREE.TorusGeometry(0.27, 0.125, 9, 20), (x, y) => CS.mix('#0FBFA0', '#7DF5DE', smooth(-0.35, 0.35, y)))]);
  const mintMat = () => CS.mat({ emissive: '#0E8F7C', emissiveIntensity: 0.35 });
  CS.makeMints = function (scene, spots, G, o) {
    o = Object.assign({ hidden: () => false }, o);
    const im = new THREE.InstancedMesh(mintGeo(), mintMat(), Math.max(1, spots.length)); im.castShadow = true; im.frustumCulled = false; scene.add(im);
    if (!spots.length) im.visible = false;
    const M = spots.map((s, i) => ({ i, s, state: 0, t: 0, x: s.x || 0, y: s.y || 0, z: s.z || 0, hidden: o.hidden(s) })), order = [];
    let combo = 0, comboT = 0;
    const api = {
      list: M, total: M.length, got: 0, order,
      place() { if (o.where) for (const m of M) o.where(m.s, m); },
      show(test) { M.forEach(m => { if (m.hidden && test(m.s)) { m.hidden = false; m.pop = 0.0001; } }); },
      /* the last ones picked up go back where they came from */
      drop(n) { let k = 0; while (k < n && order.length) { const m = M[order.pop()]; m.state = 0; api.got--; k++; } return k; },
      update(dt, t) {
        const p = G.player.pos, py = p.y + 0.9; comboT -= dt; if (comboT <= 0) combo = 0;
        for (const m of M) {
          let s = 1, x = m.x, y = m.y + Math.sin(t * 2.2 + m.i * 0.7) * 0.09, z = m.z;
          if (m.state === 2 || m.hidden) s = 0;
          else {
            if (m.pop) { m.pop = Math.min(1, m.pop + dt * 2.2); s = CS.ease.out(m.pop); y += Math.sin(m.pop * Math.PI) * 1.3; if (m.pop >= 1) m.pop = 0; }
            if (m.state === 0 && !m.pop && G.playing()) { const dx = p.x - x, dy = py - y, dz = p.z - z; if (dx * dx + dy * dy + dz * dz < 5.2) { m.state = 1; m.t = 0; } }
            if (m.state === 1) {
              m.t += dt * 6.5; const k = clamp(m.t); x = lerp(x, p.x, k); y = lerp(y, py, k); z = lerp(z, p.z, k); s = 1 - k * 0.55;
              if (k >= 1) { m.state = 2; order.push(m.i); api.got++; G.purse++; combo++; comboT = 1.3; G.sfx('mint', combo); s = 0; }
            }
          }
          im.setMatrixAt(m.i, CS.matrix(x, y, z, 0, t * 2.4 + m.i * 0.4, 0, Math.max(s, 0.0001)));
        }
        im.instanceMatrix.needsUpdate = true;
      }
    };
    api.place();
    return api;
  };

  CS.townMints = function (scene, town, places, G) {
    const L = CS.PLACES, spots = [], put = (x, z, up, y) => spots.push({ x, y: (y === undefined ? CS.heightAt(x, z) : y) + (up || 1), z });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; put(L.square.x + Math.cos(a) * 6.4, L.square.z - 3 + Math.sin(a) * 6.4); }
    for (const s of [0.07, 0.19, 0.31, 0.69, 0.8, 0.92]) for (let i = 0; i < 4; i++) { const p = CS.arch.off(s + i * 0.0125, 9.3); put(p.x, p.z); }
    for (const s of [0.12, 0.3, 0.68, 0.86]) for (let i = 0; i < 3; i++) { const p = CS.arch.off(s + i * 0.015, -7.5); put(p.x, p.z); }
    const { RAMP } = CS.WORLD;
    for (let i = 0; i < 12; i++) { const k = 0.05 + i * 0.08, a = lerp(RAMP.from, RAMP.to, k), r = lerp(16, 6.4, k); put(L.hill.x + Math.cos(a) * r, L.hill.z + Math.sin(a) * r); }
    for (let i = 0; i < places.steps.n; i++) { const a = places.steps.a0 + i * 0.86; put(L.brush.x + Math.cos(a) * 3.35, L.brush.z + Math.sin(a) * 3.35, 1.1, places.steps.y0 + 2.75 + i * 1.98); }
    for (const z of [16, 11.4, 6.8, 2.3]) put(0, z, 1.5, 0.4);
    for (const i of [1, 4, 5, 8, 9, 11]) spots.push({ roof: town.houses[i] });
    for (const k of [0.16, 0.26, 0.36, 0.46, 0.68, 0.8]) spots.push({ line: k });
    for (const k of [0.25, 0.5, 0.75]) put(lerp(-36.4, -41.2, k), lerp(-38.6, -49.8, k), 1.4, 3.2);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; put(L.quarry.x + 1 + Math.cos(a) * 6, L.quarry.z + Math.sin(a) * 6); }
    put(41, -34); put(43.4, -34);
    /* the last eighteen come out of the mint buds */
    places.buds.forEach(b => { for (let i = 0; i < 3; i++) spots.push({ bud: b, k: i }); });
    const v = new THREE.Vector3();
    const api = CS.makeMints(scene, spots, G, {
      hidden: s => !!s.bud,
      /* roofs move when the town straightens, so their mints move too */
      where(s, m) {
        if (s.roof) { const h = s.roof; v.set(0, CS.toothRoof(h.T, h.w, h.d, h.h, 0, 0) + 1, 0).applyMatrix4(h.tilt.matrixWorld); m.x = v.x; m.y = v.y; m.z = v.z; }
        else if (s.line) { places.zip.at(s.line, v); m.x = v.x; m.y = v.y - 1; m.z = v.z; }
        else if (s.bud) { const a = (s.k / 3) * TAU + s.bud.i, r = 1.75; m.x = s.bud.x + Math.cos(a) * r; m.z = s.bud.z + Math.sin(a) * r; m.y = CS.heightAt(m.x, m.z) + 1.1; }
      }
    });
    api.bud = b => api.show(s => s.bud === b);
    /* the bud with the aligner has no mints, so its three don't count */
    api.recount = () => { api.total = spots.filter(s => !(s.bud && s.bud.i === places.budWith)).length; };
    api.recount();
    return api;
  };

  /* ---------- the purse: mints you win burst out and fly to you, and mints you lose are gone from it ---------- */
  CS.makePurse = function (scene, G) {
    const N = 60, im = new THREE.InstancedMesh(mintGeo(), mintMat(), N), bits = []; im.frustumCulled = false; im.castShadow = true; scene.add(im);
    const none = CS.matrix(0, -500, 0, 0, 0, 0, 0.0001); for (let i = 0; i < N; i++) { bits.push({ on: false }); im.setMatrixAt(i, none); }
    let next = 0, wasLive = false, combo = 0, comboT = 0;
    G.purse = 0;
    /* n mints burst out of (x, y, z) */
    G.earn = (n, x, y, z) => {
      for (let i = 0; i < n; i++) { const b = bits[next]; if (b.on) G.purse++; next = (next + 1) % N; const a = Math.random() * TAU, v = 2 + Math.random() * 2.5; Object.assign(b, { on: true, x, y, z, vx: Math.cos(a) * v, vy: 5 + Math.random() * 3, vz: Math.sin(a) * v, t: -Math.random() * 0.15, floor: CS.col.floor(x, z, y + 0.2).y + 0.45 }); }
    };
    G.lose = n => { n = Math.min(n, G.purse); G.purse -= n; const h = G.mints ? G.mints.drop(n) : 0; return Math.max(n, h); };
    G.spend = n => { if (G.purse < n) return false; G.purse -= n; return true; };
    return {
      update(dt, t) {
        const p = G.player.pos, py = p.y + 0.9; let live = false; comboT -= dt; if (comboT <= 0) combo = 0;
        for (let i = 0; i < N; i++) {
          const b = bits[i]; if (!b.on) continue; live = true; b.t += dt;
          if (b.t > 0.55) { const k = 1 - Math.exp(-(6 + b.t * 10) * dt); b.x = lerp(b.x, p.x, k); b.y = lerp(b.y, py, k); b.z = lerp(b.z, p.z, k); if (Math.hypot(b.x - p.x, b.y - py, b.z - p.z) < 0.6 || b.t > 3) { b.on = false; G.purse++; combo++; comboT = 0.8; G.sfx('mint', combo); im.setMatrixAt(i, none); continue; } }
          else if (b.t > 0) { b.vy -= 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.floor) { b.y = b.floor; b.vy = Math.abs(b.vy) * 0.4; } }
          im.setMatrixAt(i, CS.matrix(b.x, b.y, b.z, 0, t * 5 + i, 0, 0.92));
        }
        if (live || wasLive) im.instanceMatrix.needsUpdate = true; wasLive = live;
      }
    };
  };

  /* ---------- the town's own enemies: sugar bugs, two mint thieves, jellies by the harbour, and midnight snacks after dark ---------- */
  CS.townFoes = function (W, G) {
    const C = CS.PLACES.quarry, area = { x: C.x, z: C.z, r: 10.2 };
    [[3, 5, '#B14CE8', '#EBC2FF'], [-4, 5.5, '#F0528E', '#FFC3DC'], [-4.5, -4.5, '#B14CE8', '#EBC2FF'], [2.5, -4, '#F0528E', '#FFC3DC']].forEach(([dx, dz, a, b]) => W.foes.add({ geo: CS.bugGeo(a, b), x: C.x + dx, z: C.z + dz, area, see: 8.5, speed: 5, r: 0.75, h: 1.05, color: b, back: 16, mints: 1 }));
    const tell = 'A sugar bug has your mints. Dash into it to get them back.';
    for (const [x, z, r] of [[52, 14, 9], [-30, -44, 8]]) W.foes.add({ geo: CS.bugGeo('#0FA58C', '#B9FFEF'), x, z, ai: 'thief', area: { x, z, r }, see: 8, speed: 5.6, flee: 7.6, takes: 5, r: 0.7, h: 1.05, color: '#8CF5DF', back: 45, mints: 3, tell });
    const by = (s, d, o) => { const p = CS.arch.off(s, d); W.foes.add(Object.assign({ x: p.x, z: p.z }, o, { area: { x: p.x, z: p.z, r: o.area } })); };
    by(0.155, 10.4, { geo: CS.bugGeo('#F0528E', '#FFC3DC'), area: 6, see: 8, color: '#FFC3DC', back: 40 }); by(0.86, 10.4, { geo: CS.bugGeo('#B14CE8', '#EBC2FF'), area: 6, see: 8, color: '#EBC2FF', back: 40 });
    const jelly = c => CS.tone(CS.put(CS.roundBox(1.4, 1.25, 1.4, 0.34), 0, 0.62, 0), CS.shade(c, -0.12), CS.shade(c, 0.34));
    by(0.27, -7.4, { geo: jelly('#FFB43A'), ai: 'hop', h: 1.3, area: 4.6, see: 8.5, leap: 3.8, color: '#FFC45E', mints: 2, back: 40 }); by(0.72, -7.4, { geo: jelly('#2FA6FF'), ai: 'hop', h: 1.3, area: 4.6, see: 8.5, leap: 3.8, color: '#7CC8FF', mints: 2, back: 40 });
    const dark = () => G.night > 0.6, snack = o => Object.assign({ ai: 'fly', when: dark, s: 0, r: 0.75, h: 1.4, high: 2.5, see: 9.5, seeY: 3.4, color: '#E2A35C', mints: 3, back: 45 }, CS.snack(W.mat), o);
    by(0.215, 10, snack({ area: 6.5 })); by(0.8, 10, snack({ area: 6.5 })); W.foes.add(snack({ x: 60, z: 3, area: { x: 60, z: 4, r: 7 } })); W.foes.add(snack({ x: C.x, z: C.z, area: { x: C.x, z: C.z, r: 8 } }));
  };

  /* ---------- a midnight snack: a biscuit with a bite out of it and a pair of wings ---------- */
  CS.snack = function (mat) {
    const n = 46, edge = t => { const d = Math.atan2(Math.sin(t - 0.85), Math.cos(t - 0.85)), b = smooth(0.62, 0.5, Math.abs(d)); return 0.74 * (1 - b * (0.3 + 0.07 * Math.abs(Math.sin(d * 8)))); };
    const ring = (k, z) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, r = edge(t) * k; return [Math.cos(t) * r, 0.78 + Math.sin(t) * r, z]; });
    const chip = (x, y, z) => P(CS.put(new THREE.SphereGeometry(0.1, 10, 7), x, 0.78 + y, z, 0, 0, 0, 1, 1, 0.5), '#5B2D22');
    const body = CS.mesh(CS.merge([P(CS.loft([ring(0.02, 0.17), ring(0.86, 0.17), ring(0.98, 0.1), ring(1, 0), ring(0.98, -0.1), ring(0.86, -0.17), ring(0.02, -0.17)], true, true), '#E2A35C', 0.16), ...[1, -1].flatMap(s => [[-0.3, 0.3], [0.02, 0.05], [-0.42, -0.12], [0.28, -0.3], [-0.12, -0.44], [0.46, 0.0]].map(([x, y]) => chip(x * s, y, s * 0.17)))]), mat);
    const g = new THREE.Group(), wing = s => { const w = CS.mesh(CS.merge([P(CS.put(new THREE.SphereGeometry(0.42, 16, 10), s * 0.4, 0.06, 0, 0, 0, s * 0.35, 1, 0.5, 0.14), '#FFFFFF', 0.3), P(CS.put(new THREE.SphereGeometry(0.28, 14, 9), s * 0.3, -0.14, 0, 0, 0, -s * 0.2, 1, 0.5, 0.14), '#DDE4FF', 0.3)]), mat); w.position.set(s * 0.6, 0.9, -0.06); g.add(w); return w; }, a = wing(1), b = wing(-1); g.add(body);
    return { mesh: g, pose(f) { const k = 0.25 + Math.sin(f.t * (f.mode ? 26 : 15)) * 0.55; a.rotation.z = k; b.rotation.z = -k; } };
  };

  /* ---------- a sugar bug: a gumdrop with somewhere to be ---------- */
  CS.bugGeo = (a, b) => CS.merge([
    P(CS.spin([[0.6, 0.12], [0.72, 0.2], [0.7, 0.42], [0.52, 0.82], [0.28, 1.04], [0.02, 1.1]], 22), (x, y, z) => CS.mix(a, b, clamp(smooth(0.1, 1, y) + (CS.noise(x * 13 + 30, (z + y) * 13 + 30) - 0.5) * 0.9))),
    ...[-1, 1].map(s => P(CS.put(CS.spin([[0.035, 0], [0.03, 0.4], [0.1, 0.42], [0.1, 0.55], [0.02, 0.6]], 8), s * 0.16, 0.98, 0, 0, 0, -s * 0.42), b)),
    ...[[0.4, 0.28], [-0.4, 0.28], [0.4, -0.28], [-0.4, -0.28]].map(([x, z]) => P(new THREE.SphereGeometry(0.16, 8, 6).translate(x, 0.12, z), a))
  ]);
})();
