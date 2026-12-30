/* What the levels win. Clearing one of the levels named in offer.js wins its amount: you hold it up in the town, with its code beside you.
   Only the highest prize counts. A new one replaces the one before, and its code goes with it.
   A level can close for a while when it is failed: then the door in the town shuts, with the time that is left on it.
   The panel with all six levels, their prizes and the code you have is here too. The amounts, codes and levels are set in offer.js. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth, ease, TAU } = CS;
  const O = CS.OFFER, $ = id => document.getElementById(id), NAVY = CS.brand.navy, MINT = '#5FEBD0';
  const live = () => O.live === true, code = p => String((p && p.code) || '').trim(), dots = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

  CS.makePrizes = function (G) {
    const N = CS.LEVELS.length, X = (G.prizes = { runs: { clear: [], best: {} } }), done = i => X.runs.clear.includes(i);
    const list = (X.list = O.prizes.filter(p => p.level >= 1 && p.level <= N).sort((a, b) => a.level - b.level));
    /* the prize of a level, and the one you are playing towards in it. Levels count from 0 in here */
    const raw = i => list.find(p => p.level === i + 1), gate = {}, forfeit = p => !!(p && p.oneTry && gate[p.level - 1] && gate[p.level - 1].gone);      // forfeit: lost for good, see oneTry in offer.js
    X.at = i => (forfeit(raw(i)) ? undefined : raw(i));
    X.toward = i => list.find(p => p.level >= i + 1 && !forfeit(p));
    /* the prizes do not add up: this is the one you have, the highest you have won. beats: whether p would be better than that */
    X.top = () => list.filter(p => done(p.level - 1) && !forfeit(p)).pop() || null;
    X.beats = p => { const t = X.top(); return !!p && !forfeit(p) && (!t || p.level > t.level); };
    /* is there anything better left to win? */
    X.more = () => list.some(X.beats);
    /* what is shown beside the game while you play a level: the prize you are playing for, or the one you have */
    X.aim = i => { const p = X.toward(i); return !p || done(p.level - 1) ? X.top() : p; };
    /* levels open one after the other */
    X.open1 = i => i === 0 || done(i) || done(i - 1);
    X.next = () => { for (let i = 0; i < N; i++) if (!done(i)) return i; return 0; };
    X.all = () => X.runs.clear.length >= N;
    X.count = () => X.runs.clear.length;
    /* ---------- a level that closes when it is failed: the prize's  wait  in offer.js ----------
       A try is three lives. They are remembered, so leaving the level or closing the page does not give new ones. Once they are gone, the level stays
       closed until the time is up, even in a new game. All this is kept in this browser and goes by the clock of the computer, so it can be got round.
       A real offer has to check it in the shop. A cleared level never closes */
    const HOUR = 3600e3, quick = parseFloat(new URLSearchParams(location.search).get('wait')), hold = i => { const p = raw(i); return !p || done(i) || !(p.wait > 0) ? 0 : quick > 0 ? quick * 1000 : p.wait * HOUR; }, note = () => { if (!G.demo) CS.store.set('wait', gate); };
    { const s = CS.store.get('wait', null) || {}; for (let i = 0; i < N; i++) { const q = s[i]; if (q && typeof q === 'object') gate[i] = { until: Number.isFinite(q.until) && q.until > 0 ? q.until : 0, lives: [1, 2, 3].includes(q.lives) ? q.lives : 3, gone: !!q.gone }; } }
    /* how long level i stays closed, in thousandths of a second. 0: it is open. Never longer than the whole wait, in case the clock was put back */
    X.left = i => { const q = gate[i], h = hold(i); return q && h ? clamp(q.until - Date.now(), 0, h) : 0; };
    X.timed = i => hold(i) > 0;
    /* the lives a try starts with, and what is noted when one is lost or when the level is cleared */
    X.lives = (i, all) => (hold(i) && gate[i] ? Math.min(all, gate[i].lives) : all);
    X.spend = (i, n) => { const h = hold(i); if (!h) return; gate[i] = n > 0 ? { until: 0, lives: n, gone: !!(gate[i] && gate[i].gone) } : { until: Date.now() + h, lives: 3, gone: true }; note(); if (mark) mark(); };
    X.unlock = () => { for (const i in gate) delete gate[i]; };
    /* 23:59:58, and the same in words */
    X.clock = ms => { const s = Math.ceil(ms / 1000), two = n => String(n).padStart(2, '0'); return two(Math.floor(s / 3600)) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60); };
    X.time = ms => { const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60), r = m % 60, some = (n, w) => n + '\u00A0' + w + (n === 1 ? '' : 's'); return [h ? some(h, 'hour') : '', r ? some(r, 'minute') : ''].filter(Boolean).join(' '); };
    /* for the title, the popup and the door: 'Level 6 opens again in 23 hours 5 minutes.', or that it has opened. Empty if it was never closed */
    X.news = i => { const q = gate[i], ms = X.left(i); return ms ? 'Level\u00A0' + (i + 1) + ' opens again in ' + X.time(ms) + '.' : q && q.until && hold(i) ? 'Level\u00A0' + (i + 1) + ' is open again.' : ''; };
    /* before you set off: what this try is worth */
    X.warn = (i, all) => { const n = X.lives(i, all); return !hold(i) ? '' : (n === 1 ? 'One life' : (n === 2 ? 'Two' : 'Three') + ' lives') + (X.at(i) && X.at(i).oneTry ? ', then the ' + X.at(i).amount + ' is gone and level\u00A0' : ', then level\u00A0') + (i + 1) + ' closes for ' + X.time(hold(i)) + '.'; };
    /* 'level 3 for £10', or just 'level 2' */
    X.words = i => 'level\u00A0' + (i + 1) + (X.beats(X.at(i)) ? ' for ' + X.at(i).amount : '');
    /* on the way into a level, and in the box while you play it: 'Clear it for £5', 'Clear level 3 for £10' */
    X.hint = i => { const p = X.toward(i); return !p ? (X.top() ? 'You already have ' + X.top().amount : '') : done(p.level - 1) ? 'You already have ' + X.top().amount : p.level === i + 1 ? 'Clear it for ' + p.amount : 'Clear level ' + p.level + ' for ' + p.amount; };

    /* ---------- in the town: the next prize stands on top of the door, as crooked as the houses. While the next level is closed, so is the door, and the time that is left counts down on it ---------- */
    let mark = null, up = null;
    X.post = (W, d) => {
      const g = new THREE.Group(), mat = CS.mat(), H = 1.95; mat.color.set('#1D9BFF'); if (mat.emissive) mat.emissive.set('#0B78E8').multiplyScalar(0.55); g.position.y = d.top; d.root.add(g); let m = null, t = 0, k = 1;
      mark = () => { const q = X.all() ? null : X.toward(X.next()), p = X.beats(q) ? q : null, text = p ? p.amount : ''; if (g.userData.text === text) return; g.userData.text = text; if (m) g.remove(m); m = null; if (p) { m = CS.mesh(CS.figures(text).geo, mat); g.add(m); k = G.calm ? 1 : 0; } };
      mark(); W.parts.push(dt => { if (!m) return; t += dt; k = up && !up.off ? 0 : Math.min(1, k + dt * 1.4); m.visible = k > 0; m.scale.setScalar(H * Math.max(0.01, 1 - Math.pow(1 - k, 3))); m.rotation.z = 0.12 + (G.calm ? 0 : Math.sin(t * 1.6) * 0.02); m.position.y = 0.14; });
      const dial = new THREE.Group(), figs = [0, 1, 2, 3, 4, 5].map(i => { const f = new THREE.Mesh(CS.figures('0').geo, CS.figureMat()), o = new THREE.Group(); o.position.set(i % 2 ? 0.5 : -0.5, [3.02, 1.74, 0.46][i >> 1], 0.5); o.rotation.z = [0.07, -0.05, -0.06, 0.04, 0.05, -0.07][i]; f.scale.set(1, 1, 0.55); f.receiveShadow = true; o.add(f); dial.add(o); return { f, was: '0', k: 1 }; }); d.slab.add(dial);
      W.parts.push(dt => {
        const i = X.next(), ms = X.left(i), shut = ms > 0;
        if (shut === d.isOpen && G.state !== 'travel') { const now = G.calm || G.state === 'title'; if (shut) d.close(now); else { d.open(now); if (G.state === 'play') G.toast(X.news(i)); } }
        if (d.isOpen) return; const s = X.clock(ms).replace(/:/g, '').slice(-6); figs.forEach((q, n) => { if (q.was !== s[n]) { q.was = s[n]; q.f.geometry = CS.figures(s[n]).geo; q.k = G.calm ? 1 : 0; } q.k = Math.min(1, q.k + dt * 7); q.f.scale.y = 0.72 + 0.28 * ease.out(q.k); });
        const p = G.player.pos; if (G.playing() && Math.hypot(p.x - d.o.x, p.z - d.o.z) < 8) G.tip('shut', X.news(i) + (X.top() ? ' You still have your ' + X.top().amount + '.' : ''));
      });
      W.uses.push({ x: d.front.x, y: d.o.y, z: d.front.z, r: 3, top: 0.5, verb: 'Levels', ready: () => !d.isOpen, label: () => 'Play another level', act: () => X.open() });
    };

    /* ---------- remembering it ---------- */
    X.pack = () => X.runs;
    X.tidy = s => {
      const o = s && typeof s === 'object' ? s : {}, b = o.best && typeof o.best === 'object' ? o.best : {}, best = {};
      for (let i = 0; i < N; i++) if (Number.isInteger(b[i]) && b[i] > 0) best[i] = b[i];
      return { clear: Array.isArray(o.clear) ? [...new Set(o.clear)].filter(i => Number.isInteger(i) && i >= 0 && i < N) : [], best };
    };
    X.restore = s => { X.runs = s; if (mark) mark(); };
    /* level i is cleared. Returns true the first time */
    X.bring = i => { if (done(i)) return false; X.runs.clear.push(i); if (gate[i]) { if (forfeit(raw(i))) Object.assign(gate[i], { until: 0, lives: 3 }); else delete gate[i]; note(); } if (mark) mark(); return true; };

    /* ---------- the pieces the panel and the popup are made of ---------- */
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const button = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', () => { G.sfx('ui'); fn(); }); return b; };
    const anchor = (text, cls, href) => { const a = el('a', cls, text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
    /* once the codes are real, this puts one straight into the basket */
    const link = p => (live() && code(p) ? O.home + '/discount/' + encodeURIComponent(code(p)) : O.home);
    function copyText(t, end) {
      const old = () => { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* not allowed */ } a.remove(); end(ok); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => end(true), old); else old();
    }
    /* a code with a button that copies it */
    function codeBox() {
      const box = el('div', 'code'), k = el('p', 'k'), b = el('b'), copy = el('button', '', 'Copy'); let t = 0; copy.type = 'button'; box.append(k, b, copy);
      copy.addEventListener('click', () => { G.sfx('ui'); copyText(b.textContent, ok => { copy.textContent = ok ? 'Copied' : 'Press and hold the code to copy it'; clearTimeout(t); t = setTimeout(() => { copy.textContent = 'Copy'; }, 2200); }); });
      return { box, set(p) { const c = code(p); box.hidden = !c; k.textContent = live() ? 'Your code' : 'Sample code, not live yet'; b.textContent = c; b.className = c.length > 11 ? 'long' : ''; copy.textContent = 'Copy'; copy.setAttribute('aria-label', 'Copy ' + c); } };
    }

    /* ---------- the panel: all six levels ---------- */
    const steps = $('steps'), panel = $('ladder'), rows = Array.from({ length: N }, (_, i) => {
      const p = raw(i), li = el('li', p ? 'win' : ''), t = el('div', 't'), s = el('i'), amount = el('div', 'amount'), c = codeBox(), go = button('Play', '', () => X.play(i));
      t.append(el('b', '', 'Level ' + (i + 1)), s); if (p) { amount.setAttribute('role', 'img'); amount.setAttribute('aria-label', p.amount); li.append(t, amount, go, c.box); } else li.append(t, go);
      steps.append(li); return { li, s, amount, c, go, p, i };
    });
    const fill = () => {
      const first = X.next(), top = X.top(); for (const r of rows) {
        const won = done(r.i), wait = X.left(r.i), on = X.open1(r.i) && !wait, best = X.runs.best[r.i], past = r.p && !X.beats(r.p) && r.p !== top;      // past: a higher prize has taken its place
        r.li.classList.toggle('done', won); r.li.classList.toggle('shut', !on); r.s.textContent = won && past && !forfeit(r.p) ? 'Replaced by ' + top.amount : won ? 'Cleared' + (best ? ', best ' + dots(best) + ' points' : '') : on ? 'Ready to play' + (forfeit(r.p) ? ', without the ' + r.p.amount : '') : wait ? 'Opens again in ' + X.clock(wait) : 'Opens after level\u00A0' + r.i; r.wait = wait > 0;
        r.go.textContent = won ? 'Play again' : 'Play'; r.go.setAttribute('aria-label', (won ? 'Play level ' : 'Play level ') + (r.i + 1) + (won ? ' again' : '')); r.go.hidden = !on; r.go.className = r.i === first && !X.all() ? 'main' : '';
        if (r.p) { r.c.set(r.p === top ? r.p : null); r.amount.setAttribute('aria-label', r.p.amount + (forfeit(r.p) ? ', no longer on offer' : past ? ', replaced by ' + top.amount : '')); G.show.put(r.amount, r.p.amount, { clip: steps, dim: past ? 0.66 : 0 }); }
      }
    };
    X.open = () => {
      fill(); G.showPanel('ladder'); G.show.on(panel, NAVY); steps.scrollTop = 0; const n = X.all() ? 0 : X.next(); rows[n].li.scrollIntoView({ block: 'nearest' }); rows[rows[n].go.hidden && n ? n - 1 : n].go.focus({ preventScroll: true });
    };
    X.shut = () => { rows.forEach(r => G.show.drop(r.amount)); G.show.drop(kept); G.show.on(null); };
    $('ladder-x').addEventListener('click', () => { G.sfx('ui'); G.hidePanel(); });
    X.play = i => { G.hidePanel(); if (document.activeElement) document.activeElement.blur(); G.arcade.start(i); };

    /* ---------- the card for a lost game: what you have won before is still yours, and if the level has closed, how long for ---------- */
    const card = $('over'), keep = $('over-p'), kept = el('div', 'amount'), own = codeBox(); kept.setAttribute('role', 'img'); keep.append(el('p', '', 'You still have'), kept, own.box);
    const shutFor = $('over-w'), says = el('span'), time = el('b'), retry = $('retry'), quit = $('quit'); shutFor.append(says, time); let lost = -1;
    /* closed: the time runs, and the way out is the main button. Once it is over, or if the level never closes, you can try again */
    const wait = () => { const ms = X.left(lost), shut = ms > 0; if (shut) time.textContent = X.clock(ms); if (shutFor.hidden !== shut && retry.hidden === shut) return; shutFor.hidden = !shut; retry.hidden = shut; says.textContent = 'Level\u00A0' + (lost + 1) + ' opens again in'; quit.textContent = shut ? 'Back to the town' : 'Leave the level'; quit.className = shut ? 'big' : 'plain'; (shut ? quit : retry).focus({ preventScroll: true }); };
    X.keep = i => { const p = X.top(); lost = i; shutFor.hidden = retry.hidden = false; wait(); keep.hidden = !p; own.set(p); G.show.on(card, NAVY); if (p) { kept.setAttribute('aria-label', p.amount); G.show.put(kept, p.amount, { clip: card, dim: 0 }); } };

    /* the times on the panels run on while the game stands still behind them */
    setInterval(() => { if (G.panel === 'over') wait(); else if (G.panel === 'ladder') for (const r of rows) if (r.wait) { const ms = X.left(r.i); if (ms) r.s.textContent = 'Opens again in ' + X.clock(ms); else fill(); } }, 200);

    /* ---------- the popup after a level ----------
       It opens in the town itself, which goes on around you: you hold up what you have won, and its code is beside you.
       The prize it replaces is still in your hands when the new one comes up and knocks it over your shoulder.
       A level without a prize gives you a big mint to hold up. o: { again: it was cleared before, line: how it went } */
    const pop = $('prize'), name = el('h3', 'name'), line = el('p', 'line'), got = codeBox(), row = el('div', 'row'); { const t = el('div', 'text'); t.append(name, line, got.box, row); pop.append(t); }
    let big = null;
    /* a soft patch behind it: blue by day, because the numbers are white, and a glow by night */
    const spot = stops => { const c = CS.canvas(128, 128), g = c.getContext('2d'), a = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([k, v]) => a.addColorStop(k, 'rgba(255,255,255,' + v + ')')); g.fillStyle = a; g.fillRect(0, 0, 128, 128); return CS.texture(c); };
    const glow = spot([[0, 0.75], [0.4, 0.3], [1, 0]]), patch = spot([[0, 0.96], [0.5, 0.86], [0.72, 0.4], [1, 0]]), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: CS.color('#6FC4FF').clone(), transparent: true, depthWrite: false, fog: false }));
    const mint = () => { const g = new THREE.Group(), m = new THREE.Mesh(big || (big = CS.paint(new THREE.TorusGeometry(0.62, 0.3, 18, 44), (x, y) => CS.mix('#0FBFA0', '#8CF9E4', smooth(-0.8, 0.8, y)))), CS.figureMat()); m.userData.keep = true; m.castShadow = true; g.add(m); return g; };
    const gone = () => { if (!up) return; up.at.remove(up.root); up = null; };
    X.busy = () => !!up;
    X.prize = (i, o) => {
      gone(); const top = X.top(), p = X.at(i) === top ? top : null, old = p && !o.again ? list.filter(q => q.level < p.level && done(q.level - 1)).pop() : null, C = G.cam, n = X.next(), more = !X.all(), closed = X.left(n) > 0, on = more && !closed, to = more && X.toward(n), shut = then => { if (up && up.t > 0.7 && !up.off) { X.putAway(); if (then) then(); } };
      name.textContent = p ? (o.again ? p.amount + ' is already yours' : 'You\u2019ve won ' + p.amount) : 'Level ' + (i + 1) + ' cleared';
      line.textContent = [old ? 'It replaces your ' + old.amount + '.' : o.line, !p && top ? 'You still have your ' + top.amount + '.' : '', !more ? 'That\u2019s all ' + N + '\u00A0levels cleared.' : closed ? X.news(n) : X.beats(to) ? 'Next up: ' + to.amount + (to.level === n + 1 ? '' : ' at level\u00A0' + to.level) + '.' : ''].filter(Boolean).join(' ');
      got.set(p); pop.classList.toggle('coded', !!code(p));
      const back = button('Back to the town', on ? 'plain' : 'big', () => shut()), shop = p && live() ? anchor('Use it in the shop', 'plain', link(p)) : null, go = on ? button('Play level ' + (n + 1), 'big', () => shut(() => X.play(n))) : back;
      row.replaceChildren(...[go, on ? back : null, shop].filter(Boolean));
      G.scene.on('prize'); C.room(); C.shift(C.tall ? 0 : -0.15, C.tall ? -0.2 : 0); if (document.pointerLockElement) document.exitPointerLock();
      const root = new THREE.Group(), model = p ? CS.makeAmount(p.amount) : mint(), was = old && !G.calm ? CS.makeAmount(old.amount) : null, dark = G.night > 0.5, hm = halo.material; hm.map = dark ? glow : patch; hm.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending; hm.color.copy(CS.color(dark ? '#6FC4FF' : '#0A7FE6')); halo.scale.setScalar(0.01); halo.position.set(0, 0, -2.2);
      root.add(halo, model); if (was) { was.scale.setScalar(0.001); root.add(was); } G.here.root.add(root); up = { root, model, was, had: !!was, wait: was ? 0.5 : 0, go: 0, at: G.here.root, t: 0, off: 0, hit: false, wide: dark ? 7 : 5.6, size: p ? 1.3 : 0.86, spin: !p }; root.traverse(q => { if (q.isMesh) q.frustumCulled = false; });
      pop.hidden = false; pop.setAttribute('aria-label', name.textContent); pop.scrollTop = 0; void pop.offsetWidth; pop.classList.add('in'); G.audio.duck(0.45); G.player.ghost.kick(5); G.sfx('collect'); go.focus({ preventScroll: true });
    };
    X.putAway = () => { if (!up || up.off) return; up.off = 0.001; pop.classList.remove('in'); setTimeout(() => { if (!up || up.off) pop.hidden = true; }, 260); if (document.activeElement) document.activeElement.blur(); G.cam.shift(0, 0); G.audio.duck(1); G.sfx('pick'); if (G.state === 'prize') G.scene.off(); };
    /* every frame: it rises out of your hands, sways, and goes back into your pack at the end */
    X.lift = dt => {
      if (!up) return; const u = up, p = G.player.pos, rise = q => (q <= 0 ? 0 : 1 + 2.4 * Math.pow(q - 1, 3) + 1.4 * Math.pow(q - 1, 2)), k = clamp((u.t - 0.1 - u.wait) / 0.7), first = u.had ? rise(clamp((u.t - 0.05) / 0.4)) : 0; u.t += dt; if (u.off) u.off += dt / 0.34;
      const stay = u.off ? 1 - ease.inOut(clamp(u.off)) : 1, z = Math.max(0.001, rise(k) * stay), high = u.had ? stay : z, s = Math.max(0, u.t - 1.1 - u.wait); u.root.position.set(p.x, p.y + lerp(1.2, 3.12, high) + Math.sin(u.t * 1.7) * 0.06 * high, p.z); u.model.position.y = u.had ? lerp(-1.92, 0, rise(k)) : 0; u.root.rotation.set(-0.08, G.cam.yaw, 0, 'YXZ'); u.model.scale.setScalar(z * u.size);
      u.model.rotation.y = (G.calm ? -0.3 : u.spin ? s * 0.8 : -Math.sin(s * 0.9) * 0.42) - (G.calm ? 0 : Math.pow(1 - k, 2) * TAU); halo.scale.setScalar(Math.max(z, first * stay) * (u.wide + Math.sin(u.t * 2.2) * 0.2)); halo.material.opacity = lerp(0.9, 1, G.night);
      if (!u.hit && k > 0.55) { u.hit = true; G.sfx('win'); G.pulse(p.x, p.y, p.z, 1); G.lens.ring(p.x, p.y + 3, p.z, 0.7); G.fx.puff(p.x, p.y + 3, p.z, { n: 18, v: 6, up: 2.5, s: 0.24, life: 0.8, c: MINT, fall: 9 }); G.fx.puff(p.x, p.y + 3, p.z, { n: 10, v: 4, up: 2, s: 0.3, life: 0.6, c: '#FFFFFF', fall: 6 }); }
      if (u.was) {
        const m = u.was; if (!u.go && k > 0.08) { u.go = 0.001; G.sfx('boing'); } if (u.go) u.go += dt; const g = u.go, left = 1 - clamp((g - 0.74) / 0.28);
        m.position.set(-5.2 * g, (g ? 0 : lerp(-1.92, 0, first)) + 8.6 * g - 10.5 * g * g, -3.4 * g); m.rotation.set(-2.2 * g, g ? -3 * g : -0.3, 5.5 * g); m.scale.setScalar(Math.max(0.001, (g ? left : first) * stay * u.size));
        if (left <= 0) { const q = m.getWorldPosition(new THREE.Vector3()); G.fx.puff(q.x, q.y, q.z, { n: 9, v: 3, up: 1.6, s: 0.26, life: 0.6 }); u.root.remove(m); u.was = null; }
      }
      if (u.off >= 1) gone();
    };
    return X;
  };
})();
