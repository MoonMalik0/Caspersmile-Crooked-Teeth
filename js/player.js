/* The player's ghost: running, two jumps, a glide, a dash, a slam, and everything it can ride. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, damp, lerp, smooth } = CS;

  /* Every movement number in one place, in metres and seconds. */
  const M = (CS.MOVE = {
    run: 9, grip: 11, airGrip: 5, gravity: 26, jump: 12.6, second: 11.2, glide: 3,
    dash: 24, dashTime: 0.2, dashWait: 0.42, coyote: 0.12, buffer: 0.13,
    slam: 40, slamHang: 0.15, slamReach: 4.4, turbo: 15,
    steep: 1.2, slide: 30, safe: 1.6, reach: 2.55, r: 0.62, tall: 1.75
  });
  const STILL = { x: 0, z: 0, jump: false, hold: false, dash: false };

  CS.makePlayer = function (scene, G) {
    const ghost = CS.makeGhost({ pack: true, glow: 0.5 });
    scene.add(ghost.root);
    const pos = new THREE.Vector3(), vel = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3();
    const P = {
      ghost, pos, vel, yaw: Math.PI, grounded: true, on: null, air: 0, coyote: 0, buffer: 0, jumps: 0, cut: false,
      dashT: 0, dashed: false, wait: 0, hurt: 0, zip: null, gliding: false, lifted: false, frozen: false,
      slamT: 0, stun: 0, fly: 0, turbo: 0, slow: 1, slip: 0, held: null, hold: null,
      sink: 0, wet: true, moved: false, idle: 0, face: null, stuck: 0, open: 0, turn: 0, safe: { p: new THREE.Vector3(), on: null }, shore: new THREE.Vector3()
    };

    P.place = function (x, z, yaw, y) {
      pos.set(x, y === undefined ? CS.heightAt(x, z) : y, z); vel.set(0, 0, 0);
      Object.assign(P, { yaw, grounded: true, on: null, zip: null, sink: 0, dashT: 0, hurt: 0, jumps: 0, slamT: 0, stun: 0, fly: 0, turbo: 0, lifted: false, gliding: false, hold: null, held: null });
      P.safe.p.copy(pos); P.safe.on = null; P.shore.copy(pos);
      ghost.root.position.copy(pos); ghost.root.rotation.y = yaw;
    };
    /* true while touching an enemy should hurt the enemy */
    P.dashing = () => P.dashT > 0 || P.turbo > 0;

    /* ---------- things that happen to it ---------- */
    /* z: { at(k, out), len, speed, hang, end(), a, b }. hang is how far below the line the ghost sits. */
    P.ride = z => { P.zip = { z, k: z.from || 0.012, v: 5, t: 0, from: pos.clone() }; P.grounded = false; P.on = null; P.slamT = 0; vel.set(0, 0, 0); G.sfx(z.sound || 'hook'); };
    P.bump = (x, z, o) => {
      if (P.hurt > 0 || P.frozen || P.sink > 0) return;
      o = o || {}; P.hurt = M.safe; P.dashT = P.slamT = P.fly = P.turbo = 0; P.grounded = false; P.on = null; P.cut = false; P.zip = null;
      vel.set(x * (o.v || 9), o.up || 8, z * (o.v || 9)); ghost.kick(-4); G.onHurt();
    };
    /* thrown through the air to land on a point after `time` seconds */
    P.fling = (to, time) => {
      const g = M.gravity * G.here.gravity; P.fly = time; P.grounded = false; P.on = null; P.zip = null; P.dashT = P.slamT = 0; P.cut = false; P.jumps = 1; P.air = 0; P.lifted = false;
      vel.set((to.x - pos.x) / time, (to.y - pos.y) / time + (g * time) / 2, (to.z - pos.z) / time); P.yaw = Math.atan2(vel.x, vel.z); ghost.kick(7);
    };
    P.canSlam = () => !P.grounded && !P.zip && !P.hold && P.sink <= 0 && P.slamT <= 0 && !P.frozen && P.hurt < M.safe - 0.5 && (P.fly <= 0 || P.fly < 0.4) && pos.y > CS.col.floor(pos.x, pos.z, pos.y).y + 1.1;
    P.slam = () => { P.slamT = 0.001; P.dashT = P.fly = 0; P.cut = false; vel.set(0, 0, 0); ghost.kick(5); G.sfx('windup'); G.did('slam'); };

    /* where to put the ghost back after a fall: the last solid spot, or the last bit of ground if that spot has gone */
    const remember = () => {
      const sea = G.here.sea, c = P.on;
      if (!P.grounded || pos.y < sea + 0.7 || P.hurt > 0 || (c && (c.move || c.bounce || c.spin || c.belt || c.brief))) return;
      if (!c) {
        const g = CS.slopeAt(pos.x, pos.z);
        if (Math.hypot(g.x, g.z) > 0.7) return;
        for (const [x, z] of [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) if (CS.heightAt(pos.x + x, pos.z + z) < sea + 0.6) return;
        P.shore.copy(pos);
      }
      P.safe.p.copy(pos); P.safe.on = c;
    };
    /* the last safe spot might be under water by now, if the water has risen */
    const dry = v => CS.col.floor(v.x, v.z, v.y + 0.6).y > G.here.sea - 0.1;
    const back = () => { const s = G.here.spawn || G.start; if (!(P.safe.on && !P.safe.on.on) && dry(P.safe.p)) return P.safe.p; if (dry(P.shore)) return P.shore; return s ? q.set(s.x, s.y === undefined ? CS.col.floor(s.x, s.z, 40).y : s.y, s.z) : P.safe.p; };
    const splash = quiet => { P.sink = 0.9; P.moved = false; P.wet = !quiet; P.dashT = P.slamT = P.fly = P.turbo = 0; G.sfx(quiet ? 'fall' : 'splash'); if (!quiet) G.fx.splash(pos.x, pos.z, pos.y + 0.55, G.here.drops); G.onSink(); };
    const sinking = dt => {
      P.sink -= dt;
      if (!P.moved) { pos.y -= dt * (P.wet ? 2.4 : 14); if (P.sink < 0.45) { P.moved = true; pos.copy(back()); pos.y += 1.3; vel.set(0, 0, 0); G.cam.snap(); } }
      G.wipe = P.sink > 0 ? 1 - Math.pow(Math.abs(P.sink - 0.45) / 0.45, 3) : 0;
      if (P.sink <= 0) { P.sink = 0; P.grounded = false; P.jumps = 1; }
    };

    const riding = (dt, inp) => {
      const r = P.zip, z = r.z;
      if (P.frozen) return;
      const top = z.speed || 18, slow = z.speed ? z.speed * 0.7 : 7;
      r.t += dt; r.v = damp(r.v, r.k > 0.86 ? slow : top, r.k > 0.86 ? 4 : 0.9, dt); r.k += (r.v * dt) / z.len;
      z.at(clamp(r.k), q); z.at(clamp(r.k + 0.01), d); if (r.k > 0.985) z.at(0.97, d).sub(q).negate(); else d.sub(q); d.normalize(); q.y -= z.hang === undefined ? 2.15 : z.hang;
      pos.lerpVectors(r.from, q, CS.ease.out(clamp(r.t / 0.3)));
      P.yaw = CS.dampAng(P.yaw, Math.atan2(d.x, d.z), 9, dt); vel.set(d.x * r.v, d.y * r.v, d.z * r.v);
      if ((inp.jump && !z.stay) || r.k >= 0.985) {
        P.zip = null; P.jumps = 1; P.cut = false; P.air = 0.3; P.dashed = false;
        if (inp.jump && !z.stay) { vel.y = 9.5; vel.x *= 0.6; vel.z *= 0.6; G.sfx('jump'); } else if (z.out) vel.set(z.out.x, z.out.y, z.out.z); else vel.set(d.x * 2, 2.5, d.z * 2);
        if (z.end) z.end();
      }
    };

    /* ---------- walls ---------- */
    const lose = (nx, nz) => { const v = vel.x * nx + vel.z * nz; if (v < 0) { vel.x -= v * nx; vel.z -= v * nz; } };
    const walls = () => {
      /* ground too steep to climb acts like a wall at foot height */
      for (let i = 0; i < 3; i++) {
        const h = CS.heightAt(pos.x, pos.z);
        if (h < pos.y + 0.03) break;
        const g = CS.slopeAt(pos.x, pos.z), s = Math.hypot(g.x, g.z);
        if (s < M.steep) break;
        const k = Math.min((h - pos.y) / s + 0.01, 0.5), nx = -g.x / s, nz = -g.z / s;
        pos.x += nx * k; pos.z += nz * k; lose(nx, nz);
      }
      const x = pos.x, z = pos.z, c = CS.col.push(pos, M.r, pos.y, pos.y + M.tall);
      if (!c) return;
      if (c.hit) c.hit();
      const dx = pos.x - x, dz = pos.z - z, l = Math.hypot(dx, dz);
      if (c.on && l > 1e-4) lose(dx / l, dz / l);
    };

    const touchDown = f => {
      const c = f.c, fall = -vel.y, slam = P.slamT > 0;
      if (c && c.land && (!P.grounded || c.bounce)) c.land(slam);
      if (!P.grounded) {
        if (fall > 3 && !(c && c.bounce)) {
          ghost.kick(-Math.min(6.5, 1.2 + fall * 0.25)); if (!slam) G.sfx('land', fall);
          if (fall > 8 && !slam) G.fx.puff(pos.x, f.y + 0.1, pos.z, { n: 9, v: 3.4, up: 0.8, s: 0.26 });
        }
      }
      pos.y = f.y; P.air = 0; P.dashed = false; P.cut = false; P.fly = 0; P.slamT = 0;
      if (slam) { if (c && c.slam) c.slam(); G.onSlam(pos.x, f.y, pos.z, c); }
      if (c && c.bounce) { vel.y = c.bounce * (slam ? 1.12 : 1); P.grounded = false; P.on = null; P.jumps = 1; P.coyote = 0; P.air = 0.1; ghost.kick(6); return; }
      if (slam) { P.stun = 0.13; vel.x = vel.z = 0; }
      vel.y = 0; P.grounded = true; P.on = c; P.jumps = 0;
    };
    const jump = (v, n) => {
      if (P.dashT > 0) { P.dashT = 0; vel.x *= 0.62; vel.z *= 0.62; }
      vel.y = v * (P.slow < 1 ? lerp(0.62, 1, P.slow) : 1); P.jumps = n; P.buffer = P.coyote = 0; P.grounded = false; P.on = null; P.cut = true; P.air = 0;
      ghost.kick(n > 1 ? 5.5 : 4.5); G.sfx(n > 1 ? 'double' : 'jump');
      if (n > 1) { G.fx.puff(pos.x, pos.y, pos.z, { n: 7, v: 2.4, up: -1.5, s: 0.2 }); G.did('double'); }
    };

    /* Drifting, turning and running platforms take the ghost with them. Call once per frame, after they have moved. */
    P.carry = dt => {
      const c = P.grounded && P.on; if (!c || !c.on) return;
      if (c.move) { pos.x += c.move.x; pos.z += c.move.z; }
      if (c.spin) { const cs = Math.cos(c.spin), sn = Math.sin(c.spin), x = pos.x - c.x, z = pos.z - c.z; pos.x = c.x + cs * x + sn * z; pos.z = c.z - sn * x + cs * z; P.yaw += c.spin; }
      if (c.belt) { pos.x += c.belt.x * dt; pos.z += c.belt.z * dt; }
    };

    /* patches of the world that slow, push, scald or swallow. { x, z, r } or { x, z, hx, hz, yaw }, y0, y1, on,
       slow: 0 to 1, slip: 0 to 1, push: { x, y, z } in m/s per second, hurt, sink, stay(dt), enter(), leave() } */
    const within = z => {
      if (pos.y < (z.y0 === undefined ? -1e9 : z.y0) || pos.y > (z.y1 === undefined ? 1e9 : z.y1)) return false;
      const dx = pos.x - z.x, dz = pos.z - z.z; if (z.r) return dx * dx + dz * dz < z.r * z.r;
      const c = Math.cos(z.yaw || 0), s = Math.sin(z.yaw || 0); return Math.abs(c * dx - s * dz) < z.hx && Math.abs(s * dx + c * dz) < z.hz;
    };
    const zones = dt => {
      P.slow = 1; P.slip = P.grounded && P.on && P.on.slip ? P.on.slip : 0; if (P.grounded && P.on && P.on.slow) P.slow = P.on.slow;
      for (const z of G.here.zones) {
        const was = z.inside; z.inside = z.on !== false && within(z);
        if (z.inside !== !!was) { if (z.inside) { if (z.enter) z.enter(); } else if (z.leave) z.leave(); }
        if (!z.inside) continue;
        if (z.slow) P.slow = Math.min(P.slow, z.slow); if (z.slip) P.slip = Math.max(P.slip, z.slip);
        if (z.push && P.slamT <= 0) { vel.x += (z.push.x || 0) * dt; vel.z += (z.push.z || 0) * dt; if (z.push.y) { vel.y += z.push.y * dt; if (P.grounded && z.push.y > 0) { P.grounded = false; P.on = null; } } }
        if (z.stay) z.stay(dt);
        if (z.hurt && P.hurt <= 0) { const dx = pos.x - z.x, dz = pos.z - z.z, l = Math.hypot(dx, dz) || 1; P.bump(dx / l, dz / l); }
        if (z.sink && P.sink <= 0) splash();
      }
    };

    /* One step of movement. inp: { x, z: where to go, up to 1; jump, dash: just pressed; hold: jump held }. */
    P.update = function (dt, inp) {
      const W = G.here, grav = M.gravity * W.gravity;
      P.hurt = Math.max(0, P.hurt - dt); P.wait -= dt; P.turbo = Math.max(0, P.turbo - dt);
      if (P.sink > 0) return sinking(dt);
      if (P.hold) { pos.lerp(P.hold, 1 - Math.exp(-14 * dt)); vel.set(0, 0, 0); return; }     // sitting inside something, like a cannon
      if (P.zip) return riding(dt, inp);
      if (P.frozen) { inp = STILL; if (!P.grounded) { vel.multiplyScalar(Math.exp(-14 * dt)); return; } }
      if (P.stun > 0) { P.stun -= dt; inp = STILL; }
      zones(dt); if (P.sink > 0) return;

      const want = Math.hypot(inp.x, inp.z);
      P.buffer = inp.jump ? M.buffer : P.buffer - dt;
      P.coyote = P.grounded ? M.coyote : P.coyote - dt;

      if (inp.dash && P.wait <= 0 && !P.dashed && P.slamT <= 0 && P.fly <= 0 && P.turbo <= 0 && P.hurt < M.safe - 0.6) {
        if (want > 0.2) P.yaw = Math.atan2(inp.x, inp.z);
        P.dashT = M.dashTime; P.wait = M.dashWait; P.dashed = true; P.cut = false;
        G.sfx('dash'); G.did('dash'); G.fx.puff(pos.x - Math.sin(P.yaw) * 0.6, pos.y + 0.6, pos.z - Math.cos(P.yaw) * 0.6, { n: 9, v: 2, up: 0.4, s: 0.24, dir: [-Math.sin(P.yaw) * 5, -Math.cos(P.yaw) * 5] });
      }
      if (P.slamT > 0) {
        P.slamT += dt; if (P.slamT < M.slamHang) vel.set(0, 1.6, 0); else vel.set(damp(vel.x, inp.x * 3, 6, dt), -M.slam, damp(vel.z, inp.z * 3, 6, dt));
      } else if (P.fly > 0) P.fly -= dt;
      else if (P.dashT > 0) {
        P.dashT -= dt;
        const s = P.dashT > 0 ? M.dash : M.run * 1.15;
        vel.set(Math.sin(P.yaw) * s, 0, Math.cos(P.yaw) * s);
      } else {
        const run = (P.turbo > 0 ? M.turbo : M.run) * P.slow, k = (P.hurt > M.safe - 0.5 ? 0.8 : P.grounded ? M.grip : M.airGrip) * (P.grounded ? 1 - P.slip * 0.92 : 1);
        vel.x = damp(vel.x, inp.x * run, k, dt); vel.z = damp(vel.z, inp.z * run, k, dt);
      }

      if (P.slamT <= 0 && P.fly <= 0) {
        if (P.buffer > 0 && P.coyote > 0) jump(M.jump, 1);
        else if (inp.jump && P.jumps < 2) jump(M.second, 2);
      }

      /* columns of air, steam or bubbles that carry it up: { on, x, z, r, y0, y1, v } */
      P.lifted = false;
      if (P.slamT <= 0) for (const up of W.lifts) {
        if (!up.on) continue;
        const dx = up.x - pos.x, dz = up.z - pos.z;
        if (dx * dx + dz * dz < up.r * up.r && pos.y > up.y0 && pos.y < up.y1 + 2) {
          P.lifted = true; P.grounded = false; P.on = null; P.jumps = Math.min(P.jumps, 1); P.cut = false; P.fly = 0;
          vel.y = damp(vel.y, clamp((up.y1 - pos.y) * 1.6, -2, up.v || 9.5), 5, dt); const pull = up.pull === undefined ? 5 : up.pull; vel.x += dx * pull * dt; vel.z += dz * pull * dt;
        }
      }

      /* gliding replaces gravity with a gentle, steady sink */
      P.gliding = !P.grounded && !P.lifted && P.dashT <= 0 && P.slamT <= 0 && P.fly <= 0 && inp.hold && P.air > 0.28 && vel.y < 0.5;
      if (P.gliding) { vel.y = damp(vel.y, -M.glide * Math.sqrt(W.gravity), 7, dt); G.did('glide'); }
      const g = P.dashT > 0 || P.lifted || P.gliding || P.slamT > 0 ? 0 : grav * (P.cut && !inp.hold && vel.y > 0 ? 2.1 : 1);
      const dy = vel.y * dt - (g * dt * dt) / 2;
      vel.y = Math.max(vel.y - g * dt, P.slamT > 0 ? -M.slam : -30);

      const y0 = pos.y, edge = W.half - 2; q.copy(pos);
      pos.x = clamp(pos.x + vel.x * dt, -edge, edge); pos.z = clamp(pos.z + vel.z * dt, -edge, edge);
      walls();
      pos.y += dy;
      const f = CS.col.floor(pos.x, pos.z, Math.max(y0, pos.y));
      let steep = null;
      if (!f.c && P.stuck < 0.2) { const s = CS.slopeAt(pos.x, pos.z), l = Math.hypot(s.x, s.z); if (l > M.steep) steep = { x: s.x / l, z: s.z / l }; }
      if (vel.y <= 0 && !steep && pos.y <= f.y + (P.grounded ? 0.42 : 0)) touchDown(f);
      else {
        if (pos.y < f.y) { pos.y = f.y; vel.y = Math.max(vel.y, -9); if (steep) { P.slamT = 0; vel.x -= steep.x * M.slide * dt; vel.z -= steep.z * M.slide * dt; } }     // too steep to stand on, so it slides off
        P.grounded = false; P.on = null; P.air += dt;
      }
      /* wedged between two steep bits: let it stand there after all */
      P.stuck = q.distanceToSquared(pos) < 2e-5 && (!P.grounded || P.stuck > 0) ? P.stuck + dt : 0;

      remember();
      if (pos.y < W.sea - 0.45 && f.y < W.sea - 0.45) splash();
      else if (pos.y < W.fall) splash(true);
    };

    /* ---------- how it looks ---------- */
    P.pose = function (dt, inp, cam) {
      const moving = !P.frozen && Math.hypot(inp.x, inp.z) > 0.15, old = P.yaw;
      P.idle = moving || !P.grounded ? 0 : P.idle + dt;
      const toCam = () => Math.atan2(cam.position.x - pos.x, cam.position.z - pos.z);
      let to = P.yaw;
      if (P.frozen) to = toCam();
      else if (moving) to = Math.atan2(inp.x, inp.z);
      else if (P.face !== null && P.idle > 0.15) to = P.face;
      else if (P.idle > 2.6 && !G.boss) to = toCam();
      if (P.dashT <= 0 && !P.zip && P.fly <= 0) P.yaw = CS.dampAng(P.yaw, to, P.idle > 2.6 ? 4 : P.grounded ? 14 : 8, dt);
      P.turn = damp(P.turn, clamp(CS.angDiff(old, P.yaw) / Math.max(dt, 1e-3), -8, 8), 10, dt);
      const fwd = vel.x * Math.sin(P.yaw) + vel.z * Math.cos(P.yaw), air = !P.grounded && !P.zip, slam = P.slamT > 0;
      ghost.root.position.copy(pos); ghost.root.rotation.y = P.yaw + (slam ? smooth(0, M.slamHang, P.slamT) * Math.PI * 2 : 0);
      ghost.root.visible = !(P.hold && !P.hold.seen && pos.distanceToSquared(P.hold) < 0.3) && !(P.hurt > 0 && P.hurt < M.safe - 0.25 && Math.sin(P.hurt * 42) > 0.35);
      const rideFlat = P.zip && P.zip.z.hang !== undefined && P.zip.z.hang < 1;
      ghost.update(dt, {
        stretch: slam ? (P.slamT < M.slamHang ? -0.16 : 0.24) : P.dashT > 0 ? -0.12 : air ? clamp(vel.y * 0.011, -0.08, 0.2) - (P.gliding ? 0.05 : 0) : 0,
        pitch: P.frozen ? -0.08 : rideFlat ? 0.12 : P.zip ? -0.34 : slam ? 0 : P.dashT > 0 || P.turbo > 0 ? 0.5 : P.fly > 0 ? 0.9 : clamp(fwd * 0.024, -0.2, 0.26),
        roll: P.frozen || P.zip || slam ? 0 : clamp(-P.turn * 0.05, -0.34, 0.34),
        dragZ: slam ? 0 : clamp(-fwd * 0.034, -0.7, 0.3), dragY: slam ? 0.36 : air ? clamp(-vel.y * 0.022, -0.16, 0.3) : 0, dragX: 0
      });
      P.open = damp(P.open, P.gliding ? 0.8 : 0, 9, dt); ghost.pack.open(P.open);
      const s = ghost.smile;
      if (P.hurt > M.safe - 0.8) { s[0] = 0.62; s[1] = 0.55; } else if (P.frozen) { s[0] = 1.12; s[1] = 1.22; } else if (P.dashT > 0 || slam) { s[0] = 1.12; s[1] = 0.78; } else if (air || P.zip) { s[0] = 1; s[1] = 1.2; } else { s[0] = 1; s[1] = 1; }
    };
    return P;
  };
})();
