/* The still popup on the opening screen: the major discounts in one picture. Its words are in offer.js, under popup.
   The highest prize lies across the other two like one more crooked house, and you sit on top of it. The picture is drawn once when the popup opens,
   and again if the window changes size. Nothing in it moves. The names of the levels are real text, laid over the picture where the numbers stand. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, smooth } = CS, $ = id => document.getElementById(id);

  CS.makeDeal = function (G) {
    const R = G.renderer, O = CS.OFFER.popup || {}, X = (G.deal = {}), panel = $('deal'), pic = $('deal-p'), room = $('deal-a'), names = $('deal-l'), go = $('deal-go');
    const list = G.prizes.list.slice(-3).reverse();          // the highest first
    const tags = list.map(p => { const li = document.createElement('li'), n = document.createElement('b'), a = document.createElement('span'); n.textContent = 'Level ' + p.level; a.textContent = ' ' + p.amount; li.append(n, a); names.append(li); return li; });

    /* ---------- the picture ---------- */
    const H = 3, DEEP = 1, EYE = [8.5, 6.4, 25];          // H: how high the highest prize is. EYE: where it is seen from, a little to the right, so the sides of the numbers show
    function build() {
      const scene = new THREE.Scene(), pile = new THREE.Group(), mat = CS.figureMat(), v = new THREE.Vector3(), small = G.quality.shadow < 2048;
      const number = (p, h) => {
        const f = CS.figures(p.amount), g = CS.paint(f.geo.clone(), (x, y, z, nx, ny, nz) => (nz > 0.35 ? CS.color('#FFFFFF') : CS.mix('#0A1C66', '#1B46C4', smooth(-0.1, 0.9, y)))), m = new THREE.Mesh(g, mat), o = new THREE.Group();
        m.scale.set(h, h, DEEP / 0.3); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; o.add(m); pile.add(o); return { o, m, w: f.w * h, h: f.h * h };
      };
      /* the corners of a number where it stands now: [x, y] */
      const points = n => { n.o.updateWorldMatrix(true, true); const p = n.m.geometry.attributes.position, out = []; for (let i = 0; i < p.count; i += 2) { v.fromBufferAttribute(p, i).applyMatrix4(n.m.matrixWorld); out.push([v.x, v.y]); } return out; };
      const top = number(list[0], H), legs = list.slice(1).map((p, i) => number(p, [1.95, 1.5][i]));
      if (legs.length) {
        /* the others stand next to each other, each with a lean of its own */
        const gap = 0.55, sum = legs.reduce((n, l) => n + l.w + gap, -gap); let x = -sum / 2; legs.forEach((l, i) => { l.o.position.x = x + l.w / 2; x += l.w + gap; l.o.position.y = -0.08; l.o.rotation.z = [0.055, -0.085][i]; });
        /* and it lies on whatever sticks up highest on each of them */
        const P = legs.map(points), over = (q, t) => q.reduce((m, [a, b]) => Math.max(m, b - t * a), -99); let t = 0;
        if (P.length > 1) { let lo = -0.5, hi = 0.5; for (let i = 0; i < 30; i++) { t = (lo + hi) / 2; if (over(P[0], t) - over(P[1], t) > 0) hi = t; else lo = t; } } else t = -0.09;
        top.o.rotation.z = Math.atan(t); top.o.position.y = Math.max(...P.map(q => over(q, t))) + 0.015 * H; top.o.position.x = 0;
      } else top.o.rotation.z = -0.06;

      /* you, on top of its left end */
      const seat = -top.w * 0.27, p = top.m.geometry.attributes.position; let high = 0; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i) * H - seat) < 0.4) high = Math.max(high, p.getY(i) * H);
      const ghost = CS.makeGhost({ glow: 0.25 }); ghost.t = 0; ghost.lift = 0; ghost.smile = [1.15, 1.25]; for (let i = 0; i < 6; i++) ghost.update(0.25, {}); ghost.root.scale.setScalar(0.92); ghost.root.position.set(seat, high - 0.1, 0.05); ghost.root.rotation.y = 0.42; top.o.add(ghost.root); ghost.root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
      scene.add(pile);

      /* the ground: one low hill */
      const hill = new THREE.Mesh(CS.paint(new THREE.SphereGeometry(1, 96, 64), '#CB445C'), new THREE.MeshLambertMaterial({ vertexColors: true })); hill.scale.set(52, 9, 11); hill.position.y = -9; hill.receiveShadow = true; scene.add(hill);

      /* the sun stands on the left, so the shadows fall away to the right */
      const sun = new THREE.DirectionalLight('#FFF7EC', 2.5), c = sun.shadow.camera; sun.position.set(-11, 17, 15); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3; c.left = c.bottom = -10; c.right = c.top = 10; c.near = 4; c.far = 46; scene.add(new THREE.HemisphereLight('#FFFFFF', '#8E9BE8', 1.35), sun, sun.target);

      /* how much room it takes, and where the names go: above the last figure of the top one, and on the ground in front of the others */
      let l = 99, r = -99, u = -99; for (const n of [top, ...legs]) for (const [a, b] of points(n)) { l = Math.min(l, a); r = Math.max(r, a); u = Math.max(u, b); } const head = ghost.root.getWorldPosition(v).y + 1.85 * 0.92;
      const at = [top, ...legs].map((n, i) => (i || !legs.length ? { x: n.o.position.x, y: 0, under: true } : (() => { v.set(top.w / 2 - H * 0.36, top.h, DEEP / 2); n.o.localToWorld(v); return { x: v.x, y: v.y, turn: n.o.rotation.z }; })()));
      return { scene, cam: new THREE.PerspectiveCamera(20, 1, 6, 60), l, r, high: Math.max(u, head), at, free: () => { for (const n of [top, ...legs]) n.m.geometry.dispose(); hill.geometry.dispose(); hill.material.dispose(); ghost.mat.dispose(); sun.dispose(); } };
    }

    function draw() {
      const box = pic.getBoundingClientRect(), a = room.getBoundingClientRect(); if (box.width < 40 || a.width < 40) return; const set = build();
      /* the numbers fill the room that is kept free for them, and stand on its lower edge */
      const s = Math.min(a.width / (set.r - set.l), a.height / set.high), dpr = clamp(window.devicePixelRatio || 1, 1, 2), F = DEEP / 2, [ex, ey, ez] = EYE, cam = set.cam;
      const L = (set.l + set.r) / 2 - (a.left + a.width / 2 - box.left) / s, T = (a.bottom - box.top) / s, k = cam.near / (ez - F);
      cam.position.set(ex, ey, ez); cam.projectionMatrix.makePerspective((L - ex) * k, (L + box.width / s - ex) * k, (T - ey) * k, (T - box.height / s - ey) * k, cam.near, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      set.at.forEach((q, i) => { const e = tags[i].style; e.left = ((q.x - L) * s + box.left - room.offsetParent.getBoundingClientRect().left).toFixed(1) + 'px'; e.top = ((T - q.y) * s + box.top - room.offsetParent.getBoundingClientRect().top).toFixed(1) + 'px'; tags[i].className = q.under ? 'under' : 'over'; e.setProperty('--turn', (q.turn || 0) * -57.2958 + 'deg'); });

      /* into a picture of its own, see-through where there is nothing, and from there onto the page */
      const w = Math.round(box.width * dpr), h = Math.round(box.height * dpr), to = new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' }); to.isXRRenderTarget = true;       // colours the way the screen wants them, as in lens.js
      const was = R.getClearColor(new THREE.Color()), alpha = R.getClearAlpha(), clear = R.autoClear; R.autoClear = true; R.setClearColor('#000000', 0); R.shadowMap.needsUpdate = true;
      const raw = new Uint8Array(w * h * 4); try { R.setRenderTarget(to); R.render(set.scene, cam); R.readRenderTargetPixels(to, 0, 0, w, h, raw); } finally { R.setRenderTarget(null); R.setClearColor(was, alpha); R.autoClear = clear; to.dispose(); set.free(); }
      const g = (pic.width = w, pic.height = h, pic.getContext('2d')), img = g.createImageData(w, h), d = img.data; let some = 0;
      for (let y = 0; y < h; y++) for (let i = (h - 1 - y) * w * 4, o = y * w * 4, e = o + w * 4; o < e; i += 4, o += 4) { const q = raw[i + 3]; if (!q) continue; some++; if (q === 255) { d[o] = raw[i]; d[o + 1] = raw[i + 1]; d[o + 2] = raw[i + 2]; } else { const m = 255 / q; d[o] = raw[i] * m; d[o + 1] = raw[i + 1] * m; d[o + 2] = raw[i + 2] * m; } d[o + 3] = q; }
      if (!some) throw new Error('empty picture'); g.putImageData(img, 0, 0);
    }
    /* without a picture, the amounts are written next to the levels instead */
    const paint = () => { panel.classList.remove('flat'); try { draw(); } catch (e) { panel.classList.add('flat'); console.warn('The popup has no picture:', e && e.message); } };

    /* ---------- opening it ----------
       Only on the opening screen, and only while there is something better to win than what the player has */
    X.open = () => {
      if (O.show === false || !list.length || G.state !== 'title' || !G.prizes.more()) return;
      $('deal-h').textContent = O.title || ''; say(); go.textContent = $('play').textContent; go.className = 'big still'; G.showPanel('deal', () => close(true)); paint(); go.focus({ preventScroll: true });
    };
    /* the line under the title: the news about a closed level, if there is any */
    const say = () => { const t = G.prizes.news(G.prizes.next()) || O.line || '', e = $('deal-t'); if (e.textContent !== t) e.textContent = t; }; setInterval(() => { if (G.panel === 'deal') say(); }, 1000);
    /* Enter works straight away, but the ring around the button waits for the first key */
    addEventListener('keydown', () => go.classList.remove('still'), true);
    let wait = 0; addEventListener('resize', () => { if (G.panel !== 'deal') return; clearTimeout(wait); wait = setTimeout(() => { if (G.panel === 'deal') paint(); }, 60); });
    /* closed with a key, the button on the title has the focus. Closed with the mouse nothing has, but the next Tab starts from the name of the game */
    const close = key => { G.sfx('ui'); G.hidePanel(); const e = $(key ? 'play' : 'name'); if (!key) e.tabIndex = -1; e.focus({ preventScroll: true }); if (!key) e.blur(); };
    go.addEventListener('click', () => { close(); G.begin(); });
    $('deal-x').addEventListener('click', e => close(!e.detail));
    return X;
  };
})();
