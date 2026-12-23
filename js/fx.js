/* Small effects: dust, the shadow under the ghost, the sense pulse and the wisp it sends out. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, ease, TAU } = CS;

  CS.makeFx = function (scene, town, G) {
    const F = {};

    /* ---------- dust ---------- */
    const N = 130, im = new THREE.InstancedMesh(CS.paint(new THREE.IcosahedronGeometry(1, 1), '#FFFFFF'), CS.mat({ emissive: '#A9C4E6', emissiveIntensity: 0.22 }), N);
    im.frustumCulled = false; im.castShadow = im.receiveShadow = false;
    const none = CS.matrix(0, -50, 0, 0, 0, 0, 0.0001), bits = [];
    for (let i = 0; i < N; i++) { bits.push({ t: 1, life: 0 }); im.setMatrixAt(i, none); im.setColorAt(i, CS.color('#FFFFFF')); }
    scene.add(im);
    let next = 0;
    F.puff = function (x, y, z, o) {
      o = Object.assign({ n: 8, v: 3, up: 1.5, s: 0.25, life: 0.55, c: '#FFFFFF', dir: [0, 0], fall: 3 }, o);
      for (let i = 0; i < o.n; i++) {
        const a = (i / o.n) * TAU + Math.random() * 0.6, k = 0.6 + Math.random() * 0.7;
        Object.assign(bits[next], { x: x + Math.cos(a) * 0.25, y, z: z + Math.sin(a) * 0.25, vx: Math.cos(a) * o.v * k + o.dir[0] * k, vy: o.up * (0.5 + Math.random()), vz: Math.sin(a) * o.v * k + o.dir[1] * k, t: 0, life: o.life * (0.7 + Math.random() * 0.6), s: o.s * (0.6 + Math.random() * 0.8), fall: o.fall });
        im.setColorAt(next, CS.color(o.c)); next = (next + 1) % N;
      }
      im.instanceColor.needsUpdate = true;
    };
    F.splash = (x, z) => { F.puff(x, 0.1, z, { n: 16, v: 3.6, up: 7, s: 0.24, life: 0.8, c: '#E9F8FF', fall: 18 }); F.puff(x, 0.1, z, { n: 10, v: 1.6, up: 9, s: 0.2, life: 0.8, c: '#9FE2FF', fall: 18 }); };

    /* ---------- a round shadow straight below, so jumps are easy to judge ---------- */
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: town.glowTex, color: '#2B1440', transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    blob.renderOrder = 1; scene.add(blob);
    const up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();

    /* ---------- the sense pulse ---------- */
    const ping = { t: 9, amp: 0 };
    F.pulse = (x, y, z, amp) => { ping.t = 0; ping.amp = amp === undefined ? 1 : amp; CS.uni.uPing.value.set(x, y, z, 0); };

    /* ---------- the wisp: flies a little way towards the nearest aligner, slowly enough to follow, and shows through walls ---------- */
    const tail = 34, wm = new THREE.SpriteMaterial({ map: town.glowTex, transparent: true, depthWrite: false, depthTest: false, fog: false }), byDay = CS.color('#0A84FF').clone(), byNight = CS.color('#A9DEFF').clone();
    const beads = Array.from({ length: tail }, (_, i) => { const s = new THREE.Sprite(wm); s.scale.setScalar(lerp(1.6, 0.6, i / tail)); s.visible = false; s.renderOrder = 11; scene.add(s); return s; });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshBasicMaterial({ color: '#FFFFFF', fog: false, transparent: true, depthTest: false })); core.renderOrder = 12; core.visible = false; scene.add(core);
    const w = { t: 9, from: new THREE.Vector3(), to: new THREE.Vector3() };
    F.wisp = (from, to) => {
      w.t = 0; w.from.copy(from); w.to.copy(to);
      const d = w.from.distanceTo(w.to), far = Math.min(1, 20 / Math.max(d, 1)); w.to.lerpVectors(w.from, w.to, far);
      if (far < 1) w.to.y = Math.max(w.to.y, w.from.y + 0.5);
    };
    /* where it is at time t: level at first, then climbing if the aligner is somewhere high */
    const FLY = 1.9, along = (t, out) => { const k = ease.inOut(clamp(t / FLY)) * 0.5 + clamp(t / FLY) * 0.5; out.set(lerp(w.from.x, w.to.x, k), lerp(w.from.y, w.to.y, k * k) + Math.sin(k * Math.PI) * 0.9 + Math.sin(t * 8) * 0.14 * k, lerp(w.from.z, w.to.z, k)); };

    F.update = function (dt) {
      let live = false;
      for (let i = 0; i < N; i++) {
        const b = bits[i]; if (b.t >= b.life) continue;
        live = true; b.t += dt; if (b.t >= b.life) { im.setMatrixAt(i, none); continue; }
        const drag = Math.exp(-3.2 * dt); b.vx *= drag; b.vz *= drag; b.vy -= b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        const k = b.t / b.life; im.setMatrixAt(i, CS.matrix(b.x, b.y, b.z, 0, 0, 0, Math.max(0.0001, b.s * smooth(0, 0.18, k) * (1 - k * k))));
      }
      if (live) im.instanceMatrix.needsUpdate = true;

      const p = G.player.pos, f = CS.col.floor(p.x, p.z, p.y + 0.05), y = Math.max(f.y, 0), h = Math.max(0, p.y - y);
      blob.position.set(p.x, y + 0.05, p.z); blob.scale.setScalar(1 + Math.min(h, 14) * 0.05); blob.material.opacity = 0.5 * (1 - smooth(6, 34, h) * 0.6) * (G.player.sink > 0 ? 0 : 1);
      if (f.c || f.y < 0) blob.quaternion.identity(); else { const g = CS.slopeAt(p.x, p.z); blob.quaternion.setFromUnitVectors(up, nrm.set(-g.x, 1, -g.z).normalize()); }

      ping.t += dt;
      CS.uni.uPing.value.w = ping.t * 34; CS.uni.uPingA.value = ping.amp * 0.6 * (1 - smooth(0.2, 1.5, ping.t));

      w.t += dt;
      const on = w.t < FLY + 0.55; core.visible = on;
      if (on) { along(w.t, core.position); wm.color.lerpColors(byDay, byNight, G.night); wm.opacity = 0.55 * smooth(FLY + 0.55, FLY + 0.1, w.t); core.scale.setScalar(Math.max(0.001, smooth(0, 0.15, w.t) * smooth(FLY + 0.55, FLY + 0.2, w.t))); }
      beads.forEach((b, i) => { const t = w.t - i * 0.016; b.visible = on && t > 0; if (b.visible) along(t, b.position); });
    };
    return F;
  };
})();
