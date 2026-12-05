/* KUMITE '88 — physics.js : movement integration, gravity, push boxes, geometry tests */
'use strict';
(function (K) {
  const G = 0.31;            // snappier arc, same peak height
  const JUMP_V = 4.55;       // initial jump velocity
  const STAGE_HALF = 170;    // stage is [-170, 170] around center

  function integrate(f) {
    if (f.air) {
      f.vy -= G; f.h += f.vy; f.x += f.vx;
      if (f.h <= 0) { f.h = 0; f.vy = 0; f.air = false; return 'land'; }
    } else {
      f.x += f.vx; f.vx *= 0.82; if (Math.abs(f.vx) < 0.05) f.vx = 0;
    }
    return null;
  }

  function separate(a, b) {
    const lo = -STAGE_HALF, hi = STAGE_HALF;
    for (const f of [a, b]) {
      if (f.x < lo + f.hw) { f.x = lo + f.hw; f.atWall = -1; }
      else if (f.x > hi - f.hw) { f.x = hi - f.hw; f.atWall = 1; }
      else f.atWall = 0;
    }
    // a is on the left when a.order < b.order; order never changes (no crossing)
    const L = a.order < b.order ? a : b, Rt = L === a ? b : a;
    const min = L.hw + Rt.hw, d = Rt.x - L.x;
    if (d < min) {
      const ov = min - d;
      if (L.atWall < 0 || L.x - ov / 2 < lo + L.hw) { Rt.x = L.x + min; }
      else if (Rt.atWall > 0 || Rt.x + ov / 2 > hi - Rt.hw) { L.x = Rt.x - min; }
      else { L.x -= ov / 2; Rt.x += ov / 2; }
      if (Rt.x > hi - Rt.hw) { Rt.x = hi - Rt.hw; L.x = Rt.x - min; }
      if (L.x < lo + L.hw) { L.x = lo + L.hw; Rt.x = L.x + min; }
    }
  }

  // distance between segments p1-q1 and p2-q2
  function segDist(p1, q1, p2, q2) {
    const d1x = q1[0] - p1[0], d1y = q1[1] - p1[1], d2x = q2[0] - p2[0], d2y = q2[1] - p2[1];
    const rx = p1[0] - p2[0], ry = p1[1] - p2[1];
    const a = d1x * d1x + d1y * d1y, e = d2x * d2x + d2y * d2y, f = d2x * rx + d2y * ry;
    let s, t;
    if (a < 1e-6 && e < 1e-6) return Math.hypot(rx, ry);
    if (a < 1e-6) { s = 0; t = Math.min(1, Math.max(0, f / e)); }
    else {
      const c = d1x * rx + d1y * ry;
      if (e < 1e-6) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
      else {
        const b = d1x * d2x + d1y * d2y, den = a * e - b * b;
        s = den !== 0 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
        t = (b * s + f) / e;
        if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); }
        else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
      }
    }
    const cx = p1[0] + d1x * s - (p2[0] + d2x * t), cy = p1[1] + d1y * s - (p2[1] + d2y * t);
    return Math.hypot(cx, cy);
  }

  K.Physics = { G, JUMP_V, STAGE_HALF, integrate, separate, segDist };
})(window.K88 = window.K88 || {});
