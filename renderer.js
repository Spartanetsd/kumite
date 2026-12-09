/* KUMITE '88 — renderer.js : low-res buffer, CRT presentation, pixel text, HUD, effects */
'use strict';
(function (K) {
  const H = 216;
  const R = { W: 432, H, cx: 216, ground: 156, classic: false, crt: true, glow: true, t: 0, hd: true, renderScale: 1, dpr: 1 };

  /* ---------- 5x7 arcade font (Latin caps & digits) ---------- */
  const G = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
    E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
    4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
    '.': [0, 0, 0, 0, 0, 12, 12], ',': [0, 0, 0, 0, 12, 4, 8], '!': [4, 4, 4, 4, 4, 0, 4], '?': [14, 17, 1, 2, 4, 0, 4],
    ':': [0, 12, 12, 0, 12, 12, 0], '-': [0, 0, 0, 31, 0, 0, 0], "'": [12, 4, 8, 0, 0, 0, 0], '’': [12, 4, 8, 0, 0, 0, 0],
    '"': [10, 10, 0, 0, 0, 0, 0], '/': [1, 1, 2, 4, 8, 16, 16], '%': [24, 25, 2, 4, 8, 19, 3], '+': [0, 4, 4, 31, 4, 4, 0],
    '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8], '#': [10, 10, 31, 10, 31, 10, 10], '>': [8, 4, 2, 1, 2, 4, 8],
    '<': [2, 4, 8, 16, 8, 4, 2], '=': [0, 0, 31, 0, 31, 0, 0], '*': [0, 21, 14, 31, 14, 21, 0], '×': [0, 17, 10, 4, 10, 17, 0], ' ': [0, 0, 0, 0, 0, 0, 0],
    '©': [14, 17, 23, 25, 23, 17, 14], '▶': [16, 24, 28, 30, 28, 24, 16]
  };
  const glyphCache = new Map();
  function glyphs(color) {
    let g = glyphCache.get(color); if (g) return g;
    const cv = document.createElement('canvas'), keys = Object.keys(G); cv.width = keys.length * 6; cv.height = 7;
    const c = cv.getContext('2d'); c.fillStyle = color; const idx = {};
    keys.forEach((k, i) => { idx[k] = i; G[k].forEach((row, y) => { for (let x = 0; x < 5; x++) if (row & (16 >> x)) c.fillRect(i * 6 + x, y, 1, 1); }); });
    g = { cv, idx }; glyphCache.set(color, g); return g;
  }
  function bitmapOK(s) { for (const ch of s.toUpperCase()) if (!(ch in G)) return false; return true; }

  /* ---------- crisp system-font text (Cyrillic, kanji) via alpha threshold ---------- */
  const tcache = new Map(); let tcv = null;
  const SANS = '"Helvetica Neue", Helvetica, Arial, "Noto Sans", sans-serif';
  const BRUSH = '"Hiragino Mincho ProN", "Yu Mincho", "MS Mincho", "Noto Serif CJK JP", "Noto Sans CJK JP", serif';
  function sysText(str, size, color, brush) {
    const key = str + '|' + size + '|' + color + '|' + (brush ? 1 : 0);
    let e = tcache.get(key); if (e) return e;
    if (!tcv) { tcv = document.createElement('canvas'); }
    const font = (brush ? '' : 'bold ') + size + 'px ' + (brush ? BRUSH : SANS);
    const c0 = tcv.getContext('2d'); c0.font = font;
    const w = Math.ceil(c0.measureText(str).width) + 4, h = Math.ceil(size * 1.35) + 2;
    tcv.width = Math.max(1, w); tcv.height = h;
    const c = tcv.getContext('2d'); c.font = font; c.textBaseline = 'top'; c.fillStyle = '#fff'; c.fillText(str, 2, 1);
    const img = c.getImageData(0, 0, w, h), d = img.data, col = K.Sprites.hex(color);
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 105) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; } else d[i + 3] = 0; }
    const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').putImageData(img, 0, 0);
    e = { cv: out, w, h }; if (tcache.size > 400) tcache.clear(); tcache.set(key, e); return e;
  }
  const glyphOk = {};
  function hasGlyph(ch) {
    if (ch in glyphOk) return glyphOk[ch];
    const a = sysText(ch, 16, '#ffffff', true), b = sysText('￿', 16, '#ffffff', true);
    let same = a.w === b.w;
    if (same) { const da = a.cv.getContext('2d').getImageData(0, 0, a.w, a.h).data, db = b.cv.getContext('2d').getImageData(0, 0, b.w, b.h).data; for (let i = 3; i < da.length; i += 4) if (da[i] !== db[i]) { same = false; break; } }
    let empty = true; { const da = a.cv.getContext('2d').getImageData(0, 0, a.w, a.h).data; for (let i = 3; i < da.length; i += 4) if (da[i]) { empty = false; break; } }
    return (glyphOk[ch] = !same && !empty);
  }
  function kanjiOK(s) { for (const ch of s) if (!hasGlyph(ch)) return false; return true; }

  // text(ctx, str, x, y, {s:scale|size, c:color, a:'l'|'c'|'r', sh:shadow color, brush})
  function text(ctx, str, x, y, o) {
    o = o || {}; str = String(str);
    const color = o.c || '#ffffff', align = o.a || 'l';
    if (!o.sys && !o.brush && bitmapOK(str)) {
      const s = o.s || 1, g = glyphs(color), up = str.toUpperCase(), w = up.length * 6 * s - s;
      let px = Math.round(align === 'c' ? x - w / 2 : align === 'r' ? x - w : x); y = Math.round(y);
      if (o.sh) text(ctx, str, x + s, y + s, Object.assign({}, o, { c: o.sh, sh: null }));
      for (const ch of up) { const i = g.idx[ch]; if (i !== undefined) ctx.drawImage(g.cv, i * 6, 0, 5, 7, px, y, 5 * s, 7 * s); px += 6 * s; }
      return w;
    }
    const size = o.size || Math.round((o.s || 1) * 9), e = sysText(str, size, color, o.brush);
    const px = Math.round(align === 'c' ? x - e.w / 2 : align === 'r' ? x - e.w : x);
    if (o.sh) { const s2 = sysText(str, size, o.sh, o.brush); ctx.drawImage(s2.cv, px + 1, Math.round(y) - 1 + 1); }
    ctx.drawImage(e.cv, px, Math.round(y) - 1);
    return e.w;
  }
  function textW(str, o) { o = o || {}; if (!o.sys && !o.brush && bitmapOK(str)) return str.length * 6 * (o.s || 1) - (o.s || 1); return sysText(str, o.size || Math.round((o.s || 1) * 9), '#fff', o.brush).w; }

  /* ---------- canvas setup ---------- */
  let screen, sctx, buf, bctx, bloom, blctx;
  function init(cv) {
    screen = cv; sctx = cv.getContext('2d', { alpha: false }); R.sctx = sctx;
    buf = document.createElement('canvas'); bctx = buf.getContext('2d');
    bloom = document.createElement('canvas'); blctx = bloom.getContext('2d');
    R.ctx = bctx; R.buf = buf; R.sctx = sctx;
    resize();
  }
  function resize(box) {
    const vw = box ? box.w : window.innerWidth, vh = box ? box.h : window.innerHeight;
    const asp = vw / Math.max(1, vh);
    const W = Math.max(384, Math.min(480, Math.round(H * asp / 2) * 2));
    R.W = W; R.cx = W / 2;
    buf.width = W; buf.height = H; bctx.imageSmoothingEnabled = false;
    bloom.width = Math.ceil(W / 4); bloom.height = Math.ceil(H / 4);
    let cw = vw, ch = vw * H / W; if (ch > vh) { ch = vh; cw = vh * W / H; }
    const dpr = Math.min(window.devicePixelRatio || 1, R.hd ? (R.dprCap || 2) : 2) * (R.hd ? R.renderScale : 1); R.dpr = dpr;
    screen.width = Math.round(cw * dpr); screen.height = Math.round(ch * dpr);
    screen.style.width = Math.round(cw) + 'px'; screen.style.height = Math.round(ch) + 'px';
    R.cssW = cw; R.cssH = ch; R.scale = ch / H;
    const sl = document.getElementById('scan');
    if (sl) sl.style.backgroundSize = '100% ' + Math.max(2, ch / H).toFixed(3) + 'px';
    R.dirty = true;
  }
  function present(fx) {
    const sw = screen.width, sh = screen.height;
    sctx.imageSmoothingEnabled = false;
    let sx = 0, sy = 0, sW = R.W, sH = H;
    if (fx && fx.zoom) { const z = fx.zoom; sW = R.W / z.k; sH = H / z.k; sx = Math.max(0, Math.min(R.W - sW, z.x - sW / 2)); sy = Math.max(0, Math.min(H - sH, z.y - sH / 2)); }
    let ox = 0, oy = 0;
    if (fx && fx.shake && !R.classic) { ox = (Math.random() * 2 - 1) * fx.shake * 0.4 * sw / R.W; oy = (Math.random() * 2 - 1) * fx.shake * 0.3 * sh / H; }
    if (ox || oy) { sctx.fillStyle = '#000'; sctx.fillRect(0, 0, sw, sh); }
    sctx.drawImage(buf, sx, sy, sW, sH, ox, oy, sw, sh);
    if (R.glow) {
      blctx.imageSmoothingEnabled = true; blctx.clearRect(0, 0, bloom.width, bloom.height);
      blctx.drawImage(buf, sx, sy, sW, sH, 0, 0, bloom.width, bloom.height);
      sctx.save(); sctx.imageSmoothingEnabled = true; sctx.globalCompositeOperation = 'lighter'; sctx.globalAlpha = R.classic ? 0.22 : 0.3;
      sctx.drawImage(bloom, 0, 0, bloom.width, bloom.height, ox, oy, sw, sh); sctx.restore();
    }
    if (fx && fx.flash) { sctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.8, fx.flash / 6) + ')'; sctx.fillRect(0, 0, sw, sh); }
  }

  /* ---------- particles ---------- */
  const parts = [];
  function burst(x, y, kind, n) {
    const P = (vx, vy, life, c, sz, g) => parts.push({ x, y, vx, vy, life, max: life, c, sz: sz || 1, g: g || 0 });
    if (R.classic) n = Math.ceil((n || 8) * 0.5);
    if (kind === 'hit' || kind === 'heavy') {
      const c = kind === 'heavy' ? '#fff6a0' : '#ffffff';
      for (let i = 0; i < (n || 10); i++) { const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * (kind === 'heavy' ? 3 : 2); P(Math.cos(a) * s, Math.sin(a) * s, 8 + Math.random() * 8, i % 3 ? c : '#ff8040'); }
      parts.push({ x, y, ring: 1, life: 8, max: 8, c: '#ffffff', r: kind === 'heavy' ? 9 : 6 });
    } else if (kind === 'block') {
      for (let i = 0; i < (n || 6); i++) { const a = Math.random() * Math.PI * 2, s = 0.8 + Math.random() * 1.5; P(Math.cos(a) * s, Math.sin(a) * s, 6 + Math.random() * 6, '#9ad0ff'); }
    } else if (kind === 'parry') {
      parts.push({ x, y, ring: 1, life: 14, max: 14, c: '#a0e8ff', r: 14 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P(Math.cos(a) * 2.5, Math.sin(a) * 2.5, 12, '#ffffff'); }
    } else if (kind === 'dust') {
      for (let i = 0; i < (n || 8); i++) P((Math.random() - 0.5) * 1.6, -Math.random() * 0.8, 14 + Math.random() * 10, '#c8c8d8', 2, -0.01);
    } else if (kind === 'shards') {
      for (let i = 0; i < 14; i++) P((Math.random() - 0.5) * 4, -Math.random() * 3, 26 + Math.random() * 16, i % 2 ? '#c86a32' : '#e8c070', 2, 0.18);
    } else if (kind === 'sweat') {
      for (let i = 0; i < 5; i++) P((Math.random() - 0.5) * 2, -1 - Math.random() * 1.5, 18, '#bfe8ff', 1, 0.12);
    } else if (kind === 'confetti') {
      const cols = ['#ff4040', '#ffd040', '#40c0ff', '#ffffff', '#40ff80'];
      for (let i = 0; i < (n || 30); i++) P((Math.random() - 0.5) * 2, Math.random() * 1, 120 + Math.random() * 80, cols[i % 5], 2, 0.02);
    }
  }
  function drawParts(ctx, dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (dt) { p.life -= dt; if (!p.ring) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; } }
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.fillStyle = p.c;
      if (p.ring) {
        const r = p.r * (1 - p.life / p.max) + 2;
        for (let a = 0; a < 16; a++) { const an = a / 16 * Math.PI * 2; ctx.fillRect(Math.round(p.x + Math.cos(an) * r), Math.round(p.y + Math.sin(an) * r), 1, 1); }
      } else ctx.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
    }
  }

  /* ---------- fighters ---------- */
  function shadow(ctx, x, w, h) {
    const k = Math.max(0.4, 1 - h / 60), rw = Math.round(w * k), y = R.ground + 1;
    ctx.fillStyle = 'rgba(0,0,20,0.32)';
    for (let i = -2; i <= 2; i++) { const ww = Math.round(rw * Math.sqrt(1 - (i / 2.6) * (i / 2.6))); ctx.fillRect(Math.round(x - ww), y + i, ww * 2, 1); }
  }
  function drawFighter(ctx, f, classic) {
    const p = f.pose(classic), fx = f.fx ? f.fx() : null;
    let gx = R.cx + f.x, gy = R.ground - f.h;
    if (fx) { gx += Math.round(fx.ox); gy += Math.round(fx.oy); }
    // low-res buffer: whole pixels only, so a tumble turns in exact quarter turns
    const qr = fx && fx.rot ? Math.round(fx.rot / (Math.PI / 2)) * (Math.PI / 2) : 0;
    if (qr) { ctx.save(); ctx.translate(Math.round(gx), Math.round(gy + fx.py)); ctx.rotate(qr); ctx.translate(-Math.round(gx), -Math.round(gy + fx.py)); }
    f.set.draw(ctx, p.rk, p.rp, gx, gy, f.face);
    if (f.flash > 3 && !classic) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; f.set.draw(ctx, p.rk, p.rp, gx, gy, f.face); ctx.restore(); }
    if (qr) ctx.restore();
  }
  function drawBoxes(ctx, f) {
    const tr = q => [R.cx + q[0], R.ground + q[1]];
    const sk = f.skel(f.pose(true).sim);
    const cap = (c, col) => {
      const a = tr(c.a), b = tr(c.b); ctx.fillStyle = col;
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
      for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; for (let k = 0; k < 8; k++) { const an = k / 8 * Math.PI * 2; ctx.fillRect(Math.round(x + Math.cos(an) * c.r), Math.round(y + Math.sin(an) * c.r), 1, 1); } }
    };
    for (const c of f.hurt(sk)) cap(c, 'rgba(80,255,120,0.8)');
    if (f.state === 'attack' && f.mt >= f.move.aStart && f.mt < f.move.aEnd) cap(f.strike(sk), 'rgba(255,60,60,0.95)');
    ctx.fillStyle = 'rgba(255,255,0,0.6)'; ctx.fillRect(Math.round(R.cx + f.x - f.hw), R.ground + 3, Math.round(f.hw * 2), 1);
  }

  /* ---------- HUD ---------- */
  const PT_FULL = '#ffffff', GOLD = '#ffd040', RED = '#ff3a2a';
  function pointMarks(ctx, x, y, pts, dir, color) {
    for (let i = 0; i < 2; i++) {
      const cx = x + dir * i * 11, v = Math.max(0, Math.min(1, pts - i));
      ctx.fillStyle = '#101028'; ctx.fillRect(cx - 4, y - 4, 9, 9);
      ctx.fillStyle = '#3a3a60'; ctx.fillRect(cx - 3, y - 3, 7, 7);
      if (v > 0) { ctx.fillStyle = color; ctx.fillRect(cx - 3, y - 3, v >= 1 ? 7 : 4, 7); if (v < 1) { ctx.fillStyle = '#ffffff'; ctx.fillRect(cx, y - 3, 1, 7); } }
    }
  }
  function bar(ctx, x, y, w, h, v, col, back, dir) {
    ctx.fillStyle = '#05050f'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
    const ww = Math.round(w * Math.max(0, Math.min(1, v)));
    ctx.fillStyle = col; if (dir < 0) ctx.fillRect(x + w - ww, y, ww, h); else ctx.fillRect(x, y, ww, h);
    if (h > 3) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; if (dir < 0) ctx.fillRect(x + w - ww, y, ww, 1); else ctx.fillRect(x, y, ww, 1); }
  }
  function hud(ctx, m, info) {
    const W = R.W, cx = R.cx, fs = m.f;
    // timer
    if (m.rules.timer) {
      ctx.fillStyle = 'rgba(0,0,24,0.6)'; ctx.fillRect(Math.round(cx - 15), 1, 30, 28);
      text(ctx, 'TIME', cx, 3, { a: 'c', c: RED, sh: '#200000' });
      const tv = String(Math.max(0, m.time)).padStart(2, '0');
      text(ctx, tv, cx, 12, { a: 'c', s: 2, c: m.time <= 5 && (R.t >> 4) % 2 ? RED : '#ffffff', sh: '#000020' });
    }
    if (m.kind === 'bonus') return hudBonus(ctx, m, info);
    const nm = i => (info && info.names && info.names[i]) || fs[i].def.name;
    const tagCol = ['#ffffff', '#ff5a4a'];
    if (m.rules.health) {
      const bw = Math.round(cx - 30);
      for (let i = 0; i < 2; i++) {
        const f = fs[i], x = i === 0 ? 8 : cx + 22, dir = i === 0 ? -1 : 1;
        const hv = f.hp / f.hpMax, col = hv > 0.5 ? '#f0d840' : hv > 0.25 ? '#f08a20' : '#ff3020';
        f.hpShow = f.hpShow === undefined ? hv : f.hpShow + (hv - f.hpShow) * 0.06;
        bar(ctx, x, 13, bw, 6, f.hpShow, '#c01818', '#300810', dir);
        bar(ctx, x, 13, bw, 6, hv, col, 'rgba(0,0,0,0)', dir);
        bar(ctx, x, 22, bw, 2, f.st / f.stMax, f.tired() ? ((R.t >> 3) % 2 ? '#ff6040' : '#803020') : '#40c8ff', '#0a1a30', dir);
        text(ctx, nm(i), i === 0 ? x : x + bw, 3, { a: i === 0 ? 'l' : 'r', c: tagCol[i], sh: '#000020' });
      }
    } else if (m.kind === 'sport') {
      for (let i = 0; i < 2; i++) {
        const x = i === 0 ? 8 : W - 8;
        text(ctx, nm(i), x, 3, { a: i === 0 ? 'l' : 'r', c: tagCol[i], sh: '#000020' });
        pointMarks(ctx, i === 0 ? x + 4 : x - 4, 17, m.points[i], i === 0 ? 1 : -1, i === 0 ? PT_FULL : '#ff4a3a');
      }
      if (info && info.score !== undefined) {
        text(ctx, 'SCORE ' + String(info.score).padStart(6, '0'), 8, 27, { c: GOLD, sh: '#201000' });
        text(ctx, 'HI ' + String(info.hi).padStart(6, '0'), W - 8, 27, { a: 'r', c: '#40e0ff', sh: '#001020' });
      }
    } else if (info && info.names) {
      text(ctx, nm(0), 8, 3, { c: tagCol[0], sh: '#000020' });
      if (fs[1]) text(ctx, nm(1), W - 8, 3, { a: 'r', c: tagCol[1], sh: '#000020' });
    }
    // combos
    for (const f of fs) if (f.combo >= 2 && f.state === 'attack' && m.rules.health) {
      const x = f.order === 0 ? 10 : W - 10;
      text(ctx, f.combo + ' HIT', x, 34, { a: f.order === 0 ? 'l' : 'r', s: 2, c: GOLD, sh: '#401000' });
    }
  }
  function hudBonus(ctx, m, info) {
    const B = m.bonus;
    text(ctx, 'BONUS', 8, 3, { c: GOLD, sh: '#201000' });
    text(ctx, (info && info.bonusLabel) || '', 8, 12, { size: 9, c: '#ffffff', sh: '#000' });
    text(ctx, B.broken + '/' + B.total, R.W - 8, 3, { a: 'r', s: 2, c: '#ffffff', sh: '#000' });
  }

  /* ---------- big calls (judge / announcer) ---------- */
  const CALLS = {
    hajime: { k: '始め', r: 'HAJIME!' }, yame: { k: '止め', r: 'YAME!' }, ippon: { k: '一本', r: 'IPPON!' }, wasaari: { k: '技あり', r: null },
    shobu: { k: '勝負あり', r: 'SHOBU ARI' }, rei: { k: '礼', r: 'REI' }, hantei: { k: '判定', r: 'HANTEI' }, aiuchi: { k: '相打ち', r: 'AIUCHI' },
    time: { k: null, r: 'TIME' }, encho: { k: '延長', r: 'ENCHO-SEN' }, ko: { k: null, r: 'K.O.' }, perfect: { k: null, r: 'PERFECT!' }, bonus: { k: null, r: 'BONUS STAGE' }
  };
  function banner(ctx, b, sub) {
    if (!b) return;
    const c = CALLS[b.word]; if (!c) return;
    const t = b.t, cy = 74;
    const pop = t < 6 ? (t / 6) : 1;
    if (t > 70 && (t >> 1) % 2) return;
    const col = b.side === 1 ? '#ff4a3a' : b.side === 0 ? '#ffffff' : '#ffe060';
    let y = cy;
    if (c.k && kanjiOK(c.k)) {
      const sz = Math.round(30 * (0.6 + 0.4 * pop));
      text(ctx, c.k, R.cx, y - sz / 2 - 8, { a: 'c', size: sz, brush: true, c: col, sh: '#08081a' });
      y += 14;
    }
    const line = c.r || sub;
    if (line) text(ctx, line, R.cx, y, { a: 'c', s: c.k ? 2 : 3, c: col, sh: '#08081a', sys: !bitmapOK(line) });
    if (sub && c.r && sub !== c.r) text(ctx, sub, R.cx, y + (c.k ? 17 : 24), { a: 'c', size: 9, c: '#d0d0ff', sh: '#000' });
  }

  K.Render = Object.assign(R, { init, resize, present, text, textW, sysText, bitmapOK, kanjiOK, hasGlyph, burst, drawParts, parts, shadow, drawFighter, drawBoxes, hud, banner, bar, CALLS });
})(window.K88 = window.K88 || {});
