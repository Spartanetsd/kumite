/* KUMITE '88 — arenas.js : seven original pixel arenas (static layer + animated life) */
'use strict';
(function (K) {
  const S = K.Sprites, Rn = () => K.Render;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  /* ---------- pixel helpers ---------- */
  function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function lerpC(a, b, t) { const A = S.hex(a), B = S.hex(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')'; }
  // vertical gradient through colour stops with ordered dithering between neighbours
  function vgrad(c, x, y, w, h, cols, flat) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    if (w <= 0 || h <= 0) return;
    const n = cols.length - 1, rgb = cols.map(S.hex), img = c.getImageData(x, y, w, h), d = img.data;
    for (let j = 0; j < h; j++) {
      const t = h <= 1 ? 0 : j / (h - 1) * n, i = Math.min(n - 1, Math.floor(t)), f = t - i, thr = f * 16;
      for (let xx = 0; xx < w; xx++) {
        const up = flat ? f >= 0.5 : BAYER[((y + j) & 3) * 4 + ((x + xx) & 3)] < thr, col = rgb[up ? i + 1 : i], k = (j * w + xx) * 4;
        d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
      }
    }
    c.putImageData(img, x, y);
  }
  function poly(c, pts, col) {
    let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    c.fillStyle = col;
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) { const xa = Math.ceil(xs[i] - 0.5), xb = Math.floor(xs[i + 1] - 0.5); if (xb >= xa) c.fillRect(xa, y, xb - xa + 1, 1); }
    }
  }
  function circ(c, cx, cy, r, col) { c.fillStyle = col; for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - y * y))); c.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); } }
  function speckle(c, x, y, w, h, col, n, seed) { let s = seed || 7; c.fillStyle = col; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const px = s % w; s = (s * 16807) % 2147483647; const py = s % h; c.fillRect(x + px, y + py, 1, 1); } }
  function mountains(c, W, base, amp, col, seed, step) {
    let s = seed; const pts = [[0, base + 20]]; let yv = base - amp * 0.5;
    for (let x = 0; x <= W + step; x += step) { s = (s * 16807) % 2147483647; yv += ((s % 1000) / 1000 - 0.5) * amp * 0.9; yv = Math.max(base - amp, Math.min(base, yv)); pts.push([x, Math.round(yv)]); }
    pts.push([W + step, base + 20]); poly(c, pts, col);
  }
  function kanji(c, str, x, y, size, col, sh) {
    const R = Rn(); if (!R.kanjiOK(str)) return false;
    if (sh) R.text(c, str, x + 1, y + 1, { a: 'c', size, brush: true, c: sh });
    R.text(c, str, x, y, { a: 'c', size, brush: true, c: col }); return true;
  }
  function mon(c, x, y, r, col, col2) { // original crest: diamond with inner ring
    poly(c, [[x, y - r], [x + r, y], [x, y + r], [x - r, y]], col);
    poly(c, [[x, y - r + 2], [x + r - 2, y], [x, y + r - 2], [x - r + 2, y]], col2);
    circ(c, x, y, Math.max(1, r / 2 - 1), col);
  }
  function lantern(c, x, y, sway, glow) {
    const dx = Math.round(sway);
    rect(c, x + dx * 0.3, y - 10, 1, 10, '#2a1a10');
    if (glow) { c.fillStyle = 'rgba(255,170,60,0.12)'; circ(c, x + dx, y + 6, 11, 'rgba(255,170,60,0.10)'); }
    rect(c, x - 4 + dx, y, 9, 2, '#1a1010'); rect(c, x - 5 + dx, y + 2, 11, 9, '#d83020'); rect(c, x - 4 + dx, y + 3, 9, 7, '#f04a2a');
    rect(c, x - 5 + dx, y + 5, 11, 1, '#a01810'); rect(c, x - 5 + dx, y + 8, 11, 1, '#a01810'); rect(c, x - 4 + dx, y + 11, 9, 2, '#1a1010'); rect(c, x + dx, y + 13, 1, 3, '#d0a020');
  }

  /* ---------- crowd / judges ---------- */
  const SKINS = ['#e8b088', '#d89c70', '#f0c4a0', '#c08458', '#e0a878', '#b8784a'];
  const HAIRS = ['#1a1414', '#141010', '#3a2414', '#1a1414', '#6a5030', '#101010'];
  function makeCrowd(seedCloths, n, kind, seed) {
    let s = seed || 3; const r = () => { s = (s * 16807) % 2147483647; return (s % 10000) / 10000; };
    const people = [];
    for (let i = 0; i < n; i++) {
      const PANTS = ['#1e2a48', '#2a2a30', '#3a3020', '#202024', '#34405a'];
      const o = { cloth: seedCloths[Math.floor(r() * seedCloths.length)], hair: HAIRS[Math.floor(r() * HAIRS.length)], skin: SKINS[Math.floor(r() * SKINS.length)], acc: kind === 'stand' ? PANTS[Math.floor(r() * PANTS.length)] : '#c82828', hairStyle: kind === 'monk' ? 'bald' : (r() < 0.08 ? 'bald' : 'short'), band: r() < 0.06 };
      const fn = kind === 'stand' ? S.standSprite : S.backSprite;
      people.push({ spr: [0, 1, 2, 3].map(st => fn(o, st)), ph: r() * 1000, turn: 0, cheer: 0, jit: r() });
    }
    return people;
  }
  function makeJudges(full) {
    const ref = { cloth: '#1e4a2a', hair: '#8a8a90', skin: '#e8b088', mustache: 1, beard: 0, flag: '#f0f0f0', flag2: '#d82020' };
    const w = { cloth: '#f0f0ea', hair: '#141010', skin: '#e0a878', flag: '#f0f0f0', belt: 1 };
    const r = { cloth: '#d42a1e', hair: '#141010', skin: '#e8b088', flag: '#d82020', belt: 1 };
    const J = { ref: [0, 1, 2, 3].map(s => S.judgeSprite(ref, s)) };
    if (full) { J.w = [0, 1, 2, 3].map(s => S.judgeSprite(w, s === 1 ? 1 : s)); J.r = [0, 1, 2, 3].map(s => S.judgeSprite(r, s === 1 ? 2 : s)); }
    return J;
  }
  function drawJudges(c, J, m, y) {
    const R = Rn(), cx = R.cx, jd = m ? m.judge : { ref: 0 }, bowing = m && m.state === 'bow' && m.st < 50;
    const rs = bowing ? 3 : jd.ref;
    c.drawImage(J.ref[rs], Math.round(cx - 15), y - 29);
    if (J.w) {
      c.drawImage(J.w[bowing ? 3 : jd.w ? 1 : 0], Math.round(cx - 86), y - 29);
      c.drawImage(J.r[bowing ? 3 : jd.r ? 1 : 0], Math.round(cx + 56), y - 29);
    }
  }
  function drawCrowd(c, people, x0, y, gap, excite, t, stagger) {
    for (let i = 0; i < people.length; i++) {
      const p = people[i], x = x0 + i * gap + (stagger && (i & 1) ? gap / 2 : 0);
      let st = 0;
      if (p.turn > 0) { p.turn--; st = 2; } else if (Math.random() < 0.0012) p.turn = 50 + Math.floor(Math.random() * 60);
      if (excite > 0.25 && p.jit < excite) st = ((t + p.ph) >> 3) % 2 ? 3 : 1;
      else if (st === 0 && ((t + p.ph) % 240) < 6) st = 1;
      const yy = Math.round(y + (stagger && (i & 1) ? 12 : 0));
      c.drawImage(p.spr[st], Math.round(x), yy);
      if (people.money && st === 3 && p.jit < 0.7) { // bets waved in the air
        const hx = Math.round(x) + ((i & 1) ? 15 : 0), fl = ((t + p.ph) >> 2) & 1;
        c.fillStyle = '#3e7a30'; c.fillRect(hx, yy - 2, fl ? 4 : 3, fl ? 2 : 3); c.fillStyle = '#a6d884'; c.fillRect(hx + 1, yy - 2 + (fl ? 0 : 1), 1, 1);
      }
    }
  }

  /* ---------- arena definitions ---------- */
  const A = {};
  const GROUND = 156;

  // 1. Blue dojo — the arcade-cabinet look
  A.dojo = {
    hd: { hz: 86, jy: 96, refl: 0.12, rim: '#eef2ff', amb: '#2030a0', ambK: 0.07, haze: 'rgba(8,12,48,0.28)', grade: ['rgba(70,90,220,0.55)', 'rgba(255,170,90,0.4)'], vig: 0.55, sil: 'rgba(8,10,30,0.58)', light: { dx: 0.35 }, weather: 'motes', rims: [{ dx: 0.15, dy: -1, c: '255,240,220', a: 0.2 }], lights: [{ x: -110, y: 6, r: 80, c: '255,236,200', a: 0.2 }, { x: 0, y: -4, r: 120, c: '255,240,210', a: 0.24 }, { x: 110, y: 6, r: 80, c: '255,236,200', a: 0.2 }, { pool: 1, x: 0, y: 156, r: 160, c: '255,245,225', a: 0.2 }] },
    music: 'fight', amb: 'dojo', mat: '#2a3ec8',
    build(c, W, hi) {
      const cx = W / 2;
      vgrad(c, 0, 0, W, 90, hi ? ['#0c0c24', '#1a1838', '#262046'] : ['#14143a', '#14143a'], !hi);
      // pillars & beam
      for (let x = 10; x < W; x += 58) { rect(c, x, 0, 6, 90, '#3a2414'); if (hi) rect(c, x + 1, 0, 1, 90, '#5a3a20'); }
      rect(c, 0, 6, W, 5, '#4a2c16'); if (hi) rect(c, 0, 6, W, 1, '#7a4a24');
      // central board with calligraphy
      rect(c, cx - 62, 14, 124, 32, '#1a0c08'); rect(c, cx - 60, 16, 120, 28, '#efe4c8'); if (hi) { rect(c, cx - 60, 16, 120, 2, '#fff6e0'); speckle(c, cx - 60, 16, 120, 28, '#ded0b0', 90, 11); }
      if (!kanji(c, '空手道', cx, 18, 22, '#1a1010')) { mon(c, cx, 30, 10, '#1a1010', '#efe4c8'); }
      rect(c, cx - 66, 46, 132, 3, '#4a2c16');
      // curtain with crests and a small shrine shelf
      vgrad(c, cx - 66, 49, 132, 34, hi ? ['#7a1a20', '#5a1218', '#420c12'] : ['#6a161c', '#6a161c'], !hi);
      for (let x = cx - 66; x < cx + 66; x += 6) rect(c, x, 49, 1, 34, '#3a0a0e');
      mon(c, cx - 40, 64, 8, '#e8c860', '#6a161c'); mon(c, cx + 40, 64, 8, '#e8c860', '#6a161c');
      rect(c, cx - 16, 52, 32, 2, '#2a1408'); poly(c, [[cx - 18, 52], [cx + 18, 52], [cx + 12, 46], [cx - 12, 46]], '#3a2010');
      rect(c, cx - 10, 54, 20, 10, '#c8a060'); rect(c, cx - 8, 56, 16, 6, '#e8d098'); rect(c, cx - 1, 56, 2, 6, '#8a6030');
      // side banners
      for (const sx of [cx - 120, cx + 108]) { rect(c, sx, 14, 12, 50, '#e8e0cc'); rect(c, sx, 14, 12, 3, '#c02020'); rect(c, sx, 61, 12, 3, '#c02020'); kanji(c, sx < cx ? '心' : '技', sx + 6, 26, 11, '#1a1010'); }
      // floor (tatami)
      vgrad(c, 0, 86, W, 130, hi ? ['#1c2ca0', '#2a3ec8', '#3046d4', '#2a3cc0'] : ['#2a3ec8', '#2a3ec8'], !hi);
      rect(c, 0, 86, W, 2, hi ? '#5a6ae8' : '#4050e0');
      if (hi) {
        for (let y of [104, 126, 152, 182]) rect(c, 0, y, W, 1, '#3a50dc');
        for (let i = -6; i <= 6; i++) { const xb = cx + i * 56; for (let y = 88; y < 216; y += 2) { const k = (y - 88) / 128; rect(c, Math.round(cx + (xb - cx) * (0.45 + 0.55 * k)), y, 1, 1, '#3448d8'); } }
      }
      rect(c, cx - 43, GROUND + 3, 3, 1, '#ffffff'); rect(c, cx + 41, GROUND + 3, 3, 1, '#d02020');
    },
    init(W) { this.J = makeJudges(true); this.crowd = makeCrowd(['#f0f0ea', '#f0f0ea', '#e8e8f0'], Math.ceil(W / 28) + 2, 'back', 5); this.crowd2 = makeCrowd(['#f0f0ea', '#ececf4'], Math.ceil(W / 28) + 2, 'back', 9); },
    back(c, m, t, W, noJ) { if (!noJ) drawJudges(c, this.J, m, 96); },
    front(c, m, t, W, ex, part) { drawCrowd(c, this.crowd2, -4, 168, 28, ex, t, false); drawCrowd(c, this.crowd, 10, 184, 28, ex, t, false); }
  };

  // 2. Japanese garden
  A.garden = {
    hd: { hz: 88, jy: 98, refl: 0, rim: '#fff0d0', amb: '#ffb070', ambK: 0.06, haze: 'rgba(255,220,180,0.16)', grade: ['rgba(120,180,255,0.4)', 'rgba(255,190,120,0.4)'], vig: 0.42, sil: 'rgba(20,24,30,0.5)', light: { dx: 0.6 }, weather: 'leaves', rims: [{ dx: -0.75, dy: -0.65, c: '255,214,150', a: 0.34 }], lights: [{ x: -240, y: -30, r: 240, c: '255,220,160', a: 0.3 }, { pool: 1, x: -40, y: 160, r: 180, c: '255,230,190', a: 0.14 }], rays: [{ x: -270, w: 70, skew: 170, a: 0.11, c: '255,230,180' }, { x: -180, w: 40, skew: 160, a: 0.08, c: '255,230,180' }, { x: -110, w: 26, skew: 150, a: 0.06, c: '255,230,180' }] },
    music: 'fight2', amb: 'garden', mat: '#b8b0a0',
    build(c, W, hi) {
      const cx = W / 2;
      vgrad(c, 0, 0, W, 60, hi ? ['#7ab8e8', '#a8d0ec', '#f0d8c0'] : ['#8ac0e8', '#8ac0e8'], !hi);
      mountains(c, W, 52, 22, hi ? '#8aa8c4' : '#7a98b4', 33, 14);
      mountains(c, W, 60, 14, hi ? '#5a8a6a' : '#4a7a5a', 71, 10);
      // bamboo fence
      rect(c, 0, 56, W, 32, '#a88a50');
      for (let x = 0; x < W; x += 5) { rect(c, x, 56, 4, 32, hi ? ((x / 5) & 1 ? '#b89a5a' : '#a08048') : '#b0925a'); if (hi) rect(c, x, 64 + ((x * 7) % 9), 4, 1, '#7a6030'); }
      rect(c, 0, 60, W, 2, '#5a4020'); rect(c, 0, 80, W, 2, '#5a4020');
      // maple tree
      const tx = cx - 150;
      poly(c, [[tx - 4, 92], [tx + 6, 92], [tx + 4, 30], [tx, 30]], '#4a2a18');
      for (const [x, y, r, col] of [[tx - 14, 26, 18, '#a01818'], [tx + 18, 20, 20, '#c02420'], [tx + 4, 8, 16, '#d83a24'], [tx + 34, 34, 14, '#b02018'], [tx - 24, 40, 12, '#c83020']]) { circ(c, x, y, r, col); if (hi) speckle(c, x - r, y - r, r * 2, r * 2, '#f06040', r * 3, x); }
      // stone lantern
      const lx = cx + 150;
      rect(c, lx - 3, 62, 6, 26, '#8a8a88'); rect(c, lx - 9, 60, 18, 3, '#9a9a98'); rect(c, lx - 7, 50, 14, 10, '#9a9a98'); rect(c, lx - 3, 53, 6, 5, '#f0c060');
      poly(c, [[lx - 12, 50], [lx + 12, 50], [lx + 5, 42], [lx - 5, 42]], '#7a7a78'); rect(c, lx - 1, 38, 3, 4, '#7a7a78');
      // gravel floor with raked lines
      vgrad(c, 0, 88, W, 128, hi ? ['#c8c0b0', '#d8d0c0', '#e0d8c8'] : ['#d0c8b8', '#d0c8b8'], !hi);
      if (hi) { for (let y = 94; y < 216; y += 5) for (let x = 0; x < W; x += 2) rect(c, x, y + Math.round(Math.sin((x + y) * 0.09) * 1.2), 2, 1, '#b4ac9c'); speckle(c, 0, 88, W, 128, '#a49c8c', 500, 3); }
      rect(c, 0, 88, W, 2, '#7a6a50');
      // pond edge front-right
      if (hi) { poly(c, [[W - 60, 216], [W - 40, 196], [W, 192], [W, 216]], '#3a6a8a'); rect(c, W - 30, 202, 6, 2, '#e86a2a'); }
    },
    init(W) { this.J = makeJudges(true); this.crowd = makeCrowd(['#3a4a8a', '#8a2a4a', '#2a5a4a', '#6a4a2a', '#f0f0ea'], Math.ceil(W / 40) + 1, 'back', 17); this.leaves = []; },
    back(c, m, t, W, noJ) { if (!noJ) drawJudges(c, this.J, m, 98); },
    front(c, m, t, W, ex, part) {
      drawCrowd(c, this.crowd, 6, 186, 40, ex, t, false);
      if (part === 'crowd') return;
      if (this.leaves.length < 14 && Math.random() < 0.05) this.leaves.push({ x: Math.random() * W, y: -4, vx: 0.2 + Math.random() * 0.4, ph: Math.random() * 6, c: Math.random() < 0.5 ? '#d83a24' : '#f07a30' });
      for (let i = this.leaves.length - 1; i >= 0; i--) { const l = this.leaves[i]; l.y += 0.35; l.x += l.vx + Math.sin(t * 0.05 + l.ph) * 0.4; rect(c, l.x, l.y, 2, 1, l.c); rect(c, l.x + 1, l.y + 1, 1, 1, l.c); if (l.y > 216) this.leaves.splice(i, 1); }
    }
  };

  // 3. Mountain monastery
  A.temple = {
    hd: { hz: 88, jy: 98, refl: 0.05, rim: '#eef4ff', amb: '#8aa0c8', ambK: 0.08, haze: 'rgba(220,230,245,0.28)', grade: ['rgba(150,190,255,0.4)', 'rgba(200,170,140,0.3)'], vig: 0.45, sil: 'rgba(30,20,16,0.5)', light: { dx: -0.3 }, weather: 'mist', rims: [{ dx: 0.1, dy: -1, c: '225,235,255', a: 0.22 }], smoke: { c: '225,232,245', a: 0.1 }, lights: [{ x: 0, y: -40, r: 260, c: '235,242,255', a: 0.2 }, { x: 124, y: 46, r: 30, c: '255,210,140', a: 0.16 }], rays: [{ x: -70, w: 60, skew: -40, a: 0.09, c: '230,240,255' }, { x: 50, w: 40, skew: -40, a: 0.07, c: '230,240,255' }] },
    music: 'fight2', amb: 'temple', mat: '#8a8478',
    build(c, W, hi) {
      const cx = W / 2;
      vgrad(c, 0, 0, W, 90, hi ? ['#5a8ac8', '#a8c4e0', '#e8eef4'] : ['#a8c4e0', '#a8c4e0'], !hi);
      mountains(c, W, 66, 46, '#7a8aa8', 91, 18); if (hi) mountains(c, W, 66, 40, '#8a9ab8', 13, 22);
      mountains(c, W, 80, 26, '#4a5a72', 57, 12);
      // temple eaves
      for (const side of [-1, 1]) {
        const x0 = side < 0 ? 0 : W, x1 = side < 0 ? 96 : W - 96;
        poly(c, [[x0, 0], [x1, 0], [x1 - side * -4, 14], [x1 + side * 10, 24], [x0, 20]].map(p => p), '#2a2228');
        rect(c, Math.min(x0, x1), 20, 96, 3, '#a8241c');
        for (let i = 0; i < 6; i++) rect(c, (side < 0 ? 8 : W - 16) + side * -i * 16, 23, 3, 66, '#7a1a14');
      }
      // bell
      rect(c, cx + 120, 30, 1, 10, '#2a1a10'); poly(c, [[cx + 114, 52], [cx + 128, 52], [cx + 125, 40], [cx + 117, 40]], '#6a5a3a');
      // courtyard flagstones
      vgrad(c, 0, 88, W, 128, hi ? ['#6a665e', '#8a8478', '#9a9488'] : ['#8a8478', '#8a8478'], !hi);
      rect(c, 0, 88, W, 2, '#4a463e');
      if (hi) for (let y = 96, r = 0; y < 216; y += 12 + r * 2, r++) { rect(c, 0, y, W, 1, '#6a665c'); for (let x = (r % 2) * 18; x < W; x += 36 + r * 4) rect(c, x, y - 11 - r * 2, 1, 12 + r * 2, '#6a665c'); }
    },
    init(W) { this.J = makeJudges(true); this.crowd = makeCrowd(['#e07a1a', '#d06a10', '#c85a10'], Math.ceil(W / 30) + 2, 'monk', 23); this.mist = [0, 140, 300]; },
    back(c, m, t, W, noJ) {
      // prayer flags
      const cols = ['#2a6ad8', '#f0f0f0', '#d82a2a', '#2aa84a', '#f0c820'];
      for (let i = 0; i < W / 12; i++) { const x = i * 12 + 4, y = 34 + Math.round(Math.sin(i * 0.5) * 3), fl = Math.round(Math.sin(t * 0.08 + i) * 1.5); rect(c, x, y, 7, 6 + fl, cols[i % 5]); }
      rect(c, 0, 33, W, 1, '#3a3030');
      for (let i = 0; i < 3; i++) { const x = ((this.mist[i] + t * (0.12 + i * 0.05)) % (W + 200)) - 160; c.fillStyle = 'rgba(240,244,250,0.18)'; for (let k = 0; k < 6; k++) c.fillRect(Math.round(x + k * 6), 62 + i * 6 + (k & 1), 120 - k * 10, 3); }
      if (!noJ) drawJudges(c, this.J, m, 98);
    },
    front(c, m, t, W, ex, part) { drawCrowd(c, this.crowd, -6, 174, 30, ex, t, true); }
  };

  // 4. Night Hong Kong rooftop, 1980s
  A.hk = {
    hd: { hz: 95, jy: 100, refl: 0.34, ripple: 1, rim: '#ff9ad8', amb: '#3a1860', ambK: 0.18, haze: 'rgba(30,10,60,0.18)', grade: ['rgba(140,40,220,0.5)', 'rgba(20,200,220,0.35)'], vig: 0.62, sil: 'rgba(6,4,14,0.66)', light: { dx: -0.2 }, weather: 'rain', lightning: 1, smoke: { c: '130,100,190', a: 0.07 }, lights: [{ x: -132, y: 28, r: 74, c: '255,58,138', a: 0.36, f: 1, fl: 0.3 }, { x: -42, y: 18, r: 62, c: '64,240,255', a: 0.3, f: 1, fl: 0.3 }, { x: 108, y: 24, r: 68, c: '255,90,42', a: 0.32, f: 1 }, { x: 48, y: 50, r: 50, c: '240,240,64', a: 0.24, f: 1 }, { pool: 1, x: -70, y: 162, r: 150, c: '255,60,160', a: 0.16 }, { pool: 1, x: 80, y: 162, r: 150, c: '60,220,255', a: 0.14 }] },
    music: 'night', amb: 'rain', mat: '#3a3448',
    build(c, W, hi) {
      const cx = W / 2;
      vgrad(c, 0, 0, W, 90, hi ? ['#0a0618', '#1e1036', '#3a1848'] : ['#140c28', '#140c28'], !hi);
      let s = 5;
      const r = () => { s = (s * 16807) % 2147483647; return (s % 1000) / 1000; };
      for (let x = 0; x < W; x += 0) { const w = 14 + Math.floor(r() * 26), h = 30 + Math.floor(r() * 46); rect(c, x, 88 - h, w, h, hi ? '#120e22' : '#18142a'); for (let wy = 92 - h; wy < 84; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 3) if (r() < 0.32) rect(c, wx, wy, 1, 2, r() < 0.8 ? '#f0c860' : '#80d0ff'); x += w + 1; }
      // neon signs
      const signs = [[cx - 150, 18, '#ff3a8a', '金龍'], [cx - 60, 8, '#40f0ff', '酒家'], [cx + 90, 14, '#ff5a2a', '大押'], [cx + 30, 40, '#f0f040', '拳館']];
      for (const [x, y, col, txt] of signs) {
        rect(c, x - 2, y - 2, 40, 22, '#0a0814'); rect(c, x - 2, y - 2, 40, 1, col); rect(c, x - 2, y + 19, 40, 1, col);
        if (!kanji(c, txt, x + 18, y, 17, col)) for (let i = 0; i < 4; i++) rect(c, x + 4 + i * 8, y + 6, 5, 7, col);
      }
      // rooftop parapet + wet concrete
      rect(c, 0, 82, W, 6, '#2a2638'); rect(c, 0, 82, W, 1, '#4a4460');
      vgrad(c, 0, 88, W, 128, hi ? ['#16121e', '#2a2436', '#3a3448'] : ['#2a2436', '#2a2436'], !hi);
      if (hi) for (const [x, , col] of signs) for (let y = 92; y < 150; y += 3) { c.fillStyle = col; c.globalAlpha = 0.18 * (1 - (y - 92) / 60); c.fillRect(x + 4 + ((y * 3) % 5), y, 28, 1); c.globalAlpha = 1; }
      // water tank
      rect(c, W - 40, 40, 30, 42, '#3a2a2a'); rect(c, W - 42, 38, 34, 4, '#4a3a38'); rect(c, W - 36, 82, 2, 6, '#2a1a1a'); rect(c, W - 16, 82, 2, 6, '#2a1a1a');
    },
    init(W) { this.J = makeJudges(false); this.crowd = makeCrowd(['#3a3a4a', '#6a2a2a', '#2a3a5a', '#5a5a3a', '#4a2a4a'], Math.ceil(W / 22) + 2, 'stand', 41); this.crowd.money = true; this.front = this.front; this.drops = []; this.flick = 0; },
    back(c, m, t, W, noJ) {
      drawCrowd(c, this.crowd, -8, 60, 22, Math.max(0.2, this.ex || 0), t, false);
      if (!noJ) drawJudges(c, this.J, m, 100);
    },
    front(c, m, t, W, ex, part) {
      this.ex = ex;
      if (part === 'crowd') return;
      for (let i = 0; i < 3; i++) this.drops.push({ x: Math.random() * (W + 40), y: -6 });
      c.fillStyle = 'rgba(170,190,255,0.55)';
      for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.y += 6; d.x -= 1.5; c.fillRect(Math.round(d.x), Math.round(d.y), 1, 4); if (d.y > 216) { this.drops.splice(i, 1); } }
      if (this.drops.length > 140) this.drops.splice(0, this.drops.length - 140);
    }
  };

  // 5. Underground Kumite pit
  A.pit = {
    hd: { hz: 88, jy: 104, refl: 0, rim: '#ffd8a0', amb: '#3a2010', ambK: 0.12, haze: 'rgba(30,18,10,0.32)', grade: ['rgba(255,150,60,0.3)', 'rgba(60,20,10,0.45)'], vig: 0.72, sil: 'rgba(8,5,3,0.72)', light: { dx: 0 }, weather: 'smoke', dark: 0.42, smoke: { c: '96,74,54', a: 0.1 }, board: { x: 64, y: 40, w: 60, h: 29 }, cones: [-150, -50, 50, 150].map((x, i) => ({ x: x + 0.5, i, sw: 1, y: 35, len: 121, w0: 2.5, w1: 22, c: '255,206,130', a: 0.085 })), lights: [{ x: -150, y: 34, r: 76, c: '255,200,120', a: 0.32, sw: 1, i: 0 }, { x: -50, y: 34, r: 76, c: '255,200,120', a: 0.32, sw: 1, i: 1 }, { x: 50, y: 34, r: 76, c: '255,200,120', a: 0.32, sw: 1, i: 2 }, { x: 150, y: 34, r: 76, c: '255,200,120', a: 0.32, sw: 1, i: 3 }, { pool: 1, x: 0, y: 158, r: 180, c: '255,220,160', a: 0.24 }] },
    music: 'kumite', amb: 'crowd', mat: '#8a6a48',
    build(c, W, hi) {
      const cx = W / 2;
      vgrad(c, 0, 0, W, 92, hi ? ['#0a0808', '#1a1210', '#2a1c16'] : ['#1a1210', '#1a1210'], !hi);
      // railing & tiers
      rect(c, 0, 44, W, 3, '#5a4a3a'); rect(c, 0, 80, W, 4, '#6a5a48'); for (let x = 0; x < W; x += 20) rect(c, x, 80, 2, 10, '#4a3a2a');
      // banners
      for (const bx of [cx - 140, cx + 128]) { rect(c, bx, 4, 14, 36, '#8a1010'); rect(c, bx, 4, 14, 2, '#d8a020'); kanji(c, bx < cx ? '武' : '闘', bx + 7, 10, 12, '#f0d060'); }
      // ring floor: canvas
      vgrad(c, 0, 88, W, 128, hi ? ['#5a4632', '#8a6a48', '#9a7a56'] : ['#8a6a48', '#8a6a48'], !hi);
      rect(c, 0, 88, W, 3, '#3a2a1c');
      if (hi) { speckle(c, 0, 92, W, 124, '#6a5038', 700, 5); speckle(c, 0, 92, W, 124, '#a88a66', 300, 9); }
      // chalk ring line
      for (let a = 0; a < 360; a += 1.2) { const x = cx + Math.cos(a * Math.PI / 180) * 186, y = 158 + Math.sin(a * Math.PI / 180) * 44; if (y > 92) rect(c, x, y, 2, 1, '#d8ccb0'); }
      // gong
      const gx = cx - 176; rect(c, gx, 50, 2, 40, '#2a1a10'); rect(c, gx + 22, 50, 2, 40, '#2a1a10'); rect(c, gx, 50, 24, 2, '#2a1a10'); circ(c, gx + 12, 66, 9, '#b08a30'); circ(c, gx + 12, 66, 6, '#d8b048'); circ(c, gx + 12, 66, 2, '#8a6a20');
    },
    init(W) { this.crowd = makeCrowd(['#4a3a2a', '#2a2a3a', '#6a2a1a', '#3a4a2a', '#5a5a5a'], Math.ceil(W / 18) + 2, 'stand', 61); this.crowd2 = makeCrowd(['#3a2a20', '#20202a', '#4a1a10'], Math.ceil(W / 18) + 2, 'stand', 63); this.crowd.money = this.crowd2.money = true; this.front2 = makeCrowd(['#2a2020', '#30303a', '#3a2a1a'], Math.ceil(W / 24) + 2, 'back', 67); this.J = makeJudges(false); },
    back(c, m, t, W, noJ) {
      const ex = Math.max(0.3, this.ex || 0);
      drawCrowd(c, this.crowd2, -6, 12, 18, ex, t + 30, false);
      drawCrowd(c, this.crowd, 2, 48, 18, ex, t, false);
      if (!noJ) drawJudges(c, this.J, m, 104);
      // swinging bulbs
      for (let i = 0; i < 4; i++) { const x = Rn().cx - 150 + i * 100, sw = Math.sin(t * 0.03 + i) * 4; rect(c, x, 0, 1, 30, '#1a1010'); c.fillStyle = 'rgba(255,210,120,0.10)'; circ(c, x + sw, 34, 14, 'rgba(255,210,120,0.07)'); rect(c, x - 2 + sw, 30, 5, 5, '#ffe8a0'); }
    },
    front(c, m, t, W, ex, part) {
      this.ex = ex;
      drawCrowd(c, this.front2, -10, 182, 24, ex, t, false);
      if (part === 'crowd') return;
      c.fillStyle = 'rgba(200,180,160,0.05)'; for (let i = 0; i < 4; i++) c.fillRect(0, 96 + i * 18 + Math.round(Math.sin(t * 0.01 + i) * 4), W, 8);
    }
  };

  // 6. Wooden dojo at dawn
  A.dawn = {
    hd: { hz: 86, jy: 96, refl: 0.13, rim: '#ffc890', amb: '#8a4018', ambK: 0.1, haze: 'rgba(255,170,110,0.12)', grade: ['rgba(255,150,120,0.4)', 'rgba(255,200,120,0.35)'], vig: 0.45, sil: 'rgba(30,14,6,0.55)', light: { dx: -0.5 }, weather: 'motes', rims: [{ dx: -0.85, dy: -0.5, c: '255,196,140', a: 0.3 }], lights: [{ x: -161, y: 42, r: 64, c: '255,190,140', a: 0.26 }, { x: -57, y: 42, r: 64, c: '255,190,140', a: 0.26 }, { x: 87, y: 42, r: 64, c: '255,190,140', a: 0.26 }, { pool: 1, x: 0, y: 160, r: 170, c: '255,200,150', a: 0.14 }], rays: [{ x: -175, w: 50, skew: 110, a: 0.11, c: '255,200,150' }, { x: -70, w: 50, skew: 110, a: 0.1, c: '255,200,150' }, { x: 75, w: 50, skew: 110, a: 0.1, c: '255,200,150' }] },
    music: 'dawn', amb: 'birds', mat: '#a06a3a',
    build(c, W, hi) {
      const cx = W / 2;
      vgrad(c, 0, 0, W, 90, hi ? ['#3a2418', '#5a3420', '#6a4024'] : ['#5a3420', '#5a3420'], !hi);
      // shoji windows glowing
      for (let i = 0; i < 4; i++) {
        const x = cx - 190 + i * 104 + (i > 1 ? 40 : 0); if (x > W - 10) continue;
        vgrad(c, x, 14, 58, 56, hi ? ['#ffd0a0', '#ffb080', '#f08a70'] : ['#ffc090', '#ffc090'], !hi);
        rect(c, x - 2, 12, 62, 2, '#2a1810'); rect(c, x - 2, 70, 62, 2, '#2a1810'); rect(c, x - 2, 12, 2, 60, '#2a1810'); rect(c, x + 58, 12, 2, 60, '#2a1810');
        for (let k = 1; k < 4; k++) rect(c, x + k * 14.5, 14, 1, 56, '#6a4028'); for (let k = 1; k < 5; k++) rect(c, x, 14 + k * 11, 58, 1, '#6a4028');
      }
      // scroll + kamidana
      rect(c, cx - 14, 8, 28, 62, '#2a1810'); rect(c, cx - 12, 10, 24, 58, '#f4ecd8'); kanji(c, '礼', cx, 24, 20, '#1a1010');
      rect(c, cx - 30, 4, 60, 3, '#7a4a24');
      // floor boards
      vgrad(c, 0, 86, W, 130, hi ? ['#6a4024', '#a06a3a', '#b87a44'] : ['#a06a3a', '#a06a3a'], !hi);
      rect(c, 0, 86, W, 2, '#3a2010');
      if (hi) for (let y = 92, k = 0; y < 216; y += 6 + k, k++) { rect(c, 0, y, W, 1, '#8a5a30'); for (let x = (k * 37) % 80; x < W; x += 80 + k * 6) rect(c, x, y - 5 - k, 1, 6 + k, '#8a5a30'); }
      // weapon rack
      const rx = cx + 150; rect(c, rx, 30, 24, 2, '#3a2010'); rect(c, rx, 60, 24, 2, '#3a2010'); for (let i = 0; i < 4; i++) rect(c, rx + 3 + i * 6, 22, 2, 64, '#c89a5a');
    },
    init(W) { this.J = makeJudges(true); this.crowd = makeCrowd(['#f0f0ea', '#f0f0ea', '#2a2a40'], Math.ceil(W / 46) + 1, 'back', 29); this.motes = []; for (let i = 0; i < 40; i++) this.motes.push({ x: Math.random() * W, y: 10 + Math.random() * 140, v: Math.random() * 0.1 + 0.03 }); },
    back(c, m, t, W, noJ) {
      c.fillStyle = 'rgba(255,200,150,0.07)';
      for (let i = 0; i < 3; i++) { const x0 = Rn().cx - 170 + i * 120; poly(c, [[x0, 14], [x0 + 50, 14], [x0 + 130, 200], [x0 + 70, 200]], 'rgba(255,200,150,0.06)'); }
      c.fillStyle = 'rgba(255,230,190,0.7)';
      for (const p of this.motes) { p.y -= p.v; p.x += Math.sin(t * 0.01 + p.y) * 0.1; if (p.y < 4) p.y = 150; if (((t >> 2) + p.x) % 7 > 1) c.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
      if (!noJ) drawJudges(c, this.J, m, 96);
    },
    front(c, m, t, W, ex, part) { drawCrowd(c, this.crowd, 20, 186, 46, ex, t, false); }
  };

  // 7. Final tournament arena
  A.final = {
    hd: { hz: 92, jy: 98, refl: 0.26, rim: '#ffe2a0', amb: '#3a0810', ambK: 0.1, haze: 'rgba(20,4,10,0.25)', grade: ['rgba(255,180,80,0.3)', 'rgba(140,0,30,0.4)'], vig: 0.62, sil: 'rgba(6,2,4,0.62)', light: { dx: 0 }, weather: 'gold', spots: 2, dark: 0.16, rims: [{ dx: 0, dy: -1, c: '255,236,200', a: 0.26 }], smoke: { c: '230,200,150', a: 0.07 }, lights: [{ x: 0, y: 15, r: 64, c: '255,210,120', a: 0.32, fl: 0.45 }, { pool: 1, x: 0, y: 156, r: 180, c: '255,230,180', a: 0.24 }] },
    music: 'final', amb: 'crowd', mat: '#a01820',
    build(c, W, hi) {
      const cx = W / 2;
      vgrad(c, 0, 0, W, 92, hi ? ['#0a0410', '#1c0a14', '#2a0e18'] : ['#1c0a14', '#1c0a14'], !hi);
      // tiers of tiny crowd
      let s = 77; const r = () => { s = (s * 16807) % 2147483647; return (s % 1000) / 1000; };
      const pc = ['#e8b088', '#d89c70', '#f0c4a0', '#c08458'], cl = ['#3a3a5a', '#6a1a1a', '#1a3a5a', '#4a4a4a', '#f0f0ea', '#2a5a3a'];
      for (let row = 0; row < 7; row++) { const y = 30 + row * 8; rect(c, 0, y + 5, W, 3, '#14080c'); for (let x = (row % 2) * 3; x < W; x += 6) { rect(c, x, y + 3, 4, 3, cl[Math.floor(r() * cl.length)]); rect(c, x + 1, y, 2, 3, pc[Math.floor(r() * pc.length)]); rect(c, x + 1, y, 2, 1, '#1a1010'); } }
      // emblem
      rect(c, cx - 40, 2, 80, 26, '#14080a'); circ(c, cx, 15, 12, '#d8a830'); circ(c, cx, 15, 10, '#8a1418');
      if (!kanji(c, '龍', cx, 5, 17, '#f0c848')) mon(c, cx, 15, 7, '#f0c848', '#8a1418');
      for (const bx of [cx - 36, cx + 22]) rect(c, bx, 4, 14, 22, '#a01820');
      // floor
      vgrad(c, 0, 88, W, 128, hi ? ['#08060a', '#141018', '#1a141e'] : ['#141018', '#141018'], !hi);
      // mat
      poly(c, [[cx - 200, 214], [cx + 200, 214], [cx + 170, 92], [cx - 170, 92]], '#d8a830');
      poly(c, [[cx - 194, 212], [cx + 194, 212], [cx + 166, 94], [cx - 166, 94]], hi ? '#a01820' : '#b01c22');
      if (hi) { for (let y = 100; y < 212; y += 14) rect(c, cx - 160 - (y - 94) * 0.24, y, 320 + (y - 94) * 0.48, 1, '#8a141a'); }
      rect(c, cx - 43, GROUND + 3, 3, 1, '#ffffff'); rect(c, cx + 41, GROUND + 3, 3, 1, '#ffffff');
    },
    init(W) { this.J = makeJudges(true); this.crowd = makeCrowd(['#20202c', '#2a2a3a', '#14141c', '#f0f0ea'], Math.ceil(W / 28) + 2, 'back', 81); },
    back(c, m, t, W, noJ) {
      // camera flashes & spotlights
      for (let i = 0; i < 2; i++) if (Math.random() < 0.06 + (this.ex || 0) * 0.2) { const x = Math.floor(Math.random() * W), y = 28 + Math.floor(Math.random() * 54); rect(c, x - 1, y, 3, 1, '#ffffff'); rect(c, x, y - 1, 1, 3, '#ffffff'); }
      for (let i = 0; i < 2; i++) { const x = Rn().cx + Math.sin(t * 0.012 + i * 2) * 120; poly(c, [[x - 6 + (i ? 60 : -60), 0], [x + 6 + (i ? 60 : -60), 0], [x + 30, 160], [x - 30, 160]], 'rgba(255,240,200,0.05)'); }
      if (!noJ) drawJudges(c, this.J, m, 98);
    },
    front(c, m, t, W, ex, part) { this.ex = ex; drawCrowd(c, this.crowd, -2, 182, 28, ex, t, false); }
  };

  const ORDER = ['dojo', 'garden', 'temple', 'hk', 'pit', 'dawn', 'final'];

  /* ---------- runtime ---------- */
  const cache = {};
  let cur = null, curId = null, excite = 0;
  function use(id, W, hi) {
    const key = id + '|' + W + '|' + (hi ? 1 : 0);
    const def = A[id] || A.dojo;
    if (!cache[key]) {
      for (const k in cache) if (k.startsWith(id + '|')) delete cache[k];
      const cv = document.createElement('canvas'); cv.width = W; cv.height = 216;
      const c = cv.getContext('2d', { willReadFrequently: true }); c.imageSmoothingEnabled = false; def.build(c, W, hi);
      const gpu = document.createElement('canvas'); gpu.width = W; gpu.height = 216; gpu.getContext('2d').drawImage(cv, 0, 0); cache[key] = gpu;
    }
    if (curId !== id || def._W !== W) { def.init(W); def._W = W; }
    cur = def; curId = id; cur.layer = cache[key];
    return def;
  }
  function drawBack(c, m, t, W) { if (!cur) return; c.drawImage(cur.layer, 0, 0); cur.back(c, m, t, W); }
  function drawFront(c, m, t, W) { if (!cur) return; excite *= 0.985; cur.front(c, m, t, W, excite); }
  function cheer(v) { excite = Math.min(1, excite + v); }
  function judges(c, m) { if (cur && cur.J) drawJudges(c, cur.J, m, (cur.hd && cur.hd.jy) || 96); }

  K.Arenas = { A, ORDER, use, drawBack, drawFront, cheer, judges, excite: () => (excite *= 0.985, excite), GROUND, helpers: { rect, vgrad, poly, circ, mon, lantern, kanji, speckle, mountains } };
})(window.K88 = window.K88 || {});
