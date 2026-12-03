/* KUMITE '88 — stage.js : cinematic HD renderer ("pixel soul, cinematic light").
   Pixel-art world + 2x HD fighters, composed at screen resolution with a living camera,
   light, shadows, reflections, atmosphere, impact effects and a calm, precise HUD. */
'use strict';
(function (K) {
  const R = K.Render, SP = K.Sprites;
  const TAU = Math.PI * 2;
  const St = {
    cam: { x: 216, y: 108, z: 1 }, kick: 0, shakeA: 0, shakeT: 0, impact: 0, impactAt: null, letter: 0, desat: 0,
    fx: [], trails: [new Map(), new Map()], ghosts: [[], []], wx: [], q: 2, t: 0, lastArena: null
  };
  const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  const BRUSH = '"Hiragino Mincho ProN", "Yu Mincho", "MS Mincho", "Noto Serif CJK JP", serif';
  let wallDyn, wdc, mid, mdc, front, fc, half, hc, scr, scc, bl, blc, grain = [];

  function cnv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }
  function ensure(W, sw, sh) {
    if (!wallDyn || wallDyn.width !== W) {
      wallDyn = cnv(W, 216); wdc = wallDyn.getContext('2d'); mid = cnv(W, 216); mdc = mid.getContext('2d'); front = cnv(W, 216); fc = front.getContext('2d');
      half = cnv(Math.ceil(W / 2), 108); hc = half.getContext('2d');
      for (const c of [wdc, mdc, fc]) c.imageSmoothingEnabled = false;
    }
    if (!scr) { scr = cnv(160, 160); scc = scr.getContext('2d'); }
    const bw = Math.ceil(sw / 6), bh = Math.ceil(sh / 6);
    if (!bl || bl.width !== bw || bl.height !== bh) { bl = cnv(bw, bh); blc = bl.getContext('2d'); }
    if (!grain.length) for (let g = 0; g < 4; g++) {
      const c = cnv(128, 128), x = c.getContext('2d'), img = x.createImageData(128, 128), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 40; }
      x.putImageData(img, 0, 0); grain.push(c);
    }
  }
  const rgba = (c, a) => 'rgba(' + c + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

  /* ---------------- camera ---------------- */
  St.reset = function () { St.cam = { x: R.W / 2, y: 108, z: 1 }; St.fx.length = 0; St.trails = [new Map(), new Map()]; St.ghosts = [[], []]; St.impact = 0; St.letter = 0; St.desat = 0; St.kick = 0; St.shakeA = 0; St.wx.length = 0; };
  St.tick = function (m) {
    St.t++;
    if (St.impact > 0) St.impact--;
    St.kick *= 0.86; if (St.shakeA > 0.05) St.shakeA *= 0.88; else St.shakeA = 0;
    const W = R.W, cam = St.cam;
    let tx = W / 2, tz = 1, ty = 108;
    const fs = m ? m.f.filter(Boolean) : [];
    if (fs.length === 2) {
      const a = fs[0].x, b = fs[1].x, dist = Math.abs(b - a);
      tx = W / 2 + (a + b) / 2;
      tz = 1 + Math.max(0, Math.min(0.24, (150 - dist) / 380));
      if (m.state === 'intro' || m.state === 'bow') tz = Math.max(tz, 1.12);
    } else if (fs.length === 1) { tx = W / 2 + fs[0].x * 0.6; tz = 1.08; }
    const slow = m && m.zoom && m.zoom.t < 95;
    if (slow) { tx = W / 2 + m.zoom.x; tz = 1.5; ty = R.ground + m.zoom.y; }
    if (m && m.shake) St.shakeA = Math.max(St.shakeA, m.shake * 0.45);
    St.letter += ((slow || (m && (m.state === 'over'))) ? 1 - St.letter : -St.letter) * 0.08;
    St.desat += ((slow && m.zoom.t < 70) ? 1 - St.desat : -St.desat) * 0.1;
    const k = slow ? 0.12 : 0.07;
    cam.z += (tz - cam.z) * k; cam.x += (tx - cam.x) * k * 1.2;
    if (tz > 1.01) cam.y += ((R.ground - 50) - cam.y) * k; else cam.y += (ty - cam.y) * k;
    if (slow) cam.y += (ty - 10 - cam.y) * k;
  };
  function view() {
    const W = R.W, c = St.cam, z = Math.max(1, c.z + St.kick * 0.06);
    const hw = W / 2 / z, hh = 108 / z;
    const x = Math.max(hw, Math.min(W - hw, c.x)), y = Math.max(hh, Math.min(216 - hh, c.y));
    const sh = St.shakeA ? Math.sin(St.t * 1.9) * St.shakeA : 0, sv = St.shakeA ? Math.cos(St.t * 2.3) * St.shakeA * 0.6 : 0;
    return { x, y, z, sx: sh, sy: sv };
  }

  /* ---------------- effects (world coordinates) ---------------- */
  St.burst = function (x, y, kind, n) {
    const P = o => St.fx.push(Object.assign({ x, y, t: 0 }, o));
    const q = St.q;
    if (kind === 'hit' || kind === 'heavy') {
      const big = kind === 'heavy';
      P({ k: 'flash', life: big ? 10 : 7, r: big ? 26 : 16, c: big ? '255,230,160' : '255,255,255' });
      P({ k: 'ring', life: big ? 16 : 11, r: big ? 30 : 18, c: '255,255,255', w: big ? 2.2 : 1.4 });
      if (big) P({ k: 'ring', life: 22, r: 44, c: '255,170,80', w: 1.2, d: 3 });
      const nn = (big ? 14 : 9) * (q > 0 ? 1 : 0.6);
      for (let i = 0; i < nn; i++) { const a = Math.random() * TAU, s = (big ? 3.6 : 2.6) * (0.5 + Math.random()); P({ k: 'spark', life: 9 + Math.random() * 8, vx: Math.cos(a) * s, vy: Math.sin(a) * s, len: big ? 9 : 6, c: i % 3 ? '255,250,230' : '255,150,60' }); }
      if (big) St.kick = Math.min(1.5, St.kick + 1);
    } else if (kind === 'block') {
      P({ k: 'arc', life: 12, r: 14, c: '120,200,255' });
      for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, s = 1.5 + Math.random() * 2; P({ k: 'spark', life: 8 + Math.random() * 5, vx: Math.cos(a) * s, vy: Math.sin(a) * s, len: 4, c: '170,220,255' }); }
    } else if (kind === 'parry') {
      P({ k: 'ring', life: 18, r: 34, c: '160,240,255', w: 2 }); P({ k: 'star', life: 20, r: 18, c: '255,255,255' }); P({ k: 'flash', life: 8, r: 24, c: '170,240,255' });
    } else if (kind === 'dust') {
      for (let i = 0; i < (n || 6); i++) P({ k: 'puff', life: 26 + Math.random() * 16, vx: (Math.random() - 0.5) * 1.4, vy: -Math.random() * 0.5, r: 3 + Math.random() * 4, c: '200,196,190' });
    } else if (kind === 'quake') {
      P({ k: 'floor', life: 22, r: 50, c: '255,255,255' });
    } else if (kind === 'shards') {
      for (let i = 0; i < 12; i++) P({ k: 'shard', life: 40 + Math.random() * 20, vx: (Math.random() - 0.5) * 4, vy: -Math.random() * 3.4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.5, c: i % 2 ? '200,106,50' : '232,192,112' });
    } else if (kind === 'sweat') {
      for (let i = 0; i < 6; i++) P({ k: 'drop', life: 26, vx: (Math.random() - 0.5) * 2.2, vy: -1 - Math.random() * 1.6, c: '200,235,255' });
    } else if (kind === 'confetti') {
      const cols = ['255,70,70', '255,210,70', '80,190,255', '255,255,255', '90,255,140'];
      for (let i = 0; i < (n || 30); i++) St.fx.push({ k: 'conf', x: Math.random() * R.W, y: -6 - Math.random() * 30, t: 0, life: 260, vx: (Math.random() - 0.5) * 0.6, vy: 0.5 + Math.random() * 0.6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: cols[i % 5] });
    }
  };
  St.impactFrame = function (x, y) { if (St.q > 0) { St.impact = 4; St.impactAt = [x, y]; } };

  /* ---------------- drawing helpers ---------------- */
  function drawFX(c, V, s, sw, sh, X, Y) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (let i = St.fx.length - 1; i >= 0; i--) {
      const p = St.fx[i]; const k = p.t / p.life, a = 1 - k;
      if (p.vx !== undefined && p.k !== 'conf') { p.x += p.vx; p.y += p.vy; if (p.k === 'spark') { p.vx *= 0.88; p.vy *= 0.88; } else if (p.k === 'shard' || p.k === 'drop') p.vy += 0.16; else { p.vx *= 0.96; p.vy *= 0.96; } }
      const x = X(p.x), y = Y(p.y), u = s * V.z;
      switch (p.k) {
        case 'flash': { const r = p.r * u * (0.6 + k * 0.6), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(p.c, 0.9 * a)); g.addColorStop(1, rgba(p.c, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); break; }
        case 'ring': { if (p.d && p.t < p.d) break; const r = p.r * u * ease(k * 1.2); c.strokeStyle = rgba(p.c, a); c.lineWidth = p.w * u * a + 0.5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); break; }
        case 'spark': { c.strokeStyle = rgba(p.c, a); c.lineWidth = Math.max(1, 1.1 * u * a); c.beginPath(); c.moveTo(x, y); c.lineTo(x - p.vx * p.len * u * 0.35, y - p.vy * p.len * u * 0.35); c.stroke(); break; }
        case 'arc': { c.strokeStyle = rgba(p.c, a); c.lineWidth = 2 * u * a + 0.5; c.beginPath(); c.arc(x, y, p.r * u * (0.8 + k * 0.4), -1.1, 1.1); c.stroke(); c.beginPath(); c.arc(x, y, p.r * u * (0.8 + k * 0.4), Math.PI - 1.1, Math.PI + 1.1); c.stroke(); break; }
        case 'star': { c.save(); c.translate(x, y); c.rotate(k * 1.5); c.fillStyle = rgba(p.c, a); const r = p.r * u * (1 - k * 0.4); c.beginPath(); for (let j = 0; j < 8; j++) { const rr = j % 2 ? r * 0.12 : r; c.lineTo(Math.cos(j / 8 * TAU) * rr, Math.sin(j / 8 * TAU) * rr); } c.fill(); c.restore(); break; }
        case 'floor': { c.save(); c.translate(x, y); c.scale(1, 0.22); c.strokeStyle = rgba(p.c, 0.6 * a); c.lineWidth = 3 * u * a / 0.22; c.beginPath(); c.arc(0, 0, p.r * u * ease(k), 0, TAU); c.stroke(); c.restore(); break; }
        case 'puff': { c.globalCompositeOperation = 'source-over'; const r = p.r * u * (0.6 + k), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(p.c, 0.35 * a)); g.addColorStop(1, rgba(p.c, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = 'lighter'; break; }
        case 'shard': { c.globalCompositeOperation = 'source-over'; p.rot += p.vr; c.save(); c.translate(x, y); c.rotate(p.rot); c.fillStyle = rgba(p.c, a); c.fillRect(-1.2 * u, -0.8 * u, 2.4 * u, 1.6 * u); c.restore(); c.globalCompositeOperation = 'lighter'; break; }
        case 'drop': { c.fillStyle = rgba(p.c, 0.8 * a); c.beginPath(); c.arc(x, y, 0.7 * u, 0, TAU); c.fill(); break; }
        case 'conf': { c.globalCompositeOperation = 'source-over'; p.x += p.vx + Math.sin((St.t + i) * 0.05) * 0.3; p.y += p.vy; p.rot += p.vr; c.save(); c.translate(x, y); c.rotate(p.rot); c.scale(1, Math.cos(p.rot * 2)); c.fillStyle = rgba(p.c, Math.min(1, a * 3)); c.fillRect(-1.4 * u, -0.7 * u, 2.8 * u, 1.4 * u); c.restore(); c.globalCompositeOperation = 'lighter'; break; }
      }
      p.t++; if (p.t >= p.life || p.y > 230) St.fx.splice(i, 1);
    }
    c.restore();
  }
  function trailPoint(f, sk) {
    const mv = f.move; if (!mv) return null;
    const L = sk[mv.limb]; if (!L) return null;
    return mv.limb === 'na' || mv.limb === 'fa' ? L.fi : L.toe;
  }
  function updateTrail(f, i) {
    const tr = St.trails[i];
    if (f.state === 'attack' && f.move && f.mt >= f.move.aStart - 5 && f.mt < f.move.aEnd + 2) {
      const sk = f.skel(f.pose(true).sim), p = trailPoint(f, sk);
      if (p) { const key = f.moveSerial; if (!tr.has(key)) { tr.clear(); tr.set(key, { pts: [], move: f.move.id, heavy: f.move.pts >= 1 }); } const e = tr.get(key); e.pts.push([p[0], p[1], 0]); if (e.pts.length > 9) e.pts.shift(); e.age = 0; }
    }
    for (const [k, e] of tr) { e.age = (e.age || 0) + 1; for (const p of e.pts) p[2]++; if (e.age > 10) tr.delete(k); }
  }
  function drawTrails(c, X, Y, u) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const tr of St.trails) for (const [, e] of tr) {
      const pts = e.pts, n = pts.length; if (n < 2) continue;
      const fade = Math.max(0, 1 - e.age / 10);
      for (let pass = 0; pass < (e.heavy ? 2 : 1); pass++) {
        for (let i = 1; i < n; i++) {
          const k = i / (n - 1), a = k * fade * (pass ? 0.9 : 0.5);
          c.strokeStyle = pass ? rgba('255,255,255', a) : rgba(e.heavy ? '255,170,70' : '170,210,255', a);
          c.lineWidth = (pass ? 1.4 : 3.4) * u * k + 0.5;
          c.beginPath(); c.moveTo(X(pts[i - 1][0] + R.cx), Y(pts[i - 1][1] + R.ground)); c.lineTo(X(pts[i][0] + R.cx), Y(pts[i][1] + R.ground)); c.stroke();
        }
      }
    }
    c.restore();
  }

  /* ---------------- lights & atmosphere ---------------- */
  function lights(c, hd, X, Y, u, t) {
    if (!hd.lights) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const L of hd.lights) {
      let a = L.a, lx = R.cx + L.x;
      if (L.f) a *= 0.82 + 0.18 * Math.sin(t * 0.21 + L.x) * Math.sin(t * 0.07 + L.y) + (Math.random() < 0.006 ? -0.5 : 0);
      if (L.sw) lx += Math.sin(t * 0.03 + L.x) * 4;
      const x = X(lx), y = Y(L.y), r = L.r * u;
      c.save();
      if (L.pool) { c.translate(x, y); c.scale(1, 0.2); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(L.c, a)); g.addColorStop(1, rgba(L.c, 0)); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); }
      else { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(L.c, a)); g.addColorStop(0.4, rgba(L.c, a * 0.35)); g.addColorStop(1, rgba(L.c, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
      c.restore();
    }
    for (const ry of hd.rays || []) {
      const sh = 0.75 + 0.25 * Math.sin(t * 0.013 + ry.x);
      const x0 = X(R.cx + ry.x), x1 = X(R.cx + ry.x + ry.w), y0 = Y(0), y1 = Y(205), x2 = X(R.cx + ry.x + ry.skew + ry.w * 2.2), x3 = X(R.cx + ry.x + ry.skew);
      const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, rgba(ry.c, ry.a * sh)); g.addColorStop(1, rgba(ry.c, 0));
      c.fillStyle = g; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y0); c.lineTo(x2, y1); c.lineTo(x3, y1); c.closePath(); c.fill();
    }
    if (hd.spots) for (let i = 0; i < hd.spots; i++) {
      const sx = R.cx + Math.sin(t * 0.011 + i * 2.1) * 130, top = X(R.cx + (i ? 90 : -90)), y0 = Y(0), bx = X(sx), by = Y(160), w = 34 * u;
      const g = c.createLinearGradient(0, y0, 0, by); g.addColorStop(0, rgba('255,240,200', 0.16)); g.addColorStop(1, rgba('255,240,200', 0.02));
      c.fillStyle = g; c.beginPath(); c.moveTo(top - 4 * u, y0); c.lineTo(top + 4 * u, y0); c.lineTo(bx + w, by); c.lineTo(bx - w, by); c.closePath(); c.fill();
      c.save(); c.translate(bx, by); c.scale(1, 0.22); const pg = c.createRadialGradient(0, 0, 0, 0, 0, w * 1.3); pg.addColorStop(0, rgba('255,240,200', 0.18)); pg.addColorStop(1, rgba('255,240,200', 0)); c.fillStyle = pg; c.fillRect(-w * 1.3, -w * 1.3, w * 2.6, w * 2.6); c.restore();
    }
    c.restore();
  }
  function weather(c, hd, X, Y, u, t, sw, sh) {
    const w = hd.weather, P = St.wx, W = R.W;
    if (!w) return;
    c.save();
    if (w === 'rain') {
      while (P.length < (St.q > 1 ? 150 : 80)) P.push({ x: Math.random() * (W + 60), y: Math.random() * 216, v: 6 + Math.random() * 3, l: 5 + Math.random() * 5, z: 0.6 + Math.random() * 0.8 });
      c.lineCap = 'round';
      for (const d of P) {
        d.y += d.v * d.z; d.x -= 1.4 * d.z;
        if (d.y > 156 + (d.z - 0.6) * 60) { if (Math.random() < 0.3) St.fx.push({ k: 'ring', x: d.x, y: d.y, t: 0, life: 10, r: 3 * d.z, c: '170,190,255', w: 0.5 }); d.y = -10; d.x = Math.random() * (W + 60); }
        c.strokeStyle = rgba('180,200,255', 0.22 + d.z * 0.18); c.lineWidth = 0.35 * u * d.z + 0.4;
        c.beginPath(); c.moveTo(X(d.x), Y(d.y)); c.lineTo(X(d.x + 1.4 * d.l * 0.2), Y(d.y - d.l)); c.stroke();
      }
    } else if (w === 'leaves') {
      while (P.length < 16) P.push({ x: Math.random() * W, y: -10 - Math.random() * 200, ph: Math.random() * 6, s: 0.6 + Math.random() * 0.8, c: Math.random() < 0.5 ? '216,58,36' : '240,122,48' });
      for (const l of P) {
        l.y += 0.35 * l.s; l.x += 0.25 * l.s + Math.sin(t * 0.03 + l.ph) * 0.45; if (l.y > 216) { l.y = -8; l.x = Math.random() * W; }
        c.save(); c.translate(X(l.x), Y(l.y)); c.rotate(t * 0.04 + l.ph); c.scale(1, Math.cos(t * 0.05 + l.ph)); c.fillStyle = rgba(l.c, 0.95);
        c.beginPath(); c.ellipse(0, 0, 1.8 * u * l.s, 0.9 * u * l.s, 0, 0, TAU); c.fill(); c.restore();
      }
    } else if (w === 'motes' || w === 'gold') {
      while (P.length < 40) P.push({ x: Math.random() * W, y: 10 + Math.random() * 170, v: 0.03 + Math.random() * 0.08, ph: Math.random() * 6 });
      c.globalCompositeOperation = 'lighter';
      for (const p of P) {
        p.y -= p.v; p.x += Math.sin(t * 0.01 + p.ph) * 0.06; if (p.y < 4) p.y = 186;
        const a = 0.35 + 0.35 * Math.sin(t * 0.05 + p.ph); c.fillStyle = rgba(w === 'gold' ? '255,215,140' : '255,236,200', a);
        c.beginPath(); c.arc(X(p.x), Y(p.y), 0.45 * u, 0, TAU); c.fill();
      }
    } else if (w === 'mist' || w === 'smoke') {
      while (P.length < 6) P.push({ x: Math.random() * W, y: w === 'mist' ? 70 + Math.random() * 40 : 60 + Math.random() * 130, r: 50 + Math.random() * 60, v: (Math.random() < 0.5 ? -1 : 1) * (0.06 + Math.random() * 0.1) });
      const col = w === 'mist' ? '235,240,250' : '60,44,34';
      for (const p of P) {
        p.x += p.v; if (p.x < -80) p.x = W + 80; if (p.x > W + 80) p.x = -80;
        const x = X(p.x), y = Y(p.y), r = p.r * u, g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba(col, w === 'mist' ? 0.16 : 0.22)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    c.restore();
  }

  /* ---------------- fighters ---------------- */
  function silhouette(f, rk, rp, color) {
    const fr = f.set.frame(rk, rp), w = f.set.slot;
    if (scr.width !== w) { scr.width = scr.height = w; }
    scc.globalCompositeOperation = 'source-over'; scc.clearRect(0, 0, w, w);
    scc.drawImage(fr.cv, fr.x, fr.y, w, w, 0, 0, w, w);
    scc.globalCompositeOperation = 'source-in'; scc.fillStyle = color; scc.fillRect(0, 0, w, w);
    scc.globalCompositeOperation = 'source-over';
    return scr;
  }
  function drawFighterHD(c, f, i, hd, X, Y, u, t) {
    const p = f.pose(false), k = f.set.k, w = f.set.slot, S = u / k;
    const gx = X(R.cx + f.x), gyF = Y(R.ground), gy = Y(R.ground - f.h);
    const OXs = SP.OX * u, OYs = SP.OY * u;
    // contact shadow
    const hk = Math.max(0.35, 1 - f.h / 70), rw = (f.hw + 7) * u * hk;
    c.save(); c.translate(gx, gyF + 1.2 * u); c.scale(1, 0.24);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rw); g.addColorStop(0, 'rgba(0,0,8,0.55)'); g.addColorStop(1, 'rgba(0,0,8,0)'); c.fillStyle = g; c.fillRect(-rw, -rw, rw * 2, rw * 2); c.restore();
    if (St.q > 0) {
      // cast shadow on the floor, toward the back wall
      const sil = silhouette(f, p.rk, p.rp, 'rgb(0,0,10)');
      c.save(); c.globalAlpha = 0.26 * hk; c.translate(gx, gyF); c.transform(1, 0, (hd.light ? hd.light.dx : 0.3), 0.26, 0, 0);
      c.scale(f.face, -1); c.drawImage(sil, 0, 0, w, w, -OXs, -OYs - f.h * u * -1 * 0, w * S, w * S); c.restore();
      // reflection
      if (hd.refl && St.q > 1) {
        const fr = f.set.frame(p.rk, p.rp);
        scc.clearRect(0, 0, w, w); scc.save(); scc.translate(0, w); scc.scale(1, -1); scc.drawImage(fr.cv, fr.x, fr.y, w, w, 0, 0, w, w); scc.restore();
        scc.globalCompositeOperation = 'destination-in'; const fg = scc.createLinearGradient(0, w - SP.OY * k, 0, w - SP.OY * k + 60 * k); fg.addColorStop(0, 'rgba(0,0,0,1)'); fg.addColorStop(1, 'rgba(0,0,0,0)'); scc.fillStyle = fg; scc.fillRect(0, 0, w, w); scc.globalCompositeOperation = 'source-over';
        c.save(); c.globalAlpha = hd.refl * hk; c.translate(gx, gyF + f.h * u); c.scale(f.face, 1);
        const top = -(w - SP.OY * k) * S;
        if (hd.ripple) { const n = 14, sh = w / n; for (let j = 0; j < n; j++) c.drawImage(scr, 0, j * sh, w, sh, -OXs + Math.sin(t * 0.12 + j * 0.9) * 0.9 * u, top + j * sh * S, w * S, sh * S + 1); }
        else c.drawImage(scr, 0, 0, w, w, -OXs, top, w * S, w * S);
        c.restore();
      }
    }
    // afterimages for fast techniques
    const gh = St.ghosts[i];
    if (f.state === 'attack' && f.move && (f.move.kind === 'k' || f.def.spd > 1.05) && f.mt < f.move.aEnd || f.state === 'dodge') { if (t % 2 === 0) { gh.push({ rk: p.rk, rp: p.rp, x: f.x, h: f.h, face: f.face, life: 8 }); if (gh.length > 4) gh.shift(); } }
    for (let j = gh.length - 1; j >= 0; j--) {
      const e = gh[j]; e.life--; if (e.life <= 0) { gh.splice(j, 1); continue; }
      c.save(); c.globalAlpha = e.life / 8 * 0.22; c.globalCompositeOperation = 'lighter';
      f.set.draw(c, e.rk, e.rp, X(R.cx + e.x), Y(R.ground - e.h), e.face, u); c.restore();
    }
    f.set.draw(c, p.rk, p.rp, gx, gy, f.face, u);
    if (f.flash > 2) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = f.flash / 6 * 0.7; f.set.draw(c, p.rk, p.rp, gx, gy, f.face, u); c.restore(); }
  }

  /* ---------------- the frame ---------------- */
  St.frame = function (c, m, info, arenaId) {
    const sw = c.canvas.width, sh = c.canvas.height, W = R.W, s = sh / 216, t = St.t;
    ensure(W, sw, sh);
    const def = K.Arenas.use(arenaId, W, true), hd = def.hd || {};
    if (St.lastArena !== arenaId) { St.lastArena = arenaId; St.wx.length = 0; }
    const V = view(), u = s * V.z;
    const X = x => (x - V.x) * u + sw / 2 + V.sx * u, Y = y => (y - V.y) * u + sh / 2 + V.sy * u;
    const par = 0.86, wallX = W / 2 + (V.x - W / 2) * par, XW = x => (x - wallX) * u + sw / 2 + V.sx * u;
    const hz = hd.hz || 88;
    c.save(); c.imageSmoothingEnabled = false;
    c.fillStyle = '#000'; c.fillRect(0, 0, sw, sh);
    // background: wall (parallax) + floor
    c.drawImage(def.layer, 0, 0, W, hz, XW(0), Y(0), W * u, hz * u + 1);
    wdc.clearRect(0, 0, W, 216); def.back(wdc, m, t, W, true);
    c.drawImage(wallDyn, 0, 0, W, hz + 8, XW(0), Y(0), W * u, (hz + 8) * u);
    if (hd.haze) { c.fillStyle = hd.haze; c.fillRect(0, Y(0), sw, (hz * u)); }
    c.drawImage(def.layer, 0, hz, W, 216 - hz, X(0), Y(hz), W * u, (216 - hz) * u + 1);
    c.drawImage(wallDyn, 0, hz + 8, W, 216 - hz - 8, X(0), Y(hz + 8), W * u, (216 - hz - 8) * u);
    mdc.clearRect(0, 0, W, 216); K.Arenas.judges(mdc, m);
    c.drawImage(mid, X(0), Y(0), W * u, 216 * u);
    lights(c, hd, X, Y, u, t);
    // fighters & pots
    const fs = m ? m.f.filter(Boolean) : [];
    fs.forEach((f, i) => updateTrail(f, i));
    const order = fs.map((f, i) => [f, i]).sort((a, b) => (a[0].state === 'attack') - (b[0].state === 'attack'));
    for (const [f, i] of order) drawFighterHD(c, f, i, hd, X, Y, u, t);
    if (m && m.pots) for (const p of m.pots) drawPotHD(c, X(R.cx + p.x), Y(R.ground + p.y), p.rot, u);
    drawTrails(c, X, Y, u);
    if (info && info.boxes) { c.save(); c.translate(X(0), Y(0)); c.scale(u, u); for (const f of fs) R.drawBoxes(c, f); c.restore(); }
    drawFX(c, V, s, sw, sh, X, Y);
    // foreground crowd: dark, soft, closer (parallax > 1)
    fc.clearRect(0, 0, W, 216); def.front(fc, m, t, W, K.Arenas.excite(), 'crowd');
    fc.globalCompositeOperation = 'source-atop'; fc.fillStyle = hd.sil || 'rgba(6,6,16,0.6)'; fc.fillRect(0, 0, W, 216); fc.globalCompositeOperation = 'source-over';
    const fz = u * 1.04, fX = W / 2 + (V.x - W / 2) * 1.18, fx0 = (0 - fX) * fz + sw / 2, fy0 = (0 - V.y) * fz + sh / 2 + 4 * s;
    if (St.q > 1) { hc.clearRect(0, 0, half.width, half.height); hc.imageSmoothingEnabled = true; hc.drawImage(front, 0, 0, half.width, half.height); c.imageSmoothingEnabled = true; c.drawImage(half, fx0, fy0, W * fz, 216 * fz); c.imageSmoothingEnabled = false; }
    else c.drawImage(front, fx0, fy0, W * fz, 216 * fz);
    weather(c, hd, X, Y, u, t, sw, sh);
    c.restore();
    post(c, hd, sw, sh, s, fs, X, Y, u);
  };

  function drawPotHD(c, x, y, rot, u) {
    c.save(); c.translate(x, y); c.rotate(rot * 0.3);
    const g = c.createRadialGradient(-1.5 * u, -1.5 * u, 0, 0, 0, 5 * u); g.addColorStop(0, '#f0b070'); g.addColorStop(0.6, '#c86a32'); g.addColorStop(1, '#5a2a10');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 5 * u, 0, TAU); c.fill(); c.fillStyle = '#5a2a10'; c.fillRect(-2.5 * u, -7 * u, 5 * u, 2.4 * u);
    c.strokeStyle = 'rgba(240,224,160,0.8)'; c.lineWidth = 0.6 * u; c.beginPath(); c.arc(0, 0, 3.4 * u, 0.4, 2.2); c.stroke(); c.restore();
  }

  /* ---------------- post: grade, bloom, vignette, grain, cinema ---------------- */
  function post(c, hd, sw, sh, s, fs, X, Y, u) {
    c.save();
    if (hd.grade && St.q > 0) {
      const g = c.createLinearGradient(0, 0, 0, sh); g.addColorStop(0, hd.grade[0]); g.addColorStop(1, hd.grade[1]);
      c.globalCompositeOperation = 'soft-light'; c.fillStyle = g; c.fillRect(0, 0, sw, sh);
    }
    if (St.q > 0 && R.glow) {
      blc.imageSmoothingEnabled = true; blc.clearRect(0, 0, bl.width, bl.height); blc.drawImage(c.canvas, 0, 0, bl.width, bl.height);
      c.globalCompositeOperation = 'screen'; c.globalAlpha = St.q > 1 ? 0.42 : 0.3; c.imageSmoothingEnabled = true; c.drawImage(bl, 0, 0, sw, sh); c.globalAlpha = 1;
    }
    c.globalCompositeOperation = 'source-over';
    if (St.desat > 0.02) { c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,' + (St.desat * 0.85).toFixed(3) + ')'; c.fillRect(0, 0, sw, sh); c.globalCompositeOperation = 'source-over'; }
    const vg = c.createRadialGradient(sw / 2, sh * 0.48, Math.min(sw, sh) * 0.35, sw / 2, sh / 2, Math.max(sw, sh) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (hd.vig || 0.5) + ')'); c.fillStyle = vg; c.fillRect(0, 0, sw, sh);
    if (St.q > 1) { c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.5; const pat = c.createPattern(grain[St.t % 4], 'repeat'); c.fillStyle = pat; c.save(); c.translate((St.t * 37) % 128, (St.t * 53) % 128); c.fillRect(-128, -128, sw + 256, sh + 256); c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    // impact frame: the world freezes into ink and light
    if (St.impact > 0 && fs.length) {
      c.fillStyle = St.impact > 2 ? 'rgba(10,0,4,0.88)' : 'rgba(120,10,20,0.55)'; c.fillRect(0, 0, sw, sh);
      const ip = St.impactAt || [0, -40], ix = X(R.cx + ip[0]), iy = Y(R.ground + ip[1]);
      c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + (i % 3) * 0.05, r0 = (18 + (i % 4) * 8) * s, r1 = Math.max(sw, sh); c.lineWidth = (1 + (i % 3)) * s * 0.5; c.beginPath(); c.moveTo(ix + Math.cos(a) * r0, iy + Math.sin(a) * r0); c.lineTo(ix + Math.cos(a) * r1, iy + Math.sin(a) * r1); c.stroke(); }
      c.restore();
      for (const f of fs) { const p = f.pose(false), sil = silhouette(f, p.rk, p.rp, '#ffffff'), w = f.set.slot, S = u / f.set.k; c.save(); c.translate(X(R.cx + f.x), Y(R.ground - f.h)); c.scale(f.face, 1); c.drawImage(sil, 0, 0, w, w, -SP.OX * u, -SP.OY * u, w * S, w * S); c.restore(); }
    }
    if (St.letter > 0.01) { const b = St.letter * sh * 0.1; c.fillStyle = '#000'; c.fillRect(0, 0, sw, b); c.fillRect(0, sh - b, sw, b); }
    c.restore();
  }

  /* ---------------- HUD (screen space, vector, calm) ---------------- */
  function font(px, w) { return (w || 600) + ' ' + Math.round(px) + 'px ' + FONT; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function txt(c, str, x, y, px, col, align, weight, track) {
    c.font = font(px, weight); c.textAlign = align || 'left'; c.textBaseline = 'alphabetic';
    if ('letterSpacing' in c) c.letterSpacing = (track || 0) + 'px';
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillText(str, x, y + Math.max(1, px * 0.07));
    c.fillStyle = col; c.fillText(str, x, y);
    if ('letterSpacing' in c) c.letterSpacing = '0px';
  }
  St.txt = txt; St.font = font; St.rr = rr; St.FONT = FONT;
  function safe() { const cs = getComputedStyle(document.documentElement), d = (R.dpr || 1); return { l: (parseInt(cs.getPropertyValue('--sal')) || 0) * d, r: (parseInt(cs.getPropertyValue('--sar')) || 0) * d }; }
  let safeC = null, safeT = 0;
  St.hud = function (c, m, info) {
    const sw = c.canvas.width, sh = c.canvas.height, s = sh / 216;
    if (!safeC || St.t - safeT > 120) { safeC = safe(); safeT = St.t; }
    const mx = Math.max(12 * s, Math.max(safeC.l, safeC.r) + 4 * s), top = 7 * s;
    c.save();
    const band = c.createLinearGradient(0, 0, 0, 40 * s); band.addColorStop(0, 'rgba(0,0,8,0.55)'); band.addColorStop(1, 'rgba(0,0,8,0)'); c.fillStyle = band; c.fillRect(0, 0, sw, 40 * s);
    if (m.rules.timer) {
      const tw = 30 * s, th = 21 * s, tx = sw / 2 - tw / 2;
      rr(c, tx, top - 2 * s, tw, th, 6 * s); c.fillStyle = 'rgba(8,10,24,0.55)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = Math.max(1, s * 0.4); c.stroke();
      const low = m.time <= 10, pulse = low ? 0.6 + 0.4 * Math.abs(Math.sin(St.t * 0.15)) : 1;
      txt(c, String(Math.max(0, m.time)), sw / 2, top + 14 * s, 15 * s, low ? 'rgba(255,90,70,' + pulse + ')' : '#ffffff', 'center', 700);
    }
    if (m.kind === 'bonus') {
      const B = m.bonus;
      txt(c, 'BONUS', mx, top + 8 * s, 8 * s, '#ffd36a', 'left', 800, 2 * s);
      txt(c, (info && info.bonusLabel) || '', mx, top + 17 * s, 6.5 * s, 'rgba(255,255,255,0.85)', 'left', 500);
      txt(c, B.broken + ' / ' + B.total, sw - mx, top + 12 * s, 12 * s, '#ffffff', 'right', 700);
      c.restore(); return;
    }
    const fs = m.f, nm = i => (info && info.names && info.names[i]) || (fs[i] && fs[i].def.name) || '';
    const half = sw / 2 - mx - 22 * s;
    for (let i = 0; i < 2; i++) {
      const f = fs[i]; if (!f) continue;
      const left = i === 0, x0 = left ? mx : sw / 2 + 22 * s, ax = left ? x0 : x0 + half;
      const chip = f.def.player && f.def.look && f.def.look.colors && m.kind !== 'free';
      if (chip) { const bx = left ? ax : ax - 8 * s; rr(c, bx, top + 1 * s, 8 * s, 3.4 * s, 1.5 * s); c.fillStyle = f.def.look.colors.belt; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = Math.max(1, 0.3 * s); c.stroke(); }
      txt(c, nm(i), ax + (chip ? (left ? 11 * s : -11 * s) : 0), top + 5 * s, 6.6 * s, left ? '#ffffff' : '#ffb0a6', left ? 'left' : 'right', 700, 1.2 * s);
      if (m.rules.health) {
        const by = top + 8 * s, bh = 6.5 * s, v = Math.max(0, f.hp / f.hpMax);
        f.hpShow = f.hpShow === undefined ? v : f.hpShow + (v - f.hpShow) * 0.05;
        rr(c, x0, by, half, bh, bh / 2); c.fillStyle = 'rgba(0,0,0,0.5)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = Math.max(1, 0.35 * s); c.stroke();
        const seg = (val, col) => { const ww = Math.max(0, half * val); if (ww < 1) return; const xx = left ? x0 : x0 + half - ww; c.save(); rr(c, x0, by, half, bh, bh / 2); c.clip(); c.fillStyle = col; c.fillRect(xx, by, ww, bh); c.restore(); };
        seg(f.hpShow, 'rgba(255,255,255,0.75)');
        const g = c.createLinearGradient(x0, 0, x0 + half, 0);
        const cA = v > 0.5 ? '#ffe680' : v > 0.25 ? '#ffb14a' : '#ff5a3a', cB = v > 0.5 ? '#ff9d2e' : v > 0.25 ? '#ff7a2a' : '#c81e1e';
        if (left) { g.addColorStop(0, cB); g.addColorStop(1, cA); } else { g.addColorStop(0, cA); g.addColorStop(1, cB); }
        seg(v, g);
        c.save(); rr(c, x0, by, half, bh, bh / 2); c.clip(); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x0, by, half, bh * 0.4); c.restore();
        const sy = by + bh + 2.2 * s, shh = 1.8 * s, sv = f.st / f.stMax;
        rr(c, x0, sy, half * 0.7, shh, shh / 2); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill();
        const sx0 = left ? x0 : x0 + half * 0.3;
        c.save(); rr(c, sx0, sy, half * 0.7, shh, shh / 2); c.clip(); c.fillStyle = f.tired() ? ((St.t >> 3) % 2 ? '#ff6a4a' : '#8a2a20') : '#4ad0ff';
        const ww = half * 0.7 * sv; c.fillRect(left ? sx0 : sx0 + half * 0.7 - ww, sy, ww, shh); c.restore();
      } else if (m.kind === 'sport') {
        for (let j = 0; j < 2; j++) {
          const cx = left ? x0 + 5 * s + j * 12 * s : x0 + half - 5 * s - j * 12 * s, cy = top + 13 * s, r = 4 * s, v = Math.max(0, Math.min(1, m.points[i] - j));
          c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = Math.max(1, 0.4 * s); c.stroke();
          if (v > 0) {
            const col = left ? '255,236,170' : '255,110,90';
            c.save(); c.shadowColor = rgba(col, 0.9); c.shadowBlur = 6 * s; c.fillStyle = rgba(col, 1);
            c.beginPath(); if (v >= 1) c.arc(cx, cy, r * 0.72, 0, TAU); else { c.moveTo(cx, cy - r * 0.72); c.arc(cx, cy, r * 0.72, -Math.PI / 2, Math.PI / 2, !left); } c.fill(); c.restore();
          }
        }
        if (info && info.score !== undefined && i === 0) txt(c, String(info.score).padStart(6, '0'), x0 + 30 * s, top + 15.5 * s, 6.2 * s, '#ffd36a', 'left', 700, 1 * s);
        if (info && info.hi !== undefined && i === 1) txt(c, 'HI ' + String(info.hi).padStart(6, '0'), x0 + half - 30 * s, top + 15.5 * s, 6.2 * s, '#7ae0ff', 'right', 700, 1 * s);
      }
    }
    for (const f of fs) if (f && f.combo >= 2 && f.state === 'attack' && m.rules.health) {
      const left = f.order === 0, x = left ? mx : sw - mx;
      c.save(); c.translate(x, 52 * s); c.transform(1, 0, -0.18, 1, 0, 0);
      txt(c, String(f.combo), 0, 0, 22 * s, '#ffd36a', left ? 'left' : 'right', 900);
      txt(c, 'HITS', left ? c.measureText(String(f.combo)).width + 3 * s : -c.measureText(String(f.combo)).width - 3 * s, -2 * s, 7 * s, '#ffffff', left ? 'left' : 'right', 800, 1.5 * s);
      c.restore();
    }
    c.restore();
  };

  /* ---------------- judge calls: brush ink banner ---------------- */
  const inkCache = {};
  function inkBar(w, h, seed) {
    const key = Math.round(w) + 'x' + Math.round(h) + seed; if (inkCache[key]) return inkCache[key];
    const cv = cnv(w, h), x = cv.getContext('2d');
    let s0 = seed; const r = () => { s0 = (s0 * 16807) % 2147483647; return (s0 % 1000) / 1000; };
    x.fillStyle = 'rgba(120,10,16,0.92)';
    x.beginPath(); x.moveTo(0, h * 0.5);
    for (let i = 0; i <= 24; i++) x.lineTo(w * i / 24, h * (0.08 + r() * 0.14));
    for (let i = 24; i >= 0; i--) x.lineTo(w * i / 24 - r() * 4, h * (0.8 + r() * 0.16));
    x.closePath(); x.fill();
    x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 40; i++) { x.fillRect(r() * w, h * (0.2 + r() * 0.6), 1 + r() * w * 0.05, 1); }
    inkCache[key] = cv; return cv;
  }
  St.banner = function (c, b, sub) {
    if (!b) return;
    const C = R.CALLS[b.word]; if (!C) return;
    const sw = c.canvas.width, sh = c.canvas.height, s = sh / 216, t = b.t;
    const life = b.word === 'ko' ? 140 : 78;
    if (t > life) return;
    const fadeOut = t > life - 16 ? 1 - (t - (life - 16)) / 16 : 1, rev = ease(t / 9), cy = sh * 0.29;
    const col = b.word === 'ko' ? '#ffd24a' : b.side === 1 ? '#ff6a5a' : b.side === 0 ? '#ffffff' : '#ffe08a';
    c.save(); c.globalAlpha = fadeOut;
    const BW = Math.round(sw * 0.4), bw = BW * rev, bh = Math.round(30 * s);
    if (bw > 2) { c.save(); c.globalAlpha = fadeOut * 0.82; c.drawImage(inkBar(BW, bh, 7 + (b.word.length * 13)), 0, 0, Math.max(1, Math.round(bw)), bh, sw / 2 - BW / 2, cy - bh / 2, bw, bh); c.restore(); }
    const hasK = C.k && R.kanjiOK(C.k);
    let y = cy;
    if (hasK) {
      const sz = 24 * s * (1.25 - 0.25 * ease(t / 7));
      c.font = Math.round(sz) + 'px ' + BRUSH; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.save(); c.beginPath(); c.rect(sw / 2 - sw * 0.4, 0, sw * 0.8 * ease(t / 8), sh); c.clip();
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillText(C.k, sw / 2 + 2 * s, y + 2 * s);
      c.fillStyle = col; c.shadowColor = 'rgba(255,200,120,0.6)'; c.shadowBlur = 12 * s; c.fillText(C.k, sw / 2, y); c.restore();
      y += 26 * s;
    }
    const line = C.r || sub;
    if (line) { if (!hasK) { c.save(); c.shadowColor = 'rgba(255,170,40,0.8)'; c.shadowBlur = 14 * s; } txt(c, line, sw / 2, y + (hasK ? 0 : 6 * s), (hasK ? 8.5 : b.word === 'ko' ? 30 : 18) * s * (hasK ? 1 : 1.2 - 0.2 * ease(t / 8)), hasK ? '#ffffff' : col, 'center', 900, 3 * s); if (!hasK) c.restore(); }
    if (sub && C.r && sub !== C.r) txt(c, sub, sw / 2, y + 10 * s, 5.8 * s, 'rgba(230,230,255,0.85)', 'center', 500, 1 * s);
    c.restore();
  };
  St.floats = function (c, list) {
    const sw = c.canvas.width, sh = c.canvas.height, s = sh / 216, V = view(), u = s * V.z;
    const X = x => (x - V.x) * u + sw / 2, Y = y => (y - V.y) * u + sh / 2;
    for (const f of list) {
      const a = Math.min(1, (f.life || 50) - f.t < 12 ? ((f.life || 50) - f.t) / 12 : 1), pop = 1 + 0.4 * Math.max(0, 1 - f.t / 6);
      const x = f.rise === 0 ? sw / 2 : X(f.x), y = f.rise === 0 ? f.y * s : Y(f.y - f.t * (f.rise === undefined ? 0.3 : f.rise));
      c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(pop, pop);
      txt(c, f.text, 0, 0, (f.sys ? 7.5 : 8.5) * s * (f.s || 1), f.c || '#ffd36a', 'center', 800, f.sys ? 0.5 * s : 1.5 * s);
      c.restore();
    }
  };

  /* ---------------- prewarm sprite frames (time-sliced) ---------------- */
  const PAIRS = [['stance', 'stance2'], ['stance2', 'stance'], ['walk1', 'walk2'], ['walk2', 'walk3'], ['walk3', 'walk4'], ['walk4', 'walk1'], ['walk2', 'walk1'], ['walk3', 'walk2'], ['walk4', 'walk3'], ['walk1', 'walk4'],
    ['stance', 'crouch'], ['crouch', 'lblock'], ['stance', 'block'], ['crouch', 'stance'], ['stance', 'dodge'], ['dodge', 'stance'], ['stance', 'hith'], ['hith', 'stance'], ['stance', 'hitm'], ['hitm', 'stance'],
    ['jmp1', 'jmp2'], ['jmp2', 'jmp3'], ['down', 'kneel'], ['kneel', 'stance'], ['feint', 'stance'], ['ready', 'bow'], ['bow', 'ready'], ['ready', 'stance'], ['stance', 'win'], ['stance', 'lose'], ['crouch', 'stance']];
  St.prewarmList = function () {
    const out = PAIRS.slice();
    for (const id in K.Combat.MOVES) { let prev = 'stance'; for (const k of K.Combat.MOVES[id].keys) { if (prev !== k[0]) out.push([prev, k[0]]); prev = k[0]; } }
    return out;
  };
  St.prewarm = function (set, budgetMs) {
    if (!set || set.k < 2) return true;
    if (!set._pw) { set._pw = { list: St.prewarmList(), i: 0, q: 0 }; }
    const P = set._pw, t0 = performance.now(), Ps = SP.POSES;
    while (P.i < P.list.length && performance.now() - t0 < (budgetMs || 4)) {
      const [a, b] = P.list[P.i], qs = [0, 0.25, 0.5, 0.75, 1], q = qs[P.q];
      const key = q <= 0 ? a : q >= 1 ? b : a + '>' + b + '@' + q;
      if (!set.has(key) && Ps[a] && Ps[b]) set.frame(key, q <= 0 ? Ps[a] : q >= 1 ? Ps[b] : SP.blend(Ps[a], Ps[b], q));
      if (++P.q >= qs.length) { P.q = 0; P.i++; }
    }
    return P.i >= P.list.length;
  };

  K.Stage = St;
})(window.K88 = window.K88 || {});
