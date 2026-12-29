/* The Caspersmile ghost, built from the logo: domed top, straight sides, scalloped hem, one smile and no eyes.
   The player wears the frosted aligner case as a backpack. Townsfolk are smaller white ghosts with hats. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, damp, smooth, TAU } = CS;
  const R = 0.78, TOP = 1.8, YD = TOP - R, UNIT = (2 * R) / 28.906;     // UNIT: one logo unit in metres

  /* ---------- shared pieces ---------- */
  let bodyGeo, maskTex, envMap;
  function body() {
    if (bodyGeo) return bodyGeo;
    const n = 64, rings = [], hem = t => 0.17 + 0.15 * Math.cos(8 * t);
    const ring = f => { const r = []; for (let i = 0; i < n; i++) { const t = (i / n) * TAU, [q, y] = f(t); r.push([Math.cos(t) * q, y, Math.sin(t) * q]); } rings.push(r); };
    for (let i = 0; i < 9; i++) { const v = i / 9; ring(t => [R * lerp(1.09, 1, smooth(0, 0.8, v)), lerp(hem(t), YD, v)]); }
    for (let i = 0; i <= 10; i++) { const b = (i / 10) * Math.PI / 2 * 0.985; ring(() => [R * Math.cos(b), YD + R * Math.sin(b)]); }
    return (bodyGeo = CS.loft(rings, false, true));
  }
  /* the smile from the logo as a soft mask: x 4 to 25, y 9.5 to 21.5 in logo units */
  function mask() {
    if (maskTex) return maskTex;
    const c = CS.canvas(1050, 600), g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 1050, 600);
    g.scale(50, 50); g.translate(-4, -9.5); g.fillStyle = '#fff'; g.fill(new Path2D(CS.brand.ghostSmile));
    maskTex = new THREE.CanvasTexture(c); maskTex.anisotropy = 8;
    return maskTex;
  }
  /* a tiny studio for the ghost to reflect */
  CS.makeEnv = function (renderer) {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16);
    CS.paint(g, (x, y) => (y > 0 ? CS.mix('#F3FAFF', '#5DB6FF', smooth(0, 9, y)) : CS.mix('#F3FAFF', '#FF9DA6', smooth(0, -7, y))));
    s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const lamp = (x, y, z, w, h, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    lamp(-4, 7, 4, 5, 3, 5); lamp(6, 4, -3, 2, 5, 3.2);
    const p = new THREE.PMREMGenerator(renderer);
    envMap = p.fromScene(s, 0.02).texture; p.dispose();
  };

  function ghostMat(color, u, envK) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0, envMap, envMapIntensity: envK });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u, { uMask: { value: mask() }, uTime: CS.uni.uTime, uNight: CS.uni.uNight });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform vec3 uDrag; uniform float uTime, uWave;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vO = position;
          float gk = clamp(1. - position.y / ${YD.toFixed(3)}, 0., 1.), ga = atan(position.z, position.x);
          transformed.xz += normalize(position.xz + vec2(1e-5)) * sin(ga * 8. + uTime * 5.) * .05 * gk * uWave;
          transformed.y += sin(ga * 4. - uTime * 4.) * .035 * gk * uWave;
          transformed += uDrag * gk * gk;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform sampler2D uMask; uniform vec2 uSmile; uniform float uNight, uGlowG, uAlpha;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          /* the smile is projected straight onto the front, so it reads exactly like the logo */
          vec2 lg = vec2(vO.x / ${UNIT.toFixed(6)} + 14.45, (${TOP.toFixed(3)} - vO.y) / ${UNIT.toFixed(6)});
          lg = vec2(14.45, 15.4) + (lg - vec2(14.45, 15.4)) / uSmile;
          vec2 su = vec2((lg.x - 4.) / 21., 1. - (lg.y - 9.5) / 12.);
          float inb = step(0., su.x) * step(su.x, 1.) * step(0., su.y) * step(su.y, 1.) * step(0., vO.z);
          float sm = smoothstep(.38, .62, texture2D(uMask, su).r) * inb;
          float lipT = smoothstep(.38, .62, texture2D(uMask, su + vec2(0., .055)).r), lipB = smoothstep(.38, .62, texture2D(uMask, su - vec2(0., .03)).r);
          vec3 ink = mix(vec3(.006, .010, .030), vec3(.020, .032, .085), lipT * lipB);
          diffuseColor.rgb = mix(diffuseColor.rgb * mix(.80, 1., smoothstep(.0, .5, vO.y)), ink, sm);
          diffuseColor.a *= uAlpha;`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectSpecular *= 1. - sm * .85; reflectedLight.directSpecular *= 1. - sm * .6;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .5, sm);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuse * (1. - sm) * uGlowG * (.12 + uNight * .5);');
    };
    m.customProgramCacheKey = () => 'ghost';
    return m;
  }

  /* ---------- hats ---------- */
  const P = (g, c, gl) => CS.paint(g, c, gl);
  /* a wrapped sweet, longer than wide, with stripes that wind round it. It lies along z */
  const twist = (r, long, a, b) => {
    const cols = CS.bands(4), rings = [], J = 18; for (let j = 0; j <= J; j++) { const u = (j / J) * Math.PI, q = Math.max(0.012, Math.sin(u)) * r, z = Math.cos(u) * long; rings.push(cols.at.map(c => { const t = c + z * 2.4; return [Math.cos(t) * q, Math.sin(t) * q, z]; })); }
    return cols.paint(CS.loft(rings, true, true), a, b);
  };
  const HATS = {
    cap: () => [P(CS.spin([[0.6, 0], [0.62, 0.2], [0.72, 0.3], [0.68, 0.42], [0.1, 0.5]], 20), '#0D1440'), P(CS.put(CS.spin([[0.5, 0], [0.5, 0.05]], 20), 0, 0.02, 0.3, 0.16, 0, 0, 1, 1, 0.8), '#0D1440'), P(CS.spin([[0.625, 0.03], [0.632, 0.14]], 20), '#FFC45E')],
    straw: () => [P(CS.spin([[1.02, 0.02], [1.04, 0.07], [0.6, 0.12], [0.56, 0.42], [0.1, 0.52]], 24), '#FFD79A'), P(CS.spin([[0.612, 0.12], [0.592, 0.26]], 24), '#CF4C63')],
    helmet: () => [P(CS.spin([[0.78, 0], [0.8, 0.06], [0.68, 0.08], [0.6, 0.34], [0.36, 0.52], [0.02, 0.58]], 22), '#FA9E57'), P(new THREE.CylinderGeometry(0.15, 0.17, 0.16, 12).rotateX(Math.PI / 2).translate(0, 0.27, 0.64), '#0D1440'), P(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 12).rotateX(Math.PI / 2).translate(0, 0.27, 0.73), '#FFF3CF', 1)],
    sailor: () => [P(CS.spin([[0.5, 0], [0.62, 0.05], [0.64, 0.24], [0.52, 0.26], [0.42, 0.34], [0.02, 0.38]], 20), '#FFFFFF'), P(CS.spin([[0.63, 0.06], [0.645, 0.13]], 20), '#0092FF')],
    night: () => { const g = [P(CS.spin([[0.62, 0], [0.64, 0.16], [0.58, 0.18]], 18), '#FFFFFF')]; for (let i = 0; i < 5; i++) g.push(P(CS.put(CS.spin([[Math.max(0.02, 0.4 - i * 0.1), -0.02], [0.55 - i * 0.1, 0.02], [0.58 - i * 0.1, 0.1], [0.53 - i * 0.1, 0.19], [Math.max(0.02, 0.38 - i * 0.1), 0.25]], 22), 0.05 * i * i * 0.5, 0.15 + i * 0.2, 0, 0, 0, -0.16 * i), i % 2 ? '#FFFFFF' : '#787FF9')); g.push(P(new THREE.IcosahedronGeometry(0.15, 2).translate(0.62, 0.98, 0), '#FFFFFF')); return g; },
    chef: () => [P(CS.spin([[0.5, 0], [0.5, 0.36]], 18), '#FFFFFF'), ...[[0, 0], [0.3, 0.1], [-0.28, 0.14], [0.05, -0.3], [0.02, 0.32]].map(([x, z]) => P(new THREE.IcosahedronGeometry(0.33, 2).translate(x, 0.5, z), '#FFFFFF'))],
    beret: () => [P(CS.put(CS.spin([[0.46, 0], [0.74, 0.1], [0.72, 0.2], [0.3, 0.3], [0.02, 0.31]], 20), 0.08, 0, 0, 0, 0, -0.14), '#CF4C63'), P(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 6).translate(0.12, 0.34, 0), '#CF4C63')],
    scarf: () => [],
    /* won from the keeper: knitted, so it has ribs */
    bobble: () => {
      const knit = (rows, k, c) => { const n = 60; return P(CS.loft(rows.map(([r, y]) => Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, q = r * (1 + k * Math.cos(t * 15)); return [Math.cos(t) * q, y, Math.sin(t) * q]; })), true, true), c); };
      return [knit([[0.62, 0.12], [0.63, 0.3], [0.58, 0.5], [0.46, 0.68], [0.28, 0.8], [0.06, 0.85]], 0.035, '#12B08F'), knit([[0.6, -0.02], [0.69, 0.02], [0.72, 0.12], [0.7, 0.22], [0.6, 0.27]], 0.03, '#FFFFFF'), P(new THREE.IcosahedronGeometry(0.21, 3).translate(0, 0.95, 0), '#FFFFFF')];
    },
    /* for finding every aligner there is: five soft points, each with a ball on it */
    crown: () => {
      const n = 70, at = i => (i / n) * TAU, tip = t => 0.34 + 0.3 * Math.pow(0.5 + 0.5 * Math.cos(t * 5), 1.4), ring = (r, y) => Array.from({ length: n }, (_, i) => { const t = at(i); return [Math.cos(t) * r(t), y(t), Math.sin(t) * r(t)]; }), out = t => 0.62 + tip(t) * 0.16;
      return [P(CS.loft([ring(() => 0.6, () => 0), ring(() => 0.66, () => 0.02), ring(() => 0.66, () => 0.2), ring(t => out(t) - 0.02, t => tip(t) - 0.05), ring(t => out(t) - 0.05, tip), ring(t => out(t) - 0.09, t => tip(t) - 0.05), ring(() => 0.57, () => 0.2), ring(() => 0.56, () => 0)], false, false), '#FFC45E'),
        P(new THREE.TorusGeometry(0.645, 0.055, 8, 40).rotateX(Math.PI / 2).translate(0, 0.08, 0), '#0092FF'), ...Array.from({ length: 5 }, (_, i) => { const t = at((i / 5) * n); return P(new THREE.SphereGeometry(0.085, 14, 10).translate(Math.cos(t) * 0.67, 0.68, Math.sin(t) * 0.67), '#FFFFFF'); })];
    },
    /* won from bosses */
    wrapper: () => { const g = [CS.put(twist(0.4, 0.56, '#FFFFFF', '#F0528E'), 0, 0.36, 0, 0, Math.PI / 2, 0)]; for (const s of [1, -1]) g.push(P(CS.put(CS.spin([[0.08, 0], [0.2, 0.14], [0.36, 0.42], [0.3, 0.44], [0.1, 0.2]], 9), s * 0.44, 0.34, 0, 0, 0, -s * Math.PI / 2, 1, 1, 0.6), '#FFB3CF')); return g; },
    lid: () => [P(CS.spin([[0.66, 0], [0.7, 0.05], [0.68, 0.12], [0.52, 0.3], [0.26, 0.42], [0.1, 0.45]], 26), '#FFFFFF'), P(CS.spin([[0.705, 0.03], [0.71, 0.08], [0.69, 0.11]], 26), '#0092FF'), P(new THREE.SphereGeometry(0.15, 16, 12).translate(0, 0.56, 0), '#0092FF')],
    bells: () => { const g = [P(new THREE.TorusGeometry(0.42, 0.045, 8, 22, Math.PI).translate(0, 0.2, 0), '#0D1440')]; for (const s of [1, -1]) g.push(P(CS.put(CS.spin([[0.36, 0], [0.35, 0.1], [0.24, 0.26], [0.02, 0.33]], 20), s * 0.4, 0.2, 0, 0, 0, -s * 0.42), '#FFC45E')); g.push(P(CS.put(CS.spin([[0.05, 0], [0.05, 0.34], [0.11, 0.36], [0.11, 0.5], [0.02, 0.54]], 10), 0, 0.16, 0), '#0D1440')); return g; },
    shower: () => [P(CS.spin([[0.6, 0.06], [0.63, 0.12], [0.77, 0.24], [0.79, 0.36], [0.7, 0.56], [0.44, 0.73], [0.02, 0.8]], 30), '#EAF7FF'), P(new THREE.TorusGeometry(0.66, 0.075, 8, 30).rotateX(Math.PI / 2).translate(0, 0.06, 0), '#0092FF'),
      ...[[0.3, 0.785, 8, 0], [0.55, 0.7, 7, 0.4], [0.72, 0.44, 4, 0.2]].flatMap(([y, r, n, o]) => Array.from({ length: n }, (_, i) => { const a = o + (i / n) * TAU, q = r - 0.05; return P(new THREE.SphereGeometry(0.095, 12, 8).translate(Math.cos(a) * q, y, Math.sin(a) * q), '#0092FF'); }))]
  };
  CS.HATS = HATS;

  CS.makeGhost = function (o) {
    o = Object.assign({ color: '#0A97FF' }, o);
    const u = { uDrag: { value: new THREE.Vector3() }, uWave: { value: 1 }, uSmile: { value: new THREE.Vector2(1, 1) }, uGlowG: { value: o.glow || 0 }, uAlpha: { value: 1 } };
    const root = new THREE.Group(), tilt = new THREE.Group(), squash = new THREE.Group();
    root.add(tilt); tilt.add(squash);
    const mat = ghostMat(o.color, u, o.pack ? 0.62 : 0.34), shell = new THREE.Mesh(body(), mat);
    shell.castShadow = true; shell.receiveShadow = false; shell.frustumCulled = false;
    const inner = new THREE.Mesh(body(), new THREE.MeshBasicMaterial({ color: CS.mix(o.color, '#0D1440', 0.55), side: THREE.BackSide }));
    inner.scale.set(0.985, 0.995, 0.985);
    squash.add(shell, inner);
    let hat = null;
    const wear = name => {
      if (hat) { squash.remove(hat); hat.geometry.dispose(); hat = null; }
      const list = name && HATS[name] ? HATS[name]() : [];
      if (list.length) { hat = CS.mesh(CS.merge(list), CS.mat()); hat.position.y = TOP - 0.24; hat.receiveShadow = false; squash.add(hat); }
    };
    wear(o.hat);
    let pack = null;
    if (o.pack) {
      const belt = new THREE.Mesh(new THREE.TorusGeometry(R * 1.052, 0.05, 8, 48).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#0D1440' }));
      belt.position.y = 0.6; squash.add(belt);
      pack = CS.makeCase(); pack.open(0);
      pack.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0)));
      pack.group.scale.setScalar(0.56); pack.group.position.set(0, 0.52, -R * 0.9);
      squash.add(pack.group);
    }
    const g = { root, tilt, squash, u, mat, pack, wear, t: Math.random() * 10, stretch: 0, stretchV: 0, lift: 0.22, smile: [1, 1] };
    /* a spring for squash and stretch: hit it with g.kick(n) */
    g.kick = n => { g.stretchV += n; };
    g.update = function (dt, s) {
      s = s || {};
      g.t += dt;
      g.stretchV += (-g.stretch * 190 - g.stretchV * 15) * dt; g.stretch += g.stretchV * dt;
      const k = clamp(g.stretch + (s.stretch || 0), -0.34, 0.42);
      squash.scale.set(1 - k * 0.42, 1 + k, 1 - k * 0.42);
      squash.position.y = g.lift + Math.sin(g.t * 2.4) * 0.055;
      tilt.rotation.x = damp(tilt.rotation.x, s.pitch || 0, 9, dt);
      tilt.rotation.z = damp(tilt.rotation.z, s.roll || 0, 9, dt);
      const d = u.uDrag.value;
      d.x = damp(d.x, s.dragX || 0, 7, dt); d.y = damp(d.y, s.dragY || 0, 7, dt); d.z = damp(d.z, s.dragZ || 0, 7, dt);
      u.uSmile.value.x = damp(u.uSmile.value.x, g.smile[0], 12, dt); u.uSmile.value.y = damp(u.uSmile.value.y, g.smile[1], 12, dt);
    };
    return g;
  };
})();
