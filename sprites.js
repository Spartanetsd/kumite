/* KUMITE '88 — sprites.js
   Original pixel-art rig: poses -> skeleton -> indexed raster -> outlined sprite.
   The same skeleton is used by combat for hurt/strike geometry, so visuals and hits match. */
'use strict';
(function (K) {
  const R = Math.PI / 180;
  const sin = a => Math.sin(a * R), cos = a => Math.cos(a * R);

  /* ---------- palette indices ---------- */
  const T = 0, O = 1, SK = 2, SKS = 3, SKD = 4, C = 5, CS = 6, CD = 7, P = 8, PS = 9, PD = 10,
    B = 11, BD = 12, H = 13, HL = 14, E = 15, A = 16, AD = 17, M = 18;
  const EDGE = new Uint8Array(32);
  for (let i = 0; i < 32; i++) EDGE[i] = i;
  EDGE[SK] = SKS; EDGE[SKS] = SKD; EDGE[C] = CS; EDGE[CS] = CD; EDGE[P] = PS; EDGE[PS] = PD; EDGE[A] = AD;
  const SHADE = { [SK]: SKS, [C]: CS, [P]: PS, [A]: AD, [B]: BD };

  function hex(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, t) { return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t)); }
  function toHex(c) { return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); }
  function shade(h, t, toward) { return toHex(mix(hex(h), hex(toward || '#101030'), t)); }

  function makePalette(col, classic) {
    const k = classic ? 0.36 : 0.3;
    const p = [];
    p[T] = null; p[O] = col.outline || '#14121e';
    p[SK] = col.skin; p[SKS] = shade(col.skin, k, '#5a1e1e'); p[SKD] = shade(col.skin, k * 1.9, '#3a0e14');
    p[C] = col.gi; p[CS] = shade(col.gi, k, '#283060'); p[CD] = shade(col.gi, k * 1.9, '#141a3a');
    p[P] = col.pants || col.gi; p[PS] = shade(p[P], k, '#283060'); p[PD] = shade(p[P], k * 1.9, '#141a3a');
    p[B] = col.belt; p[BD] = shade(col.belt, 0.45);
    p[H] = col.hair; p[HL] = shade(col.hair, -0.25 < 0 ? 0 : 0, '#000'); p[HL] = toHex(mix(hex(col.hair), [200, 200, 220], 0.25));
    p[E] = '#120c14'; p[A] = col.accent || '#c82828'; p[AD] = shade(p[A], 0.4); p[M] = '#7a2626';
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
    stance:  { hy: -26, t: 8, na: [22, 118], fa: [62, 74], nl: [-28, -8], fl: [22, -16], g: 1 },
    stance2: { hy: -25, t: 10, na: [24, 116], fa: [60, 78], nl: [-29, -10], fl: [23, -19], g: 1 },
    ready:   { hy: -29, t: 0, na: [10, 30], fa: [14, 22], nl: [-5, 0], fl: [6, 0], g: 1 },
    bow:     { hy: -28, t: 42, h: 12, na: [26, 8], fa: [30, 4], nl: [-3, 0], fl: [4, 0], g: 1 },
    walk1:   { hy: -26, t: 9, na: [22, 118], fa: [62, 74], nl: [-24, -10], fl: [30, -8], g: 1 },
    walk2:   { hy: -25, t: 9, na: [22, 118], fa: [62, 74], nl: [-6, -40], fl: [24, -12], g: 1 },
    walk3:   { hy: -26, t: 8, na: [22, 118], fa: [62, 74], nl: [-20, -6], fl: [12, -30], g: 1 },
    walk4:   { hy: -26, t: 8, na: [22, 118], fa: [62, 74], nl: [-32, -6], fl: [18, -14], g: 1 },
    crouch:  { hy: -16, t: 26, na: [28, 116], fa: [70, 66], nl: [62, -112], fl: [52, -96], g: 1 },
    jab1:    { hx: 1, hy: -26, t: 12, na: [22, 118], fa: [78, 34], nl: [-28, -8], fl: [24, -14], g: 1 },
    jab2:    { hx: 2, hy: -26, t: 15, na: [20, 120], fa: [90, 16], nl: [-30, -6], fl: [28, -10], g: 1 },
    gyk1:    { hx: 1, hy: -25, t: 8, na: [-30, 115], fa: [74, 46], nl: [-28, -8], fl: [26, -16], g: 1 },
    gyk2:    { hx: 8, hy: -24, t: 20, na: [90, 0], fa: [-18, 105], nl: [-40, 0], fl: [40, -14], g: 1 },
    lp1:     { hy: -16, t: 26, na: [-10, 110], fa: [70, 66], nl: [62, -112], fl: [52, -96], g: 1 },
    lp2:     { hx: 1, hy: -16, t: 30, na: [74, 0], fa: [20, 110], nl: [56, -108], fl: [60, -96], g: 1 },
    fk1:     { hy: -27, t: 2, na: [24, 116], fa: [56, 80], nl: [86, -128], fl: [6, -10], g: 1 },
    fk2:     { hx: -1, hy: -27, t: -8, na: [28, 110], fa: [48, 86], nl: [88, -6, 170], fl: [4, -6], g: 1 },
    rh1:     { hy: -27, t: -4, na: [26, 112], fa: [62, 72], nl: [104, -134], fl: [-2, -10], g: 1 },
    rh2:     { hx: 4, hy: -27, t: -24, h: -6, na: [10, 110], fa: [70, 60], nl: [126, -4, 122], fl: [-4, -6], g: 1 },
    bk1:     { f: 1, hy: -26, t: 18, na: [40, 90], fa: [60, 80], nl: [-10, -14], fl: [16, -10], g: 1 },
    bk2:     { f: 1, hy: -27, t: 34, na: [50, 80], fa: [70, 60], nl: [60, -124], fl: [10, -12], g: 1 },
    bk3:     { f: 1, hx: -3, hy: -27, t: 54, h: -14, na: [70, 40], fa: [96, 30], nl: [-96, 0, 2], fl: [14, -14], g: 1 },
    sw1:     { hy: -13, t: 32, na: [40, 90], fa: [60, 40], nl: [56, -118], fl: [72, -142], g: 1 },
    sw2:     { hx: 0, hy: -11, t: 40, na: [70, 80], fa: [20, 10], nl: [99, -2, 100], fl: [74, -148], g: 1 },
    jmp1:    { hy: -32, t: 4, na: [40, 110], fa: [80, 70], nl: [60, -120], fl: [40, -96] },
    jmp2:    { hy: -32, t: 10, na: [40, 110], fa: [80, 70], nl: [82, -140], fl: [66, -128] },
    jmp3:    { hy: -32, t: 4, na: [30, 110], fa: [70, 70], nl: [20, -40], fl: [36, -44] },
    jk1:     { hy: -32, t: -6, na: [30, 110], fa: [70, 70], nl: [86, -130], fl: [60, -130] },
    jk2:     { hy: -32, t: -16, na: [20, 120], fa: [62, 70], nl: [104, -2, 104], fl: [56, -138] },
    ap2:     { hy: -32, t: 18, na: [94, 0], fa: [30, 110], nl: [60, -110], fl: [40, -96] },
    block:   { hy: -26, t: 4, na: [36, 104], fa: [86, 80], nl: [-28, -10], fl: [22, -18], g: 1 },
    lblock:  { hy: -16, t: 22, na: [30, 112], fa: [44, -6], nl: [62, -112], fl: [52, -96], g: 1 },
    dodge:   { hx: -5, hy: -24, t: -30, h: -8, na: [40, 100], fa: [80, 80], nl: [-22, -30], fl: [34, -6], g: 1 },
    hith:    { hx: -2, hy: -26, t: -18, h: -22, na: [-20, 50], fa: [30, 40], nl: [-30, -10], fl: [18, -20], g: 1 },
    hitm:    { hx: -3, hy: -24, t: 38, h: 16, na: [16, 70], fa: [20, 60], nl: [-24, -18], fl: [26, -30], g: 1 },
    stagger: { hx: -3, hy: -27, t: -12, h: -8, na: [110, -30], fa: [-60, 30], nl: [-26, -6], fl: [20, -12], g: 1 },
    fall:    { hy: -22, t: -58, h: -10, na: [-120, 20], fa: [-150, 30], nl: [62, -24], fl: [42, -36] },
    down:    { hy: -5, t: -90, h: -4, na: [-170, 10], fa: [-140, 20], nl: [84, -6, 160], fl: [96, -30, 170] },
    kneel:   { hy: -14, t: 20, na: [60, 60], fa: [80, 50], nl: [0, -92], fl: [84, -90], g: 1 },
    lose:    { hy: -14, t: 36, h: 28, na: [20, 10], fa: [70, 30], nl: [0, -92], fl: [84, -90], g: 1 },
    win:     { hy: -28, t: -3, h: -6, na: [168, -18], fa: [26, 104], nl: [-12, -4], fl: [14, -6], g: 1 },
    win2:    { hy: -28, t: -2, h: -8, na: [172, -10], fa: [26, 104], nl: [-12, -4], fl: [14, -6], g: 1 },
    feint:   { hx: 2, hy: -26, t: 14, na: [22, 118], fa: [76, 40], nl: [-26, -10], fl: [26, -14], g: 1 }
  };

  function lerp(a, b, t) { return a + (b - a) * t; }
  function blend(pa, pb, t) {
    if (t <= 0) return pa; if (t >= 1) return pb;
    const o = { f: t < 0.5 ? pa.f : pb.f, g: pa.g && pb.g };
    for (const k of ['hx', 'hy', 't', 'h']) o[k] = lerp(pa[k] || 0, pb[k] || 0, t);
    for (const k of ['na', 'fa', 'nl', 'fl']) {
      const a = pa[k], b = pb[k];
      o[k] = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
      if (a[2] !== undefined || b[2] !== undefined) o[k][2] = lerp(a[2] === undefined ? 90 : a[2], b[2] === undefined ? 90 : b[2], t);
    }
    if (pa.f !== pb.f) o.f = t < 0.5 ? pa.f : pb.f;
    return o;
  }

  /* ---------- skeleton ---------- */
  function skeleton(p, b) {
    const s = {};
    const hip = [p.hx || 0, p.hy || -26];
    const t = p.t || 0;
    const sh = [hip[0] + sin(t) * b.to, hip[1] - cos(t) * b.to];
    const legs = {};
    for (const k of ['nl', 'fl']) {
      const L = p[k], a1 = L[0], a2 = L[0] + L[1];
      const kn = [hip[0] + sin(a1) * b.th, hip[1] + cos(a1) * b.th];
      const an = [kn[0] + sin(a2) * b.sh, kn[1] + cos(a2) * b.sh];
      const fa = L[2] === undefined ? 90 : L[2];
      const toe = [an[0] + sin(fa) * b.ft, an[1] + cos(fa) * b.ft];
      legs[k] = { kn, an, toe, fa };
    }
    let dy = 0;
    if (p.g) { // plant the lower foot on the ground
      let low = -1e9;
      for (const k of ['nl', 'fl']) low = Math.max(low, legs[k].an[1] + 1.4, legs[k].toe[1] + 0.6);
      dy = -low;
    }
    const mv = q => [q[0], q[1] + dy];
    s.hip = mv(hip); s.sh = mv(sh); s.t = t;
    const ha = t + (p.h || 0) * 0.6;
    s.head = mv([sh[0] + sin(ha) * (b.nk + b.hr) + 0.6, sh[1] - cos(ha) * (b.nk + b.hr)]);
    for (const k of ['nl', 'fl']) s[k] = { kn: mv(legs[k].kn), an: mv(legs[k].an), toe: mv(legs[k].toe), fa: legs[k].fa };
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

  /* ---------- draw one frame into raster ---------- */
  const FW = 80, FH = 80, OX = 36, OY = 75; // frame size & ground origin inside frame
  const layers = []; for (let i = 0; i < 7; i++) layers.push(new Raster(FW, FH));
  const main = new Raster(FW, FH);
  function pt(q) { return [q[0] + OX, q[1] + OY]; }

  function drawArm(r, a, b, ap, far) {
    const so = pt(a.so), el = pt(a.el), fi = pt(a.fi);
    const sleeve = ap.outfit === 'gi' ? (far ? CS : C) : (far ? SKS : SK);
    const skin = far ? SKS : SK;
    r.seg(so[0], so[1], el[0], el[1], b.wU, b.wU - 0.6, sleeve, 3);
    if (ap.outfit === 'gi') {
      const m = [el[0] + (fi[0] - el[0]) * 0.55, el[1] + (fi[1] - el[1]) * 0.55];
      r.seg(m[0], m[1], fi[0], fi[1], b.wF - 1.2, b.wF - 1.4, skin, 0);
      r.seg(el[0], el[1], m[0], m[1], b.wF, b.wF + 0.4, sleeve, 1);
    } else {
      r.seg(el[0], el[1], fi[0], fi[1], b.wF, b.wF - 0.8, skin, 1);
      if (ap.wraps) { const m = [el[0] + (fi[0] - el[0]) * 0.7, el[1] + (fi[1] - el[1]) * 0.7]; r.seg(m[0], m[1], fi[0], fi[1], b.wF - 0.6, b.wF - 0.8, far ? AD : A, 0); }
    }
    r.ellipse(fi[0], fi[1], b.fist, b.fist, ap.wraps ? (far ? AD : A) : (ap.gloves ? (far ? AD : A) : skin));
  }
  function drawLeg(r, l, hipP, b, ap, far) {
    const hp = pt(hipP), kn = pt(l.kn), an = pt(l.an), toe = pt(l.toe);
    const pants = far ? PS : P, skin = far ? SKS : SK;
    if (ap.outfit === 'shorts') {
      const m = [hp[0] + (kn[0] - hp[0]) * 0.55, hp[1] + (kn[1] - hp[1]) * 0.55];
      r.seg(m[0], m[1], kn[0], kn[1], b.wT - 1, b.wK - 0.5, skin, 2);
      r.seg(hp[0], hp[1], m[0], m[1], b.wT + 0.8, b.wT + 0.6, pants, 1);
      r.seg(kn[0], kn[1], an[0], an[1], b.wK - 0.6, b.wS - 1.4, skin, 0);
      if (ap.wraps) { const m2 = [kn[0] + (an[0] - kn[0]) * 0.75, kn[1] + (an[1] - kn[1]) * 0.75]; r.seg(m2[0], m2[1], an[0], an[1], b.wS - 0.8, b.wS - 1.2, far ? AD : A, 0); }
    } else {
      r.seg(hp[0], hp[1], kn[0], kn[1], b.wT, b.wK, pants, 3);
      const cut = ap.outfit === 'gi' ? 0.8 : 0.92;
      const m = [kn[0] + (an[0] - kn[0]) * cut, kn[1] + (an[1] - kn[1]) * cut];
      r.seg(m[0], m[1], an[0], an[1], b.wS - 2, b.wS - 2.2, skin, 0);
      r.seg(kn[0], kn[1], m[0], m[1], b.wK, b.wS + (ap.outfit === 'gi' ? 0.6 : 0), pants, 0);
    }
    // foot
    const fa = l.fa, fx = sin(fa), fy = cos(fa);
    const nx = -fy, ny = fx; // perpendicular (sole side)
    const heel = [an[0] - fx * 1.5, an[1] - fy * 1.5];
    const sgn = fa >= 0 ? 1 : -1;
    r.poly([[heel[0] - nx * 1.6 * sgn, heel[1] - ny * 1.6 * sgn], [toe[0] - nx * 0.6 * sgn, toe[1] - ny * 0.6 * sgn], [toe[0] + nx * 1.2 * sgn, toe[1] + ny * 1.2 * sgn], [heel[0] + nx * 1.6 * sgn, heel[1] + ny * 1.6 * sgn]], skin);
    r.ellipse(an[0], an[1], 1.8, 1.8, skin);
  }
  function drawTorso(r, s, b, ap) {
    const hp = pt(s.hip), sp = pt(s.sh);
    const ax = sp[0] - hp[0], ay = sp[1] - hp[1], L = Math.hypot(ax, ay) || 1, ux = ax / L, uy = ay / L, nx = -uy, ny = ux;
    const skirt = ap.outfit === 'gi' ? 4 : 0.5;
    const body = (ap.outfit === 'gi' || ap.outfit === 'tank') ? C : SK;
    r.ellipse(hp[0], hp[1] + 1, b.wT / 2 + 1.2, b.wT / 2, P);
    const pts = [
      [hp[0] + nx * b.wH / 2 - ux * skirt, hp[1] + ny * b.wH / 2 - uy * skirt],
      [sp[0] + nx * b.wSh / 2 + ux * 1, sp[1] + ny * b.wSh / 2 + uy * 1],
      [sp[0] - nx * b.wSh / 2 + ux * 1, sp[1] - ny * b.wSh / 2 + uy * 1],
      [hp[0] - nx * b.wH / 2 - ux * skirt, hp[1] - ny * b.wH / 2 - uy * skirt]
    ];
    r.poly(pts, body);
    r.ellipse(sp[0], sp[1] + 1, b.wSh / 2 - 0.4, b.wSh / 2 - 1.6, body);
    if (ap.heavyBelly) r.ellipse(hp[0] + s.f * (b.wH / 2 - 1), hp[1] - 6, 4.5, 6, body);
    // chest details
    const front = s.f * (nx >= 0 ? 1 : -1);
    if (ap.outfit === 'gi') { // lapel line from neck to belt front
      const nkx = sp[0] + nx * b.wSh * 0.15 * front, nky = sp[1] + ny * b.wSh * 0.15 * front;
      r.line(nkx, nky + 1, hp[0] + nx * b.wH * 0.4 * front + ux * 3, hp[1] + ny * b.wH * 0.4 * front + uy * 3, CS);
    } else if (body === SK) {
      const cx = sp[0] + nx * 2 * front + ux * -5, cy = sp[1] + ny * 2 * front + uy * -5;
      r.line(cx - 1, cy, cx + 2 * front, cy + 1, SKS);
      r.px(cx + front * 2, cy + 4, SKS); r.px(cx + front * 2, cy + 6, SKS);
    }
  }
  function drawBelt(r, s, b, ap) {
    const hp = pt(s.hip), sp = pt(s.sh);
    const ax = sp[0] - hp[0], ay = sp[1] - hp[1], L = Math.hypot(ax, ay) || 1, ux = ax / L, uy = ay / L, nx = -uy, ny = ux;
    const c1 = [hp[0] + ux * 2.2, hp[1] + uy * 2.2], c2 = [hp[0] + ux * 4.4, hp[1] + uy * 4.4];
    const w = b.wH / 2 + 0.6;
    r.poly([[c1[0] + nx * w, c1[1] + ny * w], [c2[0] + nx * w, c2[1] + ny * w], [c2[0] - nx * w, c2[1] - ny * w], [c1[0] - nx * w, c1[1] - ny * w]], B);
    if (ap.outfit === 'gi' || ap.outfit === 'tank') {
      const front = s.f * (nx >= 0 ? 1 : -1);
      const k = [c1[0] + nx * w * 0.6 * front + ux, c1[1] + ny * w * 0.6 * front + uy];
      r.line(k[0], k[1], k[0] + front * 1.5, k[1] + 4.5, B);
      r.line(k[0] - front, k[1], k[0] - front * 0.5, k[1] + 4, BD);
    }
  }
  function drawHead(r, s, b, ap) {
    const d = s.f, hc = pt(s.head), sp = pt(s.sh);
    const hx = hc[0], hy = hc[1], hr = b.hr;
    r.seg(sp[0], sp[1], hx - d * 0.5, hy + 1, 3.6, 3.2, SK, 0);
    const hair = ap.hair;
    if (hair === 'long') r.ellipse(hx - d * 2.2, hy + 1.5, hr + 1.3, hr + 2.6, H);
    if (hair === 'pony') { r.seg(hx - d * 3, hy - 1, hx - d * 7, hy + 4, 3, 2, H, 3); }
    r.ellipse(hx, hy, hr - 0.4, hr, SK);
    r.px(hx + d * (hr - 0.2), hy + 0.4, SK); // nose
    r.ellipse(hx + d * 1.2, hy + hr - 1.2, 2.4, 1.6, SK); // jaw
    if (hair !== 'bald') {
      const top = hair === 'flat' ? 1.2 : 0;
      r.ellipse(hx - d * 0.9, hy - 1.6 - top * 0.5, hr - 0.1, hr - 1.3 + top, H);
      r.ellipse(hx - d * 2.1, hy + 0.2, 2.6, 3.4, H);
      if (hair === 'flat') for (let i = -3; i <= 3; i++) r.px(hx + i - d * 0.5, hy - hr - 0.6, H);
      if (hair === 'knot') r.ellipse(hx - d * 2.5, hy - hr - 0.2, 1.8, 1.6, H);
      if (hair === 'long') r.ellipse(hx - d * 1.4, hy - 1, hr, hr - 1.2, H);
      if (hair === 'spiky') { r.px(hx - d * 3, hy - hr - 1, H); r.px(hx, hy - hr - 1, H); r.px(hx - d * 1.5, hy - hr - 1.5, H); }
      r.px(hx + d * 2.6, hy - 2.2, H); // fringe
    } else {
      r.px(hx - d * 1, hy - hr + 1.2, HL);
    }
    if (ap.band) {
      for (let i = -4; i <= 3; i++) r.px(hx + i * d, hy - 2.2 + (i < -2 ? 0.5 : 0), A);
      r.line(hx - d * 4, hy - 1.8, hx - d * 7.5, hy + 1.5, A); r.line(hx - d * 4, hy - 1.2, hx - d * 6.5, hy + 3, AD);
    }
    if (ap.beard) { r.ellipse(hx + d * 0.6, hy + 2.8, 3.4, 2.4, H); r.px(hx + d * 2.8, hy + 1.6, H); }
    if (ap.mustache) { r.px(hx + d * 2.4, hy + 1.8, H); r.px(hx + d * 3.4, hy + 1.8, H); }
    r.px(hx + d * 2.2, hy - 0.4, E); // eye
    r.px(hx + d * 1.8, hy - 1.5, H);  // brow
    r.px(hx + d * 3.0, hy - 1.5, H);
    if (!ap.beard) r.px(hx + d * 2.9, hy + 2.6, M);
    r.px(hx - d * 0.6, hy + 0.5, SKS); // ear
  }

  function rasterPose(pose, b, ap) {
    const s = skeleton(pose, b);
    for (const L of layers) L.clear();
    const far = s.f > 0; // when mirrored, near/far swap visually
    drawArm(layers[0], far ? s.fa : s.na, b, ap, true);
    drawLeg(layers[1], far ? s.fl : s.nl, s.hip, b, ap, true);
    drawTorso(layers[2], s, b, ap);
    drawLeg(layers[3], far ? s.nl : s.fl, s.hip, b, ap, false);
    drawBelt(layers[4], s, b, ap);
    drawHead(layers[5], s, b, ap);
    drawArm(layers[6], far ? s.na : s.fa, b, ap, false);
    main.clear();
    for (let i = 0; i < 7; i++) { if (i !== 4 && i !== 5) layers[i].edge(EDGE); main.over(layers[i]); }
    main.outline(O);
    return main;
  }

  /* ---------- per-fighter lazy sprite atlas ---------- */
  const SLOT = 80, COLS = 12;
  class SpriteSet {
    constructor(app, classic) {
      this.ap = app; this.classic = !!classic;
      this.b = BUILDS[app.build] || BUILDS.normal;
      this.pal = makePalette(app.colors, classic);
      this.map = new Map(); this.atlases = []; this.n = 0;
    }
    frame(key, pose) {
      let f = this.map.get(key);
      if (f) return f;
      const idx = this.n++, ai = Math.floor(idx / (COLS * COLS)), li = idx % (COLS * COLS);
      if (!this.atlases[ai]) { const cv = document.createElement('canvas'); cv.width = cv.height = SLOT * COLS; this.atlases[ai] = cv; }
      const cv = this.atlases[ai], x = (li % COLS) * SLOT, y = Math.floor(li / COLS) * SLOT;
      rasterPose(pose, this.b, this.ap).toCanvas(this.pal, cv, x, y);
      f = { cv, x, y }; this.map.set(key, f);
      return f;
    }
    // draw pose at ground point (gx, gy) facing dir; pose may be name or blended object (with key)
    draw(ctx, key, pose, gx, gy, dir, flash) {
      const f = this.frame(key, pose);
      ctx.save();
      if (flash) ctx.globalCompositeOperation = 'source-over';
      if (dir < 0) {
        ctx.translate(Math.round(gx) + OX, 0); ctx.scale(-1, 1);
        ctx.drawImage(f.cv, f.x, f.y, FW, FH, 0, Math.round(gy) - OY, FW, FH);
      } else ctx.drawImage(f.cv, f.x, f.y, FW, FH, Math.round(gx) - OX, Math.round(gy) - OY, FW, FH);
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
  function poseCanvas(ap, pose, classic) {
    const b = BUILDS[ap.build] || BUILDS.normal, pal = makePalette(ap.colors, classic);
    const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH;
    rasterPose(typeof pose === 'string' ? POSES[pose] : pose, b, ap).toCanvas(pal, cv, 0, 0);
    return cv;
  }
  function portrait(ap, size) {
    const src = poseCanvas(ap, 'ready', false), b = BUILDS[ap.build] || BUILDS.normal;
    const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
    const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const top = OY - Math.round(b.th + b.sh + b.to + b.nk + b.hr * 2 + 5);
    ctx.drawImage(src, OX - 12, top, 24, 24, 0, 0, size, size);
    return cv;
  }

  K.Sprites = { POSES, BUILDS, skeleton, blend, SpriteSet, judgeSprite, backSprite, standSprite, portrait, poseCanvas, Raster, hex, shade, FW, FH, OX, OY };
})(window.K88 = window.K88 || {});
