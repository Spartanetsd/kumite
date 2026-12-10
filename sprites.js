/* KUMITE '88 — sprites.js
   Original pixel-art rig: poses -> skeleton -> indexed raster -> outlined sprite.
   The same skeleton is used by combat for hurt/strike geometry, so visuals and hits match. */
'use strict';
(function (K) {
  const R = Math.PI / 180;
  const sin = a => Math.sin(a * R), cos = a => Math.cos(a * R);

  /* ---------- palette indices ---------- */
  const T = 0, O = 1, SK = 2, SKS = 3, SKD = 4, C = 5, CS = 6, CD = 7, P = 8, PS = 9, PD = 10,
    B = 11, BD = 12, H = 13, HL = 14, E = 15, A = 16, AD = 17, M = 18,
    SKH = 19, CH = 20, PH = 21, BH = 22, AH = 23, WE = 24;
  const EDGE = new Uint8Array(32);
  for (let i = 0; i < 32; i++) EDGE[i] = i;
  EDGE[SK] = SKS; EDGE[SKS] = SKD; EDGE[C] = CS; EDGE[CS] = CD; EDGE[P] = PS; EDGE[PS] = PD; EDGE[A] = AD;
  const SHADE = { [SK]: SKS, [C]: CS, [P]: PS, [A]: AD, [B]: BD };
  const HI = new Uint8Array(32); for (let i = 0; i < 32; i++) HI[i] = i;
  HI[SK] = SKH; HI[SKS] = SK; HI[C] = CH; HI[CS] = C; HI[P] = PH; HI[PS] = P; HI[B] = BH; HI[A] = AH; HI[AD] = A; HI[H] = HL;
  const SH = EDGE.slice(); SH[B] = BD; SH[H] = H;

  function hex(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, t) { return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t)); }
  function toHex(c) { return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); }
  function shade(h, t, toward) { return toHex(mix(hex(h), hex(toward || '#101030'), t)); }

  function makePalette(col, classic, light) {
    const k = classic ? 0.36 : 0.3, L = light || null;
    const tint = h => (L && L.amb) ? toHex(mix(hex(h), hex(L.amb), L.ambK || 0.1)) : h;
    const p = [];
    p[T] = null; p[O] = col.outline || (L ? '#0c0a16' : '#14121e');
    const skin = tint(col.skin), gi = tint(col.gi), pants = tint(col.pants || col.gi), belt = tint(col.belt), hair = tint(col.hair), acc = tint(col.accent || '#c82828');
    p[SK] = skin; p[SKS] = shade(skin, k, '#5a1e1e'); p[SKD] = shade(skin, k * 1.9, '#3a0e14');
    p[C] = gi; p[CS] = shade(gi, k, '#283060'); p[CD] = shade(gi, k * 1.9, '#141a3a');
    p[P] = pants; p[PS] = shade(pants, k, '#283060'); p[PD] = shade(pants, k * 1.9, '#141a3a');
    p[B] = belt; p[BD] = shade(belt, 0.45);
    p[H] = hair; p[HL] = toHex(mix(hex(hair), [200, 200, 220], 0.25));
    p[E] = '#120c14'; p[A] = acc; p[AD] = shade(acc, 0.4); p[M] = '#7a2626';
    const rim = (L && L.rim) || '#fff4e6';
    p[SKH] = toHex(mix(hex(skin), hex(rim), 0.38)); p[CH] = toHex(mix(hex(gi), hex(rim), 0.5)); p[PH] = toHex(mix(hex(pants), hex(rim), 0.42));
    p[BH] = toHex(mix(hex(belt), hex(rim), 0.4)); p[AH] = toHex(mix(hex(acc), hex(rim), 0.4)); p[WE] = '#f4f0ea';
    if (L) p[HL] = toHex(mix(hex(hair), hex(rim), 0.35));
    if (classic) { p[CD] = p[CS]; p[PD] = p[PS]; p[SKD] = p[SKS]; }
    return p.map(h => h ? hex(h) : null);
  }

  /* ---------- tiny indexed rasterizer (crisp, no anti-aliasing) ---------- */
  class Raster {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h); }
    clear() { this.d.fill(0); }
    px(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
    get(x, y) { return (x >= 0 && y >= 0 && x < this.w && y < this.h) ? this.d[y * this.w + x] : 0; }
    poly(pts, c) {
      let y0 = 1e9, y1 = -1e9;
      for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
      y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(this.h - 1, Math.ceil(y1));
      const n = pts.length, xs = [];
      for (let y = y0; y <= y1; y++) {
        const yc = y + 0.5; xs.length = 0;
        for (let i = 0; i < n; i++) {
          const a = pts[i], b = pts[(i + 1) % n];
          if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
        }
        xs.sort((p, q) => p - q);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          const xa = Math.max(0, Math.ceil(xs[i] - 0.5)), xb = Math.min(this.w - 1, Math.floor(xs[i + 1] - 0.5));
          for (let x = xa; x <= xb; x++) this.d[y * this.w + x] = c;
        }
      }
    }
    ellipse(cx, cy, rx, ry, c) {
      const y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(this.h - 1, Math.ceil(cy + ry));
      for (let y = y0; y <= y1; y++) {
        const dy = (y + 0.5 - cy) / ry; if (dy * dy > 1) continue;
        const dx = rx * Math.sqrt(1 - dy * dy);
        const xa = Math.max(0, Math.ceil(cx - dx - 0.5)), xb = Math.min(this.w - 1, Math.floor(cx + dx - 0.5));
        for (let x = xa; x <= xb; x++) this.d[y * this.w + x] = c;
      }
    }
    seg(x0, y0, x1, y1, w0, w1, c, caps) {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      this.poly([[x0 + nx * w0 / 2, y0 + ny * w0 / 2], [x1 + nx * w1 / 2, y1 + ny * w1 / 2], [x1 - nx * w1 / 2, y1 - ny * w1 / 2], [x0 - nx * w0 / 2, y0 - ny * w0 / 2]], c);
      if (caps & 1) this.ellipse(x0, y0, w0 / 2, w0 / 2, c);
      if (caps & 2) this.ellipse(x1, y1, w1 / 2, w1 / 2, c);
    }
    line(x0, y0, x1, y1, c) {
      x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.floor(x1); y1 = Math.floor(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let e = dx + dy;
      for (let i = 0; i < 200; i++) {
        this.px(x0, y0, c); if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; }
      }
    }
    edge(map) { // recolor boundary pixels of this layer
      const w = this.w, h = this.h, d = this.d, out = d.slice();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, v = d[i]; if (!v) continue;
        if (!this.get(x - 1, y) || !this.get(x + 1, y) || !this.get(x, y - 1) || !this.get(x, y + 1)) out[i] = map[v];
      }
      this.d = out;
    }
    edgeLit(hi, sh, thick) { // top edges catch the light, lower/side edges fall into shade
      const w = this.w, h = this.h, d = this.d, out = d.slice();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, v = d[i]; if (!v) continue;
        const up = y > 0 ? d[i - w] : 0, dn = y < h - 1 ? d[i + w] : 0, lf = x > 0 ? d[i - 1] : 0, rt = x < w - 1 ? d[i + 1] : 0;
        if (!up) out[i] = hi[v];
        else if (!dn || !lf || !rt) out[i] = sh[v];
        else if (thick && y < h - 2 && !d[i + 2 * w]) out[i] = sh[v];
        else if (thick && y > 1 && !d[i - 2 * w] && hi[v] !== v) out[i] = hi[v] === SKH || hi[v] === CH || hi[v] === PH ? v : v;
      }
      this.d = out;
    }
    over(src) { const s = src.d, d = this.d; for (let i = 0; i < d.length; i++) if (s[i]) d[i] = s[i]; }
    outline(c) {
      const w = this.w, h = this.h, d = this.d, out = d.slice();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (d[i]) continue;
        if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) out[i] = c;
      }
      this.d = out;
    }
    toCanvas(pal, cv, ox, oy) {
      const ctx = cv.getContext('2d'), img = ctx.createImageData(this.w, this.h), a = img.data, d = this.d;
      for (let i = 0; i < d.length; i++) {
        const c = pal[d[i]]; if (!c) continue;
        a[i * 4] = c[0]; a[i * 4 + 1] = c[1]; a[i * 4 + 2] = c[2]; a[i * 4 + 3] = 255;
      }
      ctx.putImageData(img, ox || 0, oy || 0);
    }
  }

  /* ---------- body builds ---------- */
  const BUILDS = {
    normal: { th: 14, sh: 14, to: 19, ua: 11, fa: 10, hr: 4.6, nk: 2, ft: 5.5, wT: 8, wK: 6.5, wS: 5.5, wU: 5.6, wF: 4.6, wH: 11, wSh: 12, fist: 2.3 },
    light:  { th: 14, sh: 14.5, to: 18.5, ua: 11, fa: 10, hr: 4.4, nk: 2, ft: 5.5, wT: 7, wK: 5.8, wS: 5, wU: 5, wF: 4.2, wH: 10, wSh: 11, fist: 2.2 },
    tall:   { th: 15.5, sh: 15.5, to: 20, ua: 12, fa: 11, hr: 4.7, nk: 2, ft: 6, wT: 8, wK: 6.5, wS: 5.5, wU: 5.6, wF: 4.6, wH: 11, wSh: 12.5, fist: 2.4 },
    heavy:  { th: 13.5, sh: 13.5, to: 19, ua: 11, fa: 10, hr: 5, nk: 1.5, ft: 6, wT: 10.5, wK: 8.5, wS: 7, wU: 7.2, wF: 6, wH: 16, wSh: 16, fist: 2.8 }
  };

  /* ---------- poses (facing right; angles in degrees, 0 = down, 90 = forward) ----------
     t torso lean (+fwd), h head tilt, na/fa near/far arm [upper, elbow bend],
     nl/fl near/far leg [thigh, knee bend, foot abs], g = feet on ground, f = mirrored (turned back). */
  const POSES = {
    stance:  { hy: -27.95, t: 8, na: [22, 118], fa: [62, 74], nl: [-28, -8], fl: [22, -16], g: 1 },
    stance2: { hy: -27.9, t: 10, na: [24, 116], fa: [60, 78], nl: [-23, -15], fl: [29, -30], g: 1 },
    ready:   { hy: -29.3, t: 0, na: [10, 30], fa: [14, 22], nl: [-5, 0], fl: [6, 0], g: 1 },
    bow:     { gz: 0, hy: -29.4, t: 42, h: 12, na: [26, 8], fa: [30, 4], nl: [-3, 0], fl: [4, 0], g: 1 },
    walk1:   { hy: -26.5, t: 9, na: [22, 118], fa: [62, 74], nl: [-24, -10], fl: [30, -8], g: 1 },
    walk2:   { hy: -27.9, t: 9, na: [22, 118], fa: [62, 74], nl: [-6, -40], fl: [24, -12], g: 1 },
    walk3:   { hy: -28.4, t: 8, na: [22, 118], fa: [62, 74], nl: [-20, -6], fl: [12, -30], g: 1 },
    walk4:   { hy: -28.7, t: 8, na: [22, 118], fa: [62, 74], nl: [-32, -6], fl: [18, -14], g: 1 },
    crouch:  { hy: -20.1, t: 26, na: [28, 116], fa: [70, 66], nl: [0, -83], fl: [65, -90], g: 1 },
    jab1:    { hx: 1, hy: -27.63, t: 12, na: [22, 118], fa: [78, 34], nl: [-26, -11], fl: [30, -36], g: 1 },
    jab2:    { hx: 2, hy: -26.73, t: 15, na: [20, 120], fa: [90, 16], nl: [-29, -11], fl: [35, -48], g: 1 },
    gyk1:    { hx: 1, hy: -27.42, t: 8, na: [-30, 115], fa: [74, 46], nl: [-26, -11], fl: [32, -39], g: 1 },
    gyk2:    { hx: 8, hy: -24.7, t: 20, na: [90, 0], fa: [-18, 105], nl: [-40, 0], fl: [40, -14], g: 1 },
    lp1:     { hy: -20.1, t: 26, na: [-10, 110], fa: [70, 66], nl: [0, -83], fl: [65, -90], g: 1 },
    lp2:     { hx: 1, hy: -19.7, t: 30, na: [74, 0], fa: [20, 110], nl: [-4, -81], fl: [64, -94], g: 1 },
    fk1:     { hy: -28.6, t: 2, na: [24, 116], fa: [56, 80], nl: [86, -128, 58], fl: [6, -10], g: 1 },
    fk2:     { hx: -1, hy: -28.7, t: -8, na: [28, 110], fa: [48, 86], nl: [88, -6, 170], fl: [4, -6], g: 1 },
    rh1:     { hy: -28.4, t: -4, na: [26, 112], fa: [62, 72], nl: [104, -134], fl: [-2, -10], g: 1 },
    rh2:     { hx: 5, hy: -28.4, t: -24, h: -6, na: [10, 110], fa: [70, 60], nl: [126, -4, 138], fl: [-4, -6], g: 1 },
    bk1:     { gz: 0, f: 1, hy: -28.8, t: 18, na: [40, 90], fa: [60, 80], nl: [-10, -14], fl: [16, -10], g: 1 },
    bk2:     { gz: 0, f: 1, hy: -29.2, t: 34, na: [50, 80], fa: [70, 60], nl: [60, -124], fl: [10, -12], g: 1 },
    bk3:     { gz: 0, f: 1, hx: -3, hy: -29, t: 54, h: -14, na: [70, 40], fa: [96, 30], nl: [-96, 0, 2], fl: [14, -14], g: 1 },
    sw1:     { hy: -15.8, t: 32, na: [40, 90], fa: [60, 40], nl: [56, -118], fl: [72, -128], g: 1 },
    sw2:     { hx: 0, hy: -9.1, t: 40, na: [70, 80], fa: [20, 10], nl: [99, -2, 100], fl: [74, -136], g: 1 },
    jmp1:    { hy: -32, t: 4, na: [40, 110], fa: [80, 70], nl: [60, -120], fl: [40, -96] },
    jmp2:    { hy: -32, t: 10, na: [40, 110], fa: [80, 70], nl: [82, -140], fl: [66, -128] },
    jmp3:    { hy: -32, t: 4, na: [30, 110], fa: [70, 70], nl: [20, -40], fl: [36, -44] },
    jk1:     { hy: -32, t: -6, na: [30, 110], fa: [70, 70], nl: [86, -130], fl: [60, -130] },
    jk2:     { hy: -32, t: -16, na: [20, 120], fa: [62, 70], nl: [104, -2, 104], fl: [56, -138] },
    ap2:     { hy: -32, t: 18, na: [94, 0], fa: [30, 110], nl: [60, -110], fl: [40, -96] },
    block:   { hy: -28, t: 4, na: [36, 104], fa: [86, 80], nl: [-24, -11], fl: [28, -27], g: 1 },
    lblock:  { hy: -20.1, t: 22, na: [30, 112], fa: [44, 6], nl: [0, -83], fl: [65, -90], g: 1 },
    dodge:   { hx: -5, hy: -25.4, t: -30, h: -8, na: [40, 100], fa: [80, 80], nl: [11, -65], fl: [44, -35], g: 1 },
    hith:    { gz: 0, hx: -2, hy: -28.36, t: -18, h: -22, na: [-20, 50], fa: [30, 40], nl: [-13, -26], fl: [24, -11], g: 1 },
    hitm:    { gz: 0, hx: -3, hy: -27.6, t: 38, h: 16, na: [16, 70], fa: [20, 60], nl: [-3, -42], fl: [29, -18], g: 1 },
    stagger: { gz: 0, hx: -3, hy: -28.07, t: -12, h: -8, na: [104, 10], fa: [-60, 30], nl: [-6, -37], fl: [26, -11], g: 1 },
    fall:    { gz: 0, hy: -22, t: -58, h: -10, na: [-120, 20], fa: [-150, 30], nl: [62, -24], fl: [42, -36] },
    down:    { gz: 0, hy: -5, t: -90, h: -4, na: [-170, 10], fa: [-140, 20], nl: [84, -6, 160], fl: [96, -30, 170] },
    kneel:   { gz: 0, hy: -16.8, t: 20, na: [60, 60], fa: [80, 50], nl: [0, -92], fl: [84, -90], g: 1 },
    lose:    { gz: 0, hy: -16.8, t: 36, h: 28, na: [20, 10], fa: [70, 30], nl: [0, -92], fl: [84, -90], g: 1 },
    win:     { gz: 0, hy: -28.9, t: -3, h: -6, na: [160, 8], fa: [26, 104], nl: [-12, -4], fl: [14, -6], g: 1 },
    win2:    { gz: 0, hy: -28.9, t: -2, h: -8, na: [164, 6], fa: [26, 104], nl: [-12, -4], fl: [14, -6], g: 1 },
    feint:   { hx: 2, hy: -27.33, t: 14, na: [22, 118], fa: [76, 40], nl: [-28, -11], fl: [31, -42], g: 1 },
    // 1.5: movement & reaction poses
    dash:    { hx: 3, hy: -25.7, t: 24, h: -6, na: [34, 104], fa: [76, 58], nl: [-46, -20, 62], fl: [42, -50], g: 1 },
    hitl:    { gz: 0, hx: -2, hy: -23.2, t: 26, h: 12, na: [36, 64], fa: [56, 52], nl: [4, -70], fl: [55, -66], g: 1 },
    hith2:   { gz: 0, hx: -4, hy: -27.41, t: -32, h: -30, na: [-28, 40], fa: [6, 28], nl: [1, -47], fl: [28, -11], g: 1 },
    hitm2:   { gz: 0, hx: -4, hy: -27, t: 54, h: 24, na: [8, 46], fa: [12, 38], nl: [12, -77], fl: [30, -15], g: 1 },
    fall2:   { gz: 0, hy: -14, t: -82, h: -6, na: [-140, 30], fa: [-162, 18], nl: [74, -18], fl: [56, -40] },
    roll:    { gz: 0, hy: -13, t: 66, h: 34, na: [70, 110], fa: [92, 100], nl: [84, -148], fl: [76, -140] },
    tired:   { gz: 0, hx: 1, hy: -28.03, t: 20, h: 12, na: [12, 92], fa: [38, 74], nl: [-26, -11], fl: [27, -31], g: 1 },
    tired2:  { gz: 0, hx: 1, hy: -27.92, t: 25, h: 17, na: [9, 88], fa: [33, 70], nl: [-26, -11], fl: [28, -32], g: 1 }
  };

  /* two-bone leg IK: hip -> ankle target (pose space: 0 deg = down, +90 = forward). Knee always points forward.
     Returns [thigh angle, knee bend] in the pose convention. */
  function legIK(hx, hy, ax, ay, th, sh) {
    let dx = ax - hx, dy = ay - hy, d = Math.hypot(dx, dy);
    const maxD = (th + sh) * 0.995, minD = Math.abs(th - sh) + 1;
    if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; } else if (d < minD) { const k = minD / (d || 1); dx *= k; dy *= k; d = minD; }
    const phi = Math.atan2(dx, dy) / R;
    const c = Math.max(-1, Math.min(1, (th * th + d * d - sh * sh) / (2 * th * d)));
    const a1 = phi + Math.acos(c) / R;
    const kx = hx + sin(a1) * th, ky = hy + cos(a1) * th;
    const a2 = Math.atan2(ax - kx, ay - ky) / R;
    let bend = a2 - a1; while (bend > 180) bend -= 360; while (bend < -180) bend += 360;
    return [a1, bend];
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  const FEET = new WeakMap();
  function feetOf(p) { // where a grounded pose stands (reference build): which feet are planted and where
    let f = FEET.get(p); if (f) return f;
    const s = skeleton(p, BUILDS.normal), on = k => Math.max(s[k].an[1] + 1.4, s[k].toe[1] + 0.6) > -0.9, m = p.f ? -1 : 1, L = BUILDS.normal.th + BUILDS.normal.sh;
    f = { nl: { x: s.nl.an[0] * m / L, on: on('nl') }, fl: { x: s.fl.an[0] * m / L, on: on('fl') } };
    FEET.set(p, f); return f;
  }
  function blend(pa, pb, t) {
    if (t <= 0) return pa; if (t >= 1) return pb;
    const o = { f: t < 0.5 ? pa.f : pb.f, g: pa.g && pb.g };
    if (pa.gz !== undefined || pb.gz !== undefined) o.gz = lerp(pa.gz === undefined ? 1 : pa.gz, pb.gz === undefined ? 1 : pb.gz, t);
    for (const k of ['hx', 'hy', 't', 'h']) o[k] = lerp(pa[k] || 0, pb[k] || 0, t);
    for (const k of ['na', 'fa', 'nl', 'fl']) {
      const a = pa[k], b = pb[k];
      o[k] = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
      if (a[2] !== undefined || b[2] !== undefined) o[k][2] = lerp(a[2] === undefined ? 90 : a[2], b[2] === undefined ? 90 : b[2], t);
    }
    if (pa.f !== pb.f) o.f = t < 0.5 ? pa.f : pb.f;
    if (o.g && !!pa.f === !!pb.f && !pa.lift && !pb.lift) {
      const A = feetOf(pa), B = feetOf(pb), w = Math.sin(Math.PI * t);
      for (const k of ['nl', 'fl']) {
        const o2 = k === 'nl' ? 'fl' : 'nl';
        if (A[k].on !== B[k].on) { (o.free || (o.free = {}))[k] = A[k].on ? t : 1 - t; continue; } // leaving the floor / coming down: the leg moves freely
        if (!A[k].on) continue;
        (o.fx || (o.fx = {}))[k] = lerp(A[k].x, B[k].x, t); // a planted foot travels straight along the floor, never in an arc through it
        const dx = Math.abs(B[k].x - A[k].x) * 28; if (dx < 1.8) continue;
        if (A[o2].on && B[o2].on) (o.lift || (o.lift = {}))[k] = Math.min(3.8, dx * 0.36) * w; // a step: off the floor on its way
        else (o.piv || (o.piv = {}))[k] = Math.min(1, dx / 6) * w; // the other leg kicks: this foot turns on its ball
      }
    }
    return o;
  }

  /* ---------- skeleton ---------- */
  /* anatomy: a grounded foot really stands on the floor — the lead foot flat, the rear foot on the ball, a heel comes up when
     the ankle runs out of bend, a kneeling foot tucks its toes; a foot in the air hangs relaxed; the eyes stay on the
     opponent unless the pose says otherwise (gz: 0 — hits, falls, bows). Explicit foot angles (kicks) are kept as written. */
  const FOOT_BALL = 58, DORSI = 38, RELAX = 22;
  function legFK(hip, a1, bend, b) {
    const a2 = a1 + bend, kn = [hip[0] + sin(a1) * b.th, hip[1] + cos(a1) * b.th];
    return { a1, bend, a2, kn, an: [kn[0] + sin(a2) * b.sh, kn[1] + cos(a2) * b.sh] };
  }
  function skeleton(p, b) {
    const s = {};
    const hip = [p.hx || 0, (p.hy || -26) * (p.g ? (b.th + b.sh) / 28 : 1)];
    const t = p.t || 0;
    const legs = {};
    for (const k of ['nl', 'fl']) { const L = p[k], q = legFK(hip, L[0], L[1], b); q.ex = L[2] !== undefined; q.fa = q.ex ? L[2] : p.g ? 90 : q.a2 + 90 - RELAX; legs[k] = q; }
    const toeOf = (an, fa) => [an[0] + sin(fa) * b.ft, an[1] + cos(fa) * b.ft];
    const lowOf = q => q.kneel ? Math.max(q.kn[1] + 1.5, toeOf(q.an, q.fa)[1] + 0.6) : Math.max(q.an[1] + 1.4, toeOf(q.an, q.fa)[1] + 0.6);
    let dy = 0;
    if (p.g) {
      const g0 = 0; // the floor
      // a knee on the floor: the shin rises behind it to the tucked toes, and the body settles until the knee really rests on the floor
      for (const k of ['nl', 'fl']) {
        const q = legs[k]; if (q.ex || g0 - q.kn[1] > 3.5 || q.an[0] > q.kn[0]) continue;
        q.kneel = 1; const a2 = -108; q.bend = a2 - q.a1; q.a2 = a2; q.an = [q.kn[0] + sin(a2) * b.sh, q.kn[1] + cos(a2) * b.sh]; q.fa = a2 + 95; // shin up off the floor, the foot upright on its toes
        const drop = g0 - (q.kn[1] + 1.5);
        if (drop > 0.05) { hip[1] += drop; for (const kk of ['nl', 'fl']) { const r = legs[kk]; r.kn[1] += drop; r.an[1] += drop; } }
      }
      for (const k of ['nl', 'fl']) {
        const q = legs[k]; if (q.kneel) continue;
        const fr = p.free && p.free[k];
        if (fr) { // a leg leaving the floor (or coming back to it): free, the foot easing from the floor's angle to a relaxed one; never through the floor
          const rel = q.a2 + 90 - RELAX, flat = q.an[0] < hip[0] - 5.5 ? FOOT_BALL : 90; if (!q.ex) q.fa = flat + (rel - flat) * Math.min(1, fr * 2.5);
          if (lowOf(q) > g0) { const r = legIK(hip[0], hip[1], q.an[0], q.an[1] - (lowOf(q) - g0), b.th, b.sh); Object.assign(q, legFK(hip, r[0], r[1], b)); }
          continue;
        }
        const hA = g0 - q.an[1];
        if (hA > 6.5 || (hA > 3 && q.a1 > 70)) { if (!q.ex) q.fa = q.a2 + 90 - RELAX; continue; } // chambered / raised: relaxed
        const rear = q.an[0] < hip[0] - 5.5, lift = (p.lift && p.lift[k]) || 0, piv = (p.piv && p.piv[k]) || 0;
        let fa = q.ex ? q.fa : rear ? FOOT_BALL : 90, sol = null;
        if (piv > 0.03 && !q.ex) fa = Math.min(fa, 90 - 40 * piv); // turning on the ball of the foot
        if (lift > 0.3 && !q.ex) fa = fa + (76 - fa) * Math.min(1, lift / 2); // mid-step: the foot hangs a little
        const reach = f => { // a foot can't stand further from the hip than the leg is long: past that it comes in along the floor, the knee keeps a little bend
          const ay = g0 - (f < 89 ? 0.6 + cos(f) * b.ft : 1.4) - lift, mr = (b.th + b.sh) * 0.995, vy = ay - hip[1]; let ax = p.fx && p.fx[k] !== undefined ? p.fx[k] * (b.th + b.sh) : q.an[0];
          if ((ax - hip[0]) * (ax - hip[0]) + vy * vy > mr * mr) ax = hip[0] + Math.sign(ax - hip[0] || -1) * Math.sqrt(Math.max(0, mr * mr - vy * vy));
          const r = legIK(hip[0], hip[1], ax, ay, b.th, b.sh); return legFK(hip, r[0], r[1], b);
        };
        sol = reach(fa);
        const pf = sol.a2 + 90 - fa; // ankle: + pointed, - flexed toward the shin
        if (pf < -DORSI && !q.ex) { fa = Math.min(90, sol.a2 + 90 + DORSI); sol = reach(fa); } // the heel lifts
        const gap = g0 - (fa < 89 ? 0.6 + cos(fa) * b.ft : 1.4) - lift - sol.an[1]; // still short of the floor: onto the toes
        if (gap > 0.3 && !q.ex && lift < 0.3) { const c = Math.max(-1, Math.min(1, (g0 - 0.6 - sol.an[1]) / b.ft)); fa = Math.max(10, Math.min(fa, Math.acos(c) / R)); }
        Object.assign(q, sol); q.fa = fa;
      }
      dy = -Math.max(lowOf(legs.nl), lowOf(legs.fl));
      if (dy < -0.05 && (p.lift || p.piv)) dy = Math.min(0, dy); // a stepping foot never pushes the body up
    }
    const sh = [hip[0] + sin(t) * b.to, hip[1] - cos(t) * b.to];
    const mv = q => [q[0], q[1] + dy];
    s.hip = mv(hip); s.sh = mv(sh); s.t = t;
    const ha0 = t + (p.h || 0) * 0.6, gz = p.gz === undefined ? 1 : p.gz;
    const ha = ha0 + (Math.max(-9, Math.min(13, ha0)) - ha0) * 0.75 * gz; // eyes on the opponent
    s.ha = ha;
    s.head = mv([sh[0] + sin(ha) * (b.nk + b.hr) + 0.6, sh[1] - cos(ha) * (b.nk + b.hr)]);
    for (const k of ['nl', 'fl']) { const q = legs[k]; s[k] = { kn: mv(q.kn), an: mv(q.an), toe: mv(toeOf(q.an, q.fa)), fa: q.fa, a1: q.a1, kb: q.bend }; }
    for (const k of ['na', 'fa']) {
      const A = p[k], u = A[0], f = A[0] + A[1];
      const so = mv([sh[0] + (k === 'fa' ? 0.5 : -0.5), sh[1] + 1.5]);
      const el = [so[0] + sin(u) * b.ua, so[1] + cos(u) * b.ua];
      const fi = [el[0] + sin(f) * b.fa, el[1] + cos(f) * b.fa];
      s[k] = { so, el, fi };
    }
    s.f = p.f ? -1 : 1;
    if (p.f) mirror(s);
    return s;
  }
  function mirror(s) {
    const m = q => { q[0] = -q[0]; };
    m(s.hip); m(s.sh); m(s.head);
    for (const k of ['nl', 'fl']) { m(s[k].kn); m(s[k].an); m(s[k].toe); }
    for (const k of ['na', 'fa']) { m(s[k].so); m(s[k].el); m(s[k].fi); }
  }

  /* ---------- draw one frame into raster (k = 1 classic pixels, k = 2 HD pixels) ---------- */
  const FW = 80, FH = 80, OX = 36, OY = 75; // frame size & ground origin inside frame (logical px)
  const RS = {};
  function rasters(k) { if (!RS[k]) { RS[k] = { layers: [], main: new Raster(FW * k, FH * k) }; for (let i = 0; i < 8; i++) RS[k].layers.push(new Raster(FW * k, FH * k)); } return RS[k]; }
  let KX = 1;
  function pt(q) { return [q[0] * KX + OX * KX, q[1] * KX + OY * KX]; }
  function scaleBuild(b, k) { const o = {}; for (const n in b) o[n] = b[n] * k; return o; }
  const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  function drawArm(r, a, b, ap, far) {
    const k = KX, so = pt(a.so), el = pt(a.el), fi = pt(a.fi);
    const sleeve = ap.outfit === 'gi' ? (far ? CS : C) : (far ? SKS : SK);
    const skin = far ? SKS : SK;
    r.seg(so[0], so[1], el[0], el[1], b.wU, b.wU - 0.6 * k, sleeve, 3);
    if (ap.outfit === 'gi') {
      const m = lerp2(el, fi, 0.55);
      r.seg(m[0], m[1], fi[0], fi[1], b.wF - 1.2 * k, b.wF - 1.4 * k, skin, 0);
      r.seg(el[0], el[1], m[0], m[1], b.wF, b.wF + 0.4 * k, sleeve, 1);
      if (k > 1) { const dx = fi[0] - el[0], dy = fi[1] - el[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, c0 = lerp2(el, fi, 0.52), w = (b.wF + 0.4 * k) / 2; r.line(c0[0] + nx * w, c0[1] + ny * w, c0[0] - nx * w, c0[1] - ny * w, far ? CD : CS); const c1 = lerp2(so, el, 0.5); r.line(c1[0] - nx * 1, c1[1] - ny * 1, c1[0] + dx / L * 3, c1[1] + dy / L * 3, far ? CD : CS); }
    } else {
      r.seg(el[0], el[1], fi[0], fi[1], b.wF, b.wF - 0.8 * k, skin, 1);
      if (ap.wraps) { const m = lerp2(el, fi, 0.7); r.seg(m[0], m[1], fi[0], fi[1], b.wF - 0.6 * k, b.wF - 0.8 * k, far ? AD : A, 0); }
      if (k > 1 && !far) { const c1 = lerp2(so, el, 0.35); r.px(c1[0], c1[1] + 1, SKS); r.px(c1[0] + 1, c1[1] + 2, SKS); }
    }
    const fc = ap.wraps || ap.gloves ? (far ? AD : A) : skin;
    r.ellipse(fi[0], fi[1], b.fist, b.fist, fc);
    if (k > 1) { const dx = fi[0] - el[0], dy = fi[1] - el[1], L = Math.hypot(dx, dy) || 1; r.px(fi[0] + dx / L * (b.fist - 1), fi[1] + dy / L * (b.fist - 1) + 1, far ? SKD : SKS); r.px(fi[0] - dy / L * 2, fi[1] + dx / L * 2, far ? SKD : SKS); }
  }
  function drawLeg(r, l, hipP, b, ap, far) {
    const k = KX, hp = pt(hipP), kn = pt(l.kn), an = pt(l.an), toe = pt(l.toe);
    const pants = far ? PS : P, skin = far ? SKS : SK;
    if (ap.outfit === 'shorts') {
      const m = lerp2(hp, kn, 0.55);
      r.seg(m[0], m[1], kn[0], kn[1], b.wT - 1 * k, b.wK - 0.5 * k, skin, 2);
      r.seg(hp[0], hp[1], m[0], m[1], b.wT + 0.8 * k, b.wT + 0.6 * k, pants, 1);
      r.seg(kn[0], kn[1], an[0], an[1], b.wK - 0.6 * k, b.wS - 1.4 * k, skin, 0);
      if (ap.wraps) { const m2 = lerp2(kn, an, 0.75); r.seg(m2[0], m2[1], an[0], an[1], b.wS - 0.8 * k, b.wS - 1.2 * k, far ? AD : A, 0); }
      if (k > 1) { const c = lerp2(kn, an, 0.3); r.px(c[0], c[1], far ? SKD : SKS); }
    } else {
      r.seg(hp[0], hp[1], kn[0], kn[1], b.wT, b.wK, pants, 3);
      const cut = ap.outfit === 'gi' ? 0.8 : 0.92;
      const m = lerp2(kn, an, cut);
      r.seg(m[0], m[1], an[0], an[1], b.wS - 2 * k, b.wS - 2.2 * k, skin, 0);
      r.seg(kn[0], kn[1], m[0], m[1], b.wK, b.wS + (ap.outfit === 'gi' ? 0.6 * k : 0), pants, 0);
      if (k > 1) {
        const dx = an[0] - kn[0], dy = an[1] - kn[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, w = (b.wS + 0.6 * k) / 2;
        r.line(m[0] + nx * w, m[1] + ny * w, m[0] - nx * w, m[1] - ny * w, far ? PD : PS);
        const c = lerp2(hp, kn, 0.55), c2 = lerp2(kn, m, 0.35); r.line(c[0], c[1], c2[0], c2[1], far ? PD : PS);
      }
    }
    const fa = l.fa, fx = sin(fa), fy = cos(fa), nx = -fy, ny = fx;
    const heel = [an[0] - fx * 1.5 * k, an[1] - fy * 1.5 * k], sg = (fa >= 0 ? 1 : -1) * k;
    r.poly([[heel[0] - nx * 1.6 * sg, heel[1] - ny * 1.6 * sg], [toe[0] - nx * 0.6 * sg, toe[1] - ny * 0.6 * sg], [toe[0] + nx * 1.2 * sg, toe[1] + ny * 1.2 * sg], [heel[0] + nx * 1.6 * sg, heel[1] + ny * 1.6 * sg]], skin);
    r.ellipse(an[0], an[1], 1.8 * k, 1.8 * k, skin);
    if (k > 1) { r.px(toe[0] - fx * 1.5, toe[1] - fy * 1.5, far ? SKD : SKS); r.px(toe[0] - fx * 3, toe[1] - fy * 3, far ? SKD : SKS); }
  }
  function drawTorso(r, s, b, ap) {
    const k = KX, hp = pt(s.hip), sp = pt(s.sh);
    const ax = sp[0] - hp[0], ay = sp[1] - hp[1], L = Math.hypot(ax, ay) || 1, ux = ax / L, uy = ay / L, nx = -uy, ny = ux;
    const skirt = (ap.outfit === 'gi' ? 4 : 0.5) * k;
    const body = (ap.outfit === 'gi' || ap.outfit === 'tank') ? C : SK;
    r.ellipse(hp[0], hp[1] + 1 * k, b.wT / 2 + 1.2 * k, b.wT / 2, P);
    const pts = [
      [hp[0] + nx * b.wH / 2 - ux * skirt, hp[1] + ny * b.wH / 2 - uy * skirt],
      [sp[0] + nx * b.wSh / 2 + ux * k, sp[1] + ny * b.wSh / 2 + uy * k],
      [sp[0] - nx * b.wSh / 2 + ux * k, sp[1] - ny * b.wSh / 2 + uy * k],
      [hp[0] - nx * b.wH / 2 - ux * skirt, hp[1] - ny * b.wH / 2 - uy * skirt]
    ];
    r.poly(pts, body);
    r.ellipse(sp[0], sp[1] + 1 * k, b.wSh / 2 - 0.4 * k, b.wSh / 2 - 1.6 * k, body);
    if (ap.heavyBelly) r.ellipse(hp[0] + s.f * (b.wH / 2 - 1 * k), hp[1] - 6 * k, 4.5 * k, 6 * k, body);
    const front = s.f * (nx >= 0 ? 1 : -1);
    const P2 = (a, u, n) => [a[0] + ux * u + nx * n * front, a[1] + uy * u + ny * n * front];
    if (ap.outfit === 'gi') {
      const a0 = P2(sp, -1 * k, b.wSh * 0.15), a1 = P2(hp, 3 * k, b.wH * 0.4);
      r.line(a0[0], a0[1], a1[0], a1[1], CS);
      if (k > 1) {
        r.line(a0[0] + front, a0[1] + 1, a1[0] + front, a1[1] - 1, CS);
        const f0 = P2(sp, -5 * k, -b.wSh * 0.2), f1 = P2(sp, -9 * k, b.wSh * 0.05); r.line(f0[0], f0[1], f1[0], f1[1], CS);
        const g0 = P2(hp, 4 * k, -b.wH * 0.3), g1 = P2(hp, 8 * k, -b.wH * 0.1); r.line(g0[0], g0[1], g1[0], g1[1], CS);
        const c0 = P2(sp, -0.5 * k, -b.wSh * 0.1); r.line(c0[0], c0[1], a0[0], a0[1], CS);
      }
    } else if (body === SK) {
      if (k > 1) {
        const p0 = P2(sp, -5 * k, b.wSh * 0.05), p1 = P2(sp, -6.5 * k, b.wSh * 0.42); r.line(p0[0], p0[1], p1[0], p1[1], SKS);
        const cb = P2(sp, -1.2 * k, -b.wSh * 0.15), cb2 = P2(sp, -1.6 * k, b.wSh * 0.3); r.line(cb[0], cb[1], cb2[0], cb2[1], SKS);
        for (let i = 0; i < 3; i++) { const q = P2(sp, -(9 + i * 3) * k, b.wSh * 0.28), q2 = P2(sp, -(9 + i * 3) * k, b.wSh * 0.42); r.line(q[0], q[1], q2[0], q2[1], SKS); }
        const ln = P2(sp, -9 * k, b.wSh * 0.12), ln2 = P2(hp, 4 * k, b.wH * 0.12); r.line(ln[0], ln[1], ln2[0], ln2[1], SKS);
      } else {
        const cx = sp[0] + nx * 2 * front + ux * -5, cy = sp[1] + ny * 2 * front + uy * -5;
        r.line(cx - 1, cy, cx + 2 * front, cy + 1, SKS); r.px(cx + front * 2, cy + 4, SKS); r.px(cx + front * 2, cy + 6, SKS);
      }
    } else if (ap.outfit === 'tank' && k > 1) {
      const t0 = P2(sp, -2 * k, -b.wSh * 0.35), t1 = P2(sp, -7 * k, -b.wSh * 0.1); r.line(t0[0], t0[1], t1[0], t1[1], CS);
    }
  }
  function drawBelt(r, s, b, ap) {
    const k = KX, hp = pt(s.hip), sp = pt(s.sh);
    const ax = sp[0] - hp[0], ay = sp[1] - hp[1], L = Math.hypot(ax, ay) || 1, ux = ax / L, uy = ay / L, nx = -uy, ny = ux;
    const c1 = [hp[0] + ux * 2.2 * k, hp[1] + uy * 2.2 * k], c2 = [hp[0] + ux * 4.4 * k, hp[1] + uy * 4.4 * k];
    const w = b.wH / 2 + 0.6 * k;
    r.poly([[c1[0] + nx * w, c1[1] + ny * w], [c2[0] + nx * w, c2[1] + ny * w], [c2[0] - nx * w, c2[1] - ny * w], [c1[0] - nx * w, c1[1] - ny * w]], B);
    if (ap.outfit === 'gi' || ap.outfit === 'tank') {
      const front = s.f * (nx >= 0 ? 1 : -1);
      const kk = [c1[0] + nx * w * 0.6 * front + ux * k, c1[1] + ny * w * 0.6 * front + uy * k];
      if (k > 1) {
        r.ellipse(kk[0], kk[1] - 1, 2.2, 2.4, B);
        r.poly([[kk[0], kk[1]], [kk[0] + front * 2, kk[1]], [kk[0] + front * 4.5, kk[1] + 9], [kk[0] + front * 2.5, kk[1] + 9.5]], B);
        r.poly([[kk[0] - front * 1, kk[1]], [kk[0] + front * 0.5, kk[1]], [kk[0] - front * 0.5, kk[1] + 8], [kk[0] - front * 2.5, kk[1] + 7.5]], BD);
      } else {
        r.line(kk[0], kk[1], kk[0] + front * 1.5, kk[1] + 4.5, B);
        r.line(kk[0] - front, kk[1], kk[0] - front * 0.5, kk[1] + 4, BD);
      }
    }
  }
  function drawHead(r, s, b, ap) {
    const k = KX, d = s.f, hc = pt(s.head), sp = pt(s.sh);
    const hx = hc[0], hy = hc[1], hr = b.hr, q = (x, y) => [hx + d * x * k, hy + y * k];
    r.seg(sp[0], sp[1], hx - d * 0.5 * k, hy + 1 * k, 3.6 * k, 3.2 * k, SK, 0);
    const hair = ap.hair;
    if (hair === 'long') r.ellipse(hx - d * 2.2 * k, hy + 1.5 * k, hr + 1.3 * k, hr + 2.6 * k, H);
    if (hair === 'pony') r.seg(hx - d * 3 * k, hy - 1 * k, hx - d * 7 * k, hy + 4 * k, 3 * k, 2 * k, H, 3);
    if (hair === 'locs') for (let i = 0; i < 5; i++) { const a = q(-1 - i * 0.95, -2.6 + i * 0.45), b = q(-2.6 - i * 1.05, 4.6 + (i % 2) * 1.4); r.seg(a[0], a[1], b[0], b[1], 1.7 * k, 1.3 * k, H, 3); }
    r.ellipse(hx, hy, hr - 0.4 * k, hr, SK);
    r.ellipse(hx + d * 1.2 * k, hy + hr - 1.2 * k, 2.4 * k, 1.6 * k, SK);
    if (k > 1) { const n0 = q(4.2, -0.4), n1 = q(5.4, 1.1), n2 = q(4.4, 1.7); r.poly([n0, n1, n2], SK); r.px(n2[0] - d, n2[1] - 1, SKS); }
    else r.px(hx + d * (hr - 0.2), hy + 0.4, SK);
    if (hair !== 'bald') {
      const top = hair === 'flat' ? 1.2 : 0;
      r.ellipse(hx - d * 0.9 * k, hy - (1.6 + top * 0.5) * k, hr - 0.1 * k, hr - (1.3 - top) * k, H);
      r.ellipse(hx - d * 2.1 * k, hy + 0.2 * k, 2.6 * k, 3.4 * k, H);
      if (hair === 'flat') for (let i = -3; i <= 3; i++) r.ellipse(hx + (i - d * 0.5) * k, hy - hr - 0.6 * k, 0.8 * k, 0.8 * k, H);
      if (hair === 'knot') r.ellipse(hx - d * 2.5 * k, hy - hr - 0.2 * k, 1.8 * k, 1.6 * k, H);
      if (hair === 'locs') { for (let i = 0; i < 4; i++) { const a = q(-3.6 + i * 1.5, -hr / k - 0.2 + (i % 2) * 0.4); r.ellipse(a[0], a[1], 1.1 * k, 1.1 * k, H); } if (k > 1) for (let i = 0; i < 5; i++) { const a = q(-3.4 + i * 1.3, -hr / k + 1.4 + (i % 2) * 0.9); r.px(a[0], a[1], HL); } }
      if (hair === 'long') r.ellipse(hx - d * (k > 1 ? 2.2 : 1.4) * k, hy - 1 * k, hr - (k > 1 ? 1 : 0) * k, hr - 1.2 * k, H);
      if (hair === 'spiky') for (const [x, y] of [[-3, -1], [0, -1], [-1.5, -1.5], [1.2, -0.6]]) { const a = q(x, -hr / k + y); r.poly([[a[0] - 1.2 * k, a[1] + 1.5 * k], [a[0], a[1] - 0.8 * k], [a[0] + 1.2 * k, a[1] + 1.5 * k]], H); }
      if (k === 1) { const f = q(2.6, -2.2); r.ellipse(f[0], f[1], 0.7, 0.7, H); }
      if (k > 1) { const h0 = q(-2.5, -hr / k + 1.2), h1 = q(1, -hr / k + 0.9); r.line(h0[0], h0[1], h1[0], h1[1], HL); const h2 = q(-3.5, -1), h3 = q(-1.5, -hr / k + 1.8); r.line(h2[0], h2[1], h3[0], h3[1], HL); }
    } else { const sh = q(-1, -hr / k + 1.2); r.ellipse(sh[0], sh[1], 0.6 * k, 0.6 * k, SKH); }
    if (ap.band) {
      const b0 = q(-4, -2.2), b1 = q(3.2, -2.4); r.seg(b0[0], b0[1], b1[0], b1[1], 1.2 * k, 1.2 * k, A, 0);
      const t0 = q(-4, -1.8), t1 = q(-7.5, 1.5), t2 = q(-6.5, 3); r.line(t0[0], t0[1], t1[0], t1[1], A); r.line(t0[0], t0[1] + 1, t2[0], t2[1], AD);
      if (k > 1) { r.line(t0[0], t0[1] + 1, t1[0], t1[1] + 1, A); }
    }
    if (ap.beard) { const bc = k > 1 ? q(0.4, 3.3) : q(0.6, 2.8); r.ellipse(bc[0], bc[1], (k > 1 ? 3 : 3.4) * k, (k > 1 ? 2 : 2.4) * k, H); const bp = q(2.8, 1.6); r.ellipse(bp[0], bp[1], 0.6 * k, 0.6 * k, H); if (k > 1) for (let i = 0; i < 6; i++) { const t = q(-1.6 + i * 0.8, 3 + (i % 2) * 0.8); r.px(t[0], t[1], HL); } }
    if (ap.mustache) { const m0 = q(1.8, 1.7), m1 = q(3.8, 1.9); r.seg(m0[0], m0[1], m1[0], m1[1], 0.8 * k, 0.6 * k, H, 0); }
    if (k > 1) {
      const e = q(2.6, -0.4); r.px(e[0], e[1], E); r.px(e[0], e[1] + 1, E); r.px(e[0] - d, e[1], WE); r.px(e[0] - d, e[1] + 1, SKS);
      const br0 = q(1.7, -2.1), br1 = q(3.3, -2.2); r.line(br0[0], br0[1], br1[0], br1[1], H); if (ap.build === 'heavy') r.line(br0[0], br0[1] + 1, br1[0] - d, br1[1] + 1, H);
      if (!ap.beard) { const m0 = q(2.5, 2.7), m1 = q(3.5, 2.6); r.line(m0[0], m0[1], m1[0], m1[1], M); }
      const ec = q(-0.6, 0.5); r.ellipse(ec[0], ec[1], 0.9 * k, 1.2 * k, SKS); r.px(ec[0], ec[1], SKD);
      const ck = q(1.4, 1.8); r.px(ck[0], ck[1], SKS);
      const jw = q(-0.2, 3.3), jw2 = q(1.8, 4); r.line(jw[0], jw[1], jw2[0], jw2[1], SKS);
    } else {
      r.px(hx + d * 2.2, hy - 0.4, E); r.px(hx + d * 1.8, hy - 1.5, H); r.px(hx + d * 3.0, hy - 1.5, H);
      if (!ap.beard) r.px(hx + d * 2.9, hy + 2.6, M);
      r.px(hx - d * 0.6, hy + 0.5, SKS);
    }
  }

  function rasterPose(pose, b0, ap, k) {
    k = k || 1; KX = k;
    const b = k === 1 ? b0 : scaleBuild(b0, k), RR = rasters(k), layers = RR.layers, main = RR.main;
    const s = skeleton(pose, b0);
    for (const L of layers) L.clear();
    const far = s.f > 0;
    drawArm(layers[0], far ? s.fa : s.na, b, ap, true);
    drawLeg(layers[1], far ? s.fl : s.nl, s.hip, b, ap, true);
    drawTorso(layers[2], s, b, ap);
    drawLeg(layers[3], far ? s.nl : s.fl, s.hip, b, ap, false);
    drawBelt(layers[4], s, b, ap);
    drawHead(layers[5], s, b, ap);
    drawArm(layers[6], far ? s.na : s.fa, b, ap, false);
    main.clear();
    for (let i = 0; i < 7; i++) {
      if (k > 1) { if (i === 5) layers[i].edgeLit(HI, SH, false); else if (i === 4) layers[i].edgeLit(HI, SH, false); else layers[i].edgeLit(HI, SH, true); }
      else if (i !== 4 && i !== 5) layers[i].edge(EDGE);
      main.over(layers[i]);
    }
    main.outline(O);
    KX = 1;
    return main;
  }

  /* ---------- per-fighter lazy sprite atlas ---------- */
  class SpriteSet {
    // opts: { hd: bool (2x pixels), light: {rim, amb, ambK} }
    constructor(app, classic, opts) {
      opts = opts || {};
      this.ap = app; this.classic = !!classic; this.k = opts.hd && !classic ? 2 : 1;
      this.b = BUILDS[app.build] || BUILDS.normal;
      this.pal = makePalette(app.colors, classic, this.k > 1 ? (opts.light || {}) : null);
      this.slot = FW * this.k; this.cols = this.k > 1 ? 8 : 12;
      this.map = new Map(); this.atlases = []; this.n = 0; this.clock = 0;
      // memory ceiling: least-recently-used frames give their slot back (iPhone canvas memory is finite)
      this.cap = this.k > 1 ? 6 * 64 : 3 * 144;
    }
    frame(key, pose) {
      let f = this.map.get(key);
      if (f) { f.u = ++this.clock; return f; }
      const per = this.cols * this.cols;
      let idx;
      if (this.n < this.cap) idx = this.n++;
      else { // evict the frame that has waited longest
        let old = null, ok = null;
        for (const [k, v] of this.map) if (!old || v.u < old.u) { old = v; ok = k; }
        this.map.delete(ok); idx = old.i;
      }
      const ai = Math.floor(idx / per), li = idx % per;
      if (!this.atlases[ai]) { const cv = document.createElement('canvas'); cv.width = cv.height = this.slot * this.cols; this.atlases[ai] = cv; }
      const cv = this.atlases[ai], x = (li % this.cols) * this.slot, y = Math.floor(li / this.cols) * this.slot;
      rasterPose(pose, this.b, this.ap, this.k).toCanvas(this.pal, cv, x, y);
      f = { cv, x, y, k: this.k, i: idx, u: ++this.clock }; this.map.set(key, f);
      return f;
    }
    has(key) { return this.map.has(key); }
    dispose() { for (const cv of this.atlases) { if (cv) { cv.width = 0; cv.height = 0; } } this.atlases = []; this.map.clear(); this.n = 0; this._pw = null; }
    // draw at logical ground point; 'sc' = screen px per logical px (HD path), default 1 (low-res buffer)
    draw(ctx, key, pose, gx, gy, dir, sc) {
      const f = this.frame(key, pose), k = this.k, S = (sc || 1) / k, w = this.slot;
      ctx.save();
      if (sc) {
        if (dir < 0) { ctx.translate(gx + OX * (sc || 1), 0); ctx.scale(-1, 1); ctx.drawImage(f.cv, f.x, f.y, w, w, 0, gy - OY * sc, w * S, w * S); }
        else ctx.drawImage(f.cv, f.x, f.y, w, w, gx - OX * sc, gy - OY * sc, w * S, w * S);
      } else if (dir < 0) {
        ctx.translate(Math.round(gx) + OX, 0); ctx.scale(-1, 1);
        ctx.drawImage(f.cv, f.x, f.y, w, w, 0, Math.round(gy) - OY, w / k, w / k);
      } else ctx.drawImage(f.cv, f.x, f.y, w, w, Math.round(gx) - OX, Math.round(gy) - OY, w / k, w / k);
      ctx.restore();
    }
  }

  /* ---------- small frontal sprites: judges, spectators ---------- */
  function smallSprite(w, h, fn, pal) {
    const r = new Raster(w, h); fn(r); r.outline(1);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    r.toCanvas(pal, cv, 0, 0); return cv;
  }
  // palette for small sprites: 0 T,1 outline,2 skin,3 skin shade,4 cloth,5 cloth shade,6 hair,7 accent,8 accent2,9 eye
  function smallPal(cloth, hair, skin, acc, acc2) {
    return [null, hex('#14121e'), hex(skin || '#e8b088'), hex(shade(skin || '#e8b088', 0.3, '#5a1e1e')), hex(cloth), hex(shade(cloth, 0.32, '#202850')), hex(hair || '#1a1414'), hex(acc || '#d02020'), hex(acc2 || '#f0f0f0'), hex('#120c14')];
  }
  // seated figure facing camera (judges). state: 0 sit,1 raise left,2 raise right,3 bow
  function judgeSprite(o, state) {
    const pal = smallPal(o.cloth, o.hair, o.skin, o.flag, o.flag2);
    return smallSprite(30, 30, r => {
      const bow = state === 3 ? 4 : 0;
      r.ellipse(15, 26, 11, 3.4, 4); r.ellipse(15, 26.6, 10, 2.2, 5); // knees
      r.poly([[8, 25], [22, 25], [20.5, 13 + bow], [9.5, 13 + bow]], 4); // torso
      r.line(15, 14 + bow, 13, 22, 5); r.line(15, 14 + bow, 17, 22, 5);
      if (o.belt) r.poly([[9, 21], [21, 21], [21, 23], [9, 23]], 7);
      const hy = 9 + bow * 1.5;
      r.ellipse(15, hy, 4, 4.6, 2);
      if (o.hairStyle !== 'bald') r.ellipse(15, hy - 2.4, 4.2, 2.6, 6);
      if (o.beard) { r.ellipse(15, hy + 3, 3.4, 2.3, 6); }
      if (o.mustache) { r.px(13, hy + 1.5, 6); r.px(14, hy + 1.5, 6); r.px(16, hy + 1.5, 6); r.px(17, hy + 1.5, 6); }
      if (state !== 3) { r.px(13, hy, 9); r.px(17, hy, 9); }
      // arms
      if (state === 1) { r.seg(9.5, 15, 4, 5, 3, 2.6, 4, 3); r.ellipse(4, 4, 1.6, 1.6, 2); if (o.flag) r.poly([[4, 0], [4, 5], [0, 2.5]], 7); }
      else r.seg(10, 15 + bow, 10.5, 23, 3, 2.6, 4, 3);
      if (state === 2) { r.seg(20.5, 15, 26, 5, 3, 2.6, 4, 3); r.ellipse(26, 4, 1.6, 1.6, 2); if (o.flag) r.poly([[26, 0], [26, 5], [30, 2.5]], o.flag2 ? 8 : 7); }
      else r.seg(20, 15 + bow, 19.5, 23, 3, 2.6, 4, 3);
    }, pal);
  }
  // seated spectator seen from behind. state: 0 sit,1 bob,2 head turned,3 cheer
  function backSprite(o, state) {
    const pal = smallPal(o.cloth, o.hair, o.skin, o.acc);
    return smallSprite(18, 24, r => {
      const b = state === 1 ? -1 : 0;
      r.ellipse(9, 21, 8, 3, 4);
      r.poly([[2.5, 21], [15.5, 21], [14, 10 + b], [4, 10 + b]], 4);
      r.line(9, 11 + b, 9, 20, 5);
      if (state === 3) { r.seg(4, 12 + b, 1.5, 3, 2.6, 2.2, 4, 3); r.seg(14, 12 + b, 16.5, 3, 2.6, 2.2, 4, 3); r.ellipse(1.5, 2.5, 1.4, 1.4, 2); r.ellipse(16.5, 2.5, 1.4, 1.4, 2); }
      const hy = 6.5 + b;
      r.ellipse(9, hy, 3.6, 4, 2);
      if (state === 2) { r.ellipse(8.2, hy - 1.4, 3.6, 2.8, 6); r.ellipse(6.6, hy + 0.5, 1.8, 3, 6); r.px(11, hy - 0.2, 9); r.px(12, hy + 1, 3); }
      else { r.ellipse(9, hy - 0.6, 3.7, 3.6, 6); if (o.hairStyle === 'bald') r.ellipse(9, hy - 0.6, 3.6, 3.5, 2); }
      if (o.band) r.line(5.5, hy - 1, 12.5, hy - 1, 7);
    }, pal);
  }
  // standing rowdy spectator (front-ish view, for underground / streets)
  function standSprite(o, state) {
    const pal = smallPal(o.cloth, o.hair, o.skin, o.acc);
    return smallSprite(18, 34, r => {
      const b = state === 1 ? -1 : 0;
      r.seg(6.5, 22 + b, 6, 33, 4, 3.6, 7, 0); r.seg(11.5, 22 + b, 12, 33, 4, 3.6, 7, 0);
      r.poly([[3.5, 23 + b], [14.5, 23 + b], [14, 11 + b], [4, 11 + b]], 4);
      if (state === 3) { r.seg(4.5, 12 + b, 1.5, 2 + b, 2.6, 2.2, 4, 3); r.seg(13.5, 12 + b, 16.5, 2 + b, 2.6, 2.2, 4, 3); r.ellipse(1.5, 1.5 + b, 1.6, 1.6, 2); r.ellipse(16.5, 1.5 + b, 1.6, 1.6, 2); }
      else { r.seg(4, 12 + b, 3, 21 + b, 2.6, 2.2, 4, 3); r.seg(14, 12 + b, 15, 21 + b, 2.6, 2.2, 4, 3); }
      const hy = 7 + b; r.ellipse(9, hy, 3.4, 3.9, 2);
      r.ellipse(9, hy - 2, 3.5, 2.2, 6);
      if (state === 2) { r.px(8, hy, 9); r.px(10, hy, 9); r.px(9, hy + 2, 3); } else { r.px(8, hy + 0.5, 9); r.px(10, hy + 0.5, 9); }
    }, pal);
  }

  /* ---------- one-off pose canvas & portrait (no atlas) ---------- */
  function poseCanvas(ap, pose, classic, k, light) {
    k = k || 1;
    const b = BUILDS[ap.build] || BUILDS.normal, pal = makePalette(ap.colors, classic, k > 1 ? (light || {}) : null);
    const cv = document.createElement('canvas'); cv.width = FW * k; cv.height = FH * k;
    rasterPose(typeof pose === 'string' ? POSES[pose] : pose, b, ap, k).toCanvas(pal, cv, 0, 0);
    return cv;
  }
  function portrait(ap, size, hd, light) {
    const k = hd ? 2 : 1, src = poseCanvas(ap, 'ready', false, k, light), b = BUILDS[ap.build] || BUILDS.normal;
    const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
    const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const top = OY - Math.round(b.th + b.sh + b.to + b.nk + b.hr * 2 + 5);
    ctx.drawImage(src, (OX - 12) * k, top * k, 24 * k, 24 * k, 0, 0, size, size);
    return cv;
  }

  K.Sprites = { POSES, BUILDS, skeleton, blend, legIK, SpriteSet, judgeSprite, backSprite, standSprite, portrait, poseCanvas, Raster, hex, shade, FW, FH, OX, OY };
})(window.K88 = window.K88 || {});
