/* KUMITE '88 — game.js : boot, cabinet intro, scenes, game modes, progression */
'use strict';
(function (K) {
  const VERSION = '2.0.0';
  const L = K.L, S = K.Store, R = K.Render, A = K.Audio, I = K.Input, UI = K.UI, F = K.Fighters, AR = K.Arenas, SP = K.Sprites, ST = K.Stage, ART = K.Art;
  const useArt = () => !!(ART && ART.ready && R.hd);
  // painting resolution: what the screen needs at the usual camera distance (the cinema lens sits closer)
  const lookFor = arena => R.hd ? { hd: true, paint: G.paint, soft: true, k: Math.max(3, Math.min(G.kMax || 4.5, Math.round((R.scale || 3.7) * (R.dpr || 1) * (ST.cineOn ? 1.18 : 1) * 2) / 2)), light: (AR.A[arena] || AR.A.dojo).hd } : null;
  const G = { scene: null, t: 0, paused: false, full: false, flash: 0, floats: [] };
  K.Game = G; K.VERSION = VERSION;
  const st = () => S.data.settings;
  const $ = id => document.getElementById(id);
  const rnd = n => Math.floor(Math.random() * n);

  /* ================= settings ================= */
  function applySettings() {
    const s = st();
    L.set(s.lang || L.detect());
    document.body.classList.toggle('crt', !!s.crt);
    document.body.classList.toggle('scan', !!s.scan);
    R.glow = !!s.glow; R.classic = s.visual === 'classic'; R.hd = !R.classic; G.paint = !R.classic && s.visual !== 'pixel';
    document.body.classList.toggle('cine', !!G.paint); // KUMITE 1988 is film: no scanlines, no tube in front of it
    ST.cineOn = G.paint; R.dprCap = G.paint && s.quality !== 'medium' && s.quality !== 'low' ? 3 : 2; // KUMITE 1988: the arena photographs as the set, at full Retina sharpness
    document.body.classList.toggle('classic', R.classic);
    const qmap = { high: [2, 1], medium: [1, 0.8], low: [0, 0.65] };
    if (s.quality && s.quality !== 'auto') { ST.q = qmap[s.quality][0]; R.renderScale = qmap[s.quality][1]; } else if (!G.autoQ) { ST.q = 2; R.renderScale = 1; }
    A.vMusic = s.music; A.vSfx = s.sfx; A.voice = !!s.voice; A.setVol();
    I.hapticsOn = !!s.haptics;
    document.body.classList.toggle('touch', s.touch === 'on' || (s.touch === 'auto' && I.isTouch));
    $('rotateTxt').textContent = L.t('rotate');
    if (G.scene && G.scene.touchMode) buildTouch(G.scene.touchMode);
    R.resize(G.full ? null : holeBox());
  }
  function buildTouch(mode) {
    const s = st();
    I.ui.build($('touch'), { mode: mode === 'versus' ? 'versus' : s.layout, scale: s.cSize, alpha: s.cAlpha, x: s.cX * 60, y: s.cY * 80, floating: s.floating, small: mode === 'versus' });
  }

  /* ================= cabinet layout & zoom ================= */
  function holeBox() { const h = $('hole').getBoundingClientRect(); return { w: Math.max(80, h.width - 4), h: Math.max(40, h.height - 4) }; }
  function drawSideArt() {
    for (const id of ['sideL', 'sideR']) {
      const cv = $(id), c = cv.getContext('2d'), H = AR.helpers;
      c.fillStyle = '#b8401a'; c.fillRect(0, 0, 40, 96);
      H.vgrad(c, 0, 0, 40, 96, ['#8a2810', '#c8501c', '#a83a14'], false);
      c.fillStyle = '#f0d8b0'; c.fillRect(8, 0, 2, 96); c.fillRect(30, 0, 2, 96); c.fillStyle = '#5a1606'; c.fillRect(12, 0, 2, 96); c.fillRect(26, 0, 2, 96);
      H.circ(c, 20, 14, 10, '#f0d8b0'); H.circ(c, 20, 14, 8, '#7a1e0a'); H.circ(c, 20, 14, 5, '#f0d8b0'); H.circ(c, 20, 14, 3, '#c8501c');
      c.fillStyle = '#f0d8b0'; c.fillRect(8, 30, 24, 60); c.fillStyle = '#7a1e0a'; c.fillRect(10, 32, 20, 56);
      const sil = { build: 'normal', outfit: 'gi', hair: 'short', colors: { skin: '#f0d8b0', gi: '#f0d8b0', belt: '#f0d8b0', hair: '#f0d8b0', outline: '#7a1e0a' } };
      const pc = SP.poseCanvas(sil, id === 'sideL' ? 'rh2' : 'jk2', true);
      c.save(); if (id === 'sideR') { c.translate(40, 0); c.scale(-1, 1); }
      c.drawImage(pc, 14, 26, 52, 52, 6, 34, 30, 30); c.restore();
      c.fillStyle = '#f0d8b0'; c.fillRect(12, 80, 16, 2);
    }
  }
  function zoomIn(done) {
    const room = $('room'), hole = $('hole').getBoundingClientRect();
    const vw = innerWidth, vh = innerHeight, s = Math.min(vw / hole.width, vh / hole.height) * 1.02;
    const hx = hole.left + hole.width / 2, hy = hole.top + hole.height / 2;
    room.style.transformOrigin = hx + 'px ' + hy + 'px';
    room.style.transform = 'translate(' + (vw / 2 - hx) + 'px,' + (vh / 2 - hy) + 'px) scale(' + s + ')';
    let fin = false;
    const end = () => { if (fin) return; fin = true; goFull(); done && done(); };
    room.addEventListener('transitionend', end, { once: true }); setTimeout(end, 1500);
  }
  function goFull() {
    if (G.full) return; G.full = true;
    const sw = $('screenWrap'); $('app').insertBefore(sw, $('touch'));
    document.body.classList.add('full'); $('room').style.transform = '';
    R.resize(null);
  }

  /* ================= scenes ================= */
  function setScene(sc) { if (G.scene && G.scene.exit) G.scene.exit(); G.scene = sc; G.paused = false; sc.t = 0; if (sc.enter) sc.enter(); }
  const BG = (ctx, col) => { ctx.fillStyle = col || '#000'; ctx.fillRect(0, 0, R.W, R.H); };

  // ---- 1. cabinet: INSERT COIN ----
  const Cabinet = {
    enter() { this.coined = false; document.body.classList.remove('ingame'); },
    step() { if (this.coined) this.ct++; if (this.coined && this.ct === 26) setScene(Intro); },
    draw(c) {
      BG(c, '#020208');
      const cx = R.cx, t = this.t;
      for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(80,90,160,' + (0.05 + (i % 3) * 0.03) + ')'; c.fillRect((i * 53 + t * 0.2) % R.W, (i * 29) % R.H, 1, 1); }
      R.text(c, 'KUMITE', cx, 58, { a: 'c', s: 5, c: '#d82818', sh: '#300404' });
      R.text(c, '’88', cx + 92, 58, { a: 'l', s: 3, c: '#f0c040', sh: '#301800' });
      R.text(c, 'WAY OF THE WARRIOR', cx, 104, { a: 'c', s: 1, c: '#9ab0ff' });
      if ((t >> 5) % 2 === 0 || this.coined) R.text(c, this.coined ? 'CREDIT 1' : 'INSERT COIN', cx, 134, { a: 'c', s: 2, c: '#ffffff', sh: '#202040' });
      R.text(c, L.t('tapStart'), cx, 166, { a: 'c', size: 9, c: '#a0a0c0' });
      R.text(c, 'HI ' + String(S.hi('arcade')).padStart(6, '0'), cx, 190, { a: 'c', c: '#40e0ff' });
    },
    tap() { if (this.coined) return; this.coined = true; this.ct = 0; A.unlock(); A.sfx('coin'); }
  };

  // ---- 2. power-on + intro animation (skippable) ----
  /* ---- 2b. HD cinematic intro: a harbour city in the rain → the pit under one bulb → the logo ---- */
  const BRUSHF = '"Hiragino Mincho ProN", "Yu Mincho", "MS Mincho", "Noto Serif CJK JP", serif';
  const TAU = Math.PI * 2;
  const IH = { key: '', far: null, mid: null, signs: [], towers: [], sets: null, rain: [], embers: [], logo: null, logoKey: '', tmp: null, fence: null, fenceS: 0 };
  const IH_KEYS = ['walk1', 'walk2', 'walk3', 'walk4', 'ready', 'ready>bow@0.5', 'bow', 'stance', 'stance2'];
  const ihPose = k => { if (SP.POSES[k]) return SP.POSES[k]; const m = /^(\w+)>(\w+)@([\d.]+)$/.exec(k); return SP.blend(SP.POSES[m[1]], SP.POSES[m[2]], +m[3]); };
  function ihRand(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s % 100000) / 100000; }; }
  function ihBuild(sw, sh) {
    const s = sh / 216, Wl = sw / s, key = sw + 'x' + sh;
    if (IH.key === key) return; IH.key = key;
    const mk = () => { const cv = document.createElement('canvas'); cv.width = sw; cv.height = sh; return cv; };
    const far = mk(), fc = far.getContext('2d'), r = ihRand(11);
    // distant ridge and towers, softened by the wet air
    const rg = fc.createLinearGradient(0, 80 * s, 0, 150 * s); rg.addColorStop(0, '#120c26'); rg.addColorStop(1, '#0a0716');
    fc.fillStyle = rg; fc.beginPath(); fc.moveTo(0, sh);
    for (let x = 0; x <= Wl + 2; x += 2) fc.lineTo(x * s, (102 - 16 * Math.sin(x * 0.012 + 1.2) - 8 * Math.sin(x * 0.033 + 0.4) - 4 * Math.sin(x * 0.09)) * s);
    fc.lineTo(sw, sh); fc.closePath(); fc.fill();
    for (let x = -4; x < Wl;) {
      const w = 6 + r() * 14, h = 18 + r() * 46;
      fc.fillStyle = '#16112e'; fc.fillRect(x * s, (150 - h) * s, w * s, h * s);
      for (let wy = 150 - h + 3; wy < 148; wy += 3.2) for (let wx = x + 1.5; wx < x + w - 1.5; wx += 2.4) if (r() < 0.22) { fc.fillStyle = r() < 0.7 ? 'rgba(255,206,120,0.5)' : 'rgba(160,210,255,0.45)'; fc.fillRect(wx * s, wy * s, 0.9 * s, 1.2 * s); }
      x += w + 1 + r() * 3;
    }
    // near towers: lit windows and vertical neon signs (glow baked once)
    const mid = mk(), mc = mid.getContext('2d'); IH.signs = []; IH.towers = [];
    const glyphs = ['武館', '夜市', '茶樓', '金行', '拳', '大押', '酒家', '飯店', '麻雀', '當'], cols = ['255,58,138', '64,240,255', '255,90,42', '240,240,64', '120,255,140', '255,170,40'];
    let gi = 0;
    for (let x = -10; x < Wl + 10;) {
      const w = 16 + r() * 22, h = 46 + r() * 86, top = 150 - h;
      const g = mc.createLinearGradient(0, top * s, 0, 150 * s); g.addColorStop(0, '#0c0918'); g.addColorStop(1, '#05040a');
      mc.fillStyle = g; mc.fillRect(x * s, top * s, w * s, h * s);
      mc.fillStyle = 'rgba(140,120,200,0.3)'; mc.fillRect(x * s, top * s, w * s, Math.max(1, 0.6 * s));
      for (let wy = top + 4; wy < 146; wy += 4.2) for (let wx = x + 2; wx < x + w - 2.5; wx += 3.4) if (r() < 0.3) { const warm = r() < 0.72; mc.fillStyle = warm ? 'rgba(255,205,110,' + (0.4 + r() * 0.5).toFixed(2) + ')' : 'rgba(170,220,255,' + (0.35 + r() * 0.4).toFixed(2) + ')'; mc.fillRect(wx * s, wy * s, 1.6 * s, 2.2 * s); }
      if (h > 92) IH.towers.push({ x: x + w / 2, y: top - 1.5, ph: r() * 6 });
      if (r() < 0.6 && gi < 14) {
        const col = cols[gi % cols.length], txt = glyphs[gi % glyphs.length], sx = x + (r() < 0.5 ? 1.5 : w - 9.5), sy = top + 8 + r() * Math.max(4, h - 50), hh = 6 + txt.length * 10;
        mc.save(); mc.shadowColor = 'rgba(' + col + ',0.95)'; mc.shadowBlur = 7 * s;
        mc.fillStyle = 'rgba(8,4,14,0.95)'; mc.fillRect(sx * s, sy * s, 8 * s, hh * s);
        mc.strokeStyle = 'rgba(' + col + ',1)'; mc.lineWidth = Math.max(1, 0.7 * s); mc.strokeRect(sx * s, sy * s, 8 * s, hh * s);
        mc.fillStyle = 'rgba(' + col + ',1)'; mc.font = Math.round(7.4 * s) + 'px ' + BRUSHF; mc.textAlign = 'center'; mc.textBaseline = 'middle';
        if (R.kanjiOK(txt)) for (let i = 0; i < txt.length; i++) mc.fillText(txt[i], (sx + 4) * s, (sy + 8 + i * 10) * s);
        else for (let i = 0; i < txt.length; i++) mc.fillRect((sx + 2) * s, (sy + 4 + i * 10) * s, 4 * s, 7 * s);
        mc.restore(); IH.signs.push({ x: sx + 4, y: sy + hh / 2, h: hh, col, ph: r() * 6 }); gi++;
      }
      x += w + r() * 4;
    }
    IH.far = far; IH.mid = mid;
  }
  function ihLogo(sw, sh) {
    const s = sh / 216, key = sw + 'x' + sh;
    if (IH.logoKey === key) return IH.logo; IH.logoKey = key;
    const big = Math.round(46 * s), small = Math.round(26 * s), pad = Math.round(10 * s), tr = Math.round(3 * s);
    const cv = document.createElement('canvas'), x = cv.getContext('2d');
    const setBig = () => { x.font = '900 ' + big + 'px ' + ST.FONT; if ('letterSpacing' in x) x.letterSpacing = tr + 'px'; };
    setBig(); const w1 = x.measureText('KUMITE').width; x.font = 'italic 900 ' + small + 'px ' + ST.FONT; const w2 = x.measureText('’88').width;
    cv.width = Math.ceil(w1 + w2 + pad * 3); cv.height = Math.ceil(big * 1.25 + pad);
    const base = Math.round(big * 1.02 + pad / 2);
    setBig(); x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
    const g = x.createLinearGradient(0, base - big * 0.78, 0, base + big * 0.04);
    g.addColorStop(0, '#fff7d8'); g.addColorStop(0.3, '#ffc848'); g.addColorStop(0.58, '#ee4a1c'); g.addColorStop(1, '#5a0604');
    x.lineWidth = Math.max(2, 4.2 * s); x.strokeStyle = '#140101'; x.strokeText('KUMITE', pad, base);
    x.fillStyle = g; x.fillText('KUMITE', pad, base);
    x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(255,255,255,0.3)'; x.fillRect(0, base - big * 0.78, cv.width, big * 0.12); x.restore();
    if ('letterSpacing' in x) x.letterSpacing = '0px';
    x.font = 'italic 900 ' + small + 'px ' + ST.FONT;
    const g2 = x.createLinearGradient(0, base - small, 0, base); g2.addColorStop(0, '#fff2b0'); g2.addColorStop(1, '#d08a1a');
    x.lineWidth = Math.max(2, 3 * s); x.strokeText('’88', pad * 2 + w1, base - big * 0.36); x.fillStyle = g2; x.fillText('’88', pad * 2 + w1, base - big * 0.36);
    const glow = document.createElement('canvas'); glow.width = cv.width + pad * 6; glow.height = cv.height + pad * 6;
    const gx = glow.getContext('2d'); gx.shadowColor = 'rgba(255,70,20,1)'; gx.shadowBlur = 18 * s; gx.drawImage(cv, pad * 3, pad * 3); gx.shadowBlur = 40 * s; gx.globalAlpha = 0.6; gx.drawImage(cv, pad * 3, pad * 3);
    IH.tmp = document.createElement('canvas'); IH.tmp.width = cv.width; IH.tmp.height = cv.height;
    return (IH.logo = { cv, glow, pad: pad * 3, w: cv.width, h: cv.height });
  }
  function ihRain(c, sw, sh, s, t, neon) {
    const P = IH.rain;
    while (P.length < 150) P.push({ x: Math.random() * sw * 1.2, y: Math.random() * sh, v: (7 + Math.random() * 5) * s, l: (6 + Math.random() * 7) * s, a: 0.15 + Math.random() * 0.3, col: Math.random() < 0.3 ? neon[(Math.random() * neon.length) | 0] : '175,185,235' });
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineWidth = Math.max(1, 0.45 * s);
    for (const d of P) {
      d.y += d.v; d.x -= d.v * 0.16; if (d.y > sh + 10) { d.y = -d.l - Math.random() * 40; d.x = Math.random() * sw * 1.2; }
      c.strokeStyle = 'rgba(' + d.col + ',' + d.a.toFixed(3) + ')'; c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x + d.l * 0.16, d.y - d.l); c.stroke();
    }
    c.restore();
  }
  function ihCity(c, t, sw, sh, s) {
    const Wl = sw / s, k = Math.max(0, Math.min(1, (t - 40) / 120)), z = 1 + 0.08 * ease3(k), ay = sh * 0.62;
    let g = c.createLinearGradient(0, 0, 0, 150 * s); g.addColorStop(0, '#04030a'); g.addColorStop(0.55, '#140a28'); g.addColorStop(1, '#40123e');
    c.fillStyle = g; c.fillRect(0, 0, sw, 152 * s);
    ST.smokeDraw(c, '74,48,118', 0.55, t * 0.5, t * 0.04, sh * 1.2, 0, 152 * s);
    ST.smokeDraw(c, '170,70,130', 0.2, -t * 0.3 + 300, 60, sh * 0.9, 0, 152 * s);
    const lb = t - 96;
    if (lb >= 0 && (lb < 5 || (lb > 7 && lb < 10))) { // a forked bolt behind the skyline
      c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(235,240,255,1)'; c.shadowColor = 'rgba(170,190,255,1)'; c.shadowBlur = 12 * s; const rr = ihRand(77);
      const bolt = (x, y, len, w) => { c.lineWidth = Math.max(1, w * s); c.beginPath(); c.moveTo(x * s, y * s); for (let k = 0; k < len; k++) { x += (rr() - 0.5) * 12; y += 6 + rr() * 8; c.lineTo(x * s, y * s); if (w > 0.8 && rr() < 0.3) { c.stroke(); bolt(x, y, 3, w * 0.5); c.lineWidth = Math.max(1, w * s); c.beginPath(); c.moveTo(x * s, y * s); } } c.stroke(); };
      bolt(Wl * 0.68, -4, 11, 1.4);
      const sg = c.createRadialGradient(Wl * 0.68 * s, 30 * s, 0, Wl * 0.68 * s, 30 * s, 90 * s); sg.addColorStop(0, 'rgba(200,210,255,0.35)'); sg.addColorStop(1, 'rgba(200,210,255,0)'); c.shadowBlur = 0; c.fillStyle = sg; c.fillRect(0, 0, sw, 150 * s);
      c.restore();
    }
    const layer = (img, zz) => { c.save(); c.translate(sw / 2, ay); c.scale(zz, zz); c.translate(-sw / 2, -ay); c.drawImage(img, 0, 0); c.restore(); };
    layer(IH.far, Math.pow(z, 0.35));
    g = c.createLinearGradient(0, 104 * s, 0, 152 * s); g.addColorStop(0, 'rgba(255,60,140,0)'); g.addColorStop(1, 'rgba(255,90,130,0.26)'); c.fillStyle = g; c.fillRect(0, 104 * s, sw, 48 * s);
    const zm = Math.pow(z, 0.7); layer(IH.mid, zm);
    c.save(); c.translate(sw / 2, ay); c.scale(zm, zm); c.translate(-sw / 2, -ay); c.globalCompositeOperation = 'lighter';
    for (const T of IH.towers) if (Math.sin(t * 0.07 + T.ph) > 0.55) { const x = T.x * s, y = T.y * s, rr = 5 * s, rg = c.createRadialGradient(x, y, 0, x, y, rr); rg.addColorStop(0, 'rgba(255,40,30,0.95)'); rg.addColorStop(1, 'rgba(255,40,30,0)'); c.fillStyle = rg; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (const S2 of IH.signs) { const a = 0.2 + 0.1 * Math.sin(t * 0.21 + S2.ph) * Math.sin(t * 0.05 + S2.ph * 2), x = S2.x * s, y = S2.y * s, rr = S2.h * 1.3 * s, rg = c.createRadialGradient(x, y, 0, x, y, rr); rg.addColorStop(0, 'rgba(' + S2.col + ',' + a.toFixed(3) + ')'); rg.addColorStop(1, 'rgba(' + S2.col + ',0)'); c.fillStyle = rg; c.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    c.restore();
    // harbour water: stretched, rippling reflection of the city
    const wy = 150 * s, n = 44, hh = (sh - wy) / n;
    g = c.createLinearGradient(0, wy, 0, sh); g.addColorStop(0, '#0b0716'); g.addColorStop(1, '#020104'); c.fillStyle = g; c.fillRect(0, wy, sw, sh - wy);
    c.save();
    for (let i = 0; i < n; i++) { const yy = wy + i * hh, src = wy - (i + 1) * hh * 0.62, off = Math.sin(t * 0.08 + i * 0.75) * (0.6 + i * 0.12) * s; c.globalAlpha = 0.55 * (1 - i / n); c.drawImage(IH.mid, 0, Math.max(0, src), sw, hh * 0.62, off, yy, sw, hh + 1); }
    c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const S2 of IH.signs) for (let j = 0; j < 4; j++) { const yy = wy + (4 + j * 7 + Math.sin(t * 0.05 + j + S2.ph) * 2) * s, w = (5 - j) * 2.4 * s; c.fillStyle = 'rgba(' + S2.col + ',' + (0.18 - j * 0.035).toFixed(3) + ')'; c.fillRect(S2.x * s * zm - w / 2 + Math.sin(t * 0.1 + j) * 2 * s, yy, w, Math.max(1, 0.8 * s)); }
    c.restore();
    // a sailing junk crosses the harbour
    const jx = (Wl * 0.08 + (t - 40) * 0.2) * s, jy = 154 * s;
    c.save(); c.translate(jx, jy); c.fillStyle = '#030206';
    c.beginPath(); c.moveTo(-22 * s, -3 * s); c.quadraticCurveTo(0, 5 * s, 24 * s, -5 * s); c.lineTo(20 * s, 1 * s); c.quadraticCurveTo(0, 6 * s, -18 * s, 2 * s); c.closePath(); c.fill();
    for (const [mx, hgt, wd] of [[-8, 30, 13], [6, 36, 15], [18, 20, 8]]) {
      c.fillStyle = '#030206'; c.fillRect((mx - 0.4) * s, -hgt * s, 0.8 * s, hgt * s);
      const sail = () => { c.beginPath(); c.moveTo(mx * s, -hgt * s); c.lineTo((mx + wd) * s, (-hgt + 3) * s); c.lineTo((mx + wd * 1.15) * s, -5 * s); c.lineTo(mx * s, -4 * s); c.closePath(); };
      c.fillStyle = 'rgba(74,16,20,0.95)'; sail(); c.fill();
      c.strokeStyle = 'rgba(255,120,150,0.4)'; c.lineWidth = Math.max(1, 0.5 * s); sail(); c.stroke();
      c.strokeStyle = 'rgba(255,150,130,0.28)'; c.lineWidth = Math.max(1, 0.4 * s); for (let b = 1; b < 5; b++) { const yy = (-hgt + (hgt - 5) * b / 5) * s; c.beginPath(); c.moveTo(mx * s, yy); c.lineTo((mx + wd * (1 + 0.15 * b / 5)) * s, yy + 1 * s); c.stroke(); }
    }
    c.globalCompositeOperation = 'lighter'; const lg = c.createRadialGradient(22 * s, -6 * s, 0, 22 * s, -6 * s, 6 * s); lg.addColorStop(0, 'rgba(255,190,90,0.9)'); lg.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = lg; c.fillRect(16 * s, -12 * s, 12 * s, 12 * s);
    c.restore();
    ST.smokeDraw(c, '200,170,230', 0.1, t * 0.8, -t * 0.05, sh * 0.7, 96 * s);
    ihRain(c, sw, sh, s, t, ['255,58,138', '64,240,255', '255,170,40']);
    // lightning over the peak
    const lt = t - 96;
    if (lt >= 0 && lt < 16) {
      c.save(); c.globalCompositeOperation = 'lighter';
      c.fillStyle = 'rgba(190,205,255,' + (lt < 4 ? 0.3 : lt < 10 ? 0.14 : (16 - lt) / 60).toFixed(3) + ')'; c.fillRect(0, 0, sw, sh);
      c.restore();
    }
    // caption
    if (t > 62) {
      const full = 'HONG KONG · 1988', n2 = Math.min(full.length, Math.floor((t - 62) / 3)), mx = ST.margin(s) + 10 * s;
      const cg = c.createRadialGradient(mx + 60 * s, 38 * s, 0, mx + 60 * s, 38 * s, 110 * s); cg.addColorStop(0, 'rgba(4,0,10,0.55)'); cg.addColorStop(1, 'rgba(4,0,10,0)'); c.fillStyle = cg; c.fillRect(0, 0, mx + 180 * s, 100 * s);
      ST.txt(c, full.slice(0, n2) + ((t >> 4) % 2 ? '_' : ''), mx, 34 * s, 12 * s, '#f4f0ff', 'left', 300, 4.5 * s);
      if (t > 108) { c.save(); c.globalAlpha = Math.min(1, (t - 108) / 20); ST.txt(c, L.t('introCap'), mx, 46 * s, 6.2 * s, '#ff5a44', 'left', 700, 3.2 * s); c.restore(); }
    }
  }
  function ihPit(c, t, sw, sh, s) {
    const Wl = sw / s, cx = sw / 2, tt = t - 150, P = SP.POSES;
    const z = 1.03 + 0.14 * ease3(Math.min(1, tt / 170)), ay = sh * 0.72;
    c.save(); c.translate(cx, ay); c.scale(z, z); c.translate(-cx, -ay);
    let g = c.createLinearGradient(0, 0, 0, 152 * s); g.addColorStop(0, '#040202'); g.addColorStop(1, '#170d08');
    c.fillStyle = g; c.fillRect(-sw * 0.2, -sh * 0.1, sw * 1.4, 162 * s);
    const hg = c.createRadialGradient(cx, 104 * s, 0, cx, 104 * s, 210 * s); hg.addColorStop(0, 'rgba(96,52,26,0.7)'); hg.addColorStop(0.5, 'rgba(60,30,14,0.35)'); hg.addColorStop(1, 'rgba(40,20,10,0)');
    c.fillStyle = hg; c.fillRect(-sw * 0.2, 0, sw * 1.4, 160 * s);
    // the crowd in the dark: two rows of silhouettes, bets waving
    for (let row = 0; row < 2; row++) {
      const y0 = (row ? 124 : 106) * s, gap = row ? 13 : 11, n = Math.ceil(Wl * 1.3 / gap) + 4;
      for (let i = -4; i < n; i++) {
        const r = ((i * 7919 + row * 131 + 1000) % 97) / 97, x = (i * gap - Wl * 0.15 + r * 6) * s, bob = Math.sin(t * (0.08 + r * 0.06) + i) * (0.6 + r) * s, hy = y0 - r * 7 * s + bob;
        c.fillStyle = row ? '#0d0806' : '#090504';
        c.beginPath(); c.ellipse(x, hy, 3.3 * s, 3.9 * s, 0, 0, TAU); c.fill(); c.fillRect(x - 6.5 * s, hy + 3.2 * s, 13 * s, 34 * s);
        const ra = 0.55 * Math.max(0, 1 - Math.abs(x - cx) / (150 * s)); if (ra > 0.03) { c.strokeStyle = 'rgba(255,186,120,' + ra.toFixed(3) + ')'; c.lineWidth = Math.max(1, 0.6 * s); c.beginPath(); c.ellipse(x, hy, 3.3 * s, 3.9 * s, 0, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.beginPath(); c.moveTo(x - 6.5 * s, hy + 3.6 * s); c.lineTo(x - 2.5 * s, hy + 3.4 * s); c.moveTo(x + 2.5 * s, hy + 3.4 * s); c.lineTo(x + 6.5 * s, hy + 3.6 * s); c.stroke(); }
        c.fillStyle = row ? '#0d0806' : '#090504';
        if (r > 0.7 && Math.sin(t * 0.06 + i * 3) > -0.2) { const ax = x + (r > 0.85 ? 6 : -6) * s, up = Math.sin(t * 0.3 + i) * 1.2 * s; c.fillRect(ax - 1 * s, hy - 10 * s + up, 2 * s, 13 * s); c.fillStyle = '#2f5c26'; c.fillRect(ax - 2.2 * s, hy - 13.5 * s + up, 4.6 * s, 2.6 * s); }
      }
    }
    // chain-link fence between the crowd and the floor
    if (!IH.fence || IH.fenceS !== s) { const tile = document.createElement('canvas'), T = Math.max(4, Math.round(9 * s)); tile.width = tile.height = T; const x = tile.getContext('2d'); x.strokeStyle = 'rgba(150,130,110,0.7)'; x.lineWidth = Math.max(1, 0.45 * s); x.beginPath(); x.moveTo(0, 0); x.lineTo(T, T); x.moveTo(T, 0); x.lineTo(0, T); x.stroke(); IH.fence = c.createPattern(tile, 'repeat'); IH.fenceS = s; }
    c.save(); c.globalAlpha = 0.28; c.fillStyle = IH.fence; c.fillRect(-sw * 0.2, 70 * s, sw * 1.4, 82 * s); c.globalAlpha = 1; c.fillStyle = '#1e1610'; c.fillRect(-sw * 0.2, 69 * s, sw * 1.4, 1.6 * s); c.restore();
    // floor
    g = c.createLinearGradient(0, 150 * s, 0, 216 * s); g.addColorStop(0, '#1d140d'); g.addColorStop(1, '#2c2016'); c.fillStyle = g; c.fillRect(-sw * 0.2, 150 * s, sw * 1.4, 70 * s);
    // the bulb swings, its beam cuts the smoke
    const ang = 0.085 * Math.sin(t * 0.034), Lc = 40, bx = Math.sin(ang) * Lc, by = Math.cos(ang) * Lc - 2, fy = 158, fx = bx + Math.tan(ang) * (fy - by);
    const BX = cx + bx * s, BY = by * s, FX = cx + fx * s, FY = fy * s, w0 = 2.2 * s, w1 = 44 * s;
    c.strokeStyle = '#140c08'; c.lineWidth = Math.max(1, 0.6 * s); c.beginPath(); c.moveTo(cx, -12 * s); c.lineTo(BX, BY); c.stroke();
    c.save(); c.globalCompositeOperation = 'lighter';
    const pg = c.createRadialGradient(0, 0, 0, 0, 0, w1 * 1.5); pg.addColorStop(0, 'rgba(255,200,130,0.42)'); pg.addColorStop(1, 'rgba(255,200,130,0)');
    c.save(); c.translate(FX, FY); c.scale(1, 0.2); c.fillStyle = pg; c.fillRect(-w1 * 1.5, -w1 * 1.5, w1 * 3, w1 * 3); c.restore();
    const cone = () => { c.beginPath(); c.moveTo(BX - w0, BY + 2 * s); c.lineTo(BX + w0, BY + 2 * s); c.lineTo(FX + w1, FY); c.lineTo(FX - w1, FY); c.closePath(); };
    g = c.createLinearGradient(0, BY, 0, FY); g.addColorStop(0, 'rgba(255,212,150,0.34)'); g.addColorStop(0.6, 'rgba(255,212,150,0.1)'); g.addColorStop(1, 'rgba(255,212,150,0.03)');
    c.fillStyle = g; cone(); c.fill();
    c.save(); cone(); c.clip(); ST.smokeDraw(c, '255,206,140', 0.5, t * 0.35, t * 0.8, sh * 0.6); c.restore();
    const bg = c.createRadialGradient(BX, BY + 2 * s, 0, BX, BY + 2 * s, 26 * s); bg.addColorStop(0, 'rgba(255,236,190,0.9)'); bg.addColorStop(0.2, 'rgba(255,200,120,0.35)'); bg.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = bg; c.fillRect(BX - 26 * s, BY - 24 * s, 52 * s, 52 * s);
    c.restore();
    c.fillStyle = '#fff0c8'; c.fillRect(BX - 1.6 * s, BY - 1 * s, 3.2 * s, 4 * s);
    // two fighters step out of the dark, bow, take their stance
    const sets = IH.sets;
    if (sets) {
      const walk = tt < 84, x = walk ? Math.max(30, 112 - tt * 1.0) : 30;
      let key;
      if (walk) key = 'walk' + (1 + (Math.floor(tt / 7) % 4));
      else if (tt < 92) key = 'ready'; else if (tt < 98) key = 'ready>bow@0.5'; else if (tt < 124) key = 'bow'; else if (tt < 130) key = 'ready>bow@0.5'; else if (tt < 140) key = 'ready';
      else key = ((tt >> 5) % 2) ? 'stance2' : 'stance';
      for (let i = 0; i < 2; i++) {
        const set = sets[i], dir = i ? -1 : 1, lx = i ? x : -x, gx = cx + lx * s, gy = fy * s, fr = set.frame(key, ihPose(key));
        const sh2 = c.createRadialGradient(0, 0, 0, 0, 0, 18 * s); sh2.addColorStop(0, 'rgba(0,0,0,0.6)'); sh2.addColorStop(1, 'rgba(0,0,0,0)');
        c.save(); c.translate(gx, gy + 1 * s); c.scale(1, 0.22); c.fillStyle = sh2; c.fillRect(-18 * s, -18 * s, 36 * s, 36 * s); c.restore();
        c.imageSmoothingEnabled = false; set.draw(c, key, ihPose(key), gx, gy, dir, s);
        const dx = bx - lx, dy = by - (fy - 40), d = Math.hypot(dx, dy) || 1, inten = 0.25 + 0.95 * Math.max(0, 1 - Math.abs(lx - fx) / 80);
        ST.rim(c, set, fr, gx, gy, dir, s, dx / d, dy / d, '255,206,140', inten, 0.4); c.imageSmoothingEnabled = true;
      }
    }
    ST.smokeDraw(c, '90,64,44', 0.18, -t * 0.4, t * 0.05, sh * 1.1);
    c.restore();
  }
  function ihEmbers(c, sw, sh, s, t) {
    const P = IH.embers;
    if (P.length < 70 && t % 2 === 0) for (let i = 0; i < 3; i++) P.push({ x: Math.random() * sw, y: sh + 10 * s, vx: (Math.random() - 0.5) * 0.5 * s, vy: -(0.6 + Math.random() * 1.4) * s, ph: Math.random() * 6, life: 200 + Math.random() * 120, t: 0, c: Math.random() < 0.5 ? '255,170,60' : '255,100,40' });
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t++; p.x += p.vx + Math.sin(t * 0.04 + p.ph) * 0.3 * s; p.y += p.vy; const a = Math.min(1, (p.life - p.t) / 40) * (0.5 + 0.5 * Math.sin(t * 0.3 + p.ph)); if (p.t > p.life || p.y < -10) { P.splice(i, 1); continue; } c.fillStyle = 'rgba(' + p.c + ',' + Math.max(0, a).toFixed(3) + ')'; c.beginPath(); c.arc(p.x, p.y, (0.7 + 0.5 * Math.sin(p.ph + t * 0.2)) * s, 0, TAU); c.fill(); }
    c.restore();
  }
  function introHD(c, t) {
    const sw = c.canvas.width, sh = c.canvas.height, s = sh / 216, cx = sw / 2;
    ST.prep(c); ST.t++; ST.flares.length = 0;
    c.save(); c.imageSmoothingEnabled = true; c.fillStyle = '#000'; c.fillRect(0, 0, sw, sh);
    if (t < 40) { // the tube warms up
      const k = t / 40, h = Math.max(2, Math.pow(k, 3) * sh), w = sw * Math.min(1, k * 3);
      c.fillStyle = '#ffffff'; c.fillRect(cx - w / 2, sh / 2 - h / 2, w, h);
      if (t > 30) { c.fillStyle = 'rgba(40,60,200,' + ((t - 30) / 10).toFixed(3) + ')'; c.fillRect(0, 0, sw, sh); }
      c.restore(); return;
    }
    ihBuild(sw, sh);
    let grade;
    if (t < 152) { ihCity(c, t, sw, sh, s); grade = ['rgba(120,60,210,0.42)', 'rgba(255,80,130,0.3)']; ST.letter = 0; }
    else {
      const fa = useArt() && t >= 300 ? Math.min(1, (t - 300) / 26) : 0;
      if (fa < 1) ihPit(c, t, sw, sh, s);
      if (fa > 0) { c.save(); c.globalAlpha = fa; ART.draw(c, 'menu', 0, 0, sw, sh, { z: 1.12 + (t - 300) * 0.00035, fx: 0.64, fy: 0.5 }); c.restore(); }
      grade = ['rgba(255,150,60,0.28)', 'rgba(90,20,10,0.45)']; ST.letter += (1 - ST.letter) * 0.05;
    }
    if (t >= 142 && t < 166) { const a = t < 152 ? (t - 142) / 10 : 1 - (t - 152) / 14; c.fillStyle = 'rgba(0,0,0,' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; c.fillRect(0, 0, sw, sh); }
    if (t >= 300) { // the title is forged in fire
      const lt = t - 300, L0 = ihLogo(sw, sh), kk = ease3(Math.min(1, lt / 12)), sc = 1.55 - 0.55 * kk;
      c.fillStyle = 'rgba(10,0,0,' + ((useArt() ? 0.46 : 0.62) * Math.min(1, lt / 10)).toFixed(3) + ')'; c.fillRect(0, 0, sw, sh);
      const rg = c.createRadialGradient(cx, 66 * s, 0, cx, 66 * s, 150 * s); rg.addColorStop(0, 'rgba(255,80,30,' + (0.22 * kk).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(255,80,30,0)'); c.fillStyle = rg; c.fillRect(0, 0, sw, sh);
      ihEmbers(c, sw, sh, s, t);
      const shake = lt < 18 ? (18 - lt) / 18 * 3 * s : 0, ox = (Math.random() - 0.5) * shake, oy = (Math.random() - 0.5) * shake;
      const lw = L0.w * sc, lh = L0.h * sc, lx = cx - lw / 2 + ox, ly = 66 * s - lh / 2 + oy;
      c.save(); c.globalAlpha = kk;
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = kk * (0.55 + 0.15 * Math.sin(t * 0.08)); c.drawImage(L0.glow, lx - L0.pad * sc, ly - L0.pad * sc, L0.glow.width * sc, L0.glow.height * sc);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = kk; c.drawImage(L0.cv, lx, ly, lw, lh);
      const sp = (lt - 14) / 40; // a sweep of light runs across the metal
      if (sp > 0 && sp < 1.2) {
        const tx = IH.tmp.getContext('2d'), W2 = IH.tmp.width, H2 = IH.tmp.height, px = -W2 * 0.3 + sp * W2 * 1.3;
        tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, W2, H2); tx.drawImage(L0.cv, 0, 0);
        tx.globalCompositeOperation = 'source-atop'; const sg = tx.createLinearGradient(px - 40 * s, 0, px + 40 * s, H2 * 0.4); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.95)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); tx.fillStyle = sg; tx.fillRect(0, 0, W2, H2);
        c.globalCompositeOperation = 'lighter'; c.drawImage(IH.tmp, lx, ly, lw, lh);
        ST.flares.push([lx + px * sc, ly + lh * 0.45, 1.2, '255,210,150']);
      }
      c.restore();
      if (lt > 30) { c.save(); c.globalAlpha = Math.min(1, (lt - 30) / 24); c.translate(cx, 110 * s); c.scale(1, 0.17); const bb = c.createRadialGradient(0, 0, 0, 0, 0, 170 * s); bb.addColorStop(0, 'rgba(0,0,0,0.72)'); bb.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = bb; c.fillRect(-170 * s, -170 * s, 340 * s, 340 * s); c.restore(); }
      if (lt > 30) { c.save(); c.globalAlpha = Math.min(1, (lt - 30) / 24); ST.txt(c, 'WAY OF THE WARRIOR', cx, 104 * s, 8.5 * s, '#ffffff', 'center', 300, 6 * s); c.restore(); }
      if (lt > 60) { c.save(); c.globalAlpha = Math.min(1, (lt - 60) / 24) * 0.92; ST.txt(c, L.t('tagline'), cx, 117 * s, 6.4 * s, '#ffd6a8', 'center', 500, 1.2 * s); c.restore(); }
    }
    c.restore();
    ST.cine(c, { grade, vig: 0.62 });
    if (t > 420 && (t >> 4) % 2) ST.txt(c, 'PRESS START', cx, sh - 8 * s, 8 * s, '#ffffff', 'center', 800, 4 * s);
    ST.txt(c, L.t('skip'), sw - ST.margin(s), sh - 4 * s, 4.6 * s, 'rgba(255,255,255,0.45)', 'right', 500, 0.5 * s);
  }
  let introSets = null;
  const Intro = {
    enter() {
      A.sfx('power'); IH.rain.length = 0; IH.embers.length = 0;
      if (R.hd && !IH.sets) { const lt = { rim: '#ffd9a0', amb: '#0a0503', ambK: 0.42 }; IH.sets = [new SP.SpriteSet(F.BY_ID.kai.look, false, { hd: true, light: lt }), new SP.SpriteSet(F.BY_ID.han.look, false, { hd: true, light: lt })]; }
      if (!introSets) { const sil = (b, h) => ({ build: b, outfit: 'gi', hair: h, colors: { skin: '#120808', gi: '#120808', belt: '#120808', hair: '#120808', outline: '#2a0a06' } }); introSets = [new SP.SpriteSet(sil('normal', 'short'), true), new SP.SpriteSet(sil('heavy', 'knot'), true)]; }
    },
    step() {
      const t = this.t;
      if (R.hd && IH.sets && t < 40) for (const set of IH.sets) { const k = IH_KEYS[t % IH_KEYS.length]; if (!set.has(k)) set.frame(k, ihPose(k)); }
      if (t === 40) { zoomIn(); A.play('title'); if (R.hd) A.setAmbience('rain'); }
      if (R.hd && t === 102) A.sfx('thunder');
      if (R.hd && t === 152) A.setAmbience('crowd');
      if (t === 300) { A.sfx('gong'); G.flash = 6; }
      if (t >= 560) this.finish();
    },
    finish() { if (this.done) return; this.done = true; A.setAmbience(null); ST.reset(); Object.assign(IH, { key: '', far: null, mid: null, logo: null, logoKey: '', tmp: null, sets: null, fence: null }); IH.rain.length = 0; IH.embers.length = 0; goFull(); setScene(Menu); },
    drawHD(c) { introHD(c, this.t); },
    tap() { if (this.t > 10) { A.play('title'); this.finish(); } },
    draw(c) {
      const t = this.t, cx = R.cx, W = R.W;
      BG(c);
      if (t < 40) { // CRT turn-on
        const k = t / 40, h = Math.max(1, Math.round(Math.pow(k, 3) * R.H)), w = Math.round(W * Math.min(1, k * 3));
        c.fillStyle = '#ffffff'; c.fillRect(Math.round(cx - w / 2), Math.round(R.H / 2 - h / 2), w, h);
        if (t > 30) { c.fillStyle = 'rgba(40,60,200,' + (t - 30) / 10 + ')'; c.fillRect(0, 0, W, R.H); }
        return;
      }
      const H = AR.helpers;
      // sky and rising sun
      H.vgrad(c, 0, 0, W, 150, ['#0a0418', '#3a0c2a', '#a02a1a', '#f07a2a'], R.classic);
      const sy = Math.max(96, 190 - (t - 40) * 0.55);
      H.circ(c, cx, sy, 46, '#ff5a2a'); H.circ(c, cx, sy, 40, '#ff7a30'); for (let i = 0; i < 6; i++) { c.fillStyle = '#3a0c2a'; c.fillRect(cx - 50, Math.round(sy + 8 + i * 7), 100, 2 + (i >> 1)); }
      // skyline
      let s = 3; for (let x = 0; x < W;) { s = (s * 16807) % 2147483647; const w = 10 + s % 20, h = 16 + (s >> 5) % 40; c.fillStyle = '#100410'; c.fillRect(x, 150 - h, w, h); x += w; }
      H.vgrad(c, 0, 150, W, 66, ['#100410', '#2a0818', '#4a1420'], R.classic);
      for (let i = 0; i < 10; i++) { c.fillStyle = 'rgba(255,120,50,0.45)'; c.fillRect(Math.round(cx - 30 + Math.sin(t * 0.05 + i) * 20), 154 + i * 6, 60 - i * 4, 1); }
      if (t > 90 && t < 300) { const n = Math.min(20, Math.floor((t - 90) / 3)), s1 = 'HONG KONG 1988'.slice(0, n); R.text(c, s1, cx, 22, { a: 'c', s: 2, c: '#ffd890', sh: '#300808' }); }
      // silhouettes walk in and bow
      if (t > 120) {
        const k = Math.min(1, (t - 120) / 110), x0 = cx - 150 + k * 92, x1 = cx + 150 - k * 92;
        const bow = t > 240 && t < 300, walk = k < 1;
        const pose = n => walk ? 'walk' + (1 + (Math.floor(t / 7) % 4)) : bow ? 'bow' : 'stance';
        introSets[0].draw(c, pose(0), SP.POSES[pose(0)], x0, 150, 1);
        introSets[1].draw(c, pose(1), SP.POSES[pose(1)], x1, 150, -1);
      }
      if (t >= 300) {
        const k = Math.min(1, (t - 300) / 8), sc = Math.round(9 - k * 4);
        R.text(c, 'KUMITE', cx - 10, 52 - sc * 3, { a: 'c', s: sc, c: '#e02818', sh: '#200000' });
        R.text(c, '’88', cx + sc * 17, 52 - sc * 3 + sc * 2, { a: 'l', s: Math.max(2, sc - 2), c: '#ffd040', sh: '#301800' });
        if (t > 330) R.text(c, 'WAY OF THE WARRIOR', cx, 92, { a: 'c', s: 1, c: '#ffffff', sh: '#400000' });
        if (t > 360) R.text(c, L.t('tagline'), cx, 104, { a: 'c', size: 9, c: '#ffd0a0', sh: '#200000' });
        if (t > 420 && (t >> 4) % 2) R.text(c, 'PRESS START', cx, 196, { a: 'c', s: 2, c: '#ffffff', sh: '#000' });
      }
      R.text(c, L.t('skip'), W - 4, R.H - 10, { a: 'r', size: 8, c: '#806060' });
    }
  };

  // ---- 3. attract demo used behind menus ----
  const Demo = {
    m: null, n: 0,
    make() {
      const ids = F.ALL, a = ids[rnd(ids.length)];
      let b = a, guard = 0;
      while (b === a && guard++ < 8) b = ids[rnd(ids.length)];
      if (b === a) b = ids.find(x => x !== a);
      const da = F.BY_ID[a], db = F.BY_ID[b];
      this.arena = ['dojo', 'dojo', 'garden', 'dawn', 'temple', 'final'][this.n++ % 6];
      const m = new K.Match({ rules: 'sport', p1: { def: da }, p2: { def: db }, classic: R.classic, skipIntro: false, look: lookFor(this.arena) });
      m.setCtrl(0, new K.AI.AI(m.f[0], m.f[1], da.ai, 2 + Math.random() * 1.5, m)); m.setCtrl(1, new K.AI.AI(m.f[1], m.f[0], db.ai, 2 + Math.random() * 1.5, m));
      m.on(ev => { if (ev.type === 'hit') { if (R.hd) ST.burst(R.cx + ev.x, R.ground + ev.y, ev.heavy ? 'heavy' : 'hit'); else R.burst(R.cx + ev.x, R.ground + ev.y, ev.heavy ? 'heavy' : 'hit'); } if (ev.type === 'point' || ev.type === 'hit') AR.cheer(0.3); });
      this.m = m; this.hd = R.hd; ST.reset();
    },
    step() {
      if (!this.m || this.m.state === 'done' || this.hd !== R.hd) this.make();
      this.m.step(null); if (R.hd) { ST.ts = this.m.slow > 0 ? (this.m.slowRate || 0.3) : 1; ST.tick(this.m); for (const f of this.m.f) ST.prewarm(f.set, 2); }
    },
    draw(c) { if (!this.m) this.make(); drawMatch(c, this.m, { names: null }); },
    drawHD(c) { if (!this.m) this.make(); ST.frame(c, this.m, { names: null }, this.arena); ST.hud(c, this.m, {}); if (this.m.banner) ST.banner(c, this.m.banner, subFor(this.m.banner.word)); }
  };

  // ---- shared match renderer ----
  function drawMatch(c, m, info) {
    AR.use(info.arena || Demo.arena || 'dojo', R.W, !R.classic);
    AR.drawBack(c, m, G.t, R.W);
    for (const f of m.f) if (f) R.shadow(c, R.cx + f.x, f.hw + 2, f.h);
    if (m.pots) for (const p of m.pots) R.shadow(c, R.cx + p.x, Math.round(p.r * 0.8), -p.y);
    const fs = m.f.filter(Boolean).slice().sort((a, b) => (a.state === 'attack') - (b.state === 'attack'));
    for (const f of fs) R.drawFighter(c, f, R.classic);
    if (m.pots) for (const p of m.pots) drawPot(c, R.cx + p.x, R.ground + p.y, p.rot, p.kind, p.r);
    if (info.boxes) for (const f of m.f) if (f) R.drawBoxes(c, f);
    R.drawParts(c, G.paused ? 0 : 1);
    AR.drawFront(c, m, G.t, R.W);
    if (info.hud !== false) R.hud(c, m, info);
    if (m.banner && info.banner !== false) R.banner(c, m.banner, subFor(m.banner.word));
  }
  const POTC = { tsubo: ['#5a2a10', '#c86a32', '#e8a060', '#ead7ae'], tokkuri: ['#28386a', '#e8ecf0', '#ffffff', '#3050a8'], kame: ['#1c1008', '#4a3020', '#8a6040', '#8c5a38'], kin: ['#6a4008', '#e0a830', '#fff0a0', '#b81e22'] };
  function drawPot(c, x, y, rot, kind, r) {
    const H = AR.helpers, C = POTC[kind] || POTC.tsubo, rr = Math.max(4, Math.round(r || 5)); x = Math.round(x); y = Math.round(y);
    H.circ(c, x, y, rr, C[0]); H.circ(c, x, y, rr - 1, C[1]);
    c.fillStyle = C[3]; c.fillRect(x - rr + 2, y, rr * 2 - 3, 1);
    c.fillStyle = C[2]; c.fillRect(x - 2, y - rr + 2, 2, 1);
    c.fillStyle = C[0]; c.fillRect(x - 2, y - rr - 2, 5, 2);
    c.fillStyle = C[2]; c.fillRect(x + Math.round(Math.cos(rot) * (rr - 2)) - 1, y + Math.round(Math.sin(rot) * (rr - 3)), 2, 1);
  }
  function ease3(x) { return 1 - Math.pow(1 - x, 3); }
  function subFor(w) { const k = 'c_' + w; return L.T[k] ? L.t(k) : null; }

  /* ================= menus ================= */
  const Menu = {
    enter() { document.body.classList.remove('ingame'); A.play('menu'); A.setAmbience(null); I.versus = false; mainMenu(); if (G.updateReady) { location.reload(); } },
    step() { if (!useArt()) Demo.step(); },
    draw(c) { Demo.draw(c); c.fillStyle = 'rgba(4,4,20,0.35)'; c.fillRect(0, 0, R.W, R.H); },
    drawHD(c) { if (useArt()) ART.backdrop(c, this.t); else Demo.drawHD(c); },
    tap() { }
  };
  function beltLine() { const b = S.beltProgress(); return L.t('belt' + b.b) + ' · ' + L.t('xp') + ' ' + S.data.xp; }
  function mainMenu() {
    const has = !!S.data.kumite;
    if (ART) ART.setBg('menu');
    UI.panel({
      title: 'KUMITE ’88', sub: beltLine() + ' · ' + L.t('hiscore') + ' ' + S.hi('arcade'), cls: 'main',
      items: [
        { icon: '戦', label: L.t('arcade'), sub: L.t('d_arcade'), on: () => startFlow('arcade') },
        { icon: '闘', label: L.t('kumite'), sub: L.t('d_kumite') + (has ? ' · ' + L.t('round') + ' ' + (S.data.kumite.idx + 1) + '/8' : ''), on: () => startFlow('kumite') },
        { icon: '生', label: L.t('survival'), sub: L.t('d_survival'), on: () => startFlow('survival') },
        { icon: '対', label: L.t('versus'), sub: L.t('d_versus'), on: () => startFlow('versus') },
        { icon: '稽', label: L.t('training'), sub: L.t('d_training'), on: () => startFlow('training') },
        { icon: '静', label: L.t('mokuso'), sub: L.t('d_mokuso'), on: () => startFlow('mokuso') },
        { t: 'row', items: [{ label: L.t('records'), cls: 'half', on: () => records('stats') }, { label: L.t('settings'), cls: 'half', on: () => settings(mainMenu) }] },
        { t: 'html', html: '<div class="note">v' + VERSION + ' · ' + UI.esc(L.t('saved')) + '</div>' }
      ]
    });
  }

  // ---- fighter select ----
  const thumbCache = {};
  function thumb(def, size) { const k = def.id + size + JSON.stringify(def.look.colors.belt); if (!thumbCache[k]) thumbCache[k] = SP.portrait(def.look, size); return thumbCache[k]; }
  // stand-in key art for a fighter whose portrait has not been painted yet: the HD sprite under one lamp
  const keyArtCache = {};
  function pixelKeyArt(def, mirror) {
    const ck = def.id + (mirror ? 'm' : ''); if (keyArtCache[ck]) return keyArtCache[ck];
    const W = 360, H = 540, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'); x.fillStyle = '#050308'; x.fillRect(0, 0, W, H);
    const cone = x.createLinearGradient(0, 0, 0, H); cone.addColorStop(0, 'rgba(255,210,150,0.30)'); cone.addColorStop(1, 'rgba(255,210,150,0.02)');
    x.fillStyle = cone; x.beginPath(); x.moveTo(W * 0.42, 0); x.lineTo(W * 0.58, 0); x.lineTo(W * 0.95, H); x.lineTo(W * 0.05, H); x.closePath(); x.fill();
    const fl = x.createRadialGradient(W / 2, H * 0.93, 0, W / 2, H * 0.93, W * 0.45); fl.addColorStop(0, 'rgba(255,200,140,0.35)'); fl.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = fl; x.fillRect(0, 0, W, H);
    const pc = SP.poseCanvas(def.look, 'stance', false, 2, { rim: '#ffd9a0', amb: '#0a0503', ambK: 0.25 }), k = 3;
    x.imageSmoothingEnabled = false; x.save(); x.translate(W / 2, H * 0.93); if (mirror) x.scale(-1, 1);
    x.drawImage(pc, -(SP.OX * 2 + 4) * k, -SP.OY * 2 * k, 160 * k, 160 * k); x.restore();
    const vg = x.createRadialGradient(W / 2, H * 0.45, H * 0.2, W / 2, H * 0.5, H * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.75)');
    x.fillStyle = vg; x.fillRect(0, 0, W, H);
    return (keyArtCache[ck] = cv);
  }
  // the same stand-in as a square face card (crisp HD pixels of the head)
  function pixelFace(def, size) {
    const ck = 'pf' + def.id + size; if (keyArtCache[ck]) return keyArtCache[ck];
    const b = SP.BUILDS[def.look.build] || SP.BUILDS.normal, sk = SP.skeleton(SP.POSES.stance, b);
    const pc = SP.poseCanvas(def.look, 'stance', false, 2, { rim: '#ffd9a0', amb: '#0a0503', ambK: 0.2 });
    const cv = document.createElement('canvas'); cv.width = cv.height = size; const x = cv.getContext('2d');
    const g = x.createRadialGradient(size / 2, size * 0.3, 0, size / 2, size / 2, size * 0.8); g.addColorStop(0, '#4a3020'); g.addColorStop(1, '#080506');
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    const side = 40, hx = (SP.OX + sk.head[0]) * 2, hy = (SP.OY + sk.head[1]) * 2 + 6;
    x.imageSmoothingEnabled = false; x.drawImage(pc, hx - side / 2, hy - side / 2, side, side, 0, 0, size, size);
    return (keyArtCache[ck] = cv);
  }
  function paintPortrait(cv, def) {
    if (ART.paint(cv, 'f:' + def.id)) return;
    const d = Math.min(3, window.devicePixelRatio || 1), w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); if (!w || !h) return;
    cv.width = w; cv.height = h; const x = cv.getContext('2d'), src = pixelKeyArt(def), sc = Math.max(w / src.width, h / src.height);
    x.imageSmoothingEnabled = false; x.drawImage(src, (w - src.width * sc) / 2, (h - src.height * sc) / 2, src.width * sc, src.height * sc);
  }
  function pickFighter(title, cb, back, opts) {
    opts = opts || {};
    const unlocked = S.data.unlocked.fighters;
    const ids = F.ALL, art = useArt();
    const p = UI.panel({ title, wide: true, back, cls: art ? 'fselp' : '', items: [{ t: 'html', html: art
      ? '<div class="fsel"><div class="fport" id="fport"><canvas></canvas></div><div class="fside"><div class="grid" id="fgrid"></div><div class="info" id="finfo"></div></div></div>'
      : '<div class="grid" id="fgrid"></div><div class="info" id="finfo"></div>' }] });
    const grid = p.querySelector('#fgrid'), info = p.querySelector('#finfo'), port = p.querySelector('#fport');
    const cards = [];
    let fi = Math.max(0, ids.indexOf(opts.def || 'kai'));
    const show = i => {
      cards.forEach((c, k) => c.classList.toggle('f', k === i)); fi = i;
      const id = ids[i], d = F.BY_ID[id], lock = !unlocked.includes(id);
      if (port) { // the portrait: one face, one light
        port.classList.toggle('lock', lock); paintPortrait(port.firstChild, d);
        port.classList.remove('flash'); void port.offsetWidth; port.classList.add('flash'); ART.setBg('a:' + d.arena);
      }
      if (lock) { info.innerHTML = '<b>???</b><br>' + UI.esc(L.t('locked')); return; }
      const bio = L.bio(id), bar = (n, v) => '<span>' + n + '</span><b style="width:' + Math.round(v * 60) + '%"></b>';
      info.innerHTML = '<b>' + UI.esc(d.name) + '</b> · ' + UI.esc(L.country(d.country)) + ' · ' + UI.esc(bio.style) + '<br><i>' + UI.esc(bio.line) + '</i>' +
        '<div class="bars">' + bar('SPD', d.spd) + bar('POW', d.pow) + bar('DEF', d.def) + bar('VIT', d.vit) + '</div>';
    };
    const pick = i => { const id = ids[i]; if (!unlocked.includes(id)) { UI.sound('back'); return; } UI.sound('select'); cb(id); };
    ids.forEach((id, i) => {
      const d = id === 'kai' ? F.withBelt(F.BY_ID.kai, S.data.belt) : F.BY_ID[id];
      const card = document.createElement('div'); card.className = 'card' + (unlocked.includes(id) ? '' : ' lock');
      const fc = art && (ART.face(id, 128) || pixelFace(d, 128)), cv = fc || thumb(d, 48), cc = document.createElement('canvas'); cc.width = cc.height = fc ? 128 : 48; cc.getContext('2d').drawImage(cv, 0, 0); if (fc) cc.className = 'face';
      card.appendChild(cc); const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = unlocked.includes(id) ? d.name.split(' ').slice(-1)[0].replace(/"/g, '') : '???'; card.appendChild(nm);
      card.addEventListener('click', () => { if (fi === i) pick(i); else { show(i); UI.sound('menu'); } });
      grid.appendChild(card); cards.push(card);
    });
    const cols = () => Math.max(1, Math.round(grid.clientWidth / (cards[0].offsetWidth + 6)));
    UI.custom = n => {
      if (n === 'left') { show((fi + ids.length - 1) % ids.length); UI.sound('menu'); return true; }
      if (n === 'right') { show((fi + 1) % ids.length); UI.sound('menu'); return true; }
      if (n === 'up') { show((fi - cols() + ids.length * 4) % ids.length); UI.sound('menu'); return true; }
      if (n === 'down') { show((fi + cols()) % ids.length); UI.sound('menu'); return true; }
      if (n === 'ok') { pick(fi); return true; }
      return false;
    };
    show(fi);
  }
  function pickArena(cb, back) {
    const ids = AR.ORDER, un = S.data.unlocked.arenas, art = useArt();
    const p = UI.panel({ title: L.t('selArena'), wide: true, back, items: [{ t: 'html', html: '<div class="grid" id="agrid" style="grid-template-columns:repeat(auto-fill,minmax(140px,1fr))"></div>' }] });
    const grid = p.querySelector('#agrid'), cards = []; let fi = 0;
    const cur = Demo.arena;
    ids.forEach((id, i) => {
      const card = document.createElement('div'); card.className = 'card' + (un.includes(id) ? '' : ' lock');
      const cv = document.createElement('canvas');
      if (art) cv.className = 'athumb';
      else { cv.width = 144; cv.height = 72; AR.use(id, 432, true); cv.getContext('2d').drawImage(AR.A[id].layer, 0, 0, 432, 216, 0, 0, 144, 72); }
      card.appendChild(cv); const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = un.includes(id) ? L.arena(id) : '???'; card.appendChild(nm);
      card.addEventListener('click', () => { if (fi === i && un.includes(id)) { UI.sound('select'); cb(id); } else { fi = i; mark(); UI.sound('menu'); } });
      grid.appendChild(card); cards.push(card);
      if (art) ART.paint(cv, 'a:' + id);
    });
    Demo.arena = cur;
    const mark = () => { cards.forEach((c, k) => c.classList.toggle('f', k === fi)); if (art) ART.setBg('a:' + ids[fi]); };
    UI.custom = n => {
      if (n === 'left' || n === 'up') { fi = (fi + ids.length - 1) % ids.length; mark(); UI.sound('menu'); return true; }
      if (n === 'right' || n === 'down') { fi = (fi + 1) % ids.length; mark(); UI.sound('menu'); return true; }
      if (n === 'ok') { if (un.includes(ids[fi])) { UI.sound('select'); cb(ids[fi]); } else UI.sound('back'); return true; }
      return false;
    };
    mark();
  }
  function pickDiff(cb, back) {
    UI.panel({ title: L.t('diff'), back, focus: st().diff, items: [0, 1, 2, 3, 4].map(d => ({ label: L.t('d' + d), on: () => { st().diff = d; S.save(); cb(d); } })) });
  }

  /* ================= mode flows ================= */
  function startFlow(mode) {
    const back = () => mainMenu();
    if (mode === 'arcade') return pickFighter(L.t('selFighter'), id => pickDiff(d => runArcade(id, d), back), back);
    if (mode === 'survival') return pickFighter(L.t('selFighter'), id => pickDiff(d => runSurvival(id, d), back), back);
    if (mode === 'kumite') {
      if (S.data.kumite) return UI.panel({ title: L.t('kumite'), back, items: [
        { label: L.t('continueT'), sub: L.t('round') + ' ' + (S.data.kumite.idx + 1) + '/8 · ' + L.t('d' + S.data.kumite.diff), on: () => kumiteBracket() },
        { label: L.t('newT'), on: () => pickFighter(L.t('selFighter'), id => pickDiff(d => { S.data.kumite = { fighter: id, diff: d, idx: 0, card: F.ladder(id, Math.random) }; S.save(); kumiteBracket(); }, back), back) },
        { label: L.t('back'), on: back }] });
      return pickFighter(L.t('selFighter'), id => pickDiff(d => { S.data.kumite = { fighter: id, diff: d, idx: 0, card: F.ladder(id, Math.random) }; S.save(); kumiteBracket(); }, back), back);
    }
    if (mode === 'versus') return pickFighter(L.t('p1') + ' — ' + L.t('selFighter'), a => pickFighter(L.t('p2') + ' — ' + L.t('selFighter'), b =>
      UI.panel({ title: L.t('rules'), back, items: [{ label: L.t('r_sport'), on: () => pickArena(ar => runVersus(a, b, 'sport', ar), back) }, { label: L.t('r_kumite'), on: () => pickArena(ar => runVersus(a, b, 'kumite', ar), back) }] }), back, { def: 'mori' }), back);
    if (mode === 'training') return pickFighter(L.t('selFighter'), id => UI.panel({ title: L.t('training'), back, items: [
      { icon: '稽', label: L.t('trainPartner'), sub: L.t('d_training'), on: () => pickArena(ar => runTraining(id, ar), back) },
      { icon: '壺', label: L.t('bonusPractice'), sub: L.t('d_bonusPr'), on: () => pickArena(ar => runBonusPractice(id, ar), back) },
      { label: L.t('back'), on: back }] }), back);
    if (mode === 'mokuso') return pickFighter(L.t('selFighter'), id => pickArena(ar => runMokuso(id, ar), back), back);
  }
  function playerDef(id) { const d = F.BY_ID[id]; return id === 'kai' ? F.withBelt(d, S.data.belt) : d; }
  function oppDef(id, mine) { return id === mine ? F.opponent(id, mine) : F.BY_ID[id]; }
  function kumiteCard(T) {
    if (!F.validCard(T.card, T.fighter)) { T.card = T.idx > 0 ? F.legacyLadder(T.fighter) : F.ladder(T.fighter, Math.random); if (!F.validCard(T.card, T.fighter)) T.card = F.ladder(T.fighter); S.save(); }
    return T.card;
  }

  // ---- VS screen ----
  // VS with the key art: two faces, one word
  function vsArt(sc, c) {
    const t = sc.t, a = sc.a, b = sc.b, label = sc.label, sw = c.canvas.width, sh = c.canvas.height, s = sh / 216, cx = sw / 2, k = ease3(Math.min(1, t / 20));
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.fillStyle = '#030206'; c.fillRect(0, 0, sw, sh);
    const slant = 34 * s;
    const half = left => { c.beginPath(); if (left) { c.moveTo(0, 0); c.lineTo(cx + slant, 0); c.lineTo(cx - slant, sh); c.lineTo(0, sh); } else { c.moveTo(cx + slant, 0); c.lineTo(sw, 0); c.lineTo(sw, sh); c.lineTo(cx - slant, sh); } c.closePath(); };
    const ph = sh * 1.03 * (1 + 0.035 * Math.min(1, t / 300)), pw = ph * 2 / 3;
    for (const left of [true, false]) {
      const d = left ? a : b, tx = left ? sw * 0.26 : sw * 0.74, x0 = left ? -pw : sw + pw, x = x0 + (tx - x0) * k, px = x - pw / 2;
      c.save(); half(left); c.clip();
      if (!ART.draw(c, 'f:' + d.id, px, sh - ph, pw, ph)) { c.imageSmoothingEnabled = false; c.drawImage(pixelKeyArt(d, !left), px, sh - ph, pw, ph); c.imageSmoothingEnabled = true; }
      // feather the picture's edges into the dark
      for (const [ex, dir] of [[px, 1], [px + pw, -1]]) { const g = c.createLinearGradient(ex, 0, ex + dir * 46 * s, 0); g.addColorStop(0, 'rgba(3,2,6,1)'); g.addColorStop(1, 'rgba(3,2,6,0)'); c.fillStyle = g; c.fillRect(dir > 0 ? ex - sw : ex - 46 * s, 0, sw + 46 * s, sh); }
      // cool light for the player, hot light for the challenger
      c.globalCompositeOperation = 'soft-light';
      const tg = c.createLinearGradient(left ? 0 : sw, 0, cx, 0); tg.addColorStop(0, left ? 'rgba(70,130,255,0.9)' : 'rgba(255,60,50,0.9)'); tg.addColorStop(1, 'rgba(128,128,128,0)');
      c.fillStyle = tg; c.fillRect(0, 0, sw, sh);
      c.globalCompositeOperation = 'source-over';
      c.restore();
    }
    const bg = c.createLinearGradient(0, sh * 0.62, 0, sh); bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(0,0,0,0.85)'); c.fillStyle = bg; c.fillRect(0, sh * 0.6, sw, sh * 0.4);
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,230,180,' + (0.5 + 0.3 * Math.sin(t * 0.2)) + ')'; c.lineWidth = 1.5 * s; c.beginPath(); c.moveTo(cx + slant, 0); c.lineTo(cx - slant, sh); c.stroke();
    if (t >= 20 && t < 32) { c.fillStyle = 'rgba(255,240,220,' + (0.55 * (1 - (t - 20) / 12)).toFixed(3) + ')'; c.fillRect(0, 0, sw, sh); }
    c.globalCompositeOperation = 'source-over';
    if (t >= 20 && t < 40) ST.flares.push([cx, sh * 0.45, 1.3 * (1 - (t - 20) / 20), '255,200,140']);
    c.restore();
    ST.letter = 0; ST.sepia = 0; ST.desat = 0; ST.impact = 0; ST.lightning = 0;
    ST.cine(c, { vig: 0.5 });
    c.save();
    if (t > 12) {
      const p = Math.min(1, (t - 12) / 8), sc2 = 1 + (1 - ease3(p)) * 1.6;
      c.translate(cx, sh * 0.45); c.scale(sc2, sc2); c.transform(1, 0, -0.15, 1, 0, 0);
      c.font = '900 ' + Math.round(40 * s) + 'px ' + ST.FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      const vg = c.createLinearGradient(0, -20 * s, 0, 20 * s); vg.addColorStop(0, '#fff6d0'); vg.addColorStop(0.5, '#ffc440'); vg.addColorStop(1, '#b86a10');
      c.shadowColor = 'rgba(255,160,40,0.9)'; c.shadowBlur = 18 * s; c.fillStyle = vg; c.fillText('VS', 0, 0);
      c.shadowBlur = 0; c.lineWidth = 1.2 * s; c.strokeStyle = 'rgba(60,20,0,0.8)'; c.strokeText('VS', 0, 0);
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    const m = ST.margin(s), ka = Math.min(1, Math.max(0, (t - 14) / 14));
    c.globalAlpha = ka;
    ST.txt(c, a.name, m + 4 * s, sh - 30 * s, 14 * s, '#ffffff', 'left', 900, 1.5 * s);
    ST.txt(c, L.country(a.country) + (L.BIO[a.id] ? ' · ' + L.bio(a.id).style : ''), m + 4 * s, sh - 20 * s, 6.5 * s, 'rgba(200,215,255,0.92)', 'left', 500, 0.6 * s);
    ST.txt(c, b.name, sw - m - 4 * s, sh - 30 * s, 14 * s, '#ffd0c8', 'right', 900, 1.5 * s);
    ST.txt(c, L.country(b.country) + (L.BIO[b.id] ? ' · ' + L.bio(b.id).style : ''), sw - m - 4 * s, sh - 20 * s, 6.5 * s, 'rgba(255,210,200,0.92)', 'right', 500, 0.6 * s);
    if (L.BIO[b.id]) { c.globalAlpha = Math.min(1, Math.max(0, (t - 34) / 20)); ST.txt(c, '“' + L.bio(b.id).line + '”', sw - m - 4 * s, sh - 11 * s, 6 * s, 'rgba(255,255,255,0.72)', 'right', 400, 0.3 * s); }
    c.globalAlpha = 1;
    if (label) ST.txt(c, label, cx, 16 * s, 7.5 * s, '#ffe08a', 'center', 800, 3 * s);
    if (t > 40) { c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.1); ST.txt(c, L.t('tapCont'), cx, sh - 6 * s, 5.5 * s, 'rgba(255,255,255,0.8)', 'center', 600, 2 * s); }
    c.restore();
  }
  function vsScreen(a, b, label, next) {
    setScene({
      a, b, label, next,
      enter() {
        document.body.classList.remove('ingame'); UI.clear(); this.pa = SP.portrait(a.look, 72); this.pb = SP.portrait(b.look, 72); A.sfx('gong');
        if (R.hd) { const lt = { rim: '#fff0dc', amb: '#200a20', ambK: 0.06 }; this.sa = new SP.SpriteSet(a.look, false, { hd: true, light: lt }); this.sb = new SP.SpriteSet(b.look, false, { hd: true, light: lt }); }
      },
      drawHD(c) {
        if (useArt() && (ART.has('f:' + a.id) || ART.has('f:' + b.id))) return vsArt(this, c);
        const t = this.t, sw = c.canvas.width, sh = c.canvas.height, s = sh / 216, k = ease3(Math.min(1, t / 22)), cx = sw / 2;
        c.save(); c.fillStyle = '#05030a'; c.fillRect(0, 0, sw, sh);
        const slant = 34 * s;
        const half = (left) => { c.beginPath(); if (left) { c.moveTo(0, 0); c.lineTo(cx + slant, 0); c.lineTo(cx - slant, sh); c.lineTo(0, sh); } else { c.moveTo(cx + slant, 0); c.lineTo(sw, 0); c.lineTo(sw, sh); c.lineTo(cx - slant, sh); } c.closePath(); };
        for (const left of [true, false]) {
          c.save(); half(left); c.clip();
          const g = c.createLinearGradient(left ? 0 : sw, 0, cx, sh); g.addColorStop(0, left ? '#0a1a5a' : '#5a0a14'); g.addColorStop(1, left ? '#02040f' : '#100206'); c.fillStyle = g; c.fillRect(0, 0, sw, sh);
          c.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 26; i++) { const y = ((i * 37 + t * (left ? 5 : -5) * (1 + (i % 3))) % (sh + 40) + sh + 40) % (sh + 40) - 20; c.fillStyle = left ? 'rgba(90,140,255,0.08)' : 'rgba(255,80,80,0.08)'; c.fillRect(0, y, sw, (1 + (i % 3)) * s * 0.6); }
          const gx = left ? sw * 0.27 : sw * 0.73, gl = c.createRadialGradient(gx, sh * 0.62, 0, gx, sh * 0.62, 90 * s); gl.addColorStop(0, left ? 'rgba(90,150,255,0.35)' : 'rgba(255,90,70,0.35)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gl; c.fillRect(0, 0, sw, sh);
          c.restore();
        }
        c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,230,180,' + (0.5 + 0.3 * Math.sin(t * 0.2)) + ')'; c.lineWidth = 1.5 * s; c.beginPath(); c.moveTo(cx + slant, 0); c.lineTo(cx - slant, sh); c.stroke(); c.restore();
        if (this.sa) {
          const u = s * 2.05, bob = q => (Math.sin(t * 0.06) * 0.5 + 0.5) >= q;
          const keyFor = (set) => { const ph = (Math.sin(t * 0.06) * 0.5 + 0.5), q = Math.round(ph * 4) / 4; return q <= 0 ? ['stance', SP.POSES.stance] : q >= 1 ? ['stance2', SP.POSES.stance2] : ['stance>stance2@' + q, SP.blend(SP.POSES.stance, SP.POSES.stance2, q)]; };
          void bob;
          const xa = -60 * s + k * (sw * 0.27 + 60 * s), xb = sw + 60 * s - k * (sw + 60 * s - sw * 0.73), fy = sh * 0.97;
          for (const [set, x, d] of [[this.sa, xa, 1], [this.sb, xb, -1]]) {
            c.save(); c.translate(x, fy); c.scale(1, 0.18); const sg = c.createRadialGradient(0, 0, 0, 0, 0, 40 * s); sg.addColorStop(0, 'rgba(0,0,0,0.6)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.fillRect(-40 * s, -40 * s, 80 * s, 80 * s); c.restore();
            const [kk, pp] = keyFor(set); c.imageSmoothingEnabled = false; set.draw(c, kk, pp, x, fy, d, u);
          }
        }
        const na = a.name, nb = b.name;
        ST.txt(c, na, 14 * s, 34 * s, 15 * s, '#ffffff', 'left', 900, 1.5 * s);
        ST.txt(c, L.country(a.country) + (L.BIO[a.id] ? ' · ' + L.bio(a.id).style : ''), 14 * s, 44 * s, 6.5 * s, 'rgba(200,215,255,0.9)', 'left', 500, 0.6 * s);
        ST.txt(c, nb, sw - 14 * s, 34 * s, 15 * s, '#ffd0c8', 'right', 900, 1.5 * s);
        ST.txt(c, L.country(b.country) + (L.BIO[b.id] ? ' · ' + L.bio(b.id).style : ''), sw - 14 * s, 44 * s, 6.5 * s, 'rgba(255,210,200,0.9)', 'right', 500, 0.6 * s);
        if (L.BIO[b.id]) { c.save(); c.globalAlpha = Math.min(1, Math.max(0, (t - 30) / 20)); ST.txt(c, '“' + L.bio(b.id).line + '”', sw - 14 * s, 54 * s, 6 * s, 'rgba(255,255,255,0.7)', 'right', 400, 0.3 * s); c.restore(); }
        if (t > 12) {
          const p = Math.min(1, (t - 12) / 8), sc2 = 1 + (1 - ease3(p)) * 1.6;
          c.save(); c.translate(cx, sh * 0.45); c.scale(sc2, sc2); c.transform(1, 0, -0.15, 1, 0, 0);
          c.font = '900 ' + Math.round(40 * s) + 'px ' + ST.FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
          const vg = c.createLinearGradient(0, -20 * s, 0, 20 * s); vg.addColorStop(0, '#fff6d0'); vg.addColorStop(0.5, '#ffc440'); vg.addColorStop(1, '#b86a10');
          c.shadowColor = 'rgba(255,160,40,0.9)'; c.shadowBlur = 18 * s; c.fillStyle = vg; c.fillText('VS', 0, 0);
          c.shadowBlur = 0; c.lineWidth = 1.2 * s; c.strokeStyle = 'rgba(60,20,0,0.8)'; c.strokeText('VS', 0, 0); c.restore();
        }
        if (label) ST.txt(c, label, cx, 16 * s, 7.5 * s, '#ffe08a', 'center', 800, 3 * s);
        if (t > 40) { c.save(); c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.1); ST.txt(c, L.t('tapCont'), cx, sh - 10 * s, 6 * s, 'rgba(255,255,255,0.8)', 'center', 600, 2 * s); c.restore(); }
        c.restore();
      },
      step() { if (this.t === 20 && useArt()) A.sfx('thud'); if (this.t > 170) this.tap(); },
      tap() { if (this.done || this.t < 20) return; this.done = true; next(); },
      draw(c) {
        const t = this.t, W = R.W, cx = R.cx, k = Math.min(1, t / 18);
        BG(c, '#0a0208');
        for (let i = 0; i < 24; i++) { c.fillStyle = i % 2 ? '#1a0610' : '#2a0a12'; AR.helpers.poly(c, [[cx, 108], [cx + Math.cos(i / 24 * 6.283 + t * 0.004) * 400, 108 + Math.sin(i / 24 * 6.283 + t * 0.004) * 400], [cx + Math.cos((i + 1) / 24 * 6.283 + t * 0.004) * 400, 108 + Math.sin((i + 1) / 24 * 6.283 + t * 0.004) * 400]], c.fillStyle); }
        const xa = Math.round(-80 + k * (cx - 150 + 80)), xb = Math.round(W + 8 - k * (W + 8 - (cx + 78)));
        c.fillStyle = '#f0c040'; c.fillRect(xa - 3, 47, 78, 78); c.fillRect(xb - 3, 47, 78, 78);
        c.drawImage(this.pa, xa, 50); c.save(); c.translate(xb + 72, 50); c.scale(-1, 1); c.drawImage(this.pb, 0, 0); c.restore();
        R.text(c, a.name, xa + 36, 132, { a: 'c', c: '#ffffff', sh: '#000' }); R.text(c, b.name, xb + 36, 132, { a: 'c', c: '#ff5a4a', sh: '#000' });
        R.text(c, L.country(a.country), xa + 36, 142, { a: 'c', size: 8, c: '#c0c0e0' }); R.text(c, L.country(b.country), xb + 36, 142, { a: 'c', size: 8, c: '#c0c0e0' });
        if (L.BIO[b.id]) R.text(c, L.bio(b.id).style, xb + 36, 153, { a: 'c', size: 8, c: '#ffb090' });
        if (t > 14) R.text(c, 'VS', cx, 76, { a: 'c', s: Math.max(3, 8 - Math.floor((t - 14) / 2)), c: '#ffd040', sh: '#401000' });
        if (label) R.text(c, label, cx, 18, { a: 'c', s: 2, c: '#ffffff', sh: '#400000', sys: !R.bitmapOK(label) });
        if (t > 40 && (t >> 4) % 2) R.text(c, L.t('tapCont'), cx, 196, { a: 'c', size: 9, c: '#a0a0c0' });
      }
    });
  }

  /* ================= the fight scene ================= */
  function Fight(cfg) {
    // cfg: {mode, rules, p1, p2 (defs), ai2:{pers,lvl}|null, dummy, arena, info, onEnd, touch, training, mokuso, hp1, hp2}
    if (cfg.p1 && cfg.p2 && cfg.p1.id === cfg.p2.id && cfg.mode !== 'versus' && !cfg.training && !cfg.mokuso) {
      const alt = F.opponent(cfg.p2.id, cfg.p1.id); cfg.p2 = alt; if (cfg.ai2) cfg.ai2.pers = alt.ai;
    }
    const sc = { cfg, touchMode: cfg.touch || 'single' };
    sc.enter = function () {
      document.body.classList.add('ingame'); UI.clear(); I.clear(); G.floats = []; R.parts.length = 0;
      I.versus = cfg.mode === 'versus';
      buildTouch(sc.touchMode);
      const mo = { rules: cfg.rules, p1: { def: cfg.p1, hp: cfg.hp1 }, p2: cfg.p2 ? { def: cfg.p2, hp: cfg.hp2 } : null, classic: R.classic, skipIntro: !!cfg.skipIntro, regen: cfg.training || cfg.mokuso, look: lookFor(cfg.arena) };
      const m = sc.m = new K.Match(mo);
      if (cfg.ai2) m.setCtrl(1, new K.AI.AI(m.f[1], m.f[0], cfg.ai2.pers, cfg.ai2.lvl, m));
      if (G.autoP1 && cfg.rules !== 'bonus') m.setCtrl(0, new K.AI.AI(m.f[0], m.f[1], cfg.p1.ai, G.autoP1, m));
      if (cfg.dummy) { sc.dummy = new K.AI.Dummy(m.f[1], m.f[0], cfg.dummy, m); m.setCtrl(1, sc.dummy); }
      m.on(ev => onEvent(sc, ev));
      ST.reset(); sc.replay = null;
      sc.rec = R.hd && !cfg.training && !cfg.mokuso && cfg.mode !== 'survival' && cfg.rules !== 'bonus' ? { buf: [], ev: [], lastSf: -1 } : null;
      const ad = AR.A[cfg.arena] || AR.A.dojo;
      A.play(cfg.mokuso ? 'calm' : cfg.music || ad.music); A.setAmbience(cfg.mokuso ? 'mokuso' : ad.amb);
      if (cfg.rules === 'bonus') { m.call('bonus'); A.play('bonus'); if (R.hd && K.Pottery) { try { K.Pottery.prewarm(!G.paint); } catch (e) { report(e); } } }
    };
    sc.exit = function () { try { if (sc.m) for (const f of sc.m.f) if (f && f.set) f.set.dispose(); } catch (e) { } if (sc.replay) { sc.replay = null; ST.replayCam = null; ST.ts = 1; } document.body.classList.remove('replay'); document.body.classList.remove('ingame'); const lb = $('lessonBar'); if (lb) lb.remove(); I.clear(); A.setAmbience(null); };
    sc.step = function () {
      if (G.paused) return;
      if (sc.replay) { replayStep(sc); return; }
      // portrait: only when the phone really is held upright for a moment (not a lock-screen flicker)
      if (I.isTouch && document.body.classList.contains('touch') && !sc.finished) {
        sc.upT = isPortrait() ? (sc.upT || 0) + 1 : 0;
        if (sc.upT > 24) { sc.upT = 0; pause(sc); return; }
      }
      // a finished fight never waits forever
      if (sc.m.state === 'done' && !sc.replay && !sc.finished) { sc.doneT = (sc.doneT || 0) + 1; if (sc.doneT > 120) finishFight(sc, sc.endEv); }
      const m = sc.m, f0 = m.f[0], f1 = m.f[1];
      const in0 = I.read(0, f0.face, f0.air), in1 = f1 ? I.read(1, f1.face, f1.air) : null;
      m.step([in0, cfg.mode === 'versus' ? in1 : null]);
      if (sc.rec) { try { recordFrame(sc); } catch (e) { report(e); sc.rec = null; } }
      if (R.hd) { ST.ts = m.slow > 0 ? (m.slowRate || 0.3) : 1; ST.tick(m); if (m.state !== 'fight' || sc.t < 600) for (const f of m.f) if (f) ST.prewarm(f.set, m.state === 'fight' ? 1.5 : 4); }
      if (cfg.training && sc.lesson) lessonTick(sc, in0);
      if (cfg.mokuso) { S.data.stats.mokuso += 1 / 60; if (sc.t % 3600 === 0) { S.addXP(5); } if (S.data.stats.mokuso >= 600) S.award('calm'); }
      if (m.zoom && !R.classic) { const z = m.zoom; if (z.t > 90) m.zoom = null; }
      if (!cfg.training && !cfg.mokuso && cfg.mode !== 'demo') S.data.stats.time += 1 / 60;
    };
    sc.draw = function (c) {
      const m = sc.m;
      drawMatch(c, m, Object.assign({ arena: cfg.arena, boxes: sc.boxes, hud: !cfg.mokuso, banner: !cfg.mokuso }, cfg.info || {}, cfg.infoFn ? cfg.infoFn() : {}));
      for (let i = G.floats.length - 1; i >= 0; i--) { const f = G.floats[i]; f.t++; if (f.t > (f.life || 50)) { G.floats.splice(i, 1); continue; } R.text(c, f.text, f.x, f.y - f.t * (f.rise === undefined ? 0.3 : f.rise), { a: 'c', s: f.s || 1, size: f.size, c: f.c || '#ffd040', sh: '#000', sys: f.sys }); }
      if (cfg.mokuso) mokusoText(c, sc);
      if (cfg.rules === 'bonus' && !m.banner && m.state === 'fight' && m.st < 230) { R.text(c, L.t('bonusLabel'), R.cx, 40, { a: 'c', size: 11, c: '#ffffff', sh: '#000' }); R.text(c, L.t('bonusHint'), R.cx, 54, { a: 'c', size: 8, c: '#ffe0c0', sh: '#000', sys: true }); }
    };
    sc.drawHD = function (c) {
      if (sc.replay) { drawReplay(c, sc); return; }
      const m = sc.m, info = Object.assign({ arena: cfg.arena, boxes: sc.boxes }, cfg.info || {}, cfg.infoFn ? cfg.infoFn() : {});
      ST.frame(c, m, info, cfg.arena);
      if (!cfg.mokuso) { ST.hud(c, m, info); if (m.banner) ST.banner(c, m.banner, subFor(m.banner.word)); }
      for (let i = G.floats.length - 1; i >= 0; i--) { const f = G.floats[i]; if (!G.paused) f.t++; if (f.t > (f.life || 50)) G.floats.splice(i, 1); }
      ST.floats(c, G.floats);
      const s = c.canvas.height / 216;
      if (cfg.mokuso) { const per = 900, t = sc.t % per, i = Math.floor(sc.t / per) % L.WISDOM.length, a = t < 90 ? t / 90 : t > per - 90 ? (per - t) / 90 : 1; c.save(); c.globalAlpha = Math.max(0, a) * 0.92; ST.txt(c, L.pick(L.WISDOM[i]), c.canvas.width / 2, 30 * s, 8.5 * s, '#fff6e6', 'center', 400, 0.6 * s); c.restore(); }
      if (cfg.rules === 'bonus' && !m.banner && m.state === 'fight' && m.st < 230) { // after the BONUS STAGE title has gone
        const a = Math.min(1, m.st > 200 ? (230 - m.st) / 30 : 1); c.save(); c.globalAlpha = a; c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 6 * s;
        ST.txt(c, L.t('bonusLabel'), c.canvas.width / 2, 48 * s, 10 * s, '#ffffff', 'center', 800, 1 * s);
        ST.txt(c, L.t('bonusHint'), c.canvas.width / 2, 60 * s, 6 * s, 'rgba(255,236,214,0.95)', 'center', 500, 0.3 * s); c.restore();
      }
    };
    sc.fx = function () {
      const m = sc.m, fx = { shake: m.shake, flash: G.flash };
      if (m.zoom && !R.classic) { const t = m.zoom.t, e = t < 20 ? t / 20 : t > 70 ? Math.max(0, 1 - (t - 70) / 20) : 1; if (e > 0) fx.zoom = { k: 1 + 0.45 * e * e * (3 - 2 * e), x: R.cx + m.zoom.x, y: R.ground + m.zoom.y }; }
      return fx;
    };
    sc.tap = function () { if (sc.replay && sc.replay.t > 6) endReplay(sc); };
    sc.nav = function (n) { if (sc.replay) { if (sc.replay.t > 6) endReplay(sc); return true; } if (n === 'pause' || (n === 'back' && !G.paused)) { if (G.paused) resume(sc); else pause(sc); return true; } return false; };
    return sc;
  }
  /* ---------- KO replay (HD): the decisive moment again — slower, closer, on film ---------- */
  function recordFrame(sc) {
    const m = sc.m, rec = sc.rec;
    if (m.sf === rec.lastSf) return; rec.lastSf = m.sf;
    if (m.state !== 'fight' && m.state !== 'point' && m.state !== 'over') return;
    if (rec.keyF !== undefined && m.sf > rec.keyF + 60) return;
    rec.buf.push({ sf: m.sf, j: { ref: m.judge.ref, w: m.judge.w, r: m.judge.r }, f: m.f.map(f => f && { x: f.x, h: f.h, face: f.face, p: f.pose(false), fx: f.fx ? f.fx() : null, state: f.state, mt: f.mt, move: f.move, flash: f.flash }) });
    if (rec.buf.length > 360) rec.buf.shift();
  }
  function recEvent(sc, ev) {
    const rec = sc.rec, m = sc.m, t = ev.type;
    if (t === 'hit' || t === 'block' || t === 'parry' || t === 'thud' || t === 'swing') {
      rec.ev.push({ sf: m.sf, type: t, x: ev.x, y: ev.y, heavy: ev.heavy, high: ev.high, blood: ev.blood, ko: ev.ko, fx: ev.f ? ev.f.x : 0, snd: ev.move && ev.move.snd, dir: ev.att ? ev.att.face : 1 });
      if (rec.ev.length > 160) rec.ev.shift();
    }
    if ((t === 'ko' || t === 'final') && rec.keyF === undefined) { rec.keyF = m.sf; rec.key = { x: ev.x, y: ev.y, move: t === 'ko' ? ev.move : (m.pending && m.pending.move), winner: t === 'ko' ? ev.winner : (m.pending ? m.pending.side : 0) }; }
  }
  function applySnap(rp, snap) {
    snap.f.forEach((q, i) => { const f = rp.m.f[i]; if (!q || !f) return; f.x = q.x; f.h = q.h; f.face = q.face; f._p = q.p; f._fx = q.fx; f.state = q.state; f.mt = q.mt; f.move = q.move; f.flash = q.flash; });
    rp.m.judge = { ref: snap.j.ref, w: snap.j.w, r: snap.j.r, t: 0 };
  }
  function startReplay(sc, endEv) {
    const rec = sc.rec, buf = rec.buf, m = sc.m;
    if (!buf.length || !rec.key) return false;
    const idx = sf => { const i = buf.findIndex(q => q.sf >= sf); return i < 0 ? buf.length - 1 : i; };
    const i0 = idx(rec.keyF - 84), i1 = idx(rec.keyF + 44), ki = idx(rec.keyF);
    if (i1 - i0 < 40) return false;
    const proxy = rf => ({ set: rf.set, def: rf.def, order: rf.order, hp: rf.hp, hpMax: rf.hpMax, st: rf.st, stMax: rf.stMax, hw: rf.hw, combo: 0, x: 0, h: 0, face: 1, state: 'idle', mt: 0, move: null, flash: 0, _p: null, _fx: null, pose() { return this._p; }, fx() { return this._fx; }, tired: () => false });
    const pm = { f: m.f.map(f => f && proxy(f)), state: 'replay', replay: true, judge: { ref: 0, w: 0, r: 0, t: 0 }, pots: null, zoom: null, rules: m.rules, points: m.points, kind: m.kind, shake: 0 };
    const kx = R.W / 2 + rec.key.x, ky = R.ground + rec.key.y;
    sc.replay = { i0, i1, ki, pos: i0, t: 0, hold: 0, end: endEv, m: pm, cam: { x: kx + (rec.key.x > 0 ? -26 : 26), y: R.ground - 52 + Math.max(-10, Math.min(4, rec.key.y + 44)) * 0.5, z: 1.26 }, kx, ky };
    applySnap(sc.replay, buf[i0]);
    ST.replayCam = sc.replay.cam; ST.fx.length = 0; ST.ghosts = [[], []];
    document.body.classList.add('replay'); I.clear();
    A.sfx('rewind');
    return true;
  }
  function replayEvent(e, slow) {
    const cx = R.cx, gy = R.ground;
    if (e.type === 'hit') {
      ST.burst(cx + e.x, gy + e.y, e.heavy ? 'heavy' : 'hit');
      if (e.blood) ST.burst(cx + e.x, gy + e.y, 'blood', e.ko ? 18 : 10, e.dir);
      if (slow) { A.sfx('slowHit'); if (e.ko || e.heavy) A.sfx('heart'); } else A.sfx(e.high ? 'hitHead' : e.heavy ? 'hitH' : 'hit');
      if (e.ko && R.hd) ST.impactFrame(e.x, e.y);
    } else if (e.type === 'block') { ST.burst(cx + e.x, gy + e.y, 'block'); A.sfx('block'); }
    else if (e.type === 'parry') { ST.burst(cx + e.x, gy + e.y, 'parry'); A.sfx('parry'); }
    else if (e.type === 'thud') { ST.contact(cx + e.fx, 'thud', 0); A.sfx('thud'); }
    else if (e.type === 'swing' && e.snd) A.sfx(e.snd);
    if (e.type === 'hit' && G.paint) ST.hitLight(e.x, e.y, e.heavy || e.ko);
  }
  function replayStep(sc) {
    const rp = sc.replay, rec = sc.rec; rp.t++;
    if (rp.t < 16) { ST.ts = 1; ST.tick(rp.m); return; }
    const rel = rp.pos - rp.ki, sp = rel < -22 ? 1 : rel < 16 ? 0.25 : 0.5;
    ST.ts = sp;
    const a = Math.floor(rp.pos); rp.pos = Math.min(rp.i1, rp.pos + sp); const b = Math.floor(rp.pos);
    if (b !== a) {
      applySnap(rp, rec.buf[b]);
      const sf0 = rec.buf[a].sf, sf1 = rec.buf[b].sf;
      for (const e of rec.ev) if (e.sf > sf0 && e.sf <= sf1) replayEvent(e, sp < 0.5);
    }
    const fs = rp.m.f.filter(Boolean), mid = fs.length === 2 ? R.W / 2 + (fs[0].x + fs[1].x) / 2 : rp.kx;
    rp.cam.x += ((mid * 0.35 + rp.kx * 0.65) - rp.cam.x) * 0.04;
    rp.cam.z = 1.26 + Math.min(0.16, rp.t * 0.0009);
    ST.tick(rp.m);
    if (rp.pos >= rp.i1 && ++rp.hold > 36) endReplay(sc);
  }
  function endReplay(sc) {
    const rp = sc.replay; if (!rp || rp.done) return; rp.done = true;
    sc.replay = null; ST.replayCam = null; ST.ts = 1; ST.fx.length = 0; ST.ghosts = [[], []];
    document.body.classList.remove('replay'); I.clear();
    finishFight(sc, rp.end);
  }
  // hand a finished fight to its mode exactly once, whatever happened on the way (replay, pause, lock screen)
  function finishFight(sc, ev) {
    if (sc.finished) return; sc.finished = true;
    setTimeout(() => {
      if (G.scene !== sc) return;
      if (G.paused) { G.paused = false; UI.clear(); }
      try { if (sc.cfg.onEnd) sc.cfg.onEnd(ev || { type: 'end' }, sc.m); }
      catch (e) { report(e); UI.panel({ title: L.t('menu'), items: [{ label: L.t('menu'), on: () => setScene(Menu) }] }); }
    }, 0);
  }
  function report(e) { try { console.error(e); } catch (x) { } }
  function drawReplay(c, sc) {
    const rp = sc.replay, sw = c.canvas.width, sh = c.canvas.height, s = sh / 216, rec = sc.rec;
    ST.frame(c, rp.m, { arena: sc.cfg.arena }, sc.cfg.arena);
    c.save();
    if (rp.t < 16) { // tape rewinds
      const k = 1 - rp.t / 16;
      c.fillStyle = 'rgba(6,6,10,' + (0.9 * k).toFixed(3) + ')'; c.fillRect(0, 0, sw, sh);
      for (let i = 0; i < 24; i++) { const y = Math.random() * sh, h = (1 + Math.random() * 5) * s; c.fillStyle = 'rgba(255,255,255,' + (0.05 + Math.random() * 0.3 * k).toFixed(3) + ')'; c.fillRect(0, y, sw, h); }
      c.fillStyle = 'rgba(255,255,255,' + k.toFixed(3) + ')'; const tx = sw / 2, ty = sh / 2, a = 9 * s;
      for (const o of [-a * 0.9, a * 0.15]) { c.beginPath(); c.moveTo(tx + o + a, ty - a * 0.7); c.lineTo(tx + o, ty); c.lineTo(tx + o + a, ty + a * 0.7); c.closePath(); c.fill(); }
    }
    const bar = sh * 0.1 * Math.min(1, ST.letter + 0.001), mx = ST.margin(s), cy = bar / 2;
    if ((rp.t >> 4) % 2 === 0) { c.fillStyle = '#ff2a2a'; c.beginPath(); c.arc(mx + 3 * s, cy, 2.6 * s, 0, Math.PI * 2); c.fill(); }
    ST.txt(c, L.t('replay'), mx + 9 * s, cy + 3 * s, 8 * s, '#ffffff', 'left', 800, 2.5 * s);
    ST.txt(c, L.t('skip'), sw - mx, cy + 2.4 * s, 5.4 * s, 'rgba(255,255,255,0.6)', 'right', 500, 0.5 * s);
    const k = rec.key, w = k && sc.m.f[k.winner];
    if (w && k.move && L.T['m_' + k.move]) ST.txt(c, w.def.name + '  ·  ' + L.t('m_' + k.move).toUpperCase(), sw / 2, sh - cy + 2.6 * s, 7 * s, '#ffd36a', 'center', 700, 2 * s);
    ST.txt(c, (ST.ts >= 1 ? '1' : ST.ts) + '×', sw - mx, sh - cy + 2.4 * s, 6 * s, 'rgba(255,255,255,0.7)', 'right', 600, 1 * s);
    c.restore();
  }
  function float(text, x, y, o) { G.floats.push(Object.assign({ text, x, y, t: 0 }, o || {})); }
  function fxb(x, y, kind, n, dir) { if (R.hd) ST.burst(x, y, kind, n, dir); else R.burst(x, y, kind, n); }
  // the floor answers: in the KUMITE 1988 arenas by what it is made of (water, dust, grit, leaves), elsewhere a puff of dust
  function floorFx(x, kind, dir, n) { if (R.hd) ST.contact(x, kind, dir); else R.burst(x, R.ground, 'dust', n); }
  function onEvent(sc, ev) {
    const m = sc.m, cx = R.cx, gy = R.ground;
    if (ev.type === 'hit') ev.blood = R.hd && st().blood !== false && !!m.rules.health && ev.heavy && (ev.ko || (ev.high && Math.random() < 0.6));
    if (sc.rec && !sc.replay) recEvent(sc, ev);
    switch (ev.type) {
      case 'swing': A.sfx(ev.move.snd); if ((ev.move.id === 'rh' || ev.move.id === 'bk' || ev.move.id === 'jk') && Math.random() < 0.6) A.sfx('kiai', ev.f.order ? 0.88 : 1.08); break;
      case 'hit': {
        A.sfx(ev.high ? 'hitHead' : ev.heavy ? 'hitH' : 'hit');
        fxb(cx + ev.x, gy + ev.y, ev.heavy ? 'heavy' : 'hit'); if (ev.heavy && !R.classic) fxb(cx + ev.x, gy + ev.y, 'sweat');
        if (ev.blood) fxb(cx + ev.x, gy + ev.y, 'blood', ev.ko ? 18 : 10, ev.att.face);
        if (ev.counter && R.hd && ev.heavy) ST.impactFrame(ev.x, ev.y);
        if (ev.counter) float('COUNTER!', cx + ev.x, gy + ev.y - 12, { c: '#ff6040' });
        if (ev.move.id === 'sw') floorFx(cx + ev.def.x, 'slide', ev.att.face, 10);
        if (R.hd && G.paint) ST.hitLight(ev.x, ev.y, ev.heavy || ev.counter || ev.ko);
        if (ev.combo >= 2 && m.rules.health) float(ev.combo + ' HIT', cx + ev.att.x, gy - 74, { c: '#ffd040', s: 1 });
        AR.cheer(ev.heavy ? 0.45 : 0.2); if (ev.heavy) A.sfx('ooh');
        if (ev.att.order === 0 && sc.cfg.mode !== 'versus') I.haptic();
        if (sc.cfg.onHit) sc.cfg.onHit(ev);
        break;
      }
      case 'block': A.sfx('block'); fxb(cx + ev.x, gy + ev.y, 'block'); break;
      case 'parry': A.sfx('parry'); fxb(cx + ev.x, gy + ev.y, 'parry'); if (R.hd && G.paint) ST.hitLight(ev.x, ev.y, false); float('PARRY', cx + ev.f.x, gy - 74, { c: '#a0e8ff' }); if (ev.f.order === 0 && sc.cfg.mode !== 'versus') { S.data.stats.parries++; if (S.data.stats.parries >= 10) S.award('wall'); } break;
      case 'guardbreak': float('GUARD BREAK', cx + ev.f.x, gy - 74, { c: '#ff8040' }); A.sfx('hitH'); break;
      case 'dodged': float('MISS', cx + ev.f.x, gy - 70, { c: '#c0c0ff', life: 30 }); break;
      case 'dash': A.sfx('dodge'); floorFx(cx + ev.f.x, 'dash', -ev.f.face * (ev.dir || 1), 6); if (ev.f.order === 0) I.haptic(); break;
      case 'dodge': A.sfx('dodge'); if (R.hd) ST.contact(cx + ev.f.x, 'step', ev.f.face); break;
      case 'feint': A.sfx('feint'); break;
      case 'step': if (Math.random() < 0.6) A.sfx('step'); if (R.hd) ST.contact(cx + ev.f.x + ev.f.face * (Math.random() < 0.5 ? -3 : 3), 'step', 0); break;
      case 'jump': A.sfx('jump'); if (R.hd) ST.contact(cx + ev.f.x, 'jump', 0); break;
      case 'land': A.sfx('land'); floorFx(cx + ev.f.x, 'land', 0, 4); break;
      case 'thud': if (ev.settle) { A.sfx('land'); floorFx(cx + ev.f.x, 'land', 0, 6); break; } A.sfx('thud'); floorFx(cx + ev.f.x, 'thud', 0, 12); if (!R.hd || !ST.cineFor(sc.cfg.arena)) fxb(cx + ev.f.x, gy, 'quake'); break;
      case 'roll': A.sfx('dodge'); floorFx(cx + ev.f.x, 'roll', ev.f.face, 5); break;
      case 'call': if (sc.cfg.mokuso) break; if (ev.word === 'perfect' && m.kind === 'bonus') { fxb(cx, 0, 'confetti', 46); AR.cheer(1); A.sfx('cheer'); } A.speak(ev.word); if (ev.word === 'hajime' && (sc.cfg.arena === 'pit' || sc.cfg.arena === 'final' || sc.cfg.arena === 'temple') && m.frame < 400) A.sfx('gong'); if (ev.word === 'shobu' || ev.word === 'time') A.sfx('gong'); break;
      case 'point': AR.cheer(0.8); A.sfx('cheer'); if (sc.cfg.onPoint) sc.cfg.onPoint(ev); break;
      case 'ko': A.sfx('ko'); AR.cheer(1); A.sfx('cheer'); if (R.hd) { ST.impactFrame(ev.x, ev.y); if (!ST.cineFor(sc.cfg.arena)) fxb(cx + ev.x, gy + ev.y, 'quake'); else ST.hitLight(ev.x, ev.y, true); } else if (!R.classic) G.flash = 5; m.call('ko', ev.winner); break;
      case 'final': if (R.hd) ST.impactFrame(ev.x, ev.y); break;
      case 'adapt': if (ev.f.order === 1 && sc.cfg.mode !== 'versus') float(L.t('adapt', { n: ev.f.def.name.split(' ').slice(-1)[0].replace(/"/g, ''), m: L.t('m_' + ev.move).toLowerCase() }), R.cx, 46, { sys: true, size: 9, c: '#ffb0a0', rise: 0, life: 150 }); break;
      case 'potThrow': A.sfxPan('potThrow', (ev.side || 0) * 0.75); break;
      case 'potBreak': {
        const pan = Math.max(-0.8, Math.min(0.8, ev.x / 120)); A.sfxPan(ev.kind === 'kame' ? 'potBreakBig' : 'potBreak', pan); if (ev.kind === 'kin') A.sfxPan('coins', pan); if (ev.kind === 'tokkuri') A.sfxPan('splash', pan);
        if (R.hd && K.Pottery) { K.Pottery.shatter(ev, 'strike', !G.paint); if (G.paint) ST.hitLight(ev.x, ev.y, ev.kind === 'kin' || ev.kind === 'kame' || ev.last); } else fxb(cx + ev.x, gy + ev.y, 'shards');
        float('+' + ev.pts, cx + ev.x, gy + ev.y - 12, { c: ev.kind === 'kin' ? '#ffe680' : '#ffd040', s: ev.kind === 'kin' ? 1.15 : 0.85, life: 40, rise: 0.6 });
        I.haptic(); if (ev.last) A.sfx('chime');
        if (sc.cfg.onPot) sc.cfg.onPot(ev); break;
      }
      case 'potHit': A.sfx('hit'); A.sfx('potBreak'); if (R.hd && K.Pottery) K.Pottery.shatter(ev, 'body', !G.paint); else fxb(cx + ev.x, gy + ev.y, 'shards'); break;
      case 'potBlock': A.sfx('block'); A.sfx('potBreak'); if (R.hd && K.Pottery) K.Pottery.shatter(ev, 'block', !G.paint); else fxb(cx + ev.x, gy + ev.y, 'shards'); break;
      case 'potSmash': A.sfxPan('potFloor', Math.max(-0.8, Math.min(0.8, ev.x / 120))); if (R.hd && K.Pottery) K.Pottery.shatter(ev, 'floor', !G.paint); else fxb(cx + ev.x, gy + ev.y, 'shards'); floorFx(cx + ev.x, 'land', 0, 6); break;
      case 'end':
        sc.endEv = ev;
        try { if (sc.rec && sc.rec.keyF !== undefined && R.hd && st().replay !== false && G.scene === sc && startReplay(sc, ev)) break; }
        catch (e) { report(e); sc.replay = null; ST.replayCam = null; ST.ts = 1; document.body.classList.remove('replay'); }
        finishFight(sc, ev); break;
    }
    if (sc.cfg.training && sc.lesson) lessonEvent(sc, ev);
  }

  /* ---------- pause ---------- */
  function isPortrait() {
    const so = screen.orientation && screen.orientation.type;
    if (so) return so.indexOf('portrait') === 0;
    return window.matchMedia ? matchMedia('(orientation: portrait)').matches : innerHeight > innerWidth;
  }
  function pause(sc, quiet) {
    if (G.paused || !sc || !sc.cfg || sc.finished && !sc.replay) return; G.paused = true; ST.ts = 0; I.clear(); if (!quiet) A.sfx('back');
    const back = () => resume(sc);
    UI.panel({ title: L.t('paused'), cls: 'pausePn', back, items: [
      { label: L.t('resume'), on: back },
      ...(sc.cfg.restart ? [{ label: L.t('restart'), on: () => { UI.clear(); sc.cfg.restart(); } }] : []),
      { label: L.t('moveList'), on: () => moveList(() => { G.paused = false; pause(sc); }) },
      { label: L.t('settings'), on: () => settings(() => { G.paused = false; pause(sc); }) },
      { label: L.t('quit'), on: () => { UI.clear(); if (sc.cfg.onQuit) sc.cfg.onQuit(); setScene(Menu); } }
    ] });
  }
  function resume(sc) { UI.clear(); G.paused = false; G.bgPaused = false; I.clear(); A.unlock(); if (sc && sc.upT) sc.upT = 0; if (sc && sc.cfg.training) trainingBar(sc); }
  function moveList(back) {
    const rows = [['jab', 'h_jab'], ['gyk', 'h_gyk'], ['lp', 'h_lp'], ['fk', 'h_fk'], ['rh', 'h_rh'], ['bk', 'h_bk'], ['sw', 'h_sw'], ['jk', 'h_jk'], ['dash', 'h_dash'], ['rise', 'h_rise'], ['block', 'h_block'], ['lblock', 'h_lblock'], ['dodge', 'h_dodge'], ['feint', 'h_feint'], ['parry', 'h_parry'], ['combo', 'h_combo']];
    const M = K.Combat.MOVES;
    const html = '<table class="st">' + rows.map(([id, h]) => '<tr><td>' + UI.esc(L.t('m_' + id)) + (M[id] ? ' <small style="color:#889">' + M[id].s + '/' + M[id].a + '/' + M[id].r + 'f · ' + (M[id].pts >= 1 ? 'IPPON' : '½') + '</small>' : '') + '</td><td>' + UI.esc(L.t(h)) + '</td></tr>').join('') + '</table><div class="note">' + UI.esc(L.t('feel')) + '<br>' + UI.esc(L.t('gamepad')) + '</div>';
    UI.panel({ title: L.t('moveList'), wide: true, back, items: [{ t: 'html', html }, { label: L.t('back'), on: back }] });
  }

  /* ---------- results ---------- */
  function resultPanel(o) {
    // o: {win, title, how, stats, score lines, buttons:[[label,fn]]}
    const s = o.stats;
    const st = s ? '<table class="st">' + [['hits', s.hits], ['blocked', s.blocked], ['counters', s.counters], ['parries', s.parries], ['combo', s.maxCombo], ['feints', s.feintHits + '/' + s.feints]].map(([k, v]) => '<tr><td>' + UI.esc(L.t(k)) + '</td><td>' + v + '</td></tr>').join('') + '</table>' : '';
    UI.panel({ title: o.title, big: true, sub: o.how || '', lock: 900, items: [
      ...(o.lines ? [{ t: 'html', html: '<div class="score">' + o.lines.map(l => UI.esc(l[0]) + ' <b>' + UI.esc(String(l[1])) + '</b>').join('<br>') + '</div>' }] : []),
      { t: 'html', html: st },
      { t: 'row', items: o.buttons.map(([lab, fn]) => ({ label: lab, cls: 'half', on: fn })) }
    ] });
  }
  function howText(res) { return L.t('by_' + res.how); }

  /* ---------- progression after a single-player fight ---------- */
  function progress(res, m, mode, opp, extra) {
    const D = S.data, win = res.winner === 0, ps = res.stats[0];
    D.stats.fights++; if (win) D.stats.wins++; else D.stats.losses++;
    if (res.how === 'ko' && win) D.stats.kos++;
    if (m.kind === 'sport') D.stats.ippons += Math.floor(m.points[0]);
    if (win) {
      const lv = (extra && extra.lvl) || 1;
      S.addXP(100 * (0.6 + lv * 0.25) + (res.how === 'ko' ? 30 : 0) + (res.perfect ? 50 : 0) + Math.floor(m.points[0]) * 15);
      S.award('first');
      if (res.perfect) S.award('perfect');
      if (m.kind === 'sport' && m.points[1] === 0 && sportFull(m)) S.award('clean');
      if (m.kind === 'kumite' && res.hp[0] < 0.1) S.award('edge');
      if (res.how === 'ko' && m.lastHitMove === 'bk') S.award('whirl');
      if (opp) { S.unlockFighter(opp.id); if (opp.arena && opp.arena !== 'final') S.unlockArena(opp.arena); }
      if (D.stats.wins >= 5) S.unlockArena('temple');
      if (mode === 'kumite') S.unlockArena('pit');
    }
    if (ps.counters >= 5) S.award('counter5'); if (ps.feintHits >= 3) S.award('feint3'); if (ps.maxCombo >= 3) S.award('combo3'); if (ps.maxCombo >= 5) S.award('combo5');
    S.save(true);
  }
  function sportFull(m) { return (m.fullOnly0 !== false); }
  function trackPoints(cfg, m) { // remember whether all player points were full ippons; last hitting move
    const prev = cfg.onPoint; cfg.onPoint = ev => { if (ev.side === 0 && ev.value < 1) m().fullOnly0 = false; prev && prev(ev); };
    const ph = cfg.onHit; cfg.onHit = ev => { m().lastHitMove = ev.move.id; ph && ph(ev); };
  }

  /* ================= ARCADE ================= */
  const ARC_ARENAS = ['dojo', 'garden', 'dawn', 'temple', 'hk', 'pit', 'dojo', 'final'];
  function runArcade(fid, diff) {
    const run = { fid, diff, idx: 0, score: 0, cont: 0, card: F.ladder(fid, Math.random) };
    const nextFight = () => {
      const card = run.card, oid = card[run.idx], me = playerDef(fid), op = oppDef(oid, fid);
      vsScreen(me, op, L.t('bout') + ' ' + (run.idx + 1) + '/8', () => fight());
      function fight() {
        const lvl = Math.min(4.4, diff + run.idx * 0.2);
        let sc;
        const cfg = { mode: 'arcade', rules: 'sport', p1: me, p2: op, ai2: { pers: op.ai, lvl }, arena: ARC_ARENAS[run.idx],
          infoFn: () => ({ score: run.score, hi: Math.max(S.hi('arcade'), run.score) }),
          onPoint: ev => { if (ev.side === 0) run.score += ev.value >= 1 ? 1000 : 500; },
          restart: () => setScene(sc = Fight(cfg)), onQuit: () => { },
          onEnd: (ev, m) => {
            const res = m.result; progress(res, m, 'arcade', op, { lvl });
            if (res.winner === 0) {
              const tb = m.time * 100, pb = m.points[1] === 0 ? 5000 : 0; run.score += tb + pb;
              resultPanel({ title: L.t('victory'), how: howText(res), stats: res.stats[0], lines: [[L.t('timeBonus'), tb], [L.t('perfectBonus'), pb], [L.t('total'), run.score]],
                buttons: [[L.t('next'), () => { run.idx++; if (run.idx >= 8) return arcadeClear(); if (run.idx === 3 || run.idx === 6) return bonusStage(run, nextFight); nextFight(); }]] });
              A.play('victory');
            } else { A.play('defeat'); continueScreen(run, () => { run.cont++; run.score = 0; nextFight(); }, () => gameOver('arcade', run.score)); }
          } };
        trackPoints(cfg, () => sc.m);
        setScene(sc = Fight(cfg));
      }
    };
    const arcadeClear = () => {
      S.award('arcade'); if (run.cont === 0) S.award('onecoin');
      run.score += 20000;
      resultPanel({ title: L.t('champion'), how: L.t('arcade') + ' · ' + L.t('d' + diff), lines: [[L.t('total'), run.score]], buttons: [[L.t('ok'), () => gameOver('arcade', run.score, true)]] });
      A.play('promote');
    };
    nextFight();
  }
  function bonusStage(run, next) {
    let sc;
    const cfg = { mode: 'bonus', rules: 'bonus', p1: playerDef(run.fid), arena: run.idx >= 6 ? 'temple' : 'dawn', info: { bonusLabel: L.t('bonusLabel'), streakLabel: L.t('potStreak') },
      onPot: ev => { run.score += ev.pts || 300; },
      onEnd: (ev, m) => {
        const r = m.result, all = r.broken === r.total; if (all) { run.score += 5000; S.award('bonus'); }
        S.addXP(r.broken * 5);
        resultPanel({ title: 'BONUS', how: L.t('bonusResult') + ': ' + r.broken + '/' + r.total, lines: [[L.t('bestStreak'), r.best || 0], [L.t('perfectBonus'), all ? 5000 : 0], [L.t('total'), run.score]], buttons: [[L.t('next'), next]] });
      } };
    setScene(sc = Fight(cfg));
  }
  // the jar stage on its own, from the training menu: any arena, as often as you like
  function runBonusPractice(fid, arena) {
    const cfg = { mode: 'bonus', rules: 'bonus', p1: playerDef(fid), arena, info: { bonusLabel: L.t('bonusLabel'), streakLabel: L.t('potStreak') },
      restart: () => runBonusPractice(fid, arena),
      onEnd: (ev, m) => {
        const r = m.result;
        resultPanel({ title: 'BONUS', how: L.t('bonusResult') + ': ' + r.broken + '/' + r.total, lines: [[L.t('bestStreak'), r.best || 0], [L.t('bScore'), r.score || 0]], buttons: [[L.t('retry'), () => runBonusPractice(fid, arena)], [L.t('menu'), () => setScene(Menu)]] });
      } };
    setScene(Fight(cfg));
  }
  function continueScreen(run, yes, no) {
    let done = false;
    const sc = {
      enter() { document.body.classList.remove('ingame'); UI.panel({ title: L.t('cont'), big: true, lock: 600, items: [{ t: 'row', items: [{ label: L.t('yes'), cls: 'half', on: () => { if (!done) { done = true; A.sfx('coin'); yes(); } } }, { label: L.t('no'), cls: 'half', on: () => { if (!done) { done = true; no(); } } }] }] }); },
      step() { if (this.t % 60 === 0 && this.t <= 600) A.sfx('tick'); if (this.t > 640 && !done) { done = true; no(); } },
      draw(c) { BG(c, '#05020a'); const n = Math.max(0, 9 - Math.floor(this.t / 64)); R.text(c, String(n), R.cx, 56, { a: 'c', s: 8, c: n < 4 ? '#ff3a2a' : '#ffffff', sh: '#400000' }); R.text(c, 'INSERT COIN', R.cx, 150, { a: 'c', s: 2, c: (this.t >> 4) % 2 ? '#f0c040' : '#806020' }); }
    };
    setScene(sc);
  }
  function gameOver(table, score, clear) {
    const fin = () => setScene(Menu);
    const after = () => { if (S.qualifies(table, score)) initials(table, score, fin); else fin(); };
    if (clear) return after();
    setScene({ enter() { UI.clear(); A.play('defeat'); }, step() { if (this.t > 200) this.tap(); }, tap() { if (this.done || this.t < 30) return; this.done = true; after(); },
      draw(c) { BG(c); R.text(c, 'GAME OVER', R.cx, 90, { a: 'c', s: 4, c: '#ff3a2a', sh: '#300000' }); R.text(c, 'SCORE ' + score, R.cx, 130, { a: 'c', s: 1, c: '#ffffff' }); } });
  }
  function initials(table, score, done) {
    const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXY0123456789 '.split('');
    const last = (st().lastName || 'AAA').split('').map(ch => Math.max(0, CH.indexOf(ch)));
    let pos = 0;
    setScene({ enter() { document.body.classList.remove('ingame'); }, step() { Demo.step(); }, draw(c) { Demo.draw(c); c.fillStyle = 'rgba(0,0,10,.6)'; c.fillRect(0, 0, R.W, R.H); } });
    const render = () => {
      const p = UI.panel({ title: L.t('newHi'), sub: L.t('enterName') + ' · ' + score, lock: 400, items: [
        { t: 'html', html: '<div class="initials">' + [0, 1, 2].map(i => '<div class="' + (i === pos ? 'f' : '') + '"><button data-i="' + i + '" data-d="1">▲</button><span>' + (CH[last[i]] === ' ' ? '_' : CH[last[i]]) + '</span><button data-i="' + i + '" data-d="-1">▼</button></div>').join('') + '</div>' },
        { label: L.t('ok'), on: finish }] });
      p.querySelectorAll('.initials button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); pos = +b.dataset.i; last[pos] = (last[pos] + (+b.dataset.d === 1 ? 1 : -1) + CH.length) % CH.length; UI.sound('menu'); render(); }));
      UI.custom = n => {
        if (n === 'up' || n === 'down') { last[pos] = (last[pos] + (n === 'up' ? 1 : -1) + CH.length) % CH.length; UI.sound('menu'); render(); return true; }
        if (n === 'left' || n === 'right') { pos = (pos + (n === 'right' ? 1 : 2)) % 3; UI.sound('menu'); render(); return true; }
        if (n === 'ok') { if (pos < 2) { pos++; render(); UI.sound('select'); } else finish(); return true; }
        return false;
      };
    };
    const finish = () => { const name = last.map(i => CH[i]).join(''); st().lastName = name; S.addScore(table, name, score, { diff: st().diff }); UI.sound('chime'); UI.clear(); records('scores', done); };
    render();
  }

  /* ================= KUMITE TOURNAMENT ================= */
  function stageName(i) { return i === 7 ? L.t('finalTitle') : i === 6 ? L.t('semi') : i >= 4 ? L.t('quarter') : L.t('elim'); }
  function kumiteBracket() {
    const T = S.data.kumite; if (!T) return mainMenu();
    setScene(Menu);
    const card = kumiteCard(T);
    const rows = card.map((id, i) => {
      const d = F.BY_ID[id], cls = i < T.idx ? 'done' : i === T.idx ? 'cur' : 'lock';
      return '<div class="rung ' + cls + '" data-i="' + i + '"><canvas width="24" height="24"></canvas><span>' + (i + 1) + '. ' + UI.esc(i <= T.idx || S.data.unlocked.fighters.includes(id) ? d.name : '? ? ?') + ' <small style="color:#889">' + UI.esc(stageName(i)) + '</small></span></div>';
    }).join('');
    const p = UI.panel({ title: L.t('bracket'), sub: playerDef(T.fighter).name + ' · ' + L.t('d' + T.diff), wide: true, back: mainMenu, items: [
      { t: 'html', html: '<div class="ladder">' + rows + '</div>' },
      { t: 'row', items: [{ label: L.t('start'), cls: 'half', on: () => kumiteFight() }, { label: L.t('back'), cls: 'half', on: mainMenu }] }] });
    p.querySelectorAll('.rung canvas').forEach((cv, i) => {
      const id = card[i], fc = useArt() && (ART.face(id, 64) || pixelFace(F.BY_ID[id], 64));
      if (fc) { cv.width = cv.height = 64; cv.className = 'face'; cv.getContext('2d').drawImage(fc, 0, 0); } else cv.getContext('2d').drawImage(thumb(F.BY_ID[id], 24), 0, 0);
    });
    if (ART) ART.setBg('a:' + (T.idx >= 7 ? 'final' : 'pit'));
  }
  function kumiteFight() {
    const T = S.data.kumite, card = kumiteCard(T), oid = card[Math.max(0, Math.min(card.length - 1, T.idx))], me = playerDef(T.fighter), op = oppDef(oid, T.fighter);
    const lvl = Math.min(4.6, T.diff + T.idx * 0.25), arena = T.idx === 7 ? 'final' : 'pit';
    vsScreen(me, op, stageName(T.idx), () => {
      let sc;
      const cfg = { mode: 'kumite', rules: 'kumite', p1: me, p2: op, ai2: { pers: op.ai, lvl }, arena, music: T.idx === 7 ? 'final' : 'kumite',
        restart: () => setScene(sc = Fight(cfg)),
        onEnd: (ev, m) => {
          const res = m.result; progress(res, m, 'kumite', op, { lvl });
          if (res.winner === 0) {
            T.idx++; S.save(true);
            if (T.idx >= 8) { S.data.lastChamp = { fighter: T.fighter }; S.data.stats.champs++; S.award('kumite'); if (T.diff >= 4) S.award('legend'); S.unlockArena('final'); S.data.kumite = null; S.save(true); A.play('victory'); return setTimeout(() => setScene(Ending()), 1200); }
            A.play('victory');
            resultPanel({ title: L.t('victory'), how: howText(res), stats: res.stats[0], buttons: [[L.t('next'), kumiteBracket], [L.t('menu'), () => setScene(Menu)]] });
          } else {
            A.play('defeat');
            resultPanel({ title: L.t('defeat'), how: howText(res), stats: res.stats[0], buttons: [[L.t('retry'), kumiteFight], [L.t('menu'), () => setScene(Menu)]] });
          }
        } };
      trackPoints(cfg, () => sc.m);
      setScene(sc = Fight(cfg));
    });
  }
  function Ending() {
    let pl, han, lines = L.ENDING, m = null;
    return {
      enter() {
        document.body.classList.remove('ingame'); UI.clear(); A.play('ending'); A.setAmbience('crowd');
        const T = { fighter: 'kai' }, pd = playerDef((S.data.lastChamp || T).fighter || 'kai');
        pl = new SP.SpriteSet(pd.look, R.classic); han = new SP.SpriteSet(F.BY_ID.han.look, R.classic);
        m = new K.Match({ rules: 'free', p1: { def: pd }, p2: { def: F.BY_ID.han }, classic: R.classic, skipIntro: true, look: lookFor('final') });
        m.f[0].x = -12; m.f[1].x = 58; m.f[0].script = { type: 'hold', state: 'win' }; m.f[1].script = { type: 'hold', state: 'ready' };
        m.banner = null; m.call = () => { }; ST.reset();
      },
      step() {
        if (this.t % 40 === 0) { if (R.hd) ST.burst(0, 0, 'confetti', 18); else R.burst(Math.random() * R.W, -4, 'confetti', 14); AR.cheer(0.6); }
        if (this.t % 240 === 1) A.sfx('cheer'); if (this.t > 1500) this.tap();
        if (m) { if (this.t === 160) m.f[1].script = { type: 'hold', state: 'bow' }; if (this.t === 200) { m.judge.ref = 3; m.judge.t = 100; } m.step(null); m.f[1].x = 58; m.f[0].x = -12; if (m.f[1].state === 'bow' && m.f[1].t > 30) m.f[1].t = 30; if (R.hd) { ST.tick(m); ST.cam.z = 1.12; for (const f of m.f) ST.prewarm(f.set, 3); } }
      },
      tap() { if (this.t < 30 || this.done) return; if (this.t < 1200) { this.t = 1200; return; } this.done = true; A.setAmbience(null); setScene(Menu); records('ach', mainMenu); },
      drawHD(c) {
        const t = this.t, sw = c.canvas.width, sh = c.canvas.height, s = sh / 216;
        ST.frame(c, m, {}, 'final');
        c.save(); const g = c.createLinearGradient(0, 0, 0, 90 * s); g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, sw, 90 * s);
        c.font = '900 ' + Math.round(24 * s) + 'px ' + ST.FONT; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        if ('letterSpacing' in c) c.letterSpacing = (6 * s) + 'px';
        const gg = c.createLinearGradient(0, 8 * s, 0, 34 * s); gg.addColorStop(0, '#fff6d0'); gg.addColorStop(1, '#d89020'); c.shadowColor = 'rgba(255,180,60,0.8)'; c.shadowBlur = 16 * s; c.fillStyle = gg;
        c.fillText(L.t('champion'), sw / 2, 32 * s); c.shadowBlur = 0; if ('letterSpacing' in c) c.letterSpacing = '0px';
        const idx = Math.min(lines.length - 1, Math.floor(t / 200));
        for (let i = 0; i <= idx; i++) { const age = t - i * 200; if (age < 0) continue; c.globalAlpha = Math.min(1, age / 40); ST.txt(c, L.pick(lines[i]), sw / 2, (48 + i * 9.5) * s, 7 * s, '#ffffff', 'center', i === 4 ? 800 : 500, (i === 4 ? 2 : 0.5) * s); }
        c.restore();
      },
      draw(c) {
        const t = this.t, mm = { judge: { ref: t > 200 ? 3 : 0, w: 0, r: 0 }, state: 'x', f: [] };
        AR.use('final', R.W, !R.classic); AR.drawBack(c, mm, G.t, R.W);
        const wp = (t >> 4) % 2 ? 'win' : 'win2';
        R.shadow(c, R.cx - 10, 11, 0); pl.draw(c, wp, SP.POSES[wp], R.cx - 10, R.ground, 1);
        const hp = t > 160 ? 'bow' : 'ready'; R.shadow(c, R.cx + 60, 13, 0); han.draw(c, hp, SP.POSES[hp], R.cx + 60, R.ground, -1);
        R.drawParts(c, 1); AR.drawFront(c, mm, G.t, R.W);
        R.text(c, L.t('champion'), R.cx, 30, { a: 'c', s: 3, c: '#ffd040', sh: '#401000', sys: !R.bitmapOK(L.t('champion')) });
        const idx = Math.min(lines.length - 1, Math.floor(t / 200));
        for (let i = 0; i <= idx; i++) { const age = t - i * 200; if (age < 0) continue; const a = Math.min(1, age / 30); c.globalAlpha = a; R.text(c, L.pick(lines[i]), R.cx, 52 + i * 12, { a: 'c', size: 9, c: '#ffffff', sh: '#000' }); }
        c.globalAlpha = 1;
      }
    };
  }

  /* ================= SURVIVAL ================= */
  function runSurvival(fid, diff) {
    const run = { wins: 0, hp: 1, score: 0, last: null };
    const next = () => {
      const pool = F.ALL.filter(x => x !== fid && x !== run.last); const oid = pool[rnd(pool.length)]; run.last = oid;
      const me = playerDef(fid), op = oppDef(oid, fid), lvl = Math.min(4.6, diff + run.wins * 0.15);
      vsScreen(me, op, L.t('survival') + ' ' + (run.wins + 1), () => {
        let sc;
        const cfg = { mode: 'survival', rules: 'kumite', p1: me, p2: op, ai2: { pers: op.ai, lvl }, arena: AR.ORDER[rnd(6)], hp1: run.hp,
          onEnd: (ev, m) => {
            const res = m.result; progress(res, m, 'survival', op, { lvl });
            if (res.winner === 0) {
              run.wins++; run.score += 1000 + Math.round(res.hp[0] * 1000) + m.time * 20;
              if (run.wins >= 5) S.award('surv5'); if (run.wins >= 10) S.award('surv10');
              if (run.wins > S.data.stats.bestSurv) S.data.stats.bestSurv = run.wins;
              run.hp = Math.min(1, res.hp[0] + 0.25); A.play('victory');
              resultPanel({ title: L.t('victory'), how: run.wins + ' ' + L.t('streak') + ' · ' + L.t('restored', { n: 25 }), stats: res.stats[0], lines: [[L.t('total'), run.score]],
                buttons: [[L.t('next'), next], [L.t('quit'), () => gameOver('survival', run.score, true)]] });
            } else { A.play('defeat'); resultPanel({ title: L.t('defeat'), how: run.wins + ' ' + L.t('streak'), stats: res.stats[0], lines: [[L.t('total'), run.score]], buttons: [[L.t('ok'), () => gameOver('survival', run.score, true)]] }); }
            S.save(true);
          } };
        trackPoints(cfg, () => sc.m);
        setScene(sc = Fight(cfg));
      });
    };
    next();
  }

  /* ================= VERSUS ================= */
  function runVersus(a, b, rules, arena) {
    if (a === b) { const ids = F.ALL; b = ids[(Math.max(0, ids.indexOf(a)) + 1) % ids.length]; }
    const pa = playerDef(a), pb = oppDef(b, a);
    const go = () => vsScreen(pa, pb, L.t('versus'), () => {
      let sc;
      const cfg = { mode: 'versus', rules, p1: pa, p2: pb, arena, touch: 'versus', info: { names: ['1P ' + pa.name.split(' ').slice(-1)[0].replace(/"/g, ''), '2P ' + pb.name.split(' ').slice(-1)[0].replace(/"/g, '')] },
        restart: () => setScene(sc = Fight(cfg)),
        onEnd: (ev, m) => { S.award('friends'); A.play('victory'); resultPanel({ title: L.t('winsP', { n: (m.result.winner === 0 ? '1P' : '2P') }), how: howText(m.result), stats: m.result.stats[m.result.winner], buttons: [[L.t('retry'), go], [L.t('menu'), () => setScene(Menu)]] }); } };
      setScene(sc = Fight(cfg));
    });
    go();
  }

  /* ================= TRAINING ================= */
  const LESSONS = [
    { k: 'L1', dummy: 'stand' }, { k: 'L2', dummy: 'stand', n: 3 }, { k: 'L3', dummy: 'stand' }, { k: 'L4', dummy: 'lesson-any', n: 3 }, { k: 'L5', dummy: 'lesson-any', n: 2 },
    { k: 'L6', dummy: 'stand' }, { k: 'L7', dummy: 'stand' }, { k: 'L8', dummy: 'lesson-any' }, { k: 'L9', dummy: 'stand' }, { k: 'L10', dummy: 'stand' }
  ];
  function runTraining(fid, arena) {
    let sc;
    const cfg = { mode: 'training', rules: 'free', p1: playerDef(fid), p2: F.altColors(F.BY_ID.kai), dummy: 'stand', arena, training: true, skipIntro: true, info: { names: [playerDef(fid).name, L.t('dummy')] },
      restart: () => runTraining(fid, arena) };
    setScene(sc = Fight(cfg));
    sc.li = Math.max(0, LESSONS.findIndex((l, i) => !S.data.lessons[i])); if (sc.li < 0) sc.li = 0;
    startLesson(sc, sc.li); trainingBar(sc);
  }
  function startLesson(sc, i) {
    sc.li = (i + LESSONS.length) % LESSONS.length; const l = LESSONS[sc.li];
    sc.lesson = { def: l, n: 0, fw: 0, bw: 0 };
    sc.dummyMode = l.dummy; setDummy(sc, l.dummy);
  }
  function setDummy(sc, mode) {
    sc.dummyMode = mode; const m = sc.m;
    if (mode === 'cpu') { const d = F.BY_ID.mori; m.setCtrl(1, new K.AI.AI(m.f[1], m.f[0], d.ai, st().diff, m)); }
    else { sc.dummy = new K.AI.Dummy(m.f[1], m.f[0], mode, m); m.setCtrl(1, sc.dummy); }
  }
  function trainingBar(sc) {
    let el = $('lessonBar'); if (!el) { el = document.createElement('div'); el.id = 'lessonBar'; el.className = 'lesson'; $('app').appendChild(el); }
    const l = sc.lesson, dn = S.data.lessons[sc.li];
    const modes = ['stand', 'block', 'crouch', 'jump', 'attack', 'cpu'];
    el.innerHTML = '<button data-a="prev">◀</button><span><b>' + (sc.li + 1) + '/' + LESSONS.length + (dn ? ' ✓' : '') + '</b> ' + UI.esc(L.t(l.def.k)) + (l.def.n ? ' (' + l.n + '/' + l.def.n + ')' : '') + '</span><button data-a="next">▶</button>' +
      '<button data-a="dummy">' + UI.esc(L.t('dummy')) + ': ' + UI.esc(L.t('dm_' + (modes.includes(sc.dummyMode) ? sc.dummyMode : 'attack'))) + '</button><button data-a="box">' + UI.esc(L.t('hitboxes')) + (sc.boxes ? ' ✓' : '') + '</button>';
    el.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => {
      e.stopPropagation(); e.preventDefault(); const a = b.dataset.a; A.sfx('menu');
      if (a === 'prev') startLesson(sc, sc.li - 1); else if (a === 'next') startLesson(sc, sc.li + 1);
      else if (a === 'dummy') { const i = modes.indexOf(sc.dummyMode); setDummy(sc, modes[(i + 1) % modes.length]); }
      else if (a === 'box') sc.boxes = !sc.boxes;
      trainingBar(sc);
    }));
  }
  function lessonTick(sc, inp) {
    const l = sc.lesson, f = sc.m.f[0];
    if (l.def.k === 'L1') { if (f.state === 'walk') { if (f.walkDir > 0) l.fw++; else l.bw++; } if (l.fw > 40 && l.bw > 40) lessonDone(sc); }
  }
  function lessonEvent(sc, ev) {
    const l = sc.lesson, k = l.def.k; if (!l || l.done) return;
    const mine = ev.att && ev.att.order === 0, hit = ev.type === 'hit' && mine;
    let ok = false;
    if (k === 'L2' && hit && ev.move.id === 'jab') { l.n++; ok = l.n >= 3; trainingBar(sc); }
    if (k === 'L3' && hit && ev.move.id === 'rh') ok = true;
    if (k === 'L4' && ev.type === 'block' && ev.f.order === 0) { l.n++; ok = l.n >= 3; trainingBar(sc); }
    if (k === 'L5' && ev.type === 'dodged' && ev.f.order === 0) { l.n++; ok = l.n >= 2; trainingBar(sc); }
    if (k === 'L6' && hit && ev.move.id === 'sw') ok = true;
    if (k === 'L7' && hit && ev.move.id === 'jk') ok = true;
    if (k === 'L8' && ev.type === 'parry' && ev.f.order === 0) ok = true;
    if (k === 'L9' && hit && ev.feint) ok = true;
    if (k === 'L10' && hit && ev.combo >= 2) ok = true;
    if (ok) lessonDone(sc);
  }
  function lessonDone(sc) {
    const l = sc.lesson; if (l.done) return; l.done = true;
    A.sfx('chime'); float(L.t('lessonDone'), R.cx, 60, { sys: true, size: 12, c: '#80ff90', rise: 0.2, life: 90 });
    if (!S.data.lessons[sc.li]) { S.data.lessons[sc.li] = 1; S.addXP(30); }
    if (LESSONS.every((x, i) => S.data.lessons[i])) { S.award('lessons'); }
    S.save();
    setTimeout(() => { if (G.scene === sc) { startLesson(sc, sc.li + 1); trainingBar(sc); } }, 1600);
  }

  /* ================= MOKUSO (calm practice) ================= */
  function runMokuso(fid, arena) {
    let sc;
    const cfg = { mode: 'mokuso', rules: 'free', p1: playerDef(fid), p2: F.altColors(F.BY_ID.kai), dummy: 'stand', arena, mokuso: true, skipIntro: true, restart: () => setScene(sc = Fight(cfg)) };
    setScene(sc = Fight(cfg));
  }
  function mokusoText(c, sc) {
    const per = 900, t = sc.t % per, i = Math.floor(sc.t / per) % L.WISDOM.length;
    const a = t < 90 ? t / 90 : t > per - 90 ? (per - t) / 90 : 1;
    c.globalAlpha = Math.max(0, a) * 0.9; R.text(c, L.pick(L.WISDOM[i]), R.cx, 34, { a: 'c', size: 10, c: '#fff4e0', sh: '#000' }); c.globalAlpha = 1;
  }

  /* ================= RECORDS ================= */
  function records(tab, done) {
    const back = done || mainMenu, D = S.data;
    let html = '';
    if (tab === 'stats') {
      const s = D.stats, b = S.beltProgress(), mins = Math.floor(s.time / 60);
      html = '<div style="text-align:center;margin-bottom:6px"><span style="display:inline-block;width:60px;height:10px;background:' + F.BELTS[b.b] + ';border:1px solid #888;vertical-align:middle"></span> <b>' + UI.esc(L.t('belt' + b.b)) + '</b><br><small>' + L.t('xp') + ' ' + D.xp + (b.need ? ' · ' + b.need + ' ' + UI.esc(L.t('toNext')) : '') + '</small></div>' +
        '<table class="st">' + [['st_fights', s.fights], ['st_wins', s.wins], ['st_losses', s.losses], ['st_ippons', s.ippons], ['st_kos', s.kos], ['st_champ', s.champs], ['st_best', s.bestSurv], ['parries', s.parries], ['st_time', mins + ' min']].map(([k, v]) => '<tr><td>' + UI.esc(L.t(k)) + '</td><td>' + v + '</td></tr>').join('') + '</table>';
    } else if (tab === 'ach') {
      const ids = Object.keys(L.ACH), n = ids.filter(i => D.ach[i]).length;
      html = '<div class="note">' + n + ' / ' + ids.length + '</div>' + ids.map(id => { const a = L.ach(id); return '<div class="ach ' + (D.ach[id] ? 'on' : '') + '"><i>' + (D.ach[id] ? '★' : '·') + '</i><span>' + UI.esc(a.name) + '<small>' + UI.esc(a.desc) + '</small></span></div>'; }).join('');
    } else if (tab === 'scores') {
      for (const tb of ['arcade', 'survival']) {
        const t = D.scores[tb]; html += '<h2>' + UI.esc(L.t(tb)) + '</h2>';
        html += t.length ? '<table class="st">' + t.map((e, i) => '<tr><td>' + (i + 1) + '. ' + UI.esc(e.n) + ' <small style="color:#889">' + UI.esc(L.t('d' + (e.diff || 0))) + '</small></td><td>' + e.s + '</td></tr>').join('') + '</table>' : '<div class="note">' + UI.esc(L.t('noScores')) + '</div>';
      }
    } else if (tab === 'unl') {
      html = '<h2>' + UI.esc(L.t('selFighter')) + '</h2><div class="note">' + F.ALL.map(id => D.unlocked.fighters.includes(id) ? UI.esc(F.BY_ID[id].name) : '???').join(' · ') + '</div>' +
        '<h2>' + UI.esc(L.t('selArena')) + '</h2><div class="note">' + AR.ORDER.map(id => D.unlocked.arenas.includes(id) ? UI.esc(L.arena(id)) : '???').join(' · ') + '</div>';
    }
    const tabs = [['stats', 'stats'], ['ach', 'achievements'], ['scores', 'leaderboard'], ['unl', 'unlocks']];
    UI.panel({ title: L.t('records'), wide: true, back, items: [
      { t: 'row', items: tabs.map(([id, k]) => ({ label: L.t(k), cls: 'sm' + (id === tab ? ' f' : ''), on: () => records(id, done) })) },
      { t: 'html', html },
      { label: L.t('back'), on: back }], focus: tabs.findIndex(x => x[0] === tab) });
  }

  /* ================= SETTINGS ================= */
  // progress travels as a text code (clipboard / Notes): survives reinstalling the home-screen app
  function copyProgress() {
    const code = S.exportCode(), manual = () => { try { window.prompt(L.t('bkSave'), code); } catch (e) { } };
    try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(() => UI.toast('✓', L.t('bkCopied'), 3500), manual); else manual(); } catch (e) { manual(); }
  }
  function restoreProgress(done, cancel) {
    const use = txt => {
      if (txt === null || txt === undefined || !String(txt).trim()) return;
      if (!S.readCode(txt)) { UI.toast('✕', L.t('bkBad')); return; }
      UI.panel({ title: L.t('bkSure'), back: cancel, items: [
        { label: L.t('yes'), on: () => { if (S.importCode(txt)) { applySettings(); UI.toast('✓', L.t('bkDone')); done(); } else UI.toast('✕', L.t('bkBad')); } },
        { label: L.t('no'), on: cancel }] });
    };
    const ask = () => { let v = null; try { v = window.prompt(L.t('bkPaste'), ''); } catch (e) { } use(v); };
    try {
      if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(t => (S.readCode(t) ? use(t) : ask()), ask);
      else ask();
    } catch (e) { ask(); }
  }
  function settings(back, focus) {
    const s = st(), sv = () => { S.save(); applySettings(); };
    const re = f => () => settings(back, f);
    UI.panel({ title: L.t('settings'), back, wide: true, focus: focus || 0, items: [
      { t: 'cycle', label: L.t('language'), opts: [['uk', 'УКРАЇНСЬКА'], ['ru', 'РУССКИЙ'], ['en', 'ENGLISH']], get: () => L.lang, set: v => { s.lang = v; sv(); setTimeout(re(0), 0); } },
      { t: 'cycle', label: L.t('visual'), opts: [['modern', L.t('modern')], ['pixel', L.t('pixel88')], ['classic', L.t('classic')]], get: () => s.visual, set: v => { s.visual = v; sv(); } },
      { t: 'cycle', label: L.t('quality'), opts: [['auto', L.t('auto')], ['high', L.t('q_high')], ['medium', L.t('q_med')], ['low', L.t('q_low')]], get: () => s.quality || 'auto', set: v => { s.quality = v; G.autoQ = false; sv(); } },
      { t: 'toggle', label: L.t('crt'), get: () => s.crt, set: v => { s.crt = v; sv(); } },
      { t: 'toggle', label: L.t('scan'), get: () => s.scan, set: v => { s.scan = v; sv(); } },
      { t: 'toggle', label: L.t('glow'), get: () => s.glow, set: v => { s.glow = v; sv(); } },
      { t: 'toggle', label: L.t('blood'), get: () => s.blood !== false, set: v => { s.blood = v; sv(); } },
      { t: 'toggle', label: L.t('replayOpt'), get: () => s.replay !== false, set: v => { s.replay = v; sv(); } },
      { t: 'range', label: L.t('musicVol'), get: () => s.music, set: v => { s.music = v; sv(); } },
      { t: 'range', label: L.t('sfxVol'), get: () => s.sfx, set: v => { s.sfx = v; sv(); } },
      { t: 'toggle', label: L.t('voice'), get: () => s.voice, set: v => { s.voice = v; sv(); } },
      { t: 'cycle', label: L.t('diff'), opts: [0, 1, 2, 3, 4].map(d => [d, L.t('d' + d)]), get: () => s.diff, set: v => { s.diff = v; sv(); } },
      { t: 'html', html: '<h2>' + UI.esc(L.t('controls')) + '</h2>' },
      { t: 'cycle', label: L.t('touchShow'), opts: [['auto', L.t('auto')], ['on', L.t('on')], ['off', L.t('off')]], get: () => s.touch, set: v => { s.touch = v; sv(); } },
      { t: 'cycle', label: L.t('layout'), opts: [['btn', L.t('lay_btn')], ['dual', L.t('lay_dual')]], get: () => s.layout, set: v => { s.layout = v; sv(); } },
      { t: 'range', label: L.t('cSize'), min: 0.7, max: 1.4, step: 0.05, get: () => s.cSize, set: v => { s.cSize = v; sv(); } },
      { t: 'range', label: L.t('cAlpha'), min: 0.15, max: 1, step: 0.05, get: () => s.cAlpha, set: v => { s.cAlpha = v; sv(); } },
      { t: 'range', label: L.t('cX'), min: 0, max: 1, step: 0.05, get: () => s.cX, set: v => { s.cX = v; sv(); } },
      { t: 'range', label: L.t('cY'), min: 0, max: 1, step: 0.05, get: () => s.cY, set: v => { s.cY = v; sv(); } },
      { t: 'toggle', label: L.t('floating'), get: () => s.floating, set: v => { s.floating = v; sv(); } },
      { t: 'toggle', label: L.t('haptics'), get: () => s.haptics, set: v => { s.haptics = v; sv(); } },
      { label: L.t('keys'), sub: 'P1 / P2', on: () => keysPanel(() => settings(back, 20)) },
      ...(document.fullscreenEnabled ? [{ label: '⛶ FULLSCREEN', on: () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) { } } }] : []),
      { label: L.t('bkSave'), sub: L.t('bkSaveSub'), on: () => copyProgress() },
      { label: L.t('bkLoad'), sub: L.t('bkLoadSub'), on: () => restoreProgress(() => settings(back), re(0)) },
      { label: L.t('resetAll'), on: () => UI.panel({ title: L.t('sure'), back: re(0), items: [{ label: L.t('yes'), on: () => { S.reset(); applySettings(); settings(back); } }, { label: L.t('no'), on: re(0) }] }) },
      { t: 'html', html: '<div class="note">' + UI.esc(L.t('gamepad')) + '<br>KUMITE ’88 v' + VERSION + ' · ' + UI.esc(L.t('saved')) + '</div>' },
      { label: L.t('back'), on: back }
    ] });
  }
  function keysPanel(back) {
    const acts = I.ACTIONS.concat([]);
    const nm = { up: 'k_up', down: 'k_down', left: 'k_left', right: 'k_right', punch: 'k_punch', kick: 'k_kick', block: 'k_block', dodge: 'k_dodge' };
    const items = [];
    for (const a of acts) {
      items.push({ t: 'row', items: ['p1', 'p2'].map(p => ({ label: p.toUpperCase() + ' ' + L.t(nm[a]), cls: 'half sm', v: I.keyName(I.keys[p][a][0]), on: it => { it.el.querySelector('.v').textContent = L.t('pressKey'); I.rebind(p, a, () => { st().keys = I.keys; S.save(); keysPanel(back); }); } })) });
    }
    items.push({ label: L.t('resetKeys'), on: () => { I.resetKeys(); st().keys = null; S.save(); keysPanel(back); } }, { label: L.t('back'), on: back });
    UI.panel({ title: L.t('keys'), wide: true, back, items });
  }

  /* ================= loop ================= */
  let acc = 0, last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!last) last = now;
    const dt = Math.min(250, now - last); last = now; acc += dt;
    if (acc > 1000 / 60 - 1.6 && acc < 1000 / 60 + 1.6) acc = 1000 / 60; // a screen at ~60 Hz: exactly one step per frame, no 0-2-0-2 judder
    if (R.hd && (st().quality || 'auto') === 'auto' && G.scene && G.scene.drawHD && !document.hidden) {
      G.ema = G.ema === undefined ? dt : G.ema * 0.95 + dt * 0.05; G.slowT = G.ema > 23 ? (G.slowT || 0) + 1 : 0;
      // too slow for this screen: first give up pixels (3x → 2x Retina), then effects
      const base = Math.min(window.devicePixelRatio || 1, R.dprCap || 2), s1 = base > 2.2 ? 2 / base : 0.8;
      const lv = (R.dprCap || 2) > 2 ? [[2, 1], [2, s1], [1, s1 * 0.85], [0, s1 * 0.7]] : [[2, 1], [1, 0.8], [0, 0.65]];
      const nx = lv.find(l => l[0] < ST.q || (l[0] === ST.q && l[1] < R.renderScale - 0.01));
      if (G.slowT > 120 && nx) { G.autoQ = true; G.slowT = 0; G.ema = 16; ST.q = nx[0]; R.renderScale = nx[1]; R.resize(G.full ? null : holeBox()); }
    }
    I.pollPads();
    let n = 0;
    const ff = G.ff || 1;
    try {
      while (acc >= 1000 / 60 && n < 5 * ff) { for (let k = 0; k < ff; k++) tick(); acc -= 1000 / 60; n++; }
      if (n >= 5 * ff) acc = 0;
    } catch (e) { acc = 0; if (!G.errT || G.t - G.errT > 300) { G.errT = G.t; report(e); } }
    try { if (n || G.paused) draw(); } catch (e) { if (!G.errD || G.t - G.errD > 300) { G.errD = G.t; report(e); } }
  }
  function tick() {
    G.t++; R.t = G.t;
    const sc = G.scene; if (!sc) return;
    if (!G.paused) { sc.t++; sc.step && sc.step(); }
    I.endFrame();
    if (G.flash > 0) G.flash--;
  }
  function draw() {
    const sc = G.scene; if (!sc) return;
    if (R.hd && sc.drawHD) { const sc2 = R.sctx; sc.drawHD(sc2); if (G.flash > 0) { sc2.fillStyle = 'rgba(255,255,255,' + Math.min(0.7, G.flash / 7) + ')'; sc2.fillRect(0, 0, sc2.canvas.width, sc2.canvas.height); } return; }
    const c = R.ctx; c.imageSmoothingEnabled = false;
    sc.draw(c);
    R.present(sc.fx ? sc.fx() : { flash: G.flash });
  }

  /* ================= input routing ================= */
  function onNav(n, src) {
    if (n === 'any') { if (G.scene === Cabinet) Cabinet.tap(); return; }
    A.unlock();
    const sc = G.scene;
    if (!UI.hidden()) {
      if (n === 'pause') { if (G.paused && sc && sc.nav) sc.nav('pause'); else UI.nav('ok'); return; }
      UI.nav(n); return;
    }
    if (sc && sc.nav && sc.nav(n)) return;
    if ((n === 'ok' || n === 'pause') && sc && sc.tap) sc.tap();
  }

  /* ================= boot ================= */
  function boot() {
    S.load(); I.init(st().keys); UI.init(); R.init($('screen'));
    S.on((type, d) => {
      if (type === 'ach') { const a = L.ach(d); UI.toast('★ ' + L.t('achUnlocked'), a.name); A.sfx('chime'); }
      if (type === 'belt') { UI.toast(L.t('newBelt'), L.t('belt' + d)); A.play('promote'); }
      if (type === 'arena') UI.toast(L.t('arenaUnlocked'), L.arena(d));
      if (type === 'fighter') UI.toast(L.t('fighterUnlocked'), F.BY_ID[d].name);
    });
    applySettings(); drawSideArt();
    if (ART) ART.load();
    ST.onThunder = () => { if (G.scene && G.scene.drawHD && R.hd && !G.paused) A.sfx('thunder'); };
    I.on(onNav);
    const tapAny = e => {
      A.unlock();
      if (e.target.closest && (e.target.closest('#ui .pn') || e.target.closest('#touch') || e.target.closest('#lessonBar'))) return;
      const sc = G.scene; if (sc && sc.tap && UI.hidden()) sc.tap();
    };
    $('app').addEventListener('pointerdown', tapAny);
    $('startBtn').addEventListener('click', e => { e.stopPropagation(); A.unlock(); Cabinet.tap(); });
    const onResize = () => { R.resize(G.full ? null : holeBox()); if (G.scene && G.scene.touchMode && document.body.classList.contains('ingame')) buildTouch(G.scene.touchMode); };
    addEventListener('resize', onResize); addEventListener('orientationchange', () => setTimeout(onResize, 300));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (G.scene && G.scene.cfg && !G.paused && !G.scene.finished) { pause(G.scene, true); G.bgPaused = true; } A.suspend(); S.save(true); }
      else {
        A.resume(); last = 0; acc = 0;
        // after the lock screen: rebuild the pause card on a visible page, once the phone has turned back
        if (G.bgPaused) setTimeout(() => {
          const sc = G.scene;
          if (!document.hidden && G.paused && sc && sc.cfg && document.querySelector('#ui .pausePn')) { G.paused = false; pause(sc, true); }
        }, 400);
      }
    });
    addEventListener('pagehide', () => S.save(true));
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('dblclick', e => e.preventDefault());
    if (S.data.ver && S.data.ver !== VERSION) setTimeout(() => UI.toast(L.t('updated'), 'v' + VERSION), 1500);
    S.data.ver = VERSION; S.save();
    setScene(Cabinet);
    requestAnimationFrame(frame);
    // offline support
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('./sw.js').then(reg => {
        reg.update().catch(() => { });
        if (!hadController) navigator.serviceWorker.ready.then(() => setTimeout(() => UI.toast('✓', L.t('offlineReady')), 2500));
        // a home-screen app on iPhone is often resumed, not relaunched: look for a new version every time it comes back
        document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => { }); });
      }).catch(() => { });
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController) return;
        G.updateReady = true;
        // nothing to lose on the title screens: switch to the new version right away; mid-fight it waits for the menu
        if (G.scene === Cabinet || G.scene === Intro || (G.scene === Menu && document.querySelector('#ui .pn.main'))) location.reload();
      });
    }
    // test hook
    window.__K88 = { skipToMenu: () => { goFull(); A.unlock(); setScene(Menu); }, kumiteFight, pause: () => pause(G.scene), G, setScene, Menu, Cabinet, Intro, startFlow, Fight, mainMenu, settings, records, runArcade, runVersus, runTraining, runMokuso, runSurvival, kumiteBracket, Ending, runBonusPractice, bonusStage, VERSION };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window.K88 = window.K88 || {});
