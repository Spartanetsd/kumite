/* KUMITE '88 — controls.js : keyboard (remappable), gamepads, multi-touch stick/buttons, 1984-style dual sticks, haptics */
'use strict';
(function (K) {
  const ACTIONS = ['up', 'down', 'left', 'right', 'punch', 'kick', 'block', 'dodge'];
  const DEF_KEYS = {
    p1: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], punch: ['KeyJ', 'KeyF'], kick: ['KeyK', 'KeyG'], block: ['KeyL', 'KeyH'], dodge: ['Space', 'KeyU'] },
    p2: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], punch: ['Comma', 'Numpad1'], kick: ['Period', 'Numpad2'], block: ['Slash', 'Numpad3'], dodge: ['KeyM', 'Numpad0'] }
  };
  const I = { keys: null, held: new Set(), latch: new Set(), tlatch: [{}, {}], touch: [blank(), blank()], prev: [{}, {}], listeners: [], rebinding: null, versus: false, padPrev: [{}, {}], padNav: {}, enabled: true };
  function blank() { return { l: 0, r: 0, u: 0, d: 0, P: 0, K: 0, B: 0, D: 0, rs: null }; }
  I.on = fn => I.listeners.push(fn);
  const nav = (n, src) => I.listeners.forEach(f => f(n, src));

  function loadKeys(saved) { I.keys = JSON.parse(JSON.stringify(DEF_KEYS)); if (saved) for (const p of ['p1', 'p2']) if (saved[p]) for (const a of ACTIONS) if (Array.isArray(saved[p][a]) && saved[p][a].length) I.keys[p][a] = saved[p][a]; }
  I.resetKeys = () => { I.keys = JSON.parse(JSON.stringify(DEF_KEYS)); };
  I.keyName = code => code ? code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ').replace('Arrow', '').replace('Comma', ',').replace('Period', '.').replace('Slash', '/').replace('Space', 'SPACE').replace('Semicolon', ';').replace('Quote', '\'').replace('Bracket', '[') : '—';
  I.rebind = (p, a, cb) => { I.rebinding = { p, a, cb }; };

  const GAME_CODES = () => { const s = new Set(); for (const p of ['p1', 'p2']) for (const a of ACTIONS) I.keys[p][a].forEach(c => s.add(c)); return s; };
  function onKey(e, down) {
    if (I.rebinding && down) {
      e.preventDefault();
      const { p, a, cb } = I.rebinding; I.rebinding = null;
      if (e.code !== 'Escape') { for (const k of ACTIONS) I.keys[p][k] = I.keys[p][k].filter(c => c !== e.code); I.keys[p][a] = [e.code].concat(I.keys[p][a].filter(c => c !== e.code)).slice(0, 2); }
      cb && cb(); return;
    }
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' && e.target.type === 'range') return;
    if (down) {
      if (!I.held.has(e.code)) {
        const c = e.code;
        if (c === 'ArrowUp' || c === 'KeyW') nav('up', 'k'); else if (c === 'ArrowDown' || c === 'KeyS') nav('down', 'k');
        else if (c === 'ArrowLeft' || c === 'KeyA') nav('left', 'k'); else if (c === 'ArrowRight' || c === 'KeyD') nav('right', 'k');
        else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space' || c === 'KeyJ' || c === 'KeyF') nav('ok', 'k');
        else if (c === 'Escape' || c === 'Backspace') nav('back', 'k');
        else if (c === 'KeyP') nav('pause', 'k');
        nav('any', 'k');
      }
      I.held.add(e.code); I.latch.add(e.code);
    } else I.held.delete(e.code);
    if (GAME_CODES().has(e.code) || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  }

  /* ---------- gamepads ---------- */
  function pads() { try { return Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter(Boolean); } catch (e) { return []; } }
  function padState(gp) {
    const b = i => gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5);
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    return {
      l: b(14) || ax < -0.45, r: b(15) || ax > 0.45, u: b(12) || ay < -0.55, d: b(13) || ay > 0.55,
      P: b(2), K: b(0), B: b(3) || b(4) || b(5) || b(6) || b(7), D: b(1), start: b(9), back: b(8),
      rs: Math.hypot(gp.axes[2] || 0, gp.axes[3] || 0) > 0.5 ? Math.atan2(-(gp.axes[3] || 0), gp.axes[2] || 0) : null
    };
  }
  I.pollPads = function () {
    const ps = pads();
    // menu navigation from first pad
    if (ps[0]) {
      const s = padState(ps[0]), p = I.padNav;
      const edge = (k, n) => { if (s[k] && !p[k]) nav(n, 'p'); };
      edge('u', 'up'); edge('d', 'down'); edge('l', 'left'); edge('r', 'right'); edge('K', 'ok'); edge('D', 'back'); edge('start', 'pause');
      if ((s.K || s.start || s.P) && !(p.K || p.start || p.P)) nav('any', 'p');
      I.padNav = s;
    }
    I.padCount = ps.length;
    return ps;
  };

  /* ---------- dual-stick direction -> command ---------- */
  function stickCmd(angle, face, air) {
    if (angle === null) return null;
    let a = angle * 180 / Math.PI; if (face < 0) a = 180 - a; a = (a + 360) % 360;
    const sec = Math.round(a / 45) % 8; // 0 fwd,1 up-fwd,2 up,3 up-back,4 back,5 down-back,6 down,7 down-fwd
    if (air) return [ 'ap', 'jk', 'jk', 'jk', null, null, 'ap', 'jk'][sec];
    return ['jab', 'rh', 'fk', 'bk', 'block', 'dodge', 'lp', 'sw'][sec];
  }
  I.stickCmd = stickCmd;

  /* ---------- per-frame read for a player ---------- */
  I.read = function (i, face, air) {
    const o = blank(); const kb = I.keys[i === 0 ? 'p1' : 'p2'];
    const hk = c => I.held.has(c) || I.latch.has(c);
    const has = a => kb[a].some(hk) || (!I.versus && i === 0 && I.keys.p2[a].some(hk));
    if (I.enabled) {
      o.u = has('up'); o.d = has('down'); o.l = has('left'); o.r = has('right'); o.P = has('punch'); o.K = has('kick'); o.B = has('block'); o.D = has('dodge');
      const ps = pads(), gp = I.versus ? ps[i] : (i === 0 ? ps[0] : null);
      if (gp) { const s = padState(gp); for (const k of ['l', 'r', 'u', 'd', 'P', 'K', 'B', 'D']) o[k] = o[k] || s[k]; if (s.rs !== null) o.rs = s.rs; }
      const t = I.touch[i], tl = I.tlatch[i]; for (const k of ['l', 'r', 'u', 'd', 'P', 'K', 'B', 'D']) o[k] = !!(o[k] || t[k] || tl[k]); if (t.rs !== null && t.rs !== undefined) o.rs = t.rs;
    }
    const pv = I.prev[i];
    const out = { l: +o.l, r: +o.r, u: +o.u, d: +o.d, P: +o.P, K: +o.K, B: +o.B, D: +o.D, pP: o.P && !pv.P, pK: o.K && !pv.K, pB: o.B && !pv.B, pD: o.D && !pv.D, cmd: null };
    // right stick (gamepad or touch dual) -> 1984-style command
    const cmd = stickCmd(o.rs === undefined ? null : o.rs, face || 1, air);
    if (cmd === 'block') { out.B = 1; if (pv.rcmd !== 'block') out.pB = 1; }
    else if (cmd && cmd !== pv.rcmd) { if (cmd === 'dodge') out.pD = 1; else out.cmd = cmd === 'jab' && ((face > 0 && out.r) || (face < 0 && out.l)) ? 'gyk' : cmd; }
    I.prev[i] = { P: o.P, K: o.K, B: o.B, D: o.D, rcmd: cmd };
    return out;
  };
  I.endFrame = function () { if (I.latch.size) I.latch.clear(); I.tlatch[0] = {}; I.tlatch[1] = {}; };
  I.clear = function () { I.touch = [blank(), blank()]; I.prev = [{}, {}]; if (I.ui) I.ui.release(); };

  /* ---------- haptics ---------- */
  let hapLabel = null;
  I.haptic = function () {
    if (!I.hapticsOn) return;
    try {
      if (navigator.vibrate) { navigator.vibrate(8); return; }
      if (!hapLabel) { hapLabel = document.createElement('label'); hapLabel.setAttribute('aria-hidden', 'true'); hapLabel.style.cssText = 'position:fixed;left:-99px;top:-99px;opacity:0;pointer-events:none'; const c = document.createElement('input'); c.type = 'checkbox'; c.setAttribute('switch', ''); c.tabIndex = -1; hapLabel.appendChild(c); document.body.appendChild(hapLabel); }
      hapLabel.click();
    } catch (e) { }
  };

  /* ---------- touch UI ---------- */
  const TouchUI = {
    el: null, mode: 'btn', ptrs: new Map(), elems: [],
    build(root, opts) {
      this.el = root; this.opts = opts; this.mode = opts.mode; root.innerHTML = ''; this.elems = []; this.ptrs.clear();
      const S = opts.scale, al = opts.alpha;
      root.style.setProperty('--ta', al);
      const mk = (cls, html) => { const d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html; root.appendChild(d); return d; };
      const L = K.L;
      const stick = (side, player, kind) => {
        const base = mk('t-stick ' + (kind === 'r' ? 't-rstick' : ''));
        const sz = Math.round((kind === 'r' ? 118 : 124) * S * (opts.small ? 0.82 : 1));
        base.style.width = base.style.height = sz + 'px';
        const knob = document.createElement('div'); knob.className = 't-knob'; base.appendChild(knob);
        if (kind === 'r') {
          const labs = [['jab', 0], ['rh', 45], ['fk', 90], ['bk', 135], ['block', 180], ['dodge', 225], ['lp', 270], ['sw', 315]];
          const nm = { jab: 'P', rh: 'RH', fk: 'FK', bk: 'BK', block: 'BL', dodge: 'DG', lp: 'LP', sw: 'SW' };
          for (const [id, a] of labs) { const s = document.createElement('span'); s.className = 't-dir'; s.textContent = nm[id]; const r = sz / 2 - 13; s.style.left = (sz / 2 + Math.cos(a * Math.PI / 180) * r) + 'px'; s.style.top = (sz / 2 - Math.sin(a * Math.PI / 180) * r) + 'px'; base.appendChild(s); }
        }
        const o = { type: kind === 'r' ? 'rstick' : 'stick', player, base, knob, sz, side, home: null };
        this.elems.push(o); return o;
      };
      const btn = (id, label, cls, player) => { const b = mk('t-btn ' + cls, '<span>' + label + '</span>'); const o = { type: 'btn', id, el: b, player }; this.elems.push(o); return o; };
      const ins = getComputedStyle(document.documentElement);
      const sl = parseInt(ins.getPropertyValue('--sal')) || 0, sr = parseInt(ins.getPropertyValue('--sar')) || 0, sb = parseInt(ins.getPropertyValue('--sab')) || 0;
      const ex = 18 + opts.x, by = 16 + opts.y + sb;
      if (this.mode === 'versus') {
        for (const pl of [0, 1]) {
          const side = pl === 0 ? 'left' : 'right', st = stick(side, pl, 'l');
          st.base.style[side] = (ex + (pl ? sr : sl)) + 'px'; st.base.style.bottom = by + 'px';
          const bs = Math.round(52 * S), gap = 6, off = ex + (pl ? sr : sl) + st.sz + 14;
          [['punch', 'b_punch', 't-p', 0, 0], ['kick', 'b_kick', 't-k', 1, 0], ['block', 'b_block', 't-b', 0, 1], ['dodge', 'b_dodge', 't-d', 1, 1]].forEach(([id, lk, cls, cx, cy]) => {
            const o = btn(id, L.t(lk), cls, pl); o.el.style.width = o.el.style.height = bs + 'px';
            o.el.style[side] = (off + cx * (bs + gap)) + 'px'; o.el.style.bottom = (by + cy * (bs + gap)) + 'px';
          });
        }
      } else {
        const st = stick('left', 0, 'l'); st.base.style.left = (ex + sl) + 'px'; st.base.style.bottom = by + 'px';
        if (this.mode === 'dual') { const rs = stick('right', 0, 'r'); rs.base.style.right = (ex + sr) + 'px'; rs.base.style.bottom = by + 'px'; }
        else {
          const bs = Math.round(70 * S), gap = Math.round(10 * S), r0 = ex + sr;
          [['kick', 'b_kick', 't-k', 0, 0], ['punch', 'b_punch', 't-p', 1, 0.15], ['dodge', 'b_dodge', 't-d', 0, 1], ['block', 'b_block', 't-b', 1, 1.15]].forEach(([id, lk, cls, cx, cy]) => {
              const o = btn(id, L.t(lk), cls, 0); o.el.style.width = o.el.style.height = bs + 'px';
              o.el.style.right = (r0 + cx * (bs + gap)) + 'px'; o.el.style.bottom = (by + cy * (bs + gap)) + 'px';
            });
        }
      }
      const pz = mk('t-pause', '❚❚'); pz.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); nav('pause', 't'); });
      for (const e of this.elems) if (e.type !== 'btn') { const r = e.base; e.home = { left: r.style.left, right: r.style.right, bottom: r.style.bottom }; }
    },
    findStick(x, y) {
      const W = window.innerWidth;
      for (const e of this.elems) {
        if (e.type === 'btn') continue;
        if (this.mode === 'versus') { if ((e.player === 0 && x < W * 0.25) || (e.player === 1 && x > W * 0.75)) { const r = e.base.getBoundingClientRect(); if (x < W * 0.5 ? x < r.right + 30 : x > r.left - 30) return e; } }
        else if (e.type === 'stick' && x < W * 0.45) return e;
        else if (e.type === 'rstick' && x > W * 0.55) return e;
      }
      return null;
    },
    findBtn(x, y) {
      let best = null, bd = 1e9;
      for (const e of this.elems) { if (e.type !== 'btn') continue; const r = e.el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, d = Math.hypot(x - cx, y - cy); if (d < r.width * 0.78 && d < bd) { bd = d; best = e; } }
      return best;
    },
    setBtn(e, v) { const t = I.touch[e.player], key = { punch: 'P', kick: 'K', block: 'B', dodge: 'D' }[e.id]; t[key] = v ? 1 : 0; if (v) I.tlatch[e.player][key] = 1; e.el.classList.toggle('on', !!v); if (v) I.haptic(); },
    stickMove(p, x, y) {
      const e = p.e, r = e.base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2;
      let dx = (x - cx) / R, dy = (y - cy) / R; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
      e.knob.style.transform = 'translate(' + (dx * R * 0.55) + 'px,' + (dy * R * 0.55) + 'px)';
      const t = I.touch[e.player];
      if (e.type === 'stick') { t.l = dx < -0.38 ? 1 : 0; t.r = dx > 0.38 ? 1 : 0; t.u = dy < -0.58 ? 1 : 0; t.d = dy > 0.55 ? 1 : 0; }
      else { const was = t.rs; t.rs = m > 0.45 ? Math.atan2(-dy, dx) : null; if (t.rs !== null && was === null) I.haptic(); }
    },
    down(ev) {
      if (!this.el) return;
      const x = ev.clientX, y = ev.clientY;
      const b = this.findBtn(x, y);
      if (b) { this.ptrs.set(ev.pointerId, { b }); this.setBtn(b, 1); return; }
      const s = this.findStick(x, y);
      if (s && ![...this.ptrs.values()].some(p => p.e === s)) {
        if (this.opts.floating) { const half = s.sz / 2; s.base.style.left = (x - half) + 'px'; s.base.style.right = 'auto'; s.base.style.bottom = (window.innerHeight - y - half) + 'px'; }
        s.base.classList.add('on');
        const p = { e: s }; this.ptrs.set(ev.pointerId, p); this.stickMove(p, x, y);
      }
    },
    move(ev) {
      const p = this.ptrs.get(ev.pointerId); if (!p) return;
      if (p.e) this.stickMove(p, ev.clientX, ev.clientY);
      else if (p.b) { const nb = this.findBtn(ev.clientX, ev.clientY); if (nb && nb !== p.b && nb.player === p.b.player) { this.setBtn(p.b, 0); p.b = nb; this.setBtn(nb, 1); } }
    },
    up(ev) {
      const p = this.ptrs.get(ev.pointerId); if (!p) return; this.ptrs.delete(ev.pointerId);
      if (p.b) { if (![...this.ptrs.values()].some(q => q.b === p.b)) this.setBtn(p.b, 0); }
      if (p.e) { const e = p.e, t = I.touch[e.player]; e.knob.style.transform = ''; e.base.classList.remove('on'); if (e.type === 'stick') { t.l = t.r = t.u = t.d = 0; } else t.rs = null; if (e.home) { e.base.style.left = e.home.left; e.base.style.right = e.home.right; e.base.style.bottom = e.home.bottom; } }
    },
    release() { for (const [id] of this.ptrs) this.up({ pointerId: id }); this.ptrs.clear(); for (const e of this.elems) if (e.type === 'btn') e.el.classList.remove('on'); }
  };
  I.ui = TouchUI;

  I.init = function (savedKeys) {
    loadKeys(savedKeys);
    window.addEventListener('keydown', e => onKey(e, true), { passive: false });
    window.addEventListener('keyup', e => onKey(e, false), { passive: false });
    window.addEventListener('blur', () => { I.held.clear(); I.clear(); });
    const root = document.getElementById('touch');
    root.addEventListener('pointerdown', e => { e.preventDefault(); TouchUI.down(e); }, { passive: false });
    root.addEventListener('pointermove', e => { e.preventDefault(); TouchUI.move(e); }, { passive: false });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(t, e => TouchUI.up(e));
    I.isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches);
  };
  I.ACTIONS = ACTIONS; I.DEF_KEYS = DEF_KEYS;
  K.Input = I;
})(window.K88 = window.K88 || {});
