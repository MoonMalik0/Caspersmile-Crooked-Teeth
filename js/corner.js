/* The shop on the square. The sweets have run off with its nine products, and each one you get back lights its window again.
   There are two ways to get a product back: clear its level (arcade.js), or do its part of the story (QUEST below). Either way it is handed over in the
   game itself, over your head, with its discount code beside it. The products are 3D models from goods.js, and their names and codes are in codes.js. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, damp, ease, TAU } = CS;
  const P = CS.paint, S = CS.SHOP, N = S.products.length, $ = id => document.getElementById(id);
  const BLUE = CS.brand.blue, NAVY = CS.brand.navy, WHITE = '#FFFFFF', MINT = '#5FEBD0';
  const short = p => p.short || p.name, code = p => String(p.code || '').trim();
  /* the codes only count as real once codes.js says so. Until then the game calls them samples and links to the plain product pages */
  const terms = p => String(p.note || '').replace(/(\d{1,2}) ([A-Z][a-z]+) (\d{4})/g, '$1\u00A0$2\u00A0$3');   // a date never breaks over two lines
  const live = () => CS.SHOP.live === true, whose = () => (live() ? 'Your discount code' : 'Sample code, not live yet'), use = () => (live() ? 'Use it in the shop' : 'See it in the shop');

  /* where it stands: [x, z, how far trees keep away] */
  CS.SHOP_AT = [17.8, 51.9, 6];

  /* the story's way to each product, in the same order as the products: [what to do, the test for it, what the popup says when it is done] */
  const all = id => G => ((G.books[id] || {}).found || []).length >= CS.worldOf(id).keys.length, beat = id => G => !!(G.books[id] || {}).piece;
  const QUEST = [
    ['find three aligners in the town', G => G.count() >= 3, 'Three aligners found.'],
    ['find all seven aligners in Sticky Valley', all('candy'), 'Sticky Valley is straight again.'], ['beat The Big Jawbreaker', beat('candy'), 'The Big Jawbreaker is beaten.'],
    ['find all seven aligners on The Breakfast Table', all('breakfast'), 'The Breakfast Table is straight again.'], ['beat The Grumpy Teapot', beat('breakfast'), 'The Grumpy Teapot is beaten.'],
    ['find all seven aligners in Dreamland', all('dream'), 'Dreamland is straight again.'], ['beat The Big Alarm', beat('dream'), 'The Big Alarm is beaten.'],
    ['find all seven aligners in The Waterworks', all('bath'), 'The Waterworks are straight again.'], ['beat The Big Clog', beat('bath'), 'The Big Clog is beaten.']
  ];

  /* the Caspersmile logo, drawn from the brand's own paths. 214 x 34 units */
  function logo(px, color) {
    const k = px / 214, c = CS.canvas(px, Math.ceil(34 * k)), g = c.getContext('2d'), b = CS.brand; g.scale(k, k); g.fillStyle = color;
    g.fill(new Path2D(b.ghostBody + b.ghostSmile)); b.word.forEach(d => g.fill(new Path2D(d))); return CS.texture(c);
  }

  CS.makeShop = function (W, G) {
    const X = (G.shop = { back: new Set(), quest: QUEST });
    const has = (X.has = i => X.back.has(S.products[i].handle));
    X.count = () => S.products.reduce((n, p) => n + (X.back.has(p.handle) ? 1 : 0), 0);
    /* never promises more codes than there are */
    const promise = () => (S.products.every(code) ? ', and get a discount code for every one.' : S.products.some(code) ? '. Some of them come with a discount code.' : '.');

    /* ---------- the building: the smallest tooth on the island ---------- */
    const [x, z] = CS.SHOP_AT, y = Math.min(CS.heightAt(x - 1.4, z), CS.heightAt(x - 1, z - 2), CS.heightAt(x - 1, z + 2)), yaw = Math.atan2(-x, 50 - z), T = CS.SHAPES.M, BW = 5.5, BD = 3, BH = 7;
    const root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = yaw; W.root.add(root); const tilt = new THREE.Group(); root.add(tilt);
    const front = BD / 2 + 0.02, PANE = 1.24, STEP = 1.38, y0 = 1.96, parts = [];
    parts.push(P(CS.toothGeo(T, BW, BD, BH, { around: 72, wall: 12, y0: -1 }), (px, py) => CS.mix('#D6E4FA', WHITE, smooth(0, 4.4, py))));
    /* what it stands on, the window frame, the counter, the board for the name */
    parts.push(P(CS.roundBox(BW + 0.9, 3.2, BD + 0.9, 0.3).translate(0, -1.33, 0), (px, py) => CS.mix('#E2657B', '#FFA6AC', smooth(-1.4, 0.25, py))));
    parts.push(P(CS.roundBox(4.5, 4.5, 0.42, 0.2).translate(0, y0 + STEP, front), NAVY));
    parts.push(CS.tone(CS.roundBox(4.7, 0.95, 0.5, 0.14).translate(0, 0.66, front + 0.05), '#0078DE', BLUE), P(CS.roundBox(5, 0.17, 1.05, 0.08).translate(0, 1.13, front + 0.28), WHITE));
    parts.push(P(CS.roundBox(4.8, 1.02, 0.4, 0.2).translate(0, 6.36, front + 0.02), BLUE));
    /* a striped awning over the window */
    const stripes = 11, aw = 4.9; for (let q = 0; q < stripes; q++) {
      const c = q % 2 ? WHITE : BLUE, ax = -aw / 2 + (aw * (q + 0.5)) / stripes, w = aw / stripes, out = 0.98, a = 0.36;
      parts.push(P(CS.put(new THREE.BoxGeometry(w, 0.09, out), ax, 5.52, front + 0.6, a), c), P(new THREE.CylinderGeometry(w / 2, w / 2, 0.09, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2).translate(ax, 5.52 - Math.sin(a) * out * 0.5, front + 0.6 + Math.cos(a) * out * 0.5 - 0.03), c));
    }
    tilt.add(CS.mesh(CS.merge(parts), W.mat));
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 4 * 34 / 214), new THREE.MeshBasicMaterial({ map: logo(1024, WHITE), transparent: true, depthWrite: false })); m.position.set(0, 6.36, front + 0.235); m.renderOrder = 2; tilt.add(m); }

    /* nine places in the window. What is missing is only a dark shape, and once it is back it stands there in full colour, with a light behind it */
    const rim = CS.roundBox(PANE + 0.09, PANE + 0.09, 0.1, 0.045), sheet = new THREE.PlaneGeometry(PANE, PANE), dim = CS.color('#1D2A66').clone(), lit = CS.color('#5DB4FF').clone(), off = CS.color('#26336F').clone(), on = CS.color(MINT).clone(), dark = new THREE.MeshLambertMaterial({ color: '#4A5AA6' });
    const panes = S.products.map((p, i) => {
      const px = (i % 3 - 1) * STEP, py = y0 + (2 - Math.floor(i / 3)) * STEP, [vy, vp] = CS.GOOD_VIEW[i], hold = new THREE.Group(), good = CS.makeGood(i), shape = CS.makeGood(i); shape.traverse(o => { if (o.isMesh) { if (o.renderOrder > 0) o.visible = false; o.material = dark; } }); for (const g of [good, shape]) g.traverse(o => { o.castShadow = false; o.receiveShadow = false; });
      const f = new THREE.Mesh(rim, new THREE.MeshLambertMaterial({ color: off.clone() })), m = new THREE.Mesh(sheet, new THREE.MeshBasicMaterial({ color: dim.clone() }));
      f.position.set(px, py, front + 0.2); m.position.set(px, py, front + 0.256); hold.position.set(px, py, front + 0.5); hold.rotation.x = vp * 0.8; hold.scale.setScalar(PANE * 0.5); good.rotation.y = shape.rotation.y = vy; good.visible = false; hold.add(good, shape); tilt.add(f, m, hold); return { f, m, hold, good, shape, yaw: vy, k: 0, t: 9, on: false };
    });
    CS.col.add({ type: 'box', x, z, hx: BW / 2 - 0.1, hz: BD / 2 + 0.2, yaw, y0: y - 1.5, y1: y + BH });
    const at = d => ({ x: x + Math.sin(yaw) * d, z: z + Math.cos(yaw) * d }), door = at(BD / 2 + 1.7); X.door = Object.assign({ y: CS.heightAt(door.x, door.z), yaw }, door); X.root = root;
    W.uses.push({ x: door.x, y: X.door.y, z: door.z, r: 2.6, top: 3.1, verb: 'Look', ready: () => true, label: () => 'Look in the window', act: () => X.open() });

    /* it leans as much as it has lost, like everything else in this town */
    let lean = 1, from = 1, swing = 9; const goal = () => 1 - X.count() / N, pose = k => { tilt.rotation.z = -k * 0.075; tilt.rotation.x = -k * 0.03; }; pose(1);
    W.parts.push(dt => {
      const near = Math.hypot(G.player.pos.x - x, G.player.pos.z - z); for (const w of panes) w.hold.visible = near < 44 || !!G.view; if (near < 70) {
        for (const w of panes) {
          w.t += dt; const want = w.on ? 1 : 0;
          /* the light flickers before it stays on */
          w.k = w.on && w.t < 0.75 ? (Math.sin(w.t * 46) + Math.sin(w.t * 31) > 0.1 ? 0.85 : 0.1) : damp(w.k, want, 8, dt);
          w.m.material.color.copy(dim).lerp(lit, w.k).multiplyScalar(lerp(1, lerp(0.55, 0.94, w.k), G.night)); w.f.material.color.copy(off).lerp(on, w.k); w.f.material.emissive.copy(on).multiplyScalar(w.k * lerp(0.12, 0.7, G.night)); w.good.visible = w.k > 0.5; w.shape.visible = !w.good.visible; w.good.rotation.y = w.yaw + (G.calm ? 0 : Math.sin(G.clock * 0.7 + w.f.position.x * 2 + w.f.position.y) * 0.4 * w.k);
        }
        if (swing < 1) { swing = Math.min(1, swing + dt / 0.9); lean = lerp(from, goal(), ease.settle(swing)); pose(lean); if (swing >= 1) G.sfx('click', Math.min(12, 2 + X.count())); }
        if (near < 13 && X.count() < N) G.tip('shop', 'The sweets have run off with everything in the shop. Look in the window to see how to get it back.');
      }
    });
    const settle = now => { panes.forEach((w, i) => { const was = w.on; w.on = has(i); if (now) { w.k = w.on ? 1 : 0; w.t = 9; } else if (w.on && !was) w.t = 0; }); from = lean; swing = now ? 9 : 0; if (now) { lean = goal(); pose(lean); } };

    /* ---------- what has been brought back ---------- */
    let wait = 0; const queue = [];
    X.pack = () => ({ back: [...X.back], levels: X.runs, cards: [...queue] });       // cards: won, but the card for it has not been seen yet
    X.runs = { clear: [], best: {}, open: [] };             // the levels: which ones are cleared, the best score on each, and the ones a stand has opened
    let known = false;                                      // the save already knew about the shop
    X.tidy = s => {
      const old = !(s && typeof s === 'object'); if (old) s = {}; const obj = v => (v && typeof v === 'object' ? v : null);
      /* a save from when all nine levels were mazes: only the first one still is */
      let m = obj(s.levels); if (!m) { const z = obj(s.maze) || {}, b = obj(z.best) || {}; m = { clear: Array.isArray(z.clear) ? z.clear.filter(i => i === 0) : [], best: { 0: b[0] } }; } const ok = i => Number.isInteger(i) && i >= 0 && i < N, best = {};
      if (obj(m.best)) for (let i = 0; i < N; i++) if (Number.isInteger(m.best[i]) && m.best[i] > 0) best[i] = m.best[i];
      const list = v => (Array.isArray(v) ? [...new Set(v)].filter(ok) : []);
      return { known: !old, back: Array.isArray(s.back) ? s.back.filter(h => S.products.some(p => p.handle === h)) : [], levels: { clear: list(m.clear), best, open: list(m.open) }, cards: list(s.cards) };
    };
    X.restore = s => { s.back.forEach(h => X.back.add(h)); X.runs = s.levels; known = s.known; queue.push(...s.cards.filter(has)); };
    /* after a save has been put back: whatever its story had already earned is back in the window. Somebody who closed the game at that very moment still gets the card.
       For a save from before there was a shop it returns how many there were, for one message instead of a pile of cards */
    X.settle = () => { let n = 0; QUEST.forEach((q, i) => { if (!has(i) && q[1](G)) { X.back.add(S.products[i].handle); if (known) queue.push(i); else n++; } }); settle(true); return n; };
    /* puts product i back. Returns true the first time */
    X.bring = i => { if (has(i)) return false; X.back.add(S.products[i].handle); settle(false); return true; };
    /* levels open one after the other. A product that came back through the story opens the level after it too, and beating the crowd round a stand opens the level on it (danger.js) */
    X.levelOpen = i => i === 0 || X.runs.clear.includes(i) || X.runs.clear.includes(i - 1) || has(i - 1) || X.runs.open.includes(i);
    X.unlock = i => { if (!X.runs.open.includes(i)) X.runs.open.push(i); };
    X.next = () => { for (let i = 0; i < N; i++) if (!X.runs.clear.includes(i) && X.levelOpen(i)) return i; return 0; };
    let calm = 0;
    X.update = dt => {
      if ((wait -= dt) < 0) { wait = 0.4; QUEST.forEach((q, i) => { if (!has(i) && q[1](G) && X.bring(i)) { queue.push(i); G.save(); } }); }
      /* what the story has won waits for a quiet moment on solid ground */
      const P = G.player; calm = queue.length && !G.boss && P.grounded && P.sink <= 0 && !P.held && !P.zip ? calm + dt : 0;
      if (calm > 1.3) { calm = 0; const i = queue.shift(); X.prize(i, { line: QUEST[i][2] }); G.save(); }
    };
    X.busy = () => queue.length > 0 || !!up;

    /* ---------- the panels ---------- */
    const link = (p, won) => !p.handle ? S.page : won && code(p) && live() ? S.home + '/discount/' + encodeURIComponent(code(p)) + '?redirect=' + encodeURIComponent('/products/' + p.handle) : S.home + '/products/' + p.handle;
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    /* the name, words and code of one product, and its model if there is room kept for one. The panel and the popup are both made from this */
    function sheetOf(box, bare) {
      const pic = el('div', 'pic'), name = el('h3', 'name'), line = el('p', 'line'), how = el('p', 'how'), cb = el('div', 'code'), k = el('p', 'k', whose()), b = el('b'), copy = el('button', '', 'Copy'), note = el('p', 'n'), row = el('div', 'row'), text = el('div', 'text');
      copy.type = 'button'; cb.append(k, b, copy, note); text.append(name, line, how, cb, row); if (!bare) box.append(pic); box.append(text);
      let t = 0; copy.addEventListener('click', () => { G.sfx('ui'); copyText(b.textContent, ok => { copy.textContent = ok ? 'Copied' : 'Press and hold the code to copy it'; clearTimeout(t); t = setTimeout(() => { copy.textContent = 'Copy'; }, 2200); }); });
      return {
        box, row, pic, set(p, o) {
          const c = o.back ? code(p) : ''; pic.hidden = !p.handle;
          name.textContent = p.name; line.textContent = o.line === undefined ? p.line || '' : o.line; line.hidden = !line.textContent; how.textContent = o.how || ''; how.hidden = !o.how;
          cb.hidden = !c; box.classList.toggle('coded', !!c); b.textContent = c; b.className = c.length > 11 ? 'long' : ''; note.textContent = terms(p); note.hidden = !p.note; copy.textContent = 'Copy'; row.replaceChildren(...o.buttons);
        }
      };
    }
    function copyText(t, done) {
      const old = () => { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* not allowed */ } a.remove(); done(ok); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => done(true), old); else old();
    }
    const button = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', () => { G.sfx('ui'); fn(); }); return b; };
    const anchor = (text, cls, href) => { const a = el('a', cls, text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };

    const list = $('stock'), one = sheetOf($('one')), pop = $('prize'), won = sheetOf(pop, true); let picked = 0, rows = [];
    /* finishing the whole game has a line of its own, but only when it has a code */
    const extra = { name: 'For finishing the game', handle: '', get code() { return S.finish.code; }, get note() { return S.finish.note; } }, items = S.products.concat(code(S.finish) ? [extra] : []);
    const isBack = i => (i < N ? has(i) : !!G.ended);
    rows = items.map((p, i) => {
      const li = el('li'), b = el('button'), im = p.handle ? el('span', 'thumb') : el('span', 'none', '40'), t = el('span', 't'), n = el('b', '', short(p)), s = el('i'); b.type = 'button';
      t.append(n, s); b.append(im, t); b.addEventListener('click', () => { G.sfx('ui'); pick(i); }); li.append(b); list.append(li); return { b, im, s };
    });
    const status = i => (i >= N ? (G.ended ? 'Yours' : 'Not yet') : has(i) ? 'Back in the window' : 'Level ' + (i + 1) + (X.levelOpen(i) ? ', ' + CS.LEVELS[i].name : ', locked'));
    function pick(i) {
      picked = i; const p = items[i], back = isBack(i), got = back && code(p), D = CS.LEVELS[i];
      rows.forEach((r, k) => { r.b.setAttribute('aria-current', String(k === i)); r.b.classList.toggle('back', isBack(k)); r.s.textContent = status(k); if (k < N) G.show.put(r.im, k, { tile: CS.TILE, round: 12, clip: list, dim: isBack(k) ? 0 : 0.62 }); });
      if (i < N) G.show.put(one.pic, i, { tile: CS.TILE, round: 20, big: true, clip: one.box, dim: back ? 0 : 0.36 }); else G.show.drop(one.pic);
      /* a level that is still locked offers the one to play first, unless its product is back already */
      const n = i < N ? (X.levelOpen(i) ? i : back ? -1 : X.next()) : -1, go = n < 0 ? null : button('Play level ' + (n + 1) + (X.runs.clear.includes(n) ? ' again' : ''), got ? 'plain' : 'big', () => X.play(n)), to = anchor(got ? use() : 'See it in the shop', got || !go ? 'big' : 'plain', link(p, back));
      one.set(p, { back, buttons: !go ? [to] : got ? [to, go] : [go, to], how: back ? '' : i >= N ? 'Find all ' + G.outOf() + ' aligners and win the four pieces of the big retainer.' : 'Level ' + (i + 1) + ' is ' + D.name + (X.levelOpen(i) ? '. ' + D.tip : '. It opens after level ' + i + ', or when you beat the crowd round its stand ' + CS.STAND_IN[i] + '.') + ' Clear it to get this back, or ' + QUEST[i][0] + '.' + (code(p) ? ' You get a discount code for it.' : '') });
      const r = rows[i].b, a = r.offsetLeft - list.clientWidth / 2 + r.offsetWidth / 2; if (list.scrollWidth > list.clientWidth + 4) list.scrollTo({ left: a, behavior: G.calm ? 'auto' : 'smooth' });
    }
    X.open = i => {
      const n = X.count();
      $('corner-s').textContent = n === N ? 'All nine products are back in the window.' : (n ? n + ' of ' + N + (n === 1 ? ' products is' : ' products are') + ' back in the window. ' : 'The sweets have run off with all nine products. '); if (n < N) $('corner-s').append(el('span', '', (n ? 'Clear a level to win each of the others back' : 'Clear a level to win each one back') + promise()));
      G.showPanel('corner'); G.show.on($('corner'), NAVY); pick(i === undefined ? Math.min(X.next(), N - 1) : i); list.scrollTop = 0; rows[picked].b.scrollIntoView({ block: 'nearest' }); rows[picked].b.focus({ preventScroll: true });
    };
    /* the panel has closed: its models go as well */
    X.shut = () => { rows.forEach(r => G.show.drop(r.im)); G.show.drop(one.pic); G.show.on(null); };
    X.play = i => { G.hidePanel(); if (document.activeElement) document.activeElement.blur(); G.arcade.start(i); };
    /* ---------- the popup for a product that has just come back ----------
       It opens in the game itself: the world goes on, you hold the product over your head, and its code is beside you.
       o: { line: what happened, again: you had it already, level: it was won in a level } */
    let up = null; const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: CS.color('#6FC4FF').clone(), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    function glowMap() { const c = CS.canvas(128, 128), g = c.getContext('2d'), a = g.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, 'rgba(255,255,255,.75)'); a.addColorStop(0.4, 'rgba(255,255,255,.3)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); return CS.texture(c); }
    /* by day it is a patch of blue instead, because most of the products are white */
    const patch = (() => { const c = CS.canvas(128, 128), g = c.getContext('2d'), a = g.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, 'rgba(255,255,255,.96)'); a.addColorStop(0.5, 'rgba(255,255,255,.86)'); a.addColorStop(0.72, 'rgba(255,255,255,.4)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); return CS.texture(c); })(), glow = halo.material.map;
    const gone = () => { if (!up) return; up.at.remove(up.root); up = null; };
    X.prize = (i, o) => {
      gone(); const p = S.products[i], got = code(p), C = G.cam, shut = then => { if (up && up.t > 0.7 && !up.off) { X.putAway(); if (then) then(); } }, go = button('Keep playing', got ? 'plain' : 'big', () => shut()), n = X.next(), more = o.level && !X.runs.clear.includes(n) && n !== i;
      won.set(p, { back: true, line: (o.line ? o.line + ' ' : '') + (o.again ? 'It is already back in the shop window.' : 'It is back in the shop window.'), buttons: [got ? anchor(use(), 'big', link(p, true)) : go, got ? go : anchor('See it in the shop', 'plain', link(p, true))].concat(more ? [button('Play level ' + (n + 1), 'plain', () => shut(() => X.play(n)))] : []) });
      G.scene.on('prize'); C.room(); C.shift(C.tall ? 0 : -0.15, C.tall ? -0.2 : 0); if (document.pointerLockElement) document.exitPointerLock();
      const root = new THREE.Group(), model = CS.makeGood(i); const dark = G.night > 0.5 && G.here.id !== 'dream', hm = halo.material; hm.map = dark ? glow : patch; hm.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending; hm.color.copy(CS.color(dark ? '#6FC4FF' : '#0A7FE6')); halo.scale.setScalar(0.01); root.add(halo, model); G.here.root.add(root); up = { i, root, model, at: G.here.root, t: 0, off: 0, hit: false, wide: dark ? 6 : 4.5 }; model.traverse(q => { if (q.isMesh) q.frustumCulled = false; });
      pop.hidden = false; pop.setAttribute('aria-label', short(p) + ' is back'); pop.scrollTop = 0; void pop.offsetWidth; pop.classList.add('in'); G.audio.duck(0.45); G.player.ghost.kick(5); G.sfx('collect'); go.focus({ preventScroll: true });
    };
    X.putAway = () => { if (!up || up.off) return; up.off = 0.001; pop.classList.remove('in'); setTimeout(() => { if (!up || up.off) pop.hidden = true; }, 260); if (document.activeElement) document.activeElement.blur(); G.cam.shift(0, 0); G.audio.duck(1); G.sfx('pick'); if (G.state === 'prize') G.scene.off(); };
    /* every frame: it rises out of your hands, turns, and goes back into your pack at the end */
    X.lift = dt => {
      if (!up) return; const u = up, p = G.player.pos, [vy, vp] = CS.GOOD_VIEW[u.i], k = clamp((u.t - 0.1) / 0.7), out = k <= 0 ? 0 : 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2); u.t += dt; if (u.off) u.off += dt / 0.34;
      const z = Math.max(0.001, u.off ? 1 - ease.inOut(clamp(u.off)) : out), R = 1.04; u.root.position.set(p.x, p.y + lerp(1.2, 3.12, z) + Math.sin(u.t * 1.7) * 0.06 * z, p.z); u.root.rotation.set(vp - 0.2, G.cam.yaw, 0, 'YXZ'); u.model.scale.setScalar(z * R); u.model.rotation.y = vy + (G.calm ? 0 : Math.max(0, u.t - 1.1) * 0.6 - Math.pow(1 - k, 2) * 7); halo.scale.setScalar(z * (u.wide + Math.sin(u.t * 2.2) * 0.2)); halo.material.opacity = lerp(0.9, 1, G.night);
      if (!u.hit && k > 0.55) { u.hit = true; G.sfx('win'); G.pulse(p.x, p.y, p.z, 1); G.lens.ring(p.x, p.y + 3, p.z, 0.7); G.fx.puff(p.x, p.y + 3, p.z, { n: 18, v: 6, up: 2.5, s: 0.24, life: 0.8, c: MINT, fall: 9 }); G.fx.puff(p.x, p.y + 3, p.z, { n: 10, v: 4, up: 2, s: 0.3, life: 0.6, c: '#FFFFFF', fall: 6 }); }
      if (u.off >= 1) gone();
    };
    $('corner-x').addEventListener('click', () => { G.sfx('ui'); G.hidePanel(); });
    /* the same code box on the end screen */
    X.finish = () => {
      const c = code(S.finish), e = $('end-code'), shop = $('shop'), on = $('roam'); e.hidden = !c; $('end').classList.toggle('coded', !!c); shop.className = c ? 'big' : 'plain'; shop.textContent = c && live() ? use() : 'Visit the shop'; on.className = c ? 'plain' : 'big'; if (c) on.before(shop); else on.after(shop);
      if (!c) return; e.querySelector('.k').textContent = whose(); e.querySelector('b').textContent = c; e.querySelector('b').className = c.length > 11 ? 'long' : ''; const n = e.querySelector('.n'); n.textContent = terms(S.finish); n.hidden = !S.finish.note;
    };
    { const e = $('end-code'), b = e.querySelector('button'); b.addEventListener('click', () => { G.sfx('ui'); copyText(e.querySelector('b').textContent, ok => { b.textContent = ok ? 'Copied' : 'Press and hold the code to copy it'; setTimeout(() => { b.textContent = 'Copy'; }, 2200); }); }); }
    X.finishLink = () => (code(S.finish) && live() ? S.home + '/discount/' + encodeURIComponent(code(S.finish)) + '?redirect=' + encodeURIComponent(S.page.replace(S.home, '')) : S.page);
    return X;
  };
})();
