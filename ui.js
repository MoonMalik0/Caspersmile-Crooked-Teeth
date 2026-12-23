/* Everything drawn over the world: the title, the chart, prompts, speech, and the pause and end screens. */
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
      const n = save ? save.found.length : 0; lean = 1 - n / CS.TOTAL; setLean(lean);
      $('play').textContent = n ? 'Continue' : 'Play'; show($('again'), n > 0);
      text($('lead'), n === 12 ? 'Every house is standing straight. Go for another wander, or start again and see if you can do it faster.' : n ? 'You have found ' + n + ' of the 12 aligners. ' + (12 - n) + (n === 11 ? ' is' : ' are') + ' still out there.' : 'The whole town is leaning. Find the 12 aligners hidden around the island, and each one will pull it a little straighter.');
    };
    for (const [on, off] of [['pointerenter', 'pointerleave'], ['focus', 'blur']]) { $('play').addEventListener(on, () => setLean(0)); $('play').addEventListener(off, () => setLean(lean)); }

    /* ---------- loading ---------- */
    U.loading = k => { $('bar').style.transform = 'scaleX(' + k + ')'; };
    U.fail = t => { U.state('fail'); $('fail').textContent = t; };

    /* ---------- the chart: a map of the island that is also a dental chart ---------- */
    const map = $('map'), mg = map.getContext('2d'), S = map.width, SPAN = 82, px = S / (SPAN * 2), X = x => (x + SPAN) * px, Z = z => (z + SPAN) * px;
    let land = null, tick = 0;
    U.bakeMap = () => {
      land = CS.canvas(S, S); const g = land.getContext('2d'), img = g.createImageData(S, S);
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4; img.data[o] = 13; img.data[o + 1] = 20; img.data[o + 2] = 64; img.data[o + 3] = 150 * smooth(-0.2, 0.5, CS.heightAt((i + 0.5) / px - SPAN, (j + 0.5) / px - SPAN)); }
      g.putImageData(img, 0, 0);
    };
    const foot = h => { const a = h.w * 0.53 * px, b = h.d * 0.56 * px, e = 2 / h.T.n, p = new Path2D(); for (let i = 0; i < 28; i++) { const t = (i / 28) * TAU, c = Math.cos(t), s = Math.sin(t); p.lineTo(Math.sign(c) * Math.pow(Math.abs(c), e) * a, Math.sign(s) * Math.pow(Math.abs(s), e) * b); } p.closePath(); return p; };
    const drawMap = () => {
      mg.clearRect(0, 0, S, S); mg.drawImage(land, 0, 0);
      for (const h of G.town.houses) {
        h.foot = h.foot || foot(h); mg.save(); mg.translate(X(h.root.position.x), Z(h.root.position.z)); mg.rotate(-h.root.rotation.y);
        mg.fillStyle = h.k > 0.98 ? '#FFFFFF' : '#FFC4CB'; mg.fill(h.foot); mg.restore();
      }
      for (const o of G.items.list) if (!o.found && o.sensed > 0) { const q = G.items.where(o), k = (G.clock * 1.1) % 1, x = X(clamp(q.x, -78, 78)), z = Z(clamp(q.z, -78, 78)); mg.globalAlpha = Math.min(1, o.sensed); mg.fillStyle = '#FFFFFF'; mg.strokeStyle = '#0D1440'; mg.lineWidth = 5; mg.beginPath(); mg.arc(x, z, 9, 0, TAU); mg.stroke(); mg.fill(); mg.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; mg.lineWidth = 5; mg.beginPath(); mg.arc(x, z, 11 + k * 24, 0, TAU); mg.stroke(); mg.globalAlpha = 1; }
      const p = G.player.pos; mg.save(); mg.translate(X(p.x), Z(p.z)); mg.rotate(-G.player.yaw);
      mg.fillStyle = '#0092FF'; mg.strokeStyle = '#FFFFFF'; mg.lineWidth = 4; mg.beginPath(); mg.moveTo(0, 17); mg.lineTo(-9, 5); mg.arc(0, 0, 10, 2.6, TAU + 0.54); mg.lineTo(0, 17); mg.closePath(); mg.stroke(); mg.fill(); mg.restore();
    };

    /* ---------- the message line, and lessons that wait for you to try them ---------- */
    const note = $('note'); let msg = '', left = 0, lesson = '';
    const paint = (html) => { if (note._h === html) return; note._h = html; note.classList.remove('in'); if (html) { note.innerHTML = html; void note.offsetWidth; note.classList.add('in'); } };
    U.note = t => { msg = t; left = 2.1 + t.length * 0.05; };
    U.lesson = h => { lesson = h || ''; };

    /* ---------- the big caption when an aligner is found ---------- */
    U.card = (n, kind, place) => { $('card-n').textContent = n; $('card-k').textContent = kind; $('card-w').textContent = place; $('card').hidden = false; void $('card').offsetWidth; $('card').classList.add('in'); };
    U.cardOff = () => { $('card').classList.remove('in'); };

    /* ---------- labels that sit on things in the world ---------- */
    const v = new THREE.Vector3(), useBox = $('use'), useText = $('use-t'), say = $('say'), padUse = $('p-use');
    const pin = (e, x, y, z, half, top, clear) => {
      v.set(x, y, z).project(G.cam.cam); if (v.z > 1) return false;
      const w = innerWidth, h = innerHeight, sx = clamp((v.x * 0.5 + 0.5) * w, half + 12, w - half - 12), r = e.offsetHeight, m = e.offsetWidth / 2 + 8; let sy = clamp((-v.y * 0.5 + 0.5) * h, top, h - 90);
      /* slides down past whatever it would cover near the top of the screen */
      if (clear) for (const o of clear) { const q = o.getBoundingClientRect(); if (q.width && q.top < h / 2 && q.left < sx + m && q.right > sx - m && sy > q.top - 8 && sy - r < q.bottom + 8) sy = q.bottom + 8 + r; }
      e.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) translate(-50%,-100%)'; return true;
    };

    U.update = function (dt) {
      const play = G.state === 'play';
      if (left > 0) left -= dt; else msg = '';
      paint(play ? msg || lesson : G.state === 'pickup' ? '' : msg);
      text($('found'), String(G.count())); text($('mints'), G.mints.got + (G.mints.got === 1 ? ' mint' : ' mints'));
      const u = play ? G.near : null;
      show(useBox, u && !touch && pin(useBox, u.x, u.y + (u.top || 4.8), u.z, 110, 60)); if (u) text(useText, u.label());
      text(padUse, u ? u.verb || 'Use' : 'Sense'); padUse.classList.toggle('hot', !!u);
      const f = play ? G.folk.talking : null, line = f && G.folk.line(f);
      if (f) { text(say, line); show(say, true); }
      show(say, f && pin(say, f.x, f.y + 2.5, f.z, Math.min(150, innerWidth / 2 - 24), 130, [$('chart'), $('tools'), note]));
      $('wipe').style.opacity = G.wipe.toFixed(3);
      if (body.dataset.state !== 'title' && (tick = (tick + 1) % 4) === 0) drawMap();
    };

    /* ---------- pause and end ---------- */
    const sound = () => { const on = G.audio.on; $('mute').setAttribute('aria-pressed', String(!on)); $('mute').classList.toggle('off', !on); text($('set-sound'), on ? 'On' : 'Off'); };
    U.sound = sound;
    U.menu = on => {
      show($('menu'), on); show($('sure'), false);
      if (on) { text($('menu-s'), G.count() + ' of 12 aligners, ' + G.mints.got + (G.mints.got === 1 ? ' mint, ' : ' mints, ') + mmss(G.time)); sound(); text($('set-look'), G.input.free ? 'Free' : 'Drag'); $('resume').focus({ preventScroll: true }); }
    };
    U.end = (best) => {
      text($('end-time'), mmss(G.time)); text($('end-best'), mmss(best)); text($('end-mints'), G.mints.got + ' of ' + G.mints.total);
      const url = body.dataset.shopUrl, a = $('shop'); show(a, !!url); if (url) { a.href = url; a.textContent = body.dataset.shopLabel || 'Visit Caspersmile'; }
      show($('end'), true); $('roam').focus({ preventScroll: true });
    };
    U.endOff = () => show($('end'), false);

    const click = (id, fn) => $(id).addEventListener('click', () => { G.audio.sfx('ui'); fn(); });
    U.wire = () => {
      click('play', () => G.begin()); click('again', () => G.restart());
      click('pause', () => G.togglePause()); click('mute', () => G.toggleSound());
      click('resume', () => G.togglePause()); $('row-sound').addEventListener('click', () => G.toggleSound());
      click('row-look', () => { G.input.setFree(!G.input.free); text($('set-look'), G.input.free ? 'Free' : 'Drag'); });
      click('reset', () => { show($('sure'), true); $('no').focus(); }); click('no', () => { show($('sure'), false); $('resume').focus(); }); click('yes', () => G.restart());
      click('roam', () => G.roam()); click('replay', () => G.restart());
      sound();
    };
    return U;
  };
})();
