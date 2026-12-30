/* What makes the town dangerous: three hearts, guards round the aligners, and a second one of every enemy that walks.
   How dangerous it all is comes down to the numbers in CS.HARD. The enemies themselves are in foes.js. */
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

  };

})();
