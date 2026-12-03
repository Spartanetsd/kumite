/* KUMITE '88 — game.js : boot, cabinet intro, scenes, game modes, progression */
'use strict';
(function (K) {
  const VERSION = '1.1.0';
  const L = K.L, S = K.Store, R = K.Render, A = K.Audio, I = K.Input, UI = K.UI, F = K.Fighters, AR = K.Arenas, SP = K.Sprites, ST = K.Stage;
  const lookFor = arena => R.hd ? { hd: true, light: (AR.A[arena] || AR.A.dojo).hd } : null;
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
    R.glow = !!s.glow; R.classic = s.visual === 'classic'; R.hd = !R.classic;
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
  let introSets = null;
  const Intro = {
    enter() {
      A.sfx('power');
      if (!introSets) { const sil = (b, h) => ({ build: b, outfit: 'gi', hair: h, colors: { skin: '#120808', gi: '#120808', belt: '#120808', hair: '#120808', outline: '#2a0a06' } }); introSets = [new SP.SpriteSet(sil('normal', 'short'), true), new SP.SpriteSet(sil('heavy', 'knot'), true)]; }
    },
    step() {
      const t = this.t;
      if (t === 40) { zoomIn(); A.play('title'); }
      if (t === 300) { A.sfx('gong'); G.flash = 6; }
      if (t >= 560) this.finish();
    },
    finish() { if (this.done) return; this.done = true; goFull(); setScene(Menu); },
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
      const ids = F.OPPONENTS.concat(['kai']), a = ids[rnd(ids.length)]; let b = ids[rnd(ids.length)]; if (b === a) b = 'mori';
      const da = F.BY_ID[a], db = a === b ? F.altColors(F.BY_ID[b]) : F.BY_ID[b];
      this.arena = ['dojo', 'dojo', 'garden', 'dawn', 'temple', 'final'][this.n++ % 6];
      const m = new K.Match({ rules: 'sport', p1: { def: da }, p2: { def: db }, classic: R.classic, skipIntro: false, look: lookFor(this.arena) });
      m.setCtrl(0, new K.AI.AI(m.f[0], m.f[1], da.ai, 2 + Math.random() * 1.5, m)); m.setCtrl(1, new K.AI.AI(m.f[1], m.f[0], db.ai, 2 + Math.random() * 1.5, m));
      m.on(ev => { if (ev.type === 'hit') { if (R.hd) ST.burst(R.cx + ev.x, R.ground + ev.y, ev.heavy ? 'heavy' : 'hit'); else R.burst(R.cx + ev.x, R.ground + ev.y, ev.heavy ? 'heavy' : 'hit'); } if (ev.type === 'point' || ev.type === 'hit') AR.cheer(0.3); });
      this.m = m; this.hd = R.hd; ST.reset();
    },
    step() {
      if (!this.m || this.m.state === 'done' || this.hd !== R.hd) this.make();
      this.m.step(null); if (R.hd) { ST.tick(this.m); for (const f of this.m.f) ST.prewarm(f.set, 2); }
    },
    draw(c) { if (!this.m) this.make(); drawMatch(c, this.m, { names: null }); },
    drawHD(c) { if (!this.m) this.make(); ST.frame(c, this.m, { names: null }, this.arena); ST.hud(c, this.m, {}); if (this.m.banner) ST.banner(c, this.m.banner, subFor(this.m.banner.word)); }
  };

  // ---- shared match renderer ----
  function drawMatch(c, m, info) {
    AR.use(info.arena || Demo.arena || 'dojo', R.W, !R.classic);
    AR.drawBack(c, m, G.t, R.W);
    for (const f of m.f) if (f) R.shadow(c, R.cx + f.x, f.hw + 2, f.h);
    if (m.pots) for (const p of m.pots) R.shadow(c, R.cx + p.x, 4, -p.y);
    const fs = m.f.filter(Boolean).slice().sort((a, b) => (a.state === 'attack') - (b.state === 'attack'));
    for (const f of fs) R.drawFighter(c, f, R.classic);
    if (m.pots) for (const p of m.pots) drawPot(c, R.cx + p.x, R.ground + p.y, p.rot);
    if (info.boxes) for (const f of m.f) if (f) R.drawBoxes(c, f);
    R.drawParts(c, G.paused ? 0 : 1);
    AR.drawFront(c, m, G.t, R.W);
    if (info.hud !== false) R.hud(c, m, info);
    if (m.banner && info.banner !== false) R.banner(c, m.banner, subFor(m.banner.word));
  }
  function drawPot(c, x, y, rot) {
    const H = AR.helpers; x = Math.round(x); y = Math.round(y);
    H.circ(c, x, y, 5, '#5a2a10'); H.circ(c, x, y, 4, '#c86a32'); c.fillStyle = '#e8a060'; c.fillRect(x - 2, y - 3, 2, 1);
    c.fillStyle = '#5a2a10'; c.fillRect(x - 2, y - 7, 5, 2); c.fillStyle = '#f0e0a0'; c.fillRect(x + Math.round(Math.cos(rot) * 3) - 1, y + Math.round(Math.sin(rot) * 2), 2, 1);
  }
  function ease3(x) { return 1 - Math.pow(1 - x, 3); }
  function subFor(w) { const k = 'c_' + w; return L.T[k] ? L.t(k) : null; }

  /* ================= menus ================= */
  const Menu = {
    enter() { document.body.classList.remove('ingame'); A.play('menu'); A.setAmbience(null); I.versus = false; mainMenu(); if (G.updateReady) { location.reload(); } },
    step() { Demo.step(); },
    draw(c) { Demo.draw(c); c.fillStyle = 'rgba(4,4,20,0.35)'; c.fillRect(0, 0, R.W, R.H); },
    drawHD(c) { Demo.drawHD(c); },
    tap() { }
  };
  function beltLine() { const b = S.beltProgress(); return L.t('belt' + b.b) + ' · ' + L.t('xp') + ' ' + S.data.xp; }
  function mainMenu() {
    const has = !!S.data.kumite;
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
  function pickFighter(title, cb, back, opts) {
    opts = opts || {};
    const unlocked = S.data.unlocked.fighters;
    const ids = ['kai'].concat(F.OPPONENTS);
    const p = UI.panel({ title, wide: true, back, items: [{ t: 'html', html: '<div class="grid" id="fgrid"></div><div class="info" id="finfo"></div>' }] });
    const grid = p.querySelector('#fgrid'), info = p.querySelector('#finfo');
    const cards = [];
    let fi = Math.max(0, ids.indexOf(opts.def || 'kai'));
    const show = i => {
      cards.forEach((c, k) => c.classList.toggle('f', k === i)); fi = i;
      const id = ids[i], d = F.BY_ID[id], lock = !unlocked.includes(id);
      if (lock) { info.innerHTML = '<b>???</b><br>' + UI.esc(L.t('locked')); return; }
      const bio = L.bio(id), bar = (n, v) => '<span>' + n + '</span><b style="width:' + Math.round(v * 60) + '%"></b>';
      info.innerHTML = '<b>' + UI.esc(d.name) + '</b> · ' + UI.esc(L.country(d.country)) + ' · ' + UI.esc(bio.style) + '<br><i>' + UI.esc(bio.line) + '</i>' +
        '<div class="bars">' + bar('SPD', d.spd) + bar('POW', d.pow) + bar('DEF', d.def) + bar('VIT', d.vit) + '</div>';
    };
    const pick = i => { const id = ids[i]; if (!unlocked.includes(id)) { UI.sound('back'); return; } UI.sound('select'); cb(id); };
    ids.forEach((id, i) => {
      const d = id === 'kai' ? F.withBelt(F.BY_ID.kai, S.data.belt) : F.BY_ID[id];
      const card = document.createElement('div'); card.className = 'card' + (unlocked.includes(id) ? '' : ' lock');
      const cv = thumb(d, 48); const cc = document.createElement('canvas'); cc.width = 48; cc.height = 48; cc.getContext('2d').drawImage(cv, 0, 0);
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
    const ids = AR.ORDER, un = S.data.unlocked.arenas;
    const p = UI.panel({ title: L.t('selArena'), wide: true, back, items: [{ t: 'html', html: '<div class="grid" id="agrid" style="grid-template-columns:repeat(auto-fill,minmax(140px,1fr))"></div>' }] });
    const grid = p.querySelector('#agrid'), cards = []; let fi = 0;
    const cur = Demo.arena;
    ids.forEach((id, i) => {
      const card = document.createElement('div'); card.className = 'card' + (un.includes(id) ? '' : ' lock');
      const cv = document.createElement('canvas'); cv.width = 144; cv.height = 72;
      AR.use(id, 432, true); cv.getContext('2d').drawImage(AR.A[id].layer, 0, 0, 432, 216, 0, 0, 144, 72);
      card.appendChild(cv); const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = un.includes(id) ? L.arena(id) : '???'; card.appendChild(nm);
      card.addEventListener('click', () => { if (fi === i && un.includes(id)) { UI.sound('select'); cb(id); } else { fi = i; mark(); UI.sound('menu'); } });
      grid.appendChild(card); cards.push(card);
    });
    Demo.arena = cur;
    const mark = () => cards.forEach((c, k) => c.classList.toggle('f', k === fi));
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
        { label: L.t('newT'), on: () => pickFighter(L.t('selFighter'), id => pickDiff(d => { S.data.kumite = { fighter: id, diff: d, idx: 0 }; S.save(); kumiteBracket(); }, back), back) },
        { label: L.t('back'), on: back }] });
      return pickFighter(L.t('selFighter'), id => pickDiff(d => { S.data.kumite = { fighter: id, diff: d, idx: 0 }; S.save(); kumiteBracket(); }, back), back);
    }
    if (mode === 'versus') return pickFighter(L.t('p1') + ' — ' + L.t('selFighter'), a => pickFighter(L.t('p2') + ' — ' + L.t('selFighter'), b =>
      UI.panel({ title: L.t('rules'), back, items: [{ label: L.t('r_sport'), on: () => pickArena(ar => runVersus(a, b, 'sport', ar), back) }, { label: L.t('r_kumite'), on: () => pickArena(ar => runVersus(a, b, 'kumite', ar), back) }] }), back, { def: 'mori' }), back);
    if (mode === 'training') return pickFighter(L.t('selFighter'), id => pickArena(ar => runTraining(id, ar), back), back);
    if (mode === 'mokuso') return pickFighter(L.t('selFighter'), id => pickArena(ar => runMokuso(id, ar), back), back);
  }
  function playerDef(id) { const d = F.BY_ID[id]; return id === 'kai' ? F.withBelt(d, S.data.belt) : d; }
  function oppDef(id, mine) { const d = F.BY_ID[id]; return id === mine ? F.altColors(d) : d; }

  // ---- VS screen ----
  function vsScreen(a, b, label, next) {
    setScene({
      a, b, label, next,
      enter() {
        document.body.classList.remove('ingame'); UI.clear(); this.pa = SP.portrait(a.look, 72); this.pb = SP.portrait(b.look, 72); A.sfx('gong');
        if (R.hd) { const lt = { rim: '#fff0dc', amb: '#200a20', ambK: 0.06 }; this.sa = new SP.SpriteSet(a.look, false, { hd: true, light: lt }); this.sb = new SP.SpriteSet(b.look, false, { hd: true, light: lt }); }
      },
      drawHD(c) {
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
      step() { if (this.t > 170) this.tap(); },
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
      ST.reset();
      const ad = AR.A[cfg.arena] || AR.A.dojo;
      A.play(cfg.mokuso ? 'calm' : cfg.music || ad.music); A.setAmbience(cfg.mokuso ? 'mokuso' : ad.amb);
      if (cfg.rules === 'bonus') { m.call('bonus'); A.play('bonus'); }
    };
    sc.exit = function () { document.body.classList.remove('ingame'); const lb = $('lessonBar'); if (lb) lb.remove(); I.clear(); A.setAmbience(null); };
    sc.step = function () {
      if (G.paused) return;
      if (I.isTouch && innerHeight > innerWidth && document.body.classList.contains('touch')) { pause(sc); return; }
      const m = sc.m, f0 = m.f[0], f1 = m.f[1];
      const in0 = I.read(0, f0.face, f0.air), in1 = f1 ? I.read(1, f1.face, f1.air) : null;
      m.step([in0, cfg.mode === 'versus' ? in1 : null]);
      if (R.hd) { ST.tick(m); if (m.state !== 'fight' || sc.t < 600) for (const f of m.f) if (f) ST.prewarm(f.set, m.state === 'fight' ? 1.5 : 4); }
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
      if (cfg.rules === 'bonus' && m.state === 'fight' && m.st < 140) R.text(c, L.t('bonusLabel'), R.cx, 40, { a: 'c', size: 11, c: '#ffffff', sh: '#000' });
    };
    sc.drawHD = function (c) {
      const m = sc.m, info = Object.assign({ arena: cfg.arena, boxes: sc.boxes }, cfg.info || {}, cfg.infoFn ? cfg.infoFn() : {});
      ST.frame(c, m, info, cfg.arena);
      if (!cfg.mokuso) { ST.hud(c, m, info); if (m.banner) ST.banner(c, m.banner, subFor(m.banner.word)); }
      for (let i = G.floats.length - 1; i >= 0; i--) { const f = G.floats[i]; if (!G.paused) f.t++; if (f.t > (f.life || 50)) G.floats.splice(i, 1); }
      ST.floats(c, G.floats);
      const s = c.canvas.height / 216;
      if (cfg.mokuso) { const per = 900, t = sc.t % per, i = Math.floor(sc.t / per) % L.WISDOM.length, a = t < 90 ? t / 90 : t > per - 90 ? (per - t) / 90 : 1; c.save(); c.globalAlpha = Math.max(0, a) * 0.92; ST.txt(c, L.pick(L.WISDOM[i]), c.canvas.width / 2, 30 * s, 8.5 * s, '#fff6e6', 'center', 400, 0.6 * s); c.restore(); }
      if (cfg.rules === 'bonus' && m.state === 'fight' && m.st < 140) ST.txt(c, L.t('bonusLabel'), c.canvas.width / 2, 46 * s, 9 * s, '#ffffff', 'center', 700, 1 * s);
    };
    sc.fx = function () {
      const m = sc.m, fx = { shake: m.shake, flash: G.flash };
      if (m.zoom && !R.classic) { const t = m.zoom.t, e = t < 20 ? t / 20 : t > 70 ? Math.max(0, 1 - (t - 70) / 20) : 1; if (e > 0) fx.zoom = { k: 1 + 0.45 * e * e * (3 - 2 * e), x: R.cx + m.zoom.x, y: R.ground + m.zoom.y }; }
      return fx;
    };
    sc.nav = function (n) { if (n === 'pause' || (n === 'back' && !G.paused)) { if (G.paused) resume(sc); else pause(sc); return true; } return false; };
    return sc;
  }
  function float(text, x, y, o) { G.floats.push(Object.assign({ text, x, y, t: 0 }, o || {})); }
  function fxb(x, y, kind, n) { if (R.hd) ST.burst(x, y, kind, n); else R.burst(x, y, kind, n); }
  function onEvent(sc, ev) {
    const m = sc.m, cx = R.cx, gy = R.ground;
    switch (ev.type) {
      case 'swing': A.sfx(ev.move.snd); if ((ev.move.id === 'rh' || ev.move.id === 'bk' || ev.move.id === 'jk') && Math.random() < 0.6) A.sfx('kiai', ev.f.order ? 0.88 : 1.08); break;
      case 'hit': {
        A.sfx(ev.high ? 'hitHead' : ev.heavy ? 'hitH' : 'hit');
        fxb(cx + ev.x, gy + ev.y, ev.heavy ? 'heavy' : 'hit'); if (ev.heavy && !R.classic) fxb(cx + ev.x, gy + ev.y, 'sweat');
        if (ev.counter && R.hd && ev.heavy) ST.impactFrame(ev.x, ev.y);
        if (ev.counter) float('COUNTER!', cx + ev.x, gy + ev.y - 12, { c: '#ff6040' });
        if (ev.move.id === 'sw') fxb(cx + ev.def.x, gy, 'dust', 10);
        if (ev.combo >= 2 && m.rules.health) float(ev.combo + ' HIT', cx + ev.att.x, gy - 74, { c: '#ffd040', s: 1 });
        AR.cheer(ev.heavy ? 0.45 : 0.2); if (ev.heavy) A.sfx('ooh');
        if (ev.att.order === 0 && sc.cfg.mode !== 'versus') I.haptic();
        if (sc.cfg.onHit) sc.cfg.onHit(ev);
        break;
      }
      case 'block': A.sfx('block'); fxb(cx + ev.x, gy + ev.y, 'block'); break;
      case 'parry': A.sfx('parry'); fxb(cx + ev.x, gy + ev.y, 'parry'); float('PARRY', cx + ev.f.x, gy - 74, { c: '#a0e8ff' }); if (ev.f.order === 0 && sc.cfg.mode !== 'versus') { S.data.stats.parries++; if (S.data.stats.parries >= 10) S.award('wall'); } break;
      case 'guardbreak': float('GUARD BREAK', cx + ev.f.x, gy - 74, { c: '#ff8040' }); A.sfx('hitH'); break;
      case 'dodged': float('MISS', cx + ev.f.x, gy - 70, { c: '#c0c0ff', life: 30 }); break;
      case 'dodge': A.sfx('dodge'); break;
      case 'feint': A.sfx('feint'); break;
      case 'step': if (Math.random() < 0.6) A.sfx('step'); break;
      case 'jump': A.sfx('jump'); break;
      case 'land': A.sfx('land'); fxb(cx + ev.f.x, gy, 'dust', 4); break;
      case 'thud': A.sfx('thud'); fxb(cx + ev.f.x, gy, 'dust', 12); fxb(cx + ev.f.x, gy, 'quake'); break;
      case 'call': if (sc.cfg.mokuso) break; A.speak(ev.word); if (ev.word === 'hajime' && (sc.cfg.arena === 'pit' || sc.cfg.arena === 'final' || sc.cfg.arena === 'temple') && m.frame < 400) A.sfx('gong'); if (ev.word === 'shobu' || ev.word === 'time') A.sfx('gong'); break;
      case 'point': AR.cheer(0.8); A.sfx('cheer'); if (sc.cfg.onPoint) sc.cfg.onPoint(ev); break;
      case 'ko': A.sfx('ko'); AR.cheer(1); A.sfx('cheer'); if (R.hd) { ST.impactFrame(ev.x, ev.y); fxb(cx + ev.x, gy + ev.y, 'quake'); } else if (!R.classic) G.flash = 5; m.call('ko', ev.winner); break;
      case 'final': if (R.hd) ST.impactFrame(ev.x, ev.y); break;
      case 'adapt': if (ev.f.order === 1 && sc.cfg.mode !== 'versus') float(L.t('adapt', { n: ev.f.def.name.split(' ').slice(-1)[0].replace(/"/g, ''), m: L.t('m_' + ev.move).toLowerCase() }), R.cx, 46, { sys: true, size: 9, c: '#ffb0a0', rise: 0, life: 150 }); break;
      case 'potThrow': A.sfx('potThrow'); break;
      case 'potBreak': A.sfx('potBreak'); fxb(cx + ev.x, gy + ev.y, 'shards'); if (sc.cfg.onPot) sc.cfg.onPot(ev); break;
      case 'potHit': A.sfx('hit'); fxb(cx + ev.x, gy + ev.y, 'shards'); break;
      case 'potBlock': A.sfx('block'); fxb(cx + ev.x, gy + ev.y, 'shards'); break;
      case 'end': setTimeout(() => sc.cfg.onEnd && G.scene === sc && sc.cfg.onEnd(ev, sc.m), 0); break;
    }
    if (sc.cfg.training && sc.lesson) lessonEvent(sc, ev);
  }

  /* ---------- pause ---------- */
  function pause(sc) {
    if (G.paused || !sc || !sc.cfg) return; G.paused = true; I.clear(); A.sfx('back');
    const back = () => resume(sc);
    UI.panel({ title: L.t('paused'), back, items: [
      { label: L.t('resume'), on: back },
      ...(sc.cfg.restart ? [{ label: L.t('restart'), on: () => { UI.clear(); sc.cfg.restart(); } }] : []),
      { label: L.t('moveList'), on: () => moveList(() => { G.paused = false; pause(sc); }) },
      { label: L.t('settings'), on: () => settings(() => { G.paused = false; pause(sc); }) },
      { label: L.t('quit'), on: () => { UI.clear(); if (sc.cfg.onQuit) sc.cfg.onQuit(); setScene(Menu); } }
    ] });
  }
  function resume(sc) { UI.clear(); G.paused = false; I.clear(); if (sc && sc.cfg.training) trainingBar(sc); }
  function moveList(back) {
    const rows = [['jab', 'h_jab'], ['gyk', 'h_gyk'], ['lp', 'h_lp'], ['fk', 'h_fk'], ['rh', 'h_rh'], ['bk', 'h_bk'], ['sw', 'h_sw'], ['jk', 'h_jk'], ['block', 'h_block'], ['lblock', 'h_lblock'], ['dodge', 'h_dodge'], ['feint', 'h_feint'], ['parry', 'h_parry'], ['combo', 'h_combo']];
    const M = K.Combat.MOVES;
    const html = '<table class="st">' + rows.map(([id, h]) => '<tr><td>' + UI.esc(L.t('m_' + id)) + (M[id] ? ' <small style="color:#889">' + M[id].s + '/' + M[id].a + '/' + M[id].r + 'f · ' + (M[id].pts >= 1 ? 'IPPON' : '½') + '</small>' : '') + '</td><td>' + UI.esc(L.t(h)) + '</td></tr>').join('') + '</table><div class="note">' + UI.esc(L.t('gamepad')) + '</div>';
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
    const run = { fid, diff, idx: 0, score: 0, cont: 0 };
    const nextFight = () => {
      const oid = F.OPPONENTS[run.idx], me = playerDef(fid), op = oppDef(oid, fid);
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
    const cfg = { mode: 'bonus', rules: 'bonus', p1: playerDef(run.fid), arena: 'dawn', info: { bonusLabel: L.t('bonusLabel') },
      onPot: () => { run.score += 300; },
      onEnd: (ev, m) => {
        const r = m.result, all = r.broken === r.total; if (all) { run.score += 5000; S.award('bonus'); }
        S.addXP(r.broken * 5);
        resultPanel({ title: 'BONUS', how: L.t('bonusResult') + ': ' + r.broken + '/' + r.total, lines: [[L.t('perfectBonus'), all ? 5000 : 0], [L.t('total'), run.score]], buttons: [[L.t('next'), next]] });
      } };
    setScene(sc = Fight(cfg));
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
    const rows = F.OPPONENTS.map((id, i) => {
      const d = F.BY_ID[id], cls = i < T.idx ? 'done' : i === T.idx ? 'cur' : 'lock';
      return '<div class="rung ' + cls + '" data-i="' + i + '"><canvas width="24" height="24"></canvas><span>' + (i + 1) + '. ' + UI.esc(i <= T.idx || S.data.unlocked.fighters.includes(id) ? d.name : '? ? ?') + ' <small style="color:#889">' + UI.esc(stageName(i)) + '</small></span></div>';
    }).join('');
    const p = UI.panel({ title: L.t('bracket'), sub: playerDef(T.fighter).name + ' · ' + L.t('d' + T.diff), wide: true, back: mainMenu, items: [
      { t: 'html', html: '<div class="ladder">' + rows + '</div>' },
      { t: 'row', items: [{ label: L.t('start'), cls: 'half', on: () => kumiteFight() }, { label: L.t('back'), cls: 'half', on: mainMenu }] }] });
    p.querySelectorAll('.rung canvas').forEach((cv, i) => cv.getContext('2d').drawImage(thumb(F.BY_ID[F.OPPONENTS[i]], 24), 0, 0));
  }
  function kumiteFight() {
    const T = S.data.kumite, oid = F.OPPONENTS[T.idx], me = playerDef(T.fighter), op = oppDef(oid, T.fighter);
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
      const pool = F.OPPONENTS.filter(x => x !== run.last); const oid = pool[rnd(pool.length)]; run.last = oid;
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
      html = '<h2>' + UI.esc(L.t('selFighter')) + '</h2><div class="note">' + ['kai'].concat(F.OPPONENTS).map(id => D.unlocked.fighters.includes(id) ? UI.esc(F.BY_ID[id].name) : '???').join(' · ') + '</div>' +
        '<h2>' + UI.esc(L.t('selArena')) + '</h2><div class="note">' + AR.ORDER.map(id => D.unlocked.arenas.includes(id) ? UI.esc(L.arena(id)) : '???').join(' · ') + '</div>';
    }
    const tabs = [['stats', 'stats'], ['ach', 'achievements'], ['scores', 'leaderboard'], ['unl', 'unlocks']];
    UI.panel({ title: L.t('records'), wide: true, back, items: [
      { t: 'row', items: tabs.map(([id, k]) => ({ label: L.t(k), cls: 'sm' + (id === tab ? ' f' : ''), on: () => records(id, done) })) },
      { t: 'html', html },
      { label: L.t('back'), on: back }], focus: tabs.findIndex(x => x[0] === tab) });
  }

  /* ================= SETTINGS ================= */
  function settings(back, focus) {
    const s = st(), sv = () => { S.save(); applySettings(); };
    const re = f => () => settings(back, f);
    UI.panel({ title: L.t('settings'), back, wide: true, focus: focus || 0, items: [
      { t: 'cycle', label: L.t('language'), opts: [['uk', 'УКРАЇНСЬКА'], ['ru', 'РУССКИЙ'], ['en', 'ENGLISH']], get: () => L.lang, set: v => { s.lang = v; sv(); setTimeout(re(0), 0); } },
      { t: 'cycle', label: L.t('visual'), opts: [['modern', L.t('modern')], ['classic', L.t('classic')]], get: () => s.visual, set: v => { s.visual = v; sv(); } },
      { t: 'cycle', label: L.t('quality'), opts: [['auto', L.t('auto')], ['high', L.t('q_high')], ['medium', L.t('q_med')], ['low', L.t('q_low')]], get: () => s.quality || 'auto', set: v => { s.quality = v; G.autoQ = false; sv(); } },
      { t: 'toggle', label: L.t('crt'), get: () => s.crt, set: v => { s.crt = v; sv(); } },
      { t: 'toggle', label: L.t('scan'), get: () => s.scan, set: v => { s.scan = v; sv(); } },
      { t: 'toggle', label: L.t('glow'), get: () => s.glow, set: v => { s.glow = v; sv(); } },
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
      { label: L.t('keys'), sub: 'P1 / P2', on: () => keysPanel(() => settings(back, 19)) },
      ...(document.fullscreenEnabled ? [{ label: '⛶ FULLSCREEN', on: () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch (e) { } } }] : []),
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
    if (R.hd && (st().quality || 'auto') === 'auto' && G.scene && G.scene.drawHD && !document.hidden) {
      G.ema = G.ema === undefined ? dt : G.ema * 0.95 + dt * 0.05; G.slowT = G.ema > 23 ? (G.slowT || 0) + 1 : 0;
      if (G.slowT > 120 && (ST.q > 0 || R.renderScale > 0.65)) { G.autoQ = true; G.slowT = 0; G.ema = 16; if (ST.q > 1) { ST.q = 1; R.renderScale = 0.8; } else { ST.q = 0; R.renderScale = 0.65; } R.resize(G.full ? null : holeBox()); }
    }
    I.pollPads();
    let n = 0;
    const ff = G.ff || 1;
    while (acc >= 1000 / 60 && n < 5 * ff) { for (let k = 0; k < ff; k++) tick(); acc -= 1000 / 60; n++; }
    if (n >= 5 * ff) acc = 0;
    if (n || G.paused) draw();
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
      if (document.hidden) { if (G.scene && G.scene.cfg && !G.paused) pause(G.scene); A.suspend(); S.save(true); }
      else { A.resume(); last = 0; }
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
      }).catch(() => { });
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) G.updateReady = true; });
    }
    // test hook
    window.__K88 = { skipToMenu: () => { goFull(); A.unlock(); setScene(Menu); }, kumiteFight, pause: () => pause(G.scene), G, setScene, Menu, Cabinet, Intro, startFlow, Fight, mainMenu, settings, records, runArcade, runVersus, runTraining, runMokuso, runSurvival, kumiteBracket, Ending, VERSION };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window.K88 = window.K88 || {});
