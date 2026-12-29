/* Fire. Each fire has flames, embers, smoke, light on whatever is near it, and air above it that shimmers.
   The flames are drawn from an opacity map that two layers of climbing noise bend and eat away, and the cards themselves sway. */
(function () {
  'use strict';
  const CS = window.CS;
  const { damp, smooth } = CS;
  const MOST = 32;

  /* edge, middle, heart, smoke, light on the surroundings */
  CS.FLAMES = {
    amber: ['#FF5A1F', '#FFA62B', '#FFE9A3', '#D3CEE4', '#FF9A3D'], pink: ['#D8186A', '#FF4C97', '#FFB0D0', '#E9CFE4', '#FF6FA8'], violet: ['#5B3BE0', '#9070FF', '#CFBEFF', '#D2CCF2', '#9C86FF'],
    aqua: ['#0A8F9C', '#22D8C6', '#B4FFF0', '#CDE4EA', '#4BE6D6'], blue: ['#0A5BFF', '#39A6FF', '#E3F4FF', '#CBDCF2', '#5BB4FF']
  };

  const FLAME_V = `
    attribute vec4 iP, iQ; attribute vec3 iC0, iC1, iC2; uniform vec4 uF[${MOST}]; uniform float uTime; uniform sampler2D uNoise;
    varying vec2 vUv; varying vec3 vC0, vC1, vC2; varying float vZ, vK, vS, vH;
    void main(){
      vec4 f = uF[int(iQ.x + .5)]; vK = f.w; vS = iQ.y; vUv = vec2(position.x + .5, position.y); vC0 = iC0; vC1 = iC1; vC2 = iC2; vH = iP.w;
      if (f.w < .01) { gl_Position = vec4(3., 3., 3., 1.); return; }
      vec3 base = iP.xyz + f.xyz, toCam = cameraPosition - base; vec3 side = normalize(vec3(toCam.z, 0., -toCam.x)), camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), up = normalize(mix(vec3(0., 1., 0.), camUp, .4)), out3 = normalize(cross(side, vec3(0., 1., 0.)));
      float y = position.y, h = iP.w * mix(.35, 1., f.w), t = uTime * 1.1 + iQ.y * 17.;
      /* the card itself sways, more towards the tip */
      float sway = (texture2D(uNoise, vec2(iQ.y * 3.1, t * .09 - y * .07)).r - .5) * 1.25 * y * y, lick = .92 + .16 * texture2D(uNoise, vec2(t * .21, iQ.y)).a;
      vec3 p = base + side * (position.x * h * iQ.z + sway * h * .55) + up * (y * h * lick) + out3 * -iQ.w;
      vec4 m = viewMatrix * vec4(p, 1.); vZ = -m.z; gl_Position = projectionMatrix * m;
    }`;
  const FLAME_F = `
    varying vec2 vUv; varying vec3 vC0, vC1, vC2; varying float vZ, vK, vS, vH; uniform float uTime; uniform sampler2D uNoise, uShape; DEPTH
    void main(){
      float t = uTime * (.85 + .3 * fract(vS * 3.7)), y = vUv.y;
      /* two layers of noise climb at different speeds */
      float a = texture2D(uNoise, vec2(vUv.x * .42 + vS, y * .34 - t * .46)).r, b = texture2D(uNoise, vec2(vUv.x * .95 - vS * 2., y * .7 - t * .92)).g, n = a * .62 + (1. - b) * .38;
      /* they push the picture sideways, most near the tip */
      vec2 q = vec2(vUv.x + (a - .5) * .62 * smoothstep(.05, .95, y), y + (n - .5) * .22 * y);
      vec4 m = texture2D(uShape, (vec2(0., 1.) + clamp(q, .02, .98)) * vec2(.25, .5));
      float k = m.g * 1.3 - (n - .3) * 1.15 * smoothstep(.1, 1., y) - (1. - vK) * .8, e = smoothstep(.03, .12, k) * smoothstep(0., .04, vUv.x) * smoothstep(1., .96, vUv.x);
      vec3 c = mix(vC0, vC1 * 1.12, smoothstep(.12, .36, k)); c = mix(c, vC2 * 1.75, smoothstep(.44, .84, k * mix(1.1, .62, y)));
      float s = e * csSoft(vZ, .35 * vH) * smoothstep(0., .05, y) * smoothstep(.3, 1., vZ); if (s < .004) discard;
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb * s, s * mix(.55, 1., smoothstep(.0, .2, k)));
    }`;
  /* light on the surroundings. With distances it falls on whatever is really there, without them it is a pool on the ground */
  const LIGHT_V = `
    attribute vec4 iP, iQ; attribute vec3 iC0; uniform vec4 uF[${MOST}]; uniform float uTime, uDepthOn; varying vec3 vW, vMid, vCol; varying float vR, vA; varying vec2 vF;
    void main(){
      vec4 f = uF[int(iQ.x + .5)]; vMid = iP.xyz + f.xyz + vec3(0., iP.w * .55, 0.); vR = iQ.z; vCol = iC0; float t = uTime * 1.7 + iQ.y * 40.;
      vA = iQ.w * f.w * (.86 + .09 * sin(t * 4.1) + .07 * sin(t * 7.3 + 1.) + .05 * sin(t * 12.7)); vF = position.xz;
      vec3 p = uDepthOn > .5 ? vMid + position * vR * 1.06 : iP.xyz + f.xyz + vec3(position.x * vR * .8, .07, position.z * vR * .8);
      if (f.w < .01 || (uDepthOn < .5 && position.y < -.01)) p = vec3(0., -1e4, 0.);
      vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
    }`;
  const LIGHT_F = `
    varying vec3 vW, vMid, vCol; varying float vR, vA; varying vec2 vF; uniform float uNight; DEPTH
    void main(){
      float a;
      if (uDepthOn > .5) { vec3 ray = vW - cameraPosition; float z = -(viewMatrix * vec4(vW, 1.)).z, b = csBehind(); if (b > 900.) discard; vec3 p = cameraPosition + ray * (b / z), d = p - vMid; float l = length(d) / vR; if (l > 1.) discard; a = pow(1. - l, 1.7); }
      else a = pow(max(1. - length(vF), 0.), 1.8);
      a /= 1. + 1.5 * a;          // so that what stands right beside a flame is not burnt out
      gl_FragColor = vec4(vCol * a * vA * mix(.24, 2.7, uNight), 1.);
    }`;

  CS.makeFires = function (parent, G, E) {
    const slots = Array.from({ length: MOST }, () => new THREE.Vector4(0, 0, 0, 0)), list = [], F = { list }; let stale = true, flames = null, lights = null;
    const lib = s => s.replace('DEPTH', CS.GL.depth).replace('#include', '\n#include'), U = () => CS.depthUni({ uF: { value: slots }, uShape: CS.uni.uShape, uNight: CS.uni.uNight });
    const mixing = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation };
    const flameMat = new THREE.ShaderMaterial(Object.assign({ uniforms: U(), vertexShader: FLAME_V, fragmentShader: lib(FLAME_F), side: THREE.DoubleSide, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, mixing));
    /* it multiplies what is already there, the way light does */
    const lightMat = new THREE.ShaderMaterial(Object.assign({ uniforms: U(), vertexShader: LIGHT_V, fragmentShader: lib(LIGHT_F), side: THREE.DoubleSide, depthTest: false, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor }, mixing));
    const card = () => { const g = new THREE.PlaneGeometry(1, 1, 1, 9).translate(0, 0.5, 0); g.deleteAttribute('normal'); return g; };
    const many = (base, rows, names) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); names.forEach(([k, n], i) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r[i])), n))); g.instanceCount = rows.length; return g; };
    const flat = c => { const q = CS.color(c); return [q.r, q.g, q.b]; };
    function build() {
      stale = false; const rows = [], glows = [];
      list.forEach((f, id) => {
        const C = CS.FLAMES[f.o.color] || CS.FLAMES.amber, n = f.o.cards, s = f.o.s;
        for (let i = 0; i < n; i++) { const R = f.o.ring, a = R ? (i / n) * Math.PI * 2 : i * 2.4 + id, d = R || (i ? f.o.r * s * 0.55 : 0); rows.push([[f.o.x + Math.cos(a) * d, f.o.y, f.o.z + Math.sin(a) * d, s * (R ? 0.86 + 0.09 * ((i * 7) % 3) : i ? 0.66 + 0.12 * (i % 3) : 1)], [id, (id * 0.371 + i * 0.217) % 1, f.o.wide, i ? 0 : 0.12 * s], flat(C[0]), flat(C[1]), flat(C[2])]); }
        if (f.o.light) glows.push([[f.o.x, f.o.y, f.o.z, s], [id, (id * 0.371) % 1, f.o.light, f.o.power], flat(C[4])]);
      });
      const put = (m, g, mat, order) => { if (m) { m.geometry.dispose(); m.geometry = g; return m; } const q = new THREE.Mesh(g, mat); q.frustumCulled = false; q.renderOrder = order; parent.add(q); return q; };
      flames = put(flames, many(card(), rows, [['iP', 4], ['iQ', 4], ['iC0', 3], ['iC1', 3], ['iC2', 3]]), flameMat, 7); lights = put(lights, many(new THREE.IcosahedronGeometry(1, 2), glows, [['iP', 4], ['iQ', 4], ['iC0', 3]]), lightMat, -0.5);
    }
    /* { x, y, z, s: height in metres, color: a name from FLAMES, on, wide, r: how far the flames stand apart, ring: or all of them in a circle this wide, cards, light: metres it reaches or false, power: how strong that light is, embers, smoke, heat, loud: 0 to 1, how much it crackles } */
    F.add = o => {
      o = Object.assign({ s: 1.4, color: 'amber', on: true, wide: 0.72, r: 0.5, ring: 0, cards: 3, power: 1, embers: 0, smoke: 0, heat: 0, loud: Math.min(1, o.s * 0.45) }, o); if (o.light === undefined) o.light = o.s * 5; const C = CS.FLAMES[o.color] || CS.FLAMES.amber, s = o.s, id = list.length;
      const f = { o, at: slots[id], k: o.on ? 1 : 0, to: o.on ? 1 : 0, big: 1 }; f.set = f.move = f.tint = () => {}; if (id >= MOST) return f;
      if (o.embers) f.embers = E.add({ x: o.x, y: o.y + s * 0.25, z: o.z, n: o.embers, life: 1.9, shape: 'dot', size: [0.1 * Math.sqrt(s), 0.03], v: [0, 1.15 * Math.sqrt(s), 0], fan: 0.4 * s, r: 0.22 * s, up: 0.5, wob: 0.32 * s, color: [C[2], C[0]], a: 1, add: 1, glow: 2.4, soft: 0.15, spin: 0, fade: [0.05, 0.55], k: f.k });
      if (o.smoke) f.smoke = E.add({ x: o.x, y: o.y + s * 0.95, z: o.z, n: o.smoke, life: 3.4, shape: 'puff', size: [0.35 * s, 1.5 * s], v: [0.25, 0.95 * Math.sqrt(s), 0.1], fan: 0.16, r: 0.12 * s, up: 0.12, wob: 0.3 * s, color: [C[3], C[3]], a: 0.2, soft: 0.9, spin: 0.35, fade: [0.22, 0.35], k: f.k });
      if (o.heat) { f.hot = { x: o.x, y: o.y + s * 1.2, z: o.z, r: s * 1.5, k: 0, on: () => parent.visible !== false && G.here && G.here.root === parent }; G.lens.hot.push(f.hot); }
      /* lights it or puts it out. now: without the show */
      f.set = (on, now) => { const was = f.to; f.to = on ? 1 : 0; if (now) f.k = f.to; else if (on && !was && G.fx.spray) { G.fx.spray({ x: o.x + f.at.x, y: o.y + f.at.y + s * 0.3, z: o.z + f.at.z, n: 26, life: 0.9, shape: 'dot', size: [0.16 * Math.sqrt(s), 0.03], v: [0, 3.4 * Math.sqrt(s), 0], fan: 2.2 * s, up: -3, wob: 0.3, color: [C[2], C[0]], a: 1, add: 1, glow: 2.6, soft: 0.1, spin: 0, fade: [0.02, 0.5] }); } };
      f.move = (x, y, z) => { f.at.set(x - o.x, y - o.y, z - o.z, f.at.w); for (const e of [f.embers, f.smoke]) if (e) e.at.set(f.at.x, f.at.y, f.at.z, e.at.w); if (f.hot) { f.hot.x = x; f.hot.y = y + s * 1.2; f.hot.z = z; } };
      /* another colour */
      f.tint = name => { const q = CS.FLAMES[name] || C; o.color = name; stale = true; if (f.embers) f.embers.tint([q[2], q[0]]); };
      list.push(f); stale = true; return f;
    };
    /* loud: how much crackling the player hears */
    F.loud = 0;
    F.update = dt => { F.loud = 0; if (!list.length) return; if (stale) build(); const p = G.player.pos; for (const f of list) { f.k = damp(f.k, f.to, f.to ? 4 : 2.2, dt); f.at.w = f.k < 0.012 ? 0 : f.k * f.big; if (f.at.w) F.loud = Math.max(F.loud, f.o.loud * Math.min(1, f.at.w) * smooth(15, 2, Math.hypot(p.x - f.o.x - f.at.x, p.y - f.o.y - f.at.y, p.z - f.o.z - f.at.z))); if (f.embers) f.embers.k = f.k; if (f.smoke) f.smoke.k = f.k > 0.2 ? f.k : f.k * 0.5; if (f.hot) f.hot.k = f.k * f.o.heat; } };
    return F;
  };
})();
