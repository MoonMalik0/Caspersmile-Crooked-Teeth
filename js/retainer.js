/* The big retainer that comes down over the street at the very end, cut into four pieces. n: which quarter, 0 to 3 */
(function () {
  'use strict';
  const CS = window.CS;
  let whole = null;
  CS.pieceGeo = function (n) {
    if (!whole) whole = CS.game.town.giantGeo();
    const g = new THREE.BufferGeometry(), all = whole.index.count, per = Math.floor(all / 4 / 96) * 96;       // 96: one full ring of the tray
    g.setAttribute('position', whole.attributes.position); g.setAttribute('normal', whole.attributes.normal); g.setIndex(whole.index); g.setDrawRange(n * per, n === 3 ? all - 3 * per : per); return g;
  };
})();
