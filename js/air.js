/* The land, sky, light and water of the places beyond the town. The town has its own in world.js. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, TAU } = CS;

  /* ---------- sky and light ----------
     o: { top, mid, low, fog: [near, far], sun: { color, power, yaw, pitch }, hemi: { sky, ground, power }, rim, stars, moon: { yaw, pitch }, disc } */
  CS.makeAir = function (root, scene, o, quality) {
    o = Object.assign({ top: '#0A74EC', mid: '#4DB1FF', low: '#CDEBFF', fog: [95, 330], rim: '#DDF1FF', stars: 0, disc: 1 }, o);
    const sunO = Object.assign({ color: '#FFF1DC', power: 2.3, yaw: 0.62, pitch: 0.78 }, o.sun), hemiO = Object.assign({ sky: '#D3EBFF', ground: '#FFD9D2', power: 2 }, o.hemi);
    const mc = CS.canvas(256, 256), mx = mc.getContext('2d');
    mx.fillStyle = '#000'; mx.fillRect(0, 0, 256, 256);
    if (o.moon) { mx.translate(128, 128); mx.scale(11, 11); mx.translate(-14.35, -15.6); mx.fillStyle = '#fff'; mx.fill(new Path2D(CS.brand.ghostSmile)); }
    const dir = (yaw, pitch) => new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const key = dir(sunO.yaw, sunO.pitch), fog = CS.color(o.low).clone();
    const U = {
      uTime: CS.uni.uTime, uStars: { value: o.stars }, uMoon: { value: new THREE.CanvasTexture(mc) }, uMoonOn: { value: o.moon ? 1 : 0 },
      uTop: { value: CS.color(o.top).clone() }, uMid: { value: CS.color(o.mid).clone() }, uLow: { value: fog }, uSun: { value: key }, uDisc: { value: o.disc },
      uSunC: { value: CS.color(sunO.color).clone() }, uMoonDir: { value: o.moon ? dir(o.moon.yaw, o.moon.pitch) : new THREE.Vector3(0, -1, 0) }, uDown: { value: CS.color(o.under || o.low).clone() }
    };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 24), new THREE.ShaderMaterial({
      uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `
        varying vec3 vD; uniform float uTime, uStars, uDisc, uMoonOn; uniform sampler2D uMoon;
        uniform vec3 uTop, uMid, uLow, uDown, uSun, uMoonDir, uSunC;
        float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vD); float y = d.y;
          vec3 c = mix(uLow, uMid, smoothstep(.0, .17, y)); c = mix(c, uTop, smoothstep(.08, .56, y)); c = mix(c, uDown, smoothstep(-.02, -.5, y));
          float s = max(dot(d, uSun), 0.);
          c += uSunC * (smoothstep(.9988, .9994, s) * .9 + pow(s, 260.) * .5 + pow(s, 14.) * .22) * uDisc * smoothstep(-.05, .16, y);
          vec3 g = d * 62., ip = floor(g); float r = h31(ip);
          float st = smoothstep(.30, .0, length(fract(g) - .5 - (vec3(h31(ip + 3.), h31(ip + 5.), h31(ip + 9.)) - .5) * .5));
          c += vec3(.8, .88, 1.) * st * step(.95, r) * (.65 + .35 * sin(uTime * 1.3 + r * 90.)) * uStars;
          if (uMoonOn > .5) {
            vec3 mr = normalize(cross(vec3(0, 1, 0), uMoonDir)), mu = cross(uMoonDir, mr); float md = dot(d, uMoonDir);
            if (md > .8) {
              vec2 q = vec2(dot(d, mr), dot(d, mu)) / md; float m = texture2D(uMoon, vec2(-q.x, q.y) * 2.6 + .5).r * step(max(abs(q.x), abs(q.y)), .19);
              c = mix(c, vec3(.96, .985, 1.), smoothstep(.35, .65, m));
            }
            c += vec3(.30, .42, .9) * pow(max(md, 0.), 60.) * .38 + vec3(.2, .3, .8) * pow(max(md, 0.), 9.) * .16;
          }
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`
    }));
    sky.renderOrder = -10; sky.frustumCulled = false; root.add(sky);

    const haze = new THREE.Fog(fog.getHex(), o.fog[0], o.fog[1]); haze.color.copy(fog);
    const hemi = new THREE.HemisphereLight(CS.color(hemiO.sky), CS.color(hemiO.ground), hemiO.power), sun = new THREE.DirectionalLight(CS.color(sunO.color), sunO.power);
    sun.castShadow = true; sun.shadow.mapSize.set(quality.shadow, quality.shadow); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
    root.add(hemi, sun, sun.target);
    const ray = key.clone(); ray.y = Math.max(ray.y, 0.2); ray.normalize();
    const setSpan = r => { const c = sun.shadow.camera; if (c.right === r) return; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = 320; c.updateProjectionMatrix(); };
    const A = {
      night: 0, sun, hemi, sky, key: ray, focus: new THREE.Vector3(), span: 46, uniforms: U, haze,
      /* called when the player arrives, because fog and the shared colours belong to the whole picture */
      enter(night) { CS.uni.uSkyAir.value.set(o.clouds || 0, o.ripples || 0, o.sea || 0, o.reach || 1); scene.fog = haze; CS.uni.uNight.value = night; CS.uni.uRim.value.copy(CS.color(o.rim)); },
      setNight() {},
      update(dt, cam) {
        setSpan(A.span);
        const t = (A.span * 2) / quality.shadow;
        sun.target.position.set(Math.round(A.focus.x / t) * t, Math.round(A.focus.y / t) * t, Math.round(A.focus.z / t) * t);
        sun.position.copy(sun.target.position).addScaledVector(ray, 130);
        sky.position.copy(cam.position);
      }
    };
    return A;
  };

  /* ---------- ground ----------
     o: { half, n, height(x, z), color(x, z, h, slope, noise) -> [r, g, b] from 0 to 255, draw(ctx) in metres, res, cut: leave out ground lower than this, mat }
     Returns { height, slope, mesh, tex }. */
  CS.makeLand = function (root, o, quality) {
    o = Object.assign({ half: 88, n: 201, cut: -1e9 }, o);
    const N = o.n, HALF = o.half, ST = (HALF * 2) / (N - 1), H = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = o.height(-HALF + i * ST, -HALF + j * ST);
    const out = o.out === undefined ? -40 : o.out;
    const height = (x, z) => {
      if (Math.abs(x) > HALF || Math.abs(z) > HALF) return out;
      const fx = clamp((x + HALF) / ST, 0, N - 1.001), fz = clamp((z + HALF) / ST, 0, N - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = j * N + i;
      return lerp(lerp(H[a], H[a + 1], u), lerp(H[a + N], H[a + N + 1], u), v);
    };
    const slope = (x, z) => { const e = 0.5; return { x: (height(x + e, z) - height(x - e, z)) / (2 * e), z: (height(x, z + e) - height(x, z - e)) / (2 * e) }; };

    const M = 512, low = CS.canvas(M, M), lx = low.getContext('2d'), img = lx.createImageData(M, M);
    /* the soft blotches: worked out for every other dot and blended in between, which takes a quarter of the time */
    const R = M / 2 + 1, S = new Float32Array(R * R); for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) S[j * R + i] = CS.fbm((-HALF + ((i * 2) / M) * 2 * HALF) * 0.22 + 40, (-HALF + ((j * 2) / M) * 2 * HALF) * 0.22 + 40);
    const blotch = (i, j) => { const u = (i + 0.5) / 2, v = (j + 0.5) / 2, a = u | 0, b = v | 0, k = b * R + a, s = u - a; return lerp(lerp(S[k], S[k + 1], s), lerp(S[k + R], S[k + R + 1], s), v - b); };
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const x = -HALF + ((i + 0.5) / M) * 2 * HALF, z = -HALF + ((j + 0.5) / M) * 2 * HALF, g = slope(x, z), k = (j * M + i) * 4;
      const c = o.color(x, z, height(x, z), Math.hypot(g.x, g.z), blotch(i, j));
      img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
    }
    lx.putImageData(img, 0, 0);
    const size = Math.min(o.res || quality.ground, quality.ground), cv = CS.canvas(size, size), g = cv.getContext('2d'), k = size / (2 * HALF);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(low, 0, 0, size, size);
    g.setTransform(k, 0, 0, k, size / 2, size / 2); g.lineCap = 'round'; g.lineJoin = 'round';
    if (o.draw) o.draw(g);

    const pos = new Float32Array(N * N * 3), uv = new Float32Array(N * N * 2), idx = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * N + i; pos[a * 3] = -HALF + i * ST; pos[a * 3 + 1] = H[a]; pos[a * 3 + 2] = -HALF + j * ST; uv[a * 2] = i / (N - 1); uv[a * 2 + 1] = 1 - j / (N - 1);
      if (i < N - 1 && j < N - 1) {
        const b = a + 1, c = a + N, d = c + 1; if (Math.max(H[a], H[b], H[c], H[d]) <= o.cut) continue;
        if (Math.abs(H[a] - H[d]) < Math.abs(H[b] - H[c])) idx.push(a, c, d, a, d, b); else idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const mesh = CS.mesh(geo, CS.mat(Object.assign({ vertexColors: false, map: CS.texture(cv) }, o.mat)), true, true); root.add(mesh);
    const h16 = new Uint16Array(N * N); for (let i = 0; i < h16.length; i++) h16[i] = THREE.DataUtils.toHalfFloat(H[i]);
    const tex = new THREE.DataTexture(h16, N, N, THREE.RedFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    return { height, slope, mesh, tex, half: HALF, n: N, step: ST, H };
  };

  /* ---------- water, milk, coffee, toffee ----------
     o: { y, size, x, z, shape: 'plane' or a radius, land (from makeLand, for foam at the edges), shallow, mid, deep, foam, glint, flow: 0 to 2, thick: 0 clear to 1 solid, fogTo } */
  CS.makeLiquid = function (root, o) {
    o = Object.assign({ y: 0, x: 0, z: 0, size: 1400, shallow: '#7FE3F7', mid: '#1FA5FF', deep: '#0A6FE0', foam: '#FFFFFF', glint: '#FFF3DC', flow: 1, thick: 0.4, fogTo: '#CDEBFF', fog: [90, 330] }, o);
    const L = o.land, V = c => ({ value: CS.color(c).clone() });
    const u = {
      uTime: CS.uni.uTime, uPing: CS.uni.uPing, uPingA: CS.uni.uPingA, uPingC: CS.uni.uPingC, uH: { value: L ? L.tex : null }, uHalf: { value: L ? L.half : 1 }, uY: { value: o.y },
      cS: V(o.shallow), cM: V(o.mid), cD: V(o.deep), cF: V(o.foam), cG: V(o.glint), cFog: V(o.fogTo), uFlow: { value: o.flow }, uThick: { value: o.thick }, uFogD: { value: new THREE.Vector2(o.fog[0], o.fog[1]) },
      uDepth: CS.uni.uDepth, uDepthOn: CS.uni.uDepthOn, uLens: CS.uni.uLens, uNoise: CS.uni.uNoise, uWave: { value: o.wave === undefined ? lerp(0.13, 0.05, o.thick) * Math.min(1, o.flow + 0.3) : o.wave }, uFlowMap: { value: L ? CS.flowMap({ half: L.half, height: L.height, sea: o.y, wind: [0.5, 0.42] }) : CS.flowStill() },
      uLight: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() }, uRound: { value: o.r || 0 }, uMid: { value: new THREE.Vector2(o.x, o.z) }
    };
    const geo = o.r ? CS.waterGrid(o.r, Math.max(1.2, o.r / 12), 56) : o.size > 300 ? CS.waterGrid(o.size * 0.7, 2.8) : new THREE.PlaneGeometry(o.size, o.size2 || o.size, 20, 20).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: u, transparent: true,
      vertexShader: CS.GL.wave + `uniform float uFlow; void main(){ vec3 w = (modelMatrix * vec4(position, 1.)).xyz; w.y += csWave(w.xz) * uWave * smoothstep(190., 70., length(w.xz)); csOut(w); }`,
      fragmentShader: CS.GL.water + `
        uniform float uPingA, uHalf, uY, uFlow, uThick, uRound; uniform sampler2D uH; uniform vec4 uPing; uniform vec2 uFogD, uMid;
        uniform vec3 cS, cM, cD, cF, cG, cFog, uPingC, uLight;
        void main(){
          float depth = 4.; vec2 run = vec2(.6, -.28);
          ${L ? 'vec2 uv = (vW.xz + uHalf) / (2. * uHalf); vec2 e = smoothstep(vec2(0.), vec2(.02), uv) * smoothstep(vec2(0.), vec2(.02), 1. - uv); depth = max(uY - mix(uY - 6., texture2D(uH, uv).r, e.x * e.y), 0.); run = mix(run, (texture2D(uFlowMap, uv).rg - .5) * 2., e.x * e.y);' : 'if (uRound > 0.) depth = (uRound - distance(vW.xz, uMid)) * .9;'}
          float t = uTime * uFlow, far = distance(vW.xz, cameraPosition.xz), gap = csGap(); vec4 A = csFlow(uNoise, vW.xz * .074, run, t * .15, .34); float n = A.r, n2 = csFlow(uNoise, vW.xz * .098 + .5, run, t * .21, .3).a, lace = smoothstep(.45, .95, A.b);
          vec3 c = mix(cD, cM, exp(-depth * .3 + .2 * n)); c = mix(c, cS, smoothstep(0., 1., exp(-depth * .95)));
          float near = exp(-far * .016);
          c += cG * .14 * smoothstep(.54, .70, n * .55 + n2 * .45) * near * smoothstep(.8, 2.6, depth);
          float lap = depth + (n2 - .5) * .34 + sin(t * .9 + n * 6.) * .06, foam = smoothstep(.34, .22, lap), ring = fract(depth * .62 + t * .11 + n * .28);
          foam = max(foam, smoothstep(.10, .02, abs(ring - .5)) * smoothstep(2.3, .5, depth) * .6); c = mix(c, cF, lace * (.24 * smoothstep(2.6, .3, depth) + .05) * near * (1. - uThick * .5));
          foam = max(foam, smoothstep(.36, .14, gap + (n2 - .5) * .45)); foam = max(foam, smoothstep(.13, .03, abs(fract(gap * .95 - t * .34 + n * .3) - .5)) * smoothstep(1.5, .35, gap) * .5); c = mix(c, cF, foam * .92);
          vec3 V = normalize(cameraPosition - vW), Nn = normalize(vec3((n - .5) * .26, 1., (n2 - .5) * .26)); float fr = pow(1. - clamp(V.y, 0., 1.), 4.);
          c = mix(c, cFog, fr * .4); c += cG * pow(max(dot(reflect(-V, Nn), uLight), 0.), 70.) * .7;
          c += uPingC * uPingA * smoothstep(1.2, 0., abs(distance(vW.xz, uPing.xz) - uPing.w)) * .6;
          c = mix(c, cFog, smoothstep(uFogD.x, uFogD.y, far));
          float see = uDepthOn > .5 ? smoothstep(0., 2.4, min(gap, depth + .4)) : smoothstep(-.6, .6, depth); gl_FragColor = vec4(c, max(mix(mix(.44, 1., uThick), 1., see), foam));
          #include <colorspace_fragment>
        }`
    }));
    m.position.set(o.x, o.y, o.z); m.renderOrder = -1; root.add(m);
    return { mesh: m, uniforms: u, set(y) { m.position.y = y; u.uY.value = y; } };
  };
})();
