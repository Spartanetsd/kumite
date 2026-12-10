/* KUMITE '88 — stage.js v1.2 "Kumite Night": cinematic HD renderer.
   Pixel-art world + 2x HD fighters, composed at screen resolution with a living camera,
   real-time coloured rim light, volumetric smoke in lamp beams, anamorphic flares, halation,
   reflections, blood & sweat, slow-motion replays and a calm, precise HUD. All art is original. */
'use strict';
(function (K) {
  const R = K.Render, SP = K.Sprites;
  const TAU = Math.PI * 2;
  const St = {
    cam: { x: 216, y: 108, z: 1 }, kick: 0, shakeA: 0, impact: 0, impactAt: null, letter: 0, desat: 0, sepia: 0,
    fx: [], decals: [], trails: [new Map(), new Map()], ghosts: [[], []], wx: [], flares: [], q: 2, t: 0, ts: 1,
    lastArena: null, blood: true, lightning: 0, ltNext: 600, onThunder: null, replayCam: null, smokeT: 0
  };
  const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  const BRUSH = '"Hiragino Mincho ProN", "Yu Mincho", "MS Mincho", "Noto Serif CJK JP", serif';
  let wallDyn, wdc, mid, mdc, front, fc, half, hc, scr, scc, bl, blc, bl2, bl2c, rimA, rax, rimB, rbx, noise = null, grain = [];
  const tints = {};

  function cnv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }
  function ensure(W, sw, sh) {
    if (!wallDyn || wallDyn.width !== W) {
      wallDyn = cnv(W, 216); wdc = wallDyn.getContext('2d'); mid = cnv(W, 216); mdc = mid.getContext('2d'); front = cnv(W, 216); fc = front.getContext('2d');
      half = cnv(Math.ceil(W / 2), 108); hc = half.getContext('2d');
      for (const c of [wdc, mdc, fc]) c.imageSmoothingEnabled = false;
    }
    if (!scr) { scr = cnv(160, 160); scc = scr.getContext('2d'); rimA = cnv(160, 160); rax = rimA.getContext('2d'); rimB = cnv(160, 160); rbx = rimB.getContext('2d'); }
    const bw = Math.ceil(sw / 6), bh = Math.ceil(sh / 6);
    if (!bl || bl.width !== bw || bl.height !== bh) { bl = cnv(bw, bh); blc = bl.getContext('2d'); bl2 = cnv(bw, bh); bl2c = bl2.getContext('2d'); }
    if (!grain.length) for (let g = 0; g < 4; g++) {
      const c = cnv(128, 128), x = c.getContext('2d'), img = x.createImageData(128, 128), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 40; }
      x.putImageData(img, 0, 0); grain.push(c);
    }
    if (!noise) noise = makeNoise(256);
  }
  // seamless fractal value-noise: the raw material for smoke, mist and dust
  function makeNoise(N) {
    const c = cnv(N, N), x = c.getContext('2d'), img = x.createImageData(N, N), d = img.data;
    const octs = [[4, 0.5], [8, 0.27], [16, 0.14], [32, 0.09]];
    const lats = octs.map(([n]) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; });
    const sm = t => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) {
      let v = 0;
      for (let o = 0; o < octs.length; o++) {
        const n = octs[o][0], fx = xx / N * n, fy = y / N * n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0), L = lats[o];
        const a = L[(y0 % n) * n + (x0 % n)], b = L[(y0 % n) * n + ((x0 + 1) % n)], c2 = L[((y0 + 1) % n) * n + (x0 % n)], e = L[((y0 + 1) % n) * n + ((x0 + 1) % n)];
        v += ((a + (b - a) * tx) * (1 - ty) + (c2 + (e - c2) * tx) * ty) * octs[o][1];
      }
      const i = (y * N + xx) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.max(0, Math.min(1, (v - 0.34) * 2.3)) * 255;
    }
    x.putImageData(img, 0, 0); return c;
  }
  function tint(col) {
    if (tints[col]) return tints[col];
    const c = cnv(noise.width, noise.height), x = c.getContext('2d');
    x.drawImage(noise, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgb(' + col + ')'; x.fillRect(0, 0, c.width, c.height);
    return (tints[col] = c);
  }
  const pats = {};
  function smokePat(c, col, ox, oy, T) { // seamless: a repeating pattern wraps cleanly under filtering
    const tex = tint(col); let P = pats[col];
    if (!P || P.c !== c) P = pats[col] = { c, p: c.createPattern(tex, 'repeat') };
    if (!P.p || !P.p.setTransform || typeof DOMMatrix === 'undefined') return null;
    const k = T / tex.width, mx = ((ox % T) + T) % T, my = ((oy % T) + T) % T;
    P.p.setTransform(new DOMMatrix([k, 0, 0, k, -mx, -my])); return P.p;
  }
  // smoke only inside a shape (beams): fills just the shape, no full-screen pass
  function smokeIn(c, col, alpha, ox, oy, T, path, comp) {
    if (alpha <= 0.005) return;
    const p = smokePat(c, col, ox, oy, T);
    c.save(); c.imageSmoothingEnabled = true; c.globalAlpha = alpha; if (comp) c.globalCompositeOperation = comp;
    if (p) { c.fillStyle = p; path(); c.fill(); }
    else { path(); c.clip(); smoke(c, col, alpha, ox, oy, T, c.canvas.width, c.canvas.height, comp); }
    c.restore();
  }
  function smoke(c, col, alpha, ox, oy, T, sw, sh, comp, y0) {
    if (alpha <= 0.005) return;
    y0 = y0 || 0; c.save(); c.imageSmoothingEnabled = true; c.globalAlpha = alpha; if (comp) c.globalCompositeOperation = comp;
    const tex = tint(col), mx = ((ox % T) + T) % T, my = ((oy % T) + T) % T, P = smokePat(c, col, ox, oy, T);
    if (P) { c.fillStyle = P; c.fillRect(0, y0, sw, sh - y0); }
    else {
      const Ti = Math.ceil(T), x0 = -Math.round(mx), y0 = -Math.round(my);
      for (let y = y0; y < sh; y += Ti) for (let x = x0; x < sw; x += Ti) c.drawImage(tex, x, y, Ti, Ti);
    }
    c.restore();
  }
  const rgba = (c, a) => 'rgba(' + c + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------------- camera: crane shots, dolly, punch-ins ---------------- */
  St.reset = function () {
    St.cam = { x: R.W / 2 - 70, y: 74, z: 1.02 }; St.fx.length = 0; St.decals.length = 0; St.trails = [new Map(), new Map()]; St.ghosts = [[], []];
    St.impact = 0; St.letter = 0; St.desat = 0; St.sepia = 0; St.kick = 0; St.shakeA = 0; St.wx.length = 0; St.ts = 1; St.replayCam = null; St.lightning = 0;
    St.flashL = null; St.punch = 0; St.dof = 0; if (St.near) St.near.id = null; if (K.Pottery) K.Pottery.reset();
  };
  St.tick = function (m) {
    St.t++; St.smokeT += St.ts;
    if (K.Pottery && m && m.kind === 'bonus') K.Pottery.step(St.ts);
    if (m && m.f && St.q >= 0) for (const f of m.f) if (f && f.set && f.set.paint) { try { softStep(f, St.ts); arcStep(f); } catch (e) { if (f.soft) f.soft.ch = []; } }
    if (St.flashL) { St.flashL.a *= 0.8; if (St.flashL.a < 0.03) St.flashL = null; }
    if (St.punch > 0) St.punch--;
    if (St.impact > 0) St.impact--;
    if (St.lightning > 0) St.lightning--;
    St.kick *= 0.86; if (St.shakeA > 0.05) St.shakeA *= 0.88; else St.shakeA = 0;
    const W = R.W, cam = St.cam;
    if (St.replayCam) { const r = St.replayCam; cam.x += (r.x - cam.x) * 0.12; cam.y += (r.y - cam.y) * 0.12; cam.z += (r.z - cam.z) * 0.1; St.letter += (1 - St.letter) * 0.1; St.sepia += (1 - St.sepia) * 0.08; St.desat *= 0.9; return; }
    const base = St.cineOn ? 1.18 : 1;
    let tx = W / 2, tz = base, ty = St.cineOn ? 104 : 108, k = 0.07;
    const fs = m ? m.f.filter(Boolean) : [];
    if (fs.length === 2) {
      const a = fs[0].x, b = fs[1].x, dist = Math.abs(b - a);
      tx = W / 2 + (a + b) / 2;
      tz = base + Math.max(0, Math.min(0.24, (150 - dist) / 380)) * (St.cineOn ? 0.75 : 1);
      if (St.cineOn) tz = Math.max(1, Math.min(tz, W / (dist + 130))); // never lose a fighter off the edge of the frame
      if (m.state === 'intro') { // crane shot: from the crowd, down to the mat
        const p = Math.max(0, Math.min(1, 1 - (Math.abs(a) - 42) / 44));
        tx = W / 2 - (1 - p) * 70; ty = lerp(St.cineTop != null ? St.cineTop + 40 : 70, R.ground - 54, ease(p)); tz = lerp(St.cineTop != null ? 1.12 : 1.04, 1.26, ease(p)); k = 0.04;
      } else if (m.state === 'bow') { tz = 1.34; ty = R.ground - 50; k = 0.05; }
    } else if (fs.length === 1 && m.kind === 'bonus') { // closer: the jars come to us, and the camera leans toward the one that arrives first
      const f = fs[0]; let best = null, bt = 1e9;
      for (const p of m.pots || []) { if (!p.alive) continue; const dx = f.x - p.x; if (dx * p.vx <= 0) continue; const tt = Math.abs(dx) / Math.max(0.3, Math.abs(p.vx)); if (tt < bt) { bt = tt; best = p; } }
      const lead = best ? Math.max(-26, Math.min(26, (best.x - f.x) * 0.22)) * Math.max(0, Math.min(1, 1.6 - bt / 90)) : 0;
      tx = W / 2 + f.x + lead; tz = St.cineOn ? 1.4 : 1.22;
    } else if (fs.length === 1) { tx = W / 2 + fs[0].x * 0.6; tz = 1.08; }
    if (St.cineOn && m && m.state === 'fight' && fs.length === 2) { tx += Math.sin(St.t * 0.011) * 0.7; ty += Math.sin(St.t * 0.0153 + 1) * 0.45; }
    const slow = m && m.zoom && m.zoom.t < 95;
    St.dof = (St.dof || 0) + (((slow && m.zoom.t > 4) || (m && m.state === 'bow')) && St.cineOn ? 1 - (St.dof || 0) : -(St.dof || 0)) * 0.08;
    if (slow) { tx = W / 2 + m.zoom.x; tz = 1.5; ty = R.ground + m.zoom.y; k = 0.12; }
    if (m && m.shake) St.shakeA = Math.max(St.shakeA, m.shake * 0.45);
    St.letter += ((slow || (m && (m.state === 'over' || m.state === 'intro' || m.state === 'bow'))) ? 1 - St.letter : -St.letter) * 0.06;
    St.desat += ((slow && m.zoom.t < 70 && m.kind !== 'bonus') ? 1 - St.desat : -St.desat) * 0.1; // the last jar is a celebration, not a knockout
    St.sepia += (0 - St.sepia) * 0.1;
    cam.z += (tz - cam.z) * k; cam.x += (tx - cam.x) * k * 1.2;
    if (m && (m.state === 'intro' || m.state === 'bow')) cam.y += (ty - cam.y) * k;
    else if (tz > 1.01) cam.y += ((R.ground - 50) - cam.y) * k; else cam.y += (ty - cam.y) * k;
    if (slow) cam.y += (ty - 10 - cam.y) * k;
  };
  function view() {
    const W = R.W, c = St.cam, z = Math.max(1, c.z + St.kick * 0.06);
    const hw = W / 2 / z, hh = 108 / z, top = St.cineTop != null ? Math.min(0, St.cineTop + 6) : 0; // the photograph goes higher than the pixel set: the camera may look up into it
    const x = Math.max(hw, Math.min(W - hw, c.x)), y = Math.max(top + hh, Math.min(216 - hh, c.y));
    const sh = St.shakeA ? Math.sin(St.t * 1.9) * St.shakeA : 0, sv = St.shakeA ? Math.cos(St.t * 2.3) * St.shakeA * 0.6 : 0;
    return { x, y, z, sx: sh, sy: sv };
  }
  St.view = view;

  /* ---------------- effects (world coordinates) ---------------- */
  St.burst = function (x, y, kind, n, dir) {
    const P = o => St.fx.push(Object.assign({ x, y, t: 0 }, o));
    const q = St.q;
    if (kind === 'hit' || kind === 'heavy') {
      const big = kind === 'heavy';
      P({ k: 'flash', life: big ? 10 : 7, r: big ? 26 : 16, c: big ? '255,230,160' : '255,255,255', flare: big ? 1 : 0.5 });
      P({ k: 'ring', life: big ? 16 : 11, r: big ? 30 : 18, c: '255,255,255', w: big ? 2.2 : 1.4 });
      if (big) P({ k: 'ring', life: 22, r: 44, c: '255,170,80', w: 1.2, d: 3 });
      const nn = (big ? 14 : 9) * (q > 0 ? 1 : 0.6);
      for (let i = 0; i < nn; i++) { const a = Math.random() * TAU, s = (big ? 3.6 : 2.6) * (0.5 + Math.random()); P({ k: 'spark', life: 9 + Math.random() * 8, vx: Math.cos(a) * s, vy: Math.sin(a) * s, len: big ? 9 : 6, c: i % 3 ? '255,250,230' : '255,150,60' }); }
      if (big) St.kick = Math.min(1.5, St.kick + 1);
    } else if (kind === 'blood' || kind === 'sweatspray') {
      const blood = kind === 'blood', d = dir || 1, nn = (n || 10) * (q > 0 ? 1 : 0.5);
      for (let i = 0; i < nn; i++) {
        const sp = 1 + Math.random() * 2.6, a = (-0.5 - Math.random() * 0.9);
        P({ k: blood ? 'blood' : 'drop', life: 70, vx: d * Math.cos(a) * sp + (Math.random() - 0.5) * 0.6, vy: Math.sin(a) * sp, r: blood ? 0.6 + Math.random() * 0.9 : 0.5 + Math.random() * 0.4,
          c: blood ? (Math.random() < 0.5 ? '150,8,18' : '196,26,30') : '210,236,255', floor: R.ground - 3 + Math.random() * 16 });
      }
      if (blood) P({ k: 'mist', life: 16, r: 7, c: '170,20,26' });
    } else if (kind === 'block') {
      P({ k: 'arc', life: 12, r: 14, c: '120,200,255' });
      for (let i = 0; i < 6; i++) { const a = Math.random() * TAU, s = 1.5 + Math.random() * 2; P({ k: 'spark', life: 8 + Math.random() * 5, vx: Math.cos(a) * s, vy: Math.sin(a) * s, len: 4, c: '170,220,255' }); }
    } else if (kind === 'parry') {
      P({ k: 'ring', life: 18, r: 34, c: '160,240,255', w: 2 }); P({ k: 'star', life: 20, r: 18, c: '255,255,255' }); P({ k: 'flash', life: 8, r: 24, c: '170,240,255', flare: 1 });
    } else if (kind === 'dust') {
      for (let i = 0; i < (n || 6); i++) P({ k: 'puff', life: 26 + Math.random() * 16, vx: (Math.random() - 0.5) * 1.4, vy: -Math.random() * 0.5, r: 3 + Math.random() * 4, c: '200,196,190' });
    } else if (kind === 'quake') {
      P({ k: 'floor', life: 22, r: 50, c: '255,255,255' });
    } else if (kind === 'shards') {
      for (let i = 0; i < 12; i++) P({ k: 'shard', life: 40 + Math.random() * 20, vx: (Math.random() - 0.5) * 4, vy: -Math.random() * 3.4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.5, c: i % 2 ? '200,106,50' : '232,192,112' });
    } else if (kind === 'sweat') {
      for (let i = 0; i < 6; i++) P({ k: 'drop', life: 26, vx: (Math.random() - 0.5) * 2.2, vy: -1 - Math.random() * 1.6, r: 0.6, c: '200,235,255' });
    } else if (kind === 'confetti') {
      const cols = ['255,70,70', '255,210,70', '80,190,255', '255,255,255', '90,255,140'];
      for (let i = 0; i < (n || 30); i++) St.fx.push({ k: 'conf', x: Math.random() * R.W, y: -6 - Math.random() * 30, t: 0, life: 260, vx: (Math.random() - 0.5) * 0.6, vy: 0.5 + Math.random() * 0.6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: cols[i % 5] });
    } else if (kind === 'embers') {
      for (let i = 0; i < (n || 20); i++) St.fx.push({ k: 'ember', x: x + (Math.random() - 0.5) * 300, y: y + Math.random() * 40, t: 0, life: 120 + Math.random() * 80, vx: (Math.random() - 0.5) * 0.3, vy: -0.4 - Math.random() * 0.6, ph: Math.random() * 6, c: Math.random() < 0.5 ? '255,170,60' : '255,110,40' });
    }
  };
  St.impactFrame = function (x, y) { if (St.q > 0) { St.impact = 4; St.impactAt = [x, y]; } };

  function drawFX(c, V, s, sw, sh, X, Y) {
    const ts = St.ts;
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (let i = St.fx.length - 1; i >= 0; i--) {
      const p = St.fx[i]; const k = p.t / p.life, a = 1 - k;
      if (p.vx !== undefined && p.k !== 'conf') {
        p.x += p.vx * ts; p.y += p.vy * ts;
        if (p.k === 'spark') { const dmp = Math.pow(0.88, ts); p.vx *= dmp; p.vy *= dmp; }
        else if (p.k === 'shard' || p.k === 'drop' || p.k === 'blood' || p.k === 'grit') { p.vy += 0.16 * ts; if (p.k === 'grit' && p.y > p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.5; } }
        else if (p.k === 'leaf') { p.vy = Math.min(p.vy + 0.05 * ts, 0.45); p.vx *= Math.pow(0.97, ts); p.x += Math.sin(St.t * 0.08 + i) * 0.12 * ts; p.rot += p.vr * ts; if (p.y > p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.8; p.vr *= 0.8; } }
        else if (p.k === 'ember') { p.x += Math.sin(St.t * 0.05 + p.ph) * 0.15 * ts; }
        else { const dmp = Math.pow(0.96, ts); p.vx *= dmp; p.vy *= dmp; }
      }
      const x = X(p.x), y = Y(p.y), u = s * V.z;
      switch (p.k) {
        case 'flash': { const r = p.r * u * (0.6 + k * 0.6), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(p.c, 0.9 * a)); g.addColorStop(1, rgba(p.c, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); if (p.flare && St.q > 0 && p.t < 6) St.flares.push([x, y, p.flare * a, '140,180,255']); break; }
        case 'ring': { if (p.d && p.t < p.d) break; const r = p.r * u * ease(k * 1.2); c.beginPath(); c.arc(x, y, r, 0, TAU);
          if (St.cineFor(St.lastArena)) { c.strokeStyle = rgba(p.c, a * 0.22); c.lineWidth = p.w * u * a * 3.2 + 1; c.stroke(); c.strokeStyle = rgba(p.c, a * 0.6); c.lineWidth = p.w * u * a * 0.7 + 0.5; c.stroke(); } // a soft shock wave in the photographs
          else { c.strokeStyle = rgba(p.c, a); c.lineWidth = p.w * u * a + 0.5; c.stroke(); } break; }
        case 'spark': { c.strokeStyle = rgba(p.c, a); c.lineWidth = Math.max(1, 1.1 * u * a); c.beginPath(); c.moveTo(x, y); c.lineTo(x - p.vx * p.len * u * 0.35, y - p.vy * p.len * u * 0.35); c.stroke(); break; }
        case 'arc': { c.strokeStyle = rgba(p.c, a); c.lineWidth = 2 * u * a + 0.5; c.beginPath(); c.arc(x, y, p.r * u * (0.8 + k * 0.4), -1.1, 1.1); c.stroke(); c.beginPath(); c.arc(x, y, p.r * u * (0.8 + k * 0.4), Math.PI - 1.1, Math.PI + 1.1); c.stroke(); break; }
        case 'star': { c.save(); c.translate(x, y); c.rotate(k * 1.5); c.fillStyle = rgba(p.c, a); const r = p.r * u * (1 - k * 0.4); c.beginPath(); for (let j = 0; j < 8; j++) { const rr2 = j % 2 ? r * 0.12 : r; c.lineTo(Math.cos(j / 8 * TAU) * rr2, Math.sin(j / 8 * TAU) * rr2); } c.fill(); c.restore(); break; }
        case 'floor': { c.save(); c.translate(x, y); c.scale(1, 0.22); c.strokeStyle = rgba(p.c, 0.6 * a); c.lineWidth = 3 * u * a / 0.22; c.beginPath(); c.arc(0, 0, p.r * u * ease(k), 0, TAU); c.stroke(); c.restore(); break; }
        case 'ripple': { if (p.d && p.t < p.d) break; c.save(); c.translate(x, y); c.scale(1, 0.22); const r = p.r * u * (0.25 + ease(k) * 0.9); c.strokeStyle = rgba(p.c, 0.5 * a * a); c.lineWidth = p.w * u * (0.4 + a * 0.6) / 0.22 * 0.5; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.restore(); break; }
        case 'grit': { c.globalCompositeOperation = 'source-over'; c.fillStyle = rgba(p.c, Math.min(1, a * 1.6)); c.fillRect(x - 0.35 * u, y - 0.35 * u, 0.7 * u, 0.7 * u); c.globalCompositeOperation = 'lighter'; break; }
        case 'leaf': { c.globalCompositeOperation = 'source-over'; c.save(); c.translate(x, y); c.rotate(p.rot); c.scale(1, Math.cos(p.rot * 1.7) * 0.8 + 0.2); c.fillStyle = rgba(p.c, Math.min(1, a * 2)); c.beginPath(); c.ellipse(0, 0, 1.4 * u, 0.7 * u, 0, 0, TAU); c.fill(); c.restore(); c.globalCompositeOperation = 'lighter'; break; }
        case 'puff': { c.globalCompositeOperation = 'source-over'; const r = p.r * u * (0.6 + k), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(p.c, 0.35 * a * (p.a || 1))); g.addColorStop(1, rgba(p.c, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = 'lighter'; break; }
        case 'mist': { c.globalCompositeOperation = 'source-over'; const r = p.r * u * (0.5 + k), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(p.c, 0.4 * a)); g.addColorStop(1, rgba(p.c, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = 'lighter'; break; }
        case 'shard': { c.globalCompositeOperation = 'source-over'; p.rot += p.vr * ts; c.save(); c.translate(x, y); c.rotate(p.rot); c.fillStyle = rgba(p.c, a); c.fillRect(-1.2 * u, -0.8 * u, 2.4 * u, 1.6 * u); c.restore(); c.globalCompositeOperation = 'lighter'; break; }
        case 'drop': case 'blood': {
          c.globalCompositeOperation = p.k === 'blood' ? 'source-over' : 'lighter';
          const L = Math.min(3, Math.hypot(p.vx, p.vy)) * u * 0.6;
          c.strokeStyle = rgba(p.c, p.k === 'blood' ? 0.95 : 0.8 * a); c.lineWidth = (p.r || 0.7) * u;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x - p.vx / (Math.hypot(p.vx, p.vy) || 1) * L, y - p.vy / (Math.hypot(p.vx, p.vy) || 1) * L); c.stroke();
          if (p.floor !== undefined && p.y >= p.floor && p.vy > 0) {
            if (p.k === 'blood' && St.decals.length < 70) St.decals.push({ x: p.x, y: p.floor, r: (p.r || 0.8) * (1.2 + Math.random() * 1.6), a: 0.55 + Math.random() * 0.3 });
            p.t = p.life;
          }
          c.globalCompositeOperation = 'lighter'; break;
        }
        case 'conf': { c.globalCompositeOperation = 'source-over'; p.x += (p.vx + Math.sin((St.t + i) * 0.05) * 0.3) * ts; p.y += p.vy * ts; p.rot += p.vr * ts; c.save(); c.translate(x, y); c.rotate(p.rot); c.scale(1, Math.cos(p.rot * 2)); c.fillStyle = rgba(p.c, Math.min(1, a * 3)); c.fillRect(-1.4 * u, -0.7 * u, 2.8 * u, 1.4 * u); c.restore(); c.globalCompositeOperation = 'lighter'; break; }
        case 'ember': { const tw = 0.5 + 0.5 * Math.sin(St.t * 0.3 + p.ph); c.fillStyle = rgba(p.c, a * (0.5 + 0.5 * tw)); c.beginPath(); c.arc(x, y, (0.5 + tw * 0.4) * u, 0, TAU); c.fill(); break; }
      }
      p.t += ts; if (p.t >= p.life || p.y > 236) St.fx.splice(i, 1);
    }
    c.restore();
  }
  function drawDecals(c, X, Y, u) {
    if (!St.decals.length) return;
    c.save(); c.fillStyle = 'rgb(70,0,8)';
    for (const d of St.decals) { c.globalAlpha = d.a; c.beginPath(); c.ellipse(X(d.x), Y(d.y), d.r * u, d.r * u * 0.34, 0, 0, TAU); c.fill(); }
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

  /* ---------------- light: point glows, beams through smoke, god rays, spotlights ---------------- */
  function lightPos(L, t, hz) { let x = R.cx + L.x; if (L.sw) x += Math.sin(t * 0.03 + (L.i !== undefined ? L.i : L.x)) * 4; return [x, L.y]; }
  function lights(c, hd, X, Y, XW, u, t, sw, sh) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const hz = hd.hz || 88;
    for (const L of hd.lights || []) {
      let a = L.a; const [lx, ly] = lightPos(L, t, hz);
      if (L.f) a *= 0.82 + 0.18 * Math.sin(t * 0.21 + L.x) * Math.sin(t * 0.07 + L.y) + (Math.random() < 0.006 ? -0.5 : 0);
      const x = ly < hz && !L.pool ? XW(lx) : X(lx), y = Y(ly), r = L.r * u;
      c.save();
      if (L.pool) { c.translate(x, y); c.scale(1, 0.2); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(L.c, a)); g.addColorStop(1, rgba(L.c, 0)); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); }
      else { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(L.c, a)); g.addColorStop(0.4, rgba(L.c, a * 0.35)); g.addColorStop(1, rgba(L.c, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); if (L.fl && St.q > 0) St.flares.push([x, y, L.fl * a * 2.2, L.flc || L.c]); }
      c.restore();
    }
    // lamp beams through smoke (Kumite pit): the light you can almost touch
    for (const cn of hd.cones || []) {
      const swing = cn.sw ? Math.sin(t * 0.03 + cn.i) * 4 : 0, lx = R.cx + cn.x + swing, tilt = swing * cn.len / 34;
      const tx0 = XW(lx), ty0 = Y(cn.y), bx = X(lx + tilt), by = Y(cn.y + cn.len), w0 = cn.w0 * u, w1 = cn.w1 * u;
      const path = () => { c.beginPath(); c.moveTo(tx0 - w0, ty0); c.lineTo(tx0 + w0, ty0); c.lineTo(bx + w1, by); c.lineTo(bx - w1, by); c.closePath(); };
      const g = c.createLinearGradient(0, ty0, 0, by); g.addColorStop(0, rgba(cn.c, cn.a * 1.4)); g.addColorStop(0.55, rgba(cn.c, cn.a * 0.55)); g.addColorStop(1, rgba(cn.c, 0.02));
      c.fillStyle = g; path(); c.fill();
      if (St.q > 1 && noise) smokeIn(c, cn.c, cn.a * 1.8, St.smokeT * 0.25 + cn.i * 90, St.smokeT * 0.55, sh * 0.55, path, 'lighter');
      c.save(); c.translate(bx, by); c.scale(1, 0.22); const pg = c.createRadialGradient(0, 0, 0, 0, 0, w1 * 1.3); pg.addColorStop(0, rgba(cn.c, cn.a * 1.5)); pg.addColorStop(1, rgba(cn.c, 0)); c.fillStyle = pg; c.fillRect(-w1 * 1.3, -w1 * 1.3, w1 * 2.6, w1 * 2.6); c.restore();
      if (St.q > 0) St.flares.push([tx0, ty0 + 2 * u, 0.45, cn.c]);
    }
    for (const ry of hd.rays || []) {
      const shm = 0.75 + 0.25 * Math.sin(t * 0.013 + ry.x);
      const x0 = X(R.cx + ry.x), x1 = X(R.cx + ry.x + ry.w), y0 = Y(0), y1 = Y(205), x2 = X(R.cx + ry.x + ry.skew + ry.w * 2.2), x3 = X(R.cx + ry.x + ry.skew);
      const path = () => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y0); c.lineTo(x2, y1); c.lineTo(x3, y1); c.closePath(); };
      const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, rgba(ry.c, ry.a * shm)); g.addColorStop(1, rgba(ry.c, 0));
      c.fillStyle = g; path(); c.fill();
      if (St.q > 1 && noise) smokeIn(c, ry.c, ry.a * 1.6, St.smokeT * 0.15 + ry.x, -St.smokeT * 0.1, sh * 0.6, path, 'lighter');
    }
    if (hd.spots) for (let i = 0; i < hd.spots; i++) {
      const sx = R.cx + Math.sin(t * 0.011 + i * 2.1) * 130, top = XW(R.cx + (i ? 90 : -90)), y0 = Y(0), bx = X(sx), by = Y(160), w = 34 * u;
      const path = () => { c.beginPath(); c.moveTo(top - 4 * u, y0); c.lineTo(top + 4 * u, y0); c.lineTo(bx + w, by); c.lineTo(bx - w, by); c.closePath(); };
      const g = c.createLinearGradient(0, y0, 0, by); g.addColorStop(0, rgba('255,240,200', 0.18)); g.addColorStop(1, rgba('255,240,200', 0.03));
      c.fillStyle = g; path(); c.fill();
      if (St.q > 1 && noise) smokeIn(c, '255,236,200', 0.22, St.smokeT * 0.2 + i * 70, St.smokeT * 0.3, sh * 0.6, path, 'lighter');
      c.save(); c.translate(bx, by); c.scale(1, 0.22); const pg = c.createRadialGradient(0, 0, 0, 0, 0, w * 1.3); pg.addColorStop(0, rgba('255,240,200', 0.2)); pg.addColorStop(1, rgba('255,240,200', 0)); c.fillStyle = pg; c.fillRect(-w * 1.3, -w * 1.3, w * 2.6, w * 2.6); c.restore();
      if (St.q > 0) St.flares.push([top, y0 + 3 * u, 1.2, '255,236,200']);
    }
    c.restore();
  }
  function weather(c, hd, X, Y, u, t, sw, sh) {
    const w = hd.weather, P = St.wx, W = R.W, ts = St.ts;
    if (!w) return;
    c.save();
    if (w === 'rain') {
      const neon = (hd.lights || []).filter(l => l.f && !l.pool);
      while (P.length < (St.q > 1 ? 160 : 80)) {
        const d = { x: Math.random() * (W + 60), y: Math.random() * 216, v: 6 + Math.random() * 3, l: 5 + Math.random() * 5, z: 0.6 + Math.random() * 0.8, col: '180,200,255' };
        for (const L of neon) if (Math.abs(d.x - (R.cx + L.x)) < L.r * 0.7 && Math.random() < 0.7) { d.col = L.c; break; }
        P.push(d);
      }
      c.lineCap = 'round';
      for (const d of P) {
        d.y += d.v * d.z * ts; d.x -= 1.4 * d.z * ts;
        if (d.y > 156 + (d.z - 0.6) * 60) { if (Math.random() < 0.3) St.fx.push({ k: 'ring', x: d.x, y: d.y, t: 0, life: 10, r: 3 * d.z, c: '170,190,255', w: 0.5 }); d.y = -10; d.x = Math.random() * (W + 60); }
        c.strokeStyle = rgba(d.col, 0.22 + d.z * 0.2); c.lineWidth = 0.35 * u * d.z + 0.4;
        const len = d.l * (ts < 1 ? 0.45 : 1);
        c.beginPath(); c.moveTo(X(d.x), Y(d.y)); c.lineTo(X(d.x + 1.4 * len * 0.2), Y(d.y - len)); c.stroke();
      }
    } else if (w === 'leaves') {
      while (P.length < 16) P.push({ x: Math.random() * W, y: -10 - Math.random() * 200, ph: Math.random() * 6, s: 0.6 + Math.random() * 0.8, c: Math.random() < 0.5 ? '216,58,36' : '240,122,48' });
      for (const l of P) {
        l.y += 0.35 * l.s * ts; l.x += (0.25 * l.s + Math.sin(t * 0.03 + l.ph) * 0.45) * ts; if (l.y > 216) { l.y = -8; l.x = Math.random() * W; }
        c.save(); c.translate(X(l.x), Y(l.y)); c.rotate(t * 0.04 + l.ph); c.scale(1, Math.cos(t * 0.05 + l.ph)); c.fillStyle = rgba(l.c, 0.95);
        c.beginPath(); c.ellipse(0, 0, 1.8 * u * l.s, 0.9 * u * l.s, 0, 0, TAU); c.fill(); c.restore();
      }
    } else if (w === 'motes' || w === 'gold') {
      while (P.length < 40) P.push({ x: Math.random() * W, y: 10 + Math.random() * 170, v: 0.03 + Math.random() * 0.08, ph: Math.random() * 6 });
      c.globalCompositeOperation = 'lighter';
      for (const p of P) {
        p.y -= p.v * ts; p.x += Math.sin(t * 0.01 + p.ph) * 0.06 * ts; if (p.y < 4) p.y = 186;
        const a = 0.35 + 0.35 * Math.sin(t * 0.05 + p.ph); c.fillStyle = rgba(w === 'gold' ? '255,215,140' : '255,236,200', a);
        c.beginPath(); c.arc(X(p.x), Y(p.y), 0.45 * u, 0, TAU); c.fill();
      }
    } else if (w === 'mist' || w === 'smoke') {
      while (P.length < 6) P.push({ x: Math.random() * W, y: w === 'mist' ? 70 + Math.random() * 40 : 60 + Math.random() * 130, r: 50 + Math.random() * 60, v: (Math.random() < 0.5 ? -1 : 1) * (0.06 + Math.random() * 0.1) });
      const col = w === 'mist' ? '235,240,250' : '60,44,34';
      for (const p of P) {
        p.x += p.v * ts; if (p.x < -80) p.x = W + 80; if (p.x > W + 80) p.x = -80;
        const x = X(p.x), y = Y(p.y), r = p.r * u, g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rgba(col, w === 'mist' ? 0.16 : 0.22)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    c.restore();
  }

  /* ---------------- fighters: shadows, reflections, rim light ---------------- */
  function silhouette(set, fr, color) {
    const w = set.slot;
    if (scr.width !== w) { scr.width = scr.height = w; }
    scc.globalCompositeOperation = 'source-over'; scc.clearRect(0, 0, w, w);
    scc.drawImage(fr.cv, fr.x, fr.y, w, w, 0, 0, w, w);
    scc.globalCompositeOperation = 'source-in'; scc.fillStyle = color; scc.fillRect(0, 0, w, w);
    scc.globalCompositeOperation = 'source-over';
    return scr;
  }
  // coloured rim + soft spill from a light in direction (lx, ly) (screen space, normalised)
  function rim(c, set, fr, gx, gy, face, u, lx, ly, col, inten, spill, wid) {
    const w = set.slot, S = u / set.k, vx = lx * face, vy = ly, k = wid || 2;
    if (rimA.width !== w) { rimA.width = rimA.height = w; rimB.width = rimB.height = w; }
    rax.globalCompositeOperation = 'source-over'; rax.clearRect(0, 0, w, w);
    rax.drawImage(fr.cv, fr.x, fr.y, w, w, 0, 0, w, w);
    rax.globalCompositeOperation = 'source-in'; rax.fillStyle = 'rgb(' + col + ')'; rax.fillRect(0, 0, w, w);
    rax.globalCompositeOperation = 'destination-out'; rax.drawImage(fr.cv, fr.x, fr.y, w, w, -vx * k, -vy * k, w, w);
    rax.globalCompositeOperation = 'source-over';
    c.save(); c.imageSmoothingEnabled = !!set.paint; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, inten);
    c.translate(gx, 0); c.scale(face, 1);
    c.drawImage(rimA, 0, 0, w, w, -SP.OX * u, gy - SP.OY * u, w * S, w * S);
    if (spill) {
      rbx.globalCompositeOperation = 'source-over'; rbx.clearRect(0, 0, w, w); rbx.drawImage(fr.cv, fr.x, fr.y, w, w, 0, 0, w, w);
      rbx.globalCompositeOperation = 'source-in';
      const cx = SP.OX * set.k, cy = (SP.OY - 32) * set.k, g = rbx.createLinearGradient(cx + vx * w * 0.32, cy + vy * w * 0.32, cx - vx * w * 0.2, cy - vy * w * 0.2);
      g.addColorStop(0, 'rgba(' + col + ',1)'); g.addColorStop(1, 'rgba(' + col + ',0)'); rbx.fillStyle = g; rbx.fillRect(0, 0, w, w);
      rbx.globalCompositeOperation = 'source-over';
      c.globalAlpha = Math.min(1, inten * spill); c.drawImage(rimB, 0, 0, w, w, -SP.OX * u, gy - SP.OY * u, w * S, w * S);
    }
    c.restore();
  }
  St.rim = rim;
  function lightFighter(c, f, fr, gx, gy, hd, u, t) {
    if (St.q < 1 || f.set.k < 2) return;
    const fxw = R.cx + f.x, fyw = R.ground - f.h - 32, list = [];
    if (hd.key) {
      const K0 = hd.key, d0 = Math.hypot(K0.x - fxw, K0.y - fyw) || 1;
      rim(c, f.set, fr, gx, gy, f.face, u, (K0.x - fxw) / d0, (K0.y - fyw) / d0, K0.c, K0.rim * (0.92 + 0.08 * Math.sin(t * 0.13)), 0.3, 3);
      const rs = (hd.keyRims || []).map(r => { const dx = r.x - fxw, dy = r.y - fyw, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d, r.c, r.a * Math.max(0.35, 1 - d / 420)]; }).sort((a, b) => b[3] - a[3]);
      for (let i = 0; i < Math.min(St.q > 1 ? 2 : 1, rs.length); i++) rim(c, f.set, fr, gx, gy, f.face, u, rs[i][0], rs[i][1], rs[i][2], rs[i][3], 0);
      const FL = St.flashL;
      if (FL && FL.a > 0.05) { const dx = R.cx + FL.x - fxw, dy = R.ground + FL.y - fyw, d = Math.hypot(dx, dy) || 1; rim(c, f.set, fr, gx, gy, f.face, u, dx / d, dy / d, FL.c, FL.a * 1.3 * Math.max(0.3, 1 - d / 90), 0.5, 3); }
      return;
    }
    for (const L of hd.lights || []) {
      if (L.pool) continue;
      const [lx, ly] = lightPos(L, t, hd.hz || 88), dx = lx - fxw, dy = ly - fyw, d = Math.hypot(dx, dy) || 1;
      const inten = L.a * 2.4 * Math.max(0, 1 - d / (L.r * 2.6)) * (L.f ? 0.85 + 0.15 * Math.sin(t * 0.21 + L.x) : 1);
      if (inten > 0.04) list.push([dx / d, dy / d, L.c, inten]);
    }
    for (const cn of hd.cones || []) {
      const swing = cn.sw ? Math.sin(t * 0.03 + cn.i) * 4 : 0, lx = R.cx + cn.x + swing, dx = lx - fxw, dy = cn.y - fyw, d = Math.hypot(dx, dy) || 1;
      const inten = cn.a * 5 * Math.max(0, 1 - Math.abs(dx) / (cn.w1 * 1.6));
      if (inten > 0.04) list.push([dx / d, dy / d, cn.c, inten]);
    }
    list.sort((a, b) => b[3] - a[3]);
    const n = St.q > 1 ? 2 : 1;
    for (let i = 0; i < Math.min(n, list.length); i++) { const L = list[i]; rim(c, f.set, fr, gx, gy, f.face, u, L[0], L[1], L[2], L[3], i === 0 ? 0.32 : 0); }
    for (const D of hd.rims || []) { const m = Math.hypot(D.dx, D.dy) || 1; rim(c, f.set, fr, gx, gy, f.face, u, D.dx / m, D.dy / m, D.c, D.a, 0); }
  }

  /* ======================= KUMITE 1988 · living motion ======================= */
  // ---- loose parts: verlet chains hanging from the painted body — belt tails, long hair, dreads, a ponytail, ribbons
  function softSpec(f) {
    const ap = f.def.look, P = f.set.painter, o = ap.outfit, out = [];
    if (!P || !f.set.soft) return out;
    if (o === 'gi' || o === 'pants' || o === 'tank') {
      out.push({ at: 'knot', off: [0.45, 0.25], len: 5.6, n: 5, w0: 1.25, w1: 1.05, col: P.belt, kind: 'belt', st: 0.13, rest: [0.16, 1] });
      out.push({ at: 'knot', off: [-0.25, 0.3], len: 4.7, n: 4, w0: 1.1, w1: 0.95, col: P.belt, kind: 'belt', st: 0.13, rest: [-0.05, 1], dark: 1 });
    }
    const H = (hx, hy, len, n, w0, w1, kind, st, rest) => out.push({ at: 'head', h: [hx, hy], len, n, w0, w1, col: P.hair, kind, behind: 1, st, rest });
    if (ap.hair === 'long') { H(-0.6, -0.86, 6.6, 5, 1.8, 0.55, 'hair', 0.06, [-0.28, 1]); H(-0.95, -0.52, 7.0, 5, 1.9, 0.5, 'hair', 0.06, [-0.34, 1]); H(-1.12, -0.1, 6.2, 5, 1.7, 0.45, 'hair', 0.06, [-0.3, 1]); H(-1.05, 0.3, 5.0, 4, 1.4, 0.45, 'hair', 0.07, [-0.18, 1]); }
    if (ap.hair === 'pony') H(-1.02, -0.62, 7.4, 6, 1.5, 0.3, 'pony', 0.045, [-0.5, 1]);
    if (ap.hair === 'locs') for (let j = 0; j < 7; j++) H(-0.3 - j * 0.13, -1.02 + j * 0.22, 4.6 + (j % 3) * 1.0, 5, 0.82, 0.62, 'loc', 0.06, [-0.08 - (j % 3) * 0.2, 1]);
    if (ap.armbands) for (const arm of ['na', 'fa']) out.push({ at: arm, len: 2.6, n: 3, w0: 0.5, w1: 0.32, col: null, kind: 'ribbon', st: 0.05, rest: [-0.35, 1], arm });
    if (ap.band) H(-1.03, -0.5, 3.4, 4, 0.36, 0.26, 'cord', 0.08, [-0.65, 1]);
    return out;
  }
  // the render transform the body gets (fx: squash, shake, tumble) — applied to the anchors, undone when drawing
  function bodyXf(f, fx) {
    const bx = R.cx + f.x, by = R.ground - f.h, ox = fx ? fx.ox || 0 : 0, oy = fx ? fx.oy || 0 : 0, py = fx ? fx.py || 0 : 0, rot = fx ? fx.rot || 0 : 0;
    return { bx, by, ox, oy, py, rot, c: Math.cos(rot), s: Math.sin(rot), face: f.face };
  }
  function toWorld(T, q) {
    const x = T.bx + q[0] * T.face, y = T.by + q[1];
    if (!T.rot) return [x + T.ox, y + T.oy];
    const dx = x - T.bx, dy = y - T.by - T.py;
    return [T.bx + T.ox + dx * T.c - dy * T.s, T.by + T.oy + T.py + dx * T.s + dy * T.c];
  }
  function toSprite(T, q, k) {
    let wx = q[0] - T.ox, wy = q[1] - T.oy;
    if (T.rot) { const dx = wx - T.bx, dy = wy - T.by - T.py; wx = T.bx + dx * T.c + dy * T.s; wy = T.by + T.py - dx * T.s + dy * T.c; }
    return [(SP.OX + (wx - T.bx) * T.face) * k, (SP.OY + (wy - T.by)) * k];
  }
  const ENV = { dojo: {}, garden: { wind: 0.012 }, temple: { wind: 0.006, wet: 0.5 }, hk: { wind: 0.008, wet: 1 }, pit: {}, dawn: {}, final: {} };
  function softStep(f, ts) {
    if (!f || !f.set || !f.set.soft || !f.pose) return;
    let S0 = f.soft;
    if (!S0) S0 = f.soft = { ch: softSpec(f).map(sp => ({ sp, p: null, a: null })) };
    if (!S0.ch.length) return;
    const p = f.pose(false); if (!p) return;
    const pose = p.sim || p.rp, s = SP.skeleton(pose, f.set.b), P = f.set.painter, F = s.f > 0 ? 1 : -1, face = f.face;
    const T = bodyXf(f, f.fx ? f.fx() : null), env = ENV[St.lastArena] || {};
    S0.s = s; S0.T = T;
    let knot = null;
    const g = 0.12 * (1 + (env.wet || 0) * 0.3) * ts * ts, damp = Math.pow(env.wet ? 0.86 : 0.9, ts);
    const wind = (env.wind || 0) * (0.55 + 0.45 * Math.sin(St.t * 0.021 + f.order * 2)) * ts;
    for (const C of S0.ch) {
      const sp = C.sp; let a;
      if (sp.at === 'knot') { if (!knot) knot = P.knotAt(s); a = [knot[0] + sp.off[0] * F, knot[1] + sp.off[1]]; }
      else if (sp.at === 'head') a = P.headPt(s, pose, sp.h[0], sp.h[1]);
      else { const A = s[sp.at]; a = [A.so[0] + (A.el[0] - A.so[0]) * 0.38, A.so[1] + (A.el[1] - A.so[1]) * 0.38]; }
      const A0 = toWorld(T, a), seg = sp.len / (sp.n - 1), rl = Math.hypot(sp.rest[0], sp.rest[1]), rw = [sp.rest[0] / rl * face * F, sp.rest[1] / rl];
      if (!C.p || Math.hypot(A0[0] - C.a[0], A0[1] - C.a[1]) > 9) { C.p = []; for (let j = 0; j < sp.n; j++) { const q = [A0[0] + rw[0] * seg * j, A0[1] + rw[1] * seg * j]; C.p.push([q[0], q[1], q[0], q[1]]); } }
      C.a = A0;
      const N = C.p; N[0][0] = N[0][2] = A0[0]; N[0][1] = N[0][3] = A0[1];
      for (let j = 1; j < sp.n; j++) { const q = N[j]; let vx = (q[0] - q[2]) * damp, vy = (q[1] - q[3]) * damp; const v = Math.hypot(vx, vy); if (v > 5) { vx *= 5 / v; vy *= 5 / v; } q[2] = q[0]; q[3] = q[1]; q[0] += vx + wind * (0.6 + j * 0.2); q[1] += vy + g; }
      for (let it = 0; it < 3; it++) for (let j = 1; j < sp.n; j++) {
        const A = N[j - 1], B = N[j], dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1e-6, e = (d - seg) / d;
        if (j === 1) { B[0] -= dx * e; B[1] -= dy * e; } else { B[0] -= dx * e * 0.5; B[1] -= dy * e * 0.5; A[0] += dx * e * 0.5; A[1] += dy * e * 0.5; }
      }
      const st = Math.min(1, sp.st * ts);
      for (let j = 1; j < sp.n; j++) {
        const A = N[j - 1], B = N[j]; B[0] += (A[0] + rw[0] * seg - B[0]) * st; B[1] += (A[1] + rw[1] * seg - B[1]) * st;
        if (B[1] > R.ground - 0.3) B[1] = R.ground - 0.3;
        const fw = (B[0] - A0[0]) * face * F; // hair never sweeps across the face; belt tails never through the legs
        if (sp.at === 'head' && fw > 0.5) B[0] -= (fw - 0.5) * face * F;
        if (sp.at === 'knot' && fw < -1.4) B[0] -= (fw + 1.4) * face * F;
      }
    }
  }
  St.softStep = softStep;
  // a tapered ribbon through the chain, with a dark contour, lit edge and the cloth's or hair's own tone
  function ribbon(x, pts, w0, w1, fillS, ol, hi, hiW) {
    const n = pts.length, L = [], Rr = [];
    for (let j = 0; j < n; j++) {
      const a = pts[Math.max(0, j - 1)], b = pts[Math.min(n - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, w = (w0 + (w1 - w0) * j / (n - 1)) / 2;
      L.push([pts[j][0] + nx * w, pts[j][1] + ny * w]); Rr.push([pts[j][0] - nx * w, pts[j][1] - ny * w]);
    }
    const path = () => { x.beginPath(); x.moveTo(L[0][0], L[0][1]); for (let j = 1; j < n; j++) { const m0 = [(L[j - 1][0] + L[j][0]) / 2, (L[j - 1][1] + L[j][1]) / 2]; x.quadraticCurveTo(L[j - 1][0], L[j - 1][1], m0[0], m0[1]); } x.lineTo(L[n - 1][0], L[n - 1][1]); x.lineTo(Rr[n - 1][0], Rr[n - 1][1]); for (let j = n - 2; j >= 0; j--) { const m0 = [(Rr[j + 1][0] + Rr[j][0]) / 2, (Rr[j + 1][1] + Rr[j][1]) / 2]; x.quadraticCurveTo(Rr[j + 1][0], Rr[j + 1][1], m0[0], m0[1]); } x.lineTo(Rr[0][0], Rr[0][1]); x.closePath(); };
    if (ol) { path(); x.lineWidth = ol * 2; x.lineJoin = 'round'; x.strokeStyle = 'rgba(26,12,10,0.88)'; x.stroke(); }
    path(); x.fillStyle = fillS; x.fill();
    if (hi) { x.beginPath(); x.moveTo((pts[0][0] + L[0][0]) / 2, (pts[0][1] + L[0][1]) / 2); for (let j = 1; j < n; j++) x.lineTo((pts[j][0] * 2 + L[j][0]) / 3, (pts[j][1] * 2 + L[j][1]) / 3); x.lineWidth = hiW; x.lineCap = 'round'; x.strokeStyle = hi; x.stroke(); }
  }
  let sfc = null, sfx = null;
  function drawSoft(x, f, k, w) {
    const S0 = f.soft; if (!S0 || !S0.ch.length || !S0.T || !S0.s) return;
    if (!sfc) { sfc = cnv(w, w); sfx = sfc.getContext('2d'); }
    if (sfc.width !== w) { sfc.width = sfc.height = w; }
    const T = S0.T, farArm = S0.s.f > 0 ? 'fa' : 'na', ol = Math.max(1, k * 0.4), P = f.set.painter;
    for (const pass of [1, 0]) {
      const y = pass ? sfx : x; let any = false;
      if (pass) { sfx.setTransform(1, 0, 0, 1, 0, 0); sfx.clearRect(0, 0, w, w); }
      for (const C of S0.ch) {
        const sp = C.sp; if (!C.p) continue;
        const behind = sp.kind === 'ribbon' ? sp.arm === farArm : !!sp.behind;
        if (behind !== !!pass) continue; any = true;
        const pts = C.p.map(q => toSprite(T, q, k)), a0 = pts[0], a1 = pts[pts.length - 1];
        if (sp.kind === 'belt') {
          const tn = sp.col, g = y.createLinearGradient(a0[0], a0[1], a1[0], a1[1]); g.addColorStop(0, sp.dark ? tn.sh : tn.mid); g.addColorStop(1, sp.dark ? tn.deep : tn.base);
          ribbon(y, pts, sp.w0 * k, sp.w1 * k, g, ol, tn.soft, 0.22 * k);
          const e = pts[pts.length - 1], e2 = pts[pts.length - 2], d = Math.hypot(e[0] - e2[0], e[1] - e2[1]) || 1; // the stitched end of the belt
          y.beginPath(); y.moveTo(e[0] - (e[0] - e2[0]) / d * 0.9 * k, e[1] - (e[1] - e2[1]) / d * 0.9 * k); y.lineTo(e[0], e[1]); y.lineWidth = sp.w1 * k * 0.9; y.lineCap = 'butt'; y.strokeStyle = tn.hi; y.globalAlpha = 0.35; y.stroke(); y.globalAlpha = 1;
        } else if (sp.kind === 'ribbon') {
          ribbon(y, pts, sp.w0 * k, sp.w1 * k, '#b81c20', ol * 0.8, 'rgba(255,220,200,0.35)', 0.12 * k);
        } else if (sp.kind === 'cord') {
          ribbon(y, pts, sp.w0 * k, sp.w1 * k, P.accent, ol * 0.7, '#b01818', 0.1 * k);
        } else {
          const tn = sp.col, g = y.createLinearGradient(a0[0], a0[1], a1[0], a1[1]); g.addColorStop(0, tn.base); g.addColorStop(0.55, tn.base); g.addColorStop(1, tn.deep);
          ribbon(y, pts, sp.w0 * k, sp.w1 * k, g, ol, sp.kind === 'loc' ? tn.hi : 'rgba(255,240,220,0.22)', (sp.kind === 'loc' ? 0.16 : 0.12) * k);
          if (sp.kind === 'hair' || sp.kind === 'pony') { // a few strands along the lock
            y.lineCap = 'round'; y.lineWidth = 0.08 * k;
            for (const o2 of [-0.25, 0.2]) { y.beginPath(); for (let j = 0; j < pts.length; j++) { const q = pts[j], q2 = pts[Math.min(pts.length - 1, j + 1)], q0 = pts[Math.max(0, j - 1)], dx = q2[0] - q0[0], dy = q2[1] - q0[1], dd = Math.hypot(dx, dy) || 1, ww = (sp.w0 + (sp.w1 - sp.w0) * j / (pts.length - 1)) * k * o2; const X0 = q[0] - dy / dd * ww, Y0 = q[1] + dx / dd * ww; if (j) y.lineTo(X0, Y0); else y.moveTo(X0, Y0); } y.strokeStyle = o2 < 0 ? css2(tn.deep, 0.6) : 'rgba(255,236,214,0.18)'; y.stroke(); }
          }
          if (sp.kind === 'pony') { const q = pts[0], q1 = pts[1]; y.beginPath(); y.ellipse(q[0] + (q1[0] - q[0]) * 0.25, q[1] + (q1[1] - q[1]) * 0.25, 0.55 * k, 0.4 * k, Math.atan2(q1[1] - q[1], q1[0] - q[0]), 0, TAU); y.fillStyle = '#c8202a'; y.fill(); }
        }
      }
      if (pass && any) { x.save(); x.globalCompositeOperation = 'destination-over'; x.drawImage(sfc, 0, 0); x.restore(); }
    }
  }
  const css2 = (c, a) => { if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; } return c.replace(/^rgb\(/, 'rgba(').replace(/\)$/, ',' + a + ')'); };
  // ---- the live sprite: the cached painting (two, cross-faded, for the exact moment) with the loose parts on it
  const LV = [];
  function liveFrame(i, f, p) {
    const set = f.set, w = set.slot, k = set.k, A = set.frame(p.rk, p.rp);
    let B = null;
    if (p.rk2) { const PB = K.Paint && K.Paint.budget; if (set.has(p.rk2) || !PB || PB.n < PB.max) { B = set.frame(p.rk2, p.rp2); if (B === A) B = null; } }
    const soft = f.soft && f.soft.ch && f.soft.ch.length && f.soft.T;
    if (!B && !soft) return A;
    let L = LV[i]; if (!L) { const cv = cnv(w, w); L = LV[i] = { cv, x: cv.getContext('2d') }; }
    if (L.cv.width !== w) { L.cv.width = L.cv.height = w; }
    const x = L.x; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, w, w);
    if (B) {
      x.globalAlpha = 1 - p.rt; x.drawImage(A.cv, A.x, A.y, w, w, 0, 0, w, w);
      x.globalAlpha = p.rt; x.globalCompositeOperation = 'lighter'; x.drawImage(B.cv, B.x, B.y, w, w, (p.sh2 || 0) * k, 0, w, w);
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    } else x.drawImage(A.cv, A.x, A.y, w, w, 0, 0, w, w);
    if (soft) drawSoft(x, f, k, w);
    return { cv: L.cv, x: 0, y: 0, live: 1 };
  }
  // ---- strike arcs: the path of the fist or the foot, a smear of light behind the fastest part of a strike
  function arcStep(f) {
    if (!f || !f.set || !f.set.paint || !f.pose) return;
    const A = f.arc || (f.arc = { p: [], fade: 0, kind: 'p', heavy: 0 });
    const m = f.move, snap = m ? (m.snap || (m.snap = (() => { let t = 0, last = 0; for (const k of m.keys) { if (k[2] === 's') last = k[1]; t += k[1]; } return Math.max(3, last); })())) : 0;
    if (f.state === 'attack' && m && f.mt >= m.aStart - snap && f.mt <= m.aEnd) {
      const p = f.pose(false), s = SP.skeleton(p.sim || p.rp, f.set.b), L = s[m.limb], T = bodyXf(f, f.fx ? f.fx() : null);
      const q = toWorld(T, m.limb === 'na' || m.limb === 'fa' ? L.fi : L.toe);
      if (A.serial !== f.moveSerial) { A.p.length = 0; A.serial = f.moveSerial; }
      A.p.push(q); if (A.p.length > 5) A.p.shift(); A.fade = 1; A.kind = m.kind; A.heavy = m.dmg >= 14 ? 1 : 0;
    } else if (A.fade > 0) { A.fade -= 0.34 * St.ts; if (A.p.length > 2) A.p.shift(); if (A.fade <= 0) A.p.length = 0; }
  }
  function drawArcs(c, fs, X, Y, u, hd) {
    if (St.q < 1) return;
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
    const col = hd && hd.key ? mixc('255,244,228', hd.key.c, 0.3) : '255,244,228';
    for (const f of fs) {
      const A = f && f.arc; if (!A || A.p.length < 3 || A.fade <= 0) continue;
      const raw = A.p.map(q => [X(q[0]), Y(q[1])]);
      let len = 0; for (let j = 1; j < raw.length; j++) len += Math.hypot(raw[j][0] - raw[j - 1][0], raw[j][1] - raw[j - 1][1]);
      if (len < 7 * u) continue; // no smear for a slow limb
      const pts = []; // a smooth curve through the recorded positions (Catmull-Rom)
      for (let j = 0; j < raw.length - 1; j++) { const p0 = raw[Math.max(0, j - 1)], p1 = raw[j], p2 = raw[j + 1], p3 = raw[Math.min(raw.length - 1, j + 2)]; for (let e = 0; e < 4; e++) { const t2 = e / 4, t3 = t2 * t2, t4 = t3 * t2; pts.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t2 + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t3 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t4), 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t2 + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t3 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t4)]); } }
      pts.push(raw[raw.length - 1]); const n = pts.length;
      const W = (A.kind === 'k' ? (A.heavy ? 5 : 3.8) : 2.6) * u, Lf = [], Rt = [];
      for (let j = 0; j < n; j++) {
        const a = pts[Math.max(0, j - 1)], b = pts[Math.min(n - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, ww = W * Math.pow(j / (n - 1), 1.4) / 2;
        Lf.push([pts[j][0] - dy / d * ww, pts[j][1] + dx / d * ww]); Rt.push([pts[j][0] + dy / d * ww, pts[j][1] - dx / d * ww]);
      }
      const g = c.createLinearGradient(pts[0][0], pts[0][1], pts[n - 1][0], pts[n - 1][1]);
      g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.5, rgba(col, 0.16 * A.fade)); g.addColorStop(1, rgba(col, 0.55 * A.fade));
      c.beginPath(); c.moveTo(Lf[0][0], Lf[0][1]); for (let j = 1; j < n; j++) c.lineTo(Lf[j][0], Lf[j][1]); for (let j = n - 1; j >= 0; j--) c.lineTo(Rt[j][0], Rt[j][1]); c.closePath(); c.fillStyle = g; c.fill();
    }
    c.restore();
  }
  // ---- the floor answers the feet: water, dust, grit, leaves — whatever the arena is made of
  const MAT = { dojo: 'mat', garden: 'wood', temple: 'wet', hk: 'wet', pit: 'dirt', dawn: 'wood', final: 'carpet' };
  St.contact = function (x, kind, dir) {
    const mat = St.cineFor(St.lastArena) ? MAT[St.lastArena] : null;
    const big = kind === 'thud' ? 1 : kind === 'land' || kind === 'slide' ? 0.6 : kind === 'dash' || kind === 'roll' ? 0.4 : kind === 'jump' ? 0.3 : 0.15, y = R.ground;
    if (!mat) { if (kind !== 'step' && kind !== 'jump') St.burst(x, y, 'dust', kind === 'thud' ? 12 : kind === 'land' ? 4 : 6); return; }
    const P = o => St.fx.push(Object.assign({ x, y, t: 0 }, o)), q = St.q, d = dir || 0;
    if (mat === 'wet') {
      P({ k: 'ripple', life: 30 + big * 26, r: 5 + big * 16, c: '206,226,255', w: 0.8 + big * 0.6 });
      if (big > 0.3) P({ k: 'ripple', life: 40 + big * 20, r: 9 + big * 24, c: '206,226,255', w: 0.6, d: 4 });
      const nn = Math.round((3 + big * 18) * (q > 0 ? 1 : 0.5));
      for (let i = 0; i < nn; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2 + d * 0.3, sp = (0.6 + Math.random() * 1.4) * (0.6 + big * 1.6); P({ k: 'drop', life: 40, x: x + (Math.random() - 0.5) * 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 0.35 + Math.random() * 0.35, c: '214,232,255', floor: y + Math.random() * 2 }); }
      if (big > 0.2) P({ k: 'mist', life: 20 + big * 14, r: 4 + big * 9, c: '200,214,236' });
    } else {
      const col = mat === 'dirt' ? '156,116,82' : mat === 'wood' ? '222,196,160' : mat === 'carpet' ? '214,170,170' : '232,222,204';
      const nn = Math.round((1 + big * 9) * (q > 0 ? 1 : 0.5)), aa = mat === 'dirt' ? 1 : 0.7;
      for (let i = 0; i < nn; i++) P({ k: 'puff', life: 22 + Math.random() * 18 + big * 16, x: x + (Math.random() - 0.5) * (4 + big * 14), vx: (Math.random() - 0.5) * (0.4 + big * 1.6) + d * 0.3, vy: -Math.random() * (0.2 + big * 0.5), r: (1.6 + Math.random() * 2.2) * (0.7 + big), c: col, a: aa });
      if (mat === 'dirt' && big > 0.25) for (let i = 0; i < 6 + big * 10; i++) P({ k: 'grit', life: 30, vx: (Math.random() - 0.5) * 2.4, vy: -0.6 - Math.random() * 1.6 * big, c: '96,70,50', floor: y });
      if (St.lastArena === 'garden' && (big > 0.25 || Math.random() < 0.3)) for (let i = 0; i < 1 + big * 4; i++) P({ k: 'leaf', life: 90 + Math.random() * 40, vx: (Math.random() - 0.5) * 1.2 + d * 0.4, vy: -0.8 - Math.random() * 1.2 * (0.5 + big), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: ['214,92,36', '238,150,48', '180,48,30'][i % 3], floor: y + Math.random() * 3 });
    }
  };
  // ---- the air between the camera and the fighters: out-of-focus motes, leaves, embers, neon bokeh, rain on the lens
  const NEAR = {
    dojo: [['mote', 7, ['255,214,160']]], garden: [['leafN', 4, ['120,40,18', '150,70,20']], ['mote', 4, ['255,190,120']]], temple: [['ember', 6, ['255,150,60', '255,200,120']], ['smoke', 2, ['200,190,210']]],
    hk: [['bokeh', 9, ['255,60,170', '60,220,255', '255,190,80', '255,90,120']], ['streak', 7, ['200,220,255']]], pit: [['smoke', 3, ['120,90,60']], ['mote', 5, ['255,200,140']]],
    dawn: [['mote', 10, ['255,206,140', '255,236,190']]], final: [['bokeh', 8, ['240,244,255', '255,214,140']]]
  };
  St.near = { id: null, p: [] };
  function nearSpawn(kind, cols, sw, sh, fresh) {
    const r = Math.random;
    const o = { kind, c: cols[Math.floor(r() * cols.length)], x: r() * sw, y: fresh ? r() * sh : (kind === 'ember' || kind === 'smoke' ? sh * 1.1 : kind === 'streak' || kind === 'leafN' ? -sh * 0.1 : r() * sh), z: 1.35 + r() * 0.5, ph: r() * 6, rot: r() * 6 };
    o.r = (kind === 'bokeh' ? 0.035 + r() * 0.045 : kind === 'mote' ? 0.008 + r() * 0.02 : kind === 'ember' ? 0.004 + r() * 0.006 : kind === 'smoke' ? 0.25 + r() * 0.2 : kind === 'leafN' ? 0.05 + r() * 0.035 : 0.002) * sh;
    o.vx = (kind === 'leafN' ? 0.6 + r() * 0.8 : (r() - 0.5) * 0.15) * sh / 216; o.vy = (kind === 'streak' ? 5 + r() * 3 : kind === 'leafN' ? 0.5 + r() * 0.5 : kind === 'ember' ? -(0.25 + r() * 0.35) : kind === 'smoke' ? -0.05 : (r() - 0.5) * 0.08) * sh / 216;
    o.a = kind === 'bokeh' ? 0.1 + r() * 0.12 : kind === 'mote' ? 0.18 + r() * 0.22 : kind === 'ember' ? 0.6 + r() * 0.4 : kind === 'smoke' ? 0.07 : kind === 'leafN' ? 0.5 : 0.12;
    return o;
  }
  function nearLayer(c, id, sw, sh, V, u) {
    const cfg = NEAR[id]; if (!cfg || St.q < 1) return;
    const N = St.near;
    if (N.id !== id || N.sw !== sw) { N.id = id; N.sw = sw; N.p = []; for (const [kind, n, cols] of cfg) for (let i = 0; i < n; i++) N.p.push(nearSpawn(kind, cols, sw, sh, true)); N.cx = V.x; }
    const pan = (V.x - N.cx) * u; N.cx = V.x; const ts = St.ts;
    c.save();
    for (let i = 0; i < N.p.length; i++) {
      const p = N.p[i];
      p.x += p.vx * ts - pan * (p.z - 1) + (p.kind === 'leafN' ? Math.sin(St.t * 0.05 + p.ph) * 0.6 * sh / 216 : 0); p.y += p.vy * ts; p.ph += 0.02 * ts;
      const m = p.r * 2 + 20;
      if (p.x < -m) p.x += sw + m * 2; else if (p.x > sw + m) p.x -= sw + m * 2;
      if (p.y > sh + m || p.y < -m * 2) { const cols = cfg.find(q => q[0] === p.kind)[2]; N.p[i] = nearSpawn(p.kind, cols, sw, sh, false); continue; }
      const tw = 0.75 + 0.25 * Math.sin(St.t * 0.04 + p.ph);
      if (p.kind === 'leafN') {
        c.globalCompositeOperation = 'source-over'; c.save(); c.translate(p.x, p.y); c.rotate(p.rot + Math.sin(St.t * 0.03 + p.ph) * 0.8); c.scale(1, 0.45 + 0.35 * Math.sin(St.t * 0.07 + p.ph));
        const g = c.createRadialGradient(0, 0, 0, 0, 0, p.r); g.addColorStop(0, rgba(p.c, p.a)); g.addColorStop(0.55, rgba(p.c, p.a * 0.6)); g.addColorStop(1, rgba(p.c, 0)); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, TAU); c.fill(); c.restore();
      } else if (p.kind === 'smoke') {
        c.globalCompositeOperation = 'source-over'; const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, rgba(p.c, p.a * tw)); g.addColorStop(1, rgba(p.c, 0)); c.fillStyle = g; c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      } else if (p.kind === 'streak') {
        c.globalCompositeOperation = 'lighter'; c.strokeStyle = rgba(p.c, p.a); c.lineWidth = Math.max(1, sh / 400); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 3, p.y - p.vy * 6); c.stroke();
      } else {
        c.globalCompositeOperation = 'lighter'; const a = p.a * (p.kind === 'ember' ? tw : 1), g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        if (p.kind === 'bokeh') { g.addColorStop(0, rgba(p.c, a * 0.5)); g.addColorStop(0.8, rgba(p.c, a)); g.addColorStop(0.92, rgba(p.c, a * 0.6)); g.addColorStop(1, rgba(p.c, 0)); }
        else { g.addColorStop(0, rgba(p.c, a)); g.addColorStop(0.4, rgba(p.c, a * 0.45)); g.addColorStop(1, rgba(p.c, 0)); }
        c.fillStyle = g; c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
    }
    c.restore();
  }
  // ---- the light of a heavy blow: it flares over both fighters and the floor, and the frame punches in
  St.hitLight = function (x, y, heavy) { St.flashL = { x, y, a: heavy ? 1 : 0.55, c: heavy ? '255,222,170' : '255,240,220' }; if (heavy) { St.punch = 4; St.punchAt = [x, y]; } };

  // KUMITE 1988 cinema: the fighter takes the light of the photograph — bright and warm on the side facing its key light,
  // sinking into the room's own colour on the other side and towards the floor
  let rlc = null, rlx = null;
  const mixc = (a, b, t) => { const A = a.split(','), B = b.split(','); return A.map((v, i) => Math.round(+v + (B[i] - v) * t)).join(','); };
  function relit(set, fr, face, K0, fxw, fyw) {
    const w = set.slot, k = set.k;
    if (!rlc) { rlc = cnv(w, w); rlx = rlc.getContext('2d'); }
    if (rlc.width !== w) { rlc.width = rlc.height = w; }
    const x = rlx; x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, w);
    x.drawImage(fr.cv, fr.x, fr.y, w, w, 0, 0, w, w);
    // mostly a split between the side that faces the light and the side that doesn't; a light straight overhead only darkens gently downwards
    const sx = Math.max(-1, Math.min(1, (K0.x - fxw) / 80)), sy = Math.max(-1, Math.min(1, (K0.y - fyw) / 160)) * 0.55, d = Math.hypot(sx, sy) || 1;
    const dx = sx / d * face, dy = sy / d, far = mixc(K0.mid, K0.amb, 0.3 + 0.7 * Math.min(1, Math.abs(sx)));
    const cx = SP.OX * k, cy = (SP.OY - 36) * k, Rr = 30 * k;
    x.globalCompositeOperation = 'multiply';
    const g = x.createLinearGradient(cx + dx * Rr, cy + dy * Rr, cx - dx * Rr, cy - dy * Rr);
    g.addColorStop(0, 'rgb(' + K0.lit + ')'); g.addColorStop(0.5, 'rgb(' + K0.mid + ')'); g.addColorStop(1, 'rgb(' + far + ')');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
    const v = x.createLinearGradient(0, (SP.OY - 20) * k, 0, SP.OY * k); v.addColorStop(0, '#fff'); v.addColorStop(1, 'rgb(' + mixc(K0.foot, '255,255,255', 0.35) + ')');
    x.fillStyle = v; x.fillRect(0, 0, w, w);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(fr.cv, fr.x, fr.y, w, w, 0, 0, w, w);
    if (K0.wash) { x.globalCompositeOperation = 'source-atop'; const h = x.createLinearGradient(cx + dx * Rr, cy + dy * Rr, cx, cy); h.addColorStop(0, 'rgba(' + K0.c + ',' + K0.wash + ')'); h.addColorStop(1, 'rgba(' + K0.c + ',0)'); x.fillStyle = h; x.fillRect(0, 0, w, w); }
    x.globalCompositeOperation = 'source-over';
    return rlc;
  }
  St.relit = relit;
  function drawFighterHD(c, f, i, hd, X, Y, u, t) {
    if (f.set.paint) { c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; drawFighterHD2(c, f, i, hd, X, Y, u, t); c.restore(); }
    else drawFighterHD2(c, f, i, hd, X, Y, u, t);
  }
  function drawFighterHD2(c, f, i, hd, X, Y, u, t) {
    const p = f.pose(false), k = f.set.k, w = f.set.slot, S = u / k;
    const gx = X(R.cx + f.x), gyF = Y(R.ground), gy = Y(R.ground - f.h);
    const OXs = SP.OX * u, OYs = SP.OY * u;
    const fr = f.set.paint ? liveFrame(i, f, p) : f.set.frame(p.rk, p.rp);
    const drawFr = (cc) => { cc.save(); cc.imageSmoothingEnabled = true; cc.imageSmoothingQuality = 'high'; cc.translate(gx, 0); cc.scale(f.face, 1); cc.drawImage(fr.cv, fr.x, fr.y, w, w, -OXs, gy - OYs, w * S, w * S); cc.restore(); };
    // contact shadow
    const hk = Math.max(0.35, 1 - f.h / 70), rw = (f.hw + 7) * u * hk;
    c.save(); c.translate(gx, gyF + 1.2 * u); c.scale(1, 0.24);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rw); g.addColorStop(0, 'rgba(0,0,8,0.55)'); g.addColorStop(1, 'rgba(0,0,8,0)'); c.fillStyle = g; c.fillRect(-rw, -rw, rw * 2, rw * 2); c.restore();
    if (St.q > 0) {
      const sil = silhouette(f.set, fr, 'rgb(0,0,10)');
      const skw = hd.key ? Math.max(-1.6, Math.min(1.6, (R.cx + f.x - hd.key.x) / Math.max(40, R.ground - hd.key.y))) : (hd.light ? hd.light.dx : 0.3);
      c.save(); c.globalAlpha = (hd.key ? 0.42 : 0.26) * hk; c.translate(gx, gyF); c.transform(1, 0, skw, hd.sl || 0.26, 0, 0);
      c.scale(f.face, -1); c.drawImage(sil, 0, 0, w, w, -OXs, -OYs, w * S, w * S); c.restore();
      if (hd.refl && St.q > 1) {
        scc.clearRect(0, 0, w, w); scc.save(); scc.translate(0, w); scc.scale(1, -1); scc.drawImage(fr.cv, fr.x, fr.y, w, w, 0, 0, w, w); scc.restore();
        scc.globalCompositeOperation = 'destination-in'; const fg = scc.createLinearGradient(0, w - SP.OY * k, 0, w - SP.OY * k + 60 * k); fg.addColorStop(0, 'rgba(0,0,0,1)'); fg.addColorStop(1, 'rgba(0,0,0,0)'); scc.fillStyle = fg; scc.fillRect(0, 0, w, w); scc.globalCompositeOperation = 'source-over';
        c.save(); c.globalAlpha = hd.refl * hk; c.translate(gx, gyF + f.h * u); c.scale(f.face, 1);
        const top = -(w - SP.OY * k) * S;
        if (hd.ripple) { const nn = 14, sh2 = w / nn; for (let j = 0; j < nn; j++) c.drawImage(scr, 0, j * sh2, w, sh2, -OXs + Math.sin(t * 0.12 + j * 0.9) * 0.9 * u, top + j * sh2 * S, w * S, sh2 * S + 1); }
        else c.drawImage(scr, 0, 0, w, w, -OXs, top, w * S, w * S);
        c.restore();
      }
    }
    const gh = St.ghosts[i];
    if ((f.state === 'attack' && f.move && !f.set.paint && (f.move.kind === 'k' || f.def.spd > 1.05) && f.mt < f.move.aEnd) || f.state === 'dodge' || (f.state === 'dash' && f.t < 9) || f.state === 'roll') { if (t % 2 === 0) { gh.push({ rk: p.rk, rp: p.rp, x: f.x, h: f.h, face: f.face, life: 8 }); if (gh.length > 4) gh.shift(); } }
    for (let j = gh.length - 1; j >= 0; j--) {
      const e = gh[j]; e.life--; if (e.life <= 0) { gh.splice(j, 1); continue; }
      c.save(); c.globalAlpha = e.life / 8 * 0.22; c.globalCompositeOperation = 'lighter';
      f.set.draw(c, e.rk, e.rp, X(R.cx + e.x), Y(R.ground - e.h), e.face, u); c.restore();
    }
    // secondary motion (squash & stretch, hit shake, bounce, tumble): a render transform around the feet
    const fx = f.fx ? f.fx() : null, moved = fx && (fx.ox || fx.oy || fx.rot || fx.sx !== 1 || fx.sy !== 1);
    const ghL = St.ghosts[i]; void ghL;
    if (moved) {
      c.save(); c.translate(gx + fx.ox * u, gy + fx.oy * u);
      if (fx.rot) { c.translate(0, fx.py * u); c.rotate(fx.rot); c.translate(0, -fx.py * u); }
      c.scale(fx.sx, fx.sy); c.translate(-gx, -gy);
    }
    if (hd.key) {
      const img = relit(f.set, fr, f.face, hd.key, R.cx + f.x, R.ground - f.h - 34), S2 = u / k;
      c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.translate(gx, 0); c.scale(f.face, 1);
      c.drawImage(img, 0, 0, w, w, -OXs, gy - OYs, w * S2, w * S2); c.restore();
    } else if (f.set.paint) drawFr(c); else f.set.draw(c, p.rk, p.rp, gx, gy, f.face, u);
    lightFighter(c, f, fr, gx, gy, hd, u, t);
    if (f.flash > 2) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = f.flash / 6 * 0.7; if (f.set.paint) drawFr(c); else f.set.draw(c, p.rk, p.rp, gx, gy, f.face, u); c.restore(); }
    if (moved) c.restore();
  }

  /* ---------------- the odds board of the Kumite pit ---------------- */
  function board(c, hd, m, XW, Y, u, t) {
    const B = hd.board; if (!B || !m || !m.f || !m.f[1] || St.q < 1) return;
    const x = XW(R.cx + B.x), y = Y(B.y), w = B.w * u, h = B.h * u;
    c.save();
    c.fillStyle = 'rgba(8,4,2,0.9)'; c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(255,170,60,0.55)'; c.lineWidth = Math.max(1, 0.5 * u); c.strokeRect(x, y, w, h);
    c.globalCompositeOperation = 'lighter';
    const fl = 0.85 + 0.15 * Math.sin(t * 0.37) * Math.sin(t * 0.11);
    const led = 'rgba(255,176,48,' + (0.95 * fl).toFixed(3) + ')';
    c.font = Math.round(9 * u) + 'px ' + BRUSH; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = led;
    if (R.kanjiOK('組手')) c.fillText('組手', x + 3 * u, y + 7 * u);
    c.font = '700 ' + Math.round(4.2 * u) + 'px ' + FONT; c.fillText('KUMITE · ODDS', x + 26 * u, y + 7 * u);
    const hp = i => m.f[i].hpMax ? m.f[i].hp / m.f[i].hpMax : 1;
    const pw = i => (m.f[i].def.pow || 1) * (m.f[i].def.vit || 1) * (0.35 + hp(i)) * (m.points ? 1 + m.points[i] * 0.5 : 1);
    const p0 = pw(0) / (pw(0) + pw(1));
    for (let i = 0; i < 2; i++) {
      const nm = m.f[i].def.name.split(' ').slice(-1)[0].replace(/"/g, ''), share = i === 0 ? p0 : 1 - p0;
      const odds = Math.max(1.1, (1 / Math.max(0.05, share))).toFixed(1);
      const yy = y + (16 + i * 9) * u;
      c.fillStyle = led; c.font = '700 ' + Math.round(5 * u) + 'px ' + FONT; c.textAlign = 'left'; c.fillText(nm, x + 3 * u, yy);
      c.textAlign = 'right'; c.fillStyle = i ? 'rgba(255,90,60,' + fl + ')' : led; c.fillText(odds + ' : 1', x + w - 3 * u, yy);
    }
    c.restore();
  }

  /* ---------------- the frame ---------------- */

  /* ---------------- KUMITE 1988 cinema: the arena photographs as the set ----------------
     Each arena's key art becomes the stage. fy = where the fighters stand in the picture, cx = the picture's
     centre line; glows are its lamps (x, y, radius as fractions of the picture, colour, strength, behaviour:
     f = filament flicker, n = neon buzz, p = slow breath); rim = which of them light the fighters. */
  const CINE = {
    dojo: { fy: 0.795, crowd: 0.35, refl: 0.05, sl: 0.2, key: { x: 0.5, y: 0.08, c: '255,196,130', lit: '255,240,216', mid: '222,188,158', amb: '104,72,58', foot: '176,146,126', wash: 0.22, rim: 0.55 }, rims: [[0.04, 0.3, '255,176,100', 0.12], [0.96, 0.3, '255,176,100', 0.12]], glows: [[0.5, 0.16, 0.075, '255,206,140', 0.42, 'f', 1], [0.03, 0.25, 0.04, '255,196,120', 0.4, 'f'], [0.115, 0.335, 0.034, '255,196,120', 0.38, 'f'], [0.18, 0.4, 0.028, '255,196,120', 0.34, 'f'], [0.97, 0.25, 0.04, '255,196,120', 0.4, 'f'], [0.885, 0.335, 0.034, '255,196,120', 0.38, 'f'], [0.815, 0.4, 0.028, '255,196,120', 0.34, 'f']], beam: [0.5, 0.18, 0.012, 0.075, '255,214,160', 0.07], pool: [0.5, 0.79, 0.2, '255,226,180', 0.12] },
    garden: { fy: 0.72, refl: 0.08, sl: 0.34, key: { x: 0.11, y: 0.3, c: '255,168,90', lit: '255,214,168', mid: '198,150,128', amb: '82,52,70', foot: '156,120,116', wash: 0.26, rim: 0.7 }, rims: [[0.93, 0.5, '255,206,140', 0.2]], glows: [[0.11, 0.3, 0.16, '255,180,90', 0.34, 'p', 1], [0.07, 0.57, 0.03, '255,210,140', 0.45, 'f'], [0.93, 0.57, 0.03, '255,210,140', 0.45, 'f'], [0.28, 0.555, 0.02, '255,210,140', 0.4, 'f'], [0.72, 0.555, 0.02, '255,210,140', 0.4, 'f']], pool: [0.45, 0.72, 0.26, '255,200,130', 0.1] },
    temple: { fy: 0.8, refl: 0.16, sl: 0.3, key: { x: 0.5, y: 0.42, c: '255,186,104', lit: '255,222,178', mid: '164,152,172', amb: '58,64,104', foot: '132,128,156', wash: 0.18, rim: 0.6 }, rims: [[0.7, 0.39, '205,222,255', 0.36]], glows: [[0.5, 0.55, 0.06, '255,196,110', 0.45, 'f', 1], [0.04, 0.53, 0.025, '255,70,40', 0.4, 'f'], [0.1, 0.55, 0.022, '255,70,40', 0.36, 'f'], [0.15, 0.58, 0.02, '255,70,40', 0.32, 'f'], [0.96, 0.53, 0.025, '255,70,40', 0.4, 'f'], [0.9, 0.55, 0.022, '255,70,40', 0.36, 'f'], [0.85, 0.58, 0.02, '255,70,40', 0.32, 'f'], [0.7, 0.46, 0.05, '215,230,255', 0.28, 'p', 1]], steam: [[0.5, 0.62, '225,225,235']], pool: [0.5, 0.8, 0.22, '255,200,130', 0.1] },
    hk: { fy: 0.79, crowd: 0.5, refl: 0.3, sl: 0.22, key: { x: 0.14, y: 0.12, c: '255,64,170', lit: '255,214,242', mid: '164,146,198', amb: '58,50,104', foot: '128,116,164', wash: 0.13, rim: 0.65 }, rims: [[0.8, 0.3, '255,200,90', 0.42], [0.29, 0.3, '64,232,255', 0.26]], glows: [[0.14, 0.1, 0.09, '255,50,160', 0.36, 'n', 1], [0.29, 0.3, 0.055, '50,235,255', 0.38, 'n', 1], [0.34, 0.4, 0.032, '255,70,170', 0.32, 'n'], [0.755, 0.3, 0.045, '255,200,60', 0.34, 'n', 1], [0.625, 0.38, 0.028, '255,70,170', 0.3, 'n'], [0.96, 0.15, 0.06, '255,70,170', 0.32, 'n'], [0.07, 0.29, 0.035, '255,220,160', 0.4, 'f'], [0.92, 0.33, 0.035, '255,220,160', 0.4, 'f']], blink: [[0.575, 0.12, '80,255,140'], [0.79, 0.14, '255,60,60']], pools: [[0.3, 0.82, 0.18, '255,60,170', 0.1], [0.72, 0.82, 0.18, '60,220,255', 0.08]] },
    pit: { fy: 0.785, crowd: 0.85, refl: 0.1, sl: 0.1, key: { x: 0.5, y: -0.25, c: '255,206,140', lit: '255,228,188', mid: '192,150,120', amb: '70,48,36', foot: '150,118,96', wash: 0.2, rim: 0.5 }, rims: [[0.23, 0.14, '255,196,120', 0.14], [0.76, 0.14, '255,196,120', 0.14]], glows: [[0.23, 0.14, 0.05, '255,206,130', 0.4, 'f', 1], [0.345, 0.27, 0.038, '255,206,130', 0.38, 'f', 1], [0.655, 0.27, 0.038, '255,206,130', 0.38, 'f', 1], [0.76, 0.14, 0.05, '255,206,130', 0.4, 'f', 1]], sway: [0.5, 0.79, 0.24, '255,210,150', 0.14] },
    dawn: { fy: 0.8, refl: 0.18, sl: 0.34, key: { x: 0.09, y: 0.3, c: '255,180,100', lit: '255,224,172', mid: '198,150,120', amb: '78,52,42', foot: '156,124,104', wash: 0.26, rim: 0.75 }, rims: [[0.66, 0.55, '255,200,120', 0.2]], glows: [[0.09, 0.3, 0.16, '255,186,110', 0.3, 'p', 1], [0.365, 0.55, 0.026, '255,200,120', 0.42, 'f'], [0.66, 0.55, 0.026, '255,200,120', 0.42, 'f']], steam: [[0.6, 0.47, '235,230,225']], pool: [0.42, 0.8, 0.26, '255,196,130', 0.1] },
    final: { fy: 0.775, cx: 0.47, crowd: 0.6, refl: 0, sl: 0.1, key: { x: 0.47, y: -0.2, c: '236,240,255', lit: '250,246,240', mid: '192,160,162', amb: '86,34,42', foot: '150,108,108', wash: 0.16, rim: 0.45 }, rims: [[0.18, 0.19, '240,244,255', 0.34], [0.82, 0.19, '240,244,255', 0.34]], glows: [[0.18, 0.19, 0.035, '255,252,236', 0.5, 'p', 1], [0.82, 0.19, 0.035, '255,252,236', 0.5, 'p', 1], [0.81, 0.62, 0.03, '255,206,110', 0.3, 'p']], flashes: [[0.0, 0.2, 0.55, 0.78], [0.8, 1.0, 0.55, 0.78], [0.2, 0.32, 0.6, 0.74], [0.68, 0.8, 0.6, 0.74]], pool: [0.47, 0.775, 0.2, '255,236,200', 0.12] }
  };
  const CN = { id: null, pw: 0, life: [], steam: [], next: 0 };
  // where the picture sits in the world: full width (with a margin), fighters' feet on its floor line
  function plateRect(cfg) {
    const cx = cfg.cx || 0.5, PW = Math.max(R.W + 18, 486, (R.cx + 8) / cx, (R.W - R.cx + 8) / (1 - cx)), PH = PW * 9 / 16;
    return { PW, PH, x0: R.cx - PW * (cfg.cx || 0.5), y0: R.ground - PH * cfg.fy };
  }
  const pw2w = (P, fx, fy) => [P.x0 + fx * P.PW, P.y0 + fy * P.PH];
  // the picture's key light (and a rim light or two) in world space: it shapes, rims and shadows the fighters
  function cineKeys(cfg, P) {
    if (CN.id === cfg && CN.pw === P.PW && CN.key) return CN;
    const [kx, ky] = pw2w(P, cfg.key.x, cfg.key.y);
    CN.key = Object.assign({}, cfg.key, { x: kx, y: ky });
    CN.rims = (cfg.rims || []).map(r => { const [x, y] = pw2w(P, r[0], r[1]); return { x, y, c: r[2], a: r[3] }; });
    CN.id = cfg; CN.pw = P.PW; return CN;
  }
  function flick(mode, t, i) {
    if (mode === 'n') return 0.78 + 0.16 * Math.sin(t * 0.31 + i * 1.7) * Math.sin(t * 0.13 + i) + (Math.random() < 0.012 ? -0.55 : 0);
    if (mode === 'f') return 0.86 + 0.1 * Math.sin(t * 0.17 + i * 2.3) + 0.05 * Math.sin(t * 0.71 + i) + (Math.random() < 0.004 ? -0.3 : 0);
    return 0.82 + 0.18 * Math.sin(t * 0.02 + i);
  }
  function plate(c, key, P, X, Y, u, sw, sh) {
    const r = K.Art.region(key); if (!r) return false;
    const dx = X(P.x0), dy = Y(P.y0), dw = P.PW * u, dh = P.PH * u;
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(r.img, r.x + 1, r.y + 1, r.w - 2, r.h - 2, dx, dy, dw, dh);
    if (St.dof > 0.02 && St.q > 0) { // focus pulls onto the fighters: the room goes soft behind them
      if (!CN.soft || CN.soft.key !== key) { const cv = cnv(360, 203), x = cv.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(r.img, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 0, 0, 360, 203); CN.soft = { key, cv }; }
      c.globalAlpha = Math.min(1, St.dof) * 0.9; c.drawImage(CN.soft.cv, dx, dy, dw, dh); c.globalAlpha = 1;
    }
    // below the picture: the floor goes on into the dark
    const yb = dy + dh; if (yb < sh) {
      c.drawImage(r.img, r.x + 1, r.y + r.h - 14, r.w - 2, 12, dx, yb - 1, dw, sh - yb + 2);
      const g = c.createLinearGradient(0, yb, 0, sh); g.addColorStop(0, 'rgba(0,0,0,0.15)'); g.addColorStop(1, 'rgba(0,0,0,0.75)'); c.fillStyle = g; c.fillRect(0, yb - 1, sw, sh - yb + 2);
    }
    if (dy > 0) { c.fillStyle = '#000'; c.fillRect(0, 0, sw, dy + 1); }
    c.restore(); return true;
  }
  // the picture breathes: lamps flicker, neon buzzes, a bulb sways, camera flashes, steam rises
  function cineLife(c, cfg, P, X, Y, u, t, sw, sh, ts) {
    c.save(); c.globalCompositeOperation = 'lighter';
    cfg.glows.forEach((g, i) => {
      const [x, y] = pw2w(P, g[0], g[1]), r = g[2] * P.PW * u, a = g[4] * flick(g[5], t, i);
      const gr = c.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r); gr.addColorStop(0, rgba(g[3], a)); gr.addColorStop(0.35, rgba(g[3], a * 0.4)); gr.addColorStop(1, rgba(g[3], 0));
      c.fillStyle = gr; c.fillRect(X(x) - r, Y(y) - r, r * 2, r * 2);
      if (g[6] && St.q > 0 && g[5] !== 'p') St.flares.push([X(x), Y(y), 0.5 * a, g[3]]);
    });
    if (cfg.beam) { // the light you can almost touch, falling from the lamp to the mat
      const b = cfg.beam, [x0, y0] = pw2w(P, b[0], b[1]), y1 = R.ground + 4, w0 = b[2] * P.PW * u, w1 = b[3] * P.PW * u, a = b[5] * flick('f', t, 9);
      const path = () => { c.beginPath(); c.moveTo(X(x0) - w0, Y(y0)); c.lineTo(X(x0) + w0, Y(y0)); c.lineTo(X(x0) + w1, Y(y1)); c.lineTo(X(x0) - w1, Y(y1)); c.closePath(); };
      const g = c.createLinearGradient(0, Y(y0), 0, Y(y1)); g.addColorStop(0, rgba(b[4], a * 1.6)); g.addColorStop(1, rgba(b[4], a * 0.3)); c.fillStyle = g; path(); c.fill();
      if (St.q > 1 && noise) smokeIn(c, b[4], a * 2, St.smokeT * 0.25, St.smokeT * 0.5, sh * 0.55, path, 'lighter');
    }
    const pools = (cfg.pools || []).concat(cfg.pool ? [cfg.pool] : []);
    if (cfg.sway) { const s = cfg.sway; pools.push([s[0] + Math.sin(t * 0.03) * 0.035, s[1], s[2], s[3], s[4] * (0.85 + 0.15 * Math.sin(t * 0.05))]); }
    for (const pl of pools) {
      const [x, y] = pw2w(P, pl[0], pl[1]), r = pl[2] * P.PW * u;
      c.save(); c.translate(X(x), Y(y)); c.scale(1, 0.22); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, rgba(pl[3], pl[4])); g.addColorStop(1, rgba(pl[3], 0)); c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2); c.restore();
    }
    for (const b of cfg.blink || []) { // aircraft lights over the harbour
      if ((t + (b[0] * 97 | 0)) % 70 < 6) { const [x, y] = pw2w(P, b[0], b[1]), r = 0.012 * P.PW * u, g = c.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r); g.addColorStop(0, rgba(b[2], 0.95)); g.addColorStop(1, rgba(b[2], 0)); c.fillStyle = g; c.fillRect(X(x) - r, Y(y) - r, r * 2, r * 2); }
    }
    if (cfg.flashes && St.q > 0) { // a thousand cameras in the dark tiers
      if (t >= CN.next) { const z = cfg.flashes[Math.floor(Math.random() * cfg.flashes.length)]; CN.life.push({ fx: z[0] + Math.random() * (z[1] - z[0]), fy: z[2] + Math.random() * (z[3] - z[2]), l: 5 }); CN.next = t + 8 + Math.random() * (K.Arenas.excite ? 40 - 30 * Math.min(1, K.Arenas.excite()) : 30); }
      for (let i = CN.life.length - 1; i >= 0; i--) {
        const e = CN.life[i], [x, y] = pw2w(P, e.fx, e.fy), r = (0.002 + e.l * 0.0011) * P.PW * u, a = e.l / 5;
        const g = c.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r); g.addColorStop(0, rgba('255,255,255', a)); g.addColorStop(0.15, rgba('235,242,255', a * 0.7)); g.addColorStop(1, rgba('220,235,255', 0)); c.fillStyle = g; c.fillRect(X(x) - r, Y(y) - r, r * 2, r * 2);
        if (e.l === 5) St.flares.push([X(x), Y(y), 0.35, '230,240,255']);
        if (--e.l <= 0) CN.life.splice(i, 1);
      }
    }
    c.restore();
    if (cfg.steam && St.q > 0) { // incense and kettle steam curling up
      if (CN.steam.length < 26 && Math.random() < 0.3 * ts) { const sp = cfg.steam[Math.floor(Math.random() * cfg.steam.length)]; CN.steam.push({ fx: sp[0], fy: sp[1], c: sp[2], age: 0, dx: (Math.random() - 0.5) * 0.0006, ph: Math.random() * 6 }); }
      for (let i = CN.steam.length - 1; i >= 0; i--) {
        const p = CN.steam[i]; p.age += ts; p.fy -= 0.0009 * ts; p.fx += (p.dx + Math.sin(p.age * 0.05 + p.ph) * 0.0004) * ts;
        const [x, y] = pw2w(P, p.fx, p.fy), r = (0.006 + p.age * 0.00025) * P.PW * u, a = Math.max(0, 0.16 * (1 - p.age / 140));
        const g = c.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r); g.addColorStop(0, rgba(p.c, a)); g.addColorStop(1, rgba(p.c, 0)); c.fillStyle = g; c.fillRect(X(x) - r, Y(y) - r, r * 2, r * 2);
        if (p.age > 140) CN.steam.splice(i, 1);
      }
    }
  }
  St.cineOn = false;
  St.cineFor = id => !!(St.cineOn && CINE[id] && K.Art && K.Art.ready && K.Art.has('a:' + id));

  St.frame = function (c, m, info, arenaId) {
    const sw = c.canvas.width, sh = c.canvas.height, W = R.W, s = sh / 216, t = St.t;
    ensure(W, sw, sh);
    const def = K.Arenas.use(arenaId, W, true), hd = def.hd || {};
    if (St.lastArena !== arenaId) { St.lastArena = arenaId; St.wx.length = 0; St.ltNext = 400 + Math.random() * 600; }
    St.flares.length = 0;
    const V = view(), u = s * V.z;
    const X = x => (x - V.x) * u + sw / 2 + V.sx * u, Y = y => (y - V.y) * u + sh / 2 + V.sy * u;
    const par = 0.86, wallX = W / 2 + (V.x - W / 2) * par, XW = x => (x - wallX) * u + sw / 2 + V.sx * u;
    const hz = hd.hz || 88, cfg = St.cineFor(arenaId) ? CINE[arenaId] : null;
    c.save(); c.imageSmoothingEnabled = false;
    c.fillStyle = '#000'; c.fillRect(0, 0, sw, sh);
    let hdF = hd; St.cineTop = null;
    if (cfg) {
      const P = plateRect(cfg); St.cineTop = P.y0;
      plate(c, 'a:' + arenaId, P, X, Y, u, sw, sh);
      if (hd.smoke && St.q > 0) smoke(c, hd.smoke.c, hd.smoke.a * 0.7, (V.x * 0.8) * u + St.smokeT * 0.35, St.smokeT * 0.08, sh * 0.85, sw, sh * 0.8);
      cineLife(c, cfg, P, X, Y, u, t, sw, sh, St.ts);
      const ck = cineKeys(cfg, P);
      hdF = Object.assign({}, hd, { key: ck.key, keyRims: ck.rims, refl: cfg.refl, sl: cfg.sl, lights: [], rims: [], cones: [], dark: 0, grade: hd.grade ? [hd.grade[0].replace(/[\d.]+\)$/, m0 => (parseFloat(m0) * 0.45).toFixed(2) + ')'), hd.grade[1].replace(/[\d.]+\)$/, m0 => (parseFloat(m0) * 0.45).toFixed(2) + ')')] : null, vig: (hd.vig || 0.5) * 0.85 });
    } else {
    // background: wall (parallax) + floor
    c.drawImage(def.layer, 0, 0, W, hz, XW(0), Y(0), W * u, hz * u + 1);
    wdc.clearRect(0, 0, W, 216); def.back(wdc, m, t, W, true);
    c.drawImage(wallDyn, 0, 0, W, hz + 8, XW(0), Y(0), W * u, (hz + 8) * u);
    if (hd.haze) { c.fillStyle = hd.haze; c.fillRect(0, Y(0), sw, (hz * u)); }
    if (hd.smoke && St.q > 0) smoke(c, hd.smoke.c, hd.smoke.a * 0.8, (V.x * 0.8) * u + St.smokeT * 0.35, St.smokeT * 0.08, sh * 0.85, sw, Y(hz) > 0 ? Math.min(sh, Y(hz) + 4) : sh);
    board(c, hd, m, XW, Y, u, t);
    c.drawImage(def.layer, 0, hz, W, 216 - hz, X(0), Y(hz), W * u, (216 - hz) * u + 1);
    c.drawImage(wallDyn, 0, hz + 8, W, 216 - hz - 8, X(0), Y(hz + 8), W * u, (216 - hz - 8) * u);
    drawDecals(c, X, Y, u);
    if (hd.dark && St.q > 0) { // darkness first, so the lamps can carve the room out of it
      const dg = c.createRadialGradient(X(R.cx), Y(R.ground), 20 * u, X(R.cx), Y(R.ground), 260 * u);
      dg.addColorStop(0, 'rgba(6,3,2,' + (hd.dark * 0.7).toFixed(3) + ')'); dg.addColorStop(1, 'rgba(6,3,2,' + Math.min(0.9, hd.dark * 1.5).toFixed(3) + ')');
      c.fillStyle = dg; c.fillRect(0, 0, sw, sh);
    }
    mdc.clearRect(0, 0, W, 216); K.Arenas.judges(mdc, m);
    c.drawImage(mid, X(0), Y(0), W * u, 216 * u);
    lights(c, hd, X, Y, XW, u, t, sw, sh);
    }
    // fighters & pots
    const fs = m ? m.f.filter(Boolean) : [];
    if (!(m && m.replay)) fs.forEach((f, i) => updateTrail(f, i));
    const order = fs.map((f, i) => [f, i]).sort((a, b) => (a[0].state === 'attack') - (b[0].state === 'attack'));
    if (St.flashL && St.flashL.a > 0.05 && St.q > 0) { // the floor lit for a moment by the blow
      const FL = St.flashL, x0 = X(R.cx + FL.x), y0 = Y(R.ground), r0 = 40 * u * (0.6 + FL.a * 0.4);
      c.save(); c.globalCompositeOperation = 'lighter'; c.translate(x0, y0); c.scale(1, 0.25); const g = c.createRadialGradient(0, 0, 0, 0, 0, r0); g.addColorStop(0, rgba(FL.c, 0.35 * FL.a)); g.addColorStop(1, rgba(FL.c, 0)); c.fillStyle = g; c.fillRect(-r0, -r0, r0 * 2, r0 * 2); c.restore();
    }
    const PE = m && m.kind === 'bonus' && K.Pottery ? K.Pottery.env(hdF, !(fs[0] && fs[0].set && fs[0].set.paint)) : null;
    if (PE) K.Pottery.under(c, m, X, Y, u, PE);
    for (const [f, i] of order) drawFighterHD(c, f, i, hdF, X, Y, u, t);
    drawArcs(c, fs, X, Y, u, hdF);
    if (PE) K.Pottery.over(c, m, X, Y, u, PE);
    if (!fs.some(f => f.set && f.set.paint)) drawTrails(c, X, Y, u); // painted fighters leave smooth arcs instead (drawArcs)
    if (info && info.boxes) { c.save(); c.translate(X(0), Y(0)); c.scale(u, u); for (const f of fs) R.drawBoxes(c, f); c.restore(); }
    drawFX(c, V, s, sw, sh, X, Y);
    // smoke drifting in front of the fighters
    if (hd.smoke && St.q > 1 && hd.smoke.a * 0.45 >= 0.04) smoke(c, hd.smoke.c, hd.smoke.a * 0.45, (V.x * 1.1) * u - St.smokeT * 0.6, -St.smokeT * 0.12, sh * 1.1, sw, sh);
    // foreground crowd: dark, soft, closer (parallax > 1)
    const crowdA = cfg ? 0 : 1; // the photographs have their own crowds
    if (crowdA > 0) {
    fc.clearRect(0, 0, W, 216); def.front(fc, m, t, W, K.Arenas.excite(), 'crowd');
    fc.globalCompositeOperation = 'source-atop'; fc.fillStyle = cfg ? 'rgba(4,3,6,0.9)' : (hd.sil || 'rgba(6,6,16,0.6)'); fc.fillRect(0, 0, W, 216); fc.globalCompositeOperation = 'source-over';
    const fz = u * (cfg ? 1.12 : 1.04), fX = W / 2 + (V.x - W / 2) * 1.18, fx0 = (0 - fX) * fz + sw / 2, fy0 = (0 - V.y) * fz + sh / 2 + (cfg ? 12 : 4) * s;
    c.globalAlpha = crowdA;
    if (St.q > 1) { hc.clearRect(0, 0, half.width, half.height); hc.imageSmoothingEnabled = true; hc.drawImage(front, 0, 0, half.width, half.height); c.imageSmoothingEnabled = true; c.drawImage(half, fx0, fy0, W * fz, 216 * fz); c.imageSmoothingEnabled = false; }
    else c.drawImage(front, fx0, fy0, W * fz, 216 * fz);
    c.globalAlpha = 1;
    }
    weather(c, hd, X, Y, u, t, sw, sh);
    if (cfg) nearLayer(c, arenaId, sw, sh, V, u);
    // lightning over the harbour
    if (hd.lightning && St.q > 0 && !(m && m.replay)) { if (--St.ltNext <= 0) { St.lightning = 9; St.ltNext = 700 + Math.random() * 900; if (St.onThunder) setTimeout(St.onThunder, 300 + Math.random() * 500); } }
    c.restore();
    post(c, hdF, sw, sh, s, fs, X, Y, u, m);
  };

  /* ---------------- lens: anamorphic flares ---------------- */
  function flares(c, sw, sh, s) {
    if (!St.flares.length || St.q < 1) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    const cx = sw / 2, cy = sh / 2, list = St.flares.slice(0, 10);
    for (const [x, y, a0, col] of list) {
      const a = Math.min(1, a0);
      const L = (34 + a * 70) * s, h = 1.1 * s;
      let g = c.createLinearGradient(x - L, 0, x + L, 0); g.addColorStop(0, 'rgba(90,140,255,0)'); g.addColorStop(0.5, rgba('120,170,255', 0.34 * a)); g.addColorStop(1, 'rgba(90,140,255,0)');
      c.fillStyle = g; c.fillRect(x - L, y - h, L * 2, h * 2);
      g = c.createLinearGradient(x - L * 0.35, 0, x + L * 0.35, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, rgba('235,245,255', 0.6 * a)); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(x - L * 0.35, y - h * 0.35, L * 0.7, h * 0.7);
      const r = 7 * s * (0.6 + a), rg = c.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, rgba(col, 0.35 * a)); rg.addColorStop(1, rgba(col, 0)); c.fillStyle = rg; c.fillRect(x - r, y - r, r * 2, r * 2);
      if (St.q > 1 && a > 0.4) for (const [kk, rr2, cc] of [[0.55, 5, '120,255,200'], [1.15, 9, '255,140,220'], [1.6, 3.5, '140,180,255']]) {
        const gx = cx + (cx - x) * kk, gy = cy + (cy - y) * kk, R2 = rr2 * s, gg = c.createRadialGradient(gx, gy, R2 * 0.6, gx, gy, R2);
        gg.addColorStop(0, rgba(cc, 0.05 * a)); gg.addColorStop(0.85, rgba(cc, 0.1 * a)); gg.addColorStop(1, rgba(cc, 0)); c.fillStyle = gg; c.fillRect(gx - R2, gy - R2, R2 * 2, R2 * 2);
      }
    }
    c.restore();
  }

  /* ---------------- post: grade, bloom + halation, leaks, vignette, grain, cinema ---------------- */
  function post(c, hd, sw, sh, s, fs, X, Y, u, m) {
    c.save();
    if (hd.grade && St.q > 0) {
      const g = c.createLinearGradient(0, 0, 0, sh); g.addColorStop(0, hd.grade[0]); g.addColorStop(1, hd.grade[1]);
      c.globalCompositeOperation = 'soft-light'; c.fillStyle = g; c.fillRect(0, 0, sw, sh);
    }
    if (St.q > 0 && R.glow) {
      blc.imageSmoothingEnabled = true; blc.clearRect(0, 0, bl.width, bl.height); blc.drawImage(c.canvas, 0, 0, bl.width, bl.height);
      c.globalCompositeOperation = 'screen'; c.globalAlpha = St.q > 1 ? 0.42 : 0.3; c.imageSmoothingEnabled = true; c.drawImage(bl, 0, 0, sw, sh); c.globalAlpha = 1;
      if (St.q > 1) { // halation: the warm red bleed of film around bright light
        bl2c.globalCompositeOperation = 'source-over'; bl2c.clearRect(0, 0, bl2.width, bl2.height); bl2c.drawImage(bl, 0, 0);
        bl2c.globalCompositeOperation = 'multiply'; bl2c.fillStyle = 'rgb(255,96,40)'; bl2c.fillRect(0, 0, bl2.width, bl2.height);
        // light leaks drifting at the edges of the frame (drawn at 1/6 resolution, free to upscale)
        const bw = bl2.width, bh = bl2.height, t = St.t, lx = bw * (0.08 + 0.05 * Math.sin(t * 0.004)), ly = bh * (0.2 + 0.1 * Math.sin(t * 0.003)), r1 = bh * 0.9;
        bl2c.globalCompositeOperation = 'lighter';
        let g = bl2c.createRadialGradient(lx, ly, 0, lx, ly, r1); g.addColorStop(0, 'rgba(255,120,50,0.62)'); g.addColorStop(1, 'rgba(255,120,50,0)'); bl2c.fillStyle = g; bl2c.fillRect(0, 0, bw, bh);
        const rx = bw * (0.92 - 0.04 * Math.sin(t * 0.005)), ry = bh * 0.85; g = bl2c.createRadialGradient(rx, ry, 0, rx, ry, r1 * 0.8); g.addColorStop(0, 'rgba(255,60,110,0.44)'); g.addColorStop(1, 'rgba(255,60,110,0)'); bl2c.fillStyle = g; bl2c.fillRect(0, 0, bw, bh);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.16; c.drawImage(bl2, -sw * 0.03, -sh * 0.03, sw * 1.06, sh * 1.06); c.globalAlpha = 1;
      }
    }
    if (St.punch > 0 && St.q > 0 && R.glow && St.punchAt && X) {
      const ix = X(R.cx + St.punchAt[0]), iy = Y(R.ground + St.punchAt[1]), k0 = St.punch / 4;
      c.globalCompositeOperation = 'screen'; c.imageSmoothingEnabled = true;
      for (const [z, a] of [[1.05, 0.3], [1.11, 0.2], [1.19, 0.12]]) { c.globalAlpha = a * k0; c.drawImage(bl, ix - ix * z, iy - iy * z, sw * z, sh * z); }
      c.globalAlpha = 1;
    }
    c.globalCompositeOperation = 'source-over';
    flares(c, sw, sh, s);
    if (St.lightning > 0) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(200,215,255,' + (St.lightning > 6 ? 0.55 : St.lightning / 18).toFixed(3) + ')'; c.fillRect(0, 0, sw, sh); c.globalCompositeOperation = 'source-over'; }
    if (St.desat > 0.02 || St.sepia > 0.02) {
      const d = Math.max(St.desat * 0.85, St.sepia * 0.8);
      c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,' + d.toFixed(3) + ')'; c.fillRect(0, 0, sw, sh);
      if (St.sepia > 0.02) { c.globalCompositeOperation = 'soft-light'; c.fillStyle = 'rgba(255,170,90,' + (St.sepia * 0.6).toFixed(3) + ')'; c.fillRect(0, 0, sw, sh); }
      c.globalCompositeOperation = 'source-over';
    }
    const vg = c.createRadialGradient(sw / 2, sh * 0.48, Math.min(sw, sh) * 0.35, sw / 2, sh / 2, Math.max(sw, sh) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + ((hd.vig || 0.5) + St.sepia * 0.25) + ')'); c.fillStyle = vg; c.fillRect(0, 0, sw, sh);
    if (St.q > 1) { c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.5 + St.sepia * 0.4; const pat = c.createPattern(grain[St.t % 4], 'repeat'); c.fillStyle = pat; c.save(); c.translate((St.t * 37) % 128, (St.t * 53) % 128); c.fillRect(-128, -128, sw + 256, sh + 256); c.restore(); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    if (St.sepia > 0.3) { // worn film: scratches and dust
      c.save(); c.globalCompositeOperation = 'screen';
      for (let i = 0; i < 3; i++) if (Math.random() < 0.5) { const x = Math.random() * sw; c.fillStyle = 'rgba(255,240,220,' + (0.08 + Math.random() * 0.12).toFixed(3) + ')'; c.fillRect(x, 0, Math.max(1, s * 0.3), sh); }
      for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(255,240,220,0.18)'; c.fillRect(Math.random() * sw, Math.random() * sh, s * 0.6, s * 0.6); }
      c.restore();
    }
    // impact frame: the world freezes into ink and light
    if (St.impact > 0 && fs.length) {
      c.fillStyle = St.impact > 2 ? 'rgba(10,0,4,0.88)' : 'rgba(120,10,20,0.55)'; c.fillRect(0, 0, sw, sh);
      const ip = St.impactAt || [0, -40], ix = X(R.cx + ip[0]), iy = Y(R.ground + ip[1]);
      c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + (i % 3) * 0.05, r0 = (18 + (i % 4) * 8) * s, r1 = Math.max(sw, sh); c.lineWidth = (1 + (i % 3)) * s * 0.5; c.beginPath(); c.moveTo(ix + Math.cos(a) * r0, iy + Math.sin(a) * r0); c.lineTo(ix + Math.cos(a) * r1, iy + Math.sin(a) * r1); c.stroke(); }
      c.restore();
      for (const f of fs) { const p = f.pose(false), fr = f.set.frame(p.rk, p.rp), sil = silhouette(f.set, fr, '#ffffff'), w = f.set.slot, S = u / f.set.k; c.save(); c.translate(X(R.cx + f.x), Y(R.ground - f.h)); c.scale(f.face, 1); c.drawImage(sil, 0, 0, w, w, -SP.OX * u, -SP.OY * u, w * S, w * S); c.restore(); }
    }
    if (St.letter > 0.01) { const b = St.letter * sh * 0.1; c.fillStyle = '#000'; c.fillRect(0, 0, sw, b); c.fillRect(0, sh - b, sw, b); }
    c.restore();
  }
  St.post = post; St.flaresDraw = flares; St.smokeDraw = (c, col, a, ox, oy, T, y0, y1) => { ensure(R.W, c.canvas.width, c.canvas.height); smoke(c, col, a, ox, oy, T, c.canvas.width, y1 || c.canvas.height, null, y0); };
  St.drawFighterRaw = drawFighterHD;
  St.prep = function (c) { ensure(R.W, c.canvas.width, c.canvas.height); };
  // cinematic finish for custom scenes (intro): grade, bloom + halation, flares, leaks, vignette, grain, letterbox
  St.cine = function (c, hd) { const sw = c.canvas.width, sh = c.canvas.height; ensure(R.W, sw, sh); post(c, hd || {}, sw, sh, sh / 216, [], null, null, 1, null); St.flares.length = 0; };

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
  St.margin = function (s) { if (!safeC || St.t - safeT > 120) { safeC = safe(); safeT = St.t; } return Math.max(12 * s, Math.max(safeC.l, safeC.r) + 4 * s); };
  St.hud = function (c, m, info) {
    const sw = c.canvas.width, sh = c.canvas.height, s = sh / 216;
    if (!safeC || St.t - safeT > 120) { safeC = safe(); safeT = St.t; }
    const mx = Math.max(12 * s, Math.max(safeC.l, safeC.r) + 4 * s), top = 7 * s;
    c.save();
    const band = c.createLinearGradient(0, 0, 0, 40 * s); band.addColorStop(0, 'rgba(0,0,8,0.55)'); band.addColorStop(1, 'rgba(0,0,8,0)'); c.fillStyle = band; c.fillRect(0, 0, sw, 40 * s);
    // in the photographs there are no pixel judges: their flags go up beside the clock instead
    if (St.cineFor(St.lastArena) && m.judge && m.judge.t > 0 && (m.judge.w || m.judge.r) && m.kind !== 'bonus') {
      for (const [on, side, col] of [[m.judge.w, -1, '#f4f2ea'], [m.judge.r, 1, '#e0322c']]) {
        if (!on) continue;
        const k2 = Math.min(1, (70 - Math.min(70, m.judge.t)) / 6 + 0.2), px = sw / 2 + side * 6 * s, py = top + 38 * s, hgt = 15 * s * k2;
        c.save(); c.translate(px, py); c.rotate(side * 0.35 * k2);
        c.fillStyle = '#c9a76a'; c.fillRect(-0.5 * s, -hgt, 1 * s, hgt);
        const fw = 11 * s, fh = 7.5 * s, wv = Math.sin(St.t * 0.3) * 1.2 * s;
        c.beginPath(); c.moveTo(0, -hgt); c.quadraticCurveTo(side * fw * 0.5, -hgt - wv, side * fw, -hgt + wv * 0.6); c.lineTo(side * fw, -hgt + fh + wv * 0.6); c.quadraticCurveTo(side * fw * 0.5, -hgt + fh - wv, 0, -hgt + fh); c.closePath();
        c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 3 * s; c.fillStyle = col; c.fill(); c.restore();
      }
    }
    if (m.rules.timer) {
      const tw = 30 * s, th = 21 * s, tx = sw / 2 - tw / 2;
      rr(c, tx, top - 2 * s, tw, th, 6 * s); c.fillStyle = 'rgba(8,10,24,0.55)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = Math.max(1, s * 0.4); c.stroke();
      const low = m.time <= 10, pulse = low ? 0.6 + 0.4 * Math.abs(Math.sin(St.t * 0.15)) : 1;
      txt(c, String(Math.max(0, m.time)), sw / 2, top + 14 * s, 15 * s, low ? 'rgba(255,90,70,' + pulse + ')' : '#ffffff', 'center', 700);
    }
    if (m.kind === 'bonus') {
      const B = m.bonus, PT = K.Pottery;
      txt(c, 'BONUS', mx, top + 8 * s, 8 * s, '#ffd36a', 'left', 800, 2 * s);
      txt(c, (info && info.bonusLabel) || '', mx, top + 17 * s, 6.5 * s, 'rgba(255,255,255,0.85)', 'left', 500);
      B.shown = B.shown === undefined ? B.score : B.shown + Math.ceil((B.score - B.shown) * 0.22);
      txt(c, String(B.shown), sw - mx, top + 11 * s, 12 * s, '#ffffff', 'right', 800, 0.6 * s);
      if (PT) { // the tally: every jar of the stage, in the order they fly
        const n = B.total, gap = 6.1 * s, x0 = sw - mx - (n - 1) * gap - 2.5 * s, y0 = top + 22 * s;
        for (let i = 0; i < n; i++) { const r = B.res[i], st = r === 1 ? 'ok' : r ? 'miss' : i < B.spawned ? 'live' : 'wait'; PT.icon(c, B.kinds[i], x0 + i * gap, y0, 5.8 * s, st, 1); }
      }
      if (B.streak >= 2) { // a streak multiplies the score
        B.stT = B.stK === B.streak ? (B.stT || 0) + 1 : 0; B.stK = B.streak; const pop = 1 + 0.35 * Math.max(0, 1 - B.stT / 8);
        c.save(); c.translate(mx, top + 28 * s); c.scale(pop, pop); c.shadowColor = 'rgba(255,150,40,0.85)'; c.shadowBlur = 8 * s;
        txt(c, ((info && info.streakLabel) || 'STREAK') + ' ×' + B.streak, 0, 0, 7.5 * s, '#ffc860', 'left', 800, 1 * s); c.restore();
      }
      if (PT && m.state === 'fight') PT.edges(c, m, sw, sh, s);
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
  const PAIRS = [['stance', 'stance2'], ['stance2', 'stance'], ['stance', 'dash'], ['dash', 'stance'], ['hitl', 'stance'], ['hith2', 'stance'], ['hitm2', 'stance'], ['fall', 'fall2'], ['fall2', 'down'], ['roll', 'kneel'], ['tired', 'tired2'], ['stance', 'tired'],
    ['stance', 'crouch'], ['crouch', 'lblock'], ['stance', 'block'], ['crouch', 'stance'], ['stance', 'dodge'], ['dodge', 'stance'], ['stance', 'hith'], ['hith', 'stance'], ['stance', 'hitm'], ['hitm', 'stance'],
    ['jmp1', 'jmp2'], ['jmp2', 'jmp3'], ['down', 'kneel'], ['kneel', 'stance'], ['feint', 'stance'], ['ready', 'bow'], ['bow', 'ready'], ['ready', 'stance'], ['stance', 'win'], ['stance', 'lose'], ['crouch', 'stance']];
  St.prewarmList = function () {
    const out = PAIRS.slice();
    for (const id in K.Combat.MOVES) { let prev = 'stance'; for (const k of K.Combat.MOVES[id].keys) { if (prev !== k[0]) out.push([prev, k[0]]); prev = k[0]; } }
    return out;
  };
  St.prewarm = function (set, budgetMs) {
    if (!set || set.k < 2) return true;
    if (!set._pw) { set._pw = { list: set.paint ? K.Paint.PaintSet.WARM.slice() : St.prewarmList(), i: 0, q: 0 }; }
    const P = set._pw, t0 = performance.now(), Ps = SP.POSES;
    while (P.i < P.list.length && performance.now() - t0 < (budgetMs || 4)) {
      const [a, b] = P.list[P.i], qs = [0, 0.25, 0.5, 0.75, 1], q = qs[P.q];
      const key = q <= 0 ? a : q >= 1 ? b : a + '>' + b + '@' + q;
      if (!set.has(key) && Ps[a] && Ps[b]) set.frame(key, q <= 0 ? Ps[a] : q >= 1 ? Ps[b] : SP.blend(Ps[a], Ps[b], q));
      if (++P.q >= qs.length) { P.q = 0; P.i++; }
    }
    if (P.i >= P.list.length && set.warm) { // the body's own footwork frames
      if (!P.w) P.w = set.warm();
      while (P.w.length && performance.now() - t0 < (budgetMs || 4)) { const [k, pose] = P.w.shift(); if (!set.has(k)) set.frame(k, pose); }
      return !P.w.length;
    }
    return P.i >= P.list.length;
  };

  K.Stage = St;
})(window.K88 = window.K88 || {});
