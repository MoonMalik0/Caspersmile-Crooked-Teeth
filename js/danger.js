/* What makes the town and the worlds dangerous: three hearts, guards round the aligners, a second one of every enemy that walks,
   and the nine stands that open the levels. How dangerous it all is comes down to the numbers in CS.HARD.
   The enemies themselves are in foes.js and the boss fights in boss.js. Both use these numbers too. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, damp, lerp, ease } = CS;
  const P = CS.paint;

  CS.HARD = {
    hearts: 3,            // in the town and the worlds
    heal: 3,              // enemies to pop for one heart
    cost: 10,             // mints that go when the hearts run out
    pace: 1.2,            // everything an enemy does is this much faster than its world file says
    see: 1.3,             // and it notices you from this much further off
    back: 0.55,           // how soon a popped enemy returns, as a share of the time in its file
    boss: 4,              // hearts in a boss fight
    hits: 1,              // hits a boss takes on top of the number in its file
    rage: [1.08, 0.1],    // how much faster a boss moves, and how much faster still after every hit
    time: 0.86            // the share of the time you get for races and lamps
  };

  /* ---------- three hearts ----------
     A knock or a fall costs one. Popping enemies wins them back, and so does finding an aligner. When they are gone you start again from the way in. */
  CS.makeHearts = function (G) {
    const M = CS.HARD.hearts, H = { n: M, max: M }, bits = []; let pops = 0;
    const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.32, -0.24, -0.6, -0.02, -0.6, 0.22); s.bezierCurveTo(-0.6, 0.44, -0.42, 0.56, -0.27, 0.56); s.bezierCurveTo(-0.14, 0.56, -0.04, 0.48, 0, 0.36); s.bezierCurveTo(0.04, 0.48, 0.14, 0.56, 0.27, 0.56); s.bezierCurveTo(0.42, 0.56, 0.6, 0.44, 0.6, 0.22); s.bezierCurveTo(0.6, -0.02, 0.32, -0.24, 0, -0.5);
    const geo = CS.tone(new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.11, bevelSegments: 5, curveSegments: 14 }).center(), '#E23A58', '#FF8F9B', 0.3), mat = CS.mat({ vertexColors: true });
    const show = how => G.ui.life(H.n, M, how);
    const out = () => {
      if (G.busy()) return; const W = G.here, at = W.spawn || Object.assign({ yaw: Math.PI }, G.start), n = G.lose(CS.HARD.cost); G.sfx('lose'); G.task(null);
      G.fade(() => {
        if (G.player.held) G.player.held.home(); (W.carries || []).forEach(c => { if (c.state === 'home') c.home(); }); (W.fights || []).forEach(f => f.reset()); W.foes.clear(); W.foes.rest(); G.player.place(at.x, at.z, at.yaw, at.y); G.cam.behind(at.yaw); G.cam.now = 10; H.full(true);
        G.toast('Out of hearts, so back to the start.' + (n ? ' That took ' + n + ' mints.' : ''));
      });
    };
    H.lose = () => { if (G.state !== 'play' || G.busy()) return; H.n--; pops = 0; show('lost'); if (H.n <= 0) out(); else G.tip('hearts', 'That was a heart. Pop ' + CS.HARD.heal + ' enemies to win one back.'); };
    /* in a boss fight it is one of those hearts that comes back */
    H.heal = () => { const B = G.boss; if (B) { if (B.hearts < CS.HARD.boss) { B.hearts++; G.ui.boss(B); G.sfx('home', B.hearts); } return; } if (H.n >= M) return; H.n++; show('got'); G.sfx('home', H.n); };
    H.full = quiet => { const was = H.n; H.n = M; pops = 0; show(quiet || was === M ? '' : 'got'); }; show('');
    H.popped = f => { const B = G.boss, n = bits.length; if ((B ? B.hearts + n >= CS.HARD.boss : H.n + n >= M) || ++pops < CS.HARD.heal) return; pops = 0; const m = new THREE.Mesh(geo, mat), root = G.here.root; m.castShadow = true; root.add(m); bits.push({ m, root, t: 0, x: f.x, y: f.y + f.lift + 0.8, z: f.z }); };
    /* it hangs in the air for a moment, then flies to you */
    H.update = dt => { for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i], p = G.player.pos, up = ease.out(clamp((b.t += dt) / 0.45)), k = clamp((b.t - 0.7) / 0.5), e = k * k; b.m.position.set(lerp(b.x, p.x, e), lerp(b.y + up * 1.2, p.y + 1, e), lerp(b.z, p.z, e)); b.m.rotation.y = b.t * 5; b.m.scale.setScalar((0.15 + up * 0.95) * (1 - e * 0.55)); if (k >= 1 || b.root !== G.here.root) { b.root.remove(b.m); bits.splice(i, 1); H.heal(); } } };
    return H;
  };

  /* up to n places on level ground round (x, z), between a and b metres off. y: how high that ground is. p: somebody to keep clear of */
  const round = (W, x, y, z, a, b, n, turn, p) => {
    /* nothing in the way between that place and the middle, and no gap in the floor */
    const near = (px, g, pz) => { const d = Math.hypot(px - x, pz - z); for (let s = 2; s < d; s += 0.6) { const k = s / d, qx = lerp(x, px, k), qz = lerp(z, pz, k), f = CS.col.floor(qx, qz, g + 0.9).y; if (Math.abs(f - g) > 1 || CS.col.solid(qx, f + 0.8, qz)) return false; } return true; }, out = [];
    /* and room to stand: not on a sugar lump or the rim of something */
    const wide = (px, g, pz) => [0, 1, 2, 3, 4, 5].every(k => Math.abs(CS.col.floor(px + Math.cos(k * 1.05) * 1.2, pz + Math.sin(k * 1.05) * 1.2, g + 0.9).y - g) < 0.95);
    for (let i = 0; i < 30 && out.length < n; i++) {
      const k = turn + i * 2.4, d = lerp(a, b, (i * 0.37) % 1), px = x + Math.cos(k) * d, pz = z + Math.sin(k) * d, g = CS.col.floor(px, pz, y + 0.9).y;
      if (Math.abs(g - y) > 0.7 || g < W.sea + 0.2 || CS.col.solid(px, g + 0.7, pz) || CS.col.solid(px, g + 1.4, pz) || out.some(q => Math.hypot(q.x - px, q.z - pz) < 1.8) || (p && Math.hypot(p.x - px, p.z - pz) < 3.4) || !near(px, g, pz) || !wide(px, g, pz)) continue;
      out.push({ x: px, y: g, z: pz });
    }
    return out;
  };

  /* sugar bugs come in the colours of the place */
  const BUGS = { town: ['#F0528E', '#FFC3DC'], candy: ['#B14CE8', '#EBC2FF'], breakfast: ['#CF4C63', '#FFD3B8'], dream: ['#4C3F9E', '#B9AEF2'], bath: ['#2F7FE0', '#BFE3FF'] };
  /* the stands: [level, x, z, how wide the fight round it is]. The one in the town is open from the start */
  CS.STAND_IN = ['on the square', 'in Sticky Valley', 'in Sticky Valley', 'on The Breakfast Table', 'on The Breakfast Table', 'in Dreamland', 'in Dreamland', 'in The Waterworks', 'in The Waterworks'];
  const STANDS = { town: [[0, 5.8, 57.6]], candy: [[1, -10, 22, 6.6], [2, 4, -22, 6.2]], breakfast: [[3, -12, 22, 6.6], [4, 10, -12, 6.6]], dream: [[5, 0, 25, 6.2], [6, -30, -12, 5.8]], bath: [[7, -20, -6, 5.4], [8, -46, -33, 5.8]] };

  /* packs of sugar bugs on open ground, where a world would be too quiet otherwise: [x, z, how many] */
  const PACKS = { breakfast: [[0, 32, 2], [26, 46, 2], [25, 2, 2], [-33, 12, 3], [-16, -15, 2], [6, -25, 3], [-54, -21, 2]], dream: [[-10, 10, 3], [-43, -39, 3]] };

  CS.harden = function (W, G) {
    const F = W.foes, [a, b] = BUGS[W.id], first = F.list.slice(), like = first.find(f => f.o.geo && f.ai === 'hop');
    const bug = { geo: CS.bugGeo(a, b), ai: 'chase', r: 0.75, h: 1.05, speed: 5.2, see: 9, color: b, mints: 1 }, hop = Object.assign({}, like ? like.o : bug); for (const k of ['x', 'y', 'z', 'area', 'yaw', 'back']) delete hop[k];
    const big = { size: 1.6, hp: 3, mints: 4, shock: 6.5, slam: true };

    /* a second one of everything that walks, on the far side of its patch */
    for (const f of first) {
      if (!f.o.geo || !['chase', 'hop', 'charge'].includes(f.ai) || f.area.r < 4.4) continue;
      const s = round(W, f.area.x, f.home.y, f.area.z, f.area.r * 0.35, f.area.r * 0.75, 1, Math.atan2(f.area.z - f.home.z, f.area.x - f.home.x))[0]; if (s) F.add(Object.assign({}, f.o, s, { area: f.area, from: 'second', level: 2.4 }));
    }

    for (const [x, z, n] of PACKS[W.id] || []) round(W, x, CS.col.floor(x, z, CS.heightAt(x, z) + 1).y, z, 0.8, 3.4, n, x).forEach(s => F.add(Object.assign({}, bug, s, { area: { x, z, r: 7 }, from: 'pack', level: 1.8, back: 45 })));

    /* Guards. An aligner on open ground stays in its bubble until they have all gone. The more you have found, the more of them there are,
       but only one waits at the top of a climb, because the climb was hard enough, and it doesn't throw you off.
       guard: 1 in K.item sets a limit, guard: false means none. They only turn up when you come near, because some aligners aren't there from the start. Nobody waits where you begin */
    const start = W.spawn || G.start, post = q => {
      const p = q.d.pos(), fl = CS.col.floor(p.x, p.z, p.y + 0.3).y; if (q.d.guard === false || p.y - fl > 3.6 || Math.hypot(p.x - start.x, p.z - start.z) < 13) return [];
      const got = G.found(), low = CS.heightAt(p.x, p.z), high = fl - Math.max(low, W.sea) > 6, n = Math.min(q.d.guard || 9, high ? 1 : 2 + (got >= 7 ? 1 : 0) + (got >= 20 ? 1 : 0)), min = Math.min(n, 2); let at = round(W, p.x, fl, p.z, 2.4, 4.6, n, q.id), r = 7;
      if (at.length < min && fl - low < 3.6 && low > W.sea + 0.2) { at = round(W, p.x, low, p.z, 4.6, 7, n, q.id); r = 9; }
      if (at.length < min) return [];
      return at.map((s, i) => F.add(Object.assign({}, i || n < 2 ? bug : hop, n < 2 ? { push: 3.4 } : i || got < 4 ? {} : big, s, { area: { x: p.x, z: p.z, r }, from: 'guard', level: 1.4, see: 8, seeY: 3.4, back: 0, s: 0, grace: 0.5, when: () => W.items.inTime(q) })));
    };
    const list = W.items.list; list.forEach(q => { q.held = () => { if (!q.guards) return false; const p = q.d.pos(); return q.guards.some(f => f.gone <= 0 && Math.hypot(f.x - p.x, f.z - p.z) < 14 && Math.abs(f.y - p.y) < 8); }; });
    W.look = (x, z) => { for (const q of list) { if (q.found || q.guards || !W.items.ready(q)) continue; const at = q.d.pos(); if (at && Math.hypot(at.x - x, at.z - z) < 44) q.guards = post(q); } }; W.parts.push(() => W.look(G.player.pos.x, G.player.pos.z));
    /* when the hearts have run out, everyone is back in place */
    const rest = F.rest; F.rest = () => { rest(); list.forEach(q => { if (!q.found && q.guards) q.guards.forEach(f => { if (f.gone > 0) f.gone = 2; }); }); };

    /* the fight round a stand: more of them in the later worlds */
    const crowd = (i, x, y, z, r) => { const n = 3 + Math.floor(i / 2), at = round(W, x, y, z, r * 0.5, r * 0.78, n, i, G.player.pos); return at.map((s, k) => Object.assign({}, k % 2 || k === 0 ? hop : bug, k === 0 && i > 1 ? big : {}, s)); };
    for (const [i, x, z, r] of STANDS[W.id] || []) CS.levelStand(W, G, { i, x, z, r, crowd });
  };

  /* ---------- a stand with a product on it, which opens that product's level ----------
     It is under a bubble until you have taken on a crowd and beaten them all. o: { i: which level, from 0, x, z, r, crowd(i, x, y, z, r) } */
  CS.levelStand = function (W, G, o) {
    const { i, x, z } = o, K = W.K, X = G.shop, y = CS.col.floor(x, z, CS.heightAt(x, z) + 1).y, root = new THREE.Group(), [vy, vp] = CS.GOOD_VIEW[i], hold = new THREE.Group(), good = CS.makeGood(i), D = CS.LEVELS[i], st = { open: !o.r, pop: 0, k: 0 }; root.position.set(x, y, z); W.root.add(root);
    root.add(CS.mesh(CS.merge([P(CS.spin([[1.62, -0.4], [1.62, 0.1], [1.5, 0.24], [1.2, 0.3], [1.06, 0.46], [1.06, 1.06], [1.2, 1.2], [1.26, 1.3], [1.16, 1.4], [0.02, 1.4]], 44), '#FFFFFF')]), W.mat));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.085, 1.085, 0.56, 48, 1, true).translate(0, 0.76, 0), new THREE.MeshLambertMaterial({ color: '#0092FF', emissive: '#0092FF', emissiveIntensity: 0.15 })); root.add(band);
    /* its name goes round the stand three times, so it can be read from any side */
    { const t = CS.words('Level ' + (i + 1), { size: 96, weight: 800, color: '#FFFFFF' }), w = (t.w / t.h) * 0.52, g = new THREE.CylinderGeometry(1.095, 1.095, 0.52, 16, 1, true, -w / 2.19, w / 1.095).translate(0, 0.76, 0), m = new THREE.MeshBasicMaterial({ map: t.map, transparent: true, depthWrite: false }); for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(g, m); l.rotation.y = (k / 3) * CS.TAU; l.renderOrder = 3; root.add(l); } }
    hold.position.y = 3.02; hold.rotation.x = vp * 0.7; hold.scale.setScalar(1.32); good.rotation.y = vy; hold.add(good); root.add(hold);
    const skin = new THREE.Mesh(new THREE.IcosahedronGeometry(1.76, 5), CS.glass({ color: '#38A9FF', mid: 0.12, edge: 0.95, pow: 2, film: 0.3, wob: 0.03, soft: 0.4 })); skin.position.y = 3.02; skin.renderOrder = 8; root.add(skin);
    K.hard({ type: 'cyl', x, z, r: 1.4, y0: y - 1, y1: y + 4.6, thin: true });
    const burst = () => { G.sfx('pop'); G.pulse(x, y, z, 0.7); if (G.fx.spray) G.fx.spray({ x, y: y + 3, z, n: 24, life: 0.7, shape: 'bubble', size: [0.3, 0.12], v: [0, 0.8, 0], fan: 1.4, r: 1.3, out: 2.6, tall: 0.6, up: -4, wob: 0.2, color: ['#FFFFFF', '#A9DEFF'], a: 0.9, soft: 0.2, spin: 0, fade: [0.02, 0.6] }); };
    if (o.r) {
      const go = K.once('level' + (i + 1), now => { st.open = true; X.unlock(i); if (now) { amb.finish(); st.k = 1; } else { burst(); G.toast('Level ' + (i + 1) + ' is open: ' + D.name + '. Win it to take this back to the shop.'); } });
      const amb = K.ambush({ x, z, y, r: o.r, ask: true, text: 'Pop them all and level ' + (i + 1) + ' is yours.', done: () => K.flag('level' + (i + 1)), win: go, foes: () => o.crowd(i, x, y, z, o.r) }); st.fight = amb;
    }
    if (o.r) W.uses.push({ x, y, z, r: 3.4, top: 5.4, verb: 'Fight', ready: () => !st.open && st.fight.state === 'wait' && !G.boss, label: () => 'Fight for level ' + (i + 1), act: () => st.fight.start() });
    W.uses.push({ x, y, z, r: 3.4, top: 5.4, verb: 'Play', ready: () => st.open && !G.boss, label: () => (X.runs.clear.includes(i) ? 'Play level ' + (i + 1) + ' again' : 'Play level ' + (i + 1) + ', ' + D.name), act: () => X.play(i) });
    K.part((dt, t) => {
      const p = G.player.pos, d = Math.hypot(p.x - x, p.z - z); hold.visible = (d < 60 || !!G.view) && G.state !== 'prize'; if (!hold.visible) { skin.visible = false; return; } st.k = damp(st.k, st.open ? 1 : 0, 12, dt); skin.visible = st.k < 0.97; skin.scale.setScalar(1 + st.k * 0.22); skin.material.uniforms.uA.value = 1 - st.k;
      good.rotation.y = vy + (G.calm ? 0 : t * 0.55); hold.position.y = 3.02 + Math.sin(t * 1.5 + i) * 0.07; const won = X.back.has(CS.SHOP.products[i].handle); if (won !== st.won) { st.won = won; band.material.color.set(won ? '#1BB99C' : '#0092FF'); band.material.emissive.set(won ? '#1BB99C' : '#0092FF'); }
    });
    (W.stands = W.stands || []).push({ i, x, z, y, st, won: () => X.back.has(CS.SHOP.products[i].handle) }); return st;
  };
})();
