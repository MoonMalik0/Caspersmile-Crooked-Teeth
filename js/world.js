/* The island: a dental arch seen from above, its ground, the sea, the sky and the light.
   North is -z, east is +x, one unit is about a metre. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, TAU } = CS;
  const HALF = 88, N = 221, STEP = (HALF * 2) / (N - 1);

  /* Where everything is. Other files place things from this list. */
  const PLACES = (CS.PLACES = {
    square: { x: 0, z: 50, name: 'Smile Square' },
    garden: { x: 58, z: 8, name: 'the mint garden' },
    quarry: { x: -58, z: 4, name: 'the sugar quarry' },
    hill: { x: 50, z: -34, name: 'the falls' },
    brush: { x: -44, z: -56, name: 'the brush lighthouse' },
    isle: { x: 0, z: -8, name: 'the harbour isle' },
    skerry: { x: 6, z: -76, name: 'the far rock' }
  });

  /* ---------- the arch ---------- */
  const half = [[0, 32], [8.3, 30.8], [15.8, 27], [22, 20.5], [26.4, 12], [29.2, 2.2], [31, -8.3], [31.8, -19.5], [32.1, -26]];
  const ctrl = half.slice(1).reverse().map(p => [-p[0], p[1]]).concat(half);
  const curve = new THREE.CatmullRomCurve3(ctrl.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
  const SEG = 240, arch = [];
  curve.getSpacedPoints(SEG).forEach((p, i) => {
    const t = curve.getTangentAt(i / SEG);
    arch.push({ x: p.x, z: p.z, tx: t.x, tz: t.z, nx: -t.z, nz: t.x });     // n points out, away from the lagoon
  });
  const archLen = curve.getLength();
  CS.arch = {
    length: archLen,
    at(s) {                                       // s from 0 (west end) to 1 (east end)
      const f = clamp(s) * SEG, i = Math.min(SEG - 1, Math.floor(f)), k = f - i, a = arch[i], b = arch[i + 1];
      const nx = lerp(a.nx, b.nx, k), nz = lerp(a.nz, b.nz, k), l = Math.hypot(nx, nz);
      return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), nx: nx / l, nz: nz / l };
    },
    off(s, d) { const p = CS.arch.at(s); return { x: p.x + p.nx * d, z: p.z + p.nz * d, nx: p.nx, nz: p.nz }; },
    /* distance from the row of houses (always positive), and side: 1 street, 0 lagoon */
    near(x, z) {
      let best = 1e9, bi = 0, bk = 0;
      for (let i = 0; i < SEG; i++) {
        const a = arch[i], b = arch[i + 1], dx = b.x - a.x, dz = b.z - a.z;
        const k = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz));
        const ex = x - a.x - dx * k, ez = z - a.z - dz * k, d = ex * ex + ez * ez;
        if (d < best) { best = d; bi = i; bk = k; }
      }
      const a = arch[bi], b = arch[bi + 1], d = Math.sqrt(best);
      const px = lerp(a.x, b.x, bk), pz = lerp(a.z, b.z, bk), q = bk < 0.5 ? a : b;
      const c = d > 1e-6 ? ((x - px) * q.nx + (z - pz) * q.nz) / d : 1;
      const end = (bi === 0 && bk <= 0) || (bi === SEG - 1 && bk >= 1);
      return { d, side: end ? 0.5 + 0.5 * clamp(c, -1, 1) : c > 0 ? 1 : 0, s: (bi + bk) / SEG };
    }
  };

  /* ---------- height ---------- */
  const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
  const RAMP = { from: 1.4, to: -2.27 };                 // angles of the path that winds up the hill

  /* Footpaths: painted on the ground, and kept clear of trees. */
  const ramp = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, a = lerp(RAMP.from, RAMP.to, t), r = lerp(16, 6.4, t);
    ramp.push([PLACES.hill.x + Math.cos(a) * r, PLACES.hill.z + Math.sin(a) * r]);
  }
  const PATHS = [
    { w: 3.6, pts: [[36, 6], [43, 8], [50, 8]] },
    { w: 3.6, pts: [[-36, 4], [-43, 4], [-52, 4]] },
    { w: 2.7, pts: [[38, -14], [46, -14], ramp[0]].concat(ramp) },
    { w: 4, pts: [[30, -28], [32.4, -30.5]] },
    { w: 3.2, pts: [[-32, -28], [-36.6, -39.5]] },
    { w: 5, pts: [[0, 38], [0, 62]] }
  ];
  CS.onPath = function (x, z, pad) {
    for (const p of PATHS) for (let i = 1; i < p.pts.length; i++) {
      const a = p.pts[i - 1], b = p.pts[i], dx = b[0] - a[0], dz = b[1] - a[1];
      const k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1));
      if (Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) < p.w / 2 + pad) return true;
    }
    return false;
  };

  function rawHeight(x, z, a) {
    const wob = (CS.fbm(x * 0.07 + 5, z * 0.07 + 8) - 0.5) * 7;
    let h = lerp(3, -5, smooth(lerp(9.6, 13.4, a.side), lerp(15.4, 27, a.side) + wob * 0.5 * a.side, a.d));
    const blob = (p, r0, r1, top) => {
      const r = Math.hypot(x - p.x, z - p.z) + wob * 0.55;
      h = smax(h, lerp(top, -5, smooth(r0, r1, r)), 2.2);
    };
    blob(PLACES.square, 17, 29, 3);
    blob(PLACES.garden, 19, 30, 3.3);
    blob(PLACES.quarry, 21, 32, 3);
    blob(PLACES.hill, 16, 27, 3);
    blob(PLACES.brush, 7.5, 14, 3.2);
    blob(PLACES.isle, 4.6, 9.5, 1.5);
    blob(PLACES.skerry, 3.6, 8.5, 1.4);
    h += (CS.fbm(x * 0.16, z * 0.16) - 0.5) * 1.3 * smooth(2.7, 0.6, h);

    /* the hill: a ramp winds up it, and its west side is a cliff for the falls */
    {
      const dx = x - PLACES.hill.x, dz = z - PLACES.hill.z, r = Math.hypot(dx, dz), t = Math.atan2(dz, dx);
      if (r < 22) {
        const west = smooth(0.95, 0.6, Math.abs(CS.angDiff(t, Math.PI)));
        const rise = lerp(1 - smooth(6.8, 15.5, r), 1 - smooth(11.6, 13.4, r), west) * 11;
        let g = h + rise;
        const k = (RAMP.from - t) / (RAMP.from - RAMP.to);
        if (k > -0.04 && k < 1.04) {
          const rp = lerp(16, 6.4, clamp(k)), hp = 3 + 11 * smooth(0, 1, lerp(clamp(k), smooth(0, 1, clamp(k)), 0.25));
          g = lerp(g, hp, (1 - smooth(1.7, 3.1, Math.abs(r - rp))) * smooth(-0.04, 0.02, k) * smooth(1.04, 0.97, k));
        }
        /* the notch behind the water */
        const u = -dx, inU = smooth(5, 5.8, u) * smooth(17, 15.5, u), inV = smooth(3.1, 2.4, Math.abs(dz));
        g = lerp(g, 3, inU * inV);
        h = g;
        const pr = Math.hypot(x - (PLACES.hill.x - 17.6), z - PLACES.hill.z);
        h -= 0.9 * smooth(3.7, 2.7, pr);                    // the pool
      }
    }
    /* the quarry: a ring of rock, open to the east, with a niche in its west wall */
    {
      const dx = x - PLACES.quarry.x, dz = z - PLACES.quarry.z, r = Math.hypot(dx, dz), t = Math.atan2(dz, dx);
      if (r < 30) {
        const shut = smooth(0.4, 0.72, Math.abs(t)), k = (r - 16) / 4.6;
        let g = h + Math.exp(-k * k) * (8.2 + (CS.fbm(x * 0.3, z * 0.3) - 0.5) * 3.4) * shut * smooth(-3, 1.5, h);
        const u = -dx, niche = smooth(9.5, 11, u) * smooth(20, 18.8, u) * smooth(2.9, 2.2, Math.abs(dz));
        h = lerp(g, 3, niche);
      }
    }
    return h;
  }

  const H = new Float32Array(N * N), D = new Float32Array(N * N), SIDE = new Float32Array(N * N);
  CS.bakeTerrain = function () {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -HALF + i * STEP, z = -HALF + j * STEP, a = CS.arch.near(x, z);
      H[j * N + i] = rawHeight(x, z, a); D[j * N + i] = a.d; SIDE[j * N + i] = a.side;
    }
  };
  const sample = (A, x, z) => {
    const fx = clamp((x + HALF) / STEP, 0, N - 1.001), fz = clamp((z + HALF) / STEP, 0, N - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * N + i;
    return lerp(lerp(A[o], A[o + 1], u), lerp(A[o + N], A[o + N + 1], u), v);
  };
  CS.heightAt = (x, z) => (Math.abs(x) > HALF || Math.abs(z) > HALF ? -5 : sample(H, x, z));
  CS.slopeAt = function (x, z) {
    const e = 0.5;
    return { x: (CS.heightAt(x + e, z) - CS.heightAt(x - e, z)) / (2 * e), z: (CS.heightAt(x, z + e) - CS.heightAt(x, z - e)) / (2 * e) };
  };

  /* ---------- painted ground ---------- */
  function groundCanvas(size) {
    const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const C = {
      gumA: rgb('#FF9BA3'), gumB: rgb('#FF858F'), sand: rgb('#FFE8D2'), wet: rgb('#F3CDB6'), bed: rgb('#A9E4F5'),
      cliff: rgb('#EC8494'), cliffB: rgb('#F8A3AA'), lawnA: rgb('#8CE6C8'), lawnB: rgb('#6FD9B8'),
      rockA: rgb('#DAD7FF'), rockB: rgb('#BDB7FB'), rockC: rgb('#A8A1F4')
    };
    const M = 512, low = CS.canvas(M, M), lx = low.getContext('2d'), img = lx.createImageData(M, M);
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const x = -HALF + ((i + 0.5) / M) * 2 * HALF, z = -HALF + ((j + 0.5) / M) * 2 * HALF;
      const h = sample(H, x, z), g = CS.slopeAt(x, z), sl = Math.hypot(g.x, g.z), n = CS.fbm(x * 0.22, z * 0.22);
      let c = mix3(C.gumA, C.gumB, smooth(0.3, 0.7, n));
      const lawn = Math.max(
        smooth(17, 15.5, Math.hypot(x - PLACES.garden.x, z - PLACES.garden.z) + (n - 0.5) * 3),
        smooth(17, 13, Math.hypot(x - PLACES.hill.x, z - PLACES.hill.z)) * smooth(0.95, 0.6, sl) * smooth(3.4, 5, h),
        smooth(6.2, 5.2, Math.hypot(x - PLACES.brush.x, z - PLACES.brush.z) + (n - 0.5) * 2),
        smooth(3.8, 3.2, Math.hypot(x - PLACES.isle.x, z - PLACES.isle.z) + (n - 0.5) * 2));
      c = mix3(c, mix3(C.lawnA, C.lawnB, smooth(0.35, 0.65, n)), lawn);
      const q = smooth(25, 22, Math.hypot(x - PLACES.quarry.x, z - PLACES.quarry.z) + (n - 0.5) * 4);
      c = mix3(c, mix3(C.rockA, C.rockB, smooth(0.3, 0.7, n)), q);
      c = mix3(c, C.sand, smooth(2.1, 1.3, h + (n - 0.5) * 0.9));
      c = mix3(c, C.wet, smooth(0.45, 0.1, h));
      c = mix3(c, C.bed, smooth(-0.1, -0.9, h));
      const band = 0.5 + 0.5 * Math.sin(h * 3.1 + n * 5);
      if (h > 0.8) c = mix3(c, q > 0.5 ? mix3(C.rockC, C.rockB, band) : mix3(C.cliff, C.cliffB, band), smooth(0.85, 1.4, sl));
      const o = (j * M + i) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    lx.putImageData(img, 0, 0);

    const cv = CS.canvas(size, size), g = cv.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(low, 0, 0, size, size);
    const k = size / (2 * HALF);
    g.setTransform(k, 0, 0, k, size / 2, size / 2);           // from here on, draw in world units
    g.lineCap = 'round'; g.lineJoin = 'round';

    const along = (d, s0, s1) => {
      g.beginPath();
      for (let i = 0; i <= 160; i++) { const p = CS.arch.off(lerp(s0, s1, i / 160), d); if (i) g.lineTo(p.x, p.z); else g.moveTo(p.x, p.z); }
    };
    const path = (pts, w) => {
      const draw = () => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };
      draw(); g.strokeStyle = '#F2808F'; g.lineWidth = w + 0.7; g.stroke();
      draw(); g.strokeStyle = '#FFE6DC'; g.lineWidth = w; g.stroke();
    };
    for (const p of PATHS) path(p.pts, p.w);

    along(9.3, 0.004, 0.996); g.strokeStyle = '#F2808F'; g.lineWidth = 7.4; g.stroke();
    along(9.3, 0.004, 0.996); g.strokeStyle = '#FFE9E0'; g.lineWidth = 6.7; g.stroke();
    along(-7.5, 0.01, 0.99); g.strokeStyle = '#F2808F'; g.lineWidth = 4; g.stroke();
    along(-7.5, 0.01, 0.99); g.strokeStyle = '#FFE9E0'; g.lineWidth = 3.4; g.stroke();
    /* paving joints */
    g.strokeStyle = 'rgba(222,120,132,.34)'; g.lineWidth = 0.1;
    const slabs = Math.round(archLen / 2.1);
    for (let i = 1; i < slabs; i++) {
      const s = i / slabs, a = CS.arch.off(s, 6.1), b = CS.arch.off(s, 12.5), c = CS.arch.off(s, -5.9), d = CS.arch.off(s, -9.1);
      g.beginPath(); g.moveTo(a.x, a.z); g.lineTo(b.x, b.z); g.moveTo(c.x, c.z); g.lineTo(d.x, d.z); g.stroke();
    }
    along(9.3, 0.004, 0.996); g.lineWidth = 0.1; g.stroke();

    /* Smile Square, with the ghost from the logo set into the paving */
    const S = PLACES.square, disc = (x, z, r, c) => { g.beginPath(); g.arc(x, z, r, 0, TAU); g.fillStyle = c; g.fill(); };
    disc(S.x, S.z + 1, 15.2, '#F2808F'); disc(S.x, S.z + 1, 14.8, '#FFEDE5'); disc(S.x, S.z + 1, 13.2, '#FFDAD2'); disc(S.x, S.z + 1, 12.8, '#FFEDE5');
    g.save(); g.beginPath(); g.arc(S.x, S.z + 1, 12.8, 0, TAU); g.clip();
    g.strokeStyle = 'rgba(222,120,132,.3)'; g.lineWidth = 0.1;
    for (let r = 2.2; r < 13; r += 2.2) { g.beginPath(); g.arc(S.x, S.z + 1, r, 0, TAU); g.stroke(); }
    for (let i = 0; i < 24; i++) { const t = (i / 24) * TAU; g.beginPath(); g.moveTo(S.x + Math.cos(t) * 4.4, S.z + 1 + Math.sin(t) * 4.4); g.lineTo(S.x + Math.cos(t) * 13, S.z + 1 + Math.sin(t) * 13); g.stroke(); }
    g.restore();

    disc(PLACES.quarry.x + 2, PLACES.quarry.z, 8.5, 'rgba(255,255,255,.2)');
    disc(PLACES.brush.x, PLACES.brush.z, 4.1, '#FFE9E0');
    return cv;
  }

  /* ---------- building it ---------- */
  CS.buildWorld = function (scene, quality) {
    const pos = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2), idx = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = j * N + i;
      pos[o * 3] = -HALF + i * STEP; pos[o * 3 + 1] = H[o]; pos[o * 3 + 2] = -HALF + j * STEP;
      uv[o * 2] = i / (N - 1); uv[o * 2 + 1] = 1 - j / (N - 1);
      if (i < N - 1 && j < N - 1) {
        const a = o, b = o + 1, c = o + N, d = o + N + 1;
        if (Math.max(H[a], H[b], H[c], H[d]) > -3.2) {
          if (Math.abs(H[a] - H[d]) < Math.abs(H[b] - H[c])) idx.push(a, c, d, a, d, b); else idx.push(a, c, b, b, c, d);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const land = CS.mesh(geo, CS.mat({ vertexColors: false, map: CS.texture(groundCanvas(quality.ground)) }), true, true);
    scene.add(land);

    /* the ghost from the logo, set into the paving as a sharp inlay */
    {
      const c = CS.canvas(1024, 1024), g = c.getContext('2d'), r = 4.3, d = new THREE.CircleGeometry(r, 64, 0).rotateX(-Math.PI / 2);
      g.fillStyle = '#0092FF'; g.beginPath(); g.arc(512, 512, 506, 0, TAU); g.fill();
      g.translate(512, 512); g.scale(18.6, 18.6); g.translate(-14.45, -16.9); g.fillStyle = '#FFFFFF';
      g.fill(new Path2D(CS.brand.ghostBody + CS.brand.ghostSmile));
      const rings = new THREE.RingGeometry(0.01, r, 48, 8).rotateX(-Math.PI / 2), p = rings.attributes.position; d.dispose();
      for (let i = 0; i < p.count; i++) p.setY(i, CS.heightAt(PLACES.square.x + p.getX(i), PLACES.square.z + 7.6 + p.getZ(i)) + 0.035);
      rings.computeVertexNormals();
      const m = CS.mesh(rings, CS.mat({ vertexColors: false, map: CS.texture(c), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }), false, true);
      m.position.set(PLACES.square.x, 0, PLACES.square.z + 7.6); scene.add(m);
    }

    /* ---- sea ---- */
    const half16 = new Uint16Array(N * N);
    for (let i = 0; i < half16.length; i++) half16[i] = THREE.DataUtils.toHalfFloat(H[i]);
    const htex = new THREE.DataTexture(half16, N, N, THREE.RedFormat, THREE.HalfFloatType);
    htex.magFilter = htex.minFilter = THREE.LinearFilter; htex.needsUpdate = true;
    const seaU = {
      uTime: CS.uni.uTime, uNight: CS.uni.uNight, uPing: CS.uni.uPing, uPingA: CS.uni.uPingA, uPingC: CS.uni.uPingC,
      uH: { value: htex }, uFog: { value: new THREE.Color() }, uLightDir: { value: new THREE.Vector3(0, 1, 0) },
      uSkyLo: { value: new THREE.Color() }, uDusk: { value: 0 },
      uDepth: CS.uni.uDepth, uDepthOn: CS.uni.uDepthOn, uLens: CS.uni.uLens, uNoise: CS.uni.uNoise, uWave: { value: 0.17 }, uFlowMap: { value: CS.flowMap({ half: HALF, height: CS.heightAt, sea: 0, wind: [0.62, -0.38] }) },
      cShal: { value: new THREE.Color('#7FE3F7') }, cMid: { value: new THREE.Color('#1FA5FF') }, cDeep: { value: new THREE.Color('#0A6FE0') }
    };
    const sea = new THREE.Mesh(CS.waterGrid(980, 2.6), new THREE.ShaderMaterial({
      uniforms: seaU, transparent: true,
      /* the surface really moves: small waves in deep water, and a slow breath in and out on the beach */
      vertexShader: CS.GL.wave + `uniform sampler2D uH; void main(){ vec3 w = (modelMatrix * vec4(position, 1.)).xyz; vec2 uv = (w.xz + ${HALF.toFixed(1)}) / ${(2 * HALF).toFixed(1)}, e = step(vec2(0.), uv) * step(uv, vec2(1.)); float d = mix(5., max(-texture2D(uH, uv).r, 0.), e.x * e.y);
        w.y += csWave(w.xz) * uWave * smoothstep(.5, 3.2, d) * smoothstep(190., 70., length(w.xz)) + sin(uTime * .8) * .035; csOut(w); }`,
      fragmentShader: CS.GL.water + `
        uniform float uNight, uPingA, uDusk; uniform sampler2D uH; uniform vec4 uPing;
        uniform vec3 uFog, uLightDir, uSkyLo, cShal, cMid, cDeep, uPingC;
        void main(){
          vec2 uv = (vW.xz + ${HALF.toFixed(1)}) / ${(2 * HALF).toFixed(1)};
          vec2 e = smoothstep(vec2(0.), vec2(.04), uv) * smoothstep(vec2(0.), vec2(.04), 1. - uv);
          float h = mix(-5., texture2D(uH, uv).r, e.x * e.y), depth = max(-h, 0.);
          /* the current carries the pattern along the coast */
          vec2 run = mix(vec2(.62, -.38), (texture2D(uFlowMap, uv).rg - .5) * 2., e.x * e.y); vec4 A = csFlow(uNoise, vW.xz * .074, run, uTime * .15, .34);
          float n = A.r, n2 = csFlow(uNoise, vW.xz * .098 + .5, run, uTime * .21, .3).a, lace = smoothstep(.45, .95, A.b), gap = csGap();
          float far = distance(vW.xz, cameraPosition.xz);
          vec3 c = mix(cDeep, cMid, exp(-depth * .3 + .2 * n));
          c = mix(c, cShal, smoothstep(.0, 1., exp(-depth * .95)));
          /* slow broken highlights, fading with distance so they never shimmer */
          float near = exp(-far * .016);
          c += vec3(.09, .12, .13) * smoothstep(.54, .70, n * .55 + n2 * .45) * near * smoothstep(1.2, 3.4, depth);
          /* shoreline foam, and two rings that drift in */
          float lap = depth + (n2 - .5) * .34 + sin(uTime * .9 + n * 6.) * .06;
          c = mix(c, vec3(1.), lace * (.30 * smoothstep(2.6, .3, depth) + .05) * near);
          float foam = smoothstep(.34, .22, lap);
          float ring = fract(depth * .62 + uTime * .11 + n * .28);
          foam = max(foam, smoothstep(.10, .02, abs(ring - .5)) * smoothstep(2.3, .5, depth) * .6);
          /* and foam round everything that stands in the water, the ghost too */
          foam = max(foam, smoothstep(.40, .16, gap + (n2 - .5) * .5)); foam = max(foam, smoothstep(.13, .03, abs(fract(gap * .95 - uTime * .34 + n * .3) - .5)) * smoothstep(1.5, .35, gap) * .55);
          c = mix(c, vec3(1.), foam * .92);
          vec3 V = normalize(cameraPosition - vW), Nn = normalize(vec3((n - .5) * .22, 1., (n2 - .5) * .22));
          float fr = pow(1. - clamp(V.y, 0., 1.), 4.);
          c = mix(c, uSkyLo, fr * .55);
          float gl = pow(max(dot(reflect(-V, Nn), uLightDir), 0.), 90.);
          vec3 night = c * vec3(.13, .20, .50) + vec3(.004, .008, .03);
          c = mix(c, night, uNight);
          c += mix(vec3(1., .93, .8), vec3(.62, .74, 1.), uNight) * gl * mix(.75, .85, uNight);
          float pd = distance(vW.xz, uPing.xz) - uPing.w;
          c += uPingC * uPingA * smoothstep(1.2, 0., abs(pd)) * .8;
          c = mix(c, uFog, smoothstep(90., 330., far));
          /* clear where it is shallow, so you can see the bottom, and solid blue where it is deep */
          float see = uDepthOn > .5 ? smoothstep(0., 2.5, min(gap, depth + .4)) : smoothstep(-.5, .5, depth); gl_FragColor = vec4(c, max(mix(.46, 1., see), foam));
          #include <colorspace_fragment>
        }`
    }));
    sea.renderOrder = -1;
    scene.add(sea);

    /* ---- sky, with the brand's smile for a moon ---- */
    const mc = CS.canvas(256, 256), mx = mc.getContext('2d');
    mx.fillStyle = '#000'; mx.fillRect(0, 0, 256, 256);
    mx.translate(128, 128); mx.scale(11, 11); mx.translate(-14.35, -15.6);
    mx.fillStyle = '#fff'; mx.fill(new Path2D(CS.brand.ghostSmile));
    const moonTex = new THREE.CanvasTexture(mc);
    const skyU = {
      uTime: CS.uni.uTime, uNight: CS.uni.uNight, uMoon: { value: moonTex },
      uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() },
      uSun: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) }, uMoonK: { value: 1 }, uClear: { value: new THREE.Vector2(-2, 2) }, uSunC: { value: new THREE.Color() }
    };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), new THREE.ShaderMaterial({
      uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec3 vD; varying vec4 vC; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); vC = p; gl_Position = p.xyww; }',
      fragmentShader: `
        varying vec3 vD; varying vec4 vC; uniform float uTime, uNight; uniform sampler2D uMoon; uniform vec2 uClear;
        uniform vec3 uTop, uMid, uLow, uSun, uMoonDir, uSunC; uniform float uMoonK;
        float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vD); float y = d.y;
          vec3 c = mix(uLow, uMid, smoothstep(.0, .17, y)); c = mix(c, uTop, smoothstep(.08, .56, y));
          float s = max(dot(d, uSun), 0.);
          c += uSunC * (smoothstep(.9988, .9994, s) * .9 + pow(s, 260.) * .5 + pow(s, 14.) * .22 * smoothstep(.0, .16, y));
          /* stars: one per cell, still and small */
          vec3 g = d * 62., ip = floor(g); float r = h31(ip);
          float st = smoothstep(.30, .0, length(fract(g) - .5 - (vec3(h31(ip + 3.), h31(ip + 5.), h31(ip + 9.)) - .5) * .5));
          /* none in the top left corner while there are words in it: left of uClear.x and above uClear.y, on a screen that goes from -1 to 1 */
          vec2 sc = vC.xy / vC.w - uClear; st *= 1. - (1. - smoothstep(0., .04, sc.x)) * smoothstep(-.04, 0., sc.y);
          c += vec3(.8, .88, 1.) * st * step(.955, r) * (.65 + .35 * sin(uTime * 1.3 + r * 90.)) * smoothstep(.02, .3, y) * uNight;
          /* moon */
          vec3 mr = normalize(cross(vec3(0, 1, 0), uMoonDir)), mu = cross(uMoonDir, mr);
          float md = dot(d, uMoonDir);
          if (md > .8) {
            vec2 q = vec2(dot(d, mr), dot(d, mu)) / md * uMoonK;
            float m = texture2D(uMoon, vec2(-q.x, q.y) * 3.4 + .5).r * step(max(abs(q.x), abs(q.y)), .146);
            c = mix(c, vec3(.96, .985, 1.), smoothstep(.35, .65, m) * smoothstep(.05, .5, uNight));
          }
          /* the glow stops at the horizon, where the sea takes over */
          c += (vec3(.30, .42, .9) * pow(max(md, 0.), 60.) * .38 + vec3(.2, .3, .8) * pow(max(md, 0.), 9.) * .16) * uNight * smoothstep(.0, .16, y);
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`
    }));
    sky.renderOrder = -10; sky.frustumCulled = false;
    scene.add(sky);

    /* ---- light ---- */
    scene.fog = new THREE.Fog('#CFEBFF', 95, 330);
    const hemi = new THREE.HemisphereLight('#FFFFFF', '#FFFFFF', 1);
    const sun = new THREE.DirectionalLight('#FFFFFF', 1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(quality.shadow, quality.shadow);
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
    scene.add(hemi, sun, sun.target);
    const setSpan = (r) => {
      const c = sun.shadow.camera;
      if (c.right === r) return;
      c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = 320; c.updateProjectionMatrix();
    };

    const col = (a, b, t) => CS.mix(a, b, t);
    const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3(), key = new THREE.Vector3();
    const api = {
      night: 0, sun, sea, land, focus: new THREE.Vector3(0, 3, 40), span: 46,
      /* n: 0 is mid-morning, 1 is moonlight. In between, the sun sets and the moon comes up. */
      setNight(n) {
        api.night = n;
        const dusk = Math.pow(Math.sin(clamp(n) * Math.PI), 1.6), dark = smooth(0.28, 0.72, n);
        const sa = lerp(0.78, -0.5, smooth(0, 0.62, n)), saz = lerp(0.62, 2.1, n);
        sunDir.set(Math.sin(saz) * Math.cos(sa), Math.sin(sa), Math.cos(saz) * Math.cos(sa));
        const ma = lerp(-0.5, 0.44, smooth(0.4, 1, n)), maz = lerp(3.9, 2.9, n);
        moonDir.set(Math.sin(maz) * Math.cos(ma), Math.sin(ma), Math.cos(maz) * Math.cos(ma));
        const useSun = n < 0.5;
        key.copy(useSun ? sunDir : moonDir); key.y = Math.max(key.y, 0.2); key.normalize();
        const power = useSun ? smooth(0.5, 0.3, n) : smooth(0.55, 0.85, n);
        sun.color.copy(useSun ? col('#FFF1DC', '#FF9A6A', dusk) : CS.color('#9DB6FF'));
        sun.intensity = power * (useSun ? 2.3 : 1.35);
        hemi.color.copy(col(col('#D3EBFF', '#6E82F0', dark), '#FFB59A', dusk * 0.45));
        hemi.groundColor.copy(col(col('#FFD9D2', '#4B3590', dark), '#D9688A', dusk * 0.4));
        hemi.intensity = lerp(2.02, 1.12, dark);
        skyU.uTop.value.copy(col(col('#0A74EC', '#060A2C', dark), '#5A54C8', dusk * 0.5));
        skyU.uMid.value.copy(col(col('#4DB1FF', '#141B5E', dark), '#FF9E93', dusk * 0.62));
        skyU.uSun.value.copy(sunDir); skyU.uMoonDir.value.copy(moonDir);
        skyU.uSunC.value.copy(col('#FFF6E0', '#FFB27A', dusk)).multiplyScalar(smooth(0.72, 0.45, n));
        const fog = col(col('#CDEBFF', '#2A2F86', dark), '#FFBFA0', dusk * 0.7);
        scene.fog.color.copy(fog); seaU.uFog.value.copy(fog); skyU.uLow.value.copy(fog);      // same colour, so no seam at the horizon
        seaU.uSkyLo.value.copy(skyU.uMid.value);
        seaU.uLightDir.value.copy(key); seaU.uDusk.value = dusk;
        CS.uni.uNight.value = smooth(0.35, 0.75, n);
        CS.uni.uRim.value.copy(col('#DDF1FF', '#7E97FF', dark));
      },
      update(dt, cam) {
        setSpan(api.span);
        /* snap the shadow map to its own texels so edges don't crawl as the player moves */
        const t = (api.span * 2) / quality.shadow;
        sun.target.position.set(Math.round(api.focus.x / t) * t, Math.round(api.focus.y / t) * t, Math.round(api.focus.z / t) * t);
        sun.position.copy(sun.target.position).addScaledVector(key, 130);
        sky.position.copy(cam.position);
      },
      uniforms: { sky: skyU, sea: seaU }
    };
    api.setNight(0);
    return api;
  };

  CS.WORLD = { HALF, N, STEP, RAMP };
})();
