/* Noise, opacity maps and flow maps. All of them are worked out here when the game starts, so there are no picture files. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth } = CS;

  const seeded = s => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  CS.seeded = seeded;

  /* smooth noise that repeats without a seam after `per` steps, about -0.7 to 0.7 */
  function tiled(seed) {
    const r = seeded(seed), gx = new Float32Array(1024), gy = new Float32Array(1024), pm = new Uint16Array(2048);
    for (let i = 0; i < 1024; i++) { const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); pm[i] = i; }
    for (let i = 1023; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = pm[i]; pm[i] = pm[j]; pm[j] = t; } for (let i = 0; i < 1024; i++) pm[i + 1024] = pm[i];
    return (x, y, per) => {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10);
      const a = ((i % per) + per) % per, b = (a + 1) % per, c = ((j % per) + per) % per, d = (c + 1) % per;
      const h00 = pm[pm[a] + c], h10 = pm[pm[b] + c], h01 = pm[pm[a] + d], h11 = pm[pm[b] + d];
      const n00 = gx[h00] * u + gy[h00] * v, n10 = gx[h10] * (u - 1) + gy[h10] * v, n01 = gx[h01] * u + gy[h01] * (v - 1), n11 = gx[h11] * (u - 1) + gy[h11] * (v - 1);
      const p = n00 + (n10 - n00) * s, q = n01 + (n11 - n01) * s; return p + (q - p) * t;
    };
  }
  const evenOut = a => { let lo = 1e9, hi = -1e9; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } const k = 1 / (hi - lo || 1); for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k; return a; };
  const put = (data, w, h, repeat) => {
    const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = repeat ? 4 : 1; t.needsUpdate = true; return t;
  };

  /* ---------- the noise that everything pans across itself: r soft, g billows, b a net of cells, a fine ---------- */
  function noiseMap() {
    const N = 256, one = tiled(11), two = tiled(47), r = new Float32Array(N * N), g = new Float32Array(N * N), b = new Float32Array(N * N), a = new Float32Array(N * N);
    const C = 9, rnd = seeded(5), cx = [], cy = []; for (let i = 0; i < C * C; i++) { cx.push(rnd() * 0.86 + 0.07); cy.push(rnd() * 0.86 + 0.07); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = i / N, v = j / N, k = j * N + i;
      r[k] = one(u * 4, v * 4, 4) + one(u * 8 + 3, v * 8 + 1, 8) * 0.5 + one(u * 16, v * 16 + 5, 16) * 0.25 + one(u * 32, v * 32, 32) * 0.12;
      g[k] = Math.abs(two(u * 4, v * 4, 4)) + Math.abs(two(u * 8, v * 8, 8)) * 0.5 + Math.abs(two(u * 16, v * 16, 16)) * 0.27 + Math.abs(two(u * 32, v * 32, 32)) * 0.13;
      a[k] = two(u * 9, v * 9, 9) + two(u * 18, v * 18, 18) * 0.55 + two(u * 36, v * 36, 36) * 0.3;
      const x = u * C, y = v * C, ci = Math.floor(x), cj = Math.floor(y); let d1 = 9, d2 = 9;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const w = ((cj + q + C) % C) * C + ((ci + p + C) % C), dx = ci + p + cx[w] - x, dy = cj + q + cy[w] - y, d = Math.sqrt(dx * dx + dy * dy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      b[k] = 1 - smooth(0, 0.42, d2 - d1);          // bright along the seams between cells, like light on the bottom of a pool
    }
    evenOut(r); evenOut(g); evenOut(a); const out = new Uint8Array(N * N * 4);
    for (let k = 0; k < N * N; k++) { out[k * 4] = r[k] * 255; out[k * 4 + 1] = g[k] * 255; out[k * 4 + 2] = b[k] * 255; out[k * 4 + 3] = a[k] * 255; }
    return put(out, N, N, true);
  }

  /* ---------- opacity maps for the particles: 4 across, 2 down. r: how solid. g: which parts go first when it fades. b: light from above ----------
     0 dot, 1 to 3 puffs, 4 flame, 5 drop, 6 bubble, 7 petal */
  CS.SHAPE = { dot: 0, puff: 1, flame: 4, drop: 5, bubble: 6, petal: 7 };
  function shapeMap() {
    const S = 128, W = S * 4, H = S * 2, out = new Uint8Array(W * H * 4), n1 = tiled(91), n2 = tiled(23), lump = [];
    const rnd = seeded(8); for (let c = 0; c < 3; c++) lump.push(Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2 + rnd(), d = i ? 0.2 + rnd() * 0.22 : 0; return [Math.cos(a) * d, Math.sin(a) * d * 0.9, 0.3 + rnd() * 0.17]; }));
    const solid = (c, x, y) => { let q = 0; for (const [a, b, r] of lump[c - 1]) { const d = 1 - Math.hypot(x - a, y - b) / (r * 1.3); if (d > 0) q += d * d * (3 - 2 * d); } return q; };
    for (let c = 0; c < 8; c++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = ((i + 0.5) / S - 0.5) * 2.12, y = ((j + 0.5) / S - 0.5) * 2.12, d = Math.hypot(x, y), edge = smooth(1, 0.86, Math.max(Math.abs(x), Math.abs(y)));
      let r = 0, g = 0.5, b = 1;
      if (c === 0) { r = Math.pow(clamp(1 - d), 1.7); g = r; }
      else if (c < 4) {
        const w = n1(x * 1.7 + c * 9, y * 1.7, 64) * 0.24, v = n2(x * 1.7, y * 1.7 + c * 7, 64) * 0.24, s = solid(c, (x + w) * 0.86, (y + v) * 0.86), up = solid(c, (x + w) * 0.86 - 0.05, (y + v) * 0.86 + 0.13);
        r = smooth(0, 1.5, s) * smooth(1, 0.62, d); g = clamp(s * 0.42 + 0.34 * (n2(x * 3 + 5, y * 3, 64) + 0.5)); b = clamp(0.9 + Math.max(-0.12, Math.min(0.1, (s - up) * 0.3)));
      } else if (c === 4) { const h = clamp((y + 0.86) / 1.72), half = 0.62 * Math.pow(Math.sin(Math.PI * Math.pow(h, 0.62)), 0.9) * (1 - h * 0.35), k = half > 0.01 ? 1 - Math.abs(x + Math.sin(h * 3.4) * 0.12 * h) / half : 0; r = smooth(0, 0.42, k); g = clamp(k); }
      else if (c === 5) { const k = 1 - Math.hypot(x * 2.6, y * (y > 0 ? 1.06 : 1.5)); r = smooth(0, 0.35, k); g = clamp(k); b = clamp(0.8 + y * 0.3); }
      else if (c === 6) { const rim = Math.exp(-Math.pow((d - 0.8) / 0.085, 2)), hi = Math.exp(-(Math.pow((x + 0.33) / 0.17, 2) + Math.pow((y - 0.42) / 0.12, 2))); r = clamp(rim * 0.8 + hi + smooth(0.86, 0.2, d) * 0.12 * (d < 0.84 ? 1 : 0)); g = 1 - d; }
      else { const h = clamp((y + 0.9) / 1.8), half = 0.52 * Math.sin(Math.PI * Math.pow(h, 0.8)), k = half > 0.01 ? 1 - Math.abs(x) / half : 0; r = smooth(0, 0.16, k); g = h; b = 0.8 + 0.2 * smooth(0.05, 0.2, Math.abs(x)); }
      const k = (((c / 4) | 0) * S + j) * W * 4 + ((c % 4) * S + i) * 4; out[k] = r * edge * 255; out[k + 1] = g * 255; out[k + 2] = b * 255; out[k + 3] = 255;
    }
    return put(out, W, H, false);
  }

  /* ---------- flow maps: which way the water runs. It follows the shore, eddies a little, and heads off with the wind further out ----------
     o: { half, height(x, z), sea, wind: [x, z], turn: which way round it runs, n } */
  CS.flowMap = function (o) {
    const n = o.n || 128, half = o.half, st = (half * 2) / n, out = new Uint8Array(n * n * 4), e = Math.max(2.2, st), wind = o.wind || [0.5, -0.35], turn = o.turn || 1, n1 = tiled(63);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -half + (i + 0.5) * st, z = -half + (j + 0.5) * st, h = o.height(x, z) - o.sea, gx = (o.height(x + e, z) - o.height(x - e, z)) / (2 * e), gz = (o.height(x, z + e) - o.height(x, z - e)) / (2 * e), l = Math.hypot(gx, gz) || 1;
      const by = smooth(-5.4, -1.2, h) * smooth(0, 0.05, l), ed = n1(x * 0.045 + 9, z * 0.045, 1024) * 2.4;
      let vx = lerp(wind[0], (-gz / l) * turn - (gx / l) * 0.25, by) + Math.cos(ed * 3) * 0.22, vz = lerp(wind[1], (gx / l) * turn - (gz / l) * 0.25, by) + Math.sin(ed * 3) * 0.22; const s = Math.hypot(vx, vz); if (s > 1) { vx /= s; vz /= s; }
      const k = (j * n + i) * 4; out[k] = (vx * 0.5 + 0.5) * 255; out[k + 1] = (vz * 0.5 + 0.5) * 255; out[k + 2] = clamp(by) * 255; out[k + 3] = 255;
    }
    const t = put(out, n, n, false); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
  };
  /* where there is no shore to follow */
  CS.flowStill = () => { const t = put(new Uint8Array([204, 92, 0, 255]), 1, 1, false); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };

  CS.uni.uNoise.value = noiseMap();
  CS.uni.uShape = { value: shapeMap() };

  /* ---------- pieces of shader that several effects share ---------- */
  const U = CS.uni;
  U.uDepth = { value: null };                                  // how far away the solid thing behind each dot is
  U.uDepthOn = { value: 0 };                                   // 0 while that is not known
  U.uLens = { value: new THREE.Vector4(0.1, 1000, 1, 1) };     // near, far, 1 / width, 1 / height
  CS.GL = {
    /* csBehind(): metres from the camera to the solid thing behind this dot. csSoft(z, r): 0 where something at distance z meets it, 1 from r metres in front of it */
    depth: `uniform highp sampler2D uDepth; uniform float uDepthOn; uniform vec4 uLens;
      float csBehind(){ if (uDepthOn < .5) return 1e5; float z = texture2D(uDepth, gl_FragCoord.xy * uLens.zw).r * 2. - 1.; return 2. * uLens.x * uLens.y / (uLens.y + uLens.x - z * (uLens.y - uLens.x)); }
      float csSoft(float z, float r){ return clamp((csBehind() - z) / r, 0., 1.); }
    `,
    /* a pattern carried along by the current. Two copies take turns, so it never stretches out of shape */
    flow: `vec4 csFlow(sampler2D tex, vec2 p, vec2 dir, float t, float far){
        float a = fract(t), b = fract(t + .5);
        return mix(texture2D(tex, p - dir * a * far), texture2D(tex, p + vec2(.37, .61) - dir * b * far), abs(a * 2. - 1.)); }
    `
  };
  /* for every kind of water. vW: where this dot is. vZ: metres from the camera. csGap(): how deep it is here, measured down to whatever is really behind the surface */
  CS.GL.wave = `uniform float uTime, uWave; varying vec3 vW; varying float vZ;
    float csWave(vec2 p){ return sin(dot(p, vec2(.42, .17)) + uTime * 1.1) * .5 + sin(dot(p, vec2(-.23, .51)) + uTime * .83 + 1.3) * .32 + sin(dot(p, vec2(.71, -.38)) + uTime * 1.7) * .18; }
    void csOut(vec3 w){ vW = w; vec4 v = viewMatrix * vec4(w, 1.); vZ = -v.z; gl_Position = projectionMatrix * v; }
  `;
  CS.GL.water = 'varying vec3 vW; varying float vZ; uniform float uTime; uniform sampler2D uNoise, uFlowMap; ' + CS.GL.depth + CS.GL.flow + `
    float csGap(){ float b = csBehind(); return b > 5e4 ? 1e3 : max((cameraPosition.y - vW.y) * (b / vZ - 1.), 0.); }
  `;
  /* a flat sheet with its points close together in the middle, where waves can be seen, and far apart towards the horizon */
  CS.waterGrid = function (r, near, sides) {
    const n = sides || 96, pos = [0, 0, 0], idx = [], ring = [0]; let d = near; while (ring[ring.length - 1] < r) { const l = ring[ring.length - 1]; if (l > 105) d *= 1.32; ring.push(Math.min(r, l + d)); }
    for (let i = 1; i < ring.length; i++) for (let k = 0; k < n; k++) { const a = ((k + (i % 2) * 0.5) / n) * Math.PI * 2; pos.push(Math.cos(a) * ring[i], 0, Math.sin(a) * ring[i]); }
    const at = (i, k) => 1 + (i - 1) * n + (((k % n) + n) % n); for (let k = 0; k < n; k++) idx.push(0, at(1, k + 1), at(1, k));
    for (let i = 1; i < ring.length - 1; i++) for (let k = 0; k < n; k++) { const o = i % 2; if (o) idx.push(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i, k), at(i + 1, k + 1), at(i + 1, k)); else idx.push(at(i, k), at(i, k + 1), at(i + 1, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  };
  /* a thin round skin: nearly clear in the middle, bright towards the edge. o: { color, mid, edge: how solid, pow: how fast it gets there, film: 0 to 1, the colours of a soap bubble, wob: metres it wobbles, glow, soft } */
  CS.glass = function (o) {
    o = Object.assign({ color: '#E6F4FF', mid: 0.07, edge: 0.85, pow: 2.2, film: 0, wob: 0, glow: 0, soft: 0.25 }, o);
    return new THREE.ShaderMaterial({ uniforms: CS.depthUni({ uNight: CS.uni.uNight, uC: { value: CS.color(o.color).clone() }, uA: { value: 1 }, uMid: { value: o.mid }, uEdge: { value: o.edge }, uGlow: { value: o.glow } }), transparent: true, depthWrite: false,
      vertexShader: `varying vec3 vN, vV; varying float vZ, vY; uniform float uTime; void main(){ vec3 p = position; float w = sin(p.y * 3.1 + uTime * 2.3) * .6 + sin(p.x * 3.7 - uTime * 1.9) * .4; p += normal * w * ${o.wob.toFixed(3)}; vY = p.y; vec4 m = modelViewMatrix * vec4(p, 1.); vV = -m.xyz; vZ = -m.z; vN = normalMatrix * normal; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec3 vN, vV; varying float vZ, vY; uniform vec3 uC; uniform float uTime, uNight, uA, uMid, uEdge, uGlow; uniform sampler2D uNoise; ${CS.GL.depth}
        void main(){ vec3 n = normalize(vN), v = normalize(vV); float f = clamp(1. - abs(dot(n, v)), 0., 1.), e = pow(f, ${o.pow.toFixed(2)});
          vec3 c = uC * mix(1., .72, uNight * (1. - min(uGlow, 1.))); c = mix(c, .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + f * 1.2 + vY * .22 + texture2D(uNoise, n.xy * .3 + uTime * .03).r * .8)), ${o.film.toFixed(2)});
          float s = pow(max(dot(n, normalize(v + vec3(-.5, .8, .3))), 0.), 60.) * .8;
          gl_FragColor = vec4(mix(c, vec3(1.), s) * (1. + uGlow), clamp(mix(uMid, uEdge, e) + s, 0., 1.) * uA * csSoft(vZ, ${o.soft.toFixed(2)}));
          #include <colorspace_fragment>
        }` });
  };
  CS.depthUni = o => Object.assign({ uDepth: U.uDepth, uDepthOn: U.uDepthOn, uLens: U.uLens, uTime: U.uTime, uNoise: U.uNoise }, o);
})();
