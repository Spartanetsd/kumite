/* KUMITE '88 — paint.js : painted HD fighters.
   The same skeleton, poses and hit geometry as the pixel rig, drawn as a painting:
   anatomy, cloth and skin under the arena's overhead lamps, cached frame by frame like sprites. */
'use strict';
(function (K) {
  const SP = K.Sprites, R = Math.PI / 180, TAU = Math.PI * 2;
  const sin = a => Math.sin(a * R), cos = a => Math.cos(a * R);
  const FW = 80, OX = SP.OX, OY = SP.OY;

  /* ---------- colour ---------- */
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mixc = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
  const css = (c, a) => (a === undefined ? 'rgb(' : 'rgba(') + c.map(v => Math.round(Math.max(0, Math.min(255, v)))).join(',') + (a === undefined ? ')' : ',' + a + ')');
  const lumOf = b => (b[0] * 0.3 + b[1] * 0.59 + b[2] * 0.11) / 255;
  // a material lit from above: highlight, base, mid, core shadow, deep shadow, reflected light
  function tones(h, o) {
    o = o || {};
    const b = hex(h), lum = lumOf(b);
    const mul = (k, t) => b.map((v, i) => v * k * (t ? t[i] : 1));
    const skin = !!o.skin, warm = skin ? [1.05, 0.98, 0.92] : [1.03, 1.0, 0.96], cool = skin ? [1.1, 0.88, 0.86] : [0.95, 0.97, 1.06];
    let hi, mid, sh, deep;
    if (lum > 0.78) { hi = mixc(b, [255, 252, 244], 0.6); mid = mul(0.86, cool); sh = mul(0.66, cool); deep = mul(0.46, cool); }
    else if (lum < 0.1) { hi = mixc(b, [120, 112, 120], 0.32); mid = mixc(b, [40, 36, 44], 0.3); sh = mul(0.7); deep = mul(0.35); }
    else { hi = mul(1.28 + 0.24 * (1 - lum), warm); mid = mul(0.88); sh = mul(0.6, cool); deep = mul(skin ? 0.42 : 0.36, cool); }
    return {
      hi: css(hi), base: css(b), mid: css(mid), sh: css(sh), deep: css(deep), refl: css(mixc(mul(0.7, cool), [90, 60, 70], 0.15)),
      term: skin ? css(mul(0.78, [1.18, 0.86, 0.8])) : css(mul(0.76, cool)),
      line: css(mul(0.32), 0.8), soft: css(mul(0.5, cool), 0.5), glint: skin ? 'rgba(255,246,228,' : 'rgba(255,252,246,', rgb: b, lum
    };
  }
  function far(t) { // the far side of the body, further from the lamp
    const d = s => { const m = s.match(/[\d.]+/g).map(Number); return css(mixc(m.slice(0, 3), [18, 10, 20], 0.22), m.length > 3 ? m[3] : undefined); };
    const o = {}; for (const k in t) o[k] = typeof t[k] === 'string' && t[k].startsWith('rgb') ? d(t[k]) : t[k];
    return o;
  }

  /* ---------- textures (made once, painted at device scale) ---------- */
  const TEX = {};
  function makeTex() {
    if (TEX.ok) return; TEX.ok = true;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const mk = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), d = x.createImageData(w, h); fn(d.data, w, h); x.putImageData(d, 0, 0); return cv; };
    // cotton weave: fine grain with faint horizontal & vertical threads
    TEX.cloth = mk(48, 48, (p, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, v = 128 + (rnd() - 0.5) * 60 + ((x % 3 === 0) ? 14 : 0) + ((y % 3 === 1) ? -12 : 0); p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; } });
    // denim twill: diagonal ribs
    TEX.denim = mk(48, 48, (p, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, v = 128 + (((x + y) % 4 < 2) ? 26 : -22) + (rnd() - 0.5) * 50; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; } });
    // skin: pores and a little unevenness
    TEX.skin = mk(64, 64, (p, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, v = 128 + (rnd() - 0.5) * 34 + Math.sin(x * 0.4) * Math.cos(y * 0.33) * 6; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; } });
    // hair: long streaks
    TEX.hair = mk(64, 64, (p, w, h) => { const col = []; for (let x = 0; x < w; x++) col.push((rnd() - 0.5) * 90); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, v = 128 + col[x] + (rnd() - 0.5) * 20; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; } });
  }
  function pattern(c, name, k) {
    const cache = c._k88pat || (c._k88pat = {}); let p = cache[name];
    if (!p) { p = cache[name] = c.createPattern(TEX[name], 'repeat'); }
    try { p.setTransform(new DOMMatrix([1 / k, 0, 0, 1 / k, 0, 0])); } catch (e) { }
    return p;
  }

  /* ---------- geometry ---------- */
  const LV = (() => { const x = 0.25, y = -1, d = Math.hypot(x, y); return [x / d, y / d]; })(); // toward the key lamp: above, a touch in front
  const add = (a, b, k) => [a[0] + b[0] * (k === undefined ? 1 : k), a[1] + b[1] * (k === undefined ? 1 : k)];
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const unit = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
  function smoothPath(c, pts) {
    const n = pts.length; if (n < 3) return;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m = mid(pts[n - 1], pts[0]); c.moveTo(m[0], m[1]);
    for (let i = 0; i < n; i++) { const p = pts[i], q = mid(p, pts[(i + 1) % n]); c.quadraticCurveTo(p[0], p[1], q[0], q[1]); }
    c.closePath();
  }
  // outline points of a segment A->B from a profile [[t, side+ half width, side- half width], ...]
  function segPts(A, B, prof) {
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 0.001, ux = dx / L, uy = dy / L, nx = uy, ny = -ux;
    const P = (t, w) => [A[0] + ux * L * t + nx * w, A[1] + uy * L * t + ny * w];
    const out = [];
    for (const r of prof) out.push(P(r[0], r[1]));
    for (let i = prof.length - 1; i >= 0; i--) out.push(P(prof[i][0], -prof[i][2]));
    return { pts: out, ux, uy, nx, ny, L, P };
  }
  // cylinder shading across an axis, the lamp side lit
  function cyl(c, A, B, w, tn) {
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 0.001;
    let nx = dy / L, ny = -dx / L; if (nx * LV[0] + ny * LV[1] < 0) { nx = -nx; ny = -ny; }
    const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
    const g = c.createLinearGradient(mx + nx * w, my + ny * w, mx - nx * w, my - ny * w);
    g.addColorStop(0, tn.hi); g.addColorStop(0.24, tn.base); g.addColorStop(0.48, tn.mid); g.addColorStop(0.64, tn.term); g.addColorStop(0.78, tn.sh); g.addColorStop(0.92, tn.deep); g.addColorStop(1, tn.refl);
    return g;
  }

  let FLAT = null; // cast-shadow pass: shapes filled flat, details skipped
  function fill(c, pts, style, texName, texA, k) {
    c.beginPath(); smoothPath(c, pts); c.fillStyle = FLAT || style; c.fill();
    if (texName && !FLAT && k) { c.save(); c.globalAlpha = texA || 0.12; c.globalCompositeOperation = 'overlay'; c.fillStyle = pattern(c, texName, k); c.fill(); c.restore(); }
  }
  function line(c, pts, col, w, cap) {
    if (FLAT) return; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 3) c.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); else for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.lineWidth = w; c.strokeStyle = col; c.lineCap = cap || 'round'; c.stroke();
  }
  function blob(c, p, rx, ry, rot, col) { if (FLAT) return; c.beginPath(); c.ellipse(p[0], p[1], rx, ry, rot || 0, 0, TAU); c.fillStyle = col; c.fill(); }
  // a soft spot of light or shade: full colour in the middle, fading to nothing at the rim
  function glow(c, p, rx, ry, rot, rgb, a) {
    if (FLAT || a <= 0) return;
    c.save(); c.translate(p[0], p[1]); c.rotate(rot || 0); c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, css(rgb, a)); g.addColorStop(0.55, css(rgb, a * 0.45)); g.addColorStop(1, css(rgb, 0));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore();
  }
  const LIGHT = [255, 236, 212], SHADE = [24, 6, 12];
  // a fold in cloth: a shadow crease with a lit ridge beside it
  let CK = 4; // device pixels per body unit of the frame being painted
  function fold(c, a, ctl, b, tn, w, lift) {
    if (FLAT) return;
    w = w || 0.32;
    c.save(); c.shadowColor = tn.soft; c.shadowBlur = Math.max(1, w * CK * 2.4);
    line(c, [a, ctl, b], css(mixc(tn.rgb, [10, 6, 14], tn.lum > 0.75 ? 0.3 : 0.55), 0.3), w * 0.9); c.restore();
    if (lift !== false) { const o = [0, -w * 1.1]; line(c, [add(a, o), add(ctl, o), add(b, o)], css(mixc(tn.rgb, [255, 250, 240], 0.3), 0.14), w * 0.7); }
  }

  /* ---------- the painter ---------- */
  class Painter {
    constructor(ap, light) {
      this.ap = ap; this.b = SP.BUILDS[ap.build] || SP.BUILDS.normal; this.light = light || null;
      const col = ap.colors;
      this.skin = tones(col.skin, { skin: true });
      this.gi = tones(col.gi); this.pants = tones(col.pants || col.gi); this.belt = tones(col.belt || '#1c1c1c');
      this.hair = tones(col.hair || '#141010');
      this.accent = col.accent || '#f0ece0';
      const o = ap.outfit; this.o = o;
      this.jacket = o === 'gi'; this.top = o === 'gi' || o === 'tank'; this.long = o !== 'shorts';
      this.belly = ap.heavyBelly ? 1.7 : ap.build === 'heavy' ? 1.1 : 0;
      this.k = 4;
      makeTex();
    }
    draw(c, pose, k) {
      this.k = k || 4; CK = this.k;
      const b = this.b, s = SP.skeleton(pose, b), fwd = s.f > 0, sk = this.skin, skF = far(sk);
      this.fs = s.f > 0 ? 1 : -1;
      this.arm(c, fwd ? s.fa : s.na, s, skF, true);
      this.leg(c, fwd ? s.fl : s.nl, s, skF, true);
      this.torso(c, s, pose);
      this.leg(c, fwd ? s.nl : s.fl, s, sk, false);
      this.waist(c, s);
      this.head(c, s, pose);
      // the near arm casts a soft shadow on the body under the lamp
      c.save(); c.globalCompositeOperation = 'source-atop'; c.translate(0.6, 1.5); FLAT = 'rgba(16,4,10,0.32)';
      this.arm(c, fwd ? s.na : s.fa, s, sk, false); FLAT = null; c.restore();
      this.arm(c, fwd ? s.na : s.fa, s, sk, false);
      this.grade(c, s);
    }
    // whole-figure light: warm on top, the legs sink toward the dark floor, the arena's air over everything
    grade(c, s) {
      c.save(); c.globalCompositeOperation = 'source-atop';
      const top = s.head[1] - 7, g = c.createLinearGradient(0, top, 0, 2);
      g.addColorStop(0, 'rgba(255,224,176,0.2)'); g.addColorStop(0.3, 'rgba(255,224,176,0)'); g.addColorStop(0.6, 'rgba(14,6,18,0.05)'); g.addColorStop(1, 'rgba(14,6,18,0.45)');
      c.fillStyle = g; c.fillRect(-50, top - 12, 110, 100);
      const L = this.light; if (L && L.amb) { c.globalAlpha = Math.min(0.3, (L.ambK || 0.1) * 0.55); c.fillStyle = L.amb; c.fillRect(-50, top - 12, 110, 100); }
      c.restore();
    }

    /* legs */
    leg(c, L, s, tn, back) {
      const b = this.b, hip = s.hip, kn = L.kn, an = L.an, wK = b.wK * 0.45, wS = b.wS * 0.45, k = this.k;
      this.foot(c, an, L.toe, tn, back);
      if (this.long) {
        const pt = back ? far(this.pants) : this.pants, jeans = this.o === 'pants' && this.pants.lum < 0.5 && this.pants.rgb[2] > this.pants.rgb[0];
        const loose = this.o === 'gi' ? 1.3 : jeans ? 1.06 : 1.2, rolled = this.o === 'pants' && !jeans, hemT = rolled ? 0.66 : 0.9;
        const tex = jeans ? 'denim' : 'cloth', texA = jeans ? 0.28 : 0.14;
        // the bare ankle under the hem
        this.seg(c, lerp(kn, an, hemT - 0.1), an, [[0, wS * 0.66, wS * 0.68], [0.6, wS * 0.56, wS * 0.6], [1.08, wS * 0.5, wS * 0.52]], tn, wS * 0.66, back ? 0 : 0.25);
        const hem = lerp(kn, an, hemT);
        const shn = segPts(kn, hem, [[-0.14, wS * 1.12 * loose, wS * 1.14 * loose], [0.45, wS * 1.1 * loose, wS * 1.16 * loose], [1, wS * 1.24 * loose, wS * 1.26 * loose], [1.05, wS * 1.12 * loose, wS * 1.16 * loose]]);
        fill(c, shn.pts, cyl(c, kn, hem, wS * 1.25 * loose, pt), tex, texA, k);
        const thg = segPts(hip, kn, [[-0.14, wK * 0.95 * loose, wK * 0.95 * loose], [0.22, wK * 1.06 * loose, wK * 1.02 * loose], [0.68, wK * 0.96 * loose, wK * 0.92 * loose], [1.0, wS * 1.12 * loose, wS * 1.14 * loose], [1.1, wS * 0.9 * loose, wS * 0.9 * loose]]);
        fill(c, thg.pts, cyl(c, hip, kn, wK * 1.05 * loose, pt), tex, texA, k);
        const nT = [thg.nx, thg.ny], nS = [shn.nx, shn.ny];
        // cloth gathers behind the knee and breaks over the shin
        fold(c, add(lerp(hip, kn, 0.5), nT, wK * 0.55), add(lerp(hip, kn, 0.82), nT, wK * 0.65), add(lerp(hip, kn, 0.97), nT, -wK * 0.15), pt, 0.34);
        fold(c, add(lerp(hip, kn, 0.78), nT, -wK * 0.9), add(lerp(hip, kn, 0.92), nT, -wK * 0.3), add(kn, nT, 0.4), pt, 0.3);
        fold(c, add(lerp(kn, hem, 0.08), nS, wS * 0.95), add(lerp(kn, hem, 0.25), nS, wS * 0.5), add(lerp(kn, hem, 0.42), nS, -wS * 0.4), pt, 0.3);
        fold(c, add(lerp(kn, hem, 0.55), nS, -wS * 1.1), add(lerp(kn, hem, 0.7), nS, -wS * 0.2), add(lerp(kn, hem, 0.82), nS, wS * 0.5), pt, 0.26);
        if (jeans) { // side seam in light thread, faded thigh
          line(c, [add(lerp(hip, kn, 0.05), nT, -wK * 0.1), add(lerp(hip, kn, 0.6), nT, -wK * 0.15), add(lerp(kn, hem, 0.9), nS, -wS * 0.2)], 'rgba(220,200,150,0.35)', 0.18);
          if (!back) blob(c, add(lerp(hip, kn, 0.55), nT, wK * 0.35), wK * 0.7, wK * 0.45, Math.atan2(thg.uy, thg.ux), 'rgba(200,220,255,0.12)');
        }
        // hem: a turned band (rolled up for the capoeira trousers)
        const h0 = add(hem, nS, wS * 1.26 * loose), h1 = add(hem, nS, -wS * 1.26 * loose), up = [-shn.ux, -shn.uy];
        if (rolled) { const r0 = add(h0, up, 1.8), r1 = add(h1, up, 1.8); c.beginPath(); c.moveTo(h0[0], h0[1]); c.lineTo(h1[0], h1[1]); c.lineTo(r1[0], r1[1]); c.lineTo(r0[0], r0[1]); c.closePath(); c.fillStyle = FLAT || pt.mid; c.fill(); line(c, [r0, r1], pt.soft, 0.25); }
        line(c, [h0, h1], pt.line, 0.36);
      } else {
        // bare legs: the calf high on the back of the shin, the quadriceps teardrop above the knee
        this.seg(c, kn, an, [[-0.1, wS * 0.82, wS * 0.86], [0.16, wS * 0.92, wS * 1.2], [0.4, wS * 0.84, wS * 1.04], [0.82, wS * 0.54, wS * 0.56], [1.06, wS * 0.46, wS * 0.46]], tn, wS * 1.05, back ? 0 : 0.35);
        this.seg(c, hip, kn, [[-0.12, wK * 0.96, wK * 1.06], [0.3, wK * 1.14, wK * 1.02], [0.72, wK * 0.98, wK * 0.84], [1.06, wS * 0.86, wS * 0.86]], tn, wK * 1.06, back ? 0 : 0.35);
        if (!back && !FLAT) {
          const d = unit(hip, kn), n = [d[1], -d[0]], ds = unit(kn, an), ns2 = [ds[1], -ds[0]];
          glow(c, add(lerp(hip, kn, 0.35), n, wK * 0.45), wK * 1.0, wK * 0.55, Math.atan2(d[1], d[0]), LIGHT, 0.2);
          glow(c, add(lerp(hip, kn, 0.82), n, wK * 0.5), wK * 0.42, wK * 0.28, Math.atan2(d[1], d[0]), LIGHT, 0.22);
          glow(c, add(lerp(kn, an, 0.25), ns2, -wS * 0.7), wS * 0.9, wS * 0.5, Math.atan2(ds[1], ds[0]), LIGHT, 0.16);
          glow(c, add(lerp(hip, kn, 0.65), n, -wK * 0.6), wK * 0.9, wK * 0.35, Math.atan2(d[1], d[0]), SHADE, 0.22);
          line(c, [add(lerp(kn, an, 0.08), ns2, -wS * 0.6), add(lerp(kn, an, 0.25), ns2, -wS * 1.1), add(lerp(kn, an, 0.46), ns2, -wS * 0.7)], css(mixc(tn.rgb, [40, 10, 10], 0.5), 0.35), 0.24);
        }
        // satin trunks over the top of the thigh: a bright sheen and a white band
        const tr = back ? far(this.pants) : this.pants, t2 = lerp(hip, kn, 0.42);
        const sp = segPts(lerp(hip, kn, -0.18), t2, [[0, wK * 1.16, wK * 1.2], [0.6, wK * 1.24, wK * 1.18], [1, wK * 1.28, wK * 1.22]]);
        fill(c, sp.pts, cyl(c, lerp(hip, kn, -0.18), t2, wK * 1.25, tr));
        if (!FLAT) { const n = [sp.nx, sp.ny]; line(c, [add(lerp(hip, kn, -0.1), n, wK * 0.3), add(lerp(hip, kn, 0.15), n, wK * 0.65), add(lerp(hip, kn, 0.36), n, wK * 0.4)], 'rgba(255,230,230,0.55)', 0.5);
          const h0 = add(t2, n, wK * 1.26), h1 = add(t2, n, -wK * 1.2); line(c, [h0, h1], this.accent, 0.6, 'butt'); }
      }
    }
    // a bare limb segment with its muscle profile and a wet glint on the lit edge
    seg(c, A, B, prof, tn, wmax, glint) {
      const S = segPts(A, B, prof);
      fill(c, S.pts, cyl(c, A, B, wmax, tn), FLAT ? null : 'skin', 0.1, this.k);
      if (!FLAT) {
        const hiEnd = A[1] < B[1] ? A : B, loEnd = A[1] < B[1] ? B : A, g = c.createLinearGradient(hiEnd[0], hiEnd[1], loEnd[0], loEnd[1]);
        g.addColorStop(0, 'rgba(255,232,200,0.1)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,6,14,0.18)');
        c.save(); c.clip(); c.fillStyle = g; c.fillRect(Math.min(A[0], B[0]) - wmax * 2, Math.min(A[1], B[1]) - wmax * 2, Math.abs(A[0] - B[0]) + wmax * 4, Math.abs(A[1] - B[1]) + wmax * 4); c.restore();
      }
      if (glint && !FLAT) {
        let nx = S.nx, ny = S.ny; if (nx * LV[0] + ny * LV[1] < 0) { nx = -nx; ny = -ny; }
        line(c, [add(lerp(A, B, 0.18), [nx, ny], wmax * 0.55), add(lerp(A, B, 0.45), [nx, ny], wmax * 0.66), add(lerp(A, B, 0.72), [nx, ny], wmax * 0.5)], tn.glint + glint + ')', 0.32);
      }
      return S;
    }
    foot(c, an, toe, tn, back) {
      const f = unit(an, toe), up = [f[1], -f[0]], s = this.b.ft / 5.5;
      const P = (al, u) => [an[0] + f[0] * al * s + up[0] * u * s, an[1] + f[1] * al * s + up[1] * u * s];
      fill(c, [P(-1.0, 1.1), P(-1.8, 0.1), P(-1.7, -1.0), P(-0.9, -1.6), P(1.8, -1.6), P(4.4, -1.5), P(6.1, -1.2), P(6.5, -0.4), P(5.6, 0.25), P(3.6, 0.55), P(1.4, 1.2), P(0.4, 1.7)], cyl(c, P(-1, 0), P(5, 0), 1.7 * s, tn));
      if (FLAT) return;
      for (let i = 0; i < 3; i++) line(c, [P(5.3 - i * 0.05, 0.1 - i * 0.45), P(6.1 - i * 0.25, -0.2 - i * 0.42)], tn.soft, 0.16);
      blob(c, P(0.2, 0.6), 0.55 * s, 0.45 * s, 0, back ? tn.sh : 'rgba(255,236,214,0.3)'); // ankle bone
      line(c, [P(-1.5, -1.25), P(2.5, -1.55), P(5.8, -1.1)], 'rgba(10,4,8,0.35)', 0.3); // sole
    }

    /* arms */
    arm(c, A, s, tn, back) {
      const b = this.b, so = A.so, el = A.el, fi = A.fi, wU = b.wU * 0.39, wF = b.wF * 0.41, k = this.k;
      const wr = lerp(el, fi, 0.8);
      this.seg(c, el, wr, [[-0.1, wF * 0.96, wF * 1.0], [0.2, wF * 1.16, wF * 1.06], [0.58, wF * 0.88, wF * 0.88], [1.05, wF * 0.68, wF * 0.7]], tn, wF * 1.12, back ? 0 : 0.3);
      if (!back) { const df = unit(el, wr), nf = [df[1], -df[0]]; glow(c, add(lerp(el, wr, 0.25), nf, wF * 0.3), wF * 0.9, wF * 0.6, Math.atan2(df[1], df[0]), LIGHT, 0.18); }
      this.fist(c, el, fi, tn, back);
      const up = this.seg(c, so, el, [[-0.22, wU * 0.98, wU * 1.08], [0.06, wU * 1.2, wU * 1.18], [0.4, wU * 1.08, wU * 1.04], [0.78, wU * 0.88, wU * 0.9], [1.06, wF * 0.96, wF * 0.96]], tn, wU * 1.18, back ? 0 : 0.3);
      const du = [up.ux, up.uy], nu = [up.nx, up.ny];
      if (this.jacket) {
        // a cotton sleeve, loose to the middle of the forearm, a stitched hem
        const gi = back ? far(this.gi) : this.gi, end = lerp(el, fi, 0.42);
        const s1 = segPts(add(so, du, -1.4), el, [[0, wU * 1.12, wU * 1.16], [0.5, wU * 1.14, wU * 1.18], [1.06, wU * 1.2, wU * 1.2]]);
        fill(c, s1.pts, cyl(c, so, el, wU * 1.2, gi), 'cloth', 0.14, k);
        const s2 = segPts(lerp(so, el, 0.84), end, [[0, wU * 1.16, wU * 1.18], [0.6, wF * 1.42, wF * 1.44], [1, wF * 1.52, wF * 1.52]]);
        fill(c, s2.pts, cyl(c, el, end, wF * 1.52, gi), 'cloth', 0.14, k);
        const d = unit(el, fi), n = [d[1], -d[0]], h0 = add(end, n, wF * 1.52), h1 = add(end, n, -wF * 1.52), hb = add(h0, d, -1.1), hc = add(h1, d, -1.1);
        if (!FLAT) { c.beginPath(); c.moveTo(h0[0], h0[1]); c.lineTo(h1[0], h1[1]); c.lineTo(hc[0], hc[1]); c.lineTo(hb[0], hb[1]); c.closePath(); c.fillStyle = gi.mid; c.fill(); line(c, [h0, h1], gi.line, 0.3); line(c, [hb, hc], gi.soft, 0.18); }
        fold(c, add(lerp(so, el, 0.55), nu, wU * 0.95), add(el, nu, wU * 0.55), add(lerp(el, fi, 0.18), nu, -wU * 0.5), gi, 0.3);
        fold(c, add(lerp(so, el, 0.75), nu, -wU * 0.95), add(lerp(so, el, 0.92), nu, -wU * 0.2), add(el, nu, wU * 0.6), gi, 0.26);
        fold(c, add(lerp(so, el, 0.12), nu, wU * 0.4), add(lerp(so, el, 0.3), nu, wU * 0.9), add(lerp(so, el, 0.45), nu, wU * 1.0), gi, 0.22, false);
      } else if (!back) {
        // bare arm: deltoid cap, the split between biceps and triceps
        line(c, [add(lerp(so, el, 0.02), nu, wU * 1.0), add(lerp(so, el, 0.3), nu, wU * 0.55), add(lerp(so, el, 0.44), nu, -wU * 0.15)], css(mixc(tn.rgb, [30, 8, 10], 0.55), 0.45), 0.28);
        line(c, [add(lerp(so, el, 0.5), nu, -wU * 0.1), add(lerp(so, el, 0.72), nu, 0), add(lerp(so, el, 0.9), nu, wU * 0.1)], css(mixc(tn.rgb, [30, 8, 10], 0.5), 0.25), 0.2);
        glow(c, add(lerp(so, el, 0.12), nu, wU * 0.3), wU * 0.9, wU * 0.75, Math.atan2(du[1], du[0]), LIGHT, 0.26);
        glow(c, add(lerp(so, el, 0.58), nu, wU * 0.45), wU * 0.85, wU * 0.5, Math.atan2(du[1], du[0]), LIGHT, 0.16);
        glow(c, add(lerp(so, el, 0.38), nu, -wU * 0.1), wU * 0.6, wU * 0.3, Math.atan2(du[1], du[0]), SHADE, 0.2);
        if (this.ap.armbands) { const p0 = add(lerp(so, el, 0.36), nu, wU * 1.2), p1 = add(lerp(so, el, 0.4), nu, -wU * 1.2); line(c, [p0, p1], '#b81c20', 0.7, 'butt'); line(c, [add(p0, du, 0.5), add(p1, du, 0.5)], this.accent, 0.3, 'butt'); }
      }
      if (this.o === 'tank' && !back) blob(c, add(so, du, 0.3), wU * 0.6, wU * 0.35, Math.atan2(du[1], du[0]), 'rgba(255,238,214,0.12)');
    }
    fist(c, el, fi, tn, back) {
      const d = unit(el, fi), n = [d[1], -d[0]], s = this.b.fist / 2.3;
      const P = (al, ac) => [fi[0] + d[0] * al * s + n[0] * ac * s, fi[1] + d[1] * al * s + n[1] * ac * s];
      fill(c, [P(-2.3, 1.3), P(-0.7, 1.95), P(1.4, 1.85), P(2.3, 1.15), P(2.5, -0.3), P(2.1, -1.5), P(0.6, -2.0), P(-1.0, -1.9), P(-2.3, -1.35)], cyl(c, P(-2, 0), P(2.2, 0), 2.1 * s, tn));
      if (FLAT) return;
      for (let i = 0; i < 4; i++) { const a = i * 0.95; line(c, [P(0.9, 1.45 - a), P(1.7, 1.35 - a), P(2.3, 1.05 - a)], tn.soft, 0.18); }
      line(c, [P(1.2, 1.75), P(2.4, 0.6), P(2.3, -1.1)], 'rgba(255,240,220,0.35)', 0.28); // knuckle ridge in the light
      line(c, [P(-1.4, -1.75), P(0.2, -1.0), P(1.5, -1.3)], tn.sh, 0.42); // thumb over the fingers
      const wrap = this.ap.wraps ? this.accent : this.ap.tape ? '#d8ccb0' : null;
      if (wrap) {
        c.save(); c.globalAlpha = 0.92;
        for (let i = 0; i < 3; i++) line(c, [P(-2.5 + i * 0.95, 1.6), P(-1.4 + i * 0.95, -1.7)], wrap, 0.75, 'butt');
        line(c, [P(0.6, 1.9), P(2.2, 1.0)], wrap, 0.6, 'butt'); c.restore();
        line(c, [P(-2.5, 1.6), P(-1.4, -1.7)], 'rgba(60,40,30,0.3)', 0.15);
      }
    }

    /* torso, neck */
    torso(c, s, pose) {
      const b = this.b, hip = s.hip, sh = s.sh, ds = b.wT / 8, B = this.belly, k = this.k, F = this.fs;
      const ax = unit(hip, sh), nF = [-ax[1] * F, ax[0] * F]; // toward the chest
      const at = (v, w) => add(lerp(hip, sh, v), nF, w);
      // the side profile around the spine: chest and belly in front; shoulder blade, small of the back and seat behind
      const front = [[-0.18, 1.6], [-0.04, 3.2], [0.12, 3.35 + B * 0.9], [0.34, 3.5 + B * 1.7], [0.54, 3.85 + B * 1.3], [0.72, 4.45 + B * 0.4], [0.88, 4.1], [0.98, 2.6], [1.08, 1.5]];
      const backP = [[1.08, -2.0], [0.98, -3.4], [0.86, -4.35], [0.7, -4.2], [0.5, -3.2], [0.3, -3.0], [0.1, -4.1], [-0.06, -4.2], [-0.18, -2.8]];
      const prof = front.map(([v, w]) => at(v, w * ds)).concat(backP.map(([v, w]) => at(v, w * ds)));
      const topT = this.top ? this.gi : this.skin;
      if (this.jacket) {
        // the jacket: looser than the body, hanging past the belt over the seat
        const jf = front.map(([v, w]) => at(v, w * ds + 0.55)), jb = backP.map(([v, w]) => at(v, w * ds - 0.6));
        jf.unshift(at(-0.44, 3.6 * ds)); jb.push(at(-0.44, -4.6 * ds));
        fill(c, jf.concat(jb), cyl(c, hip, sh, 4.8 * ds, topT), 'cloth', 0.15, k);
        // collar & lapel: a thick band from the back of the neck, crossing the chest down to the belt
        const nk = at(1.02, -1.2 * ds), l1 = at(0.98, 2.4 * ds), l2 = at(0.62, (4.1 + B * 0.6) * ds), l3 = at(0.14, (3.6 + B) * ds);
        if (!FLAT) {
          c.beginPath(); c.moveTo(l1[0], l1[1]); c.lineTo(at(1.06, 1.2 * ds)[0], at(1.06, 1.2 * ds)[1]); c.lineTo(l2[0], l2[1]); c.closePath();
          c.fillStyle = cyl(c, hip, sh, 3 * ds, this.skin); c.fill(); // the V of the chest
          line(c, [nk, at(1.05, 0.6 * ds), l1], topT.mid, 1.2); line(c, [l1, at(0.82, 3.9 * ds), l2], topT.mid, 1.15);
          line(c, [l1, at(0.82, 3.9 * ds), l2], topT.soft, 0.2); line(c, [l2, at(0.4, (3.4 + B) * ds), l3], topT.line, 0.34);
          fold(c, at(0.92, -3.6 * ds), at(0.7, -2.4 * ds), at(0.48, -2.9 * ds), topT, 0.3);
          fold(c, at(0.7, -3.8 * ds), at(0.45, -3.4 * ds), at(0.26, -1.6 * ds), topT, 0.3);
          fold(c, at(0.34, 1.0 * ds), at(0.26, 2.6 * ds), at(0.2, (3.5 + B) * ds), topT, 0.26);
          fold(c, at(0.82, 1.2 * ds), at(0.6, 0.4 * ds), at(0.4, 1.4 * ds), topT, 0.26);
          fold(c, at(-0.12, -3.6 * ds), at(-0.26, -3.0 * ds), at(-0.4, -3.9 * ds), topT, 0.26, false);
        }
      } else {
        fill(c, prof, cyl(c, hip, sh, 4.6 * ds, topT), this.top ? 'cloth' : 'skin', this.top ? 0.16 : 0.1, k);
        if (!this.top && !FLAT) {
          // bare torso: pectoral shelf, ribs, abdominal wall, the long back muscles
          const mc = css(mixc(this.skin.rgb, [30, 8, 12], 0.58), 0.55), hc = 'rgba(255,238,214,';
          c.beginPath(); smoothPath(c, [at(0.95, 1.6 * ds), at(0.9, 4.0 * ds), at(0.76, 4.5 * ds), at(0.66, 3.9 * ds), at(0.7, 1.6 * ds)]);
          const pg = c.createLinearGradient(...at(0.95, 3 * ds), ...at(0.64, 3 * ds)); pg.addColorStop(0, hc + '0.22)'); pg.addColorStop(0.7, 'rgba(0,0,0,0)'); pg.addColorStop(1, 'rgba(20,4,8,0.3)');
          c.fillStyle = pg; c.fill();
          line(c, [at(0.86, 1.6 * ds), at(0.67, 2.6 * ds), at(0.66, (3.95 + B * 0.4) * ds)], mc, 0.38);
          const rot = Math.atan2(ax[1], ax[0]);
          glow(c, at(0.82, 3.0 * ds), 2.4 * ds, 1.6 * ds, rot, LIGHT, 0.3);
          glow(c, at(0.62, 3.2 * ds), 1.0 * ds, 2.2 * ds, rot, SHADE, 0.22);
          glow(c, at(0.4, (2.8 + B) * ds), 2.0 * ds, 1.4 * ds, rot, LIGHT, 0.16);
          glow(c, at(0.6, -2.6 * ds), 3.2 * ds, 1.6 * ds, rot, SHADE, 0.24);
          glow(c, at(0.86, -2.2 * ds), 1.6 * ds, 1.4 * ds, rot, LIGHT, 0.2);
          if (B < 1) for (let i = 0; i < 3; i++) { const v = 0.54 - i * 0.13; line(c, [at(v, 2.3 * ds), at(v + 0.02, 3.1 * ds), at(v, 3.62 * ds)], mc, 0.24); blob(c, at(v - 0.06, 3.3 * ds), 0.55, 0.32, Math.atan2(ax[1], ax[0]), hc + '0.14)'); }
          for (let i = 0; i < 3; i++) { const v = 0.66 - i * 0.07; line(c, [at(v, 0.6 * ds), at(v - 0.05, 1.6 * ds)], css(mixc(this.skin.rgb, [30, 8, 12], 0.5), 0.3), 0.2); }
          line(c, [at(0.92, -2.6 * ds), at(0.75, -3.6 * ds), at(0.55, -2.6 * ds)], mc, 0.3);
          line(c, [at(0.5, -2.2 * ds), at(0.3, -2.4 * ds), at(0.12, -3.4 * ds)], css(mixc(this.skin.rgb, [30, 8, 12], 0.5), 0.3), 0.26);
          line(c, [at(0.86, 3.6 * ds), at(0.74, 4.3 * ds), at(0.66, 4.0 * ds)], hc + '0.4)', 0.4);
          if (B >= 1) line(c, [at(0.5, (4 + B) * ds), at(0.3, (3.6 + B * 1.6) * ds), at(0.14, (3.2 + B) * ds)], hc + '0.25)', 0.5);
        } else if (!FLAT) {
          // tank top: bare shoulder & collarbone, a scooped neck, fabric pulled across the chest
          const sk = this.skin;
          c.beginPath(); smoothPath(c, [at(1.1, -1.6 * ds), at(1.0, -3.2 * ds), at(0.92, -2.4 * ds), at(0.9, 1.2 * ds), at(0.86, 3.6 * ds), at(0.98, 2.4 * ds), at(1.08, 1.2 * ds)]);
          c.fillStyle = cyl(c, hip, sh, 3 * ds, sk); c.fill();
          line(c, [at(0.9, -2.4 * ds), at(0.85, 1.0 * ds), at(0.86, 3.6 * ds)], topT.line, 0.32);
          fold(c, at(0.8, 2.6 * ds), at(0.6, 3.0 * ds), at(0.4, (3.2 + B) * ds), topT, 0.28);
          fold(c, at(0.75, -1.0 * ds), at(0.55, 0.6 * ds), at(0.35, 1.6 * ds), topT, 0.26);
          fold(c, at(0.3, -2.6 * ds), at(0.2, -1.0 * ds), at(0.1, 1.6 * ds), topT, 0.24, false);
        }
      }
      // neck: the long muscle from behind the ear to the collarbone, a shadow under the jaw
      const ha = (s.ha !== undefined ? s.ha : s.t + (pose.h || 0) * 0.6), r = b.hr * 0.88;
      const nb = add(sh, [-sin(s.t) * 0.3 * F, 0.6]), ntop = add(sh, [sin(ha) * (b.nk + 0.8) * F, -cos(ha) * (b.nk + 0.8)]);
      const nS = this.seg(c, nb, ntop, [[-0.1, r * 0.66, r * 0.64], [0.5, r * 0.56, r * 0.58], [1.1, r * 0.54, r * 0.54]], this.skin, r * 0.66, 0);
      if (!FLAT) { line(c, [add(ntop, [nS.nx, nS.ny], r * 0.25), lerp(nb, ntop, 0.5), add(nb, [nS.nx * F, nS.ny * F], r * 0.4)], this.skin.soft, 0.22); }
    }
    waist(c, s) {
      const hip = s.hip, sh = s.sh, ds = this.b.wT / 8, o = this.o, bl = this.belt, B = this.belly, F = this.fs;
      if (o === 'shorts') { // waistband of the trunks
        const ax = unit(hip, sh), nF = [-ax[1] * F, ax[0] * F], at = (v, w) => add(lerp(hip, sh, v), nF, w);
        c.beginPath(); smoothPath(c, [at(0.08, 3.6 * ds), at(0.16, 3.5 * ds), at(0.15, -4.1 * ds), at(0.06, -4.3 * ds)]); c.fillStyle = FLAT || this.pants.mid; c.fill();
        line(c, [at(0.13, 3.5 * ds), at(0.12, -4.1 * ds)], this.accent, 0.35); return;
      }
      const ax = unit(hip, sh), nF = [-ax[1] * F, ax[0] * F], v = o === 'gi' ? 0.13 : 0.06, at = (vv, w) => add(lerp(hip, sh, vv), nF, w);
      const wf = (3.45 + B * 1.1) * ds + (o === 'gi' ? 0.75 : 0.35), wb = 4.1 * ds + (o === 'gi' ? 0.7 : 0.3), hw = o === 'gi' ? 1.15 : o === 'tank' && this.b === SP.BUILDS.heavy ? 1.6 : 0.95;
      const c0 = add(lerp(hip, sh, v), nF, 0);
      const pts = [add(add(c0, nF, wf), ax, hw), add(add(c0, nF, wf), ax, -hw), add(add(c0, nF, -wb), ax, -hw), add(add(c0, nF, -wb), ax, hw)];
      // the belt's shadow on the cloth below it
      if (!FLAT) { c.save(); c.globalCompositeOperation = 'source-atop'; c.beginPath(); c.moveTo(...pts[1]); c.lineTo(...pts[2]); c.lineTo(...add(pts[2], ax, -1.4)); c.lineTo(...add(pts[1], ax, -1.4)); c.closePath(); c.fillStyle = 'rgba(14,4,10,0.28)'; c.fill(); c.restore(); }
      c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i < 4; i++) c.lineTo(...pts[i]); c.closePath();
      c.fillStyle = FLAT || cyl(c, add(c0, ax, -hw), add(c0, ax, hw), hw * 1.4, bl); c.fill();
      if (FLAT) return;
      c.save(); c.globalAlpha = 0.2; c.globalCompositeOperation = 'overlay'; c.fillStyle = pattern(c, 'cloth', this.k); c.fill(); c.restore();
      line(c, [add(add(c0, nF, wf), ax, hw * 0.35), add(add(c0, nF, -wb), ax, hw * 0.35)], bl.soft, 0.14); // stitching
      line(c, [add(add(c0, nF, wf), ax, -hw * 0.35), add(add(c0, nF, -wb), ax, -hw * 0.35)], bl.soft, 0.14);
      if ((o === 'gi' || o === 'pants' || o === 'tank') && this.soft) { blob(c, add(c0, nF, wf - 0.3), 1.15, 0.95, Math.atan2(ax[1], ax[0]), bl.mid); blob(c, add(add(c0, nF, wf - 0.3), [0.2, -0.25]), 0.6, 0.45, 0, bl.hi); }
      else if (o === 'gi' || o === 'pants' || o === 'tank') {
        // the knot and its two tails, hanging in front
        const kn = add(c0, nF, wf - 0.3), t1 = add(add(kn, ax, -5.2), nF, 1.0), t2 = add(add(kn, ax, -4.4), nF, -0.5);
        line(c, [kn, add(add(kn, ax, -2.5), nF, 0.8), t1], bl.sh, 1.25); line(c, [kn, add(add(kn, ax, -2.2), nF, 0.1), t2], bl.mid, 1.1);
        line(c, [kn, add(add(kn, ax, -2.5), nF, 0.8), t1], bl.base, 0.7);
        line(c, [add(t1, ax, 0.2), t1], bl.soft, 1.2, 'butt');
        blob(c, kn, 1.15, 0.95, Math.atan2(ax[1], ax[0]), bl.mid); blob(c, add(kn, [0.2, -0.25]), 0.6, 0.45, 0, bl.hi);
      }
    }

    // the belt knot (pose space): the loose tails hang from here
    knotAt(s) {
      const hip = s.hip, sh = s.sh, ds = this.b.wT / 8, o = this.o, B = this.belly, F = s.f > 0 ? 1 : -1;
      const ax = unit(hip, sh), nF = [-ax[1] * F, ax[0] * F], v = o === 'gi' ? 0.13 : 0.06, wf = (3.45 + B * 1.1) * ds + (o === 'gi' ? 0.75 : 0.35);
      return add(lerp(hip, sh, v), nF, wf - 0.3);
    }
    // a point given in the head's own units (x forward, y down, radius 1) in pose space
    headPt(s, pose, hx, hy) {
      const b = this.b, r = b.hr * 0.88, ha = (s.ha !== undefined ? s.ha : s.t + (pose.h || 0) * 0.6), F = s.f > 0 ? 1 : -1;
      const ntop = add(s.sh, [sin(ha) * (b.nk + 0.8) * F, -cos(ha) * (b.nk + 0.8)]);
      const x = 0.25 * r + r * hx, y = -0.85 * r + r * hy, ca = cos(ha), sa = sin(ha);
      return [ntop[0] + F * (x * ca - y * sa), ntop[1] + x * sa + y * ca];
    }

    /* head: a face in profile, ear, hair, facial hair */
    head(c, s, pose) {
      const b = this.b, ap = this.ap, r = b.hr * 0.88, ha = (s.ha !== undefined ? s.ha : s.t + (pose.h || 0) * 0.6), F = this.fs;
      const ntop = add(s.sh, [sin(ha) * (b.nk + 0.8) * F, -cos(ha) * (b.nk + 0.8)]);
      c.save(); c.translate(ntop[0], ntop[1]); if (F < 0) c.scale(-1, 1); c.rotate(ha * R);
      c.translate(0.25 * r, -0.85 * r); c.scale(r, r);
      const sk = this.skin, hr = this.hair;
      if ((ap.hair === 'long' || ap.hair === 'locs' || ap.hair === 'pony') && !this.soft) this.hairBack(c, ap.hair, hr);
      else if (ap.hair === 'long' || ap.hair === 'locs') { // the roots of the loose hair, close to the head (the rest hangs from the physics layer)
        const grad = c.createLinearGradient(-0.4, -0.9, -1.0, 0.6); grad.addColorStop(0, hr.hi); grad.addColorStop(0.3, hr.base); grad.addColorStop(1, hr.deep);
        c.beginPath(); smoothPath(c, [[-0.5, -0.98], [-1.08, -0.5], [-1.24, 0.25], [-1.0, 0.62], [-0.62, 0.4], [-0.36, -0.2], [-0.2, -0.6]]); c.fillStyle = grad; c.fill();
      }
      const face = [[-1.0, -0.12], [-0.78, -0.8], [-0.1, -1.1], [0.55, -0.96], [0.88, -0.6], [0.99, -0.3], [0.92, -0.14], [1.0, 0.0], [1.14, 0.18], [1.29, 0.32], [1.08, 0.38], [1.1, 0.5], [0.99, 0.58], [1.06, 0.66], [0.96, 0.8], [1.03, 0.97], [0.75, 1.14], [0.18, 1.0], [-0.28, 0.72], [-0.82, 0.46]];
      const g = c.createRadialGradient(0.5, -0.5, 0.05, 0.15, 0.1, 1.55);
      g.addColorStop(0, sk.hi); g.addColorStop(0.38, sk.base); g.addColorStop(0.66, sk.term); g.addColorStop(0.86, sk.sh); g.addColorStop(1, sk.deep);
      c.beginPath(); smoothPath(c, face); c.fillStyle = FLAT || g; c.fill();
      if (FLAT) { c.restore(); return; }
      c.save(); c.globalAlpha = 0.08; c.globalCompositeOperation = 'overlay'; c.fillStyle = pattern(c, 'skin', this.k * r); c.fill(); c.restore();
      // planes of the face: jaw shadow, cheekbone light, the socket under the brow
      blob(c, [0.35, 0.78], 0.55, 0.22, -0.5, css(mixc(sk.rgb, [30, 8, 12], 0.5), 0.35));
      blob(c, [0.62, 0.22], 0.28, 0.13, -0.25, 'rgba(255,240,222,0.22)');
      blob(c, [0.72, -0.1], 0.24, 0.15, 0.1, css(mixc(sk.rgb, [20, 6, 12], 0.55), 0.55));
      // ear
      c.beginPath(); c.ellipse(-0.2, 0.1, 0.17, 0.27, 0.15, 0, TAU); c.fillStyle = sk.mid; c.fill();
      c.beginPath(); c.ellipse(-0.18, 0.13, 0.08, 0.15, 0.15, 0, TAU); c.fillStyle = css(mixc(sk.rgb, [40, 10, 10], 0.55)); c.fill();
      line(c, [[-0.32, -0.08], [-0.36, 0.12], [-0.28, 0.32]], 'rgba(255,236,214,0.35)', 0.05);
      // eye: white, iris with a catch-light, heavy upper lid, lashes; the brow above
      c.beginPath(); c.moveTo(0.6, -0.1); c.quadraticCurveTo(0.75, -0.19, 0.89, -0.08); c.quadraticCurveTo(0.75, -0.02, 0.6, -0.1); c.fillStyle = '#e6d8cc'; c.fill();
      blob(c, [0.81, -0.09], 0.065, 0.07, 0, '#2a160c'); blob(c, [0.82, -0.09], 0.035, 0.04, 0, '#080404');
      c.fillStyle = 'rgba(255,255,255,0.95)'; c.fillRect(0.825, -0.125, 0.025, 0.025);
      line(c, [[0.58, -0.12], [0.75, -0.22], [0.91, -0.1]], '#140806', 0.07);
      line(c, [[0.62, -0.03], [0.76, 0.0], [0.88, -0.05]], css(mixc(sk.rgb, [40, 10, 10], 0.5), 0.6), 0.035);
      const brow = ap.temples ? hr.base : hr.base;
      line(c, [[0.46, -0.32], [0.72, -0.44], [1.0, -0.31]], brow, 0.14); line(c, [[0.5, -0.36], [0.74, -0.44], [0.96, -0.36]], 'rgba(255,255,255,0.08)', 0.04);
      // nose and mouth
      line(c, [[0.98, -0.08], [1.12, 0.12], [1.24, 0.28]], 'rgba(255,240,222,0.35)', 0.05);
      blob(c, [1.06, 0.33], 0.075, 0.045, 0.3, sk.deep);
      line(c, [[1.0, 0.36], [0.94, 0.3], [0.92, 0.24]], sk.soft, 0.04);
      const lip = css(mixc(sk.rgb, [150, 50, 50], 0.35));
      blob(c, [1.03, 0.53], 0.07, 0.05, 0.4, lip); blob(c, [1.02, 0.65], 0.07, 0.055, -0.3, lip);
      line(c, [[1.04, 0.59], [0.94, 0.6], [0.84, 0.62]], css(mixc(sk.rgb, [40, 6, 6], 0.7)), 0.05);
      if (ap.scar) line(c, [[0.42, 0.14], [0.58, 0.28]], 'rgba(170,30,30,0.8)', 0.05);
      // facial hair
      if (ap.beard) {
        const bd = [[-0.05, 0.12], [0.2, 0.44], [0.6, 0.5], [0.9, 0.43], [1.1, 0.48], [1.12, 0.64], [1.06, 0.76], [1.12, 1.04], [0.92, 1.32], [0.46, 1.38], [0.02, 1.12], [-0.24, 0.74], [-0.28, 0.3]];
        const gb = c.createLinearGradient(0.6, 0.3, 0.4, 1.4); gb.addColorStop(0, hr.hi); gb.addColorStop(0.35, hr.base); gb.addColorStop(1, hr.deep);
        c.beginPath(); smoothPath(c, bd); c.fillStyle = gb; c.fill();
        c.save(); c.globalAlpha = 0.3; c.globalCompositeOperation = 'overlay'; c.fillStyle = pattern(c, 'hair', this.k * r); c.fill(); c.restore();
        for (let i = 0; i < 14; i++) { const x = -0.12 + i * 0.085; line(c, [[x, 0.55 + (i % 3) * 0.05], [x - 0.04, 0.9], [x - 0.1, 1.15 + (i % 2) * 0.15]], i % 2 ? css(mixc(hr.rgb, [255, 240, 220], 0.3), 0.3) : css(hr.rgb.map(v => v * 0.5), 0.4), 0.03); }
        line(c, [[1.04, 0.59], [0.94, 0.6], [0.84, 0.62]], 'rgba(30,6,6,0.9)', 0.06);
        blob(c, [1.02, 0.65], 0.06, 0.04, -0.3, lip);
      } else {
        if (ap.mustache) { c.beginPath(); c.moveTo(1.13, 0.46); c.quadraticCurveTo(0.96, 0.4, 0.74, 0.6); c.quadraticCurveTo(0.96, 0.56, 1.12, 0.55); c.closePath(); c.fillStyle = hr.base; c.fill(); line(c, [[1.08, 0.46], [0.86, 0.52]], hr.hi, 0.04); }
        if (ap.goatee) { c.beginPath(); smoothPath(c, [[0.98, 0.78], [1.08, 0.96], [0.98, 1.16], [0.8, 1.14], [0.86, 0.9]]); c.fillStyle = hr.base; c.fill(); }
        else if (!ap.mustache) blob(c, [0.4, 0.82], 0.5, 0.18, -0.45, css(mixc(sk.rgb, [40, 30, 40], 0.25), 0.18)); // a trace of stubble
      }
      this.hairTop(c, ap.hair, hr);
      if (ap.band) { // mongkon: a twisted cord ring
        c.beginPath(); c.ellipse(0.0, -0.52, 1.02, 0.2, -0.22, 0, TAU); c.lineWidth = 0.18; c.strokeStyle = this.accent; c.stroke();
        c.setLineDash([0.1, 0.1]); c.strokeStyle = '#b01818'; c.lineWidth = 0.1; c.stroke(); c.setLineDash([]);
      }
      c.restore();
    }
    hairBack(c, style, hr) {
      const grad = c.createLinearGradient(-0.4, -0.9, -1.0, 1.8); grad.addColorStop(0, hr.hi); grad.addColorStop(0.2, hr.base); grad.addColorStop(1, hr.deep);
      const shape = style === 'pony' ? [[-0.8, -0.55], [-1.5, -0.35], [-2.05, 0.4], [-1.95, 1.35], [-1.55, 0.65], [-1.2, 0.05], [-0.8, -0.1]]
        : style === 'locs' ? [[-0.5, -0.95], [-1.2, -0.3], [-1.45, 0.7], [-1.35, 1.75], [-0.9, 2.0], [-0.55, 1.3], [-0.3, 0.4], [-0.15, -0.4]]
          : [[-0.55, -0.92], [-1.18, -0.2], [-1.38, 0.75], [-1.28, 1.7], [-0.82, 1.95], [-0.52, 1.25], [-0.32, 0.4], [-0.18, -0.4]];
      c.beginPath(); smoothPath(c, shape); c.fillStyle = grad; c.fill();
      c.save(); c.globalAlpha = 0.35; c.globalCompositeOperation = 'overlay'; c.fillStyle = pattern(c, 'hair', this.k * this.b.hr * 0.88); c.fill(); c.restore();
      if (style === 'locs') for (let i = 0; i < 8; i++) line(c, [[-0.45 - i * 0.11, -0.6 + i * 0.08], [-1.0 - i * 0.04, 0.5 + (i % 2) * 0.2], [-0.75 - i * 0.07, 1.85 - (i % 3) * 0.25]], i % 2 ? hr.hi : hr.deep, 0.11);
      else for (let i = 0; i < 6; i++) line(c, [[-0.5 - i * 0.12, -0.7 + i * 0.12], [-1.1 - i * 0.03, 0.6], [-0.9 - i * 0.06, 1.7 - (i % 2) * 0.3]], i % 2 ? hr.hi : hr.deep, 0.05);
    }
    hairTop(c, style, hr) {
      if (style === 'bald') { blob(c, [0.1, -0.86], 0.36, 0.12, -0.2, 'rgba(255,240,220,0.35)'); return; }
      const g = c.createLinearGradient(0.3, -1.25, -0.4, 0.3); g.addColorStop(0, hr.hi); g.addColorStop(0.16, hr.base); g.addColorStop(1, hr.deep);
      let cap;
      if (style === 'spiky') cap = [[-1.08, 0.2], [-1.28, -0.35], [-0.98, -0.52], [-1.1, -0.98], [-0.58, -0.92], [-0.5, -1.45], [-0.08, -1.1], [0.22, -1.5], [0.45, -1.08], [0.88, -1.2], [0.84, -0.74], [1.04, -0.62], [0.62, -0.57], [0.05, -0.68], [-0.35, -0.45], [-0.55, 0.05]];
      else if (style === 'flat') cap = [[-1.06, 0.18], [-1.12, -0.55], [-0.8, -1.16], [0.02, -1.3], [0.72, -1.14], [1.0, -0.74], [0.7, -0.66], [0.06, -0.8], [-0.4, -0.55], [-0.6, 0.05]];
      else if (style === 'locs') cap = [[-1.1, 0.32], [-1.18, -0.5], [-0.78, -1.14], [0.0, -1.32], [0.66, -1.14], [0.99, -0.62], [0.8, -0.44], [0.55, -0.6], [0.05, -0.72], [-0.4, -0.5], [-0.6, 0.12]];
      else cap = [[-1.06, 0.2], [-1.12, -0.5], [-0.74, -1.1], [0.0, -1.24], [0.64, -1.1], [0.95, -0.66], [0.62, -0.6], [0.08, -0.73], [-0.38, -0.5], [-0.58, 0.05]];
      c.beginPath(); smoothPath(c, cap); c.fillStyle = g; c.fill();
      c.save(); c.globalAlpha = 0.4; c.globalCompositeOperation = 'overlay'; c.fillStyle = pattern(c, 'hair', this.k * this.b.hr * 0.88); c.fill(); c.restore();
      if (this.ap.temples) { c.beginPath(); smoothPath(c, [[-0.55, -0.45], [-0.2, -0.62], [0.2, -0.66], [0.1, -0.38], [-0.4, -0.1]]); c.fillStyle = this.ap.temples; c.globalAlpha = 0.7; c.fill(); c.globalAlpha = 1; }
      // strands combed back and the lamp's sheen across the crown
      for (let i = 0; i < 9; i++) line(c, [[0.7 - i * 0.18, -1.0 + Math.abs(i - 4) * 0.03], [0.4 - i * 0.18, -0.95 + Math.abs(i - 4) * 0.02], [0.1 - i * 0.16, -0.7 + i * 0.03]], i % 2 ? css(mixc(hr.rgb, [255, 244, 226], 0.35), 0.4) : css(hr.rgb.map(v => v * 0.5), 0.5), 0.04);
      line(c, [[-0.55, -1.0], [-0.05, -1.17], [0.45, -1.06]], 'rgba(255,246,230,0.3)', 0.09);
      if (style === 'knot') {
        const kg = c.createRadialGradient(-0.5, -1.3, 0.05, -0.55, -1.15, 0.5); kg.addColorStop(0, hr.hi); kg.addColorStop(0.4, hr.base); kg.addColorStop(1, hr.deep);
        c.beginPath(); c.ellipse(-0.55, -1.16, 0.43, 0.37, -0.3, 0, TAU); c.fillStyle = kg; c.fill();
        line(c, [[-0.78, -0.92], [-0.56, -0.86], [-0.34, -0.94]], hr.deep, 0.12);
        for (let i = 0; i < 3; i++) line(c, [[-0.85 + i * 0.2, -1.3], [-0.6 + i * 0.15, -1.45], [-0.35 + i * 0.1, -1.25]], hr.hi, 0.03);
      }
      if (style === 'locs') for (let i = 0; i < 6; i++) line(c, [[0.3 - i * 0.26, -0.82 + i * 0.04], [0.36 - i * 0.3, -0.32], [0.16 - i * 0.32, 0.2 + (i % 2) * 0.22]], i % 2 ? hr.hi : hr.deep, 0.12);
      if (style === 'long') for (let i = 0; i < 3; i++) line(c, [[-0.3 - i * 0.18, -0.75], [-0.42 - i * 0.2, -0.2], [-0.55 - i * 0.22, 0.35]], css(hr.rgb, 0.6), 0.07);
    }
  }

  /* ---------- a thin dark contour around the whole figure ---------- */
  // painted on small scratch canvases, then copied into the atlas in one go
  const mkc = () => { const cv = document.createElement('canvas'); return [cv, cv.getContext('2d')]; };
  const [pc, px] = mkc(), [oc, ox] = mkc(), [ac, axc] = mkc();
  function sized(w) { if (pc.width !== w) { pc.width = pc.height = oc.width = oc.height = ac.width = ac.height = w; } }
  function outlined(w, rr, rim) {
    ox.globalCompositeOperation = 'source-over'; ox.clearRect(0, 0, w, w); ox.drawImage(pc, 0, 0);
    ox.globalCompositeOperation = 'source-in'; ox.fillStyle = 'rgba(26,12,10,0.88)'; ox.fillRect(0, 0, w, w);
    axc.clearRect(0, 0, w, w);
    axc.drawImage(oc, rr, 0); axc.drawImage(oc, -rr, 0); axc.drawImage(oc, 0, rr); axc.drawImage(oc, 0, -rr);
    axc.drawImage(pc, 0, 0);
    if (rim) {
      ox.globalCompositeOperation = 'source-over'; ox.clearRect(0, 0, w, w); ox.drawImage(pc, 0, 0);
      ox.globalCompositeOperation = 'destination-out'; ox.drawImage(pc, -rim * 0.35, rim);
      ox.globalCompositeOperation = 'source-in'; ox.fillStyle = 'rgb(255,228,186)'; ox.fillRect(0, 0, w, w);
      axc.save(); axc.globalAlpha = 0.5; axc.globalCompositeOperation = 'source-atop'; axc.drawImage(ox.canvas, 0, 0); axc.restore();
    }
    return ac;
  }

  /* ---------- painted sprite set: the SpriteSet interface, so lights, shadows, reflections and trails work unchanged ---------- */
  const PB = { t: 0, n: 0, max: 2 }; // a frame-time budget for painting new frames
  class PaintSet {
    constructor(app, opts) {
      opts = opts || {};
      this.ap = app; this.classic = false; this.paint = true;
      this.k = Math.max(3, Math.min(6, Math.round((opts.k || 3.5) * 2) / 2));
      this.b = SP.BUILDS[app.build] || SP.BUILDS.normal;
      this.painter = new Painter(app, opts.light); this.painter.soft = !!opts.soft; this.soft = !!opts.soft;
      this.slot = Math.round(FW * this.k); this.cols = 4;
      this.map = new Map(); this.atlases = []; this.n = 0; this.clock = 0;
      // ~40 MB of painted frames per fighter at any sharpness: pages of 4x4 frames, as many pages as fit
      const page = Math.pow(this.slot * this.cols, 2) * 4;
      this.cap = Math.max(3, Math.min(8, Math.floor(42e6 / page))) * this.cols * this.cols;
    }
    render(key, pose) {
      const per = this.cols * this.cols;
      let idx;
      if (this.n < this.cap) idx = this.n++;
      else { let old = null, okk = null; for (const [kk, v] of this.map) if (!old || v.u < old.u) { old = v; okk = kk; } this.map.delete(okk); idx = old.i; }
      const ai = Math.floor(idx / per), li = idx % per;
      if (!this.atlases[ai]) { const cv = document.createElement('canvas'); cv.width = cv.height = this.slot * this.cols; this.atlases[ai] = cv; }
      const cv = this.atlases[ai], x = (li % this.cols) * this.slot, y = Math.floor(li / this.cols) * this.slot, c = cv.getContext('2d'), w = this.slot;
      sized(w); px.setTransform(1, 0, 0, 1, 0, 0); px.clearRect(0, 0, w, w);
      px.save(); px.translate(OX * this.k, OY * this.k); px.scale(this.k, this.k); px.lineJoin = 'round';
      try { this.painter.draw(px, pose, this.k); } catch (e) { FLAT = null; }
      px.restore();
      c.clearRect(x, y, w, w); c.drawImage(outlined(w, Math.max(1, this.k * 0.4), Math.max(1, this.k * 0.45)), x, y);
      const f = { cv, x, y, k: this.k, i: idx, u: ++this.clock }; this.map.set(key, f);
      return f;
    }
    frame(key, pose) {
      let f = this.map.get(key);
      if (f) { f.u = ++this.clock; return f; }
      // within one display frame only a few new paintings: an in-between frame may borrow its neighbour for a moment
      const now = performance.now(); if (now - PB.t > 12) { PB.t = now; PB.n = 0; }
      if (PB.n >= PB.max) {
        const m = /^(.*)>(.*)@([\d.]+)$/.exec(key);
        if (m) { const alt = this.map.get(+m[3] < 0.5 ? m[1] : m[2]) || this.map.get(+m[3] < 0.5 ? m[2] : m[1]); if (alt) { alt.u = ++this.clock; return alt; } }
      }
      PB.n++;
      return this.render(key, pose);
    }
    has(key) { return this.map.has(key); }
    dispose() { for (const cv of this.atlases) if (cv) { cv.width = 0; cv.height = 0; } this.atlases = []; this.map.clear(); this.n = 0; this._pw = null; }
    draw(ctx, key, pose, gx, gy, dir, sc) {
      const f = this.frame(key, pose), k = this.k, S = (sc || 1) / k, w = this.slot;
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      if (dir < 0) { ctx.translate(gx + OX * (sc || 1), 0); ctx.scale(-1, 1); ctx.drawImage(f.cv, f.x, f.y, w, w, 0, gy - OY * (sc || 1), w * S, w * S); }
      else ctx.drawImage(f.cv, f.x, f.y, w, w, gx - OX * (sc || 1), gy - OY * (sc || 1), w * S, w * S);
      ctx.restore();
    }
  }
  // frames worth painting before the first bell
  PaintSet.WARM = [['stance', 'stance2'], ['stance', 'block'], ['stance', 'crouch'], ['stance', 'hith'], ['hith', 'stance'], ['stance', 'hitm'], ['hitm', 'stance'], ['stance', 'dash'], ['ready', 'stance'], ['stance', 'dodge'], ['crouch', 'lblock']];

  K.Paint = { PaintSet, Painter, budget: PB };
})(window.K88 = window.K88 || {});
