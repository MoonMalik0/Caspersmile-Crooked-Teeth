/* Everything drawn over the world: the title, the chart, prompts, speech, boss fights, and the pause and end screens. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, smooth, TAU } = CS;
  const $ = id => document.getElementById(id);
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  CS.makeUI = function (G) {
    const body = document.body, touch = matchMedia('(pointer: coarse)').matches;
    const U = { view: $('view'), touch };
    body.classList.toggle('touch', touch);
    document.querySelectorAll('[data-logo]').forEach(e => { e.innerHTML = CS.brand.svg(false); });
    document.querySelectorAll('[data-mark]').forEach(e => { e.innerHTML = CS.brand.svg(true); });
    { const l = document.createElement('link'); l.rel = 'icon'; l.href = 'data:image/svg+xml,' + encodeURIComponent(CS.brand.svg(true).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('currentColor', CS.brand.blue)); document.head.appendChild(l); }

    const text = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } };
    const show = (e, on) => { if (e.hidden === !!on) e.hidden = !on; };
    U.state = s => { body.dataset.state = s; };

    /* ---------- title: letters that lean as much as the town does ---------- */
    const R = CS.rng(41), h1 = $('name');
    h1.innerHTML = ['Crooked', 'Town'].map(w => '<span class="w">' + [...w].map(c => '<i style="--r:' + ((R() - 0.5) * 34).toFixed(1) + ';--y:' + ((R() - 0.5) * 0.22).toFixed(3) + '">' + c + '</i>').join('') + '</span>').join(' ');
    h1.querySelectorAll('i').forEach((e, i) => e.style.setProperty('--i', i));
    let lean = 1; const setLean = v => h1.style.setProperty('--lean', v);
    U.title = save => {
      const n = G.count(), all = G.found(), of = G.outOf(), p = G.pieces(); lean = 1 - n / CS.TOTAL; setLean(lean);
      $('play').textContent = save ? 'Continue' : 'Play'; show($('again'), !!save);
      text($('lead'), G.ended && all === of ? 'Every aligner is found and every house is straight. Go for another wander, or start again and see if you can do it faster.'
        : all ? 'You have found ' + all + ' of the ' + of + ' aligners' + (p ? ' and ' + p + ' of the 4 pieces of the big retainer.' : '. The big retainer is still in pieces behind the four doors.')
        : 'The whole town is leaning. Find the aligners hidden on the island and in the worlds behind its four doors, and pull it straight.');
    };
    for (const [on, off] of [['pointerenter', 'pointerleave'], ['focus', 'blur']]) { $('play').addEventListener(on, () => setLean(0)); $('play').addEventListener(off, () => setLean(lean)); }

    /* ---------- loading ---------- */
    U.loading = k => { $('bar').style.transform = 'scaleX(' + k + ')'; };
    U.fail = t => { U.state('fail'); $('fail').textContent = t; };

    /* ---------- the chart: a map of the island that is also a dental chart ---------- */
    const map = $('map'), mg = map.getContext('2d'), S = map.width; let SPAN = 82, px = S / (SPAN * 2); const X = x => (x + SPAN) * px, Z = z => (z + SPAN) * px;
    let land = null, tick = 0;
    const maps = {};
    U.bakeMap = W => {
      SPAN = W === G.home ? 82 : W.half - 4; px = S / (SPAN * 2); if (maps[W.id]) { land = maps[W.id]; return; }
      land = maps[W.id] = CS.canvas(S, S); const g = land.getContext('2d'), img = g.createImageData(S, S);
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4; img.data[o] = 13; img.data[o + 1] = 20; img.data[o + 2] = 64; img.data[o + 3] = 150 * smooth(Math.max(W.sea, W.fall) - 0.2, Math.max(W.sea, W.fall) + 0.5, CS.heightAt((i + 0.5) / px - SPAN, (j + 0.5) / px - SPAN)); }
      g.putImageData(img, 0, 0); if (W === G.home) return;
      /* everywhere else, whatever you can stand on is drawn from the things you can stand on, higher ones lighter */
      for (const c of CS.col.list.filter(q => q.on && !q.thin && (q.type === 'cyl' ? q.r > 1.9 : q.type === 'box' || q.type === 'ramp' ? q.hx * q.hz > 1.9 : q.type === 'dome' && q.r > 2.4)).sort((a, b) => (a.y1 || 0) - (b.y1 || 0))) {
        const up = (c.y1 === undefined ? c.y0 + (c.h || 0) : c.y1) - Math.max(CS.heightAt(c.x, c.z), W.sea - 6, W.fall); g.fillStyle = 'rgba(214,232,255,' + (0.2 + 0.3 * smooth(0, 14, up)).toFixed(2) + ')'; g.save(); g.translate(X(c.x), Z(c.z)); g.beginPath();
        if (c.type === 'cyl' || c.type === 'dome') g.arc(0, 0, c.r * px, 0, TAU); else { g.rotate(-(c.yaw || 0)); g.rect(-c.hx * px, -c.hz * px, c.hx * 2 * px, c.hz * 2 * px); } g.fill(); g.restore();
      }
    };
    /* a little arch for a door */
    const gate = (x, z, c, on) => { mg.save(); mg.translate(X(x), Z(z)); mg.beginPath(); mg.moveTo(-8, 9); mg.lineTo(-8, -2); mg.arc(0, -2, 8, Math.PI, 0); mg.lineTo(8, 9); mg.closePath(); mg.lineWidth = 5; mg.strokeStyle = '#0D1440'; mg.stroke(); mg.fillStyle = on ? c : 'rgba(255,255,255,.35)'; mg.fill(); mg.restore(); };
    /* and a striped awning for the shop */
    const stall = (x, z) => { mg.save(); mg.translate(X(x), Z(z)); mg.lineWidth = 5; mg.strokeStyle = '#0D1440'; mg.strokeRect(-9, -8, 18, 16); mg.fillStyle = '#FFFFFF'; mg.fillRect(-9, -8, 18, 16); mg.fillStyle = '#0092FF'; for (let i = 0; i < 3; i++) mg.fillRect(-9 + i * 7.2, -8, 3.6, 9); mg.restore(); };
    /* the stand of a level, with its number. Green once its product is back in the shop */
    const stand = s => { const x = X(s.x), z = Z(s.z); mg.beginPath(); mg.arc(x, z, 12, 0, TAU); mg.lineWidth = 5; mg.strokeStyle = '#0D1440'; mg.stroke(); mg.fillStyle = s.won() ? '#1BB99C' : '#0092FF'; mg.fill(); mg.fillStyle = '#FFFFFF'; mg.font = '800 18px Outfit, sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText(s.i + 1, x, z + 1.5); };
    const foot = h => { const a = h.w * 0.53 * px, b = h.d * 0.56 * px, e = 2 / h.T.n, p = new Path2D(); for (let i = 0; i < 28; i++) { const t = (i / 28) * TAU, c = Math.cos(t), s = Math.sin(t); p.lineTo(Math.sign(c) * Math.pow(Math.abs(c), e) * a, Math.sign(s) * Math.pow(Math.abs(s), e) * b); } p.closePath(); return p; };
    const drawMap = () => {
      mg.clearRect(0, 0, S, S); mg.drawImage(land, 0, 0); const W = G.here, town = W === G.home;
      if (town) {
        /* the big retainer: the quarters you have won show up round the street */
        CS.WORLDS.forEach(d => { if (!G.books[d.id] || !G.books[d.id].piece) return; mg.beginPath(); for (let i = 0; i <= 14; i++) { const p = CS.arch.at((d.piece + 0.03 + (i / 14) * 0.94) / 4); mg.lineTo(X(p.x), Z(p.z)); } mg.lineWidth = 27; mg.lineCap = 'butt'; mg.strokeStyle = '#59BEFF'; mg.stroke(); });
        CS.WORLDS.forEach(d => gate(d.at.o.x, d.at.o.z, d.door.frame, d.at.isOpen)); stall(CS.SHOP_AT[0], CS.SHOP_AT[1]);
      } else { if (W.way && W.way.done && W.boss && !W.boss.beaten) { const q = W.way.goal; mg.beginPath(); mg.arc(X(q[0]), Z(q[2]), 12 + Math.sin(G.clock * 4) * 2, 0, TAU); mg.lineWidth = 6; mg.strokeStyle = '#FF6B7E'; mg.stroke(); } for (const d of W.doors) gate(d.o.x, d.o.z, '#0092FF', true); }
      (W.stands || []).forEach(stand);
      if (town) for (const h of G.town.houses) {
        h.foot = h.foot || foot(h); mg.save(); mg.translate(X(h.root.position.x), Z(h.root.position.z)); mg.rotate(-h.root.rotation.y);
        mg.fillStyle = h.k > 0.98 ? '#FFFFFF' : '#FFC4CB'; mg.fill(h.foot); mg.restore();
      }
      for (const o of G.items.list) if (!o.found && o.sensed > 0) { const q = G.items.where(o), k = (G.clock * 1.1) % 1, x = X(clamp(q.x, 4 - SPAN, SPAN - 4)), z = Z(clamp(q.z, 4 - SPAN, SPAN - 4)); mg.globalAlpha = Math.min(1, o.sensed); mg.fillStyle = '#FFFFFF'; mg.strokeStyle = '#0D1440'; mg.lineWidth = 5; mg.beginPath(); mg.arc(x, z, 9, 0, TAU); mg.stroke(); mg.fill(); mg.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; mg.lineWidth = 5; mg.beginPath(); mg.arc(x, z, 11 + k * 24, 0, TAU); mg.stroke(); mg.globalAlpha = 1; }
      const p = G.player.pos; mg.save(); mg.translate(X(p.x), Z(p.z)); mg.rotate(-G.player.yaw);
      mg.fillStyle = '#0092FF'; mg.strokeStyle = '#FFFFFF'; mg.lineWidth = 4; mg.beginPath(); mg.moveTo(0, 17); mg.lineTo(-9, 5); mg.arc(0, 0, 10, 2.6, TAU + 0.54); mg.lineTo(0, 17); mg.closePath(); mg.stroke(); mg.fill(); mg.restore();
    };

    /* ---------- the message line, and lessons that wait for you to try them ---------- */
    const note = $('note'); let msg = '', left = 0, lesson = '';
    const paint = (html) => { if (note._h === html) return; note._h = html; note.classList.remove('in'); if (html) { note.innerHTML = html; void note.offsetWidth; note.classList.add('in'); } };
    U.note = t => { msg = t; left = 2.1 + t.length * 0.05; };
    U.lesson = h => { lesson = h || ''; };

    /* ---------- the big caption when an aligner is found ---------- */
    U.card = (n, all, kind, place) => { $('card-n').textContent = n; $('card-of').textContent = 'of ' + all; $('card-k').textContent = kind; $('card-w').textContent = place; $('card').hidden = false; void $('card').offsetWidth; $('card').classList.add('in'); };
    U.cardOff = () => { $('card').classList.remove('in'); };

    /* ---------- a name across the screen when a boss wakes up, and the one shown on the way to another world ---------- */
    /* a long word gets smaller letters rather than running off the side */
    const fit = (e, t) => { text(e, t); e.style.fontSize = ''; const k = e.clientWidth / e.scrollWidth; if (k < 1) e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * k * 0.98 + 'px'; };
    U.banner = (name, line) => { const e = $('banner'); e.classList.toggle('in', !!name); if (name) { fit($('banner-n'), name); text($('banner-l'), line || ''); } };
    U.wiped = (name, line) => { const e = $('wipe'); e.classList.toggle('in', !!name); if (name) { fit($('wipe-n'), name); text($('wipe-l'), line || ''); } };
    /* a challenge that is running: which ring, how long is left */
    U.task = t => { text($('task'), t || ''); show($('task'), !!t); };

    /* ---------- hearts, and boss fights ---------- */
    const HEART = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21C5.5 16.2 1.5 12.4 1.5 7.6 1.5 4.2 4.1 1.6 7.3 1.6c1.9 0 3.6.9 4.7 2.4 1.1-1.5 2.8-2.4 4.7-2.4 3.2 0 5.8 2.6 5.8 6 0 4.8-4 8.6-10.5 13.4z"/></svg>';
    /* how: 'lost' or 'got' */
    U.life = (n, all, how) => { const e = $('life'); if (e.children.length !== all) e.innerHTML = HEART.repeat(all); [...e.children].forEach((q, i) => q.classList.toggle('off', i >= n)); e.setAttribute('aria-label', n + ' of ' + all + ' hearts'); e.classList.toggle('low', n === 1); e.classList.remove('lost', 'got'); if (how) { void e.offsetWidth; e.classList.add(how); } };
    U.boss = B => {
      show($('boss'), !!B); if (B) body.dataset.boss = ''; else { delete body.dataset.boss; return; }
      text($('boss-n'), B.name); const bar = $('boss-hp'), hs = $('hearts');
      if (bar.children.length !== B.max) bar.innerHTML = '<i></i>'.repeat(B.max); if (!hs.children.length) hs.innerHTML = HEART.repeat(B.max5);
      [...bar.children].forEach((e, i) => e.classList.toggle('off', i >= B.hp)); [...hs.children].forEach((e, i) => e.classList.toggle('off', i >= B.hearts));
      bar.setAttribute('aria-label', B.hp + ' of ' + B.max + ' hits left'); hs.setAttribute('aria-label', B.hearts + ' of ' + B.max5 + ' hearts');
    };

    /* ---------- labels that sit on things in the world ---------- */
    const v = new THREE.Vector3(), useBox = $('use'), useText = $('use-t'), say = $('say'), padUse = $('p-use');
    const pin = (e, x, y, z, half, top, clear) => {
      v.set(x, y, z).project(G.cam.cam); if (v.z > 1) return false;
      const w = innerWidth, h = innerHeight, sx = clamp((v.x * 0.5 + 0.5) * w, half + 12, w - half - 12), r = e.offsetHeight, m = e.offsetWidth / 2 + 8; let sy = clamp((-v.y * 0.5 + 0.5) * h, top, h - 90);
      /* slides down past whatever it would cover near the top of the screen */
      if (clear) for (const o of clear) { const q = o.getBoundingClientRect(); if (q.width && q.top < h / 2 && q.left < sx + m && q.right > sx - m && sy > q.top - 8 && sy - r < q.bottom + 8) sy = q.bottom + 8 + r; }
      e.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) translate(-50%,-100%)'; return true;
    };

    /* ---------- a level ---------- */
    const LIFE = CS.brand.svg(true);
    /* which level it is, and what it is for */
    let what = ''; U.run = o => { show($('run'), !!o); if (!o) return G.show.drop($('run-p')); text($('run-n'), 'Level ' + (o.i + 1)); what = o.name; G.show.put($('run-p'), o.i, { tile: CS.TILE, round: 18 }); };
    /* how it is going. bar: { k: how far along, text: in place of the level's name }. hot: something special is happening, and the bar shows how much of it is left */
    U.runs = (left, lives, score, bar, hot) => {
      text($('run-m'), left); text($('run-s'), String(score).replace(/\B(?=(\d{3})+$)/g, ',')); const e = $('lives'), n = Math.max(3, lives);
      if (e._n !== n) { e._n = n; e.innerHTML = LIFE.repeat(n); } if (e._l !== lives) { e._l = lives; [...e.children].forEach((q, i) => q.classList.toggle('off', i >= lives)); e.setAttribute('aria-label', lives + (lives === 1 ? ' life left' : ' lives left')); }
      text($('run-w'), (hot && bar.text) || what); $('run').classList.toggle('hot', !!hot); $('run-k').style.transform = 'scaleX(' + clamp(bar.k || 0).toFixed(3) + ')';
    };
    /* the shop and the cards that belong to it. null closes whichever is open */
    U.panel = name => { for (const id of ['corner', 'over']) show($(id), id === name); if (name) body.dataset.panel = name; else delete body.dataset.panel; };
    U.over = t => { text($('over-s'), t); };
    /* Tab goes round inside the panel that is open, and never to the buttons behind it */
    addEventListener('keydown', e => {
      if (e.key !== 'Tab') return; const box = ['corner', 'over', 'menu', 'prize', 'end'].map($).find(p => !p.hidden); if (!box) return;
      const all = [...box.querySelectorAll('a[href], button')].filter(n => !n.disabled && n.getClientRects().length), at = all.indexOf(document.activeElement); if (!all.length) return;
      if (at < 0 || at === (e.shiftKey ? 0 : all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
    });

    U.update = function (dt) {
      const play = G.state === 'play';
      if (left > 0) left -= dt; else msg = '';
      paint(play || G.state === 'level' ? msg || lesson : G.state === 'pickup' ? '' : msg);
      const list = G.items.list; text($('found'), String(list.filter(o => o.found).length)); text($('of'), 'of ' + list.length); text($('mints'), G.purse + (G.purse === 1 ? ' mint' : ' mints'));
      const u = play ? G.near : null;
      show(useBox, u && !touch && pin(useBox, u.x, u.y + (u.top || 4.8), u.z, 110, 60)); if (u) text(useText, u.label());
      const slam = play && !u && G.player.canSlam(); text(padUse, u ? u.verb || 'Use' : slam ? 'Slam' : G.player.held ? 'Drop' : 'Sense'); padUse.classList.toggle('hot', !!u || slam);
      const f = play ? G.folk.talking : null, line = f && G.folk.line(f);
      if (f) { text(say, line); show(say, true); }
      show(say, f && pin(say, f.x, f.y + (f.c.up || 2.5), f.z, Math.min(150, innerWidth / 2 - 24), 130, [$('chart'), $('tools'), note]));
      $('wipe').style.opacity = G.wipe.toFixed(3);
      if (body.dataset.state !== 'title' && !G.arcade.on && (tick = (tick + 1) % 4) === 0) drawMap();
    };

    /* ---------- pause and end ---------- */
    const sound = () => { const on = G.audio.on; $('mute').setAttribute('aria-pressed', String(!on)); $('mute').classList.toggle('off', !on); text($('set-sound'), on ? 'On' : 'Off'); };
    U.sound = sound;
    U.menu = on => {
      show($('menu'), on); show($('sure'), false);
      const run = G.arcade.on; show($('leave'), on && (run || G.here !== G.home)); text($('leave-t'), run ? 'Leave the level' : 'Go back to town'); if (on && run) { const D = G.arcade.def(); $('menu-k').innerHTML = D.tip + ' ' + (U.touch ? D.thumbs : D.keys); } show($('places'), !run); show($('row-look'), !run); show($('reset'), !run); show($('row-shop'), !run && !G.boss); text($('set-shop'), G.shop.count() + ' of ' + CS.SHOP.products.length);
      /* what has been found where, so it is clear which door still has something behind it */
      if (on) $('places').innerHTML = [[G.home.def.name, G.count() + ' of ' + CS.TOTAL, 1]].concat(CS.WORLDS.map(d => { const b = G.books[d.id] || { found: [] }, open = d.at.isOpen; return [d.name, open ? b.found.length + ' of ' + d.keys.length + (b.piece ? ', piece won' : '') : 'Opens at ' + d.need + (d.need === 1 ? ' aligner' : ' aligners'), open]; })).map(([a, b, open]) => '<dt' + (open ? '' : ' class="shut"') + '>' + a + '</dt><dd' + (open ? '' : ' class="shut"') + '>' + b + '</dd>').join('');
      if (on) { const p = G.pieces(); text($('menu-s'), run ? G.arcade.line() : G.found() + ' of ' + G.outOf() + ' aligners, ' + p + ' of 4 retainer pieces, ' + G.purse + (G.purse === 1 ? ' mint, ' : ' mints, ') + mmss(G.time)); sound(); text($('set-look'), G.input.free ? 'Free' : 'Drag'); $('resume').focus({ preventScroll: true }); }
    };
    U.end = (best) => {
      text($('end-time'), mmss(G.time)); text($('end-best'), mmss(best)); text($('end-mints'), G.mintsGot() + ' of ' + G.mintsAll()); text($('end-found'), G.found() + ' of ' + G.outOf());
      $('shop').href = G.shop.finishLink(); G.shop.finish();
      show($('end'), true); $('roam').focus({ preventScroll: true });
    };
    U.endOff = () => show($('end'), false);

    const click = (id, fn) => $(id).addEventListener('click', () => { G.audio.sfx('ui'); fn(); });
    U.wire = () => {
      click('play', () => G.begin()); click('again', () => G.restart());
      click('pause', () => G.togglePause()); click('mute', () => G.toggleSound());
      click('levels', () => G.shop.open()); click('row-shop', () => G.shop.open()); click('retry', () => G.arcade.again()); click('quit', () => G.arcade.leave());
      click('resume', () => G.togglePause()); click('leave', () => (G.arcade.on ? G.arcade.leave() : G.goHome())); $('row-sound').addEventListener('click', () => G.toggleSound());
      click('row-look', () => { G.input.setFree(!G.input.free); text($('set-look'), G.input.free ? 'Free' : 'Drag'); });
      click('reset', () => { show($('sure'), true); $('no').focus(); }); click('no', () => { show($('sure'), false); $('resume').focus(); }); click('yes', () => G.restart());
      click('roam', () => G.roam()); click('replay', () => G.restart());
      sound();
    };
    return U;
  };
})();
