/* Games to play in the town: a ball, a goal and a keeper on the square, and a ring glide off the brush tower. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, damp, lerp, TAU } = CS;
  const P = CS.paint, V = (x, y, z) => new THREE.Vector3(x, y, z);

  /* the pentagons on a ball run along the edges the shape is already cut into, so they stay sharp */
  const ballGeo = r => {
    const g = new THREE.IcosahedronGeometry(r, 8), p = g.attributes.position, seen = [], ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, m = new THREE.Matrix3(), c = V(), v = V();
    for (let i = 0; i < ico.count; i++) { v.fromBufferAttribute(ico, i); if (!seen.some(q => q.distanceTo(v) < 0.01)) seen.push(v.clone()); }
    const who = []; for (let i = 0; i < p.count; i += 3) {
      c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(p, i + k)); c.normalize();
      const [a, b, d] = seen.slice().sort((s, t) => t.dot(c) - s.dot(c)); m.set(a.x, b.x, d.x, a.y, b.y, d.y, a.z, b.z, d.z).invert(); v.copy(c).applyMatrix3(m); const on = Math.max(v.x, v.y, v.z) / (v.x + v.y + v.z) > 2 / 3; who.push(on, on, on);
    }
    let i = 0; const blue = CS.color('#0092FF'), white = CS.color('#FFFFFF'); return P(g, () => (who[i++] ? blue : white));
  };
  const bar = (a, b, r, c) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 12); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return P(g, c); };
  const netMap = () => { const c = CS.canvas(128, 128), g = c.getContext('2d'); g.strokeStyle = '#FFFFFF'; g.lineWidth = 9; g.strokeRect(0, 0, 128, 128); const t = CS.texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

  /* ---------- the ball game ----------
     The goal stands between two of the doors, with its mouth facing the fountain. Three goals win a hat. */
  const B = { x: -15.2, z: 51.6, half: 2.55, high: 2.55, deep: 1.7, spot: [-7.4, 51.6], r: 0.68 };
  CS.ballGame = function (W, G) {
    const y0 = CS.heightAt(B.x, B.z), root = new THREE.Group(); root.position.set(B.x, y0, B.z); W.root.add(root);
    /* local x runs into the net, so it is minus the world's */
    const L = (x, y, z) => V(-x, y, z), h = B.half, t = B.high, d = B.deep, WH = '#FFFFFF', parts = [];
    for (const s of [h, -h]) parts.push(bar(L(0, -0.3, s), L(0, t, s), 0.13, WH), bar(L(0, t, s), L(0.55, t, s), 0.07, WH), bar(L(0.55, t, s), L(d, 0, s), 0.07, WH), bar(L(0, 0.03, s), L(d, 0.03, s), 0.07, WH), P(new THREE.SphereGeometry(0.13, 12, 8).translate(0, t, s), WH));
    parts.push(bar(L(0, t, -h), L(0, t, h), 0.13, WH), bar(L(d, 0.03, -h), L(d, 0.03, h), 0.07, WH));
    root.add(CS.mesh(CS.merge(parts), W.mat));
    /* the net: a back that gives when the ball hits it, a strip along the top and two sides */
    const map = netMap(), mat = new THREE.MeshLambertMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false, emissive: '#FFFFFF', emissiveIntensity: 0.12 }), cell = 0.32;
    const NX = 18, NY = 8, back = new THREE.PlaneGeometry(1, 1, NX, NY), bp = back.attributes.position, uv = back.attributes.uv, slope = Math.hypot(d - 0.55, t), base = [];
    for (let i = 0; i < bp.count; i++) { const u = bp.getX(i) + 0.5, k = bp.getY(i) + 0.5; base.push([lerp(d, 0.55, k), k * t, lerp(-h, h, u)]); uv.setXY(i, (u * h * 2) / cell, (k * slope) / cell); }
    const net = { hit: null, a: 0, t: 0 }, hang = () => { for (let i = 0; i < bp.count; i++) { const [x, y, z] = base[i], u = (z / h + 1) / 2, k = y / t, soft = Math.sin(Math.PI * clamp(u)) * Math.sin(Math.PI * clamp(k)); let o = soft * 0.16; if (net.a > 0.01) { const q = Math.hypot(z - net.hit[0], y - net.hit[1]); o += soft * net.a * Math.exp(-q * q * 0.7) * Math.cos(net.t * 11 - q * 1.6); } bp.setXYZ(i, -(x + o), y, z); } bp.needsUpdate = true; };
    hang(); back.computeVertexNormals(); const nets = [new THREE.Mesh(back, mat)];
    const flat = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(q => [-q[0], q[1], q[2]]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap(q => [q[3] / cell, q[4] / cell]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return new THREE.Mesh(g, mat); };
    for (const s of [h, -h]) nets.push(flat([[0, 0, s, 0, 0], [d, 0, s, d, 0], [0.55, t, s, 0.55, t], [0, t, s, 0, t]]));
    nets.push(flat([[0, t, -h, 0, 0], [0, t, h, 0, h * 2], [0.55, t, h, 0.55, h * 2], [0.55, t, -h, 0.55, 0]])); nets.forEach(m => { m.frustumCulled = false; root.add(m); });
    /* three lamps on the bar, one for each goal */
    const lamps = [-0.7, 0, 0.7].map(z => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshLambertMaterial({ color: '#0D1440', emissive: '#FFC45E', emissiveIntensity: 0 })); m.position.copy(L(0, t + 0.27, z)); m.castShadow = true; root.add(m); return { m, k: 0 }; });
    /* the mark the ball sits on */
    { const m = new THREE.Mesh(P(new THREE.RingGeometry(0.78, 1, 40).rotateX(-Math.PI / 2), '#0092FF'), W.mat); m.position.set(B.spot[0], CS.heightAt(...B.spot) + 0.04, B.spot[1]); m.receiveShadow = true; W.root.add(m); }

    const solid = o => CS.col.add(Object.assign({ thin: true }, o)), posts = [h, -h].map(s => solid({ type: 'cyl', x: B.x, z: B.z + s, r: 0.14, y0: y0 - 1, y1: y0 + t + 0.1 }));
    const nety = [solid({ type: 'box', x: B.x - d, z: B.z, hx: 0.1, hz: h, yaw: 0, y0: y0 - 1, y1: y0 + t * 0.8 }), ...[h, -h].map(s => solid({ type: 'box', x: B.x - d / 2, z: B.z + s, hx: d / 2, hz: 0.06, yaw: 0, y0: y0 - 1, y1: y0 + t * 0.8 }))];
    solid({ type: 'box', x: B.x - 0.3, z: B.z, hx: 0.42, hz: h + 0.1, yaw: 0, y0: y0 + t - 0.1, y1: y0 + t + 0.12, oneWay: true });

    /* ---------- the ball ---------- */
    const m = CS.mesh(ballGeo(B.r), W.mat), p = V(B.spot[0], 0, B.spot[1]), v = V(), q = new THREE.Quaternion(), ax = V(), n = V(), R = B.r; W.root.add(m);
    const ball = { p, v, r: R, state: 'live', t: 0, still: 0, wait: 0, size: 1 }, ground = () => CS.col.floor(p.x, p.z, p.y - R + 0.35).y;
    const settle = drop => { p.set(B.spot[0], 0, B.spot[1]); p.y = CS.heightAt(p.x, p.z) + R + (drop || 0); v.set(0, 0, 0); ball.state = 'live'; ball.still = 0; };
    settle();
    const away = s => { if (ball.state !== 'live') return; ball.state = s; ball.t = 0; };
    /* nobody talks while the ball is being played: their words would cover the goal */
    let hush = 0; W.hush = () => hush > 0;
    const kicked = speed => { hush = 1.5; if (ball.wait > 0) return; ball.wait = 0.12; G.sfx(speed > 13 ? 'bat' : 'thump'); };

    const touch = () => {
      const pl = G.player, a = pl.pos; if (!G.playing() || pl.sink > 0 || pl.zip) return;
      n.set(p.x - a.x, p.y - clamp(p.y, a.y + 0.35, a.y + 1.35), p.z - a.z); const d = n.length() || 1e-4, gap = R + 0.6 - d; if (gap <= 0) return; n.multiplyScalar(1 / d);
      /* landing on top of it bounces you */
      if (n.y < -0.6 && pl.vel.y <= 0 && !pl.grounded) { pl.vel.y = 13; pl.jumps = 1; pl.slamT = 0; pl.air = 0; pl.cut = false; pl.dashed = false; pl.ghost.kick(5); v.y = -3; v.x += (Math.random() - 0.5) * 4; v.z += (Math.random() - 0.5) * 4; G.sfx('boing'); return; }
      const flat = Math.hypot(n.x, n.z); if (flat < 0.05) return; const sp = Math.hypot(pl.vel.x, pl.vel.z), hard = pl.dashing();
      /* it leaves mostly the way it was hit, and partly the way you were going, which makes it easier to aim */
      let x = n.x / flat, z = n.z / flat; if (sp > 1) { const vx = pl.vel.x / sp, vz = pl.vel.z / sp; if (vx * x + vz * z > 0.2) { x = lerp(x, vx, hard ? 0.62 : 0.4); z = lerp(z, vz, hard ? 0.62 : 0.4); const l = Math.hypot(x, z); x /= l; z /= l; } }
      p.x += (n.x / flat) * gap; p.z += (n.z / flat) * gap;
      const to = hard ? 26 : Math.max(0, (pl.vel.x * x + pl.vel.z * z) * 1.22 + 0.6), now = v.x * x + v.z * z; if (now >= to) return;
      const add = to - now; v.x += x * add; v.z += z * add; /* one lift for each kick, or a long dash would carry it over the bar */ if (hard) v.y = ball.wait > 0 ? v.y : Math.max(v.y, 5.2); else if (add > 5) v.y = Math.max(v.y, 1.9); kicked(add);
    };

    const move = dt => {
      const f = ground(), on = p.y - R < f + 0.03; if (!on || v.y > 0.6) v.y -= 22 * dt;
      p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
      const g = ground();
      if (p.y - R <= g) {
        p.y = g + R; if (v.y < -2.2) { if (v.y < -5) W.K.sfx('thump', p.x, p.z); v.y *= -0.62; } else v.y = 0;
        const s = CS.slopeAt(p.x, p.z), k = Math.exp(-(Math.hypot(v.x, v.z) < 1.2 ? 1.6 : 0.62) * dt); if (g < CS.heightAt(p.x, p.z) + 0.05) { v.x -= s.x * 15 * dt; v.z -= s.z * 15 * dt; } v.x *= k; v.z *= k;
      }
      const x = p.x, z = p.z, hit = CS.col.push(p, R, p.y - R, p.y + R); if (!hit) return;
      const nx = p.x - x, nz = p.z - z, l = Math.hypot(nx, nz); if (l < 1e-5) return; const ux = nx / l, uz = nz / l, into = v.x * ux + v.z * uz;
      if (into < 0) {
        const soft = nety.includes(hit), keep = hit === keeper.c, e = soft ? 0.12 : keep ? 0.75 : 0.62; v.x -= (1 + e) * into * ux; v.z -= (1 + e) * into * uz;
        if (soft) { v.x *= 0.5; v.z *= 0.5; }
        if (into < -3) { if (posts.includes(hit)) G.sfx('clank'); else if (keep) keeper.save(-into); else if (!soft) W.K.sfx('thump', p.x, p.z); }
      }
    };

    /* ---------- the keeper: one of the townsfolk, who slides across to meet the ball ---------- */
    let goals = 0; const has = () => G.hats.has('bobble');
    const keeper = { vz: 0, y: 0, vy: 0, a: 0, late: [], c: null, f: null, save(s) { v.x = Math.max(v.x, 5 + s * 0.25); v.y = Math.max(v.y, 4); G.sfx('bat'); keeper.f.g.kick(4); } };
    const who = { hat: 'bobble', at: [B.x + 0.55, B.z], yaw: Math.PI / 2, hear: 11, up: 3.7, say: [[() => has() && goals % 3 === 0, 'It suits you. Another go? I\u2019ve warmed up now.'], [() => goals % 3 === 0, 'Dash into the ball to shoot. Three past me and you win a hat like mine.'], [() => goals % 3 === 1, 'That one was luck. I was looking at the fountain.'], [() => true, 'Not another one. Not today.']] };
    W.cast.push(who);
    const guard = dt => {
      if (!keeper.f) { keeper.f = G.home.folk && G.home.folk.list.find(q => q.c === who); if (!keeper.f) return; keeper.c = W.cols.find(c => c.x === keeper.f.x && c.z === keeper.f.z && c.type === 'cyl'); }
      const f = keeper.f, live = ball.state === 'live', near = live && p.x < B.x + 15 && p.x > B.x && Math.abs(p.z - B.z) < 9;
      /* while the ball lies still he shuffles from side to side, a bit faster after each goal. Wait for a gap and shoot. Once it moves he follows it, a moment late */
      const n = Math.min(2, goals % 3), lies = near && v.lengthSq() < 6; keeper.a += dt * (1.55 + n * 0.4);
      keeper.late.push(near ? p.z : B.z); if (keeper.late.length > 14) keeper.late.shift();
      const want = lies ? B.z + Math.sin(keeper.a) * 1.3 : B.z + clamp((keeper.late[0] - B.z) * 0.9, -1.75, 1.75), top = 2.6 + n * 0.55, go = clamp((want - f.z) * 7, -top, top);
      keeper.vz = damp(keeper.vz, go, 12, dt); f.z += keeper.vz * dt;
      if (near && keeper.y <= 0 && p.y > y0 + 2.1 && p.x - B.x < 4.2 && v.x < -6) { keeper.vy = 7.5; f.g.kick(3); }
      keeper.vy -= 24 * dt; keeper.y = Math.max(0, keeper.y + keeper.vy * dt); if (keeper.y <= 0) keeper.vy = Math.max(0, keeper.vy);
      f.g.root.position.set(f.x, f.y + keeper.y, f.z); keeper.c.z = f.z; keeper.c.y1 = f.y + 1.5 + keeper.y;
    };

    const scored = () => {
      goals++; away('in'); net.hit = [p.z - B.z, p.y - y0]; net.a = clamp(Math.abs(v.x) * 0.05, 0.25, 0.8); net.t = 0; G.pulse(B.x, y0, B.z, 0.6); if (keeper.f) keeper.f.g.kick(-4);
      const k = goals % 3, first = k === 0 && !has(); G.earn(2, p.x, p.y + 0.6, p.z);
      if (first) { G.sfx('win'); G.hats.add('bobble'); G.wear('bobble'); G.folk.cheer(); G.toast('Three goals. The keeper has given you a hat.'); }
      else { G.sfx('ringpass', k ? k * 2 : 6); if (!has()) G.toast(k === 1 ? 'One in. Two more for the hat.' : 'Two in. One more for the hat.'); }
      if (!k) { ball.full = 2.2; }
    };

    W.parts.push((dt, time) => {
      ball.wait -= dt; hush = ball.state === 'live' && v.lengthSq() < 9 ? hush - dt : Math.max(hush, 0.6); ball.full = Math.max(0, (ball.full || 0) - dt); guard(dt);
      const pl = G.player.pos, far = Math.hypot(p.x - B.spot[0], p.z - B.spot[1]);
      if (ball.state === 'live') {
        const moving = v.lengthSq() > 0.002 || p.y - R > ground() + 0.02, close = Math.hypot(pl.x - p.x, pl.z - p.z) < 6;
        if (moving || close) { const c = Math.max(1, Math.ceil(dt * 120)), s = dt / c; for (let i = 0; i < c && ball.state === 'live'; i++) { touch(); move(s); if (p.x < B.x - R * 0.45 && p.x > B.x - d && Math.abs(p.z - B.z) < h && p.y < y0 + t) scored(); } }
        if (p.y < W.sea - 0.1 && ground() < W.sea - 0.2) { G.fx.splash(p.x, p.z, 0.1); W.K.sfx('splash', p.x, p.z); away('lost'); }
        ball.still = far > 2 && Math.hypot(pl.x - p.x, pl.z - p.z) > (far > 26 ? 9 : 22) ? ball.still + dt : 0; if (ball.still > 5 || far > 75) away('lost');
      } else {
        /* in the net it drops and rolls a little, then it is back on its mark */
        ball.t += dt; if (ball.state === 'in') move(dt); else if (ball.t < 0.3) p.y -= dt * 2;
        if (ball.t > (ball.state === 'in' ? 1.5 : 1)) { settle(1.6); ball.size = 0.01; W.K.sfx('pop', p.x, p.z); }
      }
      const sp = Math.hypot(v.x, v.z); if (sp > 0.02) { ax.set(v.z / sp, 0, -v.x / sp); q.setFromAxisAngle(ax, (sp * dt) / R); m.quaternion.premultiply(q); }
      ball.size = damp(ball.size, ball.state === 'live' ? 1 : ball.t > (ball.state === 'in' ? 1.2 : 0.3) ? 0.01 : 1, 14, dt); m.scale.setScalar(ball.size); m.position.copy(p);
      if (net.a > 0.01) { net.t += dt; net.a *= Math.exp(-2.6 * dt); hang(); }
      const lit = ball.full > 0 ? 3 : goals % 3; lamps.forEach((l, i) => { l.k = damp(l.k, i < lit ? 1 : 0, 10, dt); l.m.material.emissiveIntensity = l.k * (ball.full > 0 ? 0.8 + Math.sin(time * 22) * 0.25 : 0.95); l.m.scale.setScalar(1 + l.k * 0.15); });
    });
    /* a slam nearby sends it up in the air */
    const was = W.onSlam; W.onSlam = (x, y, z) => { if (was) was(x, y, z); const a = p.x - x, b = p.z - z, l = Math.hypot(a, b); if (ball.state === 'live' && l < 4.6 && Math.abs(p.y - y) < 3) { v.y = 12.5 - l; v.x += (a / (l || 1)) * 3; v.z += (b / (l || 1)) * 3; } };
    W.ball = ball; ball.keeper = keeper; ball.goals = () => goals; return ball;
  };

  /* ---------- the ring glide: off the brush tower, over the water, up off the gum on the little isle and in to the promenade ---------- */
  CS.ringGlide = function (W, G) {
    const x = -41.3, z = -57.6, y = CS.col.floor(x, z, 24).y;
    return W.K.race({ x, z, y, time: 26, r: 2.1, best: 'glide', label: 'Start the ring glide', color: '#FFC45E', lose: 'Out of time. The start is back up on the brush tower.', win() { const p = G.player.pos; G.earn(20, p.x, p.y + 1, p.z); G.toast('All ten rings. That\u2019s worth 20 mints.'); },
      rings: [[-35.6, 25, -50.7], [-27.3, 21.9, -44.6], [-22, 18.7, -35.9], [-18.3, 15.3, -26], [-11.2, 12, -18.9], [-4.3, 8.9, -12.9], [-2.2, 5, -10.4, true], [-1.4, 13, -5], [-0.4, 11.2, 8], [0, 6.4, 22]] });
  };

  /* ================= the street run: down the west street, round the end and back along the harbour ================= */
  const along = (s, d) => { const p = CS.arch.off(s, d); return [p.x, p.z]; }, way = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
  CS.streetRun = function (W, G) {
    const hoop = q => [q[0], CS.heightAt(q[0], q[1]) + 1.5, q[1]], [x, z] = along(0.392, 12.3), to = s => s - 0.02;
    const out = [0.335, 0.26, 0.185, 0.11, 0.03].map(s => along(s, 9.6)), back = [0.03, 0.13, 0.23, 0.33, 0.41].map(s => along(s, -7.6));
    for (const [s, d] of [[0.29, 9.9], [0.068, 9.6]]) W.K.boost({ x: along(s, d)[0], z: along(s, d)[1], yaw: way(along(s, d), along(to(s), d)), color: '#7DF5DE' });
    { const a = along(0.18, -7.6); W.K.boost({ x: a[0], z: a[1], yaw: way(a, along(0.2, -7.6)), color: '#7DF5DE' }); }
    return W.K.race({ x, z, time: 25, r: 2.1, best: 'run', label: 'Start the street run', color: '#0092FF', lose: 'Out of time. Dash whenever you can, and use the arrows.', win(t) { const p = G.player.pos; G.earn(20, p.x, p.y + 1, p.z); G.toast('Round the whole west side in ' + t + '. That\u2019s worth 20 mints.'); },
      rings: [...out, [-33.4, -34.6], ...back, [-15.4, 36.4]].map(hoop) });
  };

  /* ================= parcels to smash, and a few more arrows ================= */
  CS.townBits = function (W, G) {
    const box = () => CS.merge([CS.tone(CS.roundBox(1.6, 1.5, 1.6, 0.16).translate(0, 0.75, 0), '#0077D6', '#1E9EFF'), ...[0, 1].map(i => CS.paint(CS.roundBox(i ? 0.34 : 1.65, 1.55, i ? 1.65 : 0.34, 0.05).translate(0, 0.75, 0), '#FFFFFF'))]);
    for (const [s, d, turn] of [[0.9, 12.5, 0.3], [0.795, 12.8, -0.2], [0.695, 12.9, 0.5], [0.61, 12.6, 0], [0.2, 12.8, 0.35], [0, 12.6, -0.3], [0.775, -9.2, 0.2], [0.15, -9.3, -0.4]]) { const [x, z] = along(s, d); W.K.crate({ x, z, w: 1.6, h: 1.5, d: 1.6, yaw: CS.arch.at(s).nx * 1.2 + turn, geo: box(), color: '#1E9EFF', mints: 4, back: 120 }); }
    { const a = along(0.75, 9.8); W.K.boost({ x: a[0], z: a[1], yaw: way(a, along(0.77, 9.8)), color: '#7DF5DE' }); }
  };
})();
