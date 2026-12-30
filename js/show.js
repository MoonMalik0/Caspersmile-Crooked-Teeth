/* The prizes shown live on the panels. The game's own picture maker draws each one straight onto the screen, exactly over the
   place the page keeps free for it. A model is an amount such as '\u00A35' (figures.js), or the number of a product in goods.js. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, damp, smooth, TAU } = CS;

  CS.TILE = ['#9BD3FF', '#4AA8FF'];       // the colours behind a product, light at the top
  /* the best side of each product: [how far it is turned, how far you look down on it] */
  CS.GOOD_VIEW = [[-0.34, 0.6], [0.3, 0.72], [-0.1, 0.5], [0.12, 0.06], [-0.3, 0.3], [0.42, 0.16], [0.2, 0.2], [0.08, 0.1], [0.12, 0.05]];

  CS.makeShow = function (G) {
    const R = G.renderer, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 30), turn = new THREE.Group(), tip = new THREE.Group(), spots = [], models = {};
    tip.add(turn); scene.add(tip); cam.position.z = 6.05;
    scene.add(new THREE.HemisphereLight('#FFFFFF', '#9DB9E6', 1.5)); const key = new THREE.DirectionalLight('#FFFFFF', 2.1), low = new THREE.DirectionalLight('#8FC4FF', 0.7); key.position.set(-2.4, 4, 4.5); low.position.set(4, 0.5, -2); scene.add(key, low);
    /* a soft round shadow on the floor under it */
    const c = CS.canvas(128, 128), g = c.getContext('2d'), f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, 'rgba(9,42,110,.5)'); f.addColorStop(0.55, 'rgba(9,42,110,.22)'); f.addColorStop(1, 'rgba(9,42,110,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: CS.texture(c), transparent: true, depthWrite: false })); shade.renderOrder = -1; tip.add(shade);
    /* the rounded tile it stands in front of, for places that want one */
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uSize: { value: new THREE.Vector2(1, 1) }, uR: { value: 0 }, uPx: { value: 1 }, uK: { value: 1 } },
      vertexShader: 'varying vec2 vP; uniform vec2 uSize; void main(){ vP = position.xy * uSize * .5; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'varying vec2 vP; uniform vec2 uSize; uniform float uR, uPx, uK; uniform vec3 uA, uB; void main(){ vec2 q = abs(vP) - uSize * .5 + uR; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uR; gl_FragColor = vec4(mix(uB, uA, smoothstep(-.5, .5, vP.y / uSize.y)), clamp(.5 - d / uPx, 0., 1.) * uK);\n#include <colorspace_fragment>\n}' }));
    tile.frustumCulled = false; const wall = new THREE.Scene(); wall.add(tile);

    let back = null, now = 0;
    const X = (G.show = { spots });
    const SIDE = [-0.3, 0.16], model = i => models[i] || (models[i] = (() => { const m = typeof i === 'string' ? CS.makeAmount(i) : CS.makeGood(i); m.visible = false; m.traverse(o => { o.castShadow = false; }); turn.add(m); return m; })());
    /* el: the empty element it is drawn over. i: what it shows. o: { tile: [top colour, bottom colour] or null, clip: scrolls inside this element, big: turns all the way round and can be turned by hand, dim: how much darker, for what is still missing } */
    X.put = (el, i, o) => {
      let s = spots.find(q => q.el === el); if (!s) { s = { el, yaw: 0, spin: 0, t: spots.length * 0.7, k: 0, held: false }; spots.push(s); if (o && o.big) hand(s); }
      if (s.i !== i) { s.i = i; s.k = 0; s.yaw = 0; s.spin = 0; } Object.assign(s, o); return s;
    };
    X.drop = el => { const i = spots.findIndex(q => q.el === el); if (i >= 0) spots.splice(i, 1); };
    X.clear = () => { spots.length = 0; back = null; };
    /* the panel they are on, and its colour: painted here too, so the page itself can stay see-through */
    X.on = (el, color) => { back = el ? { el, color: CS.color(color) } : null; };
    function hand(s) {
      let x = 0; const e = s.el; if (e._hand) { e._hand.s = s; return; } const h = (e._hand = { s });
      e.addEventListener('pointerdown', q => { h.s.held = true; x = q.clientX; try { e.setPointerCapture(q.pointerId); } catch (err) { /* already gone */ } });
      e.addEventListener('pointermove', q => { if (!h.s.held) return; const d = (q.clientX - x) * 0.012; x = q.clientX; h.s.yaw += d; h.s.spin = d * 40; });
      for (const n of ['pointerup', 'pointercancel']) e.addEventListener(n, () => { h.s.held = false; });
    }

    const area = (x, y, w, h) => { R.setViewport(x, innerHeight - y - h, w, h); };
    X.draw = () => {
      if (!spots.length && !back) return; const t = performance.now(), dt = Math.min(0.05, Math.max(0, (t - now) / 1000)); now = t;
      const auto = R.autoClear; R.setRenderTarget(null); R.autoClear = false; R.setScissorTest(true);
      if (back) { const r = back.el.getBoundingClientRect(); if (r.width) { R.setScissor(r.left, innerHeight - r.bottom, r.width, r.height); area(0, 0, innerWidth, innerHeight); const old = R.getClearColor(new THREE.Color()), a = R.getClearAlpha(); R.setClearColor(back.color, 1); R.clear(true, true, false); R.setClearColor(old, a); } }
      for (const s of spots) {
        if (back && !back.el.contains(s.el)) continue;          // while a panel is open, only what is on it
        const r = s.el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) continue; let L = r.left, T = r.top, Q = r.right, B = r.bottom;
        for (let c = s.clip; c; c = null) { const q = c.getBoundingClientRect(); L = Math.max(L, q.left); T = Math.max(T, q.top); Q = Math.min(Q, q.right); B = Math.min(B, q.bottom); }
        L = Math.max(0, L); T = Math.max(0, T); Q = Math.min(innerWidth, Q); B = Math.min(innerHeight, B); if (Q - L < 1 || B - T < 1) continue;
        s.t += dt; s.k = Math.min(1, s.k + dt * 2.2); if (s.big && !s.held) { s.spin = damp(s.spin, G.calm ? 0 : 0.55, 1.6, dt); s.yaw += s.spin * dt; }
        const [vy, vp] = CS.GOOD_VIEW[s.i] || SIDE, m = model(s.i), a = r.width / r.height, fill = m.half ? 0.94 * Math.min(Math.max(a, 1) / m.half[0], Math.max(1 / a, 1) / m.half[1]) : 1, pop = 1 - Math.pow(1 - s.k, 3) + Math.sin(s.k * Math.PI) * 0.12 * (s.big ? 1 : 0), z = fill * (s.big ? 1.02 : 0.98) * (G.calm ? 1 : Math.max(0.01, s.big ? pop : 1));
        for (const q in models) models[q].visible = models[q] === m; turn.rotation.y = vy + (s.big ? s.yaw - (1 - pop) * 1.6 : G.calm ? 0 : Math.sin(s.t * 0.8) * 0.32); tip.rotation.x = vp; tip.scale.setScalar(z); shade.position.y = m.low - 0.01; shade.material.opacity = s.tile ? 1 : 0.7;
        { const u = tile.material.uniforms; u.uSize.value.set(r.width, r.height); u.uR.value = !s.tile ? 0 : s.round === undefined ? 20 : s.round; u.uPx.value = 1 / R.getPixelRatio(); } if (s.tile) { const u = tile.material.uniforms; u.uA.value.copy(CS.color(s.tile[0])); u.uB.value.copy(CS.color(s.tile[1])); }
        /* the ball it fits in always fits the shorter side */
        cam.aspect = a; cam.fov = 20 * (a < 1 ? 1 / a : 1); if (a < 1) cam.fov = (Math.atan(Math.tan((20 * Math.PI) / 360) / a) * 360) / Math.PI; else cam.fov = 20; cam.updateProjectionMatrix();
        R.setScissor(L, innerHeight - B, Q - L, B - T); area(r.left, r.top, r.width, r.height); if (s.tile) R.render(wall, cam); R.clearDepth(); R.render(scene, cam);
        s.dark = damp(s.dark === undefined ? s.dim || 0 : s.dark, s.dim || 0, 7, dt); if (s.dark > 0.01) { const u = tile.material.uniforms; u.uA.value.set('#0D1440'); u.uB.value.set('#0D1440'); u.uK.value = s.dark; R.render(wall, cam); u.uK.value = 1; }
      }
      R.setScissorTest(false); area(0, 0, innerWidth, innerHeight); R.autoClear = auto;
    };
    return X;
  };
})();
