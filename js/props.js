/* Things to use: bounce pads, moving platforms, levers, buttons, gates, bridges, cannons, zip-lines, lifts, wind, belts,
   rolling and swinging hazards, races, things to carry, animals to lead home, and ambushes. All of them hang off the kit, K. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, ease, TAU } = CS;
  const P = CS.paint, V = (x, y, z) => new THREE.Vector3(x, y, z);

  CS.kitParts.push(function (K, W, G) {
    const pal = K.pal, root = W.root, M = W.mat, part = K.part, hard = K.hard;
    const grav = () => CS.MOVE.gravity * W.gravity, on = o => !o.when || o.when();
    const spare = CS.matrix(0, -900, 0, 0, 0, 0, 0.0001);
    /* is the player touching something at (x, y, z), r across and h tall? */
    const touch = (K.touch = (x, y, z, r, h) => { const p = G.player.pos; return G.playing() && G.player.sink <= 0 && Math.hypot(p.x - x, p.z - z) < r + 0.55 && p.y < y + h && p.y + 1.6 > y; });
    /* knocks the player away from (x, z) */
    const knock = (K.knock = (x, z, o) => { const p = G.player.pos, dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 1; G.player.bump(dx / l, dz / l, o); });

    /* ---------- something to walk up to and press E for ----------
       { x, y, z, r, top: how high the label floats, verb: one word for the touch button, label: text or function, ready(), act() } */
    const use = (K.use = o => {
      const u = Object.assign({ r: 2.7, top: 3.2, verb: 'Use', ready: () => true }, o); if (u.y === undefined) u.y = K.y(u.x, u.z);
      if (typeof u.label !== 'function') { const t = u.label; u.label = () => t; } W.uses.push(u); return u;
    });

    /* ---------- a see-through column, for lifts, beams and markers: { x, z, r, y0, y1, color, a, speed } ---------- */
    K.column = o => {
      /* two sheets of noise climb it at different speeds, a third bends them, and the column itself bulges as they pass */
      const m = new THREE.Mesh(new THREE.CylinderGeometry(o.r * (o.flare || 1), o.r, 1, 40, 10, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
        uniforms: CS.depthUni({ uC: { value: CS.color(o.color || '#FFFFFF').clone() }, uA: { value: o.a === undefined ? 0.6 : o.a }, uS: { value: o.speed === undefined ? 1 : o.speed } }), transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `varying vec2 vUv; varying vec3 vN, vV; varying float vZ, vH; uniform float uTime, uS; uniform sampler2D uNoise;
          void main(){ vUv = uv; vH = length(modelMatrix[1].xyz); vec3 p = position; p.xz *= 1. + (texture2D(uNoise, vec2(uv.x, uv.y * vH * .05 - uTime * uS * .12)).r - .5) * .55 * smoothstep(0., .2, uv.y);
            vec4 m = modelViewMatrix * vec4(p, 1.); vV = -m.xyz; vZ = -m.z; vN = normalMatrix * normal; gl_Position = projectionMatrix * m; }`,
        fragmentShader: `varying vec2 vUv; varying vec3 vN, vV; varying float vZ, vH; uniform float uTime, uA, uS; uniform vec3 uC; uniform sampler2D uNoise; ${CS.GL.depth}
          void main(){ float f = abs(dot(normalize(vN), normalize(vV))), y = vUv.y * vH * .055, t = uTime * uS;
            vec2 w = (texture2D(uNoise, vec2(vUv.x * 2., y * 1.4 - t * .1)).rg - .5) * .34;
            float a = texture2D(uNoise, vec2(vUv.x * 2. + w.x, y - t * .2 + w.y)).r, b = texture2D(uNoise, vec2(vUv.x * 3. - w.y, y * 2.1 - t * .36)).g;
            gl_FragColor = vec4(uC, (.10 + .62 * smoothstep(.36, .7, a * .72 + (1. - b) * .28)) * pow(clamp(1. - vUv.y, 0., 1.), .7) * smoothstep(0., .06, vUv.y) * smoothstep(0., .55, f) * uA * mix(.2, 1., csSoft(vZ, 1.1)));
            #include <colorspace_fragment>
          }` }));
      m.position.set(o.x, o.y0, o.z); m.scale.y = o.y1 - o.y0; m.renderOrder = 8; root.add(m); return m;
    };
    /* bits that rise and vanish: { x, z, r, y0, y1, n, size, color, speed, clear: see-through, geo } */
    K.motes = o => {
      o = Object.assign({ n: 14, size: 0.3, color: '#FFFFFF', speed: 0.35 }, o);
      const g = o.geo || P(new THREE.IcosahedronGeometry(1, 2), '#FFFFFF'), im = new THREE.InstancedMesh(g, o.clear ? new THREE.MeshPhongMaterial({ color: o.color, transparent: true, opacity: 0.42, shininess: 90, specular: '#FFFFFF', depthWrite: false }) : CS.mat({ color: o.color, emissive: o.color, emissiveIntensity: 0.16 }), o.n);
      im.frustumCulled = false; root.add(im); const bits = Array.from({ length: o.n }, (_, i) => ({ k: i / o.n, a: i * 2.4, d: Math.sqrt((i * 0.618) % 1), s: 0.6 + ((i * 0.37) % 1) * 0.8 })), h = { mesh: im, amount: 1 };
      part((dt, t) => {
        im.visible = h.amount > 0.02 && K.away(o.x, o.z) < 95; if (!im.visible) return;
        bits.forEach((b, i) => { b.k = (b.k + dt * o.speed * (0.8 + b.s * 0.3)) % 1; const e = Math.min(1, Math.sin(b.k * Math.PI) * 2.6) * h.amount, a = b.a + t * 0.5; im.setMatrixAt(i, CS.matrix(o.x + Math.cos(a) * b.d * o.r, lerp(o.y0, o.y1, b.k), o.z + Math.sin(a) * b.d * o.r, 0, 0, 0, Math.max(0.0001, b.s * o.size * e))); }); im.instanceMatrix.needsUpdate = true;
      });
      return h;
    };

    /* ================= platforms that do something ================= */
    const collider = (o, extra) => hard(Object.assign(o.r ? { type: 'cyl', x: o.x, z: o.z, r: o.r, y0: o.top - o.h, y1: o.top } : { type: 'box', x: o.x, z: o.z, hx: o.w / 2, hz: o.d / 2, yaw: o.yaw || 0, y0: o.top - o.h, y1: o.top }, { thin: true, slip: o.slip, slow: o.slow }, extra));

    /* a bounce pad: { x, z, top, r, h, up: metres it throws you, color, geo: with its base at y = 0 } */
    K.bouncer = o => {
      o = Object.assign({ r: 1.5, h: 0.9, up: 7, color: pal.c }, o); if (o.top === undefined) o.top = K.y(o.x, o.z) + o.h;
      const m = K.mesh(o.geo || CS.tone(CS.spin([[o.r * 0.84, 0], [o.r, o.h * 0.35], [o.r * 0.97, o.h * 0.72], [o.r * 0.7, o.h * 0.96], [0.02, o.h]], 30), CS.shade(o.color, -0.22), CS.shade(o.color, 0.18)), o.x, o.top - o.h, o.z);
      let k = 0, t = 0; const c = hard({ type: 'cyl', x: o.x, z: o.z, r: o.r, y0: o.top - o.h, y1: o.top, oneWay: o.oneWay, thin: true, bounce: Math.sqrt(2 * grav() * o.up), land() { k = 1; t = 0; G.sfx('boing'); if (o.act) o.act(); } });
      part(dt => { if (k < 0.01) return; t += dt; k = damp(k, 0, 4.5, dt); const s = Math.cos(t * 21) * k; m.scale.set(1 + s * 0.18, 1 - s * 0.42, 1 + s * 0.18); });
      return { c, mesh: m };
    };

    /* a platform that travels: { path: [[x, top, z], ...], w, d (or r), h, yaw, time: seconds a leg, rest: pause at each end, phase, loop, when(), geo, color } */
    K.mover = o => {
      o = Object.assign({ w: 3.4, d: 3.4, h: 0.6, time: 3, rest: 0.8, phase: 0, yaw: 0 }, o); const p = o.path, n = p.length, legs = o.loop ? n : (n - 1) * 2, one = o.time + o.rest;
      o.x = p[0][0]; o.top = p[0][1]; o.z = p[0][2]; const m = K.mesh(K.plate(o), o.x, o.top, o.z, o.yaw), c = collider(o, { move: { x: 0, z: 0 } }), h = { c, mesh: m, t: o.phase * one * legs, o, leg: 0 };
      const at = i => (o.loop ? p[i % n] : p[i < n ? i : 2 * (n - 1) - i]);
      h.set = () => {
        const u = (h.t / one) % legs, i = Math.floor(u), k = ease.inOut(clamp(((u - i) * one) / o.time)), a = at(i), b = at((i + 1) % legs), x = lerp(a[0], b[0], k), y = lerp(a[1], b[1], k), z = lerp(a[2], b[2], k);
        c.move.x = x - c.x; c.move.z = z - c.z; c.x = x; c.z = z; c.y1 = y; c.y0 = y - o.h; m.position.set(x, y, z); h.leg = i;
      };
      h.set(); c.move.x = c.move.z = 0;
      part(dt => { if (on(o)) { h.t += dt; h.set(); } else c.move.x = c.move.z = 0; }); return h;
    };
    /* platforms on a big wheel: { x, y: middle, z, r, n, yaw, speed: turns a minute, w, d, h, geo: one platform, when() } */
    K.wheel = o => {
      o = Object.assign({ n: 6, yaw: 0, speed: 3, w: 2.6, d: 2.6, h: 0.45 }, o); let a = 0; const s = Math.sin(o.yaw), c0 = Math.cos(o.yaw);
      const list = Array.from({ length: o.n }, (_, i) => { const q = Object.assign({}, o, { x: o.x, top: o.y, r: undefined }); return { m: K.mesh(K.plate(q), 0, 0, 0, o.yaw), c: collider(q, { move: { x: 0, z: 0 } }), a: (i / o.n) * TAU }; });
      const h = { list, set(first) { for (const q of list) { const b = q.a + a, x = o.x + s * Math.cos(b) * o.r, y = o.y + Math.sin(b) * o.r, z = o.z + c0 * Math.cos(b) * o.r; q.c.move.x = first ? 0 : x - q.c.x; q.c.move.z = first ? 0 : z - q.c.z; q.c.x = x; q.c.z = z; q.c.y1 = y; q.c.y0 = y - o.h; q.m.position.set(x, y, z); } }, get angle() { return a; } };
      h.set(true); part(dt => { if (on(o)) a += (o.speed / 60) * TAU * dt; h.set(!on(o)); }); return h;
    };
    /* a disc that turns with you on it: { x, z, top, r, h, speed: radians a second, geo, color, when() } */
    K.spinner = o => {
      o = Object.assign({ r: 3.4, h: 0.6, speed: 0.8 }, o); const m = K.mesh(K.plate(o), o.x, o.top, o.z), c = collider(o, { spin: 0 });
      part(dt => { c.spin = on(o) ? o.speed * dt : 0; m.rotation.y += c.spin; }); return { c, mesh: m, o };
    };
    /* shakes when you land on it, falls, and comes back: { x, z, top, w, d (or r), h, yaw, hold: seconds before it falls, back, geo, color } */
    K.crumble = o => {
      o = Object.assign({ w: 3, d: 3, h: 0.5, hold: 0.75, back: 2.6, yaw: 0 }, o); const m = K.mesh(K.plate(o), o.x, o.top, o.z, o.yaw); let s = 0, t = 0, v = 0;
      const c = collider(o, { brief: true, land() { if (s === 0) { s = 1; t = 0; K.sfx('crumble', o.x, o.z); } } });
      part((dt, now) => {
        if (s === 0) return; t += dt;
        if (s === 1) { m.position.x = o.x + Math.sin(now * 55) * 0.05; m.position.y = o.top - 0.06 * Math.min(1, t * 6); if (t > o.hold) { s = 2; t = v = 0; c.on = false; } }
        else if (s === 2) { v += 26 * dt; m.position.y -= v * dt; m.rotation.z += dt * 0.7; const k = smooth(0.7, 0.35, t); m.scale.setScalar(Math.max(0.001, k)); m.visible = k > 0.01; if (t > o.back) { s = 3; t = 0; m.position.set(o.x, o.top, o.z); m.rotation.z = 0; m.visible = true; } }
        else { const k = clamp(t / 0.35); m.scale.setScalar(Math.max(0.001, ease.out(k))); if (k >= 1) { s = 0; c.on = true; } }
      });
      return { c, mesh: m };
    };
    /* comes and goes in a steady rhythm, flickering before it leaves: { x, z, top, w, d (or r), h, show, hide, phase: 0 to 1, geo, color } */
    K.blink = o => {
      o = Object.assign({ w: 3, d: 3, h: 0.5, show: 2.4, hide: 1.5, phase: 0, yaw: 0 }, o); const m = K.mesh(K.plate(o), o.x, o.top, o.z, o.yaw), c = collider(o, { brief: true }), all = o.show + o.hide;
      part((dt, now) => { const u = (now + o.phase * all) % all, up = u < o.show; c.on = up; const k = up ? smooth(0, 0.2, u) : smooth(o.show + 0.22, o.show, u); m.visible = k > 0.02 && !(up && u > o.show - 0.7 && Math.sin(u * 30) > 0.5); m.scale.setScalar(Math.max(0.001, k)); });
      return { c, mesh: m };
    };
    /* a moving belt. It runs the way yaw points: { x, z, top, w, len, yaw, speed, color, slat, when() } */
    K.belt = o => {
      o = Object.assign({ w: 3, len: 10, h: 0.6, yaw: 0, speed: 4, color: pal.d, slat: pal.c }, o); const s = Math.sin(o.yaw), c0 = Math.cos(o.yaw), n = Math.max(3, Math.round(o.len / 0.95));
      K.deco(CS.tone(CS.roundBox(o.w + 0.5, o.h, o.len + 0.6, 0.26).translate(0, -o.h / 2 - 0.06, 0), CS.shade(o.color, -0.2), o.color), o.x, o.top, o.z, o.yaw);
      const im = new THREE.InstancedMesh(P(CS.roundBox(o.w, 0.12, 0.62, 0.05), o.slat), M, n); im.frustumCulled = false; im.receiveShadow = true; root.add(im); let k = 0;
      const c = collider({ x: o.x, z: o.z, w: o.w, d: o.len, h: o.h, top: o.top, yaw: o.yaw }, { belt: { x: s * o.speed, z: c0 * o.speed } }), h = { c, o, set(v) { o.speed = v; c.belt.x = s * v; c.belt.z = c0 * v; } };
      const lay = () => { for (let i = 0; i < n; i++) { let u = ((i + k) / n) % 1; if (u < 0) u += 1; const d = (u - 0.5) * o.len, e = Math.min(1, Math.min(u, 1 - u) * n * 0.9); im.setMatrixAt(i, CS.matrix(o.x + s * d, o.top - 0.05, o.z + c0 * d, 0, o.yaw, 0, 1, 1, Math.max(0.01, e))); } im.instanceMatrix.needsUpdate = true; };
      lay(); part(dt => { const go = on(o); c.belt.x = go ? s * o.speed : 0; c.belt.z = go ? c0 * o.speed : 0; if (!go || K.away(o.x, o.z) > 80) return; k += (o.speed * dt * n) / o.len; lay(); }); return h;
    };

    /* ================= switches, and what they work ================= */
    /* { x, z, y, yaw, label, verb, act(isOn), once: true, color, ready() } */
    K.lever = o => {
      o = Object.assign({ yaw: 0, label: 'Pull the lever', verb: 'Pull', once: true, color: pal.c }, o); if (o.y === undefined) o.y = K.y(o.x, o.z);
      K.deco(CS.tone(CS.roundBox(1.25, 0.7, 0.9, 0.22).translate(0, 0.3, 0), CS.shade(pal.d, -0.1), pal.d), o.x, o.y, o.z, o.yaw); hard({ type: 'cyl', x: o.x, z: o.z, r: 0.7, y0: o.y - 1, y1: o.y + 0.65, thin: true });
      const g = K.group(o.x, o.y + 0.55, o.z, o.yaw), s = CS.mesh(CS.merge([P(CS.spin([[0.09, 0], [0.075, 1.35]], 9), '#FFFFFF'), P(new THREE.IcosahedronGeometry(0.27, 2).translate(0, 1.45, 0), o.color)]), M); g.add(s); let k = -1, to = -1, done = false; s.rotation.z = 0.62;
      const h = { on: false, set(v, now) { h.on = v; to = v ? 1 : -1; if (now) k = to; }, u: use({ x: o.x, y: o.y, z: o.z, top: 3, verb: o.verb, label: o.label, ready: () => !(o.once && done) && (!o.ready || o.ready()), act() { done = true; h.set(!h.on); G.sfx('switch'); G.player.ghost.kick(-2); o.act(h.on); } }), finish() { done = true; h.set(true, true); } };
      part(dt => { k = damp(k, to, 13, dt); s.rotation.z = -k * 0.62; }); return h;
    };
    /* a round button in the floor. Stand on it, or with slam: true, slam it.
       { x, z, y, r, h, color, slam, once: true, back: seconds until it pops up again, act(), ready() } */
    K.button = o => {
      o = Object.assign({ r: 1.15, h: 0.2, color: pal.c, once: true, back: 0 }, o); if (o.y === undefined) o.y = K.y(o.x, o.z);
      K.deco(CS.tone(CS.spin([[o.r + 0.42, -0.3], [o.r + 0.42, 0.1], [o.r + 0.26, 0.2], [o.r + 0.06, 0.2]], 30), CS.shade(pal.d, -0.1), pal.d), o.x, o.y, o.z);
      const m = K.mesh(CS.tone(CS.spin([[o.r, -0.2], [o.r, o.h * 0.8], [o.r * 0.9, o.h], [0.02, o.h]], 30), CS.shade(o.color, -0.2), o.color), o.x, o.y + 0.12, o.z); let k = 0, t = 0;
      const h = { down: false, press(now) { if (h.down) return; h.down = true; t = o.back; if (now) { k = 1; return; } G.sfx('press'); G.shake(0.12); if (o.act) o.act(); }, reset() { h.down = false; }, c: null }, ready = () => !o.ready || o.ready();
      h.c = hard({ type: 'cyl', x: o.x, z: o.z, r: o.r, y0: o.y - 0.4, y1: o.y + 0.12 + o.h, thin: true, slam() { if (ready()) h.press(); }, land(s) { if (!o.slam && !s && ready()) h.press(); else if (o.slam && !s && !h.down) G.tip('slam', G.ui.touch ? 'This one needs a slam. Jump, then tap Slam.' : 'This one needs a slam. Jump, then press E in the air.'); } });
      part(dt => { if (!o.slam && !h.down && G.player.on === h.c && G.player.grounded && ready()) h.press(); if (h.down && o.back > 0 && !(G.player.on === h.c)) { t -= dt; if (t <= 0) h.reset(); } k = damp(k, h.down ? 1 : 0, 16, dt); m.position.y = o.y + 0.12 - k * o.h * 0.8; h.c.y1 = o.y + 0.12 + o.h - k * o.h * 0.8; });
      return h;
    };
    /* a slab in the way that sinks into the ground (or lifts, with up: true): { x, z, y, w, h, d, yaw, geo: base at y = 0, color }. open(now), close(now) */
    K.gate = o => {
      o = Object.assign({ w: 4, h: 4, d: 0.7, yaw: 0, color: pal.c }, o); if (o.y === undefined) o.y = K.y(o.x, o.z);
      const m = K.mesh(o.geo || CS.tone(CS.roundBox(o.w, o.h, o.d, 0.24).translate(0, o.h / 2, 0), CS.shade(o.color, -0.25), o.color), o.x, o.y, o.z, o.yaw), c = hard({ type: 'box', x: o.x, z: o.z, hx: o.w / 2, hz: o.d / 2, yaw: o.yaw, y0: o.y - 0.5, y1: o.y + o.h }); let k = 0, to = 0;
      const h = { c, mesh: m, isOpen: false, open(now) { if (h.isOpen) return; h.isOpen = true; to = 1; if (now) k = 1; else { K.sfx('gate', o.x, o.z); G.shake(0.2 * K.near(o.x, o.z, 30)); } }, close(now) { h.isOpen = false; to = 0; if (now) k = 0; else K.sfx('gate', o.x, o.z); } };
      part(dt => { if (k === to && c.on === k < 0.6) return; k = Math.abs(to - k) < 0.004 ? to : damp(k, to, 3.4, dt); m.position.y = o.y + (o.up ? 1 : -1) * (o.h + 0.3) * k; m.visible = k < 0.995; c.on = k < 0.6; }); return h;
    };
    /* planks that pop up one by one from a to b, both [x, y, z] on the surface: { a, b, w, n, color, geo: one plank with its top at y = 0 }. open(now) */
    K.bridge = o => {
      o = Object.assign({ w: 3, color: pal.a }, o); const [ax, ay, az] = o.a, [bx, by, bz] = o.b, len = Math.hypot(bx - ax, bz - az), n = o.n || Math.max(3, Math.round(len / 1.25)), yaw = Math.atan2(bx - ax, bz - az), im = new THREE.InstancedMesh(o.geo || CS.tone(CS.roundBox(o.w, 0.4, (len / n) * 0.9, 0.12).translate(0, -0.2, 0), CS.shade(o.color, -0.2), o.color), M, n);
      im.frustumCulled = false; im.castShadow = im.receiveShadow = true; root.add(im); for (let i = 0; i < n; i++) im.setMatrixAt(i, spare); let t = -1, heard = 0;
      const c = K.slope({ a: o.a, b: o.b, w: o.w, geo: null, thin: true, deep: 0.9, slip: o.slip }); c.on = false;
      const h = { c, isOpen: false, open(now) { if (h.isOpen) return; h.isOpen = true; t = now ? 99 : 0; c.on = !!now; } };
      part(dt => { if (t < 0 || t === 100) return; t += dt; for (let i = 0; i < n; i++) { const k = clamp((t - i * 0.085) / 0.4), u = (i + 0.5) / n; if (k > 0 && i >= heard && t < 90) { heard = i + 1; K.sfx('plank', ax, az, i); } im.setMatrixAt(i, k <= 0 ? spare : CS.matrix(lerp(ax, bx, u), lerp(ay, by, u) - 3 * Math.pow(1 - k, 3), lerp(az, bz, u), 0, yaw, 0, ease.settle(k))); } im.instanceMatrix.needsUpdate = true; if (t > n * 0.085) c.on = true; if (t > n * 0.085 + 0.5) t = 100; }); return h;
    };
    /* bars round something: { x, y, z, r, h, color }. open(now). Pass locked: () => !cage.isOpen to the aligner inside */
    K.cage = o => {
      o = Object.assign({ r: 2, h: 3.6, color: pal.d }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); const g = [], n = Math.round(o.r * 6);
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.push(P(CS.spin([[0.09, 0], [0.09, o.h]], 8).translate(Math.cos(a) * o.r, 0, Math.sin(a) * o.r), o.color)); }
      for (const y of [0.25, o.h - 0.05]) g.push(P(new THREE.TorusGeometry(o.r, 0.13, 8, 40).rotateX(Math.PI / 2).translate(0, y, 0), o.color));
      const m = K.mesh(CS.merge(g), o.x, o.y, o.z), c = hard({ type: 'ring', x: o.x, z: o.z, r0: o.r - 0.15, r1: o.r + 0.15, y0: o.y - 1, y1: o.y + o.h, thin: true }); let k = 0, to = 0;
      const h = { isOpen: false, c, mesh: m, open(now) { if (h.isOpen) return; h.isOpen = true; to = 1; c.on = false; if (now) k = 1; else K.sfx('unlock', o.x, o.z); } };
      part(dt => { if (k === to) return; k = to - k < 0.004 ? to : damp(k, to, 3, dt); m.position.y = o.y - (o.h + 0.4) * k; m.visible = k < 0.99; }); return h;
    };

    /* ================= ways to travel ================= */
    /* anything that throws you somewhere. It draws nothing itself: { x, z, y, hold: [x, y, z] where you sit, from: [x, y, z] where you leave it, to: [x, y, z] where you land, time: seconds in the air,
       wait: seconds of wind-up, r, label, verb, seen: true if you can be seen sitting in it, pose(k, kick, hold): k runs 0 to 1 during the wind-up, kick 1 to 0 after the throw, hold is where you sit and may be moved, ready(), sound } */
    K.launcher = o => {
      o = Object.assign({ label: 'Climb in', verb: 'Climb in', time: 1.8, wait: 0.75, r: 3.3, top: 4.3, sound: 'cannon', pose() {} }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); const hold = V(...(o.hold || [o.x, o.y + 1.2, o.z])), rest = hold.clone(), from = o.from || [hold.x, hold.y + 1.6, hold.z]; hold.seen = !!o.seen; let t = -1, kick = 0;
      use({ x: o.x, y: o.y, z: o.z, r: o.r, top: o.top, verb: o.verb, label: o.label, ready: () => t < 0 && G.player.fly <= 0 && (!o.ready || o.ready()), act() { t = 0; hold.copy(rest); G.player.hold = hold; G.player.grounded = false; G.player.on = null; G.sfx('climb'); } });
      part(dt => {
        kick = damp(kick, 0, 5, dt); if (t < 0) { o.pose(0, kick, hold); return; } t += dt; o.pose(clamp(t / o.wait), 0, hold);
        if (t > o.wait) { t = -1; kick = 1; const P0 = G.player; P0.hold = null; P0.pos.set(...from); P0.fling(V(...o.to), o.time); G.sfx(o.sound); G.shake(0.45); G.fx.puff(P0.pos.x, P0.pos.y, P0.pos.z, { n: 16, v: 4, up: 3, s: 0.4, life: 0.7 }); }
      });
      return { hold };
    };
    /* climb in and get fired: { x, z, y, to: [x, y, z], time: seconds in the air, label, color, ready() } */
    K.cannon = o => {
      o = Object.assign({ color: pal.c }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); const yaw = Math.atan2(o.to[0] - o.x, o.to[2] - o.z);
      K.deco(CS.tone(CS.spin([[1.9, -0.4], [1.9, 0.2], [1.55, 0.45], [1.3, 0.5]], 32), CS.shade(pal.d, -0.1), pal.d), o.x, o.y, o.z);
      const g = K.group(o.x, o.y + 1.15, o.z, yaw), b = CS.mesh(CS.merge([CS.tone(CS.spin([[0.02, -1.15], [0.8, -0.95], [1.12, -0.35], [1.12, 0.5], [0.98, 2.1], [1.14, 2.2], [1.14, 2.55], [0.9, 2.6], [0.84, 2.2], [0.84, 0.4]], 30), CS.shade(o.color, -0.2), o.color), P(CS.spin([[1.145, 2.22], [1.16, 2.38], [1.145, 2.53]], 30), '#FFFFFF')]), M); g.add(b); b.rotation.x = 0.72;
      hard({ type: 'cyl', x: o.x, z: o.z, r: 1.25, y0: o.y - 1, y1: o.y + 2.1, thin: true });
      K.launcher(Object.assign({}, o, { from: [o.x + Math.sin(yaw) * 1.7, o.y + 2.9, o.z + Math.cos(yaw) * 1.7], pose(k, kick) { b.position.set(k ? Math.sin(k * 52) * 0.03 : 0, 0, -kick * 0.7 * Math.cos(0.72)); b.scale.set(1 + kick * 0.1, 1 - kick * 0.16, 1 + kick * 0.1); } }));
      return { group: g };
    };
    /* a see-through pipe to slide through: { path: [[x, y, z], ...] down the middle of it, r, speed, label, both: works both ways, auto: goes in when you walk into the end, color, ring, out: [x, y, z] the speed you leave with, when() } */
    K.pipe = o => {
      o = Object.assign({ r: 1.3, speed: 19, label: 'Slide in', verb: 'Slide', color: '#CFEBFF', ring: pal.c }, o); const curve = new THREE.CatmullRomCurve3(o.path.map(q => V(...q)), false, 'centripetal'), len = curve.getLength(), n = Math.max(24, Math.round(len / 1.1)), last = V(0, 0, 0);
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, n, o.r, 22), new THREE.MeshPhongMaterial({ color: o.color, transparent: true, opacity: 0.3, shininess: 80, specular: '#FFFFFF', side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 6; root.add(m);
      const g = new THREE.TorusGeometry(o.r + 0.03, 0.14, 10, 34), rings = Math.max(2, Math.round(len / 6)), z = V(0, 0, 1), turn = new THREE.Quaternion(), p = V(0, 0, 0);
      for (let i = 0; i <= rings; i++) { const k = i / rings; curve.getPointAt(k, p); turn.setFromUnitVectors(z, curve.getTangentAt(k)); K.deco(P(g.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(turn)), i === 0 || i === rings ? o.ring : '#FFFFFF'), p.x, p.y, p.z); }
      const ride = back => { const e = curve.getTangentAt(back ? 0 : 1).multiplyScalar(back ? -9 : 9), v = !back && o.out ? V(...o.out) : V(e.x, Math.max(4, e.y), e.z); G.player.ride({ at: (k, out) => curve.getPointAt(clamp(back ? 1 - k : k), out), len, speed: o.speed, hang: 0.95, stay: true, out: v, sound: 'whoosh' }); };
      const mouth = back => { const e = curve.getPointAt(back ? 1 : 0, V(0, 0, 0)), y = e.y - o.r; let wait = 0; if (!o.auto) return use({ x: e.x, y, z: e.z, r: o.r + 1.5, top: o.r * 2 + 1.2, verb: o.verb, label: o.label, ready: () => !G.player.zip && on(o), act: () => ride(back) }); part(dt => { wait -= dt; if (G.player.zip) wait = 1.2; if (wait <= 0 && on(o) && touch(e.x, y, e.z, o.r * 0.6, o.r * 2)) { wait = 1.2; ride(back); } }); };
      mouth(false); if (o.both) mouth(true); return { curve, len, mesh: m, last };
    };

    /* ================= water that comes and goes ================= */
    /* changes how high the water stands: { liquid: what K.liquid gave you, levels: [y, ...], at: which one to start with, speed: metres a second, change(y): called as it moves, done(i) }. to(i, now). Falling in, floats and foes all go by the new level */
    K.tide = o => {
      o = Object.assign({ at: 0, speed: 2.4 }, o); const h = { i: o.at, y: o.levels[o.at], moving: false, to(i, now) { h.i = i; if (now) { h.y = o.levels[i]; h.moving = false; put(); } else if (Math.abs(h.y - o.levels[i]) > 0.01) { h.moving = true; G.sfx('pour'); } } }, put = () => { W.sea = h.y; o.liquid.set(h.y); if (o.change) o.change(h.y); }; put();
      part(dt => { if (!h.moving) return; const d = o.levels[h.i] - h.y, s = Math.min(Math.abs(d), o.speed * dt); h.y += Math.sign(d) * s; if (Math.abs(d) - s < 1e-3) { h.y = o.levels[h.i]; h.moving = false; } put(); if (!h.moving && o.done) o.done(h.i); }); return h;
    };
    /* something that floats, and goes up and down with the water: { x, z, r (or w, d), h, over: how far its top is out of the water, yaw, geo: its surface at y = 0, path: [[x, z], ...] to sail along, time: seconds a leg, rest, loop, phase, when(), color } */
    K.float = o => {
      o = Object.assign({ w: 3.4, d: 3.4, h: 0.6, over: 0.35, yaw: 0, time: 4, rest: 1, phase: 0 }, o); const p = o.path || [[o.x, o.z]], n = p.length, legs = n < 2 ? 1 : o.loop ? n : (n - 1) * 2, one = o.time + o.rest, spot = i => p[o.loop || i < n ? i % n : 2 * (n - 1) - i]; o.x = p[0][0]; o.z = p[0][1]; o.top = W.sea + o.over;
      const m = K.mesh(K.plate(o), o.x, o.top, o.z, o.yaw), c = collider(o, { move: { x: 0, z: 0 } }), h = { c, mesh: m, t: o.phase * one * legs }; let press = 0;
      part((dt, now) => {
        let x = o.x, z = o.z; if (n > 1) { if (on(o)) h.t += dt; const u = (h.t / one) % legs, i = Math.floor(u), k = ease.inOut(clamp(((u - i) * one) / o.time)), a = spot(i), b = spot((i + 1) % legs); x = lerp(a[0], b[0], k); z = lerp(a[1], b[1], k); }
        press = damp(press, G.player.on === c && G.player.grounded ? 1 : 0, 6, dt); const top = Math.max(W.sea + o.over + Math.sin(now * 1.3 + o.x) * 0.05 - press * 0.12, K.y(x, z) + o.h);
        c.move.x = x - c.x; c.move.z = z - c.z; c.x = x; c.z = z; c.y1 = top; c.y0 = top - o.h; m.position.set(x, top, z); m.rotation.set(Math.sin(now * 1.1 + o.z) * 0.02, o.yaw, Math.sin(now * 0.9 + o.x) * 0.02);
      });
      return h;
    };
    /* a line to ride. a and b are the ends of the line, [x, y, z], about 3 above where you stand: { a, b, sag, label, color, both: rides back too, speed } */
    K.zip = o => {
      o = Object.assign({ sag: 2, label: 'Ride the line', verb: 'Ride', color: '#FFFFFF' }, o); const a = V(...o.a), b = V(...o.b), len = a.distanceTo(b) * 1.02, at = (k, out) => { out.lerpVectors(a, b, k); out.y -= Math.sin(k * Math.PI) * o.sag; return out; };
      const pts = Array.from({ length: 25 }, (_, i) => at(i / 24, V(0, 0, 0))); K.deco(P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.06, 6), o.color), 0, 0, 0);
      for (const e of [a, b]) { const y = CS.col.floor(e.x, e.z, e.y).y; K.deco(CS.tone(CS.spin([[0.34, -0.2], [0.34, 0.2], [0.16, 0.4], [0.13, e.y - y]], 10), pal.d, pal.c), e.x, y, e.z); K.deco(P(new THREE.IcosahedronGeometry(0.26, 2), pal.c), e.x, e.y, e.z); K.post(e.x, e.z, 0.3, e.y - y, y); }
      const line = (from, to, get) => use({ x: from.x, y: CS.col.floor(from.x, from.z, from.y).y, z: from.z, r: 2.8, top: 3.9, verb: o.verb, label: o.label, ready: () => !G.player.zip, act: () => G.player.ride({ at: get, len, speed: o.speed, a: from, b: to }) });
      line(a, b, at); if (o.both) line(b, a, (k, out) => at(1 - k, out)); return { at, len };
    };
    /* a column that carries you up: { x, z, r, y0, y1, v, color, cycle: [on, off] for a geyser, phase, when(), kind: 'steam', 'bubbles' or 'wind', soon: seconds of warning } */
    K.lift = o => {
      o = Object.assign({ r: 1.7, v: 9.5, color: '#FFFFFF', kind: 'wind', phase: 0 }, o); if (o.y0 === undefined) o.y0 = K.y(o.x, o.z) - 0.5; const all = o.cycle ? o.cycle[0] + o.cycle[1] : 1;
      const high = o.y1 - o.y0, puffs = o.kind === 'steam' && K.steam({ x: o.x, y: Math.max(o.y0, K.y(o.x, o.z), W.sea) + 0.2, z: o.z, n: 20, r: o.r * 0.5, life: 2.2, size: [o.r * 0.7, o.r * 1.9], v: [0, high * 0.42, 0], fan: 0.5, color: [CS.shade(o.color, 0.5), '#FFFFFF'], a: 0.5, k: 0, fade: [0.08, 0.35] });
      const L = { on: false, x: o.x, z: o.z, r: o.r, y0: o.y0, y1: o.y1, v: o.v, k: 0 }, col = K.column({ x: o.x, z: o.z, r: o.r, y0: o.y0, y1: o.y1 + 1, color: o.color, a: 0, flare: 1.25, speed: 2 }), mo = o.kind === 'steam' ? { set amount(v) { puffs.k = v; } } : K.motes({ x: o.x, z: o.z, r: o.r * 0.9, y0: o.y0, y1: o.y1, n: o.kind === 'wind' ? 8 : 18, size: o.kind === 'bubbles' ? 0.34 : 0.3, color: o.color, speed: 0.55, clear: o.kind === 'bubbles' }); W.lifts.push(L); let was = false;
      part((dt, t) => { const u = o.cycle ? (t + o.phase * all) % all : 0, go = on(o) && (!o.cycle || u < o.cycle[0]); L.on = go; if (go && !was && o.cycle) K.sfx('steam', o.x, o.z); was = go; L.k = damp(L.k, go ? 1 : 0, go ? 7 : 4, dt); col.material.uniforms.uA.value = L.k * 0.9; col.visible = L.k > 0.02; col.scale.y = (o.y1 + 1 - o.y0) * Math.max(0.05, L.k); mo.amount = L.k > 0.05 ? L.k : on(o) && o.cycle && u > all - 0.8 ? 0.25 : 0; }); return L;
    };
    /* a patch of moving air: { x, z, w, len, yaw: the way it blows, y0, y1, force, up, color, when() } */
    K.wind = o => {
      o = Object.assign({ w: 5, len: 12, yaw: 0, y0: 0, y1: 6, force: 26, up: 0, color: '#FFFFFF' }, o); const s = Math.sin(o.yaw), c = Math.cos(o.yaw), n = 14, z = { x: o.x, z: o.z, hx: o.w / 2, hz: o.len / 2, yaw: o.yaw, y0: o.y0 - 0.5, y1: o.y1, on: true, push: { x: s * o.force, y: o.up, z: c * o.force } }; W.zones.push(z);
      const im = new THREE.InstancedMesh(CS.roundBox(0.09, 0.09, 1.9, 0.04, 1), new THREE.MeshBasicMaterial({ color: o.color, transparent: true, opacity: 0.6 }), n); im.frustumCulled = false; root.add(im); const bits = Array.from({ length: n }, (_, i) => ({ k: (i * 0.37) % 1, u: (i * 0.618) % 1, h: (i * 0.29) % 1 }));
      part(dt => { z.on = on(o); im.visible = z.on && K.away(o.x, o.z) < 70; if (!im.visible) return; bits.forEach((b, i) => { b.k = (b.k + (dt * 11) / o.len) % 1; const d = (b.k - 0.5) * o.len, e = (b.u - 0.5) * o.w * 0.9; im.setMatrixAt(i, CS.matrix(o.x + s * d + c * e, lerp(o.y0 + 0.4, o.y1, b.h) + (o.up ? b.k * 2 : 0), o.z + c * d - s * e, 0, o.yaw, 0, Math.min(1, Math.sin(b.k * Math.PI) * 2))); }); im.instanceMatrix.needsUpdate = true; }); return z;
    };
    /* arrows on the floor that send you off fast: { x, z, y, yaw, color, time } */
    K.boost = o => {
      o = Object.assign({ yaw: 0, color: pal.c, time: 1.5 }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); const s = new THREE.Shape([[-1.2, -0.5], [0, 0.5], [1.2, -0.5], [1.2, 0.1], [0, 1.1], [-1.2, 0.1]].map(q => new THREE.Vector2(...q))), g = [0, 1, 2].map(i => P(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.12, -1.3 + i * 1.05), o.color, 0.5));
      K.deco(CS.tone(CS.roundBox(3.2, 0.3, 4.4, 0.14), pal.d, pal.d), o.x, o.y - 0.08, o.z, o.yaw); const m = K.mesh(CS.merge(g), o.x, o.y, o.z, o.yaw); let wait = 0;
      part((dt, t) => { wait -= dt; m.position.y = o.y + 0.03 + Math.sin(t * 6) * 0.02; const p = G.player; if (wait > 0 || !p.grounded || !G.playing()) return; const dx = p.pos.x - o.x, dz = p.pos.z - o.z, c = Math.cos(o.yaw), q = Math.sin(o.yaw); if (Math.abs(c * dx - q * dz) < 1.7 && Math.abs(q * dx + c * dz) < 2.2 && Math.abs(p.pos.y - o.y) < 0.8) { wait = 0.6; p.turbo = o.time; p.yaw = o.yaw; p.vel.set(q * 16, 0, c * 16); G.sfx('whoosh'); G.player.ghost.kick(3); } });
    };

    /* ================= ground that changes how you move ================= */
    /* sticky: { x, z, y, r, slow: 0 to 1, color } */
    K.goo = o => { o = Object.assign({ r: 3, slow: 0.42, color: pal.c }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); K.deco(CS.tone(CS.put(new THREE.SphereGeometry(1, 28, 10, 0, TAU, 0, Math.PI / 2), 0, 0, 0, 0, 0, 0, o.r, 0.16, o.r), CS.shade(o.color, -0.12), CS.shade(o.color, 0.16)), o.x, o.y + 0.01, o.z); const z = { x: o.x, z: o.z, r: o.r * 0.94, y0: o.y - 0.6, y1: o.y + 0.5, slow: o.slow, enter: () => G.sfx('squelch') }; W.zones.push(z); return z; };
    /* slippery: { x, z, y, r (or w, len, yaw), slip: 0 to 1, color } */
    K.slick = o => { o = Object.assign({ r: 3, slip: 0.9, color: '#D8F2FF' }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); if (o.geo !== null) K.deco(P(o.w ? CS.roundBox(o.w, 0.08, o.len, 0.04) : new THREE.CylinderGeometry(o.r, o.r, 0.08, 36), o.color), o.x, o.y + 0.03, o.z, o.yaw || 0); const z = o.w ? { x: o.x, z: o.z, hx: o.w / 2, hz: o.len / 2, yaw: o.yaw || 0, y0: o.y - 0.6, y1: o.y + 0.7, slip: o.slip } : { x: o.x, z: o.z, r: o.r, y0: o.y - 0.6, y1: o.y + 0.7, slip: o.slip }; W.zones.push(z); return z; };

    /* ================= things that break, roll, swing and sweep ================= */
    /* dash into it or slam it: { x, z, y, w, h, d, yaw, geo: base at y = 0, color, mints, act(), back: seconds until there is a new one, once you've gone }. Returns { broken, smash(now) } */
    K.crate = o => {
      o = Object.assign({ w: 1.7, h: 1.7, d: o.w || 1.7, yaw: 0, mints: 2, color: pal.b }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); const m = K.mesh(o.geo || CS.tone(CS.roundBox(o.w, o.h, o.d, 0.2).translate(0, o.h / 2, 0), CS.shade(o.color, -0.2), o.color), o.x, o.y, o.z, o.yaw), h = { broken: false, mesh: m };
      h.smash = now => { if (h.broken) return; h.broken = true; h.c.on = false; m.visible = false; if (now) return; G.sfx('crunch'); G.shake(0.2); G.fx.puff(o.x, o.y + o.h * 0.5, o.z, { n: 18, v: 5, up: 5, s: 0.3, life: 0.7, c: o.color, fall: 14 }); if (o.mints) G.earn(o.mints, o.x, o.y + 1, o.z); if (o.act) o.act(); };
      h.c = hard({ type: 'box', x: o.x, z: o.z, hx: o.w / 2, hz: o.d / 2, yaw: o.yaw, y0: o.y - 0.4, y1: o.y + o.h, hit() { if (G.player.dashing()) h.smash(); }, slam: () => h.smash(), smash: () => h.smash() }); let gone = 0;
      if (o.back) part(dt => { if (!h.broken) return; gone += dt; if (gone > o.back && K.away(o.x, o.z) > 32) { gone = 0; h.broken = false; h.c.on = true; m.visible = true; } }); return h;
    };
    /* things that roll along a path and knock you over: { path: [[x, z], ...], r, speed, every: seconds between them, n, geo: middle at 0, color, when(), y(x, z) } */
    K.roller = o => {
      o = Object.assign({ r: 1.2, speed: 7, every: 3, n: 2, color: pal.c }, o); const len = [0]; for (let i = 1; i < o.path.length; i++) len.push(len[i - 1] + Math.hypot(o.path[i][0] - o.path[i - 1][0], o.path[i][1] - o.path[i - 1][1])); const L = len[len.length - 1], ht = o.y || ((x, z) => CS.col.floor(x, z, 60).y), g = o.geo || CS.tone(new THREE.IcosahedronGeometry(o.r, 4), CS.shade(o.color, -0.2), o.color);
      const list = Array.from({ length: o.n }, (_, i) => ({ m: K.mesh(g), d: -i * o.every * o.speed, spin: 0 })), axis = V(0, 0, 0), q = new THREE.Quaternion();
      part(dt => { const go = on(o); for (const b of list) { b.d += o.speed * dt; if (b.d > L) b.d -= Math.max(L + 1, o.every * o.speed * o.n); b.m.visible = b.d > 0 && go; if (!b.m.visible) continue; let i = 1; while (i < len.length - 1 && len[i] < b.d) i++; const a = o.path[i - 1], c = o.path[i], k = (b.d - len[i - 1]) / (len[i] - len[i - 1]), x = lerp(a[0], c[0], k), z = lerp(a[1], c[1], k), dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1, s = Math.min(1, b.d * 0.8, (L - b.d) * 0.8);
        axis.set(dz / l, 0, -dx / l); q.setFromAxisAngle(axis, (o.speed * dt) / o.r); b.m.quaternion.premultiply(q); b.m.scale.setScalar(Math.max(0.01, s)); b.m.position.set(x, ht(x, z) + o.r * s, z); if (s > 0.7 && touch(x, b.m.position.y - o.r, z, o.r * 0.86, o.r * 1.75) && G.player.hurt <= 0) knock(x - (dx / l) * 1.2, z - (dz / l) * 1.2, { v: 11 }); } });
      return list;
    };
    /* a weight on a rope that swings across the way: { x, y: where it hangs from, z, len, r, amp: radians, speed, phase, yaw: the way it swings, geo, color } */
    K.pendulum = o => {
      o = Object.assign({ len: 6, r: 1, amp: 0.95, speed: 1.7, phase: 0, yaw: 0, color: pal.c }, o); const g = K.group(o.x, o.y, o.z, o.yaw); g.add(CS.mesh(CS.merge([P(CS.spin([[0.09, -o.len + 0.2], [0.09, 0]], 8), pal.d), ...(o.geo ? [o.geo.translate(0, -o.len, 0)] : [CS.tone(new THREE.IcosahedronGeometry(o.r, 3), CS.shade(o.color, -0.2), o.color).translate(0, -o.len, 0)])]), M));
      part((dt, t) => { const a = Math.sin(t * o.speed + o.phase * TAU) * o.amp; g.rotation.x = -a; const d = Math.sin(a) * o.len, x = o.x + Math.sin(o.yaw) * d, z = o.z + Math.cos(o.yaw) * d, y = o.y - Math.cos(a) * o.len; if (touch(x, y - o.r, z, o.r * 0.85, o.r * 2) && G.player.hurt <= 0) { const v = Math.cos(t * o.speed + o.phase * TAU) > 0 ? 1 : -1; G.player.bump(Math.sin(o.yaw) * v, Math.cos(o.yaw) * v, { v: 10 }); } }); return g;
    };
    /* a bar that goes round and round at ankle height. Jump it: { x, z, y, len, speed, n: how many arms, h: how high the bar is, color, when() } */
    K.sweeper = o => {
      o = Object.assign({ len: 6, speed: 1.4, n: 1, h: 0.55, color: pal.c }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); const g = K.group(o.x, o.y, o.z), l = [CS.tone(CS.spin([[0.75, -0.2], [0.75, 0.9], [0.55, 1.2], [0.02, 1.25]], 24), CS.shade(pal.d, -0.1), pal.d)];
      for (let i = 0; i < o.n; i++) l.push(P(CS.put(CS.spin([[0.02, 0], [0.26, 0.1], [0.26, o.len - 0.2], [0.02, o.len]], 14), 0, o.h, 0, 0, (i / o.n) * TAU, -Math.PI / 2), (x, y, z) => (Math.floor(Math.hypot(x, z) * 0.9) % 2 ? CS.color('#FFFFFF') : CS.color(o.color)))); g.add(CS.mesh(CS.merge(l), M)); hard({ type: 'cyl', x: o.x, z: o.z, r: 0.8, y0: o.y - 1, y1: o.y + 1.2, thin: true });
      part(dt => { if (!on(o)) return; g.rotation.y += o.speed * dt; const p = G.player.pos, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); if (d > o.len + 0.3 || d < 0.9 || p.y > o.y + o.h + 0.22 || p.y < o.y - 1 || G.player.hurt > 0 || !G.playing()) return; const a = Math.atan2(-dz, dx); for (let i = 0; i < o.n; i++) if (Math.abs(CS.angDiff(a, g.rotation.y + (i / o.n) * TAU)) * d < 0.72) { const s = Math.sign(o.speed); G.player.bump((-Math.sin(a) * s + dx / d) * 0.75, (-Math.cos(a) * s + dz / d) * 0.75); break; } }); return g;
    };

    /* ================= challenges ================= */
    const task = (K.task = t => G.task(t));
    /* rings to fly through in order before time runs out: { x, z, y, rings: [[x, y, z, true if it lies flat], ...], time, label, r, color, win(), lose text, best: a name to keep the best time under } */
    K.race = o => {
      o = Object.assign({ r: 1.75, time: 30, label: 'Start the race', color: pal.c, lose: 'Out of time. Have another go.' }, o); o.time *= CS.HARD.time; const g = P(new THREE.TorusGeometry(o.r, 0.17, 10, 40), '#FFFFFF'), mat = () => new THREE.MeshLambertMaterial({ color: o.color, emissive: o.color, emissiveIntensity: 0.35, transparent: true }); if (o.y === undefined) o.y = K.y(o.x, o.z);
      const st = { run: false, won: false, i: 0, left: 0 }, rings = o.rings.map((q, i) => { const m = new THREE.Mesh(g, mat()), n = o.rings[i + 1] || q, l = o.rings[i - 1] || [o.x, o.y + 1, o.z]; m.position.set(q[0], q[1], q[2]); if (q[3]) m.rotation.x = Math.PI / 2; else m.rotation.y = Math.atan2(n[0] - l[0], n[2] - l[2]); m.visible = false; m.castShadow = true; root.add(m); return { m, q, k: 0 }; });
      K.deco(CS.tone(CS.spin([[0.5, -0.2], [0.5, 0.2], [0.14, 0.4], [0.12, 2.7]], 14), pal.d, pal.c), o.x, o.y, o.z); K.deco(P(new THREE.TorusGeometry(0.55, 0.13, 8, 26), o.color, 0.6), o.x, o.y + 3.2, o.z); K.post(o.x, o.z, 0.4, 3, o.y);
      const stop = () => { st.run = false; task(null); }, secs = s => s.toFixed(1) + ' s', top = () => (o.best ? CS.store.get(o.best, 0) : 0);
      use({ x: o.x, y: o.y, z: o.z, r: 2.9, top: 4.5, verb: 'Start', label: () => (st.run ? 'Start again' : (st.won ? 'Race again' : o.label) + (top() ? '. Best ' + secs(top()) : '')), ready: () => !st.run || o.time - st.left > 3, act() { st.run = true; st.i = 0; st.left = o.time; G.sfx('go'); } });
      part((dt, t) => {
        if (st.run) {
          st.left -= dt; const q = rings[st.i], p = G.player.pos; task('Ring ' + (st.i + 1) + ' of ' + rings.length + ', ' + Math.max(0, Math.ceil(st.left)) + ' s');
          if (Math.hypot(p.x - q.q[0], p.y + 0.9 - q.q[1], p.z - q.q[2]) < o.r + 0.55) { st.i++; G.sfx('ringpass', st.i); G.pulse(q.q[0], q.q[1], q.q[2], 0.4); if (st.i >= rings.length) { stop(); const first = !st.won, now = Math.ceil((o.time - st.left) * 10) / 10, old = top(); st.won = true; G.sfx('win'); if (o.best && (!old || now < old)) CS.store.set(o.best, now); if (first && o.win) o.win(secs(now)); else { G.earn(5, p.x, p.y + 1, p.z); if (o.best) G.toast(now < old ? secs(now) + '. That\u2019s your best yet.' : secs(now) + '. Your best is ' + secs(old) + '.'); } } }
          else if (st.left <= 0) { stop(); G.sfx('lose'); G.toast(o.lose); }
        }
        rings.forEach((q, i) => { const want = st.run && i >= st.i ? (i === st.i ? 1 : i === st.i + 1 ? 0.55 : 0.28) : 0; q.k = damp(q.k, want, 9, dt); q.m.visible = q.k > 0.02; q.m.material.opacity = clamp(q.k); q.m.scale.setScalar(Math.max(0.01, (i === st.i && st.run ? 1 + Math.sin(t * 7) * 0.05 : 0.92) * Math.min(1, q.k * 4))); });
      });
      return st;
    };
    /* pads that light up when you step on them. Light them all: { list: [[x, z, y], ...], time: seconds from the first one, or 0 for no hurry, order: true if they have to be lit in the order given, r, color, geo: your own pad with its base at y = 0, name: ['star', 'stars'], each(i, lit), win(), lose: text }. finish() */
    K.lights = o => {
      o = Object.assign({ time: 0, r: 1.25, color: pal.c, name: ['light', 'lights'], lose: 'They went out. Try again, a bit faster.' }, o); o.time *= CS.HARD.time; const n = o.list.length, h = { done: false, lit: 0, left: 0, finish() { h.done = true; h.lit = n; h.pads.forEach(p => (p.on = true)); } }, dark = () => { h.pads.forEach(p => (p.on = false)); h.lit = 0; task(null); };
      const g = o.geo || P(CS.spin([[o.r, -0.2], [o.r, 0.12], [o.r * 0.9, 0.24], [0.02, 0.24]], 30), (x, y, z) => CS.color(Math.hypot(x, z) > o.r * 0.95 ? pal.d : '#FFFFFF'));
      h.pads = o.list.map(q => { const y = q[2] === undefined ? K.y(q[0], q[1]) : q[2], mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: CS.color(o.color).clone(), emissiveIntensity: 0 }); return { x: q[0], y, z: q[1], on: false, k: 0, m: K.mesh(g, q[0], y, q[1], 0, mat), mat }; });
      part((dt, t) => {
        const p = G.player; if (!h.done && G.playing() && p.grounded && p.sink <= 0) h.pads.forEach((a, i) => {
          if (a.on || h.done || Math.hypot(p.pos.x - a.x, p.pos.z - a.z) > o.r + 0.1 || Math.abs(p.pos.y - a.y) > 0.8) return; if (o.order && i !== h.lit) { if (h.lit) { dark(); G.sfx('no'); G.toast('Wrong one. They need lighting in order.'); } return; }
          a.on = true; a.k = 1.6; h.lit++; if (h.lit === 1) h.left = o.time; G.sfx('lantern', h.lit); G.pulse(a.x, a.y, a.z, 0.4); if (o.each) o.each(i, h.lit); if (h.lit === n) { h.done = true; task(null); G.sfx('win'); if (o.win) o.win(); }
        });
        if (!h.done && h.lit) { const c = n - h.lit; if (o.time) h.left -= dt; task(c + ' ' + o.name[c === 1 ? 0 : 1] + ' to go' + (o.time ? ', ' + Math.max(0, Math.ceil(h.left)) + ' s' : '')); if (o.time && h.left <= 0) { dark(); G.sfx('lose'); G.toast(o.lose); } }
        h.pads.forEach(a => { a.k = damp(a.k, a.on ? 1 : 0, 8, dt); a.mat.emissiveIntensity = a.k * (0.75 + Math.sin(t * 3) * 0.08); a.m.scale.setScalar(1 + Math.max(0, a.k - 1) * 0.2); });
      });
      return h;
    };
    /* something to pick up and put somewhere else: { x, z, y, geo: base at y = 0, label, to: { x, y, z, r }, put(now), size } */
    K.carry = o => { W.carries = W.carries || [];
      o = Object.assign({ label: 'Pick it up', verb: 'Lift', size: 1 }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); const m = K.mesh(o.geo, o.x, o.y, o.z), to = o.to, h = { state: 'home', mesh: m, k: 0 }, from = V(0, 0, 0);
      const u = use({ x: o.x, y: o.y, z: o.z, r: 2.4, top: o.high || 3, verb: o.verb, label: o.label, ready: () => h.state === 'home' && !G.player.held, act() { h.state = 'held'; h.k = 0; from.copy(m.position); G.player.held = h; G.sfx('pick'); } });
      const rest = (x, y, z) => { m.position.set(x, y, z); u.x = x; u.y = y; u.z = z; h.state = 'home'; if (G.player.held === h) G.player.held = null; };
      h.drop = () => { const p = G.player, s = Math.sin(p.yaw), c = Math.cos(p.yaw), x = p.pos.x + s * 1.3, z = p.pos.z + c * 1.3, f = CS.col.floor(x, z, p.pos.y + 0.5); if (Math.abs(f.y - p.pos.y) > 1.5 || f.y < W.sea + 0.2) rest(o.x, o.y, o.z); else rest(x, f.y, z); G.sfx('place'); };
      h.home = () => rest(o.x, o.y, o.z); h.finish = now => { if (G.player.held === h) G.player.held = null; h.state = 'done'; m.position.set(to.x, to.y, to.z); m.rotation.set(0, 0, 0); if (o.put) o.put(now); };
      part((dt, t) => {
        if (h.state === 'held') { const p = G.player; if (p.sink > 0) return h.home(); h.k = Math.min(1, h.k + dt * 4); m.position.set(lerp(from.x, p.pos.x, h.k), lerp(from.y, p.pos.y + 2.35 + Math.sin(t * 9) * 0.05, h.k), lerp(from.z, p.pos.z, h.k)); m.rotation.y = p.yaw; if (Math.hypot(p.pos.x - to.x, p.pos.z - to.z) < (to.r || 2.6) && Math.abs(p.pos.y - to.y) < 4) { h.state = 'put'; h.k = 0; from.copy(m.position); p.held = null; } }
        else if (h.state === 'put') { h.k = Math.min(1, h.k + dt * 2.4); m.position.set(lerp(from.x, to.x, h.k), lerp(from.y, to.y, h.k) + Math.sin(h.k * Math.PI) * 1.2, lerp(from.z, to.z, h.k)); if (h.k >= 1) { G.sfx('place'); G.shake(0.12); h.finish(false); } }
      });
      W.carries.push(h); return h;
    };
    /* animals that trot after you once you've been up to them. Lead them to `home`: { list: [[x, z, y], ...], geo, home: { x, z, r, y }, name: ['duckling', 'ducklings'], each(n, total), done(), hop, speed, color } */
    K.follow = o => {
      o = Object.assign({ hop: 0.3, name: ['one', 'ones'], gap: 1.7 }, o); const trail = []; let home = 0, over = false, all = o.list.length;
      const list = o.list.map((q, i) => { const y = q[2] === undefined ? K.y(q[0], q[1]) : q[2]; return { m: K.mesh(o.geo, q[0], y, q[1], i * 2), x: q[0], y, z: q[1], s: 'wait', yaw: i * 2, t: i, slot: 0 }; }), h = { list, get home() { return home; }, finish() { over = true; home = all; list.forEach((a, i) => { a.s = 'in'; a.slot = i; const b = spot(i); a.x = b[0]; a.z = b[1]; a.y = o.home.y === undefined ? K.y(a.x, a.z) : o.home.y; }); } };
      const spot = i => { const a = i * 2.4, r = Math.min(o.home.r - 0.8, 0.7 + Math.sqrt(i) * 1.1); return [o.home.x + Math.cos(a) * r, o.home.z + Math.sin(a) * r]; };
      part(dt => {
        const p = G.player.pos, last = trail[0]; if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 0.3) { trail.unshift({ x: p.x, y: p.y, z: p.z }); if (trail.length > 160) trail.pop(); } const line = list.filter(a => a.s === 'go');
        for (const a of list) {
          a.t += dt; let tx = a.x, tz = a.z, v = 0; const d = Math.hypot(p.x - a.x, p.z - a.z);
          if (a.s === 'wait') { if (d < 7) a.yaw = CS.dampAng(a.yaw, Math.atan2(p.x - a.x, p.z - a.z), 5, dt); if (d < 2.6 && Math.abs(p.y - a.y) < 2.5 && G.playing() && !over) { a.s = 'go'; line.push(a); G.sfx('follow', line.length); G.fx.puff(a.x, a.y + 0.6, a.z, { n: 6, v: 2, up: 2, s: 0.16 }); if (o.join) o.join(line.length); } }
          else if (a.s === 'go') { const i = line.indexOf(a), q = trail[Math.min(trail.length - 1, Math.round(((i + 1) * o.gap) / 0.3))] || p; tx = q.x; tz = q.z; v = Math.min(o.speed || 16, Math.hypot(tx - a.x, tz - a.z) * 7); a.y = damp(a.y, Math.max(q.y, CS.col.floor(a.x, a.z, q.y + 0.6).y > W.sea ? CS.col.floor(a.x, a.z, q.y + 0.6).y : q.y), 12, dt); if (Math.hypot(p.x - o.home.x, p.z - o.home.z) < o.home.r + 1 && G.player.sink <= 0) { a.s = 'in'; a.slot = home++; G.sfx('home', home); if (o.each) o.each(home, all); G.toast(home + ' of ' + all + ' ' + o.name[1] + ' home'); if (home === all && !over) { over = true; G.sfx('win'); if (o.done) o.done(); } } }
          else { const b = spot(a.slot); tx = b[0]; tz = b[1]; v = Math.min(5, Math.hypot(tx - a.x, tz - a.z) * 4); a.y = damp(a.y, o.home.y === undefined ? K.y(a.x, a.z) : o.home.y, 9, dt); }
          const dx = tx - a.x, dz = tz - a.z, l = Math.hypot(dx, dz); if (l > 0.05 && v > 0.1) { const m = Math.min(l, v * dt); a.x += (dx / l) * m; a.z += (dz / l) * m; if (v > 0.6) a.yaw = CS.dampAng(a.yaw, Math.atan2(dx, dz), 9, dt); }
          const b = v > 0.6 ? Math.abs(Math.sin(a.t * 9)) : a.s === 'in' ? Math.max(0, Math.sin(a.t * 2 + a.slot)) * 0.25 : 0; a.m.position.set(a.x, a.y + b * o.hop, a.z); a.m.rotation.set(0, a.yaw, Math.sin(a.t * 9) * 0.1 * (v > 0.6 ? 1 : 0));
        }
      });
      return h;
    };
    /* a ring closes round you until you've popped everyone in it: { x, z, y, r, foes: [options for W.foes.add], color, text, win(), done(): true when already beaten } */
    K.ambush = o => {
      o = Object.assign({ r: 9, color: pal.c, text: 'Pop them all to get out.' }, o); if (o.y === undefined) o.y = K.y(o.x, o.z); const n = Math.round(o.r * 2.4), g = CS.merge(Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return P(CS.spin([[0.3, 0], [0.3, 2.3], [0.2, 2.6], [0.02, 2.7]], 10).translate(Math.cos(a) * o.r, 0, Math.sin(a) * o.r), i % 2 ? '#FFFFFF' : o.color); })), m = K.mesh(g, o.x, o.y - 3, o.z), pen = hard({ type: 'pen', x: o.x, z: o.z, r: o.r - 0.2, on: false }); m.visible = false;
      const h = { state: o.done && o.done() ? 'done' : 'wait', left: 0, finish() { h.state = 'done'; } }; let k = 0, live = [];
      /* it begins when you walk in, or with ask: true when start() is called */
      h.start = () => { h.state = 'on'; pen.on = true; G.sfx('gate'); G.toast(o.text); live = (typeof o.foes === 'function' ? o.foes() : o.foes).map(q => W.foes.add(Object.assign({ area: { x: o.x, z: o.z, r: o.r - 1 }, see: o.r * 2.2, back: 0, s: 0, grace: 1 }, q))); };
      part(dt => {
        const p = G.player.pos;
        if (!o.ask && h.state === 'wait' && G.playing() && G.player.sink <= 0 && Math.hypot(p.x - o.x, p.z - o.z) < o.r - 1.6 && Math.abs(p.y - o.y) < 2.5) h.start();
        if (h.state === 'on' && Math.hypot(p.x - o.x, p.z - o.z) > o.r + 1.5) h.reset();
        if (h.state === 'on') { h.left = live.filter(f => f.gone <= 0).length; task(h.left + ' left'); if (!h.left) { h.state = 'done'; pen.on = false; task(null); G.sfx('win'); if (o.win) o.win(); setTimeout(() => live.forEach(f => W.foes.remove(f)), 1500); } }
        k = damp(k, h.state === 'on' ? 1 : 0, 7, dt); m.visible = k > 0.01; m.position.y = o.y - 3 * (1 - k);
      });
      /* you ran out of hearts in there, or got out some other way: open up, and start again next time */
      h.reset = () => { if (h.state !== 'on') return; h.state = 'wait'; pen.on = false; task(null); live.forEach(f => W.foes.remove(f)); live = []; };
      (W.fights = W.fights || []).push(h); return h;
    };
  });
})();
