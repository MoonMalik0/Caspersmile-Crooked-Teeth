/* The player's ghost: running, two jumps, a glide, a dash and the floss ride. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, damp, lerp } = CS;

  /* Every movement number in one place, in metres and seconds. */
  const M = (CS.MOVE = {
    run: 9, grip: 11, airGrip: 5, gravity: 26, jump: 12.6, second: 11.2, glide: 3,
    dash: 24, dashTime: 0.2, dashWait: 0.42, coyote: 0.12, buffer: 0.13,
    steep: 1.2, slide: 30, safe: 2, reach: 2.55, r: 0.62, tall: 1.75
  });
  const STILL = { x: 0, z: 0, jump: false, hold: false, dash: false };

  CS.makePlayer = function (scene, G) {
    const ghost = CS.makeGhost({ pack: true, glow: 0.5 });
    scene.add(ghost.root);
    const pos = new THREE.Vector3(), vel = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3();
    const P = {
      ghost, pos, vel, yaw: Math.PI, grounded: true, on: null, air: 0, coyote: 0, buffer: 0, jumps: 0, cut: false,
      dashT: 0, dashed: false, wait: 0, hurt: 0, zip: null, gliding: false, lifted: false, frozen: false,
      sink: 0, moved: false, idle: 0, face: null, stuck: 0, open: 0, turn: 0, safe: { p: new THREE.Vector3(), on: null }, shore: new THREE.Vector3()
    };

    P.place = function (x, z, yaw) {
      pos.set(x, CS.heightAt(x, z), z); vel.set(0, 0, 0);
      Object.assign(P, { yaw, grounded: true, on: null, zip: null, sink: 0, dashT: 0, hurt: 0, jumps: 0 });
      P.safe.p.copy(pos); P.safe.on = null; P.shore.copy(pos);
      ghost.root.position.copy(pos); ghost.root.rotation.y = yaw;
    };
    P.dashing = () => P.dashT > 0;

    /* ---------- things that happen to it ---------- */
    P.ride = z => { P.zip = { z, k: 0.012, v: 5, t: 0, from: pos.clone() }; P.grounded = false; P.on = null; vel.set(0, 0, 0); G.sfx('hook'); };
    P.bump = (x, z) => {
      if (P.hurt > 0 || P.frozen) return;
      P.hurt = M.safe; P.dashT = 0; P.grounded = false; P.on = null; P.cut = false;
      vel.set(x * 9, 8, z * 9); ghost.kick(-4); G.onHurt();
    };
    /* where to put the ghost back after a swim: the last solid spot, or the last bit of ground if that spot has gone */
    const remember = () => {
      if (!P.grounded || pos.y < 0.7 || (P.on && (P.on.move || P.on.bounce))) return;
      if (!P.on) {
        const g = CS.slopeAt(pos.x, pos.z);
        if (Math.hypot(g.x, g.z) > 0.7) return;
        for (const [x, z] of [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) if (CS.heightAt(pos.x + x, pos.z + z) < 0.6) return;
        P.shore.copy(pos);
      }
      P.safe.p.copy(pos); P.safe.on = P.on;
    };
    const splash = () => { P.sink = 0.9; P.moved = false; P.dashT = 0; G.sfx('splash'); G.fx.splash(pos.x, pos.z); };
    const sinking = dt => {
      P.sink -= dt;
      if (!P.moved) { pos.y -= dt * 2.4; if (P.sink < 0.45) { P.moved = true; pos.copy(P.safe.on && !P.safe.on.on ? P.shore : P.safe.p); pos.y += 1.3; vel.set(0, 0, 0); G.cam.snap(); } }
      G.wipe = P.sink > 0 ? 1 - Math.pow(Math.abs(P.sink - 0.45) / 0.45, 3) : 0;
      if (P.sink <= 0) { P.sink = 0; P.grounded = false; P.jumps = 1; }
    };

    const riding = (dt, inp) => {
      const r = P.zip;
      if (P.frozen) return;
      r.t += dt; r.v = damp(r.v, r.k > 0.86 ? 7 : 18, r.k > 0.86 ? 4 : 0.9, dt); r.k += (r.v * dt) / r.z.len;
      r.z.at(clamp(r.k), q); q.y -= 2.15; d.subVectors(r.z.b, r.z.a).normalize();
      pos.lerpVectors(r.from, q, CS.ease.out(clamp(r.t / 0.3)));
      P.yaw = CS.dampAng(P.yaw, Math.atan2(d.x, d.z), 9, dt); vel.set(d.x * r.v, d.y * r.v, d.z * r.v);
      if (inp.jump || r.k >= 0.985) {
        P.zip = null; P.jumps = 1; P.cut = false; P.air = 0.3; P.dashed = false;
        if (inp.jump) { vel.y = 9.5; vel.x *= 0.6; vel.z *= 0.6; G.sfx('jump'); } else vel.set(d.x * 2, 2.5, d.z * 2);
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
      const c = f.c, fall = -vel.y;
      if (c && c.land && (!P.grounded || c.bounce)) c.land();
      if (!P.grounded) {
        if (fall > 3 && !(c && c.bounce)) {
          ghost.kick(-Math.min(6.5, 1.2 + fall * 0.25)); G.sfx('land', fall);
          if (fall > 8) G.fx.puff(pos.x, f.y + 0.1, pos.z, { n: 9, v: 3.4, up: 0.8, s: 0.26 });
        }
      }
      pos.y = f.y; P.air = 0; P.dashed = false; P.cut = false;
      if (c && c.bounce) { vel.y = c.bounce; P.grounded = false; P.on = null; P.jumps = 1; P.coyote = 0; P.air = 0.1; ghost.kick(6); return; }
      vel.y = 0; P.grounded = true; P.on = c; P.jumps = 0;
    };
    const jump = (v, n) => {
      if (P.dashT > 0) { P.dashT = 0; vel.x *= 0.62; vel.z *= 0.62; }
      vel.y = v; P.jumps = n; P.buffer = P.coyote = 0; P.grounded = false; P.on = null; P.cut = true; P.air = 0;
      ghost.kick(n > 1 ? 5.5 : 4.5); G.sfx(n > 1 ? 'double' : 'jump');
      if (n > 1) { G.fx.puff(pos.x, pos.y, pos.z, { n: 7, v: 2.4, up: -1.5, s: 0.2 }); G.did('double'); }
    };

    /* Drifting platforms take the ghost with them. Call once per frame, after they have moved. */
    P.carry = () => { if (P.grounded && P.on && P.on.move) { pos.x += P.on.move.x; pos.z += P.on.move.z; } };

    /* One step of movement. inp: { x, z: where to go, up to 1; jump, dash: just pressed; hold: jump held }. */
    P.update = function (dt, inp) {
      P.hurt = Math.max(0, P.hurt - dt); P.wait -= dt;
      if (P.sink > 0) return sinking(dt);
      if (P.zip) return riding(dt, inp);
      if (P.frozen) { inp = STILL; if (!P.grounded) { vel.multiplyScalar(Math.exp(-14 * dt)); return; } }

      const want = Math.hypot(inp.x, inp.z);
      P.buffer = inp.jump ? M.buffer : P.buffer - dt;
      P.coyote = P.grounded ? M.coyote : P.coyote - dt;

      if (inp.dash && P.wait <= 0 && !P.dashed && P.hurt < M.safe - 0.6) {
        if (want > 0.2) P.yaw = Math.atan2(inp.x, inp.z);
        P.dashT = M.dashTime; P.wait = M.dashWait; P.dashed = true; P.cut = false;
        G.sfx('dash'); G.did('dash'); G.fx.puff(pos.x - Math.sin(P.yaw) * 0.6, pos.y + 0.6, pos.z - Math.cos(P.yaw) * 0.6, { n: 9, v: 2, up: 0.4, s: 0.24, dir: [-Math.sin(P.yaw) * 5, -Math.cos(P.yaw) * 5] });
      }
      if (P.dashT > 0) {
        P.dashT -= dt;
        const s = P.dashT > 0 ? M.dash : M.run * 1.15;
        vel.set(Math.sin(P.yaw) * s, 0, Math.cos(P.yaw) * s);
      } else {
        const k = P.hurt > M.safe - 0.5 ? 0.8 : P.grounded ? M.grip : M.airGrip;
        vel.x = damp(vel.x, inp.x * M.run, k, dt); vel.z = damp(vel.z, inp.z * M.run, k, dt);
      }

      if (P.buffer > 0 && P.coyote > 0) jump(M.jump, 1);
      else if (inp.jump && P.jumps < 2) jump(M.second, 2);

      /* the snoring house blows upwards */
      const up = G.places.snore; P.lifted = false;
      if (up.on) {
        const dx = up.x - pos.x, dz = up.z - pos.z;
        if (dx * dx + dz * dz < up.r * up.r && pos.y > up.y0 && pos.y < up.y1 + 2) {
          P.lifted = true; P.grounded = false; P.on = null; P.jumps = Math.min(P.jumps, 1); P.cut = false;
          vel.y = damp(vel.y, clamp((up.y1 - pos.y) * 1.6, -2, 9.5), 5, dt); vel.x += dx * 5 * dt; vel.z += dz * 5 * dt;
        }
      }

      /* gliding replaces gravity with a gentle, steady sink */
      P.gliding = !P.grounded && !P.lifted && P.dashT <= 0 && inp.hold && P.air > 0.28 && vel.y < 0.5;
      if (P.gliding) { vel.y = damp(vel.y, -M.glide, 7, dt); G.did('glide'); }
      const g = P.dashT > 0 || P.lifted || P.gliding ? 0 : M.gravity * (P.cut && !inp.hold && vel.y > 0 ? 2.1 : 1);
      const dy = vel.y * dt - (g * dt * dt) / 2;
      vel.y = Math.max(vel.y - g * dt, -30);

      const y0 = pos.y; q.copy(pos);
      pos.x = clamp(pos.x + vel.x * dt, -86, 86); pos.z = clamp(pos.z + vel.z * dt, -86, 86);
      walls();
      pos.y += dy;
      const f = CS.col.floor(pos.x, pos.z, Math.max(y0, pos.y));
      let steep = null;
      if (!f.c && P.stuck < 0.2) { const s = CS.slopeAt(pos.x, pos.z), l = Math.hypot(s.x, s.z); if (l > M.steep) steep = { x: s.x / l, z: s.z / l }; }
      if (vel.y <= 0 && !steep && pos.y <= f.y + (P.grounded ? 0.42 : 0)) touchDown(f);
      else {
        if (pos.y < f.y) { pos.y = f.y; vel.y = Math.max(vel.y, -9); if (steep) { vel.x -= steep.x * M.slide * dt; vel.z -= steep.z * M.slide * dt; } }     // too steep to stand on, so it slides off
        P.grounded = false; P.on = null; P.air += dt;
      }
      /* wedged between two steep bits: let it stand there after all */
      P.stuck = q.distanceToSquared(pos) < 2e-5 && (!P.grounded || P.stuck > 0) ? P.stuck + dt : 0;

      remember();
      if (pos.y < -0.45 && f.y < -0.45) splash();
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
      else if (P.idle > 2.6) to = toCam();
      if (P.dashT <= 0 && !P.zip) P.yaw = CS.dampAng(P.yaw, to, P.idle > 2.6 ? 4 : P.grounded ? 14 : 8, dt);
      P.turn = damp(P.turn, clamp(CS.angDiff(old, P.yaw) / Math.max(dt, 1e-3), -8, 8), 10, dt);
      const fwd = vel.x * Math.sin(P.yaw) + vel.z * Math.cos(P.yaw), air = !P.grounded && !P.zip;
      ghost.root.position.copy(pos); ghost.root.rotation.y = P.yaw;
      if (P.sink > 0 && !P.moved) ghost.root.position.y = pos.y;
      ghost.root.visible = !(P.hurt > 0 && P.hurt < M.safe - 0.25 && Math.sin(P.hurt * 42) > 0.35);
      ghost.update(dt, {
        stretch: P.dashT > 0 ? -0.12 : air ? clamp(vel.y * 0.011, -0.08, 0.2) - (P.gliding ? 0.05 : 0) : 0,
        pitch: P.frozen ? -0.08 : P.zip ? -0.34 : P.dashT > 0 ? 0.5 : clamp(fwd * 0.024, -0.2, 0.26),
        roll: P.frozen || P.zip ? 0 : clamp(-P.turn * 0.05, -0.34, 0.34),
        dragZ: clamp(-fwd * 0.034, -0.7, 0.3), dragY: air ? clamp(-vel.y * 0.022, -0.16, 0.3) : 0, dragX: 0
      });
      P.open = damp(P.open, P.gliding ? 0.8 : 0, 9, dt); ghost.pack.open(P.open);
      const s = ghost.smile;
      if (P.hurt > M.safe - 0.8) { s[0] = 0.62; s[1] = 0.55; } else if (P.frozen) { s[0] = 1.12; s[1] = 1.22; } else if (P.dashT > 0) { s[0] = 1.12; s[1] = 0.78; } else if (air || P.zip) { s[0] = 1; s[1] = 1.2; } else { s[0] = 1; s[1] = 1; }
    };
    return P;
  };
})();
