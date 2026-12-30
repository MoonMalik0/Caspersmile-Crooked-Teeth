/* Everything drawn over the world: the title, the chart, prompts, speech, the box in a level, and the pause and end screens. */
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
    U.state = s => { body.dataset.state = s; if (s === 'level') { msg = ''; left = 0; } };

    /* ---------- title: letters that lean as much as the town does ---------- */
    const R = CS.rng(41), h1 = $('name');
    h1.innerHTML = ['Crooked', 'Town'].map(w => '<span class="w">' + [...w].map(c => '<i style="--r:' + ((R() - 0.5) * 34).toFixed(1) + ';--y:' + ((R() - 0.5) * 0.22).toFixed(3) + '">' + c + '</i>').join('') + '</span>').join(' ');
    h1.querySelectorAll('i').forEach((e, i) => e.style.setProperty('--i', i));
    let lean = 1; const setLean = v => h1.style.setProperty('--lean', v);
    U.title = save => {
      const n = G.count(), of = CS.TOTAL, X = G.prizes, N = CS.LEVELS.length, top = X.top(); lean = 1 - n / of; setLean(lean);
      $('play').textContent = save ? 'Continue' : 'Play'; show($('again'), !!save); show($('levels'), !!save);
      text($('lead'), !save ? 'The whole town is leaning. Find the aligners hidden on the island to pull it straight, and play the mazes to win prizes.'
        : n >= of && X.all() ? 'Every house is straight and every level is cleared. Go for another wander, or start again and see if you can do it faster.'
        : 'You have found ' + n + ' of the ' + of + ' aligners' + (top ? ', cleared ' : ' and cleared ') + X.count() + ' of the ' + N + ' levels' + (top ? ' and won ' + top.amount : '') + '.' + (X.all() ? '' : ' ' + X.news(X.next())).trimEnd());
    };
    for (const [on, off] of [['pointerenter', 'pointerleave'], ['focus', 'blur']]) { $('play').addEventListener(on, () => setLean(0)); $('play').addEventListener(off, () => setLean(lean)); }

    /* ---------- loading ---------- */
    U.loading = k => { $('bar').style.transform = 'scaleX(' + k + ')'; };
    U.fail = t => { U.state('fail'); $('fail').textContent = t; };

    /* ---------- the chart: a map of the island that is also a dental chart ---------- */
    const map = $('map'), mg = map.getContext('2d'), S = map.width; const SPAN = 82, px = S / (SPAN * 2), X = x => (x + SPAN) * px, Z = z => (z + SPAN) * px;
    let land = null, tick = 0;
    const maps = {};
    U.bakeMap = W => {
      if (maps[W.id]) { land = maps[W.id]; return; }
      land = maps[W.id] = CS.canvas(S, S); const g = land.getContext('2d'), img = g.createImageData(S, S);
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4; img.data[o] = 13; img.data[o + 1] = 20; img.data[o + 2] = 64; img.data[o + 3] = 150 * smooth(Math.max(W.sea, W.fall) - 0.2, Math.max(W.sea, W.fall) + 0.5, CS.heightAt((i + 0.5) / px - SPAN, (j + 0.5) / px - SPAN)); }
      g.putImageData(img, 0, 0);
    };
    /* a little arch for a door */
    const gate = (x, z, c, on) => { mg.save(); mg.translate(X(x), Z(z)); mg.beginPath(); mg.moveTo(-8, 9); mg.lineTo(-8, -2); mg.arc(0, -2, 8, Math.PI, 0); mg.lineTo(8, 9); mg.closePath(); mg.lineWidth = 5; mg.strokeStyle = '#0D1440'; mg.stroke(); mg.fillStyle = on ? c : 'rgba(255,255,255,.35)'; mg.fill(); mg.restore(); };
    const foot = h => { const a = h.w * 0.53 * px, b = h.d * 0.56 * px, e = 2 / h.T.n, p = new Path2D(); for (let i = 0; i < 28; i++) { const t = (i / 28) * TAU, c = Math.cos(t), s = Math.sin(t); p.lineTo(Math.sign(c) * Math.pow(Math.abs(c), e) * a, Math.sign(s) * Math.pow(Math.abs(s), e) * b); } p.closePath(); return p; };
    const drawMap = () => {
      mg.clearRect(0, 0, S, S); mg.drawImage(land, 0, 0); const d = G.home.gate; gate(d.o.x, d.o.z, '#0092FF', d.isOpen);
      for (const h of G.town.houses) {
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

    /* ---------- the name shown on the way into a level ---------- */
    /* a long word gets smaller letters rather than running off the side */
    const fit = (e, t) => { text(e, t); e.style.fontSize = ''; const k = e.clientWidth / e.scrollWidth; if (k < 1) e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * k * 0.98 + 'px'; };
    U.wiped = (name, line) => { const e = $('wipe'); e.classList.toggle('in', !!name); if (name) { fit($('wipe-n'), name); text($('wipe-l'), line || ''); } };
    /* a challenge that is running: which ring, how long is left */
    U.task = t => { text($('task'), t || ''); show($('task'), !!t); };

    /* ---------- hearts ---------- */
    const HEART = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21C5.5 16.2 1.5 12.4 1.5 7.6 1.5 4.2 4.1 1.6 7.3 1.6c1.9 0 3.6.9 4.7 2.4 1.1-1.5 2.8-2.4 4.7-2.4 3.2 0 5.8 2.6 5.8 6 0 4.8-4 8.6-10.5 13.4z"/></svg>';
    /* how: 'lost' or 'got' */
    U.life = (n, all, how) => { const e = $('life'); if (e.children.length !== all) e.innerHTML = HEART.repeat(all); [...e.children].forEach((q, i) => q.classList.toggle('off', i >= n)); e.setAttribute('aria-label', n + ' of ' + all + ' hearts'); e.classList.toggle('low', n === 1); e.classList.remove('lost', 'got'); if (how) { void e.offsetWidth; e.classList.add(how); } };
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
    let what = ''; U.run = o => {
      show($('run'), !!o); if (!o) return G.show.drop($('run-p')); const p = G.prizes.aim(o.i); text($('run-n'), 'Level ' + (o.i + 1)); what = G.prizes.hint(o.i) || o.name;
      show($('run-p'), !!p); if (p) G.show.put($('run-p'), p.amount, { tile: CS.TILE, round: 18 }); else G.show.drop($('run-p'));
    };
    /* how it is going. bar: { k: how far along, text: in place of the level's name }. hot: something special is happening, and the bar shows how much of it is left */
    U.runs = (left, lives, score, bar, hot) => {
      text($('run-m'), left); text($('run-s'), String(score).replace(/\B(?=(\d{3})+$)/g, ',')); const e = $('lives'), n = Math.max(3, lives);
      if (e._n !== n) { e._n = n; e.innerHTML = LIFE.repeat(n); } if (e._l !== lives) { e._l = lives; [...e.children].forEach((q, i) => q.classList.toggle('off', i >= lives)); e.setAttribute('aria-label', lives + (lives === 1 ? ' life left' : ' lives left')); }
      text($('run-w'), (hot && bar.text) || what); $('run').classList.toggle('hot', !!hot); $('run-k').style.transform = 'scaleX(' + clamp(bar.k || 0).toFixed(3) + ')';
    };
    /* the six levels, and the card for a lost game. null closes whichever is open */
    U.panel = name => { for (const id of ['ladder', 'over', 'deal']) show($(id), id === name); if (name) body.dataset.panel = name; else delete body.dataset.panel; };
    U.over = t => { text($('over-s'), t); };
    /* Tab goes round inside the panel that is open, and never to the buttons behind it */
    addEventListener('keydown', e => {
      if (e.key !== 'Tab') return; const box = ['deal', 'ladder', 'over', 'menu', 'prize', 'end'].map($).find(p => !p.hidden); if (!box) return;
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
      show($('menu'), on); show($('sure'), false); if (on) body.dataset.menu = ''; else delete body.dataset.menu;
      const run = G.arcade.on, N = CS.LEVELS.length; show($('leave'), on && run); if (on && run) { const D = G.arcade.def(); $('menu-k').textContent = D.tip + ' ' + (U.touch ? D.thumbs : D.keys); } show($('row-look'), !run); show($('reset'), !run); show($('row-ladder'), !run); text($('set-ladder'), G.prizes.count() + ' of ' + N);
      if (on) { text($('menu-s'), run ? G.arcade.line() : (G.prizes.top() ? G.prizes.top().amount + ' won, ' : '') + G.count() + ' of ' + CS.TOTAL + ' aligners, ' + G.prizes.count() + ' of ' + N + ' levels, ' + G.purse + (G.purse === 1 ? ' mint, ' : ' mints, ') + mmss(G.time)); sound(); text($('set-look'), G.input.free ? 'Free' : 'Drag'); $('resume').focus({ preventScroll: true }); }
    };
    U.end = (best) => {
      text($('end-time'), mmss(G.time)); text($('end-best'), mmss(best)); text($('end-mints'), G.mintsGot() + ' of ' + G.mintsAll()); text($('end-found'), G.count() + ' of ' + CS.TOTAL);
      const n = G.prizes.next(), more = !G.prizes.all() && !G.prizes.left(n), top = G.prizes.top(); show($('end-pk'), !!top); show($('end-prize'), !!top); text($('end-prize'), top ? top.amount : ''); show($('go-level'), more); text($('go-level'), 'Play ' + G.prizes.words(n)); $('go-level').onclick = () => { G.audio.sfx('ui'); G.roam(); G.prizes.play(n); }; $('roam').className = more ? 'plain' : 'big';
      show($('end'), true); $(more ? 'go-level' : 'roam').focus({ preventScroll: true });
    };
    U.endOff = () => show($('end'), false);

    const click = (id, fn) => $(id).addEventListener('click', () => { G.audio.sfx('ui'); fn(); });
    U.wire = () => {
      click('play', () => G.begin()); click('again', () => G.restart());
      click('pause', () => G.togglePause()); click('mute', () => G.toggleSound());
      click('levels', () => G.prizes.open()); click('row-ladder', () => G.prizes.open()); click('agree', () => G.stage.agree()); click('start', () => G.stage.start()); click('retry', () => G.arcade.again()); click('quit', () => G.arcade.leave());
      click('resume', () => G.togglePause()); click('leave', () => G.arcade.leave()); $('row-sound').addEventListener('click', () => G.toggleSound());
      click('row-look', () => { G.input.setFree(!G.input.free); text($('set-look'), G.input.free ? 'Free' : 'Drag'); });
      click('reset', () => { const n = G.prizes.next(); text($('sure-t'), 'Start again? Everything you have found and won will be put back.' + (G.prizes.left(n) ? ' ' + G.prizes.news(n) : '')); show($('sure'), true); $('no').focus(); }); click('no', () => { show($('sure'), false); $('resume').focus(); }); click('yes', () => G.restart());
      click('roam', () => G.roam()); click('replay', () => G.restart());
      sound();
    };
    return U;
  };
})();
