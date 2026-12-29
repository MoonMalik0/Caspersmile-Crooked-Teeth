/* The aligners. Each one waits in its open case. In the town they close up when it is the wrong time of day. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, damp, smooth, ease } = CS;

  /* The town's twelve. The order here is only for saving. Players can find them in any order. */
  CS.ITEM_KEYS = ['square', 'garden', 'roof', 'isle', 'quarry', 'brush', 'floss', 'falls', 'moon', 'stones', 'snore', 'lamps'];

  /* o.keys: the names used for saving. o.specs[key]: { kind: 'day' or 'night', place, pos(), unlocked(), hint(), locked() }.
     unlocked: it doesn't exist until this is true, and hint() is where the sense pulse points meanwhile.
     locked: it can be seen but not taken, because it is in a cage. guard: false if nobody should stand watch round it (danger.js). o.icons: sun and moon pictures, only the town needs them. */
  CS.buildItems = function (scene, o, G) {
    const beamGeo = new THREE.CylinderGeometry(0.75, 1.15, 26, 28, 1, true).translate(0, 13, 0);
    /* added light shows up at night but bleaches out in daylight, so the day beam is painted on instead */
    const beamMat = (color, night) => new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 }, uC: { value: CS.color(color).clone() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: night ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.); vV = -m.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vN, vV; uniform float uA; uniform vec3 uC; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC, pow(clamp(1. - vUv.y, 0., 1.), 2.) * f * f * uA); }'
    });
    const iconMat = o.icons ? [0, 1].map(i => { const t = o.icons.clone(); t.repeat.set(0.5, 1); t.offset.set(i * 0.5, 0); t.needsUpdate = true; return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }); }) : null;

    /* a soap bubble keeps each one clean until somebody comes close */
    const film = new THREE.IcosahedronGeometry(1.75, 5);
    const list = o.keys.map((key, id) => {
      const d = o.specs[key], night = d.kind === 'night', root = new THREE.Group(), spin = new THREE.Group();
      const box = CS.makeCase(2.55), al = CS.makeAligner({ alpha: 0.34, edge: 0.95, tint: night ? '#B9B6FF' : '#8FD6FF', rim: night ? '#F1F0FF' : '#0A8DF5' });
      al.material.uniforms.uGlow.value = 0.3; box.mat.uniforms.uGlow.value = 0.12;
      spin.add(box.group, al); root.add(spin); spin.scale.setScalar(1.2); box.group.position.z = al.position.z = 0; box.group.position.set(0, -0.55, 0.68);
      const beam = new THREE.Mesh(beamGeo, beamMat(night ? '#8E97FF' : '#2F9BFF', night)); beam.renderOrder = 9; root.add(beam);
      let icon = null; if (iconMat) { icon = new THREE.Sprite(iconMat[night ? 1 : 0]); icon.scale.setScalar(0.95); icon.position.y = 1.9; icon.renderOrder = 10; root.add(icon); }
      const skin = new THREE.Mesh(film, CS.glass({ color: night ? '#B9B6FF' : '#38A9FF', mid: night ? 0.05 : 0.1, edge: night ? 0.78 : 0.95, pow: night ? 2.4 : 2, film: 0.3, wob: 0.035, soft: 0.4 })); skin.renderOrder = 8; skin.position.y = 0.1; root.add(skin);
      scene.add(root);
      return { id, key, d, night, root, spin, box, al, beam, icon, skin, pop: 0, found: false, awake: 0, sensed: 0, t: id * 1.7, fly: 0, pos: new THREE.Vector3() };
    });

    const from = new THREE.Vector3(), to = new THREE.Vector3();
    const api = {
      list,
      ready: q => !q.found && (!q.d.unlocked || q.d.unlocked()),
      /* in its own part of the day. Only the town has day and night. */
      inTime: q => !iconMat || (q.night ? G.night > 0.7 : G.night < 0.3),
      nearest(p) {
        let best = null, bd = 1e9;
        for (const q of list) { if (q.found || !api.inTime(q)) continue; const w = api.where(q), d = Math.hypot(w.x - p.x, w.z - p.z); if (d < bd) { bd = d; best = q; } }
        return best && { o: best, d: bd, at: api.where(best) };
      },
      where: q => (api.ready(q) || !q.d.hint ? q.d.pos() : q.d.hint()),
      hide(q) { q.found = true; q.root.visible = false; },
      update(dt) {
        const p = G.player.pos;
        for (const q of list) {
          if (q.fly) { api.flyStep(q, dt); continue; }
          if (q.found) continue;
          const show = api.ready(q); q.root.visible = show; if (!show) continue;
          q.t += dt; q.pos.copy(q.d.pos());
          const awake = api.inTime(q); q.awake = damp(q.awake, awake ? 1 : 0, 4.5, dt);
          q.root.position.copy(q.pos); q.root.position.y += Math.sin(q.t * 1.7) * 0.13;
          const d = q.pos.distanceTo(to.set(p.x, p.y + 0.9, p.z));
          q.spin.rotation.y += dt * (0.55 + smooth(9, 2, d) * 1.4) * lerp(0.35, 1, q.awake);
          q.box.open(q.awake); q.box.fade(lerp(0.5, 1, q.awake));
          q.al.visible = q.awake > 0.05; q.al.scale.setScalar(Math.max(0.01, q.awake * 1.35)); q.al.position.set(0, lerp(-0.45, 0.98, q.awake) + Math.sin(q.t * 1.7 + 1) * 0.06, -0.12 * q.awake); q.al.rotation.x = 0.6 * q.awake;
          /* it pops when you are nearly there and its guards have gone, and grows back when you leave */
          const held = q.held && q.held(), near = awake && d < 5.5 && G.playing() && !held; if (held && awake && d < 11 && G.playing()) G.tip('guards', G.ui.touch ? 'Its guards come first. Tap Dash to run into them, or land on them.' : 'Its guards come first. Press F to dash into them, or land on them.'); if (near && !q.pop) { q.pop = 1; G.sfx('pop'); if (G.fx.spray) G.fx.spray({ x: q.pos.x, y: q.pos.y + 0.1, z: q.pos.z, n: 22, life: 0.7, shape: 'bubble', size: [0.3, 0.12], v: [0, 0.8, 0], fan: 1.4, r: 1.6, out: 2.6, tall: 0.6, up: -4, wob: 0.2, color: ['#FFFFFF', q.night ? '#C9C4FF' : '#A9DEFF'], a: 0.9, soft: 0.2, spin: 0, fade: [0.02, 0.6] }); } else if (!near && q.pop && d > 11) q.pop = 0;
          { const u = q.skin.material.uniforms, a = damp(u.uA.value, q.pop ? 0 : awake ? 1 : 0.35, q.pop ? 14 : 2.5, dt); u.uA.value = a; q.skin.visible = a > 0.02; q.skin.scale.setScalar(q.pop ? 1.22 - a * 0.22 : 0.9 + a * 0.1); }
          q.sensed = Math.max(0, q.sensed - dt);
          const want = q.awake * (0.12 * smooth(60, 22, d) + 0.75 * clamp(q.sensed)) * smooth(1.2, 5, d);
          q.beam.material.uniforms.uA.value = damp(q.beam.material.uniforms.uA.value, want, 4, dt); q.beam.visible = q.beam.material.uniforms.uA.value > 0.004;
          if (q.icon) { q.icon.material.opacity = 1; q.icon.visible = q.awake < 0.5 && d < 26; q.icon.scale.setScalar(0.95 * (1 - q.awake)); }
          if (awake && q.awake > 0.6 && d < CS.MOVE.reach && G.canCollect() && !held && !(q.d.locked && q.d.locked())) G.collect(q);
          else if (!awake && d < 3.2) G.tip('sleep' + q.id, q.night ? 'A Nightlong aligner. It only opens after dark.' : 'An All-Day aligner. It only opens in daylight.');
        }
      },
      /* the aligner leaves its case and lands in the backpack */
      take(q) { q.fly = 0.0001; q.found = true; q.beam.visible = q.skin.visible = false; if (q.icon) q.icon.visible = false; q.start = q.al.getWorldPosition(new THREE.Vector3()); scene.attach(q.al); },
      flyStep(q, dt) {
        q.fly += dt / 0.95; const k = clamp(q.fly), e = ease.inOut(k), pk = G.player.ghost.pack.group;
        to.set(0, 0.35, -0.7); pk.localToWorld(to); from.copy(q.start);
        q.al.position.lerpVectors(from, to, e); q.al.position.y += Math.sin(k * Math.PI) * 1.9; q.al.rotation.y += dt * 9; q.al.scale.setScalar(lerp(1.62, 0.5, e));
        q.box.open(1 - ease.out(clamp(k * 1.5))); const s = 1 - ease.in(clamp(k * 1.25 - 0.25)); q.spin.scale.setScalar(Math.max(0.001, 1.2 * s));
        if (k >= 1) { q.fly = 0; scene.remove(q.al); q.root.visible = false; q.done && q.done(); }
      }
    };
    return api;
  };
})();
