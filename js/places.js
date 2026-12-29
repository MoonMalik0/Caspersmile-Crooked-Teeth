/* Everywhere an aligner can hide, and the moving parts that get you there.
   Each builder returns { update(dt, t) } and may add colliders, things to use, and items. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, TAU, ease } = CS;
  const P = (g, c, glow) => CS.paint(g, c, glow);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  /* ---------- shared shapes and water ---------- */
  function rock(r, seed, sy, c0, c1) {
    const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.78 + 0.44 * CS.noise(x / r * 1.6 + seed * 7.1 + 40, (y + z * 1.7) / r * 1.4 + seed * 3.3 + 40);
      p.setXYZ(i, x * k, y * k * (sy || 0.8), z * k);
    }
    g.computeVertexNormals();
    return P(g, (x, y) => CS.mix(c0, c1, smooth(-r * 0.4, r * 0.7, y)));
  }
  /* a surface from fn(u, v) -> [x, y, z], with uvs */
  function sheet(fn, nu, nv) {
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const NOISE = `float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
  const VUV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  /* two sheets of noise fall at different speeds, a third pushes them sideways, and the sheet itself ripples */
  const fallMat = (rx, ry, speed, edge) => new THREE.ShaderMaterial({
    uniforms: CS.depthUni({ uNight: CS.uni.uNight, uFade: { value: 1 } }), transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: 'varying vec2 vUv; varying float vZ; uniform float uTime; uniform sampler2D uNoise; void main(){ vUv = uv; vec3 p = position + normal * (texture2D(uNoise, vec2(uv.x * .31, uv.y * .5 + uTime * .22)).r - .5) * .34 * smoothstep(1., .75, uv.y) * smoothstep(0., .1, uv.y); vec4 v = modelViewMatrix * vec4(p, 1.); vZ = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying vec2 vUv; varying float vZ; uniform float uTime, uNight, uFade; uniform sampler2D uNoise; ${CS.GL.depth}
      void main(){
        vec2 q = vec2(vUv.x * ${(rx / 4).toFixed(3)}, vUv.y * ${(ry / 4).toFixed(3)}); q.x += (texture2D(uNoise, q * .6 + vec2(0., uTime * ${(speed * 0.09).toFixed(3)})).r - .5) * .55;
        float a = texture2D(uNoise, vec2(q.x, q.y + uTime * ${(speed / 4).toFixed(3)})).r, b = texture2D(uNoise, vec2(q.x * 2.1 + .4, q.y * 1.5 + uTime * ${(speed * 0.4).toFixed(3)})).a;
        float n = a * .6 + b * .4; vec3 c = mix(vec3(.36, .76, 1.), vec3(1.), smoothstep(.38, .62, n));
        c = mix(c, c * vec3(.35, .47, .95), uNight);
        float e = ${edge ? 'smoothstep(0., .07, vUv.x) * smoothstep(1., .93, vUv.x)' : '1.'};
        gl_FragColor = vec4(c, (.56 + .42 * smoothstep(.4, .6, n)) * e * uFade * mix(.25, 1., csSoft(vZ, .7)));
        #include <colorspace_fragment>
      }`
  });
  const poolMat = r => new THREE.ShaderMaterial({
    uniforms: { uTime: CS.uni.uTime, uNight: CS.uni.uNight, uNoise: CS.uni.uNoise }, vertexShader: VUV,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uNight; uniform sampler2D uNoise;
      void main(){
        vec2 p = (vUv - .5) * ${(r * 2).toFixed(1)}; float d = length(p); vec2 q = p * .2 + (texture2D(uNoise, p * .09 + uTime * .02).rg - .5) * .16; float n = texture2D(uNoise, q + uTime * .03).r, net = min(texture2D(uNoise, q * .8 - uTime * .022).b, texture2D(uNoise, q * .93 + uTime * .017 + .3).b);
        float w = smoothstep(.12, .0, abs(fract(d * .55 - uTime * .35 + n * .2) - .5)) * smoothstep(${r.toFixed(1)}, ${(r * 0.3).toFixed(1)}, d);
        vec3 c = mix(vec3(.23, .70, 1.), vec3(.56, .89, 1.), n) + w * .3 + net * .34; c = mix(c, vec3(1.), smoothstep(${(r * 0.93).toFixed(2)}, ${r.toFixed(2)}, d + n * .25) * .8);
        gl_FragColor = vec4(mix(c, c * vec3(.16, .26, .62), uNight), 1.);
        #include <colorspace_fragment>
      }`
  });
  const smileTex = () => {
    const c = CS.canvas(256, 256), g = c.getContext('2d');
    g.translate(128, 128); g.scale(11, 11); g.translate(-14.35, -15.6); g.fillStyle = '#FFFFFF'; g.fill(new Path2D(CS.brand.ghostSmile));
    return CS.texture(c);
  };
  /* sun and moon, side by side, for the bells and labels */
  const skyIcons = () => {
    const c = CS.canvas(512, 256), g = c.getContext('2d');
    const disc = (x, bg) => { g.fillStyle = bg; g.beginPath(); g.arc(x, 128, 122, 0, TAU); g.fill(); };
    disc(128, '#0092FF'); g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(128, 128, 42, 0, TAU); g.fill();
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 15; g.lineCap = 'round';
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.beginPath(); g.moveTo(128 + Math.cos(a) * 63, 128 + Math.sin(a) * 63); g.lineTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84); g.stroke(); }
    disc(384, '#0D1440'); g.save(); g.translate(384, 122); g.scale(8.6, 8.6); g.rotate(-0.5); g.translate(-14.35, -15.6); g.fillStyle = '#FFFFFF'; g.fill(new Path2D(CS.brand.ghostSmile)); g.restore();
    return CS.texture(c);
  };

  CS.buildPlaces = function (scene, town, G) {
    const L = CS.PLACES, H = CS.heightAt, rnd = CS.rng(2031), M = CS.mat({ see: 1 });
    const parts = [], uses = [], items = {}, api = { uses, items, updates: parts };
    const add = (m, x, y, z) => { if (x !== undefined) m.position.set(x, y, z); scene.add(m); return m; };
    const solid = (list, cast) => CS.mesh(CS.merge(list), M, cast);
    const smile = smileTex(), icons = skyIcons();

    /* ================= Smile Square: the fountain ================= */
    {
      const x = L.square.x, z = L.square.z - 3, y = H(x, z);
      add(solid([
        P(CS.spin([[3.7, -0.5], [3.7, 0.52], [3.58, 0.72], [3.1, 0.72], [3, 0.55], [3, 0.2]], 40), (a, b) => CS.mix('#F6C6C2', '#FFFFFF', smooth(-0.2, 0.6, b))),
        P(CS.spin([[0.95, 0.2], [0.5, 0.75], [0.4, 1.45], [0.7, 1.75], [1.42, 1.98], [1.5, 2.12], [1.36, 2.12], [0.9, 1.98]], 28), '#FFFFFF'),
        P(CS.spin([[1.51, 1.99], [1.53, 2.06]], 28), '#0092FF')
      ]), x, y, z);
      add(new THREE.Mesh(new THREE.CircleGeometry(3.05, 40).rotateX(-Math.PI / 2), poolMat(3.05)), x, y + 0.5, z);
      const cur = new THREE.Mesh(sheet((u, v) => { const a = u * TAU, r = lerp(1.48, 2.25, Math.sqrt(v)); return [Math.cos(a) * r, lerp(2.1, 0.5, v * v * 0.6 + v * 0.4), Math.sin(a) * r]; }, 36, 8), fallMat(22, 2.4, -1.5));
      cur.renderOrder = 2; add(cur, x, y, z);
      CS.col.add({ type: 'cyl', x, z, r: 3.7, y0: y - 1, y1: y + 0.72 });
      CS.col.add({ type: 'cyl', x, z, r: 1.35, y0: y - 1, y1: y + 2.1, thin: true });
      items.square = { kind: 'day', place: 'Over the fountain', pos: () => V3(x, y + 3.5, z) };
    }

    /* ================= bells: ring one to swap day and night ================= */
    {
      const spots = [[6, 43.2, -0.2], [44.6, 12.2, 0.4], [-44.4, 8.2, -0.5], [-40.6, -52.6, -0.8], [38.4, -25.4, 1.1]], bells = [];
      const post = CS.merge([
        P(CS.spin([[0.3, -0.2], [0.3, 0.22], [0.15, 0.34], [0.13, 3]], 10).translate(-0.85, 0, 0), '#FFFFFF'),
        P(CS.spin([[0.3, -0.2], [0.3, 0.22], [0.15, 0.34], [0.13, 3]], 10).translate(0.85, 0, 0), '#FFFFFF'),
        P(CS.roundBox(2.3, 0.26, 0.34, 0.1).translate(0, 3.02, 0), '#0092FF')
      ]);
      const bellG = CS.merge([
        P(CS.spin([[0.56, -1.02], [0.58, -0.94], [0.42, -0.62], [0.34, -0.25], [0.2, -0.08], [0.02, -0.04]], 22), (a, b) => CS.mix('#F2A33A', '#FFD983', smooth(-1, -0.1, b))),
        P(new THREE.SphereGeometry(0.13, 10, 8).translate(0, -1.08, 0), '#C97B2A')
      ]);
      const mk = (i, back) => { const g = new THREE.CircleGeometry(0.6, 32), a = g.attributes.uv; for (let k = 0; k < a.count; k++) a.setX(k, a.getX(k) * 0.5 + i * 0.5); if (back) g.rotateY(Math.PI); return g; };
      const disc = [[mk(0), mk(0, 1)], [mk(1), mk(1, 1)]], dm = new THREE.MeshBasicMaterial({ map: icons, transparent: true });
      for (const [x, z, ry] of spots) {
        const g = new THREE.Group(), y = H(x, z); g.position.set(x, y, z); g.rotation.y = ry;
        g.add(CS.mesh(post, M));
        const b = CS.mesh(bellG, M); b.position.y = 2.92; g.add(b);
        const faces = disc.map((pair, i) => pair.map((ge, f) => { const m = new THREE.Mesh(ge, dm); m.position.set(0, 3.72, f ? -0.02 : 0.02); g.add(m); return m; }));
        scene.add(g);
        const o = { x, y, z, b, faces, swing: 0 }; bells.push(o);
        for (const s of [-0.85, 0.85]) CS.col.add({ type: 'cyl', x: x + Math.cos(ry) * s, z: z - Math.sin(ry) * s, r: 0.22, y0: y - 1, y1: y + 3.1, thin: true });
        uses.push({ x, y, z, r: 2.9, top: 4.75, verb: 'Ring', label: () => (G.night > 0.5 ? 'Ring for daylight' : 'Ring for nightfall'), ready: () => !G.turning, act: () => { o.swing = 1; G.ring(o); } });
      }
      api.bells = bells;
      parts.push((dt, t) => bells.forEach(o => {
        o.swing = damp(o.swing, 0, 0.9, dt); o.b.rotation.x = Math.sin(t * 7.5) * o.swing * 0.75;
        const moon = G.night > 0.5 ? 0 : 1;                 // show what ringing would bring
        o.faces.forEach((pair, i) => pair.forEach(m => (m.visible = i === moon)));
      }));
    }

    /* ================= bubble-gum pads: bounce up to the roofs ================= */
    {
      const geo = CS.merge([P(CS.spin([[1.72, -0.3], [1.74, 0.06], [1.5, 0.16]], 28), '#FFFFFF'), P(CS.spin([[1.5, 0.1], [1.42, 0.38], [1.05, 0.62], [0.5, 0.74], [0.02, 0.77]], 28), (a, b) => CS.mix('#F0528E', '#FF9BC4', smooth(0.1, 0.75, b)))]);
      const pads = [], pad = (x, z, v) => {
        const y = H(x, z), m = add(CS.mesh(geo, M), x, y, z), o = { m, k: 0, kv: 0 }; pads.push(o);
        CS.col.add({ type: 'cyl', x, z, r: 1.5, y0: y - 1, y1: y + 0.5, oneWay: true, bounce: v, land: () => { o.kv = -9; G.sfx('boing'); } });
      };
      const by = (i, d, v, along) => { const h = town.houses[i], q = CS.arch.off(h.s + (along || 0), d); pad(q.x, q.z, v); };
      by(12, 8.6, 30.5); by(2, 8.4, 30); by(7, 8.2, 31.5, 0.02); by(5, -7.6, 30.5); by(10, -7.8, 30);
      pad(L.isle.x - 2.2, L.isle.z - 2.4, 25);
      pad(L.skerry.x + 2.3, L.skerry.z + 2.1, 34);          // the quick way home from the far rock
      parts.push(dt => pads.forEach(o => { o.kv += (-o.k * 260 - o.kv * 13) * dt; o.k += o.kv * dt; const k = clamp(o.k, -0.6, 0.6); o.m.scale.set(1 - k * 0.3, 1 + k, 1 - k * 0.3); }));
    }

    /* ================= the mint garden: one bud is hiding something ================= */
    {
      const C = L.garden, y0 = H(C.x, C.z);
      /* leaf: a folded, toothed mint leaf lying along +z */
      const leafG = sheet((u, v) => {
        const a = (u - 0.5) * 2, w = Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.04)), 0.72) * 0.62 * (1 + 0.07 * Math.sin(v * 46));
        return [a * w, 0.34 * Math.sin(v * 2.3) - v * v * 0.42 + Math.abs(a) * 0.16 * w, v * 2.1];
      }, 6, 16);
      P(leafG, (x, y, z) => CS.mix('#23A884', '#9DF0D3', clamp(Math.abs(x) * 1.15 + z * 0.12)));
      const leaves = [], stems = [], mat = CS.mat({ side: THREE.DoubleSide, sway: 0.03, bend: true, see: 2 });
      const plant = (x, z, h, sc) => {
        const y = H(x, z); stems.push({ m: CS.matrix(x, y - 0.2, z, 0, 0, 0, sc, h, sc) });
        const n = Math.round(h * 1.5);
        for (let i = 0; i < n; i++) for (const f of [0, Math.PI]) { const k = i / n; leaves.push({ m: CS.matrix(x, y + 0.5 + k * h * 0.95, z, -0.18 - k * 0.5, i * 1.57 + f, 0, sc * lerp(1.7, 0.75, k)) }); }
        CS.col.add({ type: 'cyl', x, z, r: 0.35, y0: y - 1, y1: y + h, thin: true, leafy: sc * 1.9 });
      };
      for (let i = 0; i < 7; i++) { const a = 0.35 + (i / 7) * TAU, r = 14.2; if (Math.cos(a) < -0.86) continue; plant(C.x + Math.cos(a) * r, C.z + Math.sin(a) * r, 4.2 + rnd() * 2.2, 1.25 + rnd() * 0.3); }
      plant(C.x + 0.3, C.z - 0.4, 6.8, 1.55);
      scene.add(CS.instances(leafG, mat, leaves), CS.instances(P(new THREE.CylinderGeometry(0.1, 0.17, 1, 7).translate(0, 0.5, 0), '#2C9C7E'), M, stems));
      /* low hedges in two broken rings */
      const hedge = [], hg = CS.merge([[0, 0.55, 0, 0.95], [0.55, 0.42, 0.2, 0.7], [-0.55, 0.45, -0.15, 0.72]].map(([x, y, z, r]) => P(new THREE.IcosahedronGeometry(r, 2).translate(x, y, z), (a, b) => CS.mix('#2BAE8C', '#A5F2D8', smooth(0, 1.4, b)))));
      const ringH = (r, n, gaps) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; if (gaps.some(g => Math.abs(CS.angDiff(a, g)) < 0.36)) continue; const x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r; hedge.push({ m: CS.matrix(x, H(x, z) - 0.1, z, 0, a, 0, 0.95 + rnd() * 0.2) }); CS.col.add({ type: 'cyl', x, z, r: 0.85, y0: 0, y1: H(x, z) + 1.15 }); } };
      ringH(6.6, 24, [0.4, 2.5, 4.6]); ringH(12, 42, [Math.PI, 1.35, 5.2]);
      scene.add(CS.instances(hg, M, hedge));
      /* buds */
      const petal = sheet((u, v) => { const a = (u - 0.5) * 1.62 * Math.pow(Math.sin(Math.PI * (v * 0.84 + 0.13)), 0.4), r = 0.98 * Math.sin(Math.PI * (v * 0.86 + 0.1)) + 0.02; return [Math.sin(a) * r, v * 2.15, Math.cos(a) * r]; }, 8, 12);
      P(petal, (x, y) => CS.mix('#A39BFF', '#FFFFFF', smooth(0.2, 2, y)));
      const spotsB = [[-9.2, 1.5], [-3.5, 9], [5, 8.4], [9.4, -1], [4, -9], [-5, -8.4], [2.9, 2.6]], buds = [];
      const pm = new THREE.InstancedMesh(petal, CS.mat({ side: THREE.DoubleSide }), spotsB.length * 5); pm.castShadow = pm.receiveShadow = true; pm.frustumCulled = false;
      const base = CS.merge([P(CS.spin([[0.5, 0], [0.62, 0.14], [0.3, 0.34]], 12), '#2BAE8C'), ...[0, 1, 2, 3].map(i => P(CS.put(leafG.clone(), 0, 0.12, 0, 0, i * 1.57 + 0.4, 0, 0.62), '#4CCBA4'))]);
      const bases = [];
      spotsB.forEach(([dx, dz], i) => {
        const x = C.x + dx, z = C.z + dz, y = H(x, z); bases.push({ m: CS.matrix(x, y, z) });
        buds.push({ i, x, y, z, open: 0, want: 0, wob: 0, c: CS.col.add({ type: 'cyl', x, z, r: 0.95, y0: y - 1, y1: y + 2, thin: true }) });
      });
      scene.add(pm, CS.instances(base, CS.mat({ side: THREE.DoubleSide }), bases));
      const pose = b => { for (let k = 0; k < 5; k++) { const q = new THREE.Matrix4().makeRotationY((k / 5) * TAU + b.i).multiply(new THREE.Matrix4().makeRotationX(b.open * 1.12 + Math.sin(b.wob * 30 + k) * b.wob * 0.12)); pm.setMatrixAt(b.i * 5 + k, q.premultiply(new THREE.Matrix4().makeTranslation(b.x, b.y + 0.16, b.z))); } pm.instanceMatrix.needsUpdate = true; };
      buds.forEach(pose);
      api.buds = buds; api.budWith = Math.floor(Math.random() * buds.length);
      api.openBud = (b, quiet) => {
        if (b.want) return; b.want = 1; b.c.y1 = b.y + 0.4;
        if (quiet) { b.open = 1; pose(b); return; }
        G.sfx('bud');
        if (b.i === api.budWith) G.toast('That is the one.'); else G.budMints(b);
      };
      parts.push(dt => {
        const p = G.player.pos;
        for (const b of buds) {
          const d = Math.hypot(p.x - b.x, p.z - b.z);
          if (!b.want && d < 1.95 && p.y < b.y + 2.4) api.openBud(b);
          const hum = b.i === api.budWith && !b.want && d < 11 ? 0.10 + 0.12 * Math.max(0, Math.sin(CS.uni.uTime.value * 4)) : 0;
          if (b.open < b.want - 0.001 || hum > 0 || b.wob > 0.002) { b.open = damp(b.open, b.want, 5, dt); b.wob = hum; pose(b); }
        }
      });
      items.garden = { kind: 'day', place: 'In a mint bud', unlocked: () => buds[api.budWith].want === 1, hint: () => { const b = buds[api.budWith]; return V3(b.x, b.y + 2, b.z); }, pos: () => { const b = buds[api.budWith]; return V3(b.x, b.y + 1.25 + b.open * 0.7, b.z); } };
      CS.addSign(41.4, 3.6, [['Mint garden', 58, 8], ['The falls', 40, -30]]);
    }

    /* ================= the tallest roof ================= */
    items.roof = {
      kind: 'day', place: 'On the big corner roof',
      pos: () => { const h = town.houses[12]; return V3(0, CS.toothRoof(h.T, h.w, h.d, h.h, 0, 0) + 1.8, 0).applyMatrix4(h.tilt.matrixWorld); }
    };

    /* ================= the harbour: drifting lozenges ================= */
    {
      const cols = ['#FF9BC4', '#8FE8CE', '#FFD08A', '#B9B3FF', '#8FD3FF'], loz = [];
      const mk = c => CS.merge([P(CS.spin([[1.5, -0.42], [1.78, -0.28], [1.84, -0.05], [1.74, 0.14], [1.5, 0.2]], 30), (x, y) => CS.mix(c, '#FFFFFF', smooth(-0.1, 0.25, y) * 0.35))]);
      const dm = new THREE.MeshLambertMaterial({ map: smile, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
      [[16, 3.2, 0.62, 0], [11.4, 3.6, 0.55, 2], [6.8, 3.4, 0.66, 4], [2.3, 2.6, 0.5, 1]].forEach(([z, amp, w, ph], i) => {
        const g = new THREE.Group(); g.add(CS.mesh(mk(cols[i]), M));
        const d = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24).rotateX(-Math.PI / 2), dm); d.position.y = 0.215; g.add(d); scene.add(g);
        const c = CS.col.add({ type: 'cyl', x: 0, z, r: 1.7, y0: -1, y1: 0.55, oneWay: true, move: V3(0, 0, 0), land: () => { l.dip = 0.22; } });
        const l = { g, c, z, amp, w, ph, dip: 0 }; loz.push(l);
      });
      parts.push((dt, t) => loz.forEach(l => {
        const x = Math.sin(t * l.w + l.ph) * l.amp, y = 0.35 + Math.sin(t * 1.3 + l.ph) * 0.06 - l.dip; l.dip = damp(l.dip, 0, 3, dt);
        l.c.move.set(x - l.c.x, y + 0.2 - l.c.y1, 0); l.c.x = x; l.c.y1 = y + 0.2; l.g.position.set(x, y, l.z);
        l.g.rotation.set(Math.sin(t + l.ph) * 0.03, 0, Math.cos(t * 0.9 + l.ph) * 0.03);
      }));
      const x = L.isle.x, z = L.isle.z;
      items.isle = { kind: 'day', place: 'On the harbour isle', pos: () => V3(x + 1, H(x + 1, z) + 1.5, z) };
      add(solid([rock(0.9, 1, 0.7, '#E98292', '#FFC3C3').translate(-3.2, 0.2, 1.8), rock(0.6, 2, 0.8, '#E98292', '#FFC3C3').translate(3, 0.1, 2.2), rock(0.7, 3, 0.7, '#E98292', '#FFC3C3').translate(2.8, 0.15, -2.4)]), x, H(x, z), z);
    }

    /* ================= the sugar quarry ================= */
    {
      const C = L.quarry, tint = ['#FFB3D9', '#C9C2FF', '#BFE8FF', '#FFC9E4'], prism = (h, r, c) => {
        const g = CS.merge([P(new THREE.CylinderGeometry(r, r * 1.08, h, 6).toNonIndexed().translate(0, h / 2, 0), c), P(new THREE.ConeGeometry(r, r * 1.1, 6).toNonIndexed().translate(0, h + r * 0.55, 0), CS.mix(c, '#FFFFFF', 0.45))]);
        const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
      };
      const cluster = c => CS.merge([[0, 0, 2.4, 0.5, 0, 0], [0.7, 0.2, 1.5, 0.36, 0.1, -0.4], [-0.6, 0.3, 1.7, 0.38, 0.2, 0.42], [0.1, -0.65, 1.2, 0.3, -0.45, 0], [0.15, 0.7, 1, 0.28, 0.5, -0.05]].map(([x, z, h, r, rx, rz]) => CS.put(prism(h, r, c), x, -0.25, z, rx, 0, rz)));
      const lists = tint.map(() => []);
      for (let i = 0; i < 26; i++) {
        const a = 0.75 + (i / 25) * (TAU - 1.5), r = 11.6 + rnd() * 1.6 + (i % 3 === 0 ? 3.4 : 0); if (Math.abs(CS.angDiff(a, Math.PI)) < 0.3) continue;
        const x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r, s = 0.75 + rnd() * 1.1;
        lists[i % 4].push({ m: CS.matrix(x, H(x, z) - 0.1, z, (rnd() - 0.5) * 0.4, rnd() * TAU, (rnd() - 0.5) * 0.4, s) });
        if (r < 13.5) CS.col.add({ type: 'cyl', x, z, r: 0.85 * s, y0: 0, y1: H(x, z) + 2.4 * s, thin: true });
      }
      const cm = CS.mat({ emissive: '#5A3FB0', emissiveIntensity: 0.18 });
      lists.forEach((l, i) => l.length && scene.add(CS.instances(cluster(tint[i]), cm, l)));

      /* the sugar wall: dash through it */
      const S = 1.46, cube = P(CS.roundBox(S, S, S, 0.16), (x, y, z) => CS.mix('#FFFFFF', '#F3D9F0', CS.noise(x * 9 + 20, (y + z) * 9 + 20) * 0.7));
      const wx = C.x - 11.6, wz = C.z, y = H(wx, wz), cubes = [];
      const im = new THREE.InstancedMesh(cube, M, 9); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
      for (let i = 0; i < 9; i++) cubes.push({ p: V3(wx, y + S / 2 + Math.floor(i / 3) * S, wz + ((i % 3) - 1) * S), v: V3(0, 0, 0), r: V3(0, (rnd() - 0.5) * 0.1, 0), w: V3(0, 0, 0), s: 1 });
      const setC = () => { cubes.forEach((c, i) => im.setMatrixAt(i, CS.matrix(c.p.x, c.p.y, c.p.z, c.r.x, c.r.y, c.r.z, Math.max(c.s, 0.0001)))); im.instanceMatrix.needsUpdate = true; };
      setC();
      const wall = CS.col.add({ type: 'box', x: wx, z: wz, hx: S / 2, hz: S * 1.6, yaw: 0, y0: y - 1, y1: y + S * 3, tag: 'sugar' });
      let broken = 0;
      api.breakWall = quiet => {
        if (broken) return; broken = 0.001; wall.on = false; api.wallBroken = true;
        if (quiet) { cubes.forEach(c => (c.s = 0)); broken = 9; setC(); return; }
        G.sfx('crunch'); G.shake(0.5);
        const d = G.player.vel; cubes.forEach(c => { c.v.set(d.x * (0.3 + rnd() * 0.5) + (rnd() - 0.5) * 6, 5 + rnd() * 7, d.z * 0.4 + (rnd() - 0.5) * 9); c.w.set((rnd() - 0.5) * 12, (rnd() - 0.5) * 12, (rnd() - 0.5) * 12); });
      };
      wall.hit = () => { if (G.player.dashing()) api.breakWall(); else G.tip('sugar', 'Sugar wall. Dash straight through it.'); };
      parts.push(dt => {
        if (!broken || broken > 2) return; broken += dt;
        for (const c of cubes) { c.v.y -= 26 * dt; c.p.addScaledVector(c.v, dt); c.r.x += c.w.x * dt; c.r.z += c.w.z * dt; if (c.p.y < y + S / 2) { c.p.y = y + S / 2; c.v.y *= -0.35; c.v.x *= 0.6; c.v.z *= 0.6; } c.s = 1 - smooth(1.1, 1.9, broken); }
        setC();
      });
      /* loose cubes to hop on */
      const loose = [[4, -7, 0, 0.3], [5.4, -6.6, 0, 1], [4.7, -6.8, 1, 0.6], [-4, 7.4, 0, 0.2], [-2.4, 8, 0, 0.9]].map(([dx, dz, l, ry]) => { const x = C.x + dx, z = C.z + dz, yy = H(x, z) + S / 2 - 0.05 + l * S; CS.col.add({ type: 'box', x, z, hx: S / 2, hz: S / 2, yaw: ry, y0: yy - S / 2, y1: yy + S / 2 }); return { m: CS.matrix(x, yy, z, 0, ry) }; });
      scene.add(CS.instances(cube.clone(), M, loose));
      items.quarry = { kind: 'day', place: 'Behind the sugar wall', pos: () => V3(C.x - 15.8, y + 1.5, C.z) };
      CS.addSign(-41.2, 0.6, [['Sugar quarry', -58, 4], ['The brush', -40, -46]]);
    }

    /* ================= the brush lighthouse, its bridge, and the floss ================= */
    {
      const C = L.brush, y0 = H(C.x, C.z), top = y0 + 19.6, face = Math.atan2(-C.x, 20 - C.z);      // bristles face the town
      const blue = '#0092FF', w = '#FFFFFF';
      const handle = [
        P(CS.spin([[3.5, -0.6], [3.5, 0.6], [3.3, 0.85], [1.9, 0.9]], 36), (a, b) => CS.mix('#F6C6C2', w, smooth(-0.3, 0.7, b))),
        P(CS.spin([[1.72, 0.8], [1.78, 3], [1.62, 7], [1.74, 10.5], [1.35, 14.5], [0.82, 17.6], [0.66, 20], [0.66, 23]], 30), (x, y) => (Math.abs(((y + 100) % 6) - 3) < 1 && y < 13 ? CS.color(blue) : CS.color(w))),
        P(CS.spin([[1.2, 19.1], [3.5, 19.35], [3.62, 19.5], [3.62, 19.66], [3.4, 19.7], [0.7, 19.7]], 36), w),
        P(CS.put(CS.roundBox(2.9, 7.6, 1.15, 0.55, 3), 0, 25.6, -0.1), w),
        P(CS.put(CS.roundBox(2.5, 0.5, 0.3, 0.12), 0, 21.7, 0.42), blue)
      ];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 3; c++) handle.push(P(CS.put(CS.roundBox(0.66, 0.74, 1.25, 0.2), (c - 1) * 0.8, 22.75 + r * 0.94, 1.02), (r + c) % 2 ? '#8FD3FF' : r % 3 ? w : blue));
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; if (Math.abs(CS.angDiff(a, Math.PI / 2)) < 0.42) continue; handle.push(P(CS.put(CS.spin([[0.07, 0], [0.07, 0.95], [0.13, 1], [0.02, 1.15]], 6), Math.cos(a) * 3.4, 19.68, Math.sin(a) * 3.4), blue)); }
      const body = solid(handle); body.rotation.y = face; add(body, C.x, y0, C.z);
      CS.col.add({ type: 'cyl', x: C.x, z: C.z, r: 3.4, y0: y0 - 2, y1: y0 + 0.85 });
      CS.col.add({ type: 'cyl', x: C.x, z: C.z, r: 1.72, y0: y0 - 2, y1: y0 + 13 });
      CS.col.add({ type: 'cyl', x: C.x, z: C.z, r: 1.1, y0: y0 + 12, y1: y0 + 30 });
      CS.col.add({ type: 'box', x: C.x + Math.sin(face) * 0.4, z: C.z + Math.cos(face) * 0.4, hx: 1.5, hz: 1.35, yaw: face, y0: y0 + 21.6, y1: y0 + 29.6 });
      CS.col.add({ type: 'cyl', x: C.x, z: C.z, r: 3.5, y0: top - 0.5, y1: top + 0.1, oneWay: true });
      /* steps made of bristle tufts */
      const stepG = CS.merge([P(CS.spin([[1.0, -0.3], [1.22, -0.18], [1.24, 0.02], [1.1, 0.08]], 22), w), ...Array.from({ length: 12 }, (_, i) => P(CS.put(new THREE.CylinderGeometry(0.17, 0.13, 0.6, 7), Math.cos((i / 12) * TAU) * 0.82, -0.52, Math.sin((i / 12) * TAU) * 0.82), i % 2 ? '#8FD3FF' : blue)), P(new THREE.CylinderGeometry(0.4, 0.3, 0.55, 9).translate(0, -0.5, 0), w)]);
      const steps = [], n = 9, a0 = -face + 2.5;
      for (let i = 0; i < n; i++) {
        const a = a0 + i * 0.86, r = 3.35, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r, y = y0 + 2.75 + i * 1.98;
        steps.push({ m: CS.matrix(x, y - 0.08, z, 0, a, 0) }); CS.col.add({ type: 'cyl', x, z, r: 1.2, y0: y - 0.5, y1: y, oneWay: true });
      }
      scene.add(CS.instances(stepG, M, steps)); api.steps = { a0, n, y0 };
      const ax = C.x + Math.sin(face + 2.2) * 2.3, az = C.z + Math.cos(face + 2.2) * 2.3;
      items.brush = { kind: 'day', place: 'On top of the brush', pos: () => V3(ax, top + 1.35, az) };

      /* its beam, at night */
      const beamM = new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: VUV, fragmentShader: 'varying vec2 vUv; uniform float uA; void main(){ gl_FragColor = vec4(1., .86, .62, pow(clamp(1. - vUv.y, 0., 1.), 1.6) * uA); }' });
      const beam = new THREE.Group(); beam.position.set(C.x, y0 + 30.2, C.z);
      for (const f of [0, Math.PI]) { const m = new THREE.Mesh(sheet((u, v) => { const a = u * TAU, r = lerp(0.45, 7.5, v); return [Math.cos(a) * r, Math.sin(a) * r * 0.55 - v * 6, v * 62]; }, 20, 4), beamM); m.rotation.y = f; m.renderOrder = 8; beam.add(m); }
      const lampM = CS.mesh(P(new THREE.SphereGeometry(0.75, 18, 12), '#FFF1D6', 1), M, false); lampM.position.set(C.x, y0 + 30.1, C.z); scene.add(beam, lampM);
      parts.push((dt, t) => { const k = smooth(0.5, 0.95, G.night); beam.visible = k > 0.01; beamM.uniforms.uA.value = k * 0.2; beam.rotation.y = t * 0.42; });

      /* bridge */
      const A = V3(-36.4, 0, -38.6), B = V3(-41.2, 0, -49.8), len = A.distanceTo(B), yaw = Math.atan2(B.x - A.x, B.z - A.z), by = Math.max(H(A.x, A.z), H(B.x, B.z)) + 0.05, g = [];
      const pl = Math.round(len / 0.78);
      for (let i = 0; i < pl; i++) { const k = (i + 0.5) / pl; g.push(P(CS.put(CS.roundBox(2.7, 0.18, 0.66, 0.06), 0, Math.sin(k * Math.PI) * 0.35, (k - 0.5) * len), i % 2 ? '#FFFFFF' : '#E7F2FC')); }
      for (const s of [-1.35, 1.35]) {
        for (const k of [0, 0.33, 0.67, 1]) g.push(P(CS.put(CS.spin([[0.1, -1.4], [0.09, 1.15], [0.15, 1.2], [0.02, 1.4]], 8), s, Math.sin(k * Math.PI) * 0.35, (k - 0.5) * len), blue));
        const pts = []; for (let i = 0; i <= 30; i++) { const k = i / 30, q = (k * 3) % 1; pts.push(V3(s, Math.sin(k * Math.PI) * 0.35 + 1.05 - 0.3 * 4 * q * (1 - q), (k - 0.5) * len)); }
        g.push(P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.05, 6), w));
      }
      /* the ground is lower than the deck at one end: a doorstep there, so you can walk up without jumping */
      for (const [e, s] of [[A, -1], [B, 1]]) { const q = k => [e.x + (Math.sin(yaw) * s) * k, e.z + (Math.cos(yaw) * s) * k], low = H(...q(1.2)); if (by + 0.2 - low < 0.3) continue; const mid = (low + by + 0.2) / 2, [x, z] = q(0.7); g.push(P(CS.put(CS.roundBox(2.7, 0.18, 0.84, 0.06), 0, mid - by - 0.09, s * (len / 2 + 0.7)), '#FFFFFF')); CS.col.add({ type: 'box', x, z, hx: 1.35, hz: 0.42, yaw, y0: mid - 0.6, y1: mid, thin: true }); }
      const br = solid(g); br.rotation.y = yaw; add(br, (A.x + B.x) / 2, by, (A.z + B.z) / 2);
      CS.col.add({ type: 'box', x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, hx: 1.35, hz: len / 2 + 0.3, yaw, y0: by - 0.6, y1: by + 0.2, thin: true });

      /* the floss: ride it from the balcony down to the front roofs */
      const s0 = V3(C.x + Math.sin(face) * 3.3, top + 3, C.z + Math.cos(face) * 3.3);
      const zip = (api.zip = { a: s0, b: V3(0, 0, 0), at(k, o) { o = o || V3(0, 0, 0); o.lerpVectors(zip.a, zip.b, k); o.y -= 2.4 * 4 * k * (1 - k); return o; }, len: 1 });
      const zm = new THREE.MeshLambertMaterial({ color: '#FFFFFF', emissive: '#9FD8FF', emissiveIntensity: 0.35 }), line = new THREE.Mesh(new THREE.BufferGeometry(), zm); line.castShadow = true; line.frustumCulled = false; scene.add(line);
      zip.rebuild = () => {
        const h = town.houses[6]; zip.b.set(0, h.h + 3.1, 0).applyMatrix4(h.tilt.matrixWorld); zip.len = zip.a.distanceTo(zip.b);
        const pts = []; for (let i = 0; i <= 40; i++) pts.push(zip.at(i / 40));
        line.geometry.dispose(); line.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.07, 6);
      };
      const postG = CS.merge([P(CS.spin([[0.13, 0], [0.1, 3], [0.18, 3.05], [0.02, 3.3]], 9), blue)]);
      add(CS.mesh(postG, M), s0.x, top, s0.z);
      const roofPost = CS.mesh(postG.clone(), M); roofPost.position.set(0, town.houses[6].h + 0.1, 0); town.houses[6].tilt.add(roofPost);
      zip.rebuild();
      uses.push({ x: s0.x, y: top, z: s0.z, r: 2.7, top: 3.9, verb: 'Ride', label: () => 'Ride the floss', ready: () => !G.player.zip, act: () => G.player.ride(zip) });
      items.floss = { kind: 'day', place: 'Halfway down the floss', pos: () => { const o = zip.at(0.56); o.y -= 1.05; return o; } };
    }

    /* ================= the falls, and what is behind them ================= */
    {
      const C = L.hill, cx = C.x, cz = C.z;
      const slab = CS.roundBox(8.6, 6.3, 9.4, 1.1, 4), p = slab.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < 2.6) { const k = 1 + (CS.fbm(x * 0.4 + z * 0.5 + 9, y * 0.6 + 9) - 0.5) * 0.24; p.setXYZ(i, x * k, y, z * k); } }
      slab.computeVertexNormals();
      P(slab, (x, y, z, nx, ny) => (ny > 0.6 && y > 1 ? CS.color('#82E0C2') : CS.mix('#E27C8F', '#F8A9B0', 0.5 + 0.5 * Math.sin(y * 2.3 + x * 0.6))));
      add(CS.mesh(slab, M), cx - 8.6, 10.95, cz);
      CS.col.add({ type: 'box', x: cx - 8.6, z: cz, hx: 4.2, hz: 4.5, yaw: 0, y0: 7.8, y1: 14.08 });
      const rocks = [[-13.4, 3.6, 4.1, 1.7], [-13.3, 3.4, -4.2, 1.9], [-12.9, 6.6, 4.5, 1.5], [-12.8, 6.9, -4.6, 1.5], [-13.2, 10, 4.4, 1.3], [-13.1, 10.2, -4.4, 1.35], [-15.4, 3, 4.6, 1], [-15.6, 3, -4.9, 1.1], [-12.9, 13, 3.8, 1.1], [-12.9, 13, -3.8, 1.1]].map(([x, y, z, r], i) => rock(r, i + 3, 0.95, '#DF7A8D', '#FFB9BC').translate(cx + x, y, cz + z));
      for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + 0.2; if (Math.cos(a) > 0.55) continue; const x = cx - 17.6 + Math.cos(a) * 4, z = cz + Math.sin(a) * 4; rocks.push(rock(0.5 + rnd() * 0.28, i + 30, 0.7, '#DF7A8D', '#FFC9C6').translate(x, H(x, z) + 0.05, z)); }
      add(solid(rocks), 0, 0, 0);
      for (const s of [-4.3, 4.3]) CS.col.add({ type: 'cyl', x: cx - 13.6, z: cz + s, r: 1.5, y0: 0, y1: 12 });
      /* stream on top, the sheet of water, the pool */
      const river = new THREE.Mesh(sheet((u, v) => [cx - 1.5 - v * 10.9, 14.16, cz + (u - 0.5) * (2.4 + 2.4 * v)], 4, 12), fallMat(7, 5, -0.9, true)); river.renderOrder = 1; scene.add(river);
      const fall = new THREE.Mesh(sheet((u, v) => { const a = (u - 0.5) * 2; return [cx - 12.4 - 1.25 * Math.sqrt(v) - (1 - a * a) * 0.35, lerp(14.16, 2.55, Math.pow(v, 1.35)), cz + a * 2.75]; }, 12, 18), fallMat(9, 3.4, -1.7, true)); fall.renderOrder = 2; scene.add(fall);
      /* the water thins out when the ghost is behind it, so you can still see where you are */
      parts.push(dt => { const p = G.player.pos, inside = p.x > cx - 13.6 && p.x < cx - 3 && Math.abs(p.z - cz) < 3.4 && p.y < 8, u = fall.material.uniforms.uFade; u.value = damp(u.value, inside ? 0.22 : 1, 6, dt); });
      add(new THREE.Mesh(new THREE.CircleGeometry(3.95, 40).rotateX(-Math.PI / 2), poolMat(3.95)), cx - 17.6, 2.72, cz);
      items.falls = { kind: 'day', place: 'Behind the falls', pos: () => V3(cx - 7.4, 4.5, cz) };
      const cave = [[-6.4, 1.7], [-6.2, -1.8], [-9.5, 2.1]].map(([x, z], i) => CS.put(P(new THREE.ConeGeometry(0.3, 1.3 + i * 0.3, 6).translate(0, 0.6, 0), '#9FE0FF', 0.6), cx + x, 2.95, cz + z, 0, 0, z > 0 ? 0.2 : -0.2));
      add(solid(cave, false), 0, 0, 0);
      api.falls = V3(cx - 13.2, 6, cz);
    }

    /* ================= night: cloud stairs to the moon ================= */
    {
      const C = L.hill, cloud = sc => CS.merge([[0, 0, 0, 1.15], [1.05, -0.08, 0.25, 0.82], [-1, -0.06, -0.2, 0.86], [0.2, -0.1, 0.95, 0.74], [-0.15, -0.1, -0.95, 0.72]].map(([x, y, z, r]) => P(CS.put(new THREE.IcosahedronGeometry(r, 3), x * sc, y, z * sc, 0, 0, 0, sc, 0.5, sc), (a, b) => CS.mix('#A9BCFF', '#FFFFFF', smooth(-0.5, 0.5, b)))));
      const cm = CS.mat({ emissive: '#5F7DFF', emissiveIntensity: 0.55 }), list = [], a1 = cloud(1), big = cloud(2.3);
      const put = (x, y, z, geo, r, i) => { const m = CS.mesh(geo, cm, true, false); m.position.set(x, y, z); scene.add(m); list.push({ m, x, y, z, i, c: CS.col.add({ type: 'cyl', x, z, r, y0: y, y1: y + 0.42, oneWay: true, on: false }), k: 0 }); };
      for (let i = 0; i < 9; i++) { const a = 0.55 - i * 0.56, r = 8.4; put(C.x + Math.cos(a) * r, 15.9 + i * 2.05, C.z + Math.sin(a) * r, a1, 1.75, i); }
      put(C.x, 34.4, C.z, big, 4, 9);
      api.clouds = list;
      parts.push((dt, t) => list.forEach(o => {
        const want = smooth(0.62 + o.i * 0.02, 0.8 + o.i * 0.02, G.night); o.k = want; o.m.visible = want > 0.01; o.c.on = want > 0.75;
        o.m.scale.setScalar(Math.max(0.001, want)); o.m.position.y = o.y + Math.sin(t * 0.9 + o.i) * 0.07 - (1 - want) * 3;
      }));
      items.moon = { kind: 'night', place: 'At the top of the clouds', pos: () => V3(C.x, 36.6, C.z) };
    }

    /* ================= night: stones that rise from the sea ================= */
    {
      const K = L.skerry, H0 = L.hill, dx = K.x - H0.x, dz = K.z - H0.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d;
      let r0 = 14; while (H(H0.x + ux * r0, H0.z + uz * r0) > 0.35 && r0 < 40) r0 += 0.25;
      let r1 = d; while (H(H0.x + ux * r1, H0.z + uz * r1) > 0.35 && r1 > r0) r1 -= 0.25;
      const n = Math.ceil((r1 - r0) / 4.7) - 1, stones = [];
      const g = CS.merge([rock(1.55, 5, 0.42, '#7B74D6', '#B9B4FF'), P(CS.spin([[1.5, 0.3], [1.42, 0.46], [1.2, 0.5]], 24), '#E9EDFF')]);
      const gm = CS.mat({ emissive: '#4B63E8', emissiveIntensity: 0.4 });
      for (let i = 1; i <= n; i++) {
        const r = lerp(r0, r1, i / (n + 1)), s = (i % 2 ? 1 : -1) * 0.9, x = H0.x + ux * r - uz * s, z = H0.z + uz * r + ux * s, m = CS.mesh(g, gm); m.position.set(x, -3, z); m.rotation.y = i * 1.3; scene.add(m);
        stones.push({ m, i, c: CS.col.add({ type: 'cyl', x, z, r: 1.45, y0: -2, y1: 0.75, oneWay: true, on: false }) });
      }
      api.stones = stones; api.stonePath = { x: H0.x + ux * (r0 - 2), z: H0.z + uz * (r0 - 2), ux, uz };
      parts.push((dt, t) => stones.forEach(o => { const k = smooth(0.6 + o.i * 0.03, 0.78 + o.i * 0.03, G.night); o.m.visible = k > 0.01; o.c.on = k > 0.8; o.m.position.y = lerp(-2.4, 0.25, k) + Math.sin(t * 1.1 + o.i * 1.7) * 0.05; }));
      items.stones = { kind: 'night', place: 'Out on the far rock', pos: () => V3(K.x, H(K.x, K.z) + 1.5, K.z) };
    }

    /* ================= night: the house that snores ================= */
    {
      const h = town.houses[2], ringG = P(new THREE.TorusGeometry(1.5, 0.2, 8, 30).rotateX(Math.PI / 2), '#FFFFFF'), rm = CS.mat({ transparent: true, opacity: 0.5, emissive: '#8FA6FF', emissiveIntensity: 0.6, depthWrite: false });
      const rings = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(ringG, rm); m.renderOrder = 7; scene.add(m); return { m, k: i / 6 }; });
      const c = CS.canvas(128, 128), g = c.getContext('2d'); g.fillStyle = '#FFFFFF'; g.font = '800 112px Outfit, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('z', 64, 58);
      const zm = new THREE.SpriteMaterial({ map: CS.texture(c), transparent: true, depthWrite: false }), zs = Array.from({ length: 4 }, (_, i) => { const s = new THREE.Sprite(zm); s.renderOrder = 8; scene.add(s); return { s, k: i / 4 }; });
      const from = V3(0, 0, 0), up = (api.snore = { on: false, x: 0, z: 0, y0: 0, y1: 33, r: 2.6 });
      parts.push((dt, t) => {
        from.set(h.chimney.x, h.chimney.y, h.chimney.z).applyMatrix4(h.tilt.matrixWorld);
        const k = smooth(0.6, 0.9, G.night); up.on = k > 0.8; up.x = from.x; up.z = from.z; up.y0 = from.y - 3.4;
        rm.opacity = 0.42 * k; zm.opacity = k;
        for (const r of rings) { r.k = (r.k + dt * 0.17) % 1; const e = Math.sin(r.k * Math.PI); r.m.visible = k > 0.01; r.m.position.set(from.x + Math.sin(r.k * 7 + t) * 0.2, lerp(from.y, 32, r.k), from.z); r.m.scale.setScalar(Math.max(0.01, (0.35 + r.k * 0.95) * Math.min(1, e * 3))); }
        for (const z of zs) { z.k = (z.k + dt * 0.14) % 1; z.s.visible = k > 0.01; z.s.position.set(from.x + 1.6 + z.k * 2.4 + Math.sin(z.k * 9) * 0.4, lerp(from.y + 0.6, from.y + 11, z.k), from.z); z.s.scale.setScalar(Math.max(0.01, (0.8 + z.k * 2) * Math.min(1, Math.sin(z.k * Math.PI) * 3))); }
      });
      items.snore = { kind: 'night', place: 'On top of a snore', pos: () => V3(up.x, 31.6, up.z) };
    }

    /* ================= night: five lanterns, one breath ================= */
    {
      const S = L.square, cx = S.x, cz = S.z + 1, geo = CS.merge([
        P(CS.spin([[0.42, 0], [0.42, 0.1], [0.16, 0.2], [0.085, 0.4], [0.075, 1.55], [0.2, 1.62], [0.24, 1.7]], 16), '#0092FF'), P(CS.spin([[0.2, 2.42], [0.27, 2.45], [0.2, 2.54], [0.04, 2.6], [0.02, 2.74]], 16), '#0092FF')]);
      const shade = new THREE.SphereGeometry(0.44, 24, 18).translate(0, 2.05, 0), glassOff = CS.color('#F4F9FF').clone(), glassOn = CS.color('#FFD9A6').clone();
      const lamps = [0.3, 2.84, 3.86, Math.PI * 1.5, 5.56].map((a, i) => {
        const x = cx + Math.cos(a) * 11.4, z = cz + Math.sin(a) * 11.4, y = H(x, z); add(CS.mesh(geo, M), x, y, z);
        const mat = CS.glass({ color: '#F4F9FF', mid: 0.62, edge: 0.96, pow: 1.4 }), s = new THREE.Mesh(shade, mat), fire = G.here.fires.add({ x, y: y + 1.72, z, s: 0.66, on: false, cards: 2, r: 0.25, wide: 0.62, light: 7, loud: 0.12 }); s.castShadow = true; add(s, x, y, z);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: town.glowTex, color: '#FFB060', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.setScalar(6.5); add(halo, x, y + 2.05, z);
        CS.col.add({ type: 'cyl', x, z, r: 0.5, y0: y - 1, y1: y + 2.6, thin: true });
        return { i, x, y, z, mat, halo, fire, lit: false, k: 0 };
      });
      const st = (api.lanterns = { lamps, time: 0, done: false, LIMIT: 22 });
      api.finishLanterns = () => { st.done = true; lamps.forEach(l => (l.lit = true)); };
      parts.push((dt, t) => {
        const night = G.night > 0.8, p = G.player.pos;
        if (night && !st.done) {
          for (const l of lamps) if (!l.lit && Math.hypot(p.x - l.x, p.z - l.z) < 1.9 && p.y < l.y + 3.2) {
            l.lit = true; const c = lamps.filter(q => q.lit).length; if (c === 1) st.time = st.LIMIT;
            G.sfx('lantern', c);
            if (c === 5) { st.done = true; st.time = 0; G.toast('All five lit. Look at the square.'); G.pulse(cx, 3, cz + 6.6); G.sfx('unlock'); } else G.toast('Lantern ' + c + ' of 5');
          }
          if (st.time > 0) { st.time -= dt; if (st.time <= 0) { lamps.forEach(l => (l.lit = false)); G.toast('The lanterns went out. Quicker this time.'); G.sfx('fizzle'); } }
        } else if (!night && !st.done) { st.time = 0; lamps.forEach(l => (l.lit = false)); }
        const dim = st.time > 0 ? 0.55 + 0.45 * smooth(0, 6, st.time) - (st.time < 6 ? 0.2 * Math.max(0, Math.sin(t * 12)) : 0) : 1, vis = smooth(0.35, 0.8, G.night);
        for (const l of lamps) { l.k = damp(l.k, l.lit ? 1 : 0, 6, dt); const e = l.k * dim * vis; l.fire.set(l.lit && vis > 0.05, !G.playing()); l.fire.big = dim * lerp(0.5, 1, vis); const u = l.mat.uniforms; u.uMid.value = lerp(0.62, 0.05, e); u.uEdge.value = lerp(0.96, 0.8, e); u.uC.value.copy(glassOff).lerp(glassOn, e); u.uGlow.value = e * 0.5; l.halo.material.opacity = e * 0.34; l.halo.visible = e > 0.01; }
      });
      items.lamps = { kind: 'night', place: 'In the lantern light', unlocked: () => st.done, hint: () => V3(lamps[1].x, lamps[1].y + 2, lamps[1].z), pos: () => V3(S.x, H(S.x, S.z + 7.6) + 1.6, S.z + 7.6) };
    }

    /* ================= sky and sea around the island ================= */
    {
      const puff = CS.merge([[0, 0, 0, 3.4], [3.4, -0.5, 0.5, 2.5], [-3.5, -0.4, -0.4, 2.7], [1.6, 1.4, -0.6, 2.3], [-1.6, 1, 0.9, 2.2], [6, -1.1, 0, 1.6], [-6.1, -1, 0.3, 1.7]].map(([x, y, z, r]) => P(CS.put(new THREE.IcosahedronGeometry(r, 2), x, y, z, 0, 0, 0, 1, 0.72, 1), (a, b) => CS.mix('#CFE3FA', '#FFFFFF', smooth(-2, 1.6, b)))));
      const sky = []; for (let i = 0; i < 17; i++) { const a = (i / 17) * TAU + rnd() * 0.3, r = 180 + rnd() * 110; sky.push({ a, r, y: 25 + rnd() * 26, s: 1.6 + rnd() * 1.9, v: 0.0024 + rnd() * 0.002 }); }
      const cm = new THREE.InstancedMesh(puff, CS.mat({ fog: false }), sky.length); cm.frustumCulled = false; scene.add(cm);
      /* sailing boats */
      const hull = CS.loft([[0.2, -0.5, 0.35], [0.8, 0, 0.9], [1, 0.55, 1]].map(([s, y, w]) => Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * TAU; return [Math.sin(a) * 0.95 * w, y, Math.cos(a) * 2.4 * s * (Math.cos(a) > 0 ? 1.15 : 0.9)]; }).reverse()), true, true);
      const sail = sheet((u, v) => [Math.sin(u * Math.PI) * 0.4 * (1 - v), 1 + v * 4.2, 0.1 - u * 2.3 * (1 - v)], 8, 10);
      const boat = CS.merge([P(hull, (x, y) => (y > 0.3 ? CS.color('#FFFFFF') : CS.color('#0092FF'))), P(new THREE.CylinderGeometry(0.06, 0.07, 5, 7).translate(0, 2.9, 0.15), '#A64B66'), P(sail, (x, y) => (Math.floor(y * 1.3) % 2 ? CS.color('#FFFFFF') : CS.color('#8FD3FF')))]);
      const boats = [[0, -46, 20, 0.05], [70, 66, 18, -0.045], [-76, 52, 14, 0.06]].map(([x, z, r, v], i) => { const m = CS.mesh(boat, CS.mat({ side: THREE.DoubleSide })); m.scale.setScalar(1.35); scene.add(m); return { m, x, z, r, v, p: i * 2 }; });
      /* gulls */
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, -0.5, 1.7, 0.1, -0.25, 0, 0, -0.5, 0, 0, 0.5, -1.7, 0.1, -0.25, 0.16, -0.05, 0.7, -0.16, -0.05, 0.7, 0, 0.05, -0.9], 3));
      const gulls = new THREE.InstancedMesh(gg, new THREE.ShaderMaterial({ uniforms: { uTime: CS.uni.uTime, uNight: CS.uni.uNight }, side: THREE.DoubleSide, vertexShader: 'uniform float uTime; varying float vS; void main(){ vec3 p = position; float f = sin(uTime * 7. + instanceMatrix[3].x) * smoothstep(-.4, .6, sin(uTime * .7 + instanceMatrix[3].z)); p.y += abs(p.x) * (f * .55 + .12); vS = abs(p.x) / 1.7; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(p, 1.); }', fragmentShader: 'uniform float uNight; varying float vS; void main(){ gl_FragColor = vec4(mix(mix(vec3(1.), vec3(.62, .72, .85), step(.72, vS)), vec3(.16, .2, .45), uNight), 1.); }' }), 7); gulls.frustumCulled = false; scene.add(gulls);
      const fl = Array.from({ length: 7 }, (_, i) => ({ x: [0, 40, -40, 10, -60, 60, 0][i], z: [-10, -40, -50, 60, 10, 10, -60][i], r: 12 + rnd() * 16, y: 19 + rnd() * 13, v: (0.22 + rnd() * 0.14) * (i % 2 ? 1 : -1), p: rnd() * TAU }));
      parts.push((dt, t) => {
        sky.forEach((c, i) => { const a = c.a + t * c.v; cm.setMatrixAt(i, CS.matrix(Math.cos(a) * c.r, c.y, Math.sin(a) * c.r, 0, -a + Math.PI / 2, 0, c.s)); }); cm.instanceMatrix.needsUpdate = true;
        for (const b of boats) { const a = t * b.v + b.p, s = Math.sign(b.v); b.m.position.set(b.x + Math.cos(a) * b.r, 0.15 + Math.sin(t * 1.2 + b.p) * 0.12, b.z + Math.sin(a) * b.r); b.m.rotation.set(Math.sin(t * 0.9 + b.p) * 0.05, Math.atan2(-Math.sin(a) * s, Math.cos(a) * s), Math.sin(t * 1.1 + b.p) * 0.07); }
        fl.forEach((b, i) => { const a = t * b.v + b.p, s = Math.sign(b.v); gulls.setMatrixAt(i, CS.matrix(b.x + Math.cos(a) * b.r, b.y + Math.sin(t * 0.5 + b.p) * 1.5, b.z + Math.sin(a) * b.r, 0, Math.atan2(-Math.sin(a) * s, Math.cos(a) * s), -0.35 * s, 0.85)); }); gulls.instanceMatrix.needsUpdate = true;
      });
    }

    CS.addSign(19.8, 40.6, [['Mint garden', 58, 8], ['Harbour', 0, 20]]);
    CS.addSign(-19.8, 40.6, [['Sugar quarry', -58, 4], ['The brush', -44, -56]]);
    town.setLean(town.lean);

    api.update = (dt, t) => { for (const f of parts) f(dt, t); };
    api.sheet = sheet; api.icons = icons;
    return api;
  };
})();
