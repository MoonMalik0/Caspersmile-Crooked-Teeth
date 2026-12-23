/* Townsfolk, mints and sugar bugs. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, damp, smooth, TAU } = CS;

  /* ---------- townsfolk ----------
     Each has a hat, a spot, and lines. The first line whose test passes is the one they say. */
  CS.buildFolk = function (scene, town, places, G) {
    const has = k => G.has(k), n = () => G.count(), night = () => G.night > 0.6, L = CS.PLACES;
    const by = (i, d, along) => { const h = town.houses[i], p = CS.arch.off(h.s + (along || 0), d); return [p.x, p.z]; };
    const st = places.stonePath;
    const CAST = [
      { hat: 'beret', at: [-4.6, 53.4], say: [[() => n() === 0, 'Welcome to Crooked Town. Every house here leans, and so do I.'], [() => n() < 4, 'Did you feel that? The whole street just moved.'], [() => n() < 12, 'I hung a picture today. It stayed level for a whole hour.'], [() => true, 'Dead straight. I keep walking out just to look at it.']] },
      { hat: 'cap', at: [12.6, 49], say: [[night, 'Moon\u2019s up, so the Nightlong aligners are out. Look high, and look far.'], [() => !(has('moon') && has('stones') && has('snore') && has('lamps')), 'Some aligners only come out after dark. Ring the bell and see.'], [() => true, 'Day or night, it\u2019s still a lovely bell.']] },
      { hat: 'chef', at: by(6, 7.6, -0.012), say: [[() => n() < 5, 'Every cake I bake slides off the table. Every single one.'], [() => n() < 10, 'Flat cakes! Well. Flatter cakes.'], [() => true, 'Look at that. A cake that sits where you put it.']] },
      { hat: 'straw', at: [47.4, 5.2], say: [[() => !has('garden'), 'One of my mint buds is humming. Give them a nudge and find out which.'], [() => true, 'You found it. The other buds are only mints. Help yourself.']] },
      { hat: 'helmet', at: [-46.4, 1.2], say: [[() => !has('quarry'), 'Sugar wall at the back. It won\u2019t budge if you push it. Dash at it.'], [() => true, 'Mind the sugar bugs. Dash into them and they go to bits.']] },
      { hat: 'sailor', at: [2.6, 22.6], say: [[() => !has('isle'), 'The lozenges drift in and out. Wait for one, then hop.'], [() => true, 'Ghosts can\u2019t swim. Ask me how I know.']] },
      { hat: 'cap', at: [L.brush.x + 4.4, L.brush.z + 3], say: [[() => !has('brush'), 'It\u2019s right at the top. Hop up the bristles, round and round.'], [() => !has('floss'), 'Take the floss down. There\u2019s something halfway along the line.'], [() => true, 'Lovely view up there, isn\u2019t it?']] },
      { hat: 'night', at: by(2, 7.7, 0.024), say: [[() => night() && !has('snore'), 'Zzz\u2026 hop on the gum\u2026 zzz\u2026 ride the snore\u2026'], [() => !has('snore'), 'I snore. After dark it could lift you clean off my roof.'], [() => true, 'Best sleep in years. My bed\u2019s stopped sliding.']] },
      { hat: 'beret', at: [L.hill.x + 2.6, L.hill.z + 2.8], say: [[() => has('moon'), 'You went up there? What does the moon smell like?'], [night, 'There they are. Cloud stairs, all the way up to the moon.'], [() => true, 'When the moon\u2019s out, the clouds come down like stairs.']] },
      { hat: 'straw', at: [30, -30.4], say: [[() => !has('falls'), 'I keep hearing a hum behind that water.'], [() => true, 'So that\u2019s what was humming.']] },
      { hat: 'sailor', at: [st.x - st.uz * 1.8, st.z + st.ux * 1.8], say: [[() => has('stones'), 'You made it across and back. I just watched.'], [night, 'There. Stones, right across the water.'], [() => true, 'After dark, stones come up out of the sea. They go somewhere.']] },
      { hat: 'chef', at: [6.8, 62.6], say: [[() => has('lamps'), 'All five at once. I\u2019ve never managed that.'], [night, 'Five lanterns. Touch them all before the first one goes out.'], [() => true, 'My five lanterns only light at night, and never for long.']] }
    ];
    const folk = CAST.map((c, i) => {
      const [x, z] = c.at, y = CS.heightAt(x, z), g = CS.makeGhost({ color: '#E3EBF5', hat: c.hat });
      g.root.scale.setScalar(0.82); g.root.position.set(x, y, z); scene.add(g.root);
      const a = (i * 2.4) % TAU, home = Math.atan2(G.start.x - x, G.start.z - z);
      g.root.rotation.y = home;
      CS.col.add({ type: 'cyl', x, z, r: 0.55, y0: y - 1, y1: y + 1.4, thin: true });
      return { g, c, x, y, z, home, lean: [Math.cos(a) * 0.3, Math.sin(a) * 0.3], near: false, hop: 0 };
    });
    const api = {
      list: folk, talking: null,
      update(dt) {
        const p = G.player.pos; let best = null, bd = 5.2;
        for (const f of folk) {
          const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz);
          f.g.root.visible = Math.hypot(G.camera.position.x - f.x, G.camera.position.z - f.z) < 85;
          if (!f.g.root.visible) continue;
          if (d < bd && Math.abs(p.y - f.y) < 4) { bd = d; best = f; }
          f.g.root.rotation.y = CS.dampAng(f.g.root.rotation.y, d < 9 ? Math.atan2(dx, dz) : f.home, 4, dt);
          const l = town.lean;
          f.g.update(dt, { pitch: f.lean[0] * l, roll: f.lean[1] * l });
        }
        if (best !== api.talking) { if (best) { best.g.kick(2.4); G.sfx('babble'); } api.talking = best; }
      },
      line(f) { for (const [test, text] of f.c.say) if (test()) return text; return ''; },
      cheer() { folk.forEach((f, i) => setTimeout(() => f.g.kick(4), i * 90)); }
    };
    return api;
  };

  /* ---------- mints: a trail to follow, and something to lose to a sugar bug ---------- */
  CS.buildMints = function (scene, town, places, G) {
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
    const budFrom = spots.length;                        // the last eighteen come out of the mint buds
    places.buds.forEach(b => { for (let i = 0; i < 3; i++) spots.push({ bud: b, k: i }); });

    const g = CS.merge([CS.paint(new THREE.TorusGeometry(0.27, 0.125, 9, 20), (x, y) => CS.mix('#0FBFA0', '#7DF5DE', smooth(-0.35, 0.35, y)))]);
    const im = new THREE.InstancedMesh(g, CS.mat({ emissive: '#0E8F7C', emissiveIntensity: 0.35 }), spots.length); im.castShadow = true; im.frustumCulled = false; scene.add(im);
    const M = spots.map((s, i) => ({ i, s, state: 0, t: 0, x: s.x || 0, y: s.y || 0, z: s.z || 0, hidden: !!s.bud }));
    const v = new THREE.Vector3(), order = [];
    let combo = 0, comboT = 0;
    const api = {
      list: M, total: 0, got: 0, order,
      /* roofs move when the town straightens, so their mints move too */
      place() {
        for (const m of M) {
          const s = m.s;
          if (s.roof) { const h = s.roof; v.set(0, CS.toothRoof(h.T, h.w, h.d, h.h, 0, 0) + 1, 0).applyMatrix4(h.tilt.matrixWorld); m.x = v.x; m.y = v.y; m.z = v.z; }
          else if (s.line) { places.zip.at(s.line, v); m.x = v.x; m.y = v.y - 1; m.z = v.z; }
          else if (s.bud) { const a = (s.k / 3) * TAU + s.bud.i, r = 1.75; m.x = s.bud.x + Math.cos(a) * r; m.z = s.bud.z + Math.sin(a) * r; m.y = CS.heightAt(m.x, m.z) + 1.1; }
        }
      },
      bud(b) { M.forEach(m => { if (m.s.bud === b) { m.hidden = false; m.pop = 0.0001; } }); },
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
              if (k >= 1) { m.state = 2; order.push(m.i); api.got++; combo++; comboT = 1.3; G.sfx('mint', combo); G.onMint(); s = 0; }
            }
          }
          im.setMatrixAt(m.i, CS.matrix(x, y, z, 0, t * 2.4 + m.i * 0.4, 0, Math.max(s, 0.0001)));
        }
        im.instanceMatrix.needsUpdate = true;
      }
    };
    /* the bud with the aligner has no mints, so its three don't count */
    api.recount = () => { api.total = M.filter(m => !(m.s.bud && m.s.bud.i === places.budWith)).length; };
    api.recount(); api.place();
    return api;
  };

  /* ---------- sugar bugs: gumdrops with somewhere to be ---------- */
  CS.buildBugs = function (scene, G) {
    const C = CS.PLACES.quarry, P = CS.paint;
    const mk = (a, b) => CS.merge([
      P(CS.spin([[0.6, 0.12], [0.72, 0.2], [0.7, 0.42], [0.52, 0.82], [0.28, 1.04], [0.02, 1.1]], 22), (x, y, z) => CS.mix(a, b, clamp(smooth(0.1, 1, y) + (CS.noise(x * 13 + 30, (z + y) * 13 + 30) - 0.5) * 0.9))),
      ...[-1, 1].map(s => P(CS.put(CS.spin([[0.035, 0], [0.03, 0.4], [0.1, 0.42], [0.1, 0.55], [0.02, 0.6]], 8), s * 0.16, 0.98, 0, 0, 0, -s * 0.42), b)),
      ...[[0.4, 0.28], [-0.4, 0.28], [0.4, -0.28], [-0.4, -0.28]].map(([x, z]) => P(new THREE.SphereGeometry(0.16, 8, 6).translate(x, 0.12, z), a))
    ]);
    const mat = CS.mat(), bugs = [[3, 5, '#B14CE8', '#EBC2FF'], [-4, 5.5, '#F0528E', '#FFC3DC'], [-4.5, -4.5, '#B14CE8', '#EBC2FF'], [2.5, -4, '#F0528E', '#FFC3DC']].map(([dx, dz, a, b], i) => {
      const m = CS.mesh(mk(a, b), mat); scene.add(m);
      return { m, i, hx: C.x + dx, hz: C.z + dz, x: C.x + dx, z: C.z + dz, yaw: i * 1.6, t: i, gone: 0, s: 1, turn: 0 };
    });
    return {
      list: bugs,
      update(dt) {
        const p = G.player.pos;
        for (const b of bugs) {
          b.t += dt;
          if (b.gone > 0) { b.gone -= dt; b.s = damp(b.s, 0, 14, dt); if (b.gone <= 0) { b.x = b.hx; b.z = b.hz; } }
          else {
            b.s = damp(b.s, 1, 6, dt);
            const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), hunt = d < 8.5 && Math.abs(p.y - CS.heightAt(b.x, b.z)) < 2.6 && !G.player.hurt && G.playing() && Math.hypot(p.x - C.x, p.z - C.z) < 12;
            b.turn -= dt; if (b.turn < 0) { b.turn = 1.5 + Math.random() * 2; b.want = Math.hypot(b.x - b.hx, b.z - b.hz) > 4 ? Math.atan2(b.hx - b.x, b.hz - b.z) : Math.random() * TAU; }
            const want = hunt ? Math.atan2(dx, dz) : b.want; b.yaw = CS.dampAng(b.yaw, want, hunt ? 5 : 2, dt);
            const v = hunt ? 5 : 1.7, nx = b.x + Math.sin(b.yaw) * v * dt, nz = b.z + Math.cos(b.yaw) * v * dt;
            if (Math.hypot(nx - C.x, nz - C.z) < 10.2) { b.x = nx; b.z = nz; } else b.want = Math.atan2(C.x - b.x, C.z - b.z);
            if (d < 1.35 && Math.abs(p.y - CS.heightAt(b.x, b.z)) < 1.5 && b.s > 0.7 && G.playing()) {
              if (G.player.dashing() || (G.player.vel.y < -3 && p.y > CS.heightAt(b.x, b.z) + 0.5)) { b.gone = 16; G.sfx('pop'); G.pulse(b.x, p.y, b.z, 0.5); if (!G.player.dashing()) G.player.vel.y = 11; }
              else if (!G.player.hurt) G.player.bump(dx / (d || 1), dz / (d || 1));
            }
          }
          const hop = Math.abs(Math.sin(b.t * 6.5)); b.m.visible = b.s > 0.02;
          b.m.position.set(b.x, CS.heightAt(b.x, b.z) + hop * 0.3, b.z); b.m.rotation.set(0, b.yaw, Math.sin(b.t * 6.5) * 0.09); b.m.scale.set(b.s * (1.05 - hop * 0.1), b.s * (0.9 + hop * 0.18), b.s * (1.05 - hop * 0.1));
        }
      }
    };
  };
})();
