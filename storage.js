/* KUMITE '88 — storage.js : local save (settings, progress, belts, achievements, high scores). Never leaves the device. */
'use strict';
(function (K) {
  const KEY = 'kumite88.save';
  const BELT_XP = [0, 400, 1200, 2500, 4200, 6500, 9500];
  const DEF = () => ({
    v: 1,
    settings: { lang: null, visual: 'modern', quality: 'auto', crt: true, scan: true, glow: true, blood: true, replay: true, music: 0.6, sfx: 0.8, voice: true, diff: 1,
      layout: 'btn', cSize: 1, cAlpha: 0.6, cX: 0, cY: 0, floating: true, haptics: true, touch: 'auto', keys: null },
    stats: { fights: 0, wins: 0, losses: 0, ippons: 0, kos: 0, bestSurv: 0, time: 0, champs: 0, parries: 0, mokuso: 0 },
    ach: {}, xp: 0, belt: 0,
    unlocked: { fighters: ['kai'], arenas: ['dojo', 'garden', 'dawn'] },
    kumite: null, scores: { arcade: [], survival: [] }, lessons: {}, ver: null
  });
  function merge(base, src) {
    if (!src || typeof src !== 'object') return base;
    for (const k in base) {
      if (!(k in src)) continue;
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && src[k] && typeof src[k] === 'object' && !Array.isArray(src[k])) base[k] = merge(base[k], src[k]);
      else base[k] = src[k];
    }
    for (const k in src) if (!(k in base)) base[k] = src[k];
    return base;
  }
  const S = { data: DEF(), ok: true, listeners: [] };
  S.load = function () {
    try { const raw = localStorage.getItem(KEY); if (raw) S.data = merge(DEF(), JSON.parse(raw)); }
    catch (e) { S.ok = false; S.data = DEF(); }
    return S.data;
  };
  let pending = null;
  S.save = function (now) {
    const w = () => { pending = null; try { localStorage.setItem(KEY, JSON.stringify(S.data)); } catch (e) { S.ok = false; } };
    if (now) { if (pending) clearTimeout(pending); w(); } else if (!pending) pending = setTimeout(w, 400);
  };
  S.on = fn => S.listeners.push(fn);
  const emit = (type, d) => S.listeners.forEach(f => f(type, d));

  S.award = function (id) {
    if (S.data.ach[id] || !K.L.ACH[id]) return false;
    S.data.ach[id] = Date.now(); emit('ach', id); S.addXP(100); S.save(); return true;
  };
  S.addXP = function (n) {
    const d = S.data; d.xp += Math.max(0, Math.round(n));
    let b = 0; for (let i = 0; i < BELT_XP.length; i++) if (d.xp >= BELT_XP[i]) b = i;
    if (b > d.belt) { d.belt = b; emit('belt', b); if (b >= 6) S.award('black'); }
    S.save();
  };
  S.beltProgress = function () { const d = S.data, b = d.belt; if (b >= 6) return { b, p: 1, need: 0 }; const a = BELT_XP[b], c = BELT_XP[b + 1]; return { b, p: (d.xp - a) / (c - a), need: c - d.xp }; };
  S.unlockFighter = function (id) { const u = S.data.unlocked.fighters; if (!u.includes(id)) { u.push(id); emit('fighter', id); S.save(); } };
  S.unlockArena = function (id) { const u = S.data.unlocked.arenas; if (!u.includes(id)) { u.push(id); emit('arena', id); S.save(); } };
  S.qualifies = function (table, score) { const t = S.data.scores[table]; return score > 0 && (t.length < 10 || score > t[t.length - 1].s); };
  S.addScore = function (table, name, score, extra) {
    const t = S.data.scores[table]; t.push(Object.assign({ n: name, s: score, d: Date.now() }, extra || {}));
    t.sort((a, b) => b.s - a.s); t.length = Math.min(t.length, 10); S.save(true);
    return t.findIndex(e => e.s === score && e.n === name);
  };
  S.hi = table => { const t = S.data.scores[table]; return t.length ? t[0].s : 50000; };
  // a portable copy of the whole save: lets progress survive a reinstall of the home-screen app
  S.exportCode = function () {
    const bytes = new TextEncoder().encode(JSON.stringify(S.data)); let bin = '';
    for (let i = 0; i < bytes.length; i += 4096) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 4096));
    return 'K88-' + btoa(bin);
  };
  S.readCode = function (code) {
    try {
      code = String(code || '').replace(/\s+/g, ''); if (code.indexOf('K88-') !== 0) return null;
      const bin = atob(code.slice(4)), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const d = JSON.parse(new TextDecoder().decode(bytes));
      return d && typeof d === 'object' && d.settings && d.unlocked ? d : null;
    } catch (e) { return null; }
  };
  S.importCode = function (code) { const d = S.readCode(code); if (!d) return false; S.data = merge(DEF(), d); S.save(true); return true; };
  S.reset = function () { const keep = S.data.settings; S.data = DEF(); S.data.settings = keep; S.save(true); };
  S.BELT_XP = BELT_XP;
  K.Store = S;
})(window.K88 = window.K88 || {});
