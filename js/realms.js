/* The worlds behind the doors: the list of them, how one is put together, the doors themselves, and the hat stand. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, damp, lerp, smooth, ease, TAU } = CS;
  const P = CS.paint;

  /* ---------- the list ----------
     Each world file calls CS.addWorld({ id, name, line, need: town aligners before its door opens, piece: 0 to 3, keys: [7 names],
       air: see makeAir, pal: { a, b, c, d }, half, sea, fall, gravity, drops: [splash colours], kind: 'day' or 'night', night: 0 to 1,
       song, hum: { loop: volume }, door: { frame, trim, art(ctx, w, h) }, spawn: { x, z, yaw, y }, build(W, K, G) }). */
  CS.WORLDS = [];
  CS.addWorld = d => { CS.WORLDS.push(d); CS.WORLDS.sort((a, b) => a.need - b.need); };
  CS.worldOf = id => CS.WORLDS.find(d => d.id === id);

  /* what every place has, the town included */
  CS.makePlace = def => { const W = {
    id: def.id, name: def.name, def, root: new THREE.Group(), cols: [], zones: [], lifts: [], uses: [], parts: [], cast: [], specs: {}, spots: [], onces: [], flags: {}, lean: 1, boss: null, tower: null, way: null,
    half: def.half || 88, sea: def.sea === undefined ? 0 : def.sea, fall: def.fall === undefined ? -30 : def.fall, gravity: def.gravity || 1, drops: def.drops, heightAt: () => -200, slopeAt: () => ({ x: 0, z: 0 }), pal: def.pal
  }; W.emit = CS.makeEmitters(W.root, CS.game); W.fires = CS.makeFires(W.root, CS.game, W.emit); return W; };

  /* makes a place the one everything else works on */
  CS.enterPlace = W => { CS.heightAt = W.heightAt; CS.slopeAt = W.slopeAt; CS.col.use(W.cols); };

  /* builds a world. book: what is remembered about it, { found, mints, flags, boss, piece, total } */
  CS.makeRealm = function (def, G, quality, book) {
    const W = CS.makePlace(def); W.mat = CS.mat({ see: 1 }); W.book = book; W.flags = book.flags; W.spawn = Object.assign({ x: 0, z: 0, yaw: Math.PI }, def.spawn);
    CS.enterPlace(W);
    W.air = CS.makeAir(W.root, G.sceneRoot, def.air, quality); W.foes = CS.makeFoes(W, G); const K = (W.K = CS.makeKit(W, G, quality));
    def.build(W, K, G);
    if (W.spawn.y === undefined) W.spawn.y = CS.col.floor(W.spawn.x, W.spawn.z, W.heightAt(W.spawn.x, W.spawn.z) + 0.6).y;
    /* the door home stands well behind the place you arrive, out of the camera's way, unless the world says where: door: [x, z, yaw] */
    const s = W.spawn, [bx, bz, by] = s.door || [s.x - Math.sin(s.yaw) * 12, s.z - Math.cos(s.yaw) * 12, s.yaw];
    const door = CS.makeDoor(W, { x: bx, z: bz, y: W.heightAt(bx, bz), yaw: by, name: 'Crooked Town', frame: '#0092FF', trim: '#FFFFFF', art: CS.townArt, go: () => G.travel('town') }, G); door.open(true); W.doors = [door];
    K.finish();
    W.items = CS.buildItems(W.root, { keys: def.keys, specs: W.specs }, G); W.folk = CS.makeFolk(W.root, W.cast, G, { lean: () => W.lean }); W.mints = CS.makeMints(W.root, W.spots, G); CS.harden(W, G);

    const n = def.keys.length, set = k => { W.lean = 1 - k; if (W.tower) W.tower.set(k); if (G.here === W) CS.uni.uLean.value = W.lean; }; W.setTo = v => set(v / n);
    W.openWay = now => { if (!W.way || W.way.done) return; W.way.done = true; W.way.open(now); };
    /* put back what was already done */
    book.total = W.mints.total;
    for (const o of W.onces) if (W.flags[o.flag]) o.fn(true);
    W.items.list.forEach(o => { if (book.found.includes(o.key)) W.items.hide(o); });
    book.mints = book.mints.filter(i => i < W.mints.total); book.mints.forEach(i => { W.mints.list[i].state = 2; W.mints.order.push(i); }); W.mints.got = book.mints.length;
    W.setTo(book.found.length); if (W.way && book.found.length >= W.way.need) W.openWay(true); if (book.boss && W.boss) W.boss.finish();

    W.move = (dt, t) => { for (const f of W.parts) f(dt, t); };
    W.live = (dt, t) => { W.items.update(dt); W.mints.update(dt, t); W.foes.update(dt); W.folk.update(dt); };
    return W;
  };

  /* ---------- a door: an arch with somewhere else painted behind it ----------
     o: { x, z, y, yaw, name, frame, trim, art(ctx, w, h), go(), need: () => how many more it wants, or 0 } */
  const DW = 3.1, DH = 4.7;
  CS.makeDoor = function (W, o, G) {
    const root = new THREE.Group(); root.position.set(o.x, o.y, o.z); root.rotation.y = o.yaw; W.root.add(root);
    const arch = (w, h) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, -0.4); s.lineTo(r, -0.4); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, -0.4); return s; };
    const r = DW / 2, F = CS.color(o.frame), T = CS.color(o.trim), rc = r + 0.4, up = DH - r + 0.4, round = Math.PI * rc, all = up * 2 + round, bands = 11;
    /* the frame is a rounded bar bent round the arch, in stripes */
    const spot = s => (s < up ? { x: -rc, y: s - 0.4, a: Math.PI } : s < up + round ? { x: Math.cos(Math.PI - (s - up) / rc) * rc, y: DH - r + Math.sin((s - up) / rc) * rc, a: Math.PI - (s - up) / rc } : { x: rc, y: DH - r - (s - up - round), a: 0 });
    const bar = s => { const q = spot(s), c = Math.cos(q.a), n = Math.sin(q.a), out = []; for (let i = 0; i < 16; i++) { const t = ((i + 0.5) / 16) * TAU, w = Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), 0.45) * 0.42, d = Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), 0.45) * 0.68; out.push([q.x + c * w, q.y + n * w, -d]); } return out; };
    const frame = Array.from({ length: bands }, (_, i) => P(CS.loft(Array.from({ length: 7 }, (_, k) => bar(((i + k / 6) / bands) * all)), false, false), o.plain || i % 2 === 0 ? F : T));
    root.add(CS.mesh(CS.merge([...frame, P(CS.roundBox(DW + 2.6, 0.36, 2.5, 0.16).translate(0, -0.1, 0), T)]), W.mat));

    const c = CS.canvas(512, 768), g = c.getContext('2d'); o.art(g, 512, 768); const map = CS.texture(c); map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
    const pg = new THREE.ShapeGeometry(arch(DW, DH), 20), pp = pg.attributes.position, uv = pg.attributes.uv; for (let i = 0; i < pp.count; i++) uv.setXY(i, pp.getX(i) / DW + 0.5, pp.getY(i) / DH);
    const u = CS.depthUni({ uMap: { value: map }, uK: { value: 0 }, uBy: { value: 0 }, uNight: CS.uni.uNight, uC: { value: F.clone() } });
    /* the picture sits a little way behind the opening, so it shifts as you walk past. Noise turns round in front of it like water in a plughole, and bends it */
    const face = new THREE.Mesh(pg, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, transparent: true,
      vertexShader: 'varying vec2 vUv, vP; varying vec3 vV; varying float vZ; void main(){ vUv = uv; vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vec3 v = cameraPosition - w.xyz; vV = vec3(dot(v, modelMatrix[0].xyz), dot(v, modelMatrix[1].xyz), dot(v, modelMatrix[2].xyz)); vec4 m = viewMatrix * w; vZ = -m.z; gl_Position = projectionMatrix * m; }',
      fragmentShader: `varying vec2 vUv, vP; varying vec3 vV; varying float vZ; uniform sampler2D uMap, uNoise; uniform float uTime, uK, uBy, uNight; uniform vec3 uC; ${CS.GL.depth}
        void main(){
          vec3 v = normalize(vV); vec2 s = clamp(v.xy / max(abs(v.z), .35), -1.4, 1.4) * vec2(-.2, -.13), o = vP - vec2(0., 2.2);
          /* metres to the arch */
          float rim = ${(DW / 2).toFixed(3)} - (vP.y > ${(DH - DW / 2).toFixed(3)} ? length(vec2(vP.x, vP.y - ${(DH - DW / 2).toFixed(3)})) : abs(vP.x));
          float a = uTime * .24 + 2.4 / (length(o) + .8); vec2 w = mat2(cos(a), -sin(a), sin(a), cos(a)) * o;
          float n = texture2D(uNoise, w * .15 + uTime * vec2(.02, .013)).r, m = texture2D(uNoise, w * .31 - uTime * vec2(.017, .03) + .4).a;
          /* most near the edge, more when the ghost comes close, and wildly while the door opens */
          float bend = mix(.10, .016, smoothstep(0., .95, rim)) * (1. + uBy * .9 + (1. - uK) * 4.);
          vec3 c = texture2D(uMap, (vUv - .5) * .78 + .5 + s + (vec2(n, m) - .5) * bend * 1.8).rgb;
          c = mix(c, uC * 1.1 + .1, smoothstep(.85, 0., rim + (n - .5) * 1.2) * .78); c *= mix(1., .8, uNight); c += (uC + .2) * smoothstep(.26, 0., rim + (m - .5) * .34) * (.42 + uBy * .55);
          /* whoever stands in the doorway has light gathering round them */
          c += (uC + .3) * smoothstep(.5, 0., csBehind() - vZ) * .9;
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }` })); face.position.z = 0; root.add(face);

    /* shut: a slab with the number of aligners it wants */
    const slab = new THREE.Group(), leaf = CS.mesh(P(new THREE.ExtrudeGeometry(arch(DW + 0.1, DH + 0.05), { depth: 0.36, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, 0.12), F), W.mat); slab.add(leaf); root.add(slab);
    let label = null, shown = -1; const number = n => { if (n === shown) return; shown = n; if (label) { slab.remove(label); label.material.map.dispose(); } const t = CS.words(String(n), { size: 260, weight: 800, color: '#FFFFFF' }); label = new THREE.Mesh(new THREE.PlaneGeometry((t.w / t.h) * 2.7, 2.7), new THREE.MeshBasicMaterial({ map: t.map, transparent: true, depthWrite: false })); label.position.set(0, 2.35, 0.5); slab.add(label); };
    /* its name, on a board over the arch */
    { const t = CS.words(o.name, { size: 84, weight: 700, color: '#0D1440', back: '#FFFFFF', pad: 44 }), w = (t.w / t.h) * 0.92; const b = new THREE.Group(); b.add(CS.mesh(P(CS.roundBox(w + 0.24, 1.12, 0.3, 0.14), '#FFFFFF'), W.mat)); for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.92), new THREE.MeshLambertMaterial({ map: t.map })); m.position.z = 0.156 * s; if (s < 0) m.rotation.y = Math.PI; b.add(m); } b.position.set(0, DH + 1.42, 0); root.add(b); }

    const cs = Math.cos(o.yaw), sn = Math.sin(o.yaw), at = (lx, lz) => ({ x: o.x + cs * lx + sn * lz, z: o.z - sn * lx + cs * lz });
    for (const s of [1, -1]) { const q = at(s * (DW / 2 + 0.38), 0); CS.col.add({ type: 'box', x: q.x, z: q.z, hx: 0.5, hz: 0.75, yaw: o.yaw, y0: o.y - 1, y1: o.y + DH + 0.6, thin: true }); }
    /* the back is closed, so the way in is always from the front */
    /* a fire bowl on each side. They catch when the door opens */
    const bowl = CS.merge([P(CS.spin([[0.32, 0], [0.32, 0.1], [0.13, 0.2], [0.085, 0.45], [0.08, 1.2]], 14), T), P(CS.spin([[0.08, 1.18], [0.2, 1.24], [0.4, 1.42], [0.46, 1.64], [0.4, 1.66], [0.34, 1.5], [0.01, 1.44]], 16), F)]);
    const fires = [1, -1].map(s => { const q = at(s * 2.74, 0.8), b = CS.mesh(bowl, W.mat); b.position.set(s * 2.74, 0.04, 0.8); root.add(b); CS.col.add({ type: 'cyl', x: q.x, z: q.z, r: 0.24, y0: o.y - 1, y1: o.y + 1.6, thin: true }); return W.fires.add({ x: q.x, y: o.y + 1.52, z: q.z, s: 1.05, color: o.flame || 'blue', on: false, wide: 0.8, light: 5.2, power: 0.34, embers: 6, loud: 0.2 }); });
    const inn = at(0, 2.5), mist = W.emit.add({ x: inn.x, y: o.y + 0.5, z: inn.z, n: 11, life: 2.3, shape: 'puff', size: [0.95, 0.2], v: [-Math.sin(o.yaw) * 1.15, 0.05, -Math.cos(o.yaw) * 1.15], r: 1.5, tall: 2.9, fan: 0.12, wob: 0.35, color: [CS.shade(o.frame, 0.55), CS.shade(o.frame, 0.2)], a: 0.28, add: 0.75, glow: 1.25, soft: 0.7, fade: [0.35, 0.8], k: 0, far: 45 });
    const back = at(0, -0.62); CS.col.add({ type: 'box', x: back.x, z: back.z, hx: DW / 2, hz: 0.2, yaw: o.yaw, y0: o.y - 1, y1: o.y + DH, thin: true });
    const shut = CS.col.add({ type: 'box', x: o.x, z: o.z, hx: DW / 2, hz: 0.55, yaw: o.yaw, y0: o.y - 1, y1: o.y + DH, thin: true }); let k = 0, to = 0, wait = 0;
    const D = {
      o, isOpen: false, root, front: at(0, 3.4), away: at(0, 10.5),
      open(now) { if (D.isOpen) return; D.isOpen = true; to = 1; shut.on = false; fires.forEach(f => f.set(true, now)); if (now) k = 1; else { G.sfx('gate'); G.pulse(o.x, o.y, o.z, 0.8); } },
      update(dt) {
        k = Math.abs(to - k) < 0.003 ? to : damp(k, to, 2.2, dt); slab.position.y = -(DH + 0.6) * k; slab.visible = k < 0.99; u.uK.value = k; mist.k = k; if (!D.isOpen && o.need) number(o.need());
        wait -= dt; const p = G.player.pos, dx = p.x - o.x, dz = p.z - o.z; u.uBy.value = damp(u.uBy.value, smooth(7, 1.5, Math.hypot(dx, p.y - o.y, dz)), 4, dt); const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
        if (D.isOpen && wait <= 0 && G.playing() && G.player.sink <= 0 && Math.abs(lx) < DW / 2 && lz > -0.6 && lz < 0.75 && Math.abs(p.y - o.y) < 2) { wait = 2; o.go(); }
        else if (!D.isOpen && o.need && G.playing() && Math.hypot(dx, dz) < 4 && Math.abs(p.y - o.y) < 3) { const n = o.need(); G.tip('door' + o.name, 'This door opens with ' + n + (n === 1 ? ' more aligner.' : ' more aligners.')); }
      }
    };
    /* the number on the slab is what is still missing */
    if (o.need) number(o.need()); W.parts.push(dt => D.update(dt)); return D;
  };

  /* the town as seen through the door home */
  CS.townArt = (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0A74EC'); s.addColorStop(0.45, '#4DB1FF'); s.addColorStop(0.72, '#CDEBFF'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1FA5FF'; g.fillRect(0, h * 0.66, w, h); g.fillStyle = '#FF9FA6'; g.beginPath(); g.ellipse(w / 2, h * 0.95, w * 0.85, h * 0.27, 0, 0, TAU); g.fill();
    [[0.2, 0.2, -8, 0.62], [0.42, 0.24, 5, 0.6], [0.62, 0.24, -5, 0.61], [0.83, 0.2, 9, 0.63]].forEach(([x, k, a, y]) => { const q = w * k; g.save(); g.translate(w * x, h * (y + 0.12)); g.rotate((a * Math.PI) / 180); g.fillStyle = '#FFFFFF'; g.beginPath(); g.moveTo(-q * 0.42, 0); g.bezierCurveTo(-q * 0.62, -q * 1.2, -q * 0.3, -q * 1.35, 0, -q * 1.15); g.bezierCurveTo(q * 0.3, -q * 1.35, q * 0.62, -q * 1.2, q * 0.42, 0); g.closePath(); g.fill(); const arch = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y - r, r, Math.PI, 0); g.lineTo(x + r, y + r * 0.5); g.lineTo(x - r, y + r * 0.5); g.closePath(); g.fill(); };
      for (const wx of [-0.24, 0, 0.24]) arch(wx * q, -q * 0.68, q * 0.075, '#1F5FAF'); arch(0, -q * 0.06, q * 0.1, '#E0405A'); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#FFFFFF' : '#0092FF'; g.fillRect((-0.36 + i * 0.12) * q, -q * 0.42, q * 0.121, q * 0.11); } g.restore(); });
  };

  /* ---------- the hat stand ---------- */
  CS.HAT_LIST = [['straw', 'Straw hat', 15], ['beret', 'Beret', 20], ['cap', 'Peaked cap', 25], ['sailor', 'Sailor hat', 30], ['chef', 'Chef hat', 40], ['helmet', 'Miner helmet', 50], ['night', 'Nightcap', 60]];
  /* hats that are won: [name, title, the world whose boss gives it, or 'goal' for the keeper on the square] */
  CS.HAT_WON = [['bobble', 'Bobble hat', 'goal'], ['wrapper', 'Sweet wrapper', 'candy'], ['lid', 'Teapot lid', 'breakfast'], ['bells', 'Alarm bells', 'dream'], ['shower', 'Shower cap', 'bath'], ['crown', 'Crown', 'all']];
  CS.hatStand = function (W, x, z, G) {
    const y = CS.heightAt(x, z), all = CS.HAT_LIST.concat(CS.HAT_WON), R = 1.9, n = all.length;
    const g = new THREE.Group(); g.position.set(x, y, z); W.root.add(g);
    g.add(CS.mesh(CS.merge([P(CS.spin([[1.2, -0.5], [1.2, 0.12], [1.05, 0.24], [0.3, 0.3], [0.22, 0.6], [0.2, 3.1], [0.34, 3.2], [0.34, 3.4], [0.02, 3.62]], 28), '#0092FF'), P(new THREE.TorusGeometry(R, 0.09, 8, 48).rotateX(Math.PI / 2).translate(0, 1.42, 0), '#FFFFFF'),
      ...all.map((h, i) => { const a = (i / n) * TAU; return P(CS.put(CS.spin([[0.06, 0], [0.06, R - 0.2]], 7), 0, 1.42, 0, 0, a, -Math.PI / 2), '#FFFFFF'); }), ...all.map((h, i) => { const a = (i / n) * TAU; return P(new THREE.SphereGeometry(0.17, 12, 8).translate(Math.cos(a) * R, 1.55, -Math.sin(a) * R), '#0D1440'); })]), W.mat));
    CS.col.add({ type: 'cyl', x, z, r: R + 0.2, y0: y - 1, y1: y + 2.2, thin: true });
    all.forEach(([id, title, price], i) => {
      const a = (i / n) * TAU, hat = CS.mesh(CS.merge(CS.HATS[id]()), W.mat); hat.scale.setScalar(0.62); hat.position.set(Math.cos(a) * R, 1.62, -Math.sin(a) * R); hat.rotation.y = a + Math.PI / 2; g.add(hat); const won = typeof price === 'string';
      W.uses.push({ x: x + Math.cos(a) * (R + 1), y, z: z - Math.sin(a) * (R + 1), r: 1.25, top: 3.5, verb: 'Hat', ready: () => true,
        label: () => (G.hat === id ? 'Take off the ' + title.toLowerCase() : G.hats.has(id) ? 'Wear the ' + title.toLowerCase() : won ? title + (price === 'goal' ? ': score three goals' : price === 'all' ? ': find all ' + G.outOf() + ' aligners' : ': beat the boss in ' + (CS.worldOf(price) || {}).name) : title + ', ' + price + ' mints'),
        act() {
          if (G.hat === id) return G.wear(null); if (G.hats.has(id)) return G.wear(id);
          if (won) { G.sfx('no'); return; } if (!G.spend(price)) { G.sfx('no'); G.toast('That costs ' + price + ' mints. You have ' + G.purse + '.'); return; } G.hats.add(id); G.sfx('buy'); G.wear(id); G.save();
        } });
      W.parts.push((dt, t) => { hat.position.y = 1.64 + (G.near && G.near.hat === id ? 0.16 : 0); hat.visible = G.hat !== id; });
      W.uses[W.uses.length - 1].hat = id;
    });
  };
})();
