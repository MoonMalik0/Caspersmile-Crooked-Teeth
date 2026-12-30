/* The two screens between Play and the game, both out at sea in front of the town.
   The note: night falls, and the three prizes from offer.js rise out of the water on their stands. They lean like the houses do, and click straight on Agree.
   How to play: four big arrow keys take their place, and you float in front of them in a mint and can try them out.
   Then the sun comes up again and the camera flies in to the town. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, ease, TAU } = CS;
  const P = CS.paint, V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), $ = id => document.getElementById(id);
  const Z0 = 300, DEEP = 12;                          // how far out it all stands, and how far down things sink

  /* a chunky arrow lying flat, pointing to -z, about 1 wide */
  const arrow = () => { const s = new THREE.Shape([[0, 0.52], [0.52, 0.02], [0.2, 0.02], [0.2, -0.5], [-0.2, -0.5], [-0.2, 0.02], [-0.52, 0.02]].map(q => new THREE.Vector2(...q))); return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.05, bevelSegments: 3, curveSegments: 4 }).rotateX(-Math.PI / 2); };
  const shine = (g, k) => { const a = g.attributes.glow; for (let i = 0; i < a.count; i++) a.setX(i, -k); return g; };

  CS.makeStage = function (G) {
    const O = CS.OFFER, root = new THREE.Group(), mat = CS.mat(), S = (G.stage = { root, at: null }); root.position.z = Z0; root.visible = false; G.home.root.add(root);
    const agree = $('agree'), start = $('start'), how = $('how');
    $('offer-h').textContent = O.note.title; $('offer-t').textContent = O.note.rule || ''; agree.textContent = O.note.button; $('how-h').textContent = O.how.title; $('how-t').textContent = G.ui.touch ? O.how.thumbs : O.how.keys; start.textContent = O.how.button;
    $('offer-l').replaceChildren(...G.prizes.list.map(p => { const li = document.createElement('li'); li.textContent = 'Level ' + p.level + ': ' + p.amount; return li; }));

    /* ---------- the prizes ---------- */
    const prizes = G.prizes.list.slice(0, 3), stands = prizes.map((p, i) => {
      const f = CS.figures(p.amount), o = new THREE.Group(), n = prizes.length, big = n < 2 ? 1 : i / (n - 1), num = new THREE.Mesh(f.geo, mat), pivot = new THREE.Group(), H = lerp(3.1, 4.4, big), R = (f.w * H) / 2 + 0.35; root.add(o);
      /* a blue drum with a pale lid, and its level written round the front */
      const drum = P(CS.spin([[R - 0.1, -DEEP - 6], [R - 0.1, -0.52], [R - 0.1, -0.5], [R + 0.08, -0.44], [R + 0.16, -0.26], [R + 0.1, -0.06], [R - 0.06, 0], [0.02, 0]], 72), (x, y) => (y > -0.51 ? CS.color('#E4EEFF') : CS.mix('#0A3FB4', '#0A86F2', smooth(-6.5, -0.5, y)))); o.add(CS.mesh(shine(drum, 0.42), mat));
      const t = CS.words('Level ' + p.level, { size: 120, weight: 800, color: '#FFFFFF' }), h = 1.16, w = (t.w / t.h) * h, r = R - 0.08, tag = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true, -w / 2 / r, w / r).translate(0, -1.24, 0), new THREE.MeshBasicMaterial({ map: t.map, transparent: true, depthWrite: false, fog: false })); tag.renderOrder = 3; o.add(tag);
      num.scale.setScalar(H); num.castShadow = num.receiveShadow = true; pivot.add(num); o.add(pivot);
      return { o, tag, pivot, H, R, big, tilt: [0.19, 0.11, -0.13][i % 3], k: 0, v: 0, up: false, s: 0, sv: 0, on: false, x: 0, y: 0, z: 0, wait: 0 };
    });

    /* ---------- the arrow keys ---------- */
    const board = new THREE.Group(), KEY = 3.5, STEP = KEY + 0.32; root.add(board);
    const base = CS.merge([P(CS.roundBox(STEP * 3 + 0.5, 0.9, STEP + 0.5, 0.42, 4).translate(0, -1.0, 0), '#0092FF'), P(CS.roundBox(STEP + 0.5, 0.9, STEP * 2 + 0.5, 0.42, 4).translate(0, -1.0, -STEP / 2), '#0092FF')]); board.add(CS.mesh(shine(base, 0.4), mat));
    const cap = CS.tone(CS.loft([[1, -0.62], [1.02, -0.5], [0.99, 0.2], [0.94, 0.42], [0.86, 0.5]].map(([k, y]) => { const n = 48, a = (KEY / 2) * k; return Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, c = Math.cos(t), s = Math.sin(t), e = 0.32; return [Math.sign(c) * Math.pow(Math.abs(c), e) * a, y, Math.sign(s) * Math.pow(Math.abs(s), e) * a]; }); }), true, true), '#B9CCF2', '#FFFFFF', 0.6);
    const keys = [[0, -1, 0], [1, 0, -Math.PI / 2], [0, 0, Math.PI], [-1, 0, Math.PI / 2]].map(([x, z, turn]) => {
      const o = new THREE.Group(), body = CS.mat(), ink = CS.mat(), c = CS.mesh(shine(cap.clone(), 0.62), body), a = CS.mesh(shine(P(arrow(), '#FFFFFF'), 0.9), ink); a.scale.setScalar(KEY * 0.56); a.position.y = 0.5; a.rotation.y = turn; a.userData.key = c.userData.key = true; o.add(c, a); o.position.set(x * STEP, 0, z * STEP); board.add(o); ink.color.set('#0B2A7A'); return { o, body, ink, c, k: 0, down: false };
    });
    const pad = { k: 0, v: 0, up: false, y: 0 };

    /* ---------- you, floating in a mint ---------- */
    const float = new THREE.Group(), ghost = CS.makeGhost({ pack: true, glow: 0.6 }), ring = CS.mesh(shine(P(new THREE.TorusGeometry(1.42, 0.62, 18, 52).rotateX(Math.PI / 2), (x, y) => CS.mix('#0FBFA0', '#8CF9E4', smooth(-0.6, 0.6, y))), 0.62), mat), lead = new THREE.Group(), you = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, k: 0, v: 0, up: false, wake: 0, hop: 0 }; ghost.root.scale.setScalar(1.62); ghost.root.position.y = -0.52; lead.add(ghost.root); float.add(ring, lead); root.add(float);

    /* ---------- where everything stands: side by side on wide screens, one above the other on tall ones ---------- */
    const set = { D: 23, fov: 40, eye: 3, aim: 4.8, key: '' }, room = { x0: -9, x1: 9, z0: 5.5, z1: 12.5 };
    /* a drum above your eyes hides the foot of what stands on it. So the number stands that much higher, and looks as if it stood on the front edge */
    const rise = s => Math.max(0, ((s.y - set.eye) / (set.D - s.z)) * (s.R + 0.12));
    function arrange() {
      const w = innerWidth, h = innerHeight, tall = G.cam.tall, a = w / h, key = w + 'x' + h; if (set.key === key) return; set.key = key; const T = f => Math.tan((f * Math.PI) / 360);
      if (tall) {
        /* a staircase: each prize stands in front of the drum of the next one, between the words and the button */
        let y = 2.3, z = 5; stands.forEach((s, i) => { if (i) z -= s.R + 0.9; s.z = z; s.y = y; y += s.H + 3; s.x = [2.1, -0.9, 0.2][i % 3] * (stands.length < 2 ? 0 : 1); });
        const last = stands[stands.length - 1], top = last.y + last.H + 0.4, k = T(46), hi = 1 - (2 * ($('offer-t').getBoundingClientRect().bottom + h * 0.035)) / h, lo = 1 - (2 * (agree.getBoundingClientRect().top - h * 0.015)) / h; set.fov = 46; set.eye = 5.2;
        for (set.D = 24; set.D < 90; set.D += 0.5) { const p = Math.atan((top + rise(last) - set.eye) / (set.D - last.z)) - Math.atan(hi * k); set.aim = set.eye + Math.tan(p) * set.D; if (Math.tan(Math.atan((-1.1 - set.eye) / (set.D - 11)) - p) / k >= lo && stands.every(s => (Math.abs(s.x) + s.R + 0.5) / ((set.D - s.z) * k * a) < 1)) break; }
        set.keys = Math.min(1.25, (2 * k * a * set.D - 1.4) / (STEP * 3 + 0.5)); set.low = 3.6; board.position.set(0, 0, -1); you.home = [-Math.min(3.3, k * a * (set.D - 10) - 2.6), 10]; Object.assign(room, { x0: you.home[0] - 0.3, x1: -you.home[0] + 0.3, z0: 8, z1: 12 });
      } else {
        /* you float on the left, the prizes climb up to the right of you */
        const gap = 0.75, own = 6.4, sum = stands.reduce((n, s) => n + s.R * 2 + gap, own - gap); set.fov = 40; set.D = Math.max((sum + 2.4) / (2 * T(40) * a), 16.2 / (2 * T(40))); set.eye = 3; set.aim = 0.8 * 2 * T(40) * set.D - T(40) * set.D; let x = own - sum / 2; const half = T(40) * set.D * a;
        stands.forEach((s, i) => { s.x = x + s.R; x += s.R * 2 + gap; s.y = lerp(1.9, 4.3, s.big); s.z = 1.4 - i * 1.4; });
        set.keys = Math.min(1.3, set.D / 24, half / 11); const wide = (STEP * 1.5 + 0.3) * set.keys; board.position.set(Math.min(half * 0.3, half - wide - 1.4), 0, -0.5); set.low = h < 520 ? 2 : 1.1; you.home = [3.5 - T(40) * a * (set.D - 7.4), 7.4]; Object.assign(room, { x0: you.home[0] - 0.2, x1: Math.max(you.home[0] + 1.5, (board.position.x - wide) * 0.72 - 1.2), z0: 5.5, z1: Math.min(12, set.D - 12) });
      }
      stands.forEach(s => { s.tag.rotation.y = Math.atan2(-s.x, set.D - s.z) * 0.9; s.pivot.rotation.y = Math.atan2(-s.x, set.D) * 0.35; s.rise = rise(s); });
      if (!you.moved) { you.x = you.home[0]; you.z = you.home[1]; }
    }

    /* ---------- the way through it ---------- */
    let t = 0, age = 0, near = false, from = null, dark = 0; const fogs = {};
    const SPRING = [96, 11.5], calm = () => G.calm, wet = (x, z, r) => { if (calm()) return; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.5; G.fx.splash(x + Math.sin(a) * r, Z0 + z + Math.cos(a) * r, 0.05); } };
    S.offer = () => {
      const c = G.cam.cam, dir = V(0, 0, -1).applyQuaternion(c.quaternion); from = { eye: c.position.clone(), aim: c.position.clone().addScaledVector(dir, 112), fov: c.fov }; root.visible = true; S.at = 'offer'; t = age = 0; near = false; hover = false; spot = null; set.key = ''; arrange(); G.view = 'stage'; G.mode('offer'); G.turning = false;
      const f = G.sceneRoot.fog; fogs.near = f.near; fogs.far = f.far; if (!calm()) G.sfx('bell'); agree.focus({ preventScroll: true });
    };
    S.agree = () => { if (S.at !== 'offer' || age < 0.35) return; S.at = 'how'; age = 0; stands.forEach(s => { s.on = true; }); G.mode('how'); G.sfx('unlock'); start.focus({ preventScroll: true }); };
    S.start = () => { if (S.at !== 'how' || age < 0.35) return; S.at = 'left'; age = 0; from = null; G.sfx('travel'); G.enter(true); G.dawn(2.6); G.save(); };

    /* the button under the pointer, or the one the keyboard is on, sets the prizes straight */
    let hover = false, spot = null;
    agree.addEventListener('pointermove', e => { if (!spot) spot = [e.clientX, e.clientY]; else if (Math.hypot(e.clientX - spot[0], e.clientY - spot[1]) > 5) hover = true; });      // Play was in the same place, so a pointer that only rests there does not count
    agree.addEventListener('pointerdown', () => { hover = true; age = Math.max(age, 3); }); agree.addEventListener('pointerleave', () => { hover = false; });
    const straight = () => (hover && age > 2.8) || (document.activeElement === agree && agree.matches(':focus-visible'));

    /* ---------- trying the keys: the keyboard and the gamepad come from input.js, a thumb or the mouse from here ---------- */
    const thumb = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    how.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return; thumb.id = e.pointerId; thumb.x = e.clientX; thumb.y = e.clientY; thumb.dx = thumb.dy = 0; thumb.key = -1; try { how.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
      ndc.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(ndc, G.cam.cam); keys.forEach((q, i) => { if (ray.intersectObject(q.c, false).length) thumb.key = i; });
    });
    how.addEventListener('pointermove', e => { if (e.pointerId !== thumb.id) return; const x = e.clientX - thumb.x, y = e.clientY - thumb.y, l = Math.hypot(x, y); if (l > 46) { thumb.x += x * (1 - 46 / l); thumb.y += y * (1 - 46 / l); } thumb.dx = clamp(x / 46, -1, 1); thumb.dy = clamp(y / 46, -1, 1); if (l > 14) thumb.key = -1; });
    for (const n of ['pointerup', 'pointercancel']) how.addEventListener(n, e => { if (e.pointerId === thumb.id) { thumb.id = null; thumb.dx = thumb.dy = 0; thumb.key = -1; } });
    const WAY = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    /* which way is asked for: x to the right, y up the screen */
    function push() { let { x, y } = G.input.push(); if (thumb.id !== null) { if (thumb.key >= 0) { x = WAY[thumb.key][0]; y = WAY[thumb.key][1]; } else if (Math.hypot(thumb.dx, thumb.dy) > 0.3) { x = thumb.dx; y = -thumb.dy; } } return { x, y }; }

    /* one thing on a spring between the sea bed and its place */
    function lift(o, dt, soft) {
      const want = o.up ? 1 : 0; if (calm()) { o.k = want; o.v = 0; return false; } const was = o.k;
      if (want) { o.v += ((1 - o.k) * SPRING[0] * (soft || 1) - o.v * SPRING[1]) * dt; o.k += o.v * dt; } else { o.v = Math.min(0, o.v) - 34 * dt; o.k = Math.max(0, o.k + o.v * dt); if (!o.k) o.v = 0; }
      return was < 0.86 && o.k >= 0.86 ? 1 : was > 0.6 && o.k <= 0.6 && !want ? -1 : 0;
    }

    /* the moon stands low over the town for this, where it can be seen. On tall screens the prizes need the room, so it only comes down after them */
    let high = 1; function moon(n, dt) { high = damp(high, S.at === 'offer' ? 1 : 0, 2.2, dt); G.world.uniforms.sky.uMoonK.value = lerp(1, G.cam.tall ? 2 : 1.45, n); const u = G.world.uniforms.sky.uMoonDir.value, a = G.cam.tall ? 0 : 0.27, e = lerp(-0.2, G.cam.tall ? lerp(0.27, 0.85, high) : 0.335, smooth(0.3, 1, n)); u.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }

    S.view = (eye, aim) => {
      const k = from ? (calm() ? 1 : ease.inOut(clamp(t / 2.5))) : 1, sway = calm() ? 0 : Math.sin(G.clock * 0.24) * 0.55, rise = (set.aim - set.eye) / set.D;
      eye.set(sway, set.eye, Z0 + set.D); aim.set(-sway * 0.4, set.eye + rise * 120, Z0 + set.D - 120); if (from && k < 1) { eye.lerpVectors(from.eye, eye, k); aim.lerpVectors(from.aim, aim, k); eye.y += Math.sin(k * Math.PI) * 3; } G.cam.shift(0, 0); return from ? lerp(from.fov, set.fov, k) : set.fov;
    };

    /* no star may stand among the words, where it would look like an apostrophe */
    let seen = ''; function quiet() { const at = S.at + set.key; if (seen === at) return; seen = at; const r = document.createRange(), v = G.world.uniforms.sky.uClear.value; v.set(-2, 2); for (const id of S.at === 'offer' ? ['offer-h', 'offer-t'] : S.at === 'how' ? ['how-h', 'how-t'] : []) { r.selectNodeContents($(id)); const b = r.getBoundingClientRect(); v.x = Math.max(v.x, (b.right / innerWidth) * 2 - 1); v.y = Math.min(v.y, 1 - (b.bottom / innerHeight) * 2); } }

    S.update = dt => {
      if (!S.at) return; t += dt; age += dt; const on = S.at !== 'left', f = G.sceneRoot.fog; arrange(); quiet();
      if (on) {
        /* night falls on the way out */
        const n = calm() ? 1 : smooth(0.1, 2.2, t); if (n !== dark || t < 0.1) { dark = n; G.turnTo(n); } moon(n, dt); f.near = lerp(fogs.near, 170, n); f.far = lerp(fogs.far, 560, n);
        if (!near && G.cam.cam.position.z > Z0 + 14 && (calm() || t > 1.5)) { near = true; t = Math.max(t, 1.5); }
      } else { const k = smooth(0, 1.6, age); G.world.uniforms.sky.uMoonK.value = lerp(1.45, 1, k); f.near = lerp(170, fogs.near, k); f.far = lerp(560, fogs.far, k); }

      stands.forEach((s, i) => {
        const up = on && near && S.at === 'offer'; if (up && !s.up) { s.wait += dt; if (calm() || s.wait > 0.1 + i * 0.17) s.up = true; } else if (!up && s.up && (S.at === 'left' || age > 0.62 + i * 0.07 || calm())) s.up = false;
        const hit = lift(s, dt, 0.8); if (hit) { wet(s.x, s.z, s.R + 0.3); G.sfx('splash'); if (hit > 0) G.shake(0.12); } s.o.visible = s.k > 0.002; s.o.position.set(s.x, lerp(-DEEP * 0.62 - s.H, s.y, s.k), s.z);
        /* crooked until you agree */
        const want = s.on || straight() ? 1 : 0; if (want !== s.want) { s.want = want; s.hold = calm() ? 0 : i * 0.075; } if ((s.hold -= dt) <= 0) { if (s.to !== want) { if (want && s.up) G.sfx('click', 3 + i * 3); s.to = want; } }
        if (calm()) s.s = s.to || 0; else { s.sv += (((s.to || 0) - s.s) * 260 - s.sv * 15) * dt; s.s += s.sv * dt; } const l = 1 - s.s, live = calm() ? 0 : Math.sin(G.clock * 1.1 + i * 2) * 0.012 * l; s.pivot.rotation.z = s.tilt * l + live; s.pivot.rotation.x = 0.05 * l; s.pivot.position.y = s.rise + Math.abs(Math.sin(s.pivot.rotation.z)) * s.R * 0.72;
      });

      /* the keys */
      const P2 = S.at === 'how' ? push() : { x: 0, y: 0 }, far = Math.hypot(P2.x, P2.y) > 0.3; pad.up = on && near && S.at === 'how' && (calm() || age > 0.55);
      { const hit = lift(pad, dt, 0.8); if (hit) { wet(board.position.x, board.position.z + 1, 5); G.sfx('splash'); } board.visible = pad.k > 0.002; const lean = 0.98, z = set.keys || 1; board.rotation.x = lean; board.scale.setScalar(z); board.position.y = lerp(-DEEP, (KEY / 2) * Math.sin(lean) * z + set.low, pad.k); }
      const held = [P2.y > 0.38, P2.x > 0.38, P2.y < -0.38, P2.x < -0.38];
      keys.forEach((q, i) => { const d = far && held[i]; if (d !== q.down) { q.down = d; if (pad.k > 0.5) G.sfx(d ? 'press' : 'switch'); } q.k = calm() ? (d ? 1 : 0) : damp(q.k, d ? 1 : 0, d ? 34 : 14, dt); q.o.position.y = -0.52 * q.k; q.body.color.set('#FFFFFF').lerp(CS.color('#0092FF'), q.k); q.ink.color.set('#0B2A7A').lerp(CS.color('#FFFFFF'), q.k); });

      /* and you. Up goes away from the camera */
      you.up = on && near; { const hit = lift(you, dt, 0.7); if (hit) { wet(you.x, you.z, 1.6); ghost.kick(5); } }
      if (far) you.moved = true; const v = 6.4; you.vx = damp(you.vx, far ? P2.x * v : 0, 4.5, dt); you.vz = damp(you.vz, far ? -P2.y * v : 0, 4.5, dt); you.x = clamp(you.x + you.vx * dt, room.x0, room.x1); you.z = clamp(you.z + you.vz * dt, room.z0, room.z1);
      const speed = Math.hypot(you.vx, you.vz), look = far ? Math.atan2(P2.x, -P2.y) : S.at === 'offer' && age % 7 > 4.6 && near ? Math.atan2(4 - you.x, -9) * 0.8 : Math.atan2(-you.x, set.D - you.z); you.yaw = CS.dampAng(you.yaw, look, far ? 9 : 3.4, dt);
      const bob = calm() ? 0 : Math.sin(G.clock * 1.7) * 0.09; float.visible = you.k > 0.002; float.position.set(you.x, lerp(-4.6, 0.12, you.k) + bob, you.z); float.rotation.set(calm() ? 0 : Math.sin(G.clock * 1.3) * 0.035 - you.vz * -0.012, 0, calm() ? 0 : Math.cos(G.clock * 1.1) * 0.035 - you.vx * 0.012); lead.rotation.y = you.yaw;
      ghost.update(dt, { pitch: speed > 1 ? 0.16 : 0, dragX: 0, dragZ: -Math.min(0.5, speed * 0.05) }); ghost.smile[0] = far ? 1.1 : 1; ghost.smile[1] = far || S.at === 'how' ? 1.2 : 1;
      if (speed > 2.4 && !calm() && (you.wake -= dt) < 0) { you.wake = 0.09; G.fx.puff(you.x - (you.vx / speed) * 1.7, 0.08, Z0 + you.z - (you.vz / speed) * 1.7, { n: 2, v: 0.8, up: 0.9, s: 0.26, life: 0.7, c: '#DFF3FF', fall: 3 }); }

      /* gone: everything sinks while the camera sets off, then it is all put away */
      if (!on && age > 1.8) { S.at = null; root.visible = false; f.near = fogs.near; f.far = fogs.far; }
    };
    /* what the shadows are drawn for while it is on */
    S.light = w => { w.focus.set(0, 3, Z0 + 2); w.span = G.cam.tall ? 26 : 24; };
    return S;
  };
})();
