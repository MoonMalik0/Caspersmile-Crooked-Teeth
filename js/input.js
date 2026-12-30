/* Keyboard, mouse, touch and gamepad, all turned into the same few values. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp } = CS;
  const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  const JUMP = ['Space'], DASH = ['KeyF', 'ShiftLeft', 'ShiftRight'], USE = ['KeyE', 'Enter'];

  CS.makeInput = function (view, G) {
    const I = { free: CS.store.get('free', false), any: false, moved: 0 };
    const keys = new Set(), now = { jump: false, dash: false, use: false }, held = { key: false, pad: false, thumb: false };
    let mx = 0, my = 0, stick = null, look = null, was = [], swipe = null, swiped = null, padWay = '';
    const live = () => !G.paused && (G.state === 'play' || G.state === 'level' || G.state === 'pickup' || G.state === 'boss' || G.state === 'finale');
    /* the levels: where the pointer is, and what it has done since the last picture. on: it was used more recently than the keys.
       single: one swipe, one move. sticky: the first finger is a stick, wherever it lands, and a quick tap of it, or a second finger, is the tap */
    const P = (I.ptr = { x: 0, y: 0, seen: false, down: false, on: false, mouse: true }), lv = { tap: false, up: false, dx: 0, dy: 0, any: false }; I.single = I.sticky = false;

    const LETTERS = /^Key[WASDEFMP]$/;                       // always claimed, because Safari on a Mac beeps at keys a page ignores
    const letGo = () => { keys.clear(); held.key = false; };

    addEventListener('keydown', e => {
      if (e.metaKey) return letGo();                         // a Mac never reports a key let go while Cmd is down
      if (e.ctrlKey || e.altKey) return;
      if (LETTERS.test(e.code)) e.preventDefault();
      if (e.code === 'Escape' || e.code === 'KeyP') { if (G.state === 'play' || G.state === 'level' || G.state === 'prize' || G.panel) e.preventDefault(); if (!e.repeat) G.togglePause(); return; }
      if (e.code === 'KeyM') { if (!e.repeat) G.toggleSound(); return; }
      /* how to play: the arrows press the big keys. Every other key belongs to the button */
      if (G.state === 'how' && MOVE[e.code]) { e.preventDefault(); if (!e.repeat) keys.delete(e.code); keys.add(e.code); return; }
      if (!live()) return;
      if (MOVE[e.code] || JUMP.includes(e.code) || e.code === 'Enter') e.preventDefault();
      if (MOVE[e.code]) { if (!e.repeat) keys.delete(e.code); keys.add(e.code); }      // the newest is always last. Repeats count too, so a key still held after Cmd works again
      if (e.repeat) return;
      if (G.state === 'level') { if (MOVE[e.code]) { swiped = MOVE[e.code]; P.on = false; } lv.any = true; }       // so that a tap shorter than one picture still counts
      if (JUMP.includes(e.code)) { now.jump = held.key = I.any = true; }
      if (DASH.includes(e.code)) now.dash = true;
      if (USE.includes(e.code)) now.use = I.any = true;
    });
    addEventListener('keyup', e => { keys.delete(e.code); if (JUMP.includes(e.code)) held.key = false; });
    I.release = () => { keys.clear(); held.key = held.pad = held.thumb = false; now.jump = now.dash = now.use = I.any = false; endStick(); look = swipe = swiped = null; P.down = lv.tap = lv.up = lv.any = false; lv.dx = lv.dy = 0; };
    addEventListener('blur', () => I.release());

    /* ---------- mouse and touch on the world itself ---------- */
    const knob = document.getElementById('stick'), dot = knob.firstElementChild, REACH = 52;
    const endStick = () => { stick = null; knob.hidden = true; }, startStick = e => { stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now(), far: 0 }; knob.hidden = false; knob.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'; dot.style.transform = ''; };
    view.addEventListener('pointerdown', e => {
      if (!live()) return;
      if (G.state === 'level') {
        const thumb = e.pointerType !== 'mouse'; lv.any = true; try { view.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
        if (I.sticky && thumb && !stick) return startStick(e);
        if (!P.down) { Object.assign(P, { x: e.clientX, y: e.clientY, seen: true, down: true, on: true, mouse: !thumb, id: e.pointerId }); lv.tap = true; swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, used: false }; } return;
      }
      if (G.state !== 'play') { I.any = true; return; }
      if (e.pointerType === 'mouse') {
        if (I.free && view.requestPointerLock) { const r = view.requestPointerLock(); if (r && r.catch) r.catch(() => {}); }
        look = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 0.0048 };
      } else if (!stick && e.clientX < innerWidth * 0.46) {
        startStick(e);
      } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 0.0068 };
      try { view.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    });
    view.addEventListener('pointermove', e => {
      if (G.state === 'level' && !(stick && e.pointerId === stick.id)) {
        if (P.down ? e.pointerId === P.id : e.pointerType === 'mouse') { const x = e.clientX - P.x, y = e.clientY - P.y; if (P.down) { lv.dx += x; lv.dy += y; } if (P.down || Math.abs(x) + Math.abs(y) > 1) P.on = true; Object.assign(P, { x: e.clientX, y: e.clientY, seen: true, mouse: e.pointerType === 'mouse' }); }
        /* each time the thumb has gone far enough one way, that is a turn. It need not be lifted in between, unless one swipe is one move */
        if (swipe && e.pointerId === swipe.id && !(I.single && swipe.used)) {
          const x = e.clientX - swipe.x, y = e.clientY - swipe.y, a = Math.abs(x), b = Math.abs(y);
          if (Math.max(a, b) > (I.single ? 26 : 20) && Math.abs(a - b) > 5) { swiped = a > b ? [Math.sign(x), 0] : [0, -Math.sign(y)]; swipe.x = e.clientX; swipe.y = e.clientY; swipe.used = true; }
        }
        return;
      }
      if (document.pointerLockElement === view) { if (live()) G.cam.look(e.movementX * 0.0026, e.movementY * 0.0026); return; }
      if (stick && e.pointerId === stick.id) {
        const x = e.clientX - stick.x, y = e.clientY - stick.y, l = Math.hypot(x, y), k = l > REACH ? REACH / l : 1; stick.far = Math.max(stick.far, l);
        stick.dx = (x * k) / REACH; stick.dy = (y * k) / REACH; dot.style.transform = 'translate(' + x * k + 'px,' + y * k + 'px)';
      } else if (look && e.pointerId === look.id) { G.cam.look((e.clientX - look.x) * look.k, (e.clientY - look.y) * look.k); look.x = e.clientX; look.y = e.clientY; }
    });
    const up = e => { if (P.down && e.pointerId === P.id) { P.down = false; lv.up = true; lv.short = !(swipe && swipe.used); } if (swipe && e.pointerId === swipe.id) swipe = null; if (stick && e.pointerId === stick.id) { if (G.state === 'level' && stick.far < 10 && performance.now() - stick.t < 300) { lv.tap = true; P.mouse = false; } endStick(); } if (look && e.pointerId === look.id) look = null; };
    view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
    view.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && I.free && G.state === 'play' && !G.paused) G.togglePause(); });

    /* ---------- the three touch buttons ---------- */
    const pad = (id, down, upFn) => {
      const b = document.getElementById(id);
      b.addEventListener('pointerdown', e => { e.preventDefault(); I.any = true; b.classList.add('down'); down(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ } });
      const off = () => { b.classList.remove('down'); if (upFn) upFn(); };
      b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', e => e.preventDefault());
    };
    pad('p-jump', () => { now.jump = held.thumb = true; }, () => { held.thumb = false; });
    pad('p-dash', () => { now.dash = true; }); pad('p-use', () => { now.use = true; });

    const dead = v => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);
    let padStep = 0; const hop = w => { const list = [...document.querySelectorAll('button, a')].filter(e => e.offsetParent && !e.disabled && e.closest(G.panel ? '#' + G.panel : G.paused ? '#menu' : ['prize', 'offer', 'how'].includes(G.state) ? '#' + G.state : '#title')), i = list.indexOf(document.activeElement); if (list.length) { const e = list[i < 0 ? 0 : (i + w + list.length) % list.length]; e.focus(); e.scrollIntoView({ block: 'nearest' }); } };
    /* Once per frame. */
    I.poll = function (dt) {
      mx = my = 0;
      for (const k of keys) if (MOVE[k]) { mx += MOVE[k][0]; my += MOVE[k][1]; }
      if (stick) { const l = Math.hypot(stick.dx, stick.dy); if (l > 0.12) { mx = stick.dx; my = -stick.dy; } }
      const list = navigator.getGamepads ? navigator.getGamepads() : [], g = [...list].find(p => p && p.connected && p.mapping === 'standard');
      if (g) {
        const b = i => !!(g.buttons[i] && g.buttons[i].pressed), hit = i => b(i) && !was[i];
        const x = dead(g.axes[0]), y = dead(g.axes[1]); if (x || y) { mx = x; my = -y; }
        const px = (b(15) ? 1 : 0) - (b(14) ? 1 : 0), py = (b(12) ? 1 : 0) - (b(13) ? 1 : 0); if (px || py) { mx = px; my = py; }
        if (live() && G.state === 'play') G.cam.look(dead(g.axes[2]) * 2.7 * dt, dead(g.axes[3]) * 1.9 * dt);
        if (live()) { if (G.state === 'level') { const w = Math.hypot(mx, my) < 0.5 ? '' : Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 'e' : 'w') : my > 0 ? 'n' : 's'; if (w && w !== padWay) { swiped = { e: [1, 0], w: [-1, 0], n: [0, 1], s: [0, -1] }[w]; P.on = false; } if (w || hit(0)) lv.any = true; padWay = w; } if (hit(0)) now.jump = I.any = true; if (hit(1) || hit(2) || hit(7)) now.dash = true; if (hit(3)) now.use = I.any = true; }
        /* on a panel, the popup or a screen before the game: left and right go from button to button, A presses one, and on the title it plays straight away */
        else if (G.panel || G.paused || ['title', 'offer', 'how', 'prize'].includes(G.state)) { const e = document.activeElement, w = Math.abs(mx) + Math.abs(my) < 0.5 ? 0 : Math.abs(mx) > Math.abs(my) ? Math.sign(mx) : -Math.sign(my); if (w && !padStep) hop(w); padStep = w; if (hit(0)) { const q = e && e !== document.body ? e : G.state === 'title' ? document.getElementById('play') : null; if (q) q.click(); } if (hit(1) && (G.panel || G.paused || G.state === 'prize')) G.togglePause(); }
        if (hit(9)) G.togglePause();
        held.pad = b(0); was = g.buttons.map(q => q.pressed);
      } else held.pad = false;
      const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    };
    /* which way is held right now: x to the right, y up */
    I.push = () => ({ x: mx, y: my });
    /* Where the player wants to go, in world directions, for a camera at this yaw. Clears the button presses. */
    I.read = function (yaw) {
      const s = Math.sin(yaw), c = Math.cos(yaw);
      const r = { x: mx * c - my * s, z: -mx * s - my * c, jump: now.jump, hold: held.key || held.pad || held.thumb, dash: now.dash, use: now.use };
      now.jump = now.dash = now.use = false;
      return r;
    };
    /* The same for a level, seen from above by a camera at this yaw. Ways are north 0, east 1, south 2, west 3 and -1 for none.
       x, z: which way is held   way: the way asked for most recently, for as long as it is held   step: only once for each press or swipe
       tap, hold, up: Space, the A button, a click or a touch   short: the touch that ended was not a swipe   key: like tap, but not the mouse   dash   dx, dy: how far the pointer was dragged   any: anything at all */
    const compass = (x, y, s, c) => { const wx = x * c - y * s, wz = -x * s - y * c; return Math.abs(wx) > Math.abs(wz) ? (wx > 0 ? 1 : 3) : wz > 0 ? 2 : 0; };
    I.level = function (yaw) {
      const s = Math.sin(yaw), c = Math.cos(yaw), k = [...keys].pop(), one = swiped; let way = -1; swiped = null; if (k) way = compass(MOVE[k][0], MOVE[k][1], s, c); else if (one) way = compass(one[0], one[1], s, c); else if (Math.hypot(mx, my) >= 0.5) way = compass(mx, my, s, c);
      const q = { x: mx * c - my * s, z: -mx * s - my * c, way, step: one ? compass(one[0], one[1], s, c) : -1, tap: now.jump || now.use || lv.tap, hold: held.key || held.pad || P.down, up: lv.up, short: lv.up && lv.short, dash: now.dash, dx: lv.dx, dy: lv.dy, key: now.jump || now.use || (lv.tap && !P.mouse), any: lv.any || way >= 0 || now.jump || now.use || now.dash, ptr: P };
      now.jump = now.dash = now.use = lv.tap = lv.up = lv.any = false; lv.dx = lv.dy = 0; return q;
    };
    I.skip = () => { const a = I.any; I.any = false; return a; };
    I.setFree = v => { I.free = v; CS.store.set('free', v); if (!v && document.pointerLockElement) document.exitPointerLock(); };
    return I;
  };
})();
