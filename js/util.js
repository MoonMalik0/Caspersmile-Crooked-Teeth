/* Maths, noise, geometry and material helpers shared by every other file. */
(function () {
  'use strict';
  const CS = (window.CS = window.CS || {});
  const TAU = Math.PI * 2;

  /* ---------- maths ---------- */
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
  const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const ease = {
    inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    out: t => 1 - Math.pow(1 - t, 3),
    in: t => t * t * t,
    /* overshoots a little, then settles: used when a house clicks into place */
    settle: t => (t >= 1 ? 1 : 1 - Math.pow(2, -8 * t) * Math.cos(t * 9.4))
  };
  Object.assign(CS, { TAU, clamp, lerp, smooth, damp, angDiff, ease });
  CS.dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));

  /* Seeded random, so the island is the same for everybody. */
  CS.rng = function (seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const noise = (CS.noise = function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
  });
  CS.fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 9, y * 2.1 + 4) * 0.3 + noise(x * 4.3 + 2, y * 4.3 + 7) * 0.15;

  /* ---------- colour ---------- */
  const cache = {};
  CS.color = c => (c && c.isColor ? c : cache[c] || (cache[c] = new THREE.Color(c)));
  CS.mix = (a, b, t) => CS.color(a).clone().lerp(CS.color(b), t);

  /* ---------- geometry ---------- */

  /* Gives every vertex a colour, and a glow (0 to 1) that lights up at night.
     `c` is a colour, or a function (x, y, z, nx, ny, nz) that returns one. */
  CS.paint = function (g, c, glow) {
    const p = g.attributes.position, n = g.attributes.normal, k = p.count;
    const col = new Float32Array(k * 3), gl = new Float32Array(k);
    const fn = typeof c === 'function' ? c : null, flat = fn ? null : CS.color(c);
    for (let i = 0; i < k; i++) {
      const q = fn ? fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)) : flat;
      col[i * 3] = q.r; col[i * 3 + 1] = q.g; col[i * 3 + 2] = q.b;
      gl[i] = glow || 0;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(gl, 1));
    return g;
  };

  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const _p = new THREE.Vector3(), _s = new THREE.Vector3();
  CS.matrix = function (x, y, z, rx, ry, rz, sx, sy, sz) {
    _e.set(rx || 0, ry || 0, rz || 0, 'YXZ');
    sx = sx === undefined ? 1 : sx;
    return new THREE.Matrix4().compose(
      _p.set(x || 0, y || 0, z || 0), _q.setFromEuler(_e),
      _s.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz));
  };
  /* Moves, turns and scales a geometry in place. */
  CS.put = (g, ...a) => g.applyMatrix4(CS.matrix(...a));

  /* Joins painted geometries into one, so a whole house is one draw call. */
  CS.merge = function (list) {
    let nv = 0, ni = 0;
    for (const g of list) {
      nv += g.attributes.position.count;
      ni += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3);
    const col = new Float32Array(nv * 3).fill(1), glo = new Float32Array(nv);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, i = 0;
    for (const g of list) {
      const a = g.attributes, k = a.position.count;
      pos.set(a.position.array, v * 3);
      nor.set(a.normal.array, v * 3);
      if (a.color) col.set(a.color.array, v * 3);
      if (a.glow) glo.set(a.glow.array, v);
      if (g.index) { const q = g.index.array; for (let j = 0; j < q.length; j++) idx[i++] = q[j] + v; }
      else for (let j = 0; j < k; j++) idx[i++] = j + v;
      v += k;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setAttribute('glow', new THREE.BufferAttribute(glo, 1));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  };

  /* Skins a stack of closed rings, bottom to top. Each ring is [[x, y, z], ...]
     and every ring has the same number of points, with the angle rising from +x to +z. */
  CS.loft = function (rings, capBottom, capTop) {
    const n = rings[0].length, m = rings.length, pos = [], idx = [];
    for (const r of rings) for (const p of r) pos.push(p[0], p[1], p[2]);
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n, a = j * n + i, b = j * n + i2, c = (j + 1) * n + i2, d = (j + 1) * n + i;
      idx.push(a, c, b, a, d, c);
    }
    const cap = (r, off, top) => {
      let x = 0, y = 0, z = 0;
      for (const p of r) { x += p[0] / n; y += p[1] / n; z += p[2] / n; }
      const c = pos.length / 3;
      pos.push(x, y, z);
      for (let i = 0; i < n; i++) {
        const i2 = (i + 1) % n;
        if (top) idx.push(c, off + i2, off + i); else idx.push(c, off + i, off + i2);
      }
    };
    if (capBottom) cap(rings[0], 0, false);
    if (capTop) cap(rings[m - 1], (m - 1) * n, true);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };

  /* A solid of revolution from [[radius, y], ...], bottom to top. */
  CS.spin = function (profile, n) {
    n = n || 20;
    const rings = profile.map(([r, y]) => {
      const a = [];
      for (let i = 0; i < n; i++) { const t = (i / n) * TAU; a.push([Math.cos(t) * r, y, Math.sin(t) * r]); }
      return a;
    });
    return CS.loft(rings, profile[0][0] > 0.001, profile[profile.length - 1][0] > 0.001);
  };

  /* A box with properly rounded edges. */
  CS.roundBox = function (w, h, d, r, s) {
    s = s || 2;
    r = Math.min(r, w / 2, h / 2, d / 2);
    const n = 2 * s + 1, g = new THREE.BoxGeometry(2, 2, 2, n, n, n);
    const p = g.attributes.position, q = g.attributes.normal;
    const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    const at = c => { const i = Math.round(((c + 1) / 2) * n); return i <= s ? [-1, -(1 - i / s)] : [1, (i - s - 1) / s]; };
    for (let i = 0; i < p.count; i++) {
      const [sx, ox] = at(p.getX(i)), [sy, oy] = at(p.getY(i)), [sz, oz] = at(p.getZ(i));
      const l = Math.hypot(ox, oy, oz) || 1;
      p.setXYZ(i, sx * hx + (ox / l) * r, sy * hy + (oy / l) * r, sz * hz + (oz / l) * r);
      q.setXYZ(i, ox / l, oy / l, oz / l);
    }
    return g;
  };

  /* An arched slab (window, door), standing on y = 0 and facing +z. */
  CS.archSlab = function (w, h, d, seg) {
    const s = new THREE.Shape(), r = w / 2;
    s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r);
    s.absarc(0, h - r, r, 0, Math.PI, false);
    s.lineTo(-r, 0);
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: seg || 7 });
  };

  /* A soft-cornered triangle: the outline of the real aligner case. The hinge is the straight edge at z = 0. */
  CS.caseOutline = function (n) {
    const c = [[-0.6, -0.36, 0.38], [0.6, -0.36, 0.38], [0, -1.02, 0.52]];   // three circles: x, z, radius
    const dense = [];
    for (let i = 0; i < 720; i++) {
      const t = (i / 720) * TAU, nx = Math.cos(t), nz = Math.sin(t);
      let best = -1e9, b = c[0];
      for (const q of c) { const v = q[0] * nx + q[1] * nz + q[2]; if (v > best) { best = v; b = q; } }
      dense.push([b[0] + nx * b[2], b[1] + nz * b[2]]);
    }
    /* walk the hull at an even pace so the sides get points too */
    const len = [0];
    for (let i = 1; i <= dense.length; i++) {
      const a = dense[i - 1], b = dense[i % dense.length];
      len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const out = [], L = len[len.length - 1];
    for (let k = 0, i = 1; k < n; k++) {
      const s = (k / n) * L;
      while (len[i] < s) i++;
      const a = dense[i - 1], b = dense[i % dense.length], t = (s - len[i - 1]) / (len[i] - len[i - 1] || 1);
      out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
    }
    return out;
  };

  /* ---------- the one material the island is made of ---------- */
  CS.uni = {
    uTime: { value: 0 },
    uNight: { value: 0 },                               // 0 day, 1 night
    uLean: { value: 1 },                                // 1 crooked, 0 straight
    uPing: { value: new THREE.Vector4(0, 0, 0, 0) },    // x, y, z, radius of the pulse
    uPingA: { value: 0 },
    uSee: { value: new THREE.Vector4(0, 0, 0, 0) },     // the ghost's middle, and 1 while things in front of it should clear
    uPingC: { value: new THREE.Color('#8FD8FF') },
    uWarm: { value: new THREE.Color('#FFC27A') },
    uRim: { value: new THREE.Color('#DDF1FF') },
    uNoise: { value: null },                            // see maps.js
    uWho: { value: new THREE.Vector4(0, -99, 0, 0) },   // where the ghost is: small plants lean away from it
    uCurve: { value: new THREE.Vector2(0, 0) },         // level 9: how much the road bends sideways and down in the distance
    uSkyAir: { value: new THREE.Vector4(0, 0, 0, 1) }   // shadows of drifting clouds, light ripples from water, the water's height, how far up they reach
  };

  const VERT_HEAD = `
    attribute float glow; varying float vGlow; varying vec3 vWPos;
    uniform float uTime, uLean; uniform vec4 uWho; uniform vec2 uCurve;
    #ifdef CS_LEAN
      attribute vec2 aLean;
    #endif
  `;
  const VERT_MOVE = `
    #if defined(CS_BEND) && defined(USE_INSTANCING)
      { vec3 csO = instanceMatrix[3].xyz, csA = vec3(csO.x - uWho.x, 0., csO.z - uWho.z); float csN = length(csA), csP = smoothstep(1.9, .35, csN) * smoothstep(1.7, .5, abs(csO.y - uWho.y)) * uWho.w * clamp(position.y, 0., 1.4);
        vec3 csG = (csA / max(csN, .01)) * mat3(instanceMatrix) / dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz); transformed.xz += csG.xz * csP * .85; transformed.y -= csP * .42; }
    #endif
    #if defined(CS_SWAY) && defined(USE_INSTANCING)
      { float csw = sin(uTime * 1.5 + instanceMatrix[3].x * .33 + instanceMatrix[3].z * .27);
        float csh = max(position.y, 0.); transformed.xz += vec2(1., .55) * csw * csh * csh * CS_SWAY; }
    #endif
    #ifdef CS_LEAN
      transformed.xz += position.y * aLean * uLean;
    #endif
  `;
  const VERT_TAIL = `
    { vec4 csW = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        csW = instanceMatrix * csW;
      #endif
      vWPos = (modelMatrix * csW).xyz; vGlow = glow;
      #ifdef CS_CURVE
        float csV = max(0., -vWPos.z - 6.); mvPosition = viewMatrix * vec4(vWPos.x + uCurve.x * csV * csV, vWPos.y - uCurve.y * csV * csV, vWPos.z, 1.); gl_Position = projectionMatrix * mvPosition;
      #endif
    }
  `;
  const FRAG_HEAD = `
    varying float vGlow; varying vec3 vWPos;
    uniform float uTime, uNight, uPingA; uniform vec4 uPing, uSee, uSkyAir; uniform vec3 uPingC, uWarm, uRim; uniform sampler2D uNoise;
  `;
  /* Anything between the camera and the ghost opens up around it. Leaves right by the camera clear as well (CS_SEE 2). */
  const FRAG_SEE = `
    #ifdef CS_SEE
      if (uSee.w > .01) {
        vec3 csA = vWPos - cameraPosition, csB = uSee.xyz - cameraPosition; float csL = length(csB), csS = dot(csA, csB) / csL;
        float csQ = mix(.6, 1.3, clamp(csS / csL, 0., 1.));
        float csK = (1. - smoothstep(csQ * .78, csQ * 1.12, length(csA - csB * (csS / csL)))) * smoothstep(-.3, .2, csS) * smoothstep(csL - .65, csL - 1., csS) * smoothstep(uSee.y - .7, uSee.y - .35, vWPos.y);
        #if CS_SEE > 1
          csK = max(csK, 1. - smoothstep(1.4, 2.8, length(csA)));
        #endif
        if (csK * uSee.w * 1.02 > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard;
      }
    #endif
  `;
  const FRAG_LIGHT = `
    { float csR = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.);
      totalEmissiveRadiance += uRim * diffuseColor.rgb * csR * .22 * (1. - uNight * .55);
      /* curvature: how fast the surface turns here. Edges that stick out catch the light, hollows stay a little darker */
      vec3 csX = dFdx(vViewPosition), csY = dFdy(vViewPosition); float csF = dot(csX, csX) + dot(csY, csY), csC = -(dot(dFdx(normal), csX) + dot(dFdy(normal), csY)) / max(csF, 1e-7), csM = smoothstep(.016, .0005, csF);
      diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.16 + .085, vec3(1.)), smoothstep(1.1, 6., csC) * csM * .85) * (1. - smoothstep(-.5, -4., csC) * csM * .24);
      /* two layers of noise drift over the land in different directions, and make the shadows of clouds */
      if (uSkyAir.x > .001) { float csQ = texture2D(uNoise, vWPos.xz * .0046 + uTime * vec2(.0040, .0024)).r * .64 + texture2D(uNoise, vWPos.xz * .0108 - uTime * vec2(.0031, .0012)).r * .36; diffuseColor.rgb *= 1. - uSkyAir.x * smoothstep(.50, .63, csQ); }
      /* light that water throws on whatever is in it or just above it */
      if (uSkyAir.y > .001) { float csW = smoothstep(uSkyAir.z + uSkyAir.w, uSkyAir.z - .2, vWPos.y); if (csW > 0.) { vec2 csK = (vWPos.xz + vWPos.y * vec2(.74, .58)) * .085; float csL = min(texture2D(uNoise, csK + uTime * vec2(.011, .006)).b, texture2D(uNoise, csK * 1.17 - uTime * vec2(.008, .012) + .4).b); totalEmissiveRadiance += diffuseColor.rgb * csL * csL * csW * uSkyAir.y; } }
      float csD = distance(vWPos.xz, uPing.xz) - uPing.w;
      float csP = uPingA * (smoothstep(1.1, 0., abs(csD)) * .85 + smoothstep(-7., 0., csD) * step(csD, 0.) * .28);
      /* by day the pulse tints things blue, because adding light to white walls would only bleach them */
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .36, 1.), min(csP * 1.9, .9) * (1. - uNight));
      totalEmissiveRadiance += uPingC * csP * mix(.12, 1., uNight);
      /* above 0 it shines warm at night, like a lamp. Below 0 it shines in its own colour */
      float csU = max(vGlow, 0.), csI = max(-vGlow, 0.) * uNight; totalEmissiveRadiance += uWarm * csU * uNight + diffuseColor.rgb * csI; csOver += uWarm * csU * uNight * .5 + diffuseColor.rgb * csI * .3;
      diffuseColor.rgb *= 1. - csU * uNight * .85; }
  `;

  function inject(sh, frag) {
    for (const k in CS.uni) sh.uniforms[k] = CS.uni[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MOVE)
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_TAIL);
    if (frag) sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FRAG_SEE)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + FRAG_LIGHT);
  }

  /* opts.lean: instances have an aLean attribute. opts.sway: how far tips move in the wind. opts.bend: small plants that lean away from the ghost.
     opts.see: 1 opens up when it hides the ghost, 2 also clears right in front of the camera. */
  CS.mat = function (opts) {
    const o = Object.assign({}, opts), defs = {};
    if (o.lean) defs.CS_LEAN = '';
    if (o.sway) defs.CS_SWAY = o.sway.toFixed(4);
    if (o.bend) defs.CS_BEND = '';
    if (o.see) defs.CS_SEE = o.see;
    if (o.curve) defs.CS_CURVE = '';
    const key = 'cs' + (o.lean ? 'L' : '') + (o.sway || '') + (o.bend ? 'B' : '') + (o.see ? 'S' + o.see : '') + (o.curve ? 'C' : '');
    delete o.curve; delete o.lean; delete o.sway; delete o.bend; delete o.see;
    const m = new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o));
    m.defines = Object.assign(m.defines || {}, defs);
    m.onBeforeCompile = sh => inject(sh, true);
    m.customProgramCacheKey = () => key;
    if (defs.CS_LEAN !== undefined || defs.CS_SWAY || defs.CS_BEND !== undefined) {
      const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      d.defines = Object.assign({}, d.defines, defs);
      d.onBeforeCompile = sh => inject(sh, false);
      d.customProgramCacheKey = () => key + 'depth';
      m.userData.depth = d;       // so shadows lean and sway with the object
    }
    return m;
  };

  CS.mesh = function (geo, mat, cast, receive) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast !== false; m.receiveShadow = receive !== false;
    if (mat.userData.depth) m.customDepthMaterial = mat.userData.depth;
    return m;
  };

  /* spots: [{ m: Matrix4, lean: [x, z] }] */
  CS.instances = function (geo, mat, spots, cast, receive) {
    const m = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach((s, i) => m.setMatrixAt(i, s.m));
    if (mat.defines && mat.defines.CS_LEAN !== undefined) {
      const a = new Float32Array(spots.length * 2);
      spots.forEach((s, i) => { a[i * 2] = s.lean ? s.lean[0] : 0; a[i * 2 + 1] = s.lean ? s.lean[1] : 0; });
      geo.setAttribute('aLean', new THREE.InstancedBufferAttribute(a, 2));
    }
    m.castShadow = cast !== false; m.receiveShadow = receive !== false;
    if (mat.userData.depth) m.customDepthMaterial = mat.userData.depth;
    m.frustumCulled = false;
    return m;
  };

  CS.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  CS.texture = function (canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };

  /* Remembered choices and best time. Storage can be missing or blocked, so every call is guarded. */
  CS.store = {
    get(k, d) { try { const v = localStorage.getItem('crooked-town-pitch:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('crooked-town-pitch:' + k, JSON.stringify(v)); } catch (e) { /* private window */ } },
    del(k) { try { localStorage.removeItem('crooked-town-pitch:' + k); } catch (e) { /* private window */ } }
  };
})();
