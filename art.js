/* KUMITE '88 — art.js : cinematic key art (fighter portraits, arenas, menu, poster).
   Two atlases, loaded in the background. Everything here is optional: until the art has loaded
   (or if it never does) the game shows its procedural pixel art instead. */
'use strict';
(function (K) {
  const Art = { ready: false, failed: false, f: null, a: null, cbs: [] };
  // fighters atlas: 6 x 2 cells of 720x1080 · arenas atlas: 2 x 4 cells of 1440x810
  const FW = 720, FH = 1080, AC = 2, AW = 1440, AH = 810;
  let FC = 6, FN = 12; // columns and cells, re-read from the picture itself (an older cached atlas still maps correctly)
  const FI = { kai: 0, malone: 1, mori: 2, sungho: 3, oyama: 4, lin: 5, krit: 6, moreau: 7, han: 8, poster: 9, tiago: 10 };
  const AI = { dojo: 0, garden: 1, temple: 2, hk: 3, pit: 4, dawn: 5, final: 6, menu: 7 };
  // face centre x, y and crop side, in the 1024x1536 source pixels of each portrait
  const FACE = { kai: [505, 318, 245], malone: [510, 345, 300], mori: [505, 330, 260], sungho: [840, 275, 240], oyama: [500, 190, 280],
    lin: [525, 170, 280], krit: [470, 330, 260], moreau: [518, 195, 260], han: [497, 295, 300], tiago: [326, 372, 272] };
  // where the subject of each wide picture sits, so a narrow screen crops around it
  const FOCUS = { menu: [0.66, 0.5], dojo: [0.5, 0.55], garden: [0.5, 0.6], temple: [0.5, 0.55], hk: [0.5, 0.55], pit: [0.5, 0.55], dawn: [0.45, 0.55], final: [0.5, 0.6] };
  // the bare bulb in the menu picture (source fraction) — it breathes
  const LAMP = { menu: [0.734, 0.128, 1] };

  Art.load = function () {
    if (Art.f || Art.failed || Art.loading) return; Art.loading = true;
    const load = src => new Promise((res, rej) => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => (im.decode ? im.decode().catch(() => { }) : Promise.resolve()).then(() => res(im));
      im.onerror = () => rej(new Error(src)); im.src = src;
    });
    Promise.all([load('art-fighters.webp'), load('art-arenas.webp')]).then(([f, a]) => {
      Art.f = f; Art.a = a; Art.ready = true; Art.loading = false;
      if (f.naturalWidth) { FC = Math.max(1, Math.round(f.naturalWidth / FW)); FN = FC * Math.max(1, Math.round(f.naturalHeight / FH)); }
      const cbs = Art.cbs.splice(0); cbs.forEach(cb => { try { cb(); } catch (e) { } });
    }).catch(() => { Art.failed = true; Art.loading = false; });
  };
  Art.on = cb => { if (Art.ready) cb(); else Art.cbs.push(cb); };

  // 'f:kai' · 'poster' · 'a:dojo' · 'menu'
  Art.region = function (key) {
    if (!Art.ready || !key) return null;
    let i, img, w, h, cols;
    if (key === 'poster' || key.startsWith('f:')) { i = FI[key === 'poster' ? 'poster' : key.slice(2)]; img = Art.f; w = FW; h = FH; cols = FC; if (i >= FN) return null; }
    else { i = AI[key.startsWith('a:') ? key.slice(2) : key]; img = Art.a; w = AW; h = AH; cols = AC; }
    if (i === undefined) return null;
    return { img, x: (i % cols) * w, y: Math.floor(i / cols) * h, w, h };
  };
  // draw a region "cover"-fitted into a rectangle; fx/fy = focal point kept in view, z = extra zoom.
  // Returns the mapping (screen x = dx + (srcX - sx) * s) or null when the art is not there.
  Art.draw = function (c, key, dx, dy, dw, dh, o) {
    const r = Art.region(key); if (!r) return null; o = o || {};
    const z = o.z || 1, fx = o.fx !== undefined ? o.fx : 0.5, fy = o.fy !== undefined ? o.fy : 0.5;
    const s = Math.max(dw / r.w, dh / r.h) * z, vw = dw / s, vh = dh / s;
    const sx = Math.max(1, Math.min(r.w - vw - 1, r.w * fx - vw / 2)), sy = Math.max(1, Math.min(r.h - vh - 1, r.h * fy - vh / 2));
    c.drawImage(r.img, r.x + sx, r.y + sy, vw, vh, dx, dy, dw, dh);
    return { s, sx, sy, dx, dy, w: r.w, h: r.h };
  };
  Art.has = key => !!Art.region(key);

  // a fighter's face, square, for cards and the bracket
  const faceCache = {};
  Art.face = function (id, size) {
    const k = id + ':' + size; if (faceCache[k]) return faceCache[k];
    const r = Art.region('f:' + id), F = FACE[id]; if (!r || !F) return null;
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const x = cv.getContext('2d'), sc = FW / 1024, side = F[2] * sc;
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(r.img, r.x + F[0] * sc - side / 2, r.y + F[1] * sc - side / 2, side, side, 0, 0, size, size);
    return (faceCache[k] = cv);
  };
  // paint a DOM canvas (sized by CSS) with a region, at device resolution
  Art.paint = function (cv, key, o) {
    const d = Math.min(3, window.devicePixelRatio || 1), w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d);
    if (!w || !h || !Art.ready) return false;
    if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h;
    const x = cv.getContext('2d'); x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    return !!Art.draw(x, key, 0, 0, w, h, o);
  };

  /* ---------- the living backdrop behind the menus ---------- */
  const BG = { key: 'menu', prev: null, ft: 1, motes: [] };
  Art.setBg = function (key) { if (!key || key === BG.key || !Art.has(key)) return; BG.prev = BG.key; BG.key = key; BG.ft = 0; };
  Art.bgKey = () => BG.key;
  const ease = t => t * t * (3 - 2 * t);
  Art.backdrop = function (c, t) {
    const ST = K.Stage, sw = c.canvas.width, sh = c.canvas.height, s = sh / 216;
    BG.ft = Math.min(1, BG.ft + 0.05);
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.fillStyle = '#000'; c.fillRect(0, 0, sw, sh);
    let map = null;
    const one = (key, a) => {
      if (a <= 0.003) return;
      const f = FOCUS[key.replace('a:', '')] || [0.5, 0.5], z = 1.06 + 0.035 * Math.sin(t * 0.0019 + key.length);
      c.globalAlpha = a; const m = Art.draw(c, key, 0, 0, sw, sh, { z, fx: f[0] + 0.015 * Math.sin(t * 0.0011), fy: f[1] });
      if (key === BG.key) map = m;
    };
    if (BG.prev && BG.ft < 1) one(BG.prev, 1);
    one(BG.key, BG.prev && BG.ft < 1 ? ease(BG.ft) : 1);
    c.globalAlpha = 1;
    // the lamp breathes; dust drifts through its light
    const L = LAMP[BG.key];
    if (L && map) {
      const lx = map.dx + (L[0] * map.w - map.sx) * map.s, ly = map.dy + (L[1] * map.h - map.sy) * map.s;
      const fl = 0.75 + 0.25 * Math.sin(t * 0.23) * Math.sin(t * 0.071) + (Math.random() < 0.01 ? -0.4 : 0);
      c.globalCompositeOperation = 'lighter';
      const r = 70 * s, g = c.createRadialGradient(lx, ly, 0, lx, ly, r);
      g.addColorStop(0, 'rgba(255,214,150,' + (0.32 * fl).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,214,150,0)');
      c.fillStyle = g; c.fillRect(lx - r, ly - r, r * 2, r * 2);
      while (BG.motes.length < 40) BG.motes.push({ x: (Math.random() - 0.5) * 120, y: Math.random() * 160, v: 0.05 + Math.random() * 0.12, ph: Math.random() * 6 });
      for (const p of BG.motes) {
        p.y -= p.v; p.x += Math.sin(t * 0.012 + p.ph) * 0.08; if (p.y < 0) { p.y = 160; p.x = (Math.random() - 0.5) * 120; }
        const spread = p.y / 160, x = lx + p.x * s * (0.25 + spread), y = ly + p.y * s;
        c.fillStyle = 'rgba(255,226,180,' + ((0.25 + 0.3 * Math.sin(t * 0.05 + p.ph)) * (1 - spread * 0.5)).toFixed(3) + ')';
        c.fillRect(x, y, Math.max(1, 0.55 * s), Math.max(1, 0.55 * s));
      }
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();
    if (ST) {
      ST.smokeDraw(c, '150,120,100', 0.05, t * 0.25, t * 0.04, sh * 1.1);
      ST.letter = 0; ST.sepia = 0; ST.desat = 0; ST.impact = 0; ST.lightning = 0;
      ST.cine(c, { vig: 0.55 });
    }
  };

  // the poster behind the "turn your phone" screen
  Art.on(() => {
    const r = document.getElementById('rotate'); if (!r || r.querySelector('canvas')) return;
    const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH; cv.className = 'rotArt';
    const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; Art.draw(x, 'poster', 0, 0, FW, FH);
    r.insertBefore(cv, r.firstChild);
  });

  K.Art = Art;
})(window.K88 = window.K88 || {});
