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
    let mx = 0, my = 0, stick = null, look = null, was = [];
    const live = () => !G.paused && (G.state === 'play' || G.state === 'pickup' || G.state === 'finale');

    const LETTERS = /^Key[WASDEFMP]$/;                       // always claimed, because Safari on a Mac beeps at keys a page ignores
    const letGo = () => { keys.clear(); held.key = false; };

    addEventListener('keydown', e => {
      if (e.metaKey) return letGo();                         // a Mac never reports a key let go while Cmd is down
      if (e.ctrlKey || e.altKey) return;
      if (LETTERS.test(e.code)) e.preventDefault();
      if (e.code === 'Escape' || e.code === 'KeyP') { if (G.state === 'play') e.preventDefault(); if (!e.repeat) G.togglePause(); return; }
      if (e.code === 'KeyM') { if (!e.repeat) G.toggleSound(); return; }
      if (!live()) return;
      if (MOVE[e.code] || JUMP.includes(e.code) || e.code === 'Enter') e.preventDefault();
      if (MOVE[e.code]) keys.add(e.code);                    // repeats count too, so a key still held after Cmd works again
      if (e.repeat) return;
      if (JUMP.includes(e.code)) { now.jump = held.key = I.any = true; }
      if (DASH.includes(e.code)) now.dash = true;
      if (USE.includes(e.code)) now.use = I.any = true;
    });
    addEventListener('keyup', e => { keys.delete(e.code); if (JUMP.includes(e.code)) held.key = false; });
    I.release = () => { keys.clear(); held.key = held.pad = held.thumb = false; now.jump = now.dash = now.use = I.any = false; endStick(); look = null; };
    addEventListener('blur', () => I.release());

    /* ---------- mouse and touch on the world itself ---------- */
    const knob = document.getElementById('stick'), dot = knob.firstElementChild, REACH = 52;
    const endStick = () => { stick = null; knob.hidden = true; };
    view.addEventListener('pointerdown', e => {
      if (!live()) return;
      if (G.state !== 'play') { I.any = true; return; }
      if (e.pointerType === 'mouse') {
        if (I.free && view.requestPointerLock) { const r = view.requestPointerLock(); if (r && r.catch) r.catch(() => {}); }
        look = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 0.0048 };
      } else if (!stick && e.clientX < innerWidth * 0.46) {
        stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
        knob.hidden = false; knob.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)'; dot.style.transform = '';
      } else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY, k: 0.0068 };
      try { view.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    });
    view.addEventListener('pointermove', e => {
      if (document.pointerLockElement === view) { if (live()) G.cam.look(e.movementX * 0.0026, e.movementY * 0.0026); return; }
      if (stick && e.pointerId === stick.id) {
        const x = e.clientX - stick.x, y = e.clientY - stick.y, l = Math.hypot(x, y), k = l > REACH ? REACH / l : 1;
        stick.dx = (x * k) / REACH; stick.dy = (y * k) / REACH; dot.style.transform = 'translate(' + x * k + 'px,' + y * k + 'px)';
      } else if (look && e.pointerId === look.id) { G.cam.look((e.clientX - look.x) * look.k, (e.clientY - look.y) * look.k); look.x = e.clientX; look.y = e.clientY; }
    });
    const up = e => { if (stick && e.pointerId === stick.id) endStick(); if (look && e.pointerId === look.id) look = null; };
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
    /* Once per frame. */
    I.poll = function (dt) {
      mx = my = 0;
      for (const k of keys) if (MOVE[k]) { mx += MOVE[k][0]; my += MOVE[k][1]; }
      if (stick) { const l = Math.hypot(stick.dx, stick.dy); if (l > 0.12) { mx = stick.dx; my = -stick.dy; } }
      const list = navigator.getGamepads ? navigator.getGamepads() : [], g = [...list].find(p => p && p.connected && p.mapping === 'standard');
      if (g) {
        const b = i => !!(g.buttons[i] && g.buttons[i].pressed), hit = i => b(i) && !was[i];
        const x = dead(g.axes[0]), y = dead(g.axes[1]); if (x || y) { mx = x; my = -y; }
        if (live() && G.state === 'play') G.cam.look(dead(g.axes[2]) * 2.7 * dt, dead(g.axes[3]) * 1.9 * dt);
        if (live()) { if (hit(0)) now.jump = I.any = true; if (hit(1) || hit(2) || hit(7)) now.dash = true; if (hit(3)) now.use = I.any = true; }
        if (hit(9)) G.togglePause();
        held.pad = b(0); was = g.buttons.map(q => q.pressed);
      } else held.pad = false;
      const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    };
    /* Where the player wants to go, in world directions, for a camera at this yaw. Clears the button presses. */
    I.read = function (yaw) {
      const s = Math.sin(yaw), c = Math.cos(yaw);
      const r = { x: mx * c - my * s, z: -mx * s - my * c, jump: now.jump, hold: held.key || held.pad || held.thumb, dash: now.dash, use: now.use };
      now.jump = now.dash = now.use = false;
      return r;
    };
    I.skip = () => { const a = I.any; I.any = false; return a; };
    I.setFree = v => { I.free = v; CS.store.set('free', v); if (!v && document.pointerLockElement) document.exitPointerLock(); };
    return I;
  };
})();
