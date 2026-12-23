/* The twelve aligners. Each one waits in its open case, and closes up when it is the wrong time of day. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, damp, smooth, ease } = CS;

  /* The order here is only for saving. Players can find them in any order. */
  CS.ITEM_KEYS = ['square', 'garden', 'roof', 'isle', 'quarry', 'brush', 'floss', 'falls', 'moon', 'stones', 'snore', 'lamps'];

  CS.buildItems = function (scene, places, G) {
    const beamGeo = new THREE.CylinderGeometry(0.75, 1.15, 26, 28, 1, true).translate(0, 13, 0);
    /* added light shows up at night but bleaches out in daylight, so the day beam is painted on instead */
    const beamMat = (color, night) => new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 }, uC: { value: CS.color(color).clone() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: night ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.); vV = -m.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vN, vV; uniform float uA; uniform vec3 uC; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC, pow(1. - vUv.y, 2.) * f * f * uA); }'
    });
    const iconMat = [0, 1].map(i => { const t = places.icons.clone(); t.repeat.set(0.5, 1); t.offset.set(i * 0.5, 0); t.needsUpdate = true; return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }); });

    const list = CS.ITEM_KEYS.map((key, id) => {
      const d = places.items[key], night = d.kind === 'night', root = new THREE.Group(), spin = new THREE.Group();
      const box = CS.makeCase(2.55), al = CS.makeAligner({ alpha: 0.34, edge: 0.95, tint: night ? '#B9B6FF' : '#8FD6FF', rim: night ? '#F1F0FF' : '#0A8DF5' });
      al.material.uniforms.uGlow.value = 0.3; box.mat.uniforms.uGlow.value = 0.12;
      spin.add(box.group, al); root.add(spin); spin.scale.setScalar(1.2); box.group.position.z = al.position.z = 0; box.group.position.set(0, -0.55, 0.68);
      const beam = new THREE.Mesh(beamGeo, beamMat(night ? '#8E97FF' : '#2F9BFF', night)); beam.renderOrder = 9; root.add(beam);
      const icon = new THREE.Sprite(iconMat[night ? 1 : 0]); icon.scale.setScalar(0.95); icon.position.y = 1.9; icon.renderOrder = 10; root.add(icon);
      scene.add(root);
      return { id, key, d, night, root, spin, box, al, beam, icon, found: false, awake: 0, sensed: 0, t: id * 1.7, fly: 0, pos: new THREE.Vector3() };
    });

    const from = new THREE.Vector3(), to = new THREE.Vector3();
    const api = {
      list,
      ready: o => !o.found && (!o.d.unlocked || o.d.unlocked()),
      /* in its own part of the day */
      inTime: o => (o.night ? G.night > 0.7 : G.night < 0.3),
      nearest(p) {
        let best = null, bd = 1e9;
        for (const o of list) { if (o.found || !api.inTime(o)) continue; const q = api.where(o), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = o; } }
        return best && { o: best, d: bd, at: api.where(best) };
      },
      where: o => (api.ready(o) || !o.d.hint ? o.d.pos() : o.d.hint()),
      hide(o) { o.found = true; o.root.visible = false; },
      update(dt) {
        const p = G.player.pos;
        for (const o of list) {
          if (o.fly) { api.flyStep(o, dt); continue; }
          if (o.found) continue;
          const show = api.ready(o); o.root.visible = show; if (!show) continue;
          o.t += dt; o.pos.copy(o.d.pos());
          const awake = api.inTime(o); o.awake = damp(o.awake, awake ? 1 : 0, 4.5, dt);
          o.root.position.copy(o.pos); o.root.position.y += Math.sin(o.t * 1.7) * 0.13;
          const d = o.pos.distanceTo(to.set(p.x, p.y + 0.9, p.z));
          o.spin.rotation.y += dt * (0.55 + smooth(9, 2, d) * 1.4) * lerp(0.35, 1, o.awake);
          o.box.open(o.awake); o.box.fade(lerp(0.5, 1, o.awake));
          o.al.visible = o.awake > 0.05; o.al.scale.setScalar(Math.max(0.01, o.awake * 1.35)); o.al.position.set(0, lerp(-0.45, 0.98, o.awake) + Math.sin(o.t * 1.7 + 1) * 0.06, -0.12 * o.awake); o.al.rotation.x = 0.6 * o.awake;
          o.sensed = Math.max(0, o.sensed - dt);
          const want = o.awake * (0.12 * smooth(60, 22, d) + 0.75 * clamp(o.sensed)) * smooth(1.2, 5, d);
          o.beam.material.uniforms.uA.value = damp(o.beam.material.uniforms.uA.value, want, 4, dt); o.beam.visible = o.beam.material.uniforms.uA.value > 0.004;
          o.icon.material.opacity = 1; o.icon.visible = o.awake < 0.5 && d < 26; o.icon.scale.setScalar(0.95 * (1 - o.awake));
          if (awake && o.awake > 0.6 && d < CS.MOVE.reach && G.canCollect()) G.collect(o);
          else if (!awake && d < 3.2) G.tip('sleep' + o.id, o.night ? 'A Nightlong aligner. It only opens after dark.' : 'An All-Day aligner. It only opens in daylight.');
        }
      },
      /* the aligner leaves its case and lands in the backpack */
      take(o) { o.fly = 0.0001; o.found = true; o.beam.visible = o.icon.visible = false; o.start = o.al.getWorldPosition(new THREE.Vector3()); scene.attach(o.al); },
      flyStep(o, dt) {
        o.fly += dt / 0.95; const k = clamp(o.fly), e = ease.inOut(k), pk = G.player.ghost.pack.group;
        to.set(0, 0.35, -0.7); pk.localToWorld(to); from.copy(o.start);
        o.al.position.lerpVectors(from, to, e); o.al.position.y += Math.sin(k * Math.PI) * 1.9; o.al.rotation.y += dt * 9; o.al.scale.setScalar(lerp(1.62, 0.5, e));
        o.box.open(1 - ease.out(clamp(k * 1.5))); const s = 1 - ease.in(clamp(k * 1.25 - 0.25)); o.spin.scale.setScalar(Math.max(0.001, 1.2 * s));
        if (k >= 1) { o.fly = 0; scene.remove(o.al); o.root.visible = false; o.done && o.done(); }
      }
    };
    return api;
  };
})();
