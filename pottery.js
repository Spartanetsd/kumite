/* KUMITE '88 — pottery.js : the bonus stage. Painted jars that tumble through the light of the arena,
   cast shadows, mirror in a polished floor and break into the very pieces they were made of. */
'use strict';
(function (K) {
  const TAU = Math.PI * 2;
  const P = { bits: [], coins: [], puds: [], glints: [], t: 0 };
  const rgba = (c, a) => 'rgba(' + c + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function rng(seed) { let s = seed >>> 0 || 7; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

  /* ---------- the vessels: profile = [depth from the lip, half-width] in world units ---------- */
  const SHAPES = {
    // storage jar: terracotta, ash glaze running from the shoulder, a slip band brushed with waves, one handle
    tsubo: { h: 14, prof: [[0, 2.3], [0.55, 2.1], [1.1, 1.75], [2.2, 2.25], [3.4, 4.1], [5.0, 5.55], [7.3, 6.1], [9.6, 5.75], [11.8, 4.4], [13.3, 3.1], [14, 3.0]],
      body: ['#c97b42', '#a4552a', '#713316'], inner: '#8a4422', edge: '#d39a6a', gloss: 0.55, dust: '196,150,110' },
    // sake flask: white porcelain painted in cobalt
    tokkuri: { h: 15, prof: [[0, 1.35], [0.45, 1.05], [1.4, 0.9], [3.6, 1.0], [5.4, 1.7], [7.4, 3.3], [9.8, 4.6], [12.0, 4.85], [13.8, 3.9], [14.6, 2.9], [15, 2.7]],
      body: ['#f7f6f1', '#e9eaea', '#cfd3da'], inner: '#e4ddd0', edge: '#ffffff', gloss: 0.95, dust: '232,232,236' },
    // the big urn: iron glaze like hare's fur, a rope band, two lugs, a raw foot
    kame: { h: 17, prof: [[0, 3.5], [0.7, 3.3], [1.5, 3.0], [2.6, 4.4], [4.0, 6.6], [6.0, 7.6], [8.4, 7.5], [11.4, 6.2], [14.4, 4.5], [16.3, 3.5], [17, 3.4]],
      body: ['#563621', '#342014', '#20130b'], inner: '#9a5a30', edge: '#b07040', gloss: 0.7, dust: '170,120,86' },
    // the lucky one: gold leaf and red lacquer, full of koban
    kin: { h: 13, prof: [[0, 2.05], [0.55, 1.85], [1.3, 1.55], [2.4, 2.4], [3.8, 4.3], [5.6, 5.35], [7.8, 5.45], [9.9, 4.7], [11.8, 3.2], [12.5, 2.7], [13, 2.6]],
      body: ['#ffe070', '#f2a91e', '#b8670a'], inner: '#7a4614', edge: '#fff0a0', gloss: 1.25, dust: '255,214,120', amb: '140,66,0' }
  };
  P.SHAPES = SHAPES;
  const LANE_Y = [-52, -34, -12];
  const VS = 1.2; // drawn a fifth larger than life, so a phone screen reads a jar at a glance (the bout uses the same size)

  function profile(sh, step) {
    const Q = sh.prof, out = [];
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    for (let i = 0; i < Q.length - 1; i++) {
      const p0 = Q[Math.max(0, i - 1)], p1 = Q[i], p2 = Q[i + 1], p3 = Q[Math.min(Q.length - 1, i + 2)], n = Math.max(2, Math.ceil((p2[0] - p1[0]) / step));
      for (let j = 0; j < n; j++) { const t = j / n; out.push([cr(p0[0], p1[0], p2[0], p3[0], t), Math.max(0.3, cr(p0[1], p1[1], p2[1], p3[1], t))]); }
    }
    out.push(Q[Q.length - 1].slice()); return out;
  }
  const rAt = (pr, y) => { for (let i = 1; i < pr.length; i++) if (pr[i][0] >= y) { const a = pr[i - 1], b = pr[i], t = (y - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * t; } return pr[pr.length - 1][1]; };

  /* ---------- painting one vessel (unlit: the arena's light is laid on at run time) ---------- */
  function paint(kind, S0) {
    const S = S0 * VS; // painted in the shape's own units, at VS times the scale
    const sh = SHAPES[kind], pr = profile(sh, 0.1), R0 = Math.max(...pr.map(p => p[1])), mg = 2.4;
    let vol = 0, mom = 0; for (const [y, r] of pr) { vol += r * r; mom += r * r * y; } const pivot = mom / vol; // the jar turns about its centre of mass
    const W = Math.ceil((2 * R0 + 2 * mg) * S), H = Math.ceil((sh.h + 2 * mg) * S), cv = mk(W, H), x = cv.getContext('2d');
    const X0 = W / 2, Y0 = mg * S, PX = v => X0 + v * S, PY = v => Y0 + v * S, rnd = rng(kind.length * 977 + 13);
    const outline = (c) => { c.beginPath(); pr.forEach(([y, r], i) => i ? c.lineTo(PX(r), PY(y)) : c.moveTo(PX(r), PY(y))); for (let i = pr.length - 1; i >= 0; i--) c.lineTo(PX(-pr[i][1]), PY(pr[i][0])); c.closePath(); };
    const lw = v => Math.max(1, v * S);
    // lugs and handles behind the body edge are painted first, so the body overlaps their roots
    const handle = (pts, w, col, hi) => {
      x.save(); x.lineCap = 'round'; x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = lw(w + 0.25); x.beginPath(); x.moveTo(PX(pts[0]), PY(pts[1])); x.bezierCurveTo(PX(pts[2]), PY(pts[3]), PX(pts[4]), PY(pts[5]), PX(pts[6]), PY(pts[7])); x.stroke();
      x.strokeStyle = col; x.lineWidth = lw(w); x.stroke(); x.strokeStyle = hi; x.lineWidth = lw(w * 0.3); x.beginPath(); x.moveTo(PX(pts[0] + 0.15), PY(pts[1] - 0.2)); x.bezierCurveTo(PX(pts[2]), PY(pts[3] - 0.3), PX(pts[4] - 0.2), PY(pts[5] - 0.2), PX(pts[6] - 0.25), PY(pts[7] - 0.1)); x.stroke(); x.restore();
    };
    if (kind === 'tsubo') handle([1.6, 1.5, 4.3, 0.2, 6.9, 2.0, 5.3, 4.7], 0.9, '#a4552a', 'rgba(255,210,170,0.45)');
    if (kind === 'kame') for (const sgn of [-1, 1]) { x.save(); x.lineCap = 'round'; x.strokeStyle = '#2c1a10'; x.lineWidth = lw(0.6); x.beginPath(); x.arc(PX(sgn * (rAt(pr, 4.6) + 0.15)), PY(4.6), 0.75 * S, sgn > 0 ? -1.6 : 1.6, sgn > 0 ? 1.6 : 4.7, false); x.stroke(); x.strokeStyle = 'rgba(190,140,100,0.35)'; x.lineWidth = lw(0.18); x.stroke(); x.restore(); }
    x.save(); outline(x); x.clip();
    let g = x.createLinearGradient(0, PY(0), 0, PY(sh.h)); g.addColorStop(0, sh.body[0]); g.addColorStop(0.55, sh.body[1]); g.addColorStop(1, sh.body[2]); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const band = (y0, y1, fill) => { x.fillStyle = fill; x.fillRect(0, PY(y0), W, (y1 - y0) * S); };
    if (kind === 'tsubo') {
      band(6.5, 8.9, '#ead7ae'); band(6.5, 6.75, 'rgba(90,40,18,0.55)'); band(8.65, 8.9, 'rgba(90,40,18,0.55)');
      x.strokeStyle = 'rgba(40,20,10,0.85)'; x.lineWidth = lw(0.32); x.lineCap = 'round'; x.beginPath();
      for (let v = -7; v <= 7; v += 0.2) { const yy = 7.7 + Math.sin(v * 1.6) * 0.55; v === -7 ? x.moveTo(PX(v), PY(yy)) : x.lineTo(PX(v), PY(yy)); } x.stroke();
      x.fillStyle = 'rgba(40,20,10,0.8)'; for (let v = -6.4; v <= 6.4; v += 1.96) { x.beginPath(); x.arc(PX(v), PY(7.7 - Math.sin(v * 1.6) * 0.15 - 0.05), 0.16 * S, 0, TAU); x.fill(); }
      // the ash glaze: olive green pooled on the shoulder, running down in drips
      g = x.createLinearGradient(0, PY(0), 0, PY(4.6)); g.addColorStop(0, 'rgba(120,128,58,0.92)'); g.addColorStop(1, 'rgba(120,128,58,0.55)'); x.fillStyle = g; x.fillRect(0, 0, W, PY(4.3));
      for (let i = 0; i < 16; i++) { const v = -6 + rnd() * 12, len = 1 + rnd() * (i % 3 ? 2.2 : 4.6), w2 = (0.25 + rnd() * 0.35) * S; const gg = x.createLinearGradient(0, PY(4.1), 0, PY(4.1 + len)); gg.addColorStop(0, 'rgba(120,128,58,0.62)'); gg.addColorStop(1, 'rgba(150,160,80,0.75)'); x.fillStyle = gg; x.beginPath(); x.moveTo(PX(v) - w2, PY(4.1)); x.lineTo(PX(v) - w2 * 0.8, PY(4.1 + len)); x.arc(PX(v), PY(4.1 + len), w2 * 0.8, Math.PI, 0, true); x.lineTo(PX(v) + w2, PY(4.1)); x.fill(); }
      band(13.1, 14.2, '#c98d5c'); x.fillStyle = 'rgba(70,32,14,0.5)'; for (let i = 0; i < 90; i++) { x.beginPath(); x.arc(PX(-6 + rnd() * 12), PY(rnd() * 14), (0.05 + rnd() * 0.09) * S, 0, TAU); x.fill(); }
    } else if (kind === 'tokkuri') {
      const cob = '#25449e', ring = (y, w) => band(y, y + w, cob);
      ring(1.05, 0.16); ring(1.45, 0.09); ring(4.5, 0.18); ring(14.1, 0.2); ring(14.45, 0.08);
      // petals on the shoulder
      x.strokeStyle = cob; x.lineWidth = lw(0.13); for (let v = -4.5; v <= 4.5; v += 0.9) { x.beginPath(); x.moveTo(PX(v - 0.42), PY(7.4)); x.quadraticCurveTo(PX(v), PY(5.7), PX(v + 0.42), PY(7.4)); x.stroke(); }
      // seigaiha waves round the belly
      x.save(); x.beginPath(); x.rect(0, PY(8.4), W, 4.9 * S); x.clip();
      for (let row = 0; row < 6; row++) { const yy = 8.4 + row * 0.85 + 0.85, off = row % 2 ? 0.55 : 0; for (let v = -6.6 + off; v <= 6.6; v += 1.1) for (const k2 of [1, 0.68, 0.36]) { x.beginPath(); x.arc(PX(v), PY(yy), 0.55 * k2 * S, Math.PI, 0); x.strokeStyle = k2 === 1 ? cob : 'rgba(37,68,158,0.75)'; x.lineWidth = lw(0.09); x.stroke(); } }
      x.restore(); band(8.3, 8.45, cob); band(13.3, 13.42, cob);
      x.fillStyle = 'rgba(37,68,158,0.18)'; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(PX(-4.5 + rnd() * 9), PY(8 + rnd() * 6), (0.1 + rnd() * 0.2) * S, 0, TAU); x.fill(); } // cobalt bleeding into the glaze
    } else if (kind === 'kame') {
      x.lineCap = 'round';
      for (let i = 0; i < 170; i++) { const v = -7.6 + rnd() * 15.2, y0 = 2.6 + rnd() * 9, len = 0.8 + rnd() * 3.6; x.strokeStyle = rgba(rnd() < 0.5 ? '150,96,52' : '196,140,84', 0.18 + rnd() * 0.3); x.lineWidth = lw(0.06 + rnd() * 0.07); x.beginPath(); x.moveTo(PX(v), PY(y0)); x.lineTo(PX(v + (rnd() - 0.5) * 0.2), PY(y0 + len)); x.stroke(); }
      band(4.15, 5.45, '#8c5a38'); x.strokeStyle = 'rgba(40,22,12,0.75)'; x.lineWidth = lw(0.16); for (let v = -8; v <= 8; v += 0.42) { x.beginPath(); x.moveTo(PX(v), PY(4.25)); x.lineTo(PX(v + 0.36), PY(5.35)); x.stroke(); }
      band(4.1, 4.2, 'rgba(20,10,6,0.6)'); band(5.4, 5.5, 'rgba(20,10,6,0.6)');
      // glaze stops short of the foot, in a wavy line with drops
      x.fillStyle = '#ad6c3e'; x.beginPath(); x.moveTo(0, H); for (let v = -8; v <= 8; v += 0.3) x.lineTo(PX(v), PY(14.6 + Math.sin(v * 2.1) * 0.35 + (rnd() < 0.15 ? 0.7 : 0))); x.lineTo(W, H); x.closePath(); x.fill();
      x.fillStyle = 'rgba(90,50,26,0.5)'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(PX(-4 + rnd() * 8), PY(14.8 + rnd() * 2), 0.07 * S, 0, TAU); x.fill(); }
    } else if (kind === 'kin') {
      for (let i = 0; i < 9; i++) { const yy = i * 1.5 + 0.3; band(yy, yy + 0.55, rgba(i % 2 ? '255,252,220' : '150,70,0', i % 2 ? 0.45 : 0.22)); } // the room, mirrored in metal
      g = x.createLinearGradient(0, PY(5.5), 0, PY(8.5)); g.addColorStop(0, '#b81e22'); g.addColorStop(1, '#6e0c10'); x.fillStyle = g; x.fillRect(0, PY(5.5), W, 3 * S);
      band(5.35, 5.55, '#ffd870'); band(8.45, 8.65, '#ffd870'); band(5.7, 5.78, 'rgba(255,216,112,0.8)'); band(8.22, 8.3, 'rgba(255,216,112,0.8)');
      for (const v of [0, -3.6, 3.6]) { // plum blossoms
        const cx = PX(v), cy = PY(7), rr = (v ? 0.6 : 0.95) * S; x.fillStyle = '#ffe9a6';
        for (let k2 = 0; k2 < 5; k2++) { const a = k2 / 5 * TAU - Math.PI / 2; x.beginPath(); x.arc(cx + Math.cos(a) * rr * 0.62, cy + Math.sin(a) * rr * 0.62, rr * 0.5, 0, TAU); x.fill(); }
        x.fillStyle = '#c0242a'; x.beginPath(); x.arc(cx, cy, rr * 0.25, 0, TAU); x.fill();
      }
      x.fillStyle = 'rgba(255,255,240,0.5)'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(PX(-5 + rnd() * 10), PY(rnd() * 13), 0.06 * S, 0, TAU); x.fill(); } // flecks of leaf
    }
    // throwing rings
    for (let y = 1.6; y < sh.h - 0.5; y += 0.78) band(y, y + 0.06, 'rgba(0,0,0,0.07)');
    // the round body: each slice darkens toward its own edge
    for (let i = 0; i < pr.length - 1; i++) {
      const [y0, r0] = pr[i], y1 = pr[i + 1][0], gg = x.createLinearGradient(PX(-r0), 0, PX(r0), 0);
      gg.addColorStop(0, 'rgba(0,0,0,0.5)'); gg.addColorStop(0.2, 'rgba(0,0,0,0.12)'); gg.addColorStop(0.5, 'rgba(0,0,0,0)'); gg.addColorStop(0.8, 'rgba(0,0,0,0.12)'); gg.addColorStop(1, 'rgba(0,0,0,0.5)');
      x.fillStyle = gg; x.fillRect(PX(-r0) - 1, PY(y0), 2 * r0 * S + 2, (y1 - y0) * S + 1);
    }
    // under the shoulder and down at the foot the jar turns away from the light
    for (const [ya, yb, a] of [[sh.h * 0.82, sh.h, 0.35], [0, 1.4, 0.18]]) { const gg = x.createLinearGradient(0, PY(ya), 0, PY(yb)); gg.addColorStop(ya ? 0 : 1, 'rgba(0,0,0,0)'); gg.addColorStop(ya ? 1 : 0, rgba('0,0,0', a)); x.fillStyle = gg; x.fillRect(0, PY(ya), W, (yb - ya) * S); }
    x.restore();
    // the mouth: a glazed lip and the dark inside, seen a little from above
    const r0 = pr[0][1];
    x.fillStyle = 'rgba(10,6,4,0.9)'; x.beginPath(); x.ellipse(PX(0), PY(0.22), r0 * 0.78 * S, 0.3 * S, 0, 0, TAU); x.fill();
    x.strokeStyle = sh.edge; x.globalAlpha = 0.7; x.lineWidth = lw(0.16); x.beginPath(); x.ellipse(PX(0), PY(0.2), r0 * 0.92 * S, 0.36 * S, 0, 0, TAU); x.stroke(); x.globalAlpha = 1;
    x.strokeStyle = 'rgba(0,0,0,0.38)'; x.lineWidth = lw(0.09); outline(x); x.stroke();
    return { cv, S: S0, W, H, X0, cy: PY(pivot), R: R0 * VS, h: sh.h * VS, pr, kind, sh };
  }

  /* ---------- cutting a painted jar into shards (once per kind) ---------- */
  function area(c) { let a = 0; for (let i = 0; i < c.length; i++) { const p = c[i], q = c[(i + 1) % c.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }
  function centroid(c) { let x = 0, y = 0; for (const p of c) { x += p[0]; y += p[1]; } return [x / c.length, y / c.length]; }
  function clip(c, nx, ny, d, keep) { // keep the side where (n·p - d) * keep >= 0
    const out = [], f = p => (p[0] * nx + p[1] * ny - d) * keep;
    for (let i = 0; i < c.length; i++) {
      const p = c[i], q = c[(i + 1) % c.length], fp = f(p), fq = f(q);
      if (fp >= 0) out.push(p);
      if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  }
  function cut(sp, want, seed) {
    const rnd = rng(seed), S = sp.S, W = sp.W, H = sp.H, out = [];
    // first, cells over the whole sprite; cracks run more often across the body than along it
    let cells = [[[0, 0], [W, 0], [W, H], [0, H]]], guard = 0;
    const minA = (S * 1.1) * (S * 1.1);
    while (cells.length < want * 1.9 && guard++ < 400) {
      cells.sort((a, b) => area(b) - area(a));
      const c0 = cells.shift(), [cx, cy] = centroid(c0), ang = (rnd() < 0.6 ? 0.25 : 0) * Math.PI + rnd() * Math.PI * 0.75;
      const nx = Math.cos(ang), ny = Math.sin(ang), ox = cx + (rnd() - 0.5) * 0.4 * Math.sqrt(area(c0)), oy = cy + (rnd() - 0.5) * 0.4 * Math.sqrt(area(c0)), d = ox * nx + oy * ny;
      const A = clip(c0, nx, ny, d, 1), B = clip(c0, nx, ny, d, -1);
      if (A.length < 3 || B.length < 3 || area(A) < minA || area(B) < minA) { cells.push(c0); continue; }
      cells.push(A, B);
    }
    const inner = sp.sh.inner;
    for (const c of cells) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of c) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
      x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.ceil(x1); y1 = Math.ceil(y1);
      const w = x1 - x0, h = y1 - y0; if (w < 2 || h < 2) continue;
      const cv = mk(w, h), y = cv.getContext('2d');
      y.save(); y.beginPath(); c.forEach((p, i) => i ? y.lineTo(p[0] - x0, p[1] - y0) : y.moveTo(p[0] - x0, p[1] - y0)); y.closePath(); y.clip(); y.drawImage(sp.cv, -x0, -y0); y.restore();
      let cov = 0, n = 0; try { const d = y.getImageData(0, 0, w, h).data; for (let i = 3; i < d.length; i += 16) { n++; if (d[i] > 40) cov++; } } catch (e) { cov = n = 1; }
      if (!n || cov / n < 0.18) continue;
      // the broken edge: raw clay where the glaze cracked
      y.globalCompositeOperation = 'source-atop'; y.lineJoin = 'round';
      y.beginPath(); c.forEach((p, i) => i ? y.lineTo(p[0] - x0, p[1] - y0) : y.moveTo(p[0] - x0, p[1] - y0)); y.closePath();
      y.strokeStyle = inner; y.lineWidth = Math.max(1, 0.5 * S); y.stroke(); y.strokeStyle = 'rgba(255,255,255,0.18)'; y.lineWidth = Math.max(1, 0.12 * S); y.stroke();
      y.fillStyle = 'rgba(26,14,8,0.26)'; y.fillRect(0, 0, w, h);
      const [gx, gy] = centroid(c);
      out.push({ cv, bx: x0, by: y0, w, h, cx: gx - x0, cy: gy - y0, big: cov / n * w * h / (S * S) });
    }
    return out;
  }

  const CACHE = {};
  function sprite(kind, pixel) {
    const key = kind + (pixel ? 'p' : 'h');
    let e = CACHE[key];
    if (!e) { e = CACHE[key] = paint(kind, pixel ? 3 : 12); e.shards = cut(e, { tsubo: 14, tokkuri: 11, kame: 18, kin: 12 }[kind] || 12, kind.length * 31 + (pixel ? 5 : 0)); }
    return e;
  }
  P.sprite = sprite;
  P.prewarm = function (pixel) { for (const k in SHAPES) sprite(k, pixel); };

  /* ---------- lighting: a scratch per jar, lit from where the arena's key light really is ---------- */
  const pool = [];
  function lit(p, u, env) {
    const pixel = env.pixel, sp = sprite(p.kind, pixel), k = u / sp.S, q = pixel ? 1 : k;
    const D = Math.ceil(Math.hypot(sp.W, sp.H) * q) + 4;
    let e = pool[p.id % 8]; if (!e) e = pool[p.id % 8] = { cv: mk(D, D), id: -1, t: -1 };
    if (e.id === p.id && e.t === P.t && e.u === u) return e;
    if (e.cv.width < D || e.cv.height < D) { e.cv.width = Math.max(e.cv.width, D); e.cv.height = Math.max(e.cv.height, D); }
    const x = e.cv.getContext('2d'), c0 = D / 2;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, e.cv.width, e.cv.height);
    x.imageSmoothingEnabled = !pixel; if (!pixel) x.imageSmoothingQuality = 'high';
    x.save(); x.translate(c0, c0); x.rotate(p.rot); x.scale(q, q); x.drawImage(sp.cv, -sp.X0, -sp.cy); x.restore();
    const L = env.L(p), Rr = sp.R * sp.S * q * 1.05, sh = sp.sh, gl = sh.gloss;
    x.globalCompositeOperation = 'source-atop';
    let g = x.createLinearGradient(c0 + L[0] * Rr, c0 + L[1] * Rr, c0 - L[0] * Rr, c0 - L[1] * Rr);
    g.addColorStop(0, rgba(env.key, 0.26)); g.addColorStop(0.42, 'rgba(0,0,0,0)'); g.addColorStop(1, rgba(sh.amb || env.amb, p.kind === 'kin' ? 0.66 : 0.6));
    x.fillStyle = g; x.fillRect(0, 0, D, D);
    if (!pixel) {
      const hx = c0 + L[0] * Rr * 0.42, hy = c0 + L[1] * Rr * 0.42;
      g = x.createRadialGradient(hx, hy, 0, hx, hy, Rr * 0.62); g.addColorStop(0, rgba(env.lit, 0.3 * gl)); g.addColorStop(1, rgba(env.lit, 0)); x.fillStyle = g; x.fillRect(0, 0, D, D);
      g = x.createRadialGradient(hx, hy, 0, hx, hy, Rr * 0.17); g.addColorStop(0, rgba('255,255,252', Math.min(1, 0.9 * gl))); g.addColorStop(0.5, rgba('255,252,240', 0.35 * gl)); g.addColorStop(1, 'rgba(255,250,240,0)'); x.fillStyle = g; x.fillRect(0, 0, D, D);
      if (env.rim) { const bx = c0 - L[0] * Rr * 0.95, by = c0 - L[1] * Rr * 0.95; g = x.createRadialGradient(bx, by, 0, bx, by, Rr * 0.5); g.addColorStop(0, rgba(env.rim, 0.32)); g.addColorStop(1, rgba(env.rim, 0)); x.fillStyle = g; x.fillRect(0, 0, D, D); }
    } else { // pixel set: one hard highlight, no gradients to smear the pixels
      x.fillStyle = 'rgba(255,250,230,' + (0.55 * Math.min(1, gl)).toFixed(2) + ')'; x.fillRect(Math.round(c0 + L[0] * Rr * 0.45) - 1, Math.round(c0 + L[1] * Rr * 0.45) - 1, 2, 2);
    }
    x.globalCompositeOperation = 'source-over';
    e.id = p.id; e.t = P.t; e.u = u; e.D = D; e.k = pixel ? k : 1; return e;
  }

  /* ---------- the stage calls these ---------- */
  P.reset = function () { P.bits.length = 0; P.coins.length = 0; P.puds.length = 0; P.glints.length = 0; };
  P.env = function (hd, pixel) {
    const key = hd && hd.key, R = K.Render;
    const kx = key ? key.x : R.cx - 160, ky = key ? key.y : -80;
    const q = K.Stage ? K.Stage.q : 2;
    return {
      pixel, q, refl: hd && hd.refl || 0, sl: hd && hd.sl || 0.26, key: key ? key.c : '255,236,200', lit: key ? key.lit : '255,244,224', amb: key ? key.amb : '30,24,34',
      rim: hd && hd.keyRims && hd.keyRims[0] ? hd.keyRims[0].c : null, kx, ky,
      L(p) { const dx = kx - (R.cx + p.x), dy = ky - (R.ground + p.y), d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; },
      skw(p) { return key ? Math.max(-1.6, Math.min(1.6, (R.cx + p.x - kx) / Math.max(40, R.ground - ky))) : 0.3; }
    };
  };
  function drawBit(c, b, X, Y, u, pixel) {
    const R = K.Render, k = u / b.S, a = b.rest > 150 ? Math.max(0, 1 - (b.rest - 150) / 60) : 1;
    if (a <= 0) return;
    c.save(); c.globalAlpha = a; c.translate(X(R.cx + b.x), Y(R.ground + b.y)); if (b.rest) c.scale(1, 0.55); c.rotate(b.rot); c.imageSmoothingEnabled = !pixel;
    c.drawImage(b.cv, -b.cx * k, -b.cy * k, b.w * k, b.h * k); c.restore();
  }
  function drawCoin(c, o, X, Y, u) {
    const R = K.Render, x = X(R.cx + o.x), y = Y(R.ground + o.y), a = o.rest > 170 ? Math.max(0, 1 - (o.rest - 170) / 50) : 1; if (a <= 0) return;
    c.save(); c.globalAlpha = a; c.translate(x, y);
    if (o.rest) { c.scale(1, 0.32); } else { c.rotate(o.tilt); c.scale(Math.abs(Math.cos(o.ph)) * 0.85 + 0.15, 1); }
    const rx = 0.95 * u, ry = 1.45 * u, g = c.createLinearGradient(-rx, -ry, rx, ry);
    g.addColorStop(0, '#fff3b8'); g.addColorStop(0.45, '#e8b440'); g.addColorStop(1, '#8a5a12');
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(110,70,10,0.8)'; c.lineWidth = Math.max(1, 0.14 * u); c.beginPath(); c.ellipse(0, 0, rx * 0.72, ry * 0.78, 0, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(110,70,10,0.5)'; c.lineWidth = Math.max(1, 0.08 * u); for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(-rx * 0.5, i * ry * 0.22); c.lineTo(rx * 0.5, i * ry * 0.22); c.stroke(); }
    c.restore();
  }
  // floor level, before the fighters: contact shadows, reflections, spilt sake, the pieces lying behind
  P.under = function (c, m, X, Y, u, env) {
    const R = K.Render, gy = Y(R.ground);
    for (const d of P.puds) {
      const k = Math.min(1, d.t / 18), a = d.t > d.life - 60 ? Math.max(0, (d.life - d.t) / 60) : 1, rx = d.r * u * (0.4 + 0.6 * k), x = X(R.cx + d.x), y = Y(R.ground + d.y);
      c.save(); c.translate(x, y); c.scale(1, 0.22);
      if (env.pixel) { c.fillStyle = rgba('210,226,236', 0.35 * a); c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); }
      else { const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, rgba('24,14,10', 0.22 * a)); g.addColorStop(0.8, rgba('24,14,10', 0.16 * a)); g.addColorStop(1, rgba('24,14,10', 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
        c.strokeStyle = rgba('255,236,206', 0.28 * a); c.lineWidth = Math.max(1, 0.35 * u) / 0.22; c.beginPath(); c.arc(0, 0, rx * 0.86, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
      c.restore();
    }
    for (const b of P.bits) if (b.floor <= 1) drawBit(c, b, X, Y, u, env.pixel);
    if (!m || !m.pots) return;
    for (const p of m.pots) {
      if (!p.alive) continue;
      const hgt = Math.max(0, -p.y), skw = env.skw(p), x = X(R.cx + p.x + skw * hgt * 0.9), y = Y(R.ground + Math.min(14, env.sl * hgt * 0.6)) + 1.2 * u;
      const rx = (p.r * 1.1 + hgt * 0.05) * u, a = 0.5 * Math.max(0.14, 1 - hgt / 90);
      c.save(); c.translate(x, y); c.scale(1, 0.25);
      if (env.pixel) { c.fillStyle = rgba('0,0,10', a * 0.8); c.beginPath(); c.arc(0, 0, rx * 0.8, 0, TAU); c.fill(); }
      else { const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, rgba('0,0,8', a)); g.addColorStop(1, 'rgba(0,0,8,0)'); c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); }
      c.restore();
      if (env.refl && !env.pixel && env.q > 1 && hgt < 60) { // the polished floor answers
        const e = lit(p, u, env), xs = X(R.cx + p.x), ym = 2 * gy - Y(R.ground + p.y);
        c.save(); c.globalAlpha = env.refl * 0.9 * Math.max(0, 1 - hgt / 60); c.translate(xs, ym); c.scale(1, -1); c.drawImage(e.cv, 0, 0, e.D, e.D, -e.D / 2, -e.D / 2, e.D, e.D); c.restore();
      }
    }
  };
  // after the fighters: flying pieces, coins, the jars themselves with a breath of motion blur
  P.over = function (c, m, X, Y, u, env) {
    const R = K.Render;
    for (const b of P.bits) if (b.floor > 1) drawBit(c, b, X, Y, u, env.pixel);
    for (const o of P.coins) drawCoin(c, o, X, Y, u);
    if (m && m.pots) for (const p of m.pots) {
      if (!p.alive) continue;
      const e = lit(p, u, env), xs = X(R.cx + p.x), ys = Y(R.ground + p.y), sz = e.D * e.k;
      c.save(); c.imageSmoothingEnabled = !env.pixel;
      if (!env.pixel) {
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 1.1 && env.q > 0) for (const [kk, a] of [[2.6, 0.1], [1.3, 0.2]]) { c.globalAlpha = a; c.drawImage(e.cv, 0, 0, e.D, e.D, xs - p.vx * kk * u - sz / 2, ys - p.vy * kk * u - sz / 2, sz, sz); }
        c.globalAlpha = 1;
      }
      c.drawImage(e.cv, 0, 0, e.D, e.D, Math.round(xs - sz / 2), Math.round(ys - sz / 2), sz, sz);
      c.restore();
      if (p.kind === 'kin' && !env.pixel && env.q > 0 && (P.t + p.id * 7) % 23 === 0 && P.glints.length < 6 && !P.glints.some(g => g.t0 === P.t)) P.glints.push({ t0: P.t, x: p.x + (Math.random() - 0.5) * 7, y: p.y + (Math.random() - 0.5) * 9, t: 0 });
    }
    if (P.glints.length) {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const g of P.glints) { const k = g.t / 14, a = Math.sin(Math.min(1, k) * Math.PI), r = (1.6 + 1.6 * a) * u, x = X(R.cx + g.x), y = Y(R.ground + g.y); c.fillStyle = rgba('255,246,200', 0.9 * a); c.beginPath(); for (let j = 0; j < 8; j++) { const rr = j % 2 ? r * 0.12 : r, an = j / 8 * TAU + k; c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } c.fill(); }
      c.restore();
    }
  };
  // a step of the world that the jars leave behind (pieces bounce, settle, fade)
  P.step = function (ts) {
    P.t++;
    const A = K.Audio, G0 = 0.1 * ts;
    let clinks = 0;
    for (let i = P.bits.length - 1; i >= 0; i--) {
      const b = P.bits[i];
      if (b.rest) { b.rest += ts; if (b.rest > 210) P.bits.splice(i, 1); continue; }
      b.vy += G0; b.x += b.vx * ts; b.y += b.vy * ts; b.rot += b.vr * ts;
      if (b.y >= b.floor) {
        b.y = b.floor; b.nb++;
        if (b.vy > 0.9 && b.nb < 3 && b.big > 2 && clinks < 2 && A && A.sfx) { clinks++; A.sfx('clink', 0.7 + Math.random() * 0.6); }
        b.vy = -b.vy * 0.3; b.vx *= 0.6; b.vr *= 0.45;
        if (Math.abs(b.vy) < 0.45 || b.nb > 3) { b.vy = 0; b.vr = 0; b.rest = 1; b.vx *= 0.3; }
      }
    }
    for (let i = P.coins.length - 1; i >= 0; i--) {
      const o = P.coins[i];
      if (o.rest) { o.rest += ts; if (o.rest > 220) P.coins.splice(i, 1); continue; }
      o.vy += G0; o.x += o.vx * ts; o.y += o.vy * ts; o.ph += o.vph * ts;
      if (o.y >= o.floor) { o.y = o.floor; o.nb++; if (o.nb < 3 && clinks < 3 && A && A.sfx) { clinks++; A.sfx('coinHit', 0.85 + Math.random() * 0.4); } o.vy = -o.vy * 0.42; o.vx *= 0.7; if (Math.abs(o.vy) < 0.5) { o.rest = 1; o.vy = 0; } }
    }
    for (let i = P.puds.length - 1; i >= 0; i--) { const d = P.puds[i]; d.t += ts; if (d.t > d.life) P.puds.splice(i, 1); }
    for (let i = P.glints.length - 1; i >= 0; i--) { const g = P.glints[i]; g.t += ts; if (g.t > 14) P.glints.splice(i, 1); }
    while (P.bits.length > 150) { const j = P.bits.findIndex(b => b.rest); P.bits.splice(j >= 0 ? j : 0, 1); }
  };

  // the moment it breaks. how: strike (you broke it), body (it broke on you), block, floor (it fell)
  P.shatter = function (ev, how, pixel) {
    const St = K.Stage, R = K.Render, sp = sprite(ev.kind, pixel), sh = sp.sh, co = Math.cos(ev.rot || 0), si = Math.sin(ev.rot || 0);
    const dir = how === 'strike' ? (ev.dir || 1) : how === 'floor' ? Math.sign(ev.vx) || 1 : -(Math.sign(ev.vx) || 1);
    for (const s of sp.shards) {
      const lx = (s.bx + s.cx - sp.X0) / sp.S, ly = (s.by + s.cy - sp.cy) / sp.S, ox = lx * co - ly * si, oy = lx * si + ly * co, d = Math.hypot(ox, oy) || 1, out = 0.5 + Math.random() * 1.3;
      let vx, vy;
      if (how === 'strike') { vx = dir * (1.1 + Math.random() * 2.3) + ox / d * out + ev.vx * 0.12; vy = -0.7 - Math.random() * 2.1 + oy / d * out * 0.5; }
      else if (how === 'floor') { vx = (ev.vx || 0) * (0.35 + Math.random() * 0.5) + ox / d * out * 1.2; vy = -0.7 - Math.random() * 1.9; }
      else { vx = dir * (0.4 + Math.random() * 1.1) + ox / d * out * 0.7; vy = -0.3 - Math.random() * 1.5; }
      P.bits.push({ cv: s.cv, w: s.w, h: s.h, cx: s.cx, cy: s.cy, S: sp.S, big: s.big, x: ev.x + ox, y: ev.y + oy, vx, vy, rot: ev.rot || 0, vr: (Math.random() - 0.5) * 0.55, floor: -1 + Math.random() * 5.5, nb: 0, rest: 0 });
    }
    if (!St) return;
    const wx = R.cx + ev.x, wy = R.ground + ev.y, F = o => St.fx.push(Object.assign({ x: wx, y: wy, t: 0 }, o));
    const big = ev.kind === 'kame' || ev.kind === 'kin';
    if (how === 'strike') {
      F({ k: 'flash', life: big ? 8 : 6, r: big ? 15 : 10, c: ev.kind === 'kin' ? '255,226,140' : '255,240,214', flare: ev.kind === 'kin' ? 0.8 : 0.25 });
      F({ k: 'ring', life: 12, r: big ? 22 : 15, c: '255,250,240', w: 1.1 });
      St.kick = Math.min(1.6, (St.kick || 0) + (big ? 0.9 : 0.55));
    }
    const nd = pixel ? 4 : 9; // clay dust and crumbs
    for (let i = 0; i < nd; i++) F({ k: 'puff', life: 30 + Math.random() * 26, vx: (Math.random() - 0.5) * 1.3 + dir * 0.5, vy: -Math.random() * 0.6, r: 3 + Math.random() * 4, c: sh.dust, a: 0.9 });
    for (let i = 0; i < 12; i++) F({ k: 'grit', life: 60 + Math.random() * 40, vx: (Math.random() - 0.5) * 3 + dir * 0.8, vy: -0.4 - Math.random() * 2.4, c: sh.dust, floor: R.ground - 1 + Math.random() * 5 });
    if (ev.kind === 'tokkuri') { // sake
      for (let i = 0; i < 16; i++) { const sp2 = 0.8 + Math.random() * 2.4, a = -0.3 - Math.random() * 2.5; F({ k: 'drop', life: 70, vx: Math.cos(a) * sp2 * (Math.random() < 0.5 ? -1 : 1) + dir * 0.6, vy: Math.sin(a) * sp2, r: 0.5 + Math.random() * 0.5, c: '226,240,255', floor: R.ground - 1 + Math.random() * 5 }); }
      P.puds.push({ x: ev.x + dir * 6, y: 1.5, r: 9 + Math.random() * 4, t: 0, life: 260 });
    }
    if (ev.kind === 'kin') { // koban
      for (let i = 0; i < 11; i++) P.coins.push({ x: ev.x, y: ev.y, vx: (Math.random() - 0.5) * 2.8 + dir * 0.9, vy: -1.4 - Math.random() * 2.2, ph: Math.random() * 6, vph: 0.25 + Math.random() * 0.3, tilt: (Math.random() - 0.5) * 0.8, floor: -1 + Math.random() * 5, nb: 0, rest: 0 });
      if (!pixel) for (let i = 0; i < 10; i++) { const a = Math.random() * TAU, s2 = 1.5 + Math.random() * 2.5; F({ k: 'spark', life: 12 + Math.random() * 10, vx: Math.cos(a) * s2, vy: Math.sin(a) * s2, len: 7, c: '255,220,120' }); }
    }
  };

  /* ---------- HUD helpers: jars still off screen, and the tally ---------- */
  P.edges = function (c, m, sw, sh, s) {
    if (!m || !m.pots || !m.pots.length) return;
    const St = K.Stage, R = K.Render, V = St.view(), u = s * V.z, X = x => (x - V.x) * u + sw / 2, Y = y => (y - V.y) * u + sh / 2;
    const mg = Math.max(St.margin ? St.margin(s) * 0.55 : 0, 13 * s);
    for (const p of m.pots) {
      if (!p.alive) continue;
      const xs = X(R.cx + p.x); if (xs > -4 && xs < sw + 4) continue;
      const side = xs < 0 ? -1 : 1, far = side < 0 ? -xs : xs - sw, k = Math.max(0.35, Math.min(1, 1 - far / (sw * 0.5)));
      const ex = side < 0 ? mg : sw - mg, ey = Math.max(50 * s, Math.min(sh - 44 * s, Y(R.ground + LANE_Y[p.lane]))), pulse = 0.75 + 0.25 * Math.sin(P.t * 0.3 + p.id);
      const col = p.kind === 'kin' ? '255,206,90' : '255,244,226', rad = 8.5 * s * (0.8 + 0.2 * k);
      c.save();
      const g = c.createRadialGradient(ex, ey, 0, ex, ey, rad * 2.4); g.addColorStop(0, rgba(col, 0.38 * k * pulse)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(ex - rad * 2.4, ey - rad * 2.4, rad * 4.8, rad * 4.8);
      c.beginPath(); c.arc(ex, ey, rad, 0, TAU); c.fillStyle = 'rgba(10,8,14,' + (0.55 * k).toFixed(2) + ')'; c.fill(); c.strokeStyle = rgba(col, 0.9 * k * pulse); c.lineWidth = Math.max(1, 0.9 * s); c.stroke();
      P.icon(c, p.kind, ex, ey, rad * 1.25, 'live', Math.min(1, k + 0.2));
      const ax = ex - side * (rad + 4 * s); c.strokeStyle = rgba(col, 0.95 * k); c.lineWidth = Math.max(1, 1.4 * s); c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(ax + side * 2.4 * s, ey - 3.6 * s); c.lineTo(ax - side * 1.4 * s, ey); c.lineTo(ax + side * 2.4 * s, ey + 3.6 * s); c.stroke(); // pointing the way it flies
      c.restore();
    }
  };
  // a small jar for the HUD. state: wait, live, ok (broken), miss
  P.icon = function (c, kind, x, y, size, state, a0) {
    const sh = SHAPES[kind] || SHAPES.tsubo, pr = sh.prof, k = size / sh.h, a = a0 === undefined ? 1 : a0;
    c.save(); c.translate(x, y - size / 2);
    c.beginPath(); pr.forEach(([yy, r], i) => i ? c.lineTo(r * k, yy * k) : c.moveTo(r * k, yy * k)); for (let i = pr.length - 1; i >= 0; i--) c.lineTo(-pr[i][1] * k, pr[i][0] * k); c.closePath();
    if (state === 'ok') { const g = c.createLinearGradient(0, 0, 0, size); g.addColorStop(0, kind === 'kin' ? '#fff2b0' : '#ffe08a'); g.addColorStop(1, kind === 'kin' ? '#d69a28' : '#e0a03a'); c.fillStyle = g; c.globalAlpha = a; c.fill(); }
    else if (state === 'miss') { c.fillStyle = 'rgba(255,96,80,0.28)'; c.globalAlpha = a; c.fill(); c.strokeStyle = 'rgba(255,120,100,0.8)'; c.lineWidth = Math.max(1, size * 0.07); c.stroke(); c.beginPath(); c.moveTo(-size * 0.25, size * 0.3); c.lineTo(size * 0.05, size * 0.5); c.lineTo(-size * 0.1, size * 0.62); c.lineTo(size * 0.2, size * 0.85); c.stroke(); }
    else if (state === 'live') { const col = kind === 'kin' ? '#ffd36a' : kind === 'tokkuri' ? '#eef2ff' : kind === 'kame' ? '#a87850' : '#e08a50'; c.fillStyle = col; c.globalAlpha = a; c.fill(); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = Math.max(1, size * 0.06); c.stroke(); }
    else { c.strokeStyle = 'rgba(255,255,255,0.35)'; c.globalAlpha = a; c.lineWidth = Math.max(1, size * 0.07); c.stroke(); }
    c.restore();
  };

  K.Pottery = P;
})(window.K88 = window.K88 || {});
