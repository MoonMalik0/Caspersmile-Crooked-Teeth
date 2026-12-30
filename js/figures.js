/* The prizes as solid numbers: the shapes of the brand's own figures (Outfit ExtraBold), given thickness and a rounded edge.
   CS.figures(text): one shape, its digits 1 high, standing on y = 0 with its middle at x = 0 and z = 0. White in front, blue round the sides.
   CS.makeAmount(text): the same as a model that just fits inside a ball of radius 1, like the models in goods.js.
   Only the characters below can be used: the pound, dollar, euro and per cent signs, a point, and 0 to 9. */
(function () {
  'use strict';
  const CS = window.CS;
  const { clamp, lerp, smooth } = CS;

  /* how wide each one is, and its outline, in thousandths of the letter size. M, L and Q as in SVG, but y points up */
  const OUT = {
    "0": [671, "M337 -11Q248 -11 178 36Q108 82 68 165Q27 248 27 356Q27 463 67 546Q107 628 177 675Q246 721 334 721Q424 721 494 675Q564 628 604 546Q644 463 644 354Q644 246 604 164Q564 81 495 35Q425 -11 337 -11M335 143Q376 143 405 168Q434 192 450 239Q465 286 465 355Q465 423 450 470Q434 517 405 542Q376 566 334 566Q295 566 266 542Q237 518 222 471Q206 424 206 356Q206 287 222 240Q237 192 266 168Q295 143 335 143"],
    "1": [390, "M151 0L151 709L328 709L328 0M16 560L16 709L318 709L318 560"],
    "2": [576, "M22 97L300 380Q320 402 333 420Q346 437 352 453Q357 468 357 485Q357 523 333 545Q308 567 268 567Q230 567 199 546Q168 524 135 474L18 578Q61 648 128 685Q195 721 282 721Q359 721 415 693Q471 665 502 614Q532 562 532 492Q532 450 521 415Q510 379 486 345Q462 310 422 272L238 93M22 0L22 97L171 149L547 149L547 0"],
    "3": [569, "M256 -11Q181 -11 118 15Q55 40 11 87L125 199Q143 173 179 157Q214 140 253 140Q286 140 312 152Q337 163 352 185Q366 206 366 236Q366 266 351 288Q336 309 309 320Q281 331 243 331Q223 331 202 329Q180 326 167 321L245 419Q277 427 304 433Q330 438 351 438Q405 438 448 413Q491 387 516 341Q541 294 541 231Q541 159 506 105Q471 50 407 20Q342 -11 256 -11M167 321L167 419L332 612L526 612L356 419M60 560L60 709L526 709L526 612L391 560"],
    "4": [613, "M18 243L240 709L432 709L204 243M18 145L18 243L70 294L594 294L594 145M351 0L351 427L526 427L526 0"],
    "5": [568, "M257 -11Q184 -11 118 15Q51 40 8 87L122 199Q140 173 176 157Q211 140 250 140Q285 140 311 153Q336 165 351 188Q365 210 365 241Q365 272 351 295Q336 318 309 331Q282 344 244 344Q210 344 182 335Q153 325 130 308L147 422Q174 438 195 449Q216 460 240 465Q263 470 295 470Q376 470 431 438Q485 405 513 352Q541 298 541 234Q541 162 506 107Q471 51 408 20Q344 -11 257 -11M130 308L60 372L95 709L255 709L218 383M117 560L95 709L502 709L502 560"],
    "6": [579, "M289 -11Q213 -11 153 22Q92 54 57 111Q21 167 21 237Q21 324 81 412L284 709L484 709L253 390L187 396Q202 420 218 438Q233 455 256 465Q279 475 317 475Q384 475 439 444Q493 412 526 359Q558 305 558 238Q558 167 523 111Q487 55 427 22Q366 -11 289 -11M289 140Q318 140 340 153Q362 166 375 190Q387 213 387 242Q387 271 375 295Q362 318 340 331Q318 344 289 344Q261 344 239 331Q217 317 205 294Q192 271 192 242Q192 213 205 190Q217 166 239 153Q261 140 289 140"],
    "7": [530, "M108 0L340 611L513 611L291 0M16 560L16 709L513 709L513 611L459 560"],
    "8": [569, "M285 -11Q206 -11 148 16Q89 43 57 90Q25 137 25 198Q25 249 45 290Q64 331 100 358Q135 384 181 393L178 360Q138 368 110 393Q82 417 67 453Q52 488 52 526Q52 583 82 627Q111 671 164 696Q216 721 285 721Q354 721 406 696Q458 671 488 627Q517 583 517 526Q517 488 502 453Q487 417 459 393Q431 368 391 360L387 393Q434 384 470 358Q505 331 525 290Q544 249 544 198Q544 137 512 90Q480 43 422 16Q363 -11 285 -11M285 138Q311 138 332 149Q352 160 364 180Q375 199 375 224Q375 249 364 268Q352 287 332 299Q311 310 285 310Q258 310 238 299Q218 287 206 268Q194 249 194 224Q194 199 206 180Q218 160 238 149Q258 138 285 138M285 437Q315 437 335 456Q354 475 354 505Q354 536 335 556Q315 576 285 576Q254 576 235 557Q215 537 215 507Q215 477 235 457Q254 437 285 437"],
    "9": [579, "M95 0L326 319L392 314Q377 289 362 272Q346 254 323 244Q300 234 262 234Q195 234 141 266Q86 297 53 351Q20 405 20 472Q20 542 56 599Q92 655 153 688Q214 721 289 721Q366 721 427 688Q487 655 523 599Q558 543 558 473Q558 386 498 297L295 0M289 366Q318 366 340 379Q362 392 375 415Q387 438 387 467Q387 497 375 520Q362 543 340 556Q318 569 289 569Q261 569 239 556Q217 543 205 520Q192 497 192 467Q192 438 205 415Q217 392 239 379Q261 366 289 366"],
    "\u00A3": [633, "M148 0L148 497Q148 567 180 621Q212 674 268 704Q323 734 394 734Q460 734 513 708Q566 682 597 638L486 527Q468 553 451 565Q433 576 405 576Q381 576 364 566Q346 556 337 538Q327 520 327 494L327 0M52 0L52 154L576 154L576 0M52 287L52 415L497 415L497 287"],
    "%": [698, "M67 0L477 709L631 709L221 0M517 -10Q475 -10 441 10Q406 30 386 65Q366 99 366 141Q366 183 386 217Q406 250 440 270Q474 290 516 290Q559 290 594 270Q628 250 648 217Q668 183 668 141Q668 99 648 65Q628 30 594 10Q560 -10 517 -10M517 104Q533 104 544 114Q554 124 554 140Q554 156 544 167Q533 177 517 177Q501 177 491 167Q481 156 481 140Q481 124 492 114Q502 104 517 104M180 419Q139 419 105 439Q70 459 50 494Q30 528 30 570Q30 612 50 646Q70 679 104 699Q138 719 180 719Q223 719 258 699Q292 679 312 646Q332 612 332 570Q332 528 312 494Q291 459 257 439Q223 419 180 419M180 532Q197 532 207 543Q217 553 217 569Q217 585 207 596Q196 606 180 606Q165 606 155 596Q145 585 145 569Q145 553 155 543Q165 532 180 532"],
    "$": [613, "M293 -11Q208 -11 145 16Q82 43 29 101L139 214Q175 176 216 155Q256 134 306 134Q350 134 374 150Q398 165 398 193Q398 218 380 235Q362 251 334 264Q305 276 271 288Q236 299 202 316Q167 332 139 356Q110 380 93 416Q75 452 75 505Q75 573 107 621Q138 669 195 695Q251 721 325 721Q399 721 462 695Q525 669 566 623L455 510Q424 543 392 559Q360 575 323 575Q287 575 266 563Q245 550 245 524Q245 500 263 485Q280 470 309 459Q338 447 373 435Q407 423 442 407Q476 391 505 366Q533 341 551 303Q569 265 569 211Q569 105 497 47Q424 -11 293 -11M251 -101L251 811L376 811L376 -101"],
    "\u20AC": [710, "M414 -11Q337 -11 271 17Q205 44 156 94Q107 143 80 210Q52 277 52 355Q52 434 79 501Q106 567 155 616Q204 665 270 693Q335 721 412 721Q494 721 560 695Q626 668 677 621L557 501Q532 530 496 546Q459 562 411 562Q359 562 319 537Q279 511 256 465Q233 418 233 355Q233 292 256 246Q279 199 319 173Q359 147 413 147Q460 147 497 163Q534 178 561 208L681 88Q629 41 565 15Q500 -11 414 -11M-15 378L-15 476L466 476L444 378M-15 226L-15 323L432 323L411 226"],
    ".": [304, "M153 -11Q109 -11 81 18Q53 47 53 90Q53 133 81 162Q109 191 153 191Q196 191 224 162Q252 133 252 90Q252 47 224 18Q196 -11 153 -11"]
  };
  const HIGH = 720, DEEP = 0.3, EDGE = 0.032, FRONT = '#FFFFFF', SIDE = '#0092FF', FOOT = '#0A5FD0';

  function shapes(ch) {
    const path = new THREE.ShapePath(), q = OUT[ch][1].match(/[MLQ][^MLQ]*/g);
    for (const s of q) {
      const n = s.slice(1).match(/-?\d+(\.\d+)?/g).map(Number);
      if (s[0] === 'M') path.moveTo(n[0], n[1]);
      for (let i = s[0] === 'M' ? 2 : 0; i < n.length; i += s[0] === 'Q' ? 4 : 2) { if (s[0] === 'Q') path.quadraticCurveTo(n[i], n[i + 1], n[i + 2], n[i + 3]); else path.lineTo(n[i], n[i + 1]); }
    }
    return path.toShapes(false);
  }

  /* rounds the light over every edge flatter than about 40 degrees, and leaves the sharper ones sharp */
  function soften(g) {
    const p = g.attributes.position, n = p.count, F = [], at = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), out = new Float32Array(n * 3);
    const key = i => Math.round(p.getX(i) * 4000) + ',' + Math.round(p.getY(i) * 4000) + ',' + Math.round(p.getZ(i) * 4000);
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); b.sub(a); c.sub(a); b.cross(c);
      const area = b.length(), f = { n: b.clone().multiplyScalar(1 / (area || 1)), area }; F.push(f); for (let k = 0; k < 3; k++) { const q = key(i + k); if (!at.has(q)) at.set(q, []); at.get(q).push(f); }
    }
    for (let i = 0; i < n; i++) { const f = F[(i / 3) | 0]; a.set(0, 0, 0); for (const q of at.get(key(i))) if (q.n.dot(f.n) > 0.76) a.addScaledVector(q.n, q.area); a.normalize(); if (!a.lengthSq()) a.copy(f.n); out.set([a.x, a.y, a.z], i * 3); }
    g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
  }

  const made = {};
  CS.figures = function (text) {
    text = String(text); if (made[text]) return made[text];
    const list = [], k = 1 / HIGH, chars = [...text].filter(c => OUT[c]); let x = 0;
    for (const ch of chars) {
      const g = new THREE.ExtrudeGeometry(shapes(ch), { depth: (DEEP - EDGE * 2) / k, bevelEnabled: true, bevelThickness: EDGE / k, bevelSize: (EDGE * 0.8) / k, bevelOffset: (-EDGE * 0.8) / k, bevelSegments: 4, curveSegments: 9 });
      g.translate(x, 0, -(DEEP / 2 - EDGE) / k).scale(k, k, k); g.deleteAttribute('uv'); soften(g);
      CS.paint(g, (px, py, pz, nx, ny, nz) => (nz > 0.35 ? CS.color(FRONT) : CS.mix(FOOT, SIDE, smooth(-0.1, 0.8, py))));
      /* at night they shine by themselves, the fronts more than the sides */
      { const n = g.attributes.normal, a = g.attributes.glow; for (let i = 0; i < a.count; i++) a.setX(i, n.getZ(i) > 0.35 ? -0.62 : -0.42); } list.push(g);
      x += OUT[ch][0] - 14;
    }
    if (!list.length) list.push(CS.paint(CS.roundBox(0.6, 1, DEEP, 0.1).translate(0, 0.5, 0), SIDE));
    const g = CS.merge(list); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, 0, 0); g.computeBoundingBox(); g.computeBoundingSphere();
    return (made[text] = { geo: g, w: b.max.x - b.min.x, h: b.max.y });
  };

  /* what they are made of: the same glossy finish as the products, so they pick up the light in the town and on the panels alike */
  CS.figureMat = () => CS.goodMats().gloss;

  CS.makeAmount = function (text) {
    const f = CS.figures(text), b = f.geo.boundingBox, k = 1 / Math.hypot(f.w / 2, (b.max.y - b.min.y) / 2, DEEP / 2), g = new THREE.Group(), m = new THREE.Mesh(f.geo, CS.figureMat());
    m.scale.setScalar(k); m.position.y = (-(b.max.y + b.min.y) / 2) * k; m.castShadow = true; m.userData.keep = true; g.add(m); g.low = (-(b.max.y - b.min.y) / 2) * k; g.high = -g.low; g.half = [(f.w / 2) * k, g.high]; return g;
  };
})();
