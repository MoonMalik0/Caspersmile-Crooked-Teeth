/* Particle emitters: smoke, steam, embers, bubbles, spray, falling petals. The graphics card moves them all, so thousands cost next to nothing.
   They are soft: where one meets something solid it fades out, instead of being cut off in a hard line. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, damp } = CS;
  const MOST = 48;                                   // emitters in one place

  const VERT = `
    attribute vec4 iA, iB, iC, iD, iE, iF, iG; uniform vec4 uEm[${MOST}]; uniform float uTime;
    varying vec2 vUv, vCell; varying vec4 vC; varying vec4 vX; varying float vZ, vK; varying vec3 vP;
    float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
    void main(){
      float life = iB.w, turn = uTime / life + iA.w, loop = step(iF.w, -.5), k = mix((uTime - iF.w) / life, fract(turn), loop), rank = fract(iA.w * 7.13), on = 1.; vec3 at = vec3(0.);
      float s = iA.w * 43. + floor(turn) * loop * 1.71;
      if (loop > .5) { vec4 em = uEm[int(iF.z + .5)]; at = em.xyz; on = smoothstep(rank * .92, rank * .92 + .08, em.w); }
      if (k >= 1. || k < 0. || on <= 0.) { gl_Position = vec4(3., 3., 3., 1.); return; }
      float age = k * life; vec3 v = iB.xyz * (.75 + .5 * h1(s + 3.));
      vec3 p = iA.xyz + at + v * age; p.y += .5 * iF.x * age * age;
      p += iF.y * k * vec3(sin(age * 1.9 + s) + .5 * sin(age * 3.7 + s * 2.3), .3 * sin(age * 2.3 + s * 1.7), cos(age * 1.7 + s * 1.3) + .5 * cos(age * 3.1 + s));
      float big = mix(iC.x, iC.y, 1. - (1. - k) * (1. - k)) * (.7 + .6 * h1(s + 9.)) * on, a = iC.z * age * (h1(s) > .5 ? 1. : -1.) + (iC.z != 0. ? s : 0.);
      vec4 m = viewMatrix * vec4(p, 1.); vec2 q = position.xy; q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); m.xy += q * big;
      gl_Position = projectionMatrix * m; vUv = position.xy + .5; vCell = vec2(mod(iC.w, 4.), floor(iC.w / 4.)); vZ = -m.z; vK = k; vP = p;
      vC = vec4(mix(iD.rgb, iE.rgb, smoothstep(0., .85, k)), iD.a * smoothstep(0., iG.x + .001, k) * smoothstep(1., iG.y, k)); vX = vec4(iE.a, iG.z, iG.w, big);
    }`;
  const FRAG = `
    varying vec2 vUv, vCell; varying vec4 vC, vX; varying float vZ, vK; varying vec3 vP; uniform sampler2D uShape; uniform float uTime, uNight; uniform vec3 fogColor; uniform float fogNear, fogFar;
    DEPTH
    void main(){
      vec4 m = texture2D(uShape, (vCell + clamp(vUv, .02, .98)) * vec2(.25, .5));
      float a = m.r * smoothstep(vK * vK * .75 - .42, vK * vK * .75 + .16, m.g) * vC.a * csSoft(vZ, vX.y) * smoothstep(.4, 1.6, vZ);
      if (a < .004) discard;
      vec3 c = vC.rgb * mix(m.b, 1., vX.x) * vX.z; c *= mix(vec3(1.), vec3(.27, .33, .6), uNight * (1. - vX.x)); c = mix(c, fogColor, smoothstep(fogNear, fogFar, vZ) * (1. - vX.x * .5));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - vX.x));
    }`;

  /* o.n: how many bursts keep at once. Without it the shape is made from the emitters that are added */
  CS.makeEmitters = function (parent, G, o) {
    o = Object.assign({ order: 6 }, o);
    const em = Array.from({ length: MOST }, () => new THREE.Vector4(0, 0, 0, 0)), names = ['iA', 'iB', 'iC', 'iD', 'iE', 'iF', 'iG'];
    const mat = new THREE.ShaderMaterial({
      uniforms: CS.depthUni({ uShape: CS.uni.uShape, uNight: CS.uni.uNight, uEm: { value: em }, fogColor: { value: new THREE.Color() }, fogNear: { value: 90 }, fogFar: { value: 330 } }), vertexShader: VERT, fragmentShader: FRAG.replace('DEPTH', CS.GL.depth).replace('#include', '\n#include'),
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation
    });
    const E = { list: [], mat }, rnd = CS.seeded(77); let mesh = null, stale = true, next = 0, last = -99;
    const flat = c => { const q = CS.color(c); return [q.r, q.g, q.b]; };
    const fill = x => Object.assign({ x: 0, y: 0, z: 0, n: 12, life: 2, shape: 'puff', size: [0.5, 1.4], v: [0, 1, 0], fan: 0.3, r: 0.2, tall: 0, up: 0, wob: 0.2, color: ['#FFFFFF', '#FFFFFF'], a: 0.5, add: 0, glow: 1, soft: 0.8, spin: 0.4, fade: [0.12, 0.45], k: 1, far: 85 }, x);
    /* writes one particle into the seven lists */
    const write = (D, i, q, id, birth) => {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * q.r, w = rnd() * Math.PI * 2, f = rnd() * q.fan, c0 = flat(q.color[0]), c1 = flat(q.color[q.color.length - 1]), cell = CS.SHAPE[q.shape] + (q.shape === 'puff' ? (rnd() * 3) | 0 : 0), j = i * 4, set = (n, ...v) => { for (let k = 0; k < 4; k++) D[n][j + k] = v[k]; };
      set(0, q.x + Math.cos(a) * d, q.y + rnd() * q.tall, q.z + Math.sin(a) * d, rnd()); set(1, q.v[0] + Math.cos(w) * f + (q.out ? (Math.cos(a) * d / (q.r || 1)) * q.out : 0), q.v[1] * (0.8 + rnd() * 0.4), q.v[2] + Math.sin(w) * f + (q.out ? (Math.sin(a) * d / (q.r || 1)) * q.out : 0), q.life * (0.75 + rnd() * 0.5));
      set(2, q.size[0], q.size[1], q.spin, cell); set(3, ...c0, q.a); set(4, ...c1, q.add); set(5, q.up, q.wob, id, birth); set(6, q.fade[0], q.fade[1], q.soft, q.glow);
    };
    const make = n => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
      const D = names.map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute(k, a); return a.array; });
      if (mesh) { mesh.geometry.dispose(); mesh.geometry = g; } else { mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = o.order; parent.add(mesh); }
      return D;
    };
    const build = () => { stale = false; const live = E.list; if (!live.length) return; const D = make(live.reduce((n, e) => n + e.q.n, 0)); let i = 0; live.forEach((e, id) => { for (let j = 0; j < e.q.n; j++) write(D, i++, e.q, id, -1); }); };

    /* { x, y, z, n, life, shape, size: [from, to], v: speed, fan: how far it spreads, r: width of the source, out: pushed outwards, up: pulled up or down, wob, color: [from, to], a, add: 1 is light, 0 is solid, glow, soft: metres, k: 0 to 1, how much of it } */
    /* gives one emitter other colours: [from, to] */
    const tint = (id, c) => { E.list[id].q.color = c; if (stale || !mesh) return; const g = mesh.geometry.attributes, a = flat(c[0]), b = flat(c[c.length - 1]); let i = 0; for (let j = 0; j < id; j++) i += E.list[j].q.n; for (let n = E.list[id].q.n; n--; i++) { g.iD.array.set(a, i * 4); g.iE.array.set(b, i * 4); } g.iD.needsUpdate = g.iE.needsUpdate = true; };
    E.add = x => { if (E.list.length >= MOST) return { k: 0, at: em[0], move() {}, tint() {} }; const e = { q: fill(x), at: em[E.list.length], k: x.k === undefined ? 1 : x.k }; e.move = (a, b, c) => e.at.set(a - e.q.x, b - e.q.y, c - e.q.z, e.at.w); const id = E.list.length; e.tint = c => tint(id, c); E.list.push(e); stale = true; return e; };
    let D = null; if (o.n) { D = make(o.n); D[5].fill(-0.4); for (let i = 0; i < o.n; i++) D[5][i * 4 + 3] = -0.4; D[1].fill(1e-3); }
    /* a single puff of n particles, now */
    E.burst = x => { const q = fill(x); if (G.calm) q.n = Math.ceil(q.n / 2); for (let j = 0; j < q.n; j++) { write(D, next, q, 0, CS.uni.uTime.value); next = (next + 1) % o.n; } names.forEach(k => { mesh.geometry.attributes[k].needsUpdate = true; }); last = CS.uni.uTime.value + q.life * 1.4; };
    E.update = () => {
      if (stale) build(); if (!mesh) return; if (o.n) mesh.visible = CS.uni.uTime.value < last;
      const f = G.sceneRoot.fog, u = mat.uniforms, p = G.view ? G.cam.cam.position : G.player.pos; if (f) { u.fogColor.value.copy(f.color); u.fogNear.value = f.near; u.fogFar.value = f.far; }
      for (const e of E.list) { const far = G.view ? 0 : Math.hypot(p.x - e.q.x - e.at.x, p.z - e.q.z - e.at.z); e.at.w = clamp(e.k) * (far > e.q.far ? 0 : 1); }
    };
    return E;
  };
})();
