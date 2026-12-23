/* What you can stand on and bump into.
   Shapes: cyl { x, z, r, y0, y1 }, box { x, z, hx, hz, yaw, y0, y1 }, tooth { house }.
   Flags: on (false = ignore), oneWay (stand on it, pass through from below), thin (the camera ignores it). */
(function () {
  'use strict';
  const CS = window.CS;
  const list = [], STEP = 0.55;
  const v = new THREE.Vector3(), w = new THREE.Vector3();

  const boxLocal = (c, x, z) => {
    const cs = Math.cos(c.yaw || 0), sn = Math.sin(c.yaw || 0), dx = x - c.x, dz = z - c.z;
    return [cs * dx - sn * dz, sn * dx + cs * dz, cs, sn];
  };

  CS.col = {
    list, STEP,
    add(c) { if (c.on === undefined) c.on = true; list.push(c); return c; },

    /* Highest surface at (x, z) that is no more than a step above y. */
    floor(x, z, y) {
      let best = CS.heightAt(x, z), who = null;
      if (best > y + STEP) best = Math.min(best, y + STEP);        // never fall through the ground
      for (const c of list) {
        if (!c.on) continue;
        let top = -Infinity;
        if (c.type === 'cyl') {
          const dx = x - c.x, dz = z - c.z, r = c.r + 0.18;
          if (dx * dx + dz * dz < r * r) top = c.y1;
        } else if (c.type === 'box') {
          const l = boxLocal(c, x, z);
          if (Math.abs(l[0]) < c.hx + 0.1 && Math.abs(l[1]) < c.hz + 0.1) top = c.y1;
        } else {
          const h = c.house, b = h.base, dx = x - b.x, dz = z - b.z;
          if (dx * dx + dz * dz > 170 || y < 5) continue;
          v.set(x, y, z).applyMatrix4(h.inv);
          const r = CS.toothRoof(h.T, h.w, h.d, h.h, v.x, v.z);
          if (r > -100) top = w.set(v.x, r, v.z).applyMatrix4(h.tilt.matrixWorld).y;
        }
        if (top > best && top <= y + STEP) { best = top; who = c; }
      }
      return { y: best, c: who };
    },

    /* Pushes a standing cylinder (radius r, from feet to head) out of walls. Returns the last shape hit. */
    push(p, r, feet, head) {
      let hit = null;
      for (const c of list) {
        if (!c.on || c.oneWay) continue;
        if (c.type === 'cyl') {
          if (feet > c.y1 - STEP * 0.6 || head < c.y0) continue;
          const dx = p.x - c.x, dz = p.z - c.z, R = c.r + r, d2 = dx * dx + dz * dz;
          if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-4; p.x = c.x + (dx / d) * R; p.z = c.z + (dz / d) * R; hit = c; }
        } else if (c.type === 'box') {
          if (feet > c.y1 - STEP * 0.6 || head < c.y0) continue;
          const [lx, lz, cs, sn] = boxLocal(c, p.x, p.z), qx = CS.clamp(lx, -c.hx, c.hx), qz = CS.clamp(lz, -c.hz, c.hz);
          let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez);
          if (d >= r) continue;
          let ox, oz;
          if (d > 1e-5) { ox = qx + (ex / d) * r; oz = qz + (ez / d) * r; }
          else { const gx = c.hx - Math.abs(lx), gz = c.hz - Math.abs(lz); if (gx < gz) { ox = Math.sign(lx || 1) * (c.hx + r); oz = lz; } else { ox = lx; oz = Math.sign(lz || 1) * (c.hz + r); } }
          p.x = c.x + cs * ox + sn * oz; p.z = c.z - sn * ox + cs * oz; hit = c;
        } else {
          const h = c.house, b = h.base, dx = p.x - b.x, dz = p.z - b.z;
          if (dx * dx + dz * dz > 170) continue;
          const top = h.h * (1 - h.T.rv) - STEP * 0.7;
          v.set(p.x, feet, p.z).applyMatrix4(h.inv);
          if (v.y > top || v.y < -4) continue;
          v.set(p.x, feet + 0.7, p.z).applyMatrix4(h.inv);
          const k = CS.clamp(v.y / h.h), A = (h.w / 2) * h.T.ws(k) + r, B = (h.d / 2) * h.T.ds(k) + r, n = h.T.n;
          let lx = v.x, lz = v.z, moved = false;
          for (let i = 0; i < 3; i++) {
            const u = Math.abs(lx / A), q = Math.abs(lz / B), g = Math.pow(u, n) + Math.pow(q, n);
            if (g >= 1) break;
            const f = Math.pow(g, 1 / n), s = g > 1e-6 ? Math.pow(g, 1 / n - 1) : 1;
            let gx = (s * Math.pow(u, n - 1) * Math.sign(lx)) / A, gz = (s * Math.pow(q, n - 1) * Math.sign(lz)) / B, m = gx * gx + gz * gz;
            if (m < 1e-6) { gx = 0; gz = 1 / B; m = gz * gz; }
            lx += (gx * (1 - f)) / m; lz += (gz * (1 - f)) / m; moved = true;
          }
          if (moved) { w.set(lx, v.y, lz).applyMatrix4(h.tilt.matrixWorld); p.x = w.x; p.z = w.z; hit = c; }
        }
      }
      return hit;
    },

    /* Is this point inside something solid? Used to keep the camera out of walls. */
    solid(x, y, z) {
      if (y < CS.heightAt(x, z) + 0.45) return true;
      for (const c of list) {
        if (!c.on || c.thin || c.oneWay) continue;
        if (c.type === 'cyl') {
          if (y < c.y0 || y > c.y1 + 0.3) continue;
          const dx = x - c.x, dz = z - c.z, r = c.r + 0.35;
          if (dx * dx + dz * dz < r * r) return true;
        } else if (c.type === 'box') {
          if (y < c.y0 || y > c.y1 + 0.3) continue;
          const l = boxLocal(c, x, z);
          if (Math.abs(l[0]) < c.hx + 0.35 && Math.abs(l[1]) < c.hz + 0.35) return true;
        } else {
          const h = c.house, b = h.base, dx = x - b.x, dz = z - b.z;
          if (dx * dx + dz * dz > 170 || y > 22) continue;
          v.set(x, y, z).applyMatrix4(h.inv);
          if (v.y > h.h * 1.12 + 0.3 || v.y < -2) continue;
          const k = CS.clamp(v.y / h.h), A = (h.w / 2) * h.T.ws(k) + 0.35, B = (h.d / 2) * h.T.ds(k) + 0.35;
          if (Math.pow(Math.abs(v.x / A), h.T.n) + Math.pow(Math.abs(v.z / B), h.T.n) < 1) return true;
        }
      }
      return false;
    }
  };
})();
