/* Enemies: how they move, what pops them, the things they throw and the shock waves they send out.
   Every world has one of these as W.foes. The shapes come from the world files, the behaviour lives here. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, damp, smooth, TAU } = CS;
  const tmp = new THREE.Vector3();

  CS.makeFoes = function (W, G) {
    const list = [], shots = [], waves = [], marks = [], puddles = [];
    const F = { list, popped: 0 };
    const near = f => clamp(1.25 - Math.hypot(G.player.pos.x - f.x, G.player.pos.z - f.z) / 26, 0, 1);
    const say = (f, name, n) => { if (near(f) > 0.15) G.sfx(name, n); };
    const levelAt = (x, z, y) => CS.col.floor(x, z, y + 0.15).y;

    /* o: { geo or mesh, x, z, y, ai, r, h, roam, area, see, speed, hp, back, mints, color, ... }. See the behaviours below for the rest. */
    F.add = function (o) {
      const f = Object.assign({
        ai: 'chase', r: 0.75, h: 1.1, roam: 7, see: 9, seeY: 2.8, speed: 5, stroll: 1.7, hp: 1, back: 18, mints: 1, color: '#FFFFFF', size: 1, lift: 0, bounce: 0.3,
        dash: true, stomp: true, slam: true, touch: true, mode: 0, wait: 0.5 + list.length % 3 * 0.4, turn: 0, stun: 0, flash: 0, gone: 0, s: 1, bob: 0, sq: 0
      }, o);
      const y = o.y === undefined ? CS.heightAt(o.x, o.z) : o.y;
      f.home = { x: o.x, y, z: o.z }; f.y = y; f.area = o.area || { x: o.x, z: o.z, r: f.roam }; f.max = f.hp; f.t = list.length * 1.37; f.yaw = o.yaw === undefined ? list.length * 1.6 : o.yaw; f.want = f.yaw;
      f.obj = new THREE.Group(); f.body = o.mesh || CS.mesh(o.geo, o.mat || W.mat); f.obj.add(f.body); f.obj.position.set(f.x, f.y, f.z); W.root.add(f.obj);
      /* everything is sharper than its world file says: see CS.HARD in danger.js */
      f.o = o; f.see *= CS.HARD.see; f.seeY *= 1.15; if (f.back) f.back = Math.max(8, f.back * CS.HARD.back);
      list.push(f); return f;
    };
    /* all of them back in their places */
    const home = f => Object.assign(f, { x: f.home.x, y: f.home.y, z: f.home.z, hp: f.max, mode: 0, wait: 1, lift: 0, stun: 0, hard: !!f.armor, grace: 0.6, i: undefined });
    F.rest = () => list.forEach(f => { if (f.gone > 0) { if (f.gone < 1e8) f.gone = Math.min(f.gone, 2); } else home(f); });
    F.remove = f => { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); W.root.remove(f.obj); };

    /* ---------- moving about ---------- */
    const walk = (f, v, dt) => {
      const nx = f.x + Math.sin(f.yaw) * v * dt, nz = f.z + Math.cos(f.yaw) * v * dt, A = f.area;
      if (Math.hypot(nx - A.x, nz - A.z) > A.r && Math.hypot(nx - A.x, nz - A.z) > Math.hypot(f.x - A.x, f.z - A.z)) { f.want = Math.atan2(A.x - f.x, A.z - f.z); f.turn = 1; return 'edge'; }
      const y = levelAt(nx, nz, f.y); if (Math.abs(y - f.y) > 0.9 || y < W.sea + 0.1 || Math.abs(y - f.home.y) > (f.level || 99)) { f.want = Math.atan2(f.home.x - f.x, f.home.z - f.z); f.turn = 1; return 'edge'; }
      f.x = nx; f.z = nz; f.y = y; tmp.set(f.x, f.y, f.z);
      if (CS.col.push(tmp, f.r * 0.85, f.y, f.y + f.h)) { f.x = tmp.x; f.z = tmp.z; f.turn = Math.min(f.turn, 0.2); return 'wall'; }
      return '';
    };
    const wander = (f, dt) => {
      f.turn -= dt; if (f.turn < 0) { f.turn = 1.5 + Math.random() * 2; const A = f.area; f.want = Math.hypot(f.x - A.x, f.z - A.z) > A.r * 0.6 ? Math.atan2(A.x - f.x, A.z - f.z) + (Math.random() - 0.5) : Math.random() * TAU; }
      f.yaw = CS.dampAng(f.yaw, f.want, 2, dt); walk(f, f.stroll, dt); f.bob = Math.abs(Math.sin(f.t * 6.5));
    };
    /* the nearest good landing spot towards (x, z), no further than `far` */
    const spot = (f, x, z, far) => {
      const A = f.area; let dx = x - f.x, dz = z - f.z; const d = Math.hypot(dx, dz) || 1, k = Math.min(far, d) / d;
      for (let i = 0; i < 6; i++) {
        const a = ((i + 1) >> 1) * (i % 2 ? 0.5 : -0.5), c = Math.cos(a), s = Math.sin(a), tx = f.x + (dx * c - dz * s) * k, tz = f.z + (dx * s + dz * c) * k, y = levelAt(tx, tz, f.y + 1);
        if (Math.hypot(tx - A.x, tz - A.z) <= A.r && Math.abs(y - f.y) < 1.6 && y > W.sea + 0.1 && Math.abs(y - f.home.y) <= (f.level || 99)) return { x: tx, y, z: tz };
      }
      return null;
    };

    /* ---------- behaviours ----------
       c: { dx, dz, d } to the player, sees: the player is close, level and inside its patch */
    const AI = {
      /* runs at you. speed, stroll */
      chase(f, dt, c) {
        if (!c.sees) return wander(f, dt);
        f.yaw = CS.dampAng(f.yaw, Math.atan2(c.dx, c.dz), 5, dt); walk(f, f.speed, dt); f.bob = Math.abs(Math.sin(f.t * 6.5));
      },
      /* leaps at you and lands with a thump. leap: how far, high: how high, shock: radius of the wave it lands with */
      hop(f, dt, c) {
        f.wait -= dt;
        if (f.mode === 2) {
          f.k += dt / f.span; const k = clamp(f.k); f.x = lerp(f.a.x, f.b.x, k); f.z = lerp(f.a.z, f.b.z, k); f.y = lerp(f.a.y, f.b.y, k); f.lift = Math.sin(k * Math.PI) * (f.high || 2.6); f.sq = 0.25 * (1 - k);
          if (k >= 1) { f.mode = 0; f.lift = 0; f.sq = -0.3; f.wait = c.sees ? f.rest || 0.8 : 1.5 + Math.random(); say(f, 'thud'); G.fx.puff(f.x, f.y + 0.1, f.z, { n: 7, v: 3, up: 0.6, s: 0.22 }); if (f.shock && c.d < 24) F.wave({ x: f.x, y: f.y, z: f.z, R: f.shock, v: 8, color: f.color }); }
          return;
        }
        f.sq = damp(f.sq, f.mode ? -0.34 : 0, 9, dt);
        if (c.sees) f.yaw = CS.dampAng(f.yaw, Math.atan2(c.dx, c.dz), 6, dt);
        if (f.wait > 0) return;
        if (f.mode === 0) { f.mode = 1; f.wait = f.crouch || 0.42; return; }
        const a = Math.random() * TAU, to = c.sees ? spot(f, f.x + c.dx, f.z + c.dz, f.leap || 5) : spot(f, f.x + Math.sin(a) * 2.5, f.z + Math.cos(a) * 2.5, 2.5);
        if (!to) { f.mode = 0; f.wait = 0.6; return; }
        f.mode = 2; f.k = 0; f.a = { x: f.x, y: f.y, z: f.z }; f.b = to; f.span = 0.45 + Math.hypot(to.x - f.x, to.z - f.z) * 0.06; f.yaw = Math.atan2(to.x - f.x, to.z - f.z); say(f, 'boing');
      },
      /* stands still and lobs things where you are going. every, shot: options for F.shoot */
      lob(f, dt, c) {
        f.wait -= dt; f.sq = damp(f.sq, f.mode ? 0.22 + Math.sin(f.t * 40) * 0.05 : 0, 10, dt);
        if (c.sees || f.mode) f.yaw = CS.dampAng(f.yaw, Math.atan2(c.dx, c.dz), 5, dt);
        if (f.wait > 0) return;
        if (!f.mode) { if (c.sees) { f.mode = 1; f.wait = 0.5; } else f.wait = 0.2; return; }
        f.mode = 0; f.wait = f.every || 2.4; f.sq = -0.3; say(f, 'spit');
        const T = clamp(c.d * 0.085, 0.8, 1.7), v = G.player.vel, x = G.player.pos.x + clamp(v.x, -9, 9) * T * 0.45, z = G.player.pos.z + clamp(v.z, -9, 9) * T * 0.45;
        F.shoot(Object.assign({ from: f, x: f.x + Math.sin(f.yaw) * 0.6, y: f.y + f.h * 0.9, z: f.z + Math.cos(f.yaw) * 0.6, to: { x, y: CS.col.floor(x, z, G.player.pos.y + 0.3).y, z }, time: T, color: f.color }, f.shot));
      },
      /* scrapes, then charges in a straight line and ends up dizzy. rush: speed. hard: only its dizzy spell is safe to hit */
      charge(f, dt, c) {
        f.wait -= dt;
        if (f.mode === 0) { f.hard = !!f.armor; if (c.sees) { f.mode = 1; f.wait = 0.75; say(f, 'huff'); } else wander(f, dt); return; }
        if (f.mode === 1) { f.yaw = CS.dampAng(f.yaw, Math.atan2(c.dx, c.dz), 7, dt); f.bob = 0; f.sq = -0.12 + Math.sin(f.t * 45) * 0.05; if (f.wait <= 0) { f.mode = 2; f.wait = f.dur || 1.15; f.sq = 0; } return; }
        if (f.mode === 2) { const r = walk(f, f.rush || 16, dt); f.bob = Math.abs(Math.sin(f.t * 16)) * 0.5; if (r || f.wait <= 0) { f.mode = 3; f.wait = f.daze || 1.7; f.stun = f.wait; f.hard = false; if (r === 'wall') { say(f, 'thud'); G.shake(0.15 * near(f)); } } return; }
        f.bob = 0; if (f.wait <= 0) { f.mode = 0; f.hard = !!f.armor; }
      },
      /* hovers, then swoops. high: how far up it hovers */
      fly(f, dt, c) {
        const hi = f.high || 3.2; f.wait -= dt;
        if (f.mode === 2) {
          f.k += dt / 1.05; const k = clamp(f.k), q = Math.sin(k * Math.PI); f.x = lerp(f.a.x, f.b.x, k); f.z = lerp(f.a.z, f.b.z, k); f.lift = lerp(hi, 0.35, q);
          if (k >= 1) { f.mode = 0; f.wait = 1.6 + Math.random(); } return;
        }
        f.lift = damp(f.lift, hi + Math.sin(f.t * 2.4) * 0.3 + (f.mode ? 0.8 : 0), 4, dt);
        if (f.mode === 1) { f.yaw = CS.dampAng(f.yaw, Math.atan2(c.dx, c.dz), 9, dt); f.sq = Math.sin(f.t * 40) * 0.06; if (f.wait <= 0) { f.mode = 2; f.k = 0; f.sq = 0; f.a = { x: f.x, z: f.z }; let bx = f.x + c.dx * 2, bz = f.z + c.dz * 2; const A = f.area, e = Math.hypot(bx - A.x, bz - A.z); if (e > A.r + 3) { bx = A.x + (bx - A.x) * (A.r + 3) / e; bz = A.z + (bz - A.z) * (A.r + 3) / e; } f.b = { x: bx, z: bz }; say(f, 'swoop'); } return; }
        const A = f.area, a = f.t * 0.7 + f.home.x, tx = c.sees ? f.x + c.dx - c.dx / (c.d || 1) * 4 : A.x + Math.cos(a) * A.r * 0.6, tz = c.sees ? f.z + c.dz - c.dz / (c.d || 1) * 4 : A.z + Math.sin(a) * A.r * 0.6;
        const ox = f.x, oz = f.z; f.x = damp(f.x, tx, 1.1, dt); f.z = damp(f.z, tz, 1.1, dt); f.yaw = CS.dampAng(f.yaw, c.sees ? Math.atan2(c.dx, c.dz) : Math.atan2(f.x - ox, f.z - oz), 5, dt);
        f.y = damp(f.y, Math.max(CS.col.floor(f.x, f.z, f.home.y + 1).y, f.home.y - 4), 3, dt);
        if (c.sees && f.wait <= 0) { f.mode = 1; f.wait = 0.5; }
      },
      /* rings and sends out a wave to jump over. every, reach */
      ring(f, dt, c) {
        f.wait -= dt; if (c.sees || f.mode) f.yaw = CS.dampAng(f.yaw, Math.atan2(c.dx, c.dz), 3, dt);
        if (f.mode === 1) { f.shake = 1; if (f.wait <= 0) { f.mode = 0; f.shake = 0; f.wait = f.every || 2.2; f.sq = 0.3; F.wave({ x: f.x, y: f.y, z: f.z, R: f.reach || 12, v: f.fast || 9, color: f.wave || f.color }); say(f, 'gong'); } }
        else { f.sq = damp(f.sq, 0, 7, dt); f.shake = 0; if (c.sees && f.wait <= 0) { f.mode = 1; f.wait = 0.8; say(f, 'ring'); } }
      },
      /* bumps into you, grabs some mints and legs it. Catch it to get them back, and a few more. takes, flee */
      thief(f, dt, c) {
        f.wait -= dt;
        if (f.loot) {
          f.want = Math.atan2(-c.dx, -c.dz) + Math.sin(f.t * 2.1) * 0.9; const A = f.area; if (Math.hypot(f.x - A.x, f.z - A.z) > A.r * 0.8) f.want = Math.atan2(A.x - f.x, A.z - f.z) + Math.sin(f.t * 1.3) * 1.2;
          f.yaw = CS.dampAng(f.yaw, f.want, 5, dt); walk(f, c.d < 16 ? f.flee || 7.4 : 1.2, dt); f.bob = Math.abs(Math.sin(f.t * 11)); return;
        }
        if (f.wait > 0 || !c.sees) return wander(f, dt);
        f.yaw = CS.dampAng(f.yaw, Math.atan2(c.dx, c.dz), 6, dt); walk(f, f.speed, dt); f.bob = Math.abs(Math.sin(f.t * 9));
      },
      /* marches along a line. path: [[x, z], ...], speed, loop */
      patrol(f, dt) {
        const p = f.path, n = p.length; if (f.i === undefined) { f.i = 1; f.dir = 1; f.x = p[0][0]; f.z = p[0][1]; }
        const q = p[f.i], dx = q[0] - f.x, dz = q[1] - f.z, d = Math.hypot(dx, dz);
        if (d < 0.15) { if (f.loop) f.i = (f.i + 1) % n; else { if (f.i + f.dir < 0 || f.i + f.dir >= n) f.dir *= -1; f.i += f.dir; } return; }
        const m = Math.min(d, f.speed * dt); f.x += (dx / d) * m; f.z += (dz / d) * m; f.y = levelAt(f.x, f.z, f.y); f.yaw = CS.dampAng(f.yaw, Math.atan2(dx, dz), 7, dt); f.bob = Math.abs(Math.sin(f.t * 6.5));
      },
      still() {}
    };
    F.walk = walk; F.wander = wander; F.AI = AI;

    /* ---------- being hit ---------- */
    F.pop = function (f, how) {
      if (f.gone > 0) return;
      f.gone = f.back || 1e9; F.popped++; G.sfx(f.popSound || 'pop'); G.pulse(f.x, f.y, f.z, 0.4);
      G.fx.puff(f.x, f.y + f.lift + f.h * 0.5, f.z, { n: 14, v: 5, up: 4, s: 0.24 * f.size, life: 0.6, c: f.color, fall: 12 });
      let n = f.mints; if (f.loot) { n += f.loot + 2; f.loot = 0; } if (n) G.earn(n, f.x, f.y + f.lift + 0.8, f.z);
      if (f.onPop) f.onPop(f, how); G.hearts.popped(f);
    };
    F.hit = function (f, how) {
      if (f.gone > 0 || f.flash > 0.4) return;
      f.hp--; f.flash = 1; if (f.hp <= 0) return F.pop(f, how);
      G.sfx('thump'); f.stun = Math.max(f.stun, 0.7); f.sq = -0.3; if (f.onHit) f.onHit(f, how);
    };
    const contact = (f, c, live) => {
      if (!f.touch || f.s < 0.7 || !live || f.grace > 0) return;
      const P = G.player, p = P.pos, fy = f.y + f.lift;
      if (c.d > f.r * f.size + 0.6 || p.y > fy + f.h * f.size + 0.1 || p.y + 1.6 < fy) return;
      const above = P.vel.y < -2 && p.y > fy + f.h * f.size * 0.4;
      if (P.slamT > 0 && above && f.slam) return F.hit(f, 'slam');
      if (P.dashing() && f.dash && !f.hard) return F.hit(f, 'dash');
      if (above && f.stomp) { F.hit(f, 'stomp'); P.vel.y = 11.5; P.jumps = 1; P.cut = false; P.dashed = false; return; }
      if (f.ai === 'thief') {
        if (f.loot) return f.t - f.got < 0.6 ? undefined : F.hit(f, 'dash'); /* it still touches you when it has just stolen: let it get away first */
        if (P.hurt > 0 || f.wait > 0) return;
        const n = G.lose(f.takes || 6); f.wait = 1.2; if (n) { f.loot = n; f.got = f.t; G.sfx('snatch'); G.tip('thief', f.tell || 'It took your mints. Chase it and dash.'); } else P.bump(c.dx / (c.d || 1), c.dz / (c.d || 1), f.push && { v: f.push, up: 5.5 });
        return;
      }
      if (f.onTouch) return f.onTouch(f, c);
      if (f.stun > 0 || P.hurt > 0) return; /* push: how hard it throws you, where the usual 9 would be off the edge */
      P.bump(c.dx / (c.d || 1), c.dz / (c.d || 1), f.push && { v: f.push, up: 5.5 });
    };
    /* the player's slam lands at (x, y, z) */
    F.slam = function (x, y, z, r) {
      let n = 0;
      for (const f of list) if (f.gone <= 0 && f.s > 0.5 && f.slam && Math.hypot(f.x - x, f.z - z) < r + f.r * f.size && Math.abs(f.y + f.lift - y) < 2.4) { F.hit(f, 'slam'); n++; }
      return n;
    };

    /* ---------- shock waves: { x, y, z, R: how far, v: how fast, h: how tall, color } ---------- */
    const wallG = new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0);
    const waveMat = () => new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color() }, uA: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying float vY; uniform vec3 uC; uniform float uA; void main(){ gl_FragColor = vec4(mix(vec3(1.), uC, smoothstep(0., .45, vY)), pow(1. - vY, .8) * uA);\n#include <colorspace_fragment>\n}' });
    F.wave = function (o) {
      let w = waves.find(q => !q.on); if (!w) { w = { mesh: new THREE.Mesh(wallG, waveMat()) }; w.mesh.renderOrder = 7; w.mesh.frustumCulled = false; W.root.add(w.mesh); waves.push(w); }
      Object.assign(w, { on: true, r: 0.6, R: 10, v: 9, h: 0.95, color: '#CF4C63', hit: false, y: 0 }, o); w.mesh.material.uniforms.uC.value.copy(CS.color(w.color)); w.mesh.visible = true; return w;
    };

    /* ---------- a mark on the floor where something is about to land ---------- */
    const discG = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), hoopG = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2);
    F.mark = function (x, y, z, r, time, color) {
      let m = marks.find(q => !q.on);
      if (!m) { const mk = (g, o) => { const e = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); e.renderOrder = 2; W.root.add(e); return e; }; m = { a: mk(hoopG, 0.85), b: mk(discG, 0.4) }; marks.push(m); }
      Object.assign(m, { on: true, t: 0, time, r }); for (const e of [m.a, m.b]) { e.visible = true; e.position.set(x, y + 0.07, z); e.material.color.copy(CS.color(color || '#CF4C63')); } m.a.scale.setScalar(r); m.b.scale.setScalar(0.01); return m;
    };

    /* ---------- things in the air ----------
       { x, y, z, to: { x, y, z }, time, R: splash radius, r: size, geo, color, from: who threw it, puddle: { r, life, slow, hurt }, land(s) }
       or, for a straight shot, dir: { x, y, z } in metres a second and life. Dash into one to send it back. */
    const ballG = CS.paint(new THREE.IcosahedronGeometry(1, 2), '#FFFFFF'), ballMats = {};
    const ballMat = c => ballMats[c] || (ballMats[c] = CS.mat({ color: c, emissive: c, emissiveIntensity: 0.12 }));
    F.shoot = function (o) {
      const s = Object.assign({ r: 0.42, R: 1.5, g: 18, color: '#CF4C63', t: 0, back: false }, o);
      if (s.to) { s.vx = (s.to.x - s.x) / s.time; s.vz = (s.to.z - s.z) / s.time; s.vy = (s.to.y - s.y) / s.time + (s.g * s.time) / 2; if (!s.noMark) s.mark = F.mark(s.to.x, s.to.y, s.to.z, s.R, s.time, s.color); }
      else { s.g = 0; s.vx = s.dir.x; s.vy = s.dir.y || 0; s.vz = s.dir.z; s.time = s.life || 3; }
      s.mesh = new THREE.Mesh(s.geo || ballG, s.geo ? s.mat || W.mat : ballMat(s.color)); s.mesh.castShadow = true; s.mesh.scale.setScalar(s.geo ? s.scale || 1 : s.r); s.mesh.position.set(s.x, s.y, s.z); W.root.add(s.mesh); shots.push(s); return s;
    };
    const land = s => {
      G.fx.puff(s.x, s.y + 0.1, s.z, { n: 12, v: 4, up: 3, s: 0.24, life: 0.5, c: s.color, fall: 12 }); say(s, 'splat');
      const p = G.player.pos, dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1;
      if (G.playing() && d < s.R + 0.3 && p.y < s.y + 1.3 && p.y > s.y - 1.5 && G.player.hurt <= 0) G.player.bump(dx / d, dz / d);
      if (s.puddle) F.puddle(s.x, s.y, s.z, Object.assign({ color: s.color }, s.puddle));
      if (s.land) s.land(s);
    };
    /* a sticky or scalding patch that dries up. { r, life, slow, slip, hurt, color } */
    F.puddle = function (x, y, z, o) {
      o = Object.assign({ r: 1.6, life: 4.5, slow: 0.45, color: '#CF4C63' }, o);
      const m = new THREE.Mesh(discG, new THREE.MeshLambertMaterial({ color: CS.color(o.color), transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      m.position.set(x, y + 0.045, z); m.receiveShadow = true; m.renderOrder = 1; W.root.add(m);
      const zone = { x, z, r: o.r * 0.9, y0: y - 0.6, y1: y + 0.5, slow: o.slow, slip: o.slip, hurt: o.hurt }; W.zones.push(zone); puddles.push({ m, zone, t: 0, o }); return zone;
    };
    const dropZone = q => { const i = W.zones.indexOf(q.zone); if (i >= 0) W.zones.splice(i, 1); W.root.remove(q.m); q.m.material.dispose(); };
    /* sweeps away everything in the air and on the floor, when a fight starts or ends */
    F.clear = function () {
      shots.splice(0).forEach(s => W.root.remove(s.mesh)); puddles.splice(0).forEach(dropZone);
      waves.forEach(w => { w.on = false; w.mesh.visible = false; }); marks.forEach(m => { m.on = false; m.a.visible = m.b.visible = false; });
    };

    F.update = function (dt) {
      const P = G.player, p = P.pos, live = G.playing() && P.sink <= 0;
      for (const f of list) {
        f.t += dt; if (f.grace > 0) f.grace -= dt;
        if (f.gone > 0) {
          f.gone -= dt; f.s = damp(f.s, 0, 14, dt); f.obj.visible = f.s > 0.02;
          if (f.gone <= 0) { if (Math.hypot(p.x - f.home.x, p.z - f.home.z) < 5) f.gone = 1; else home(f); }
          if (f.obj.visible) f.obj.scale.setScalar(Math.max(0.001, f.s * f.size));
          continue;
        }
        /* when: only about at certain times, such as after dark. It shrinks away, and comes back at home */
        if (f.when && !f.when()) { f.s = damp(f.s, 0, 5, dt); f.obj.visible = f.s > 0.02; if (f.obj.visible) f.obj.scale.setScalar(f.s * f.size); else Object.assign(f, { x: f.home.x, y: f.home.y, z: f.home.z, mode: 0, wait: 1, lift: 0, stun: 0 }); continue; }
        const c = { dx: p.x - f.x, dz: p.z - f.z }; c.d = Math.hypot(c.dx, c.dz); const far = c.d > (f.keep || 75);
        f.obj.visible = !far; if (far && f.ai !== 'patrol') continue;
        f.s = damp(f.s, 1, 6, dt); f.flash = Math.max(0, f.flash - dt * 3);
        c.sees = c.d < f.see && Math.abs(p.y - f.y) < f.seeY && P.hurt <= 0 && live && Math.hypot(p.x - f.area.x, p.z - f.area.z) < f.area.r + 2;
        if (f.stun > 0) { f.stun -= dt; if (f.ai === 'charge') AI.charge(f, dt, c); f.sq = damp(f.sq, 0, 6, dt); } else (typeof f.ai === 'function' ? f.ai : AI[f.ai])(f, dt * CS.HARD.pace, c);
        contact(f, c, live);
        const b = f.bob * f.bounce, dizzy = f.stun > 0 ? Math.sin(f.t * 9) * 0.2 : 0, sh = f.shake ? Math.sin(f.t * 60) * 0.07 : 0, k = f.sq + b * 0.4;
        f.obj.position.set(f.x + sh, f.y + f.lift + b, f.z); f.obj.rotation.set(0, f.yaw, dizzy + Math.sin(f.t * 6.5) * 0.09 * (f.bob > 0 ? 1 : 0));
        const s = f.s * f.size * (1 + f.flash * 0.18); f.obj.scale.set(s * (1 - k * 0.45), s * (1 + k), s * (1 - k * 0.45));
        if (f.pose) f.pose(f, dt, c);
      }

      for (const w of waves) {
        if (!w.on) continue; w.r += w.v * dt; if (w.r > w.R) { w.on = false; w.mesh.visible = false; continue; }
        const k = w.r / w.R; w.mesh.position.set(w.x, w.y + 0.03, w.z); w.mesh.scale.set(w.r, w.h, w.r); w.mesh.material.uniforms.uA.value = 0.92 * smooth(1, 0.72, k);
        if (!w.hit && live && k < 0.93 /* faded out by then */ && P.hurt <= 0) { const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || 1; if (Math.abs(d - w.r) < 0.5 && p.y < w.y + w.h * 0.75 && p.y > w.y - 1.2) { w.hit = true; P.bump(dx / d, dz / d); } }
      }
      for (const m of marks) { if (!m.on) continue; m.t += dt; const k = clamp(m.t / m.time); m.b.scale.setScalar(Math.max(0.01, m.r * k)); if (k >= 1) { m.on = false; m.a.visible = m.b.visible = false; } }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.t += dt; s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt - (s.g * dt * dt) / 2; s.vy -= s.g * dt; s.mesh.position.set(s.x, s.y, s.z); s.mesh.rotation.x += dt * 6; s.mesh.rotation.z += dt * 4;
        let end = false;
        if (s.back) { if (s.t >= s.time) { end = true; if (s.from && !(s.from.gone > 0)) { if (s.from.onReturn) s.from.onReturn(s); else F.hit(s.from, 'return'); } land(s); } }
        else {
          const dx = p.x - s.x, dy = p.y + 0.9 - s.y, dz = p.z - s.z, d = Math.hypot(dx, dy, dz);
          if (live && d < s.r + 1 && s.t > 0.12) {
            if (P.dashing() && s.from && !s.solid) {
              const q = s.from, tx = q.x, ty = q.y + (q.h || 1.5) * 0.6, tz = q.z; s.back = true; s.t = 0; s.time = clamp(Math.hypot(tx - s.x, tz - s.z) / 22, 0.25, 1.2); s.g = 10; s.vx = (tx - s.x) / s.time; s.vz = (tz - s.z) / s.time; s.vy = (ty - s.y) / s.time + (s.g * s.time) / 2; G.sfx('bat'); G.shake(0.2);
              if (s.mark) { s.mark.on = false; s.mark.a.visible = s.mark.b.visible = false; }
            } else if (P.hurt <= 0) { const h = Math.hypot(dx, dz) || 1; P.bump(dx / h, dz / h); if (!s.solid) { land(s); end = true; } }
          }
          if (!end && !s.back && s.t >= s.time) { if (s.to) { s.x = s.to.x; s.y = s.to.y; s.z = s.to.z; land(s); } end = true; }
        }
        if (end) { W.root.remove(s.mesh); shots.splice(i, 1); }
      }
      for (let i = puddles.length - 1; i >= 0; i--) {
        const q = puddles[i]; q.t += dt; const L = q.o.life, k = smooth(0, 0.18, q.t) * smooth(L, L - 0.8, q.t); q.m.scale.setScalar(Math.max(0.01, q.o.r * k)); q.zone.r = q.o.r * 0.9 * k;
        if (q.t >= L) { dropZone(q); puddles.splice(i, 1); }
      }
    };
    return F;
  };
})();
