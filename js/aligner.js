/* The product: a clear aligner and its frosted case, modelled from the Caspersmile product photos.
   The case is a soft triangle with the hinge on its straight edge and the blue logo on the lid. */
(function () {
  'use strict';
  const CS = window.CS;
  const { lerp } = CS;

  const VERT = `
    varying vec3 vN, vV, vW;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vV = cameraPosition - w.xyz;
      vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
  /* A studio reflected in the plastic: one overhead softbox and one tall strip light. */
  const STUDIO = `
    float studio(vec3 R){
      vec2 p = R.xz / max(R.y, .001);
      float a = step(.05, R.y) * smoothstep(.62, .5, abs(p.x - .35)) * smoothstep(.95, .8, abs(p.y + .2));
      float b = smoothstep(.17, .10, abs(atan(R.x, R.z) - 1.15)) * smoothstep(-.25, 0., R.y) * smoothstep(.95, .8, R.y);
      float c = smoothstep(.12, .07, abs(atan(R.x, R.z) + 1.9)) * smoothstep(-.1, .1, R.y) * smoothstep(.9, .7, R.y);
      return a * .9 + b * .8 + c * .5; }`;

  CS.clearMat = function (o) {
    o = Object.assign({ alpha: 0.13, edge: 0.8, tint: '#BDE7FF', rim: '#FFFFFF' }, o);
    return new THREE.ShaderMaterial({
      uniforms: { uTint: { value: CS.color(o.tint).clone() }, uEdge: { value: CS.color(o.rim).clone() }, uA: { value: o.alpha }, uE: { value: o.edge }, uFade: { value: 1 }, uGlow: { value: 0 }, uNight: CS.uni.uNight },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERT,
      fragmentShader: `varying vec3 vN, vV, vW; uniform vec3 uTint, uEdge; uniform float uA, uE, uFade, uGlow, uNight; ${STUDIO}
        void main(){
          vec3 V = normalize(vV), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
          float f = pow(1. - clamp(dot(N, V), 0., 1.), 2.1), s = studio(reflect(-V, N));
          vec3 c = mix(mix(uTint * mix(1., .62, uNight), uEdge, clamp(f * 1.15, 0., 1.)), vec3(1.), s);
          c += vec3(.1, .45, 1.) * uGlow * (.35 + f);
          gl_FragColor = vec4(c, clamp(uA + f * uE + s * .6 + uGlow * .22, 0., .96) * uFade);
          #include <colorspace_fragment>
        }`
    });
  };
  CS.frostMat = function () {
    return new THREE.ShaderMaterial({
      uniforms: { uFade: { value: 1 }, uGlow: { value: 0 }, uNight: CS.uni.uNight },
      transparent: true, vertexShader: VERT,
      fragmentShader: `varying vec3 vN, vV, vW; uniform float uFade, uGlow, uNight; ${STUDIO}
        void main(){
          vec3 V = normalize(vV), N = normalize(vN); float d = clamp(dot(N, V), 0., 1.), f = pow(1. - d, 2.4);
          float l = .5 + .5 * dot(N, normalize(vec3(.35, .85, .4)));
          vec3 c = mix(vec3(.66, .78, .90), vec3(.965, .985, 1.), l);
          c = mix(c, vec3(1.), f * .8 + studio(reflect(-V, N)) * .28);
          c = mix(c, c * vec3(.62, .72, 1.02), uNight * .7) + vec3(.05, .3, .75) * uGlow * .55;
          gl_FragColor = vec4(c, clamp(.72 + f * .26, 0., .96) * uFade);
          #include <colorspace_fragment>
        }`
    });
  };

  /* ---------- the logo print ---------- */
  let logoTex = null;
  function logoTexture() {
    if (logoTex) return logoTex;
    const c = CS.canvas(1024, 576), g = c.getContext('2d'), b = CS.brand;
    g.fillStyle = b.blue;
    g.save(); g.translate(512, 185); g.scale(8.2, 8.2); g.translate(-14.45, -16.76); g.fill(new Path2D(b.ghostBody + b.ghostSmile)); g.restore();
    g.save(); g.translate(512, 455); g.scale(5.6, 5.6); g.translate(-129, -17); b.word.forEach(d => g.fill(new Path2D(d))); g.restore();
    return (logoTex = CS.texture(c));
  }

  /* ---------- the case ---------- */
  const geo = {};
  function caseGeo() {
    if (geo.tray) return geo;
    const out = CS.caseOutline(52), cz = -0.68;
    const ring = (s, y) => out.map(p => [p[0] * s, y, cz + (p[1] - cz) * s]);
    const shell = d => [ring(0.8, 0), ring(0.92, 0.02), ring(0.98, 0.09), ring(1, 0.18), ring(1, d - 0.05), ring(0.99, d), ring(0.94, d), ring(0.925, d - 0.05), ring(0.905, 0.16), ring(0.84, 0.07)];
    geo.tray = CS.loft(shell(0.44), true, true);
    const lid = CS.loft(shell(0.3), true, true).scale(1, -1, 1).translate(0, 0.3, 0), ix = lid.index.array;
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
    lid.computeVertexNormals();
    geo.lid = lid;
    geo.logo = new THREE.PlaneGeometry(1.14, 0.641);
    geo.latch = CS.roundBox(0.34, 0.16, 0.1, 0.04).translate(0, 0.36, -1.535);
    geo.hinge = CS.roundBox(1.05, 0.1, 0.12, 0.04).translate(0, 0.44, 0.03);
    return geo;
  }
  CS.makeCase = function (wide) {
    const G = caseGeo(), mat = CS.frostMat(), g = new THREE.Group(), lid = new THREE.Group();
    const add = (p, ge) => { const m = new THREE.Mesh(ge, mat); m.renderOrder = 5; p.add(m); return m; };
    add(g, G.tray).castShadow = true; add(g, G.latch); add(g, G.hinge);
    lid.position.set(0, 0.44, 0); g.add(lid);
    add(lid, G.lid).castShadow = true;
    const print = new THREE.MeshBasicMaterial({ map: logoTexture(), transparent: true, depthWrite: false, side: THREE.FrontSide });
    /* readable from outside when shut, and from inside when open, as in the photos */
    const a = new THREE.Mesh(G.logo, print), b = new THREE.Mesh(G.logo, print);
    a.position.set(0, 0.306, -0.7); a.rotation.set(-Math.PI / 2, 0, 0);
    b.position.set(0, 0.215, -0.7); b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0)));
    a.renderOrder = b.renderOrder = 6; lid.add(a, b);
    return {
      group: g, lid, mat, print,
      open(t) { lid.rotation.x = lerp(0, wide || 1.86, t); },
      fade(v) { mat.uniforms.uFade.value = v; print.opacity = v; g.visible = v > 0.01; }
    };
  };

  /* ---------- the aligner: the same fourteen teeth as the town, perfectly straight ----------
     One continuous clear shell that follows the arch: outer wall, biting edge, inner wall, with a
     bulge for every tooth and a scalloped edge at the gums. deep and tall: size of each kind of tooth. */
  CS.trayGeo = function (deep, tall, o) {
    o = Object.assign({ per: 13, y0: 0, grow: 0, pinch: 0.66, scallop: 0.1 }, o);
    const { smooth, clamp } = CS, KD = CS.KIND, ROW = CS.ROW, mm = CS.arch.length / ROW.reduce((s, r) => s + KD[r.k].mm, 0);
    const cross = [-1, -0.86, -0.7, -0.56, -0.47, -0.38, -0.27, -0.13, 0, 0.13, 0.27, 0.38, 0.47, 0.56, 0.7, 0.86, 1], pos = [], idx = [];
    let at = 0, rows = 0;
    ROW.forEach((r, i) => {
      const span = KD[r.k].mm * mm, T = CS.SHAPES[KD[r.k].t], prev = ROW[i - 1], next = ROW[i + 1];
      for (let j = 0; j <= o.per; j++) {
        if (j === 0 && i > 0) continue;
        const u = (j / o.per) * 2 - 1, a = Math.abs(u), nb = u < 0 ? prev : next, join = smooth(0.5, 1, a) * 0.5;
        const d = lerp(deep[r.k], nb ? deep[nb.k] : deep[r.k], join), h = lerp(tall[r.k], nb ? tall[nb.k] : tall[r.k], join) * (1 - 0.06 * smooth(0.72, 1, a));
        /* how far the wall stands out here: full at the middle of a tooth, pinched where two teeth touch, closed at the ends */
        const round = Math.pow(Math.max(0, 1 - Math.pow(a, T.n)), 1 / T.n), q = nb ? Math.max(round, o.pinch) : Math.max(round, 0.03);
        const p = CS.arch.at((at + ((u + 1) / 2) * span + (nb ? 0 : u * o.grow)) / CS.arch.length), low = o.y0 + h * o.scallop * a * a;
        for (const c of cross) {
          const k = Math.abs(c), side = Math.sign(c); let y, off;
          if (k >= 0.47) { const f = (1 - k) / 0.53; y = lerp(low, h * (1 - T.rv), f); off = (d / 2) * T.ds(clamp(y / h)) * q + o.grow; }
          else { const e = k / 0.47, v = clamp((e - (1 - T.rs)) / T.rs); y = h - h * T.rv * (1 - Math.sqrt(1 - v * v)) + CS.cusp(T, h, u * 0.9, side * e) * (nb ? 1 : 1 - smooth(0.7, 1, a)) + o.grow; off = ((d / 2) * T.ds(1) * q + o.grow) * e; }
          pos.push(p.x + p.nx * off * side, y, p.z + p.nz * off * side);
        }
        rows++;
      }
      at += span;
    });
    const w = cross.length;
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, c = a + w, e = c + 1; idx.push(a, b, c, b, e, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  CS.alignerGeo = function () {
    if (geo.aligner) return geo.aligner;
    const deep = { I: 7.6, L: 7.2, C: 8.8, P1: 9.6, P2: 9.8, M1: 11.8, M2: 11.4 }, tall = { I: 11.4, L: 10.6, C: 11.6, P1: 9.6, P2: 9.2, M1: 8.8, M2: 8.4 }, s = 0.0186;
    geo.aligner = CS.trayGeo(deep, tall).translate(0, -1, -3).rotateY(Math.PI).scale(s, s * 1.25, s);     // front teeth towards the latch
    geo.aligner.computeBoundingSphere();
    return geo.aligner;
  };
  CS.makeAligner = function (o) {
    const m = new THREE.Mesh(CS.alignerGeo(), CS.clearMat(o));
    m.renderOrder = 4;
    return m;
  };
})();
