/* The camera: follows the ghost, keeps out of walls, and plays the short scenes. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, damp, lerp, ease } = CS;

  CS.makeCamera = function (G) {
    const cam = new THREE.PerspectiveCamera(50, 1, 0.12, 1400);
    const at = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), dir = new THREE.Vector3();
    /* yaw and pitch say where the camera sits around the ghost: yaw 0 is due south, looking north */
    const C = { cam, yaw: 0, pitch: 0.3, lift: 0, arm: 10, now: 10, hold: 0, shake: 0, shot: null, blend: null, base: 54, tall: false, foe: null, far: 1 };

    C.resize = (w, h) => {
      const a = w / h; C.tall = a < 0.8; cam.aspect = a;
      C.base = a >= 1.2 ? 54 : clamp((Math.atan(0.56 / a) * 360) / Math.PI, 54, 73);
      C.arm = C.tall ? 11 : 10; cam.fov = C.base; cam.updateProjectionMatrix();
    };
    C.look = (dx, dy) => { C.yaw -= dx; C.pitch = clamp(C.pitch + dy, -0.4, 1.3); C.hold = 2.4; };
    C.snap = () => { const p = G.player.pos; at.set(p.x, p.y + 1.55, p.z); C.now = Math.min(C.now, C.arm); };
    C.behind = yaw => { C.yaw = yaw + Math.PI; C.pitch = 0.3; C.snap(); };

    /* How far the camera can sit from the ghost on this side before something is in the way. */
    const STEP = 0.34, open = (yaw, pitch, arm) => {
      const x = Math.sin(yaw) * Math.cos(pitch), y = Math.sin(pitch), z = Math.cos(yaw) * Math.cos(pitch);
      for (let d = STEP; d <= arm; d += STEP) if (CS.col.solid(at.x + x * d, at.y + y * d, at.z + z * d)) return Math.max(0, d - STEP - 0.2);
      return arm;
    };

    /* For the close-up when an aligner or a product is found: turn to the nearest side with room for it, and with no post or person in the picture. */
    C.room = () => {
      const arm = C.arm * 0.62; C.pitch = 0.24; C.lift = 0; C.snap();
      const leaves = CS.col.list.filter(c => c.leafy && Math.hypot(c.x - at.x, c.z - at.z) < 12), leafy = yaw => { for (let d = 0.8; d <= arm; d += 0.4) if (leaves.some(c => Math.hypot(c.x - at.x - Math.sin(yaw) * d, c.z - at.z - Math.cos(yaw) * d) < c.leafy)) return d - 0.4; return arm; };
      const reach = yaw => Math.min(...[0, -0.17, 0.17].map(s => Math.min(open(yaw + s, C.pitch, arm), leafy(yaw + s))), open(yaw, C.pitch + 0.08, arm), open(yaw, C.pitch - 0.08, arm));
      const thin = CS.col.list.filter(c => c.thin && c.on !== false && c.x !== undefined && (c.y1 === undefined || c.y1 > at.y - 1) && (c.y0 === undefined || c.y0 < at.y + 3)).map(c => ({ d: Math.hypot(c.x - at.x, c.z - at.z), a: Math.atan2(c.x - at.x, c.z - at.z), r: c.r || Math.max(c.hx || 0, c.hz || 0) })).filter(c => c.d > 0.8 && c.d - c.r < arm + 0.6);
      /* what stands between the camera and the ghost counts most, what is only somewhere in the picture a little */
      const full = yaw => thin.reduce((n, c) => { const a = CS.angDiff(yaw, c.a), to = c.d * Math.cos(a), deep = arm - to; if (to < 0.6 || deep < -c.r) return n; const off = deep < 0.4 ? 0 : Math.atan2(Math.abs(c.d * Math.sin(a)) - c.r, deep); return n + (off < 0.3 ? 2.2 : off < 0.75 ? 1 : 0); }, 0);
      let best = C.yaw, far = reach(best), good = far - full(best);
      if (good < arm * 0.9) { for (let i = 1; i <= 12; i++) for (const s of [1, -1]) { const y = C.yaw + (s * i * Math.PI) / 12, r = reach(y), g = r - full(y); if (g > good + 0.5) { good = g; far = r; best = y; } } C.yaw = best; C.now = Math.max(far - 0.3, 1.7); }
    };

    /* A scene: { p: [from, to], l: [from, to], dur, ease }. The camera holds the last frame until C.shot is cleared. */
    C.play = s => { s.t = 0; C.shot = s; };
    /* Glide from wherever the camera is now back to the ghost. */
    C.glideBack = dur => { aim.set(0, 0, -20).applyQuaternion(cam.quaternion).add(cam.position); C.blend = { p: cam.position.clone(), l: aim.clone(), t: 0, dur }; C.shot = null; };

    /* Slides the picture sideways or up by a fraction of the screen, so titles have room beside the town. */
    const off = { x: 0, y: 0, tx: 0, ty: 0 };
    C.shift = (x, y, now) => { off.tx = x; off.ty = y; if (now || C.view) { off.x = x; off.y = y; } };
    const slide = dt => {
      off.x = damp(off.x, off.tx, 2.4, dt); off.y = damp(off.y, off.ty, 2.4, dt);
      if (Math.abs(off.x) + Math.abs(off.y) < 0.002) { if (cam.view && cam.view.enabled) cam.clearViewOffset(); return; }
      const w = innerWidth, h = innerHeight; cam.setViewOffset(w, h, -off.x * w, -off.y * h, w, h);
    };
    /* A view set from outside (the title and the end). */
    const see = (p, v) => CS.uni.uSee.value.set(p.x, p.y + 1, p.z, v);
    C.fix = (eyeAt, aimAt, fov) => { C.view = true; see(aimAt, 0); cam.position.copy(eyeAt); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(aimAt); slide(1); };

    C.update = function (dt) {
      C.view = false; slide(dt);
      if (C.shot) {
        const s = C.shot; s.t += dt; see(at, 0);
        const k = (s.ease || ease.inOut)(clamp(s.t / s.dur));
        cam.position.lerpVectors(s.p[0], s.p[1], k); aim.lerpVectors(s.l[0], s.l[1], k); cam.lookAt(aim);
        const f = s.fov || C.base; if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); }
        return;
      }
      const P = G.player, p = P.pos, v = P.vel, sp = Math.hypot(v.x, v.z);
      C.hold -= dt; C.wide = damp(C.wide || 1, (C.foe ? 1.45 : 1) * C.far * (P.fly > 0 ? 1.35 : 1), 2, dt);
      /* in a boss fight it stays behind the ghost and looks past it at the boss */
      if (C.foe && C.hold <= 0 && !P.frozen) {
        const dx = p.x - C.foe.x, dz = p.z - C.foe.z, d = Math.hypot(dx, dz);
        if (d > 2.5) C.yaw = CS.dampAng(C.yaw, Math.atan2(dx, dz), 2.4 * CS.smooth(2.5, 7, d), dt);
        C.pitch = damp(C.pitch, C.foe.pitch || 0.46, 1.6, dt);
      } else if (C.hold <= 0 && !P.frozen) {
        /* swing round behind the ghost, but not when it runs straight at the camera */
        if (sp > 2) C.yaw += Math.sin(CS.angDiff(C.yaw, Math.atan2(-v.x, -v.z))) * Math.min(1, sp / 9) * 1.3 * dt;
        const rest = P.zip ? 0.42 : v.y < -8 ? 0.66 : P.gliding ? 0.52 : 0.3;
        if (sp > 1 || !P.grounded) C.pitch = damp(C.pitch, rest, P.grounded ? 0.7 : 1.4, dt);
      }
      const wy = p.y + 1.55;
      at.x = damp(at.x, p.x, 18, dt); at.z = damp(at.z, p.z, 18, dt);
      at.y = clamp(damp(at.y, wy, P.grounded ? 8 : 4.5, dt), wy - 1.8, wy + 2);

      /* something is in the way: look down from higher up, and swing towards the clearer side unless the player is steering */
      const arm = C.arm * (P.frozen ? 0.62 : P.zip ? 1.3 : C.wide); let up = 0, best = open(C.yaw, C.pitch, arm);
      if (best < arm * 0.62 && !P.frozen) {
        if (C.hold <= 0 && sp > 1) { const l = open(C.yaw - 0.5, C.pitch, arm), r = open(C.yaw + 0.5, C.pitch, arm); if (Math.abs(r - l) > 0.8) C.yaw += Math.sign(r - l) * 1.1 * dt; }
        for (let e = 0.2; e < 0.9 && C.pitch + e < 1.3; e += 0.2) { const f = open(C.yaw, C.pitch + e, arm); if (f > best + 0.6) { best = f; up = e; } if (f > arm * 0.85) break; }
      }
      C.lift = damp(C.lift, up, up > C.lift ? 4 : 1.8, dt);
      const tilt = Math.min(C.pitch + C.lift, 1.35);
      dir.set(Math.sin(C.yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(C.yaw) * Math.cos(tilt));
      const free = Math.max(1.7, open(C.yaw, tilt, arm));
      C.now = free < C.now ? damp(C.now, free, 20, dt) : damp(C.now, free, 3, dt);
      eye.copy(at).addScaledVector(dir, C.now);
      eye.y = Math.max(eye.y, Math.max(CS.heightAt(eye.x, eye.z), G.here.sea) + 0.45);
      aim.set(at.x, at.y + 0.4, at.z);

      if (C.blend) {
        const b = C.blend; b.t += dt; const k = ease.inOut(clamp(b.t / b.dur));
        eye.lerpVectors(b.p, eye, k); aim.lerpVectors(b.l, aim, k); if (b.t >= b.dur) C.blend = null;
      }
      if (C.shake > 0.001) { C.shake = damp(C.shake, 0, 7, dt); if (!G.calm) { eye.x += (Math.random() - 0.5) * C.shake * 0.5; eye.y += (Math.random() - 0.5) * C.shake * 0.5; } }
      cam.position.copy(eye); cam.lookAt(aim); see(p, C.blend ? 0 : 1);
      const f = C.base + (G.calm ? 0 : P.dashT > 0 ? 8 : P.zip ? 6 : clamp(-v.y - 12, 0, 12) * 0.5);
      if (Math.abs(cam.fov - f) > 0.02) { cam.fov = damp(cam.fov, f, 7, dt); cam.updateProjectionMatrix(); }
    };
    return C;
  };
})();
