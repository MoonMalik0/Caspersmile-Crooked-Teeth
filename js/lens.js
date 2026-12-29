/* The picture. The world is drawn into a buffer that can hold more than white, instead of straight to the screen. Then:
   - whatever is brighter than white glows (bloom). White things stay plain white, only fire, lamps and the like go over;
   - halfway through, the distance of everything solid is kept, so water, smoke and light know what is behind them;
   - the pulse and hot air bend the finished picture a little.
   level 2: all of it. 1: no distances. 0: straight to the screen, for graphics cards that can't do this or can't keep up. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, smooth } = CS;

  /* plain light on a wall never counts as brighter than white */
  THREE.ShaderChunk.common += '\nvec3 csOver = vec3(0.);\n';
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('vec4( outgoingLight, diffuseColor.a )', 'vec4( clamp(outgoingLight, 0., 1.) + csOver, diffuseColor.a )');
  /* at the edge of a triangle a colour can dip a hair below zero. In this buffer that would be a broken dot, not a black one */
  THREE.ShaderChunk.colorspace_fragment = THREE.ShaderChunk.colorspace_fragment.replace('linearToOutputTexel( gl_FragColor )', 'linearToOutputTexel( max(gl_FragColor, vec4(0.)) )');

  CS.makeLens = function (R, G, o) {
    const gl = R.getContext(), U = CS.uni, small = !!o.small, SRGB = THREE.SRGBColorSpace;
    const can = R.capabilities.isWebGL2 && (R.extensions.has('EXT_color_buffer_float') || R.extensions.has('EXT_color_buffer_half_float'));
    const L = { level: can ? o.level : 0, can, glow: 0.85, hot: [], broken: '' };
    R.info.autoReset = false;

    /* ---------- the buffers ---------- */
    const buffer = (w, h, x) => { const t = new THREE.WebGLRenderTarget(w, h, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, x)); return t; };
    const STEPS = small ? 4 : 5, FIRST = small ? 4 : 2; let W = 0, H = 0, pic = null, far = null, glow = [];
    const drop = () => { for (const t of [pic, far, ...glow]) if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } pic = far = null; glow = []; U.uDepth.value = null; };
    function build() {
      drop(); if (!L.level || !W) return;
      pic = buffer(W, H, { samples: 4, depthBuffer: true, colorSpace: SRGB }); pic.isXRRenderTarget = true;     // colours are kept the way the screen wants them, so nothing looks different
      if (L.level > 1) { far = buffer(W, H, { type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); U.uDepth.value = far.depthTexture; }
      for (let i = 0, w = W / FIRST, h = H / FIRST; i < STEPS; i++, w /= 2, h /= 2) glow.push(buffer(Math.max(2, Math.round(w)), Math.max(2, Math.round(h))));
      for (const t of [pic, far]) if (t) { R.setRenderTarget(t); const s = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (s !== gl.FRAMEBUFFER_COMPLETE) L.broken = 'buffer ' + s; R.clear(); }
      R.setRenderTarget(null); if (L.broken) { L.level = 0; L.can = false; drop(); }
    }
    L.size = () => { const v = R.getDrawingBufferSize(new THREE.Vector2()); if (v.x === W && v.y === H && (pic || !L.level)) return; W = v.x; H = v.y; build(); };
    L.set = n => { n = L.can ? n : 0; if (n === L.level) return; L.level = n; build(); };

    /* ---------- the distances: this empty shape is the first of the see-through things, so everything solid has been drawn when its turn comes ---------- */
    const mark = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false, depthTest: false, fog: false }));
    mark.renderOrder = -1000; mark.frustumCulled = false; L.mark = mark;
    mark.onBeforeRender = () => {
      if (!far || R.getRenderTarget() !== pic) return;
      const a = R.properties.get(pic), from = a.__webglMultisampledFramebuffer || a.__webglFramebuffer, to = R.properties.get(far).__webglFramebuffer, st = R.state; if (!from || !to) return;
      st.bindFramebuffer(gl.READ_FRAMEBUFFER, from); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      st.bindFramebuffer(gl.READ_FRAMEBUFFER, null); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, from); U.uDepthOn.value = 1;
    };

    /* ---------- one big triangle that covers the screen, and what is painted on it ---------- */
    const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); tri.frustumCulled = false; scene.add(tri); scene.matrixWorldAutoUpdate = false;
    const pass = (uniforms, frag, x) => new THREE.ShaderMaterial(Object.assign({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 vUv; ' + frag }, x));
    const paint = (m, to) => { tri.material = m; R.setRenderTarget(to); R.render(scene, flat); };
    const T = () => ({ tIn: { value: null }, uPx: { value: new THREE.Vector2() } });
    /* keeps what is above white, and its colour */
    const over = pass(T(), `uniform sampler2D tIn; uniform vec2 uPx; vec3 g(vec2 o){ vec3 c = texture2D(tIn, vUv + o * uPx).rgb; float m = max(c.r, max(c.g, c.b)); if (!(m > 1. && m < 1e4)) return vec3(0.); return min(c * max(m - 1., 0.) / max(m, .001), vec3(4.)); }
      void main(){ gl_FragColor = vec4((g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .25, 1.); }`);
    const down = pass(T(), `uniform sampler2D tIn; uniform vec2 uPx; vec3 g(float x, float y){ return texture2D(tIn, vUv + vec2(x, y) * uPx).rgb; }
      void main(){ vec3 c = g(0., 0.) * .125 + (g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.)) * .125 + (g(-2., 0.) + g(2., 0.) + g(0., -2.) + g(0., 2.)) * .0625 + (g(-2., -2.) + g(2., -2.) + g(-2., 2.) + g(2., 2.)) * .03125; gl_FragColor = vec4(c, 1.); }`);
    const up = pass(Object.assign(T(), { uK: { value: 1 } }), `uniform sampler2D tIn; uniform vec2 uPx; uniform float uK; vec3 g(float x, float y){ return texture2D(tIn, vUv + vec2(x, y) * uPx).rgb; }
      void main(){ gl_FragColor = vec4((g(0., 0.) * 4. + (g(-1., 0.) + g(1., 0.) + g(0., -1.) + g(0., 1.)) * 2. + g(-1., -1.) + g(1., -1.) + g(-1., 1.) + g(1., 1.)) * uK / 16., 1.); }`, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const HOT = 4, end = pass({ tIn: { value: null }, tGlow: { value: null }, uGlow: { value: 0 }, uNoise: U.uNoise, uTime: U.uTime, uRing: { value: new THREE.Vector4() }, uSide: { value: 1 }, uHot: { value: Array.from({ length: HOT }, () => new THREE.Vector4()) }, uHotZ: { value: new THREE.Vector4() }, uHots: { value: 0 }, uDepth: U.uDepth, uDepthOn: U.uDepthOn, uLens: U.uLens }, CS.GL.depth + `
      uniform sampler2D tIn, tGlow, uNoise; uniform float uGlow, uTime, uSide; uniform vec4 uRing, uHot[${HOT}], uHotZ; uniform int uHots;
      void main(){
        vec2 bend = vec2(0.);
        if (uRing.w > .0002) { vec2 r = (vUv - uRing.xy) * vec2(uSide, 1.); float l = length(r) + 1e-4, k = (l - uRing.z) / .075; bend -= r / l * k * exp(-k * k) * uRing.w / vec2(uSide, 1.); }
        if (uHots > 0) { float z = csBehind(); for (int i = 0; i < ${HOT}; i++) { if (i >= uHots) break; vec4 h = uHot[i]; vec2 q = (vUv - h.xy) * vec2(uSide, 1.) / h.z; float m = smoothstep(1., .15, length(q * vec2(1.25, .8))) * smoothstep(uHotZ[i] - .6, uHotZ[i] + .6, z); if (m > 0.) { vec2 p = q * .17 + vec2(float(i) * .3, -uTime * .21); bend += (vec2(texture2D(uNoise, p).r, texture2D(uNoise, p * 1.7 + .5).a) - .5) * m * h.w; } } }
        vec3 c = min(texture2D(tIn, vUv + bend).rgb, vec3(1.)), g = min(texture2D(tGlow, vUv + bend * .5).rgb * uGlow, vec3(1.));
        c = 1. - (1. - c) * (1. - g); c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
        gl_FragColor = vec4(c, 1.);
      }`);

    /* ---------- the ring that runs out from a pulse, and the places where the air is hot ---------- */
    const ring = { t: 9, at: new THREE.Vector3(), k: 1 }, v = new THREE.Vector3();
    L.ring = (x, y, z, k) => { if (G.calm) return; ring.t = 0; ring.at.set(x, y, z); ring.k = k === undefined ? 1 : k; };
    L.update = dt => { ring.t += dt; };
    function aim(cam) {
      const u = end.uniforms, k = ring.t / 0.85; u.uSide.value = W / H; u.uRing.value.w = 0; u.uHots.value = 0; cam.updateMatrixWorld();
      if (k < 1) { v.copy(ring.at).project(cam); if (v.z < 1) u.uRing.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, (1 - (1 - k) * (1 - k)) * (0.35 + 0.65 * ring.k), 0.055 * Math.min(1, 0.4 + ring.k) * (1 - k) * (1 - k) * smooth(0, 0.08, k)); }
      if (G.calm || !L.hot.length) return; const f = 0.5 / Math.tan((cam.fov * Math.PI) / 360), list = [];
      for (const h of L.hot) { if (!(h.k > 0.02) || (h.on && !h.on())) continue; v.set(h.x, h.y, h.z).applyMatrix4(cam.matrixWorldInverse); const d = -v.z; if (d < 1.5 || d > 46) continue; v.applyMatrix4(cam.projectionMatrix); const s = (h.r / d) * f; if (Math.abs(v.x) > 1 + s * 3 || Math.abs(v.y) > 1 + s * 3) continue; list.push({ d, s, x: v.x * 0.5 + 0.5, y: v.y * 0.5 + 0.5, k: h.k }); }
      list.sort((a, b) => b.s - a.s).slice(0, HOT).forEach((h, i) => { u.uHot.value[i].set(h.x, h.y, h.s, h.k * h.s * 0.1); u.uHotZ.value.setComponent(i, h.d); u.uHots.value = i + 1; });
    }

    let shots = 0;
    L.draw = function (world, cam) {
      R.info.reset(); U.uDepthOn.value = 0; U.uLens.value.set(cam.near, cam.far, 1 / Math.max(1, W), 1 / Math.max(1, H));
      if (!L.level || !pic) { R.setRenderTarget(null); R.render(world, cam); return; }
      R.setRenderTarget(pic); R.render(world, cam); R.autoClear = false;
      over.uniforms.tIn.value = pic.texture; over.uniforms.uPx.value.set(FIRST / 4 / W, FIRST / 4 / H); paint(over, glow[0]);
      for (let i = 1; i < STEPS; i++) { down.uniforms.tIn.value = glow[i - 1].texture; down.uniforms.uPx.value.set(1 / glow[i - 1].width, 1 / glow[i - 1].height); paint(down, glow[i]); }
      for (let i = STEPS - 1; i > 0; i--) { up.uniforms.tIn.value = glow[i].texture; up.uniforms.uPx.value.set(1 / glow[i].width, 1 / glow[i].height); up.uniforms.uK.value = 0.9; paint(up, glow[i - 1]); }
      aim(cam); end.uniforms.tIn.value = pic.texture; end.uniforms.tGlow.value = glow[0].texture; end.uniforms.uGlow.value = L.glow / Math.sqrt(STEPS); paint(end, null); R.autoClear = true;
      /* if the graphics card objects to any of this, do without it */
      if (++shots === 2 || shots === 40) { const e = gl.getError(); if (e) { L.broken = 'error ' + e; L.can = false; L.set(0); L.draw(world, cam); } }
    };
    return L;
  };
})();
