/* KUMITE '88 — combat.js : move data, fighter state machine, hit resolution */
'use strict';
(function (K) {
  const S = K.Sprites, PH = K.Physics;

  /* Move timeline: keys tween from the previous pose to key.p over key.d frames.
     ph: s = startup, a = active, r = recovery. limb: striking limb. h: high | mid | low. pts: sport points. */
  const MOVES = {
    jab: { keys: [['jab1', 3, 's'], ['jab2', 2, 's'], ['jab2', 3, 'a'], ['jab1', 5, 'r'], ['stance', 4, 'r']], limb: 'fa', kind: 'p', h: 'high', dmg: 6, pts: 0.5, st: 4, hs: 16, bs: 6, push: 4.5, chain: ['gyk', 'fk', 'rh', 'lp'], snd: 'swingS' },
    gyk: { keys: [['gyk1', 4, 's'], ['gyk2', 4, 's'], ['gyk2', 3, 'a'], ['gyk1', 7, 'r'], ['stance', 7, 'r']], limb: 'na', kind: 'p', h: 'mid', dmg: 10, pts: 0.5, st: 7, hs: 18, bs: 8, push: 6, adv: 5, chain: ['rh', 'fk'], snd: 'swingM' },
    lp: { keys: [['lp1', 3, 's'], ['lp2', 3, 's'], ['lp2', 3, 'a'], ['lp1', 6, 'r'], ['crouch', 5, 'r']], limb: 'na', kind: 'p', h: 'low', dmg: 6, pts: 0.5, st: 4, hs: 16, bs: 6, push: 4, chain: ['sw'], snd: 'swingS', end: 'crouch' },
    fk: { keys: [['fk1', 5, 's'], ['fk2', 4, 's'], ['fk2', 4, 'a'], ['fk1', 8, 'r'], ['stance', 8, 'r']], limb: 'nl', kind: 'k', h: 'mid', dmg: 11, pts: 0.5, st: 8, hs: 18, bs: 6, push: 6, chain: ['rh', 'bk'], snd: 'swingM' },
    rh: { keys: [['rh1', 7, 's'], ['rh2', 6, 's'], ['rh2', 4, 'a'], ['rh1', 10, 'r'], ['stance', 10, 'r']], limb: 'nl', kind: 'k', h: 'high', dmg: 16, pts: 1, st: 12, hs: 22, bs: 8, push: 6, adv: 4, snd: 'swingL' },
    bk: { keys: [['bk1', 6, 's'], ['bk2', 6, 's'], ['bk3', 5, 's'], ['bk3', 4, 'a'], ['bk2', 10, 'r'], ['stance', 12, 'r']], limb: 'nl', kind: 'k', h: 'mid', dmg: 20, pts: 1, st: 15, hs: 24, bs: 10, push: 10, kd: 1, adv: 9, snd: 'swingL' },
    sw: { keys: [['sw1', 6, 's'], ['sw2', 6, 's'], ['sw2', 5, 'a'], ['sw1', 10, 'r'], ['crouch', 6, 'r'], ['stance', 6, 'r']], limb: 'nl', kind: 'k', h: 'low', dmg: 9, pts: 1, st: 10, hs: 20, bs: 9, push: 5, kd: 1, snd: 'sweep' },
    jk: { keys: [['jk1', 3, 's'], ['jk2', 2, 's'], ['jk2', 16, 'a'], ['jmp3', 30, 'r']], limb: 'nl', kind: 'k', h: 'high', dmg: 14, pts: 1, st: 10, hs: 20, bs: 9, push: 7, air: 1, snd: 'swingL' },
    ap: { keys: [['jmp1', 2, 's'], ['ap2', 2, 's'], ['ap2', 6, 'a'], ['jmp3', 30, 'r']], limb: 'na', kind: 'p', h: 'high', dmg: 8, pts: 0.5, st: 6, hs: 16, bs: 7, push: 5, air: 1, snd: 'swingS' }
  };
  for (const id in MOVES) {
    const m = MOVES[id]; m.id = id; let t = 0; m.s = 0; m.a = 0; m.r = 0;
    for (const k of m.keys) { m[k[2]] += k[1]; t += k[1]; }
    m.total = t; m.aStart = m.s; m.aEnd = m.s + m.a;
  }
  const MOVE_LIST = ['jab', 'gyk', 'lp', 'fk', 'rh', 'bk', 'sw', 'jk'];

  function cap(a, b, r) { return { a, b, r }; }
  const GAIT_N = 10, GINGA_N = 16, GINGA_T = 66, ROLL_T = 18;
  const smooth = x => x * x * (3 - 2 * x);

  /* ---------------- Fighter ---------------- */
  class Fighter {
    constructor(def, order, rules, classic, lookOpts) {
      this.def = def; this.order = order; this.rules = rules;
      // painted fighters (KUMITE 1988 look) or the pixel rig (PIXEL 1988, CLASSIC 1984)
      this.set = (lookOpts && lookOpts.hd && lookOpts.paint && !classic && window.K88.Paint) ? new window.K88.Paint.PaintSet(def.look, { k: lookOpts.k, light: lookOpts.light, soft: lookOpts.soft !== false }) : new S.SpriteSet(def.look, classic, lookOpts);
      this.b = this.set.b;
      this.hw = def.look.build === 'heavy' ? 14.5 : def.look.build === 'light' ? 12 : 13;
      this.hpMax = Math.round(100 * (def.vit || 1)); this.stMax = Math.round(100 * (def.sta || 1));
      this.stats = { att: 0, hits: 0, blocked: 0, taken: 0, counters: 0, parries: 0, feintHits: 0, feints: 0, maxCombo: 0, dodges: 0, sweeps: 0, ko: 0 };
      // footwork geometry measured from this body's own fighting stance
      const sk = S.skeleton(S.POSES.stance, this.b), L = this.b.th + this.b.sh;
      this.gaitG = { xF: sk.fl.an[0], xB: sk.nl.an[0], H: -sk.hip[1], S: L * 0.5, lift: 2.3, R: L * 0.985 };
      this.pc = new Map();
      this.set.warm = () => { const out = []; for (let i = 0; i < GAIT_N; i++) for (const d of ['f', 'b']) out.push('~w' + d + i); if (this.def.ginga) for (let i = 0; i < GINGA_N; i++) out.push('~gx' + i); return out.map(k => [k, this.pz(k)]); };
      this.reset(order === 0 ? -42 : 42);
    }
    /* named pose, or a procedural footwork frame built for this body (cached) */
    pz(key) {
      const P = S.POSES; if (P[key]) return P[key];
      let p = this.pc.get(key); if (p) return p;
      if (key.charCodeAt(0) === 126) {
        const n = parseInt(key.slice(3), 10);
        if (key[1] === 'w') p = this.gaitPose(n / GAIT_N, key[2] === 'b' ? -1 : 1);
        else if (key[1] === 'g') p = this.gingaPose(n / GINGA_N);
      }
      if (!p) p = P.stance;
      this.pc.set(key, p); return p;
    }
    // build a grounded pose from foot targets (x along the facing, lift above the floor) with two-bone IK
    footPose(o) {
      const b = this.b, G = this.gaitG, hy = -o.H;
      const leg = (x, lift, onBall) => {
        const fa = onBall ? 60 : 90, ay = -(lift + (onBall ? b.ft * Math.cos(fa * Math.PI / 180) + 0.6 : 1.4));
        const r = S.legIK(o.hx || 0, hy, x, ay, b.th, b.sh); return [r[0], r[1], fa];
      };
      void G;
      return { hx: o.hx || 0, hy, t: o.t, h: o.h || 0, na: o.na, fa: o.fa, nl: leg(o.nl[0], o.nl[1], o.nl[2]), fl: leg(o.fl[0], o.fl[1], o.fl[2]) };
    }
    // karate shuffle (yori-ashi): lead foot slides, rear foot follows; synced to distance so feet never skate
    gaitPose(p, dir) {
      const G = this.gaitG, Sd = G.S;
      let xf, xb, lf = 0, lb = 0;
      if (p < 0.5) { const q = p * 2; xf = G.xF + Sd * smooth(q) - Sd * p; xb = G.xB - Sd * p; lf = G.lift * Math.sin(Math.PI * q); }
      else { const q = p * 2 - 1; xf = G.xF + Sd - Sd * p; xb = G.xB + Sd * smooth(q) - Sd * p; lb = G.lift * Math.sin(Math.PI * q) * 0.8; }
      const reach = (x, off) => off + Math.sqrt(Math.max(0, G.R * G.R - x * x));
      const H = Math.min(G.H - 0.4, reach(xf, 1.4 + lf), reach(xb, 3.4 + lb)) - 0.5 * (1 - Math.cos(4 * Math.PI * p)) * 0.5;
      const sw = Math.sin(4 * Math.PI * p);
      return this.footPose({ H, t: (dir > 0 ? 11 : 6) + sw * 1.2, h: dir > 0 ? -2 : 2, na: [22 + sw * 2.5, 118], fa: [62 - sw * 2.5, 74 + sw * 2], nl: [xb, lb, true], fl: [xf, lf, false] });
    }
    // capoeira ginga: feet side by side, one foot sweeps back into a low lunge, back to parallel, the other foot — guard swaps sides
    gingaPose(p) {
      const G = this.gaitG, H0 = G.H;
      const K = [ // nlx, flx, H drop, lean, near arm, far arm
        { nl: -5, fl: -3, d: 4.5, t: 12, na: [26, 112], fa: [64, 72] },
        { nl: -19, fl: -1, d: 8, t: 27, h: -6, hx: -3, na: [82, 76], fa: [-24, 26] },
        { nl: -3, fl: -5, d: 4.5, t: 12, na: [64, 72], fa: [26, 112] },
        { nl: -1, fl: -19, d: 8, t: 27, h: -6, hx: -3, na: [-24, 26], fa: [82, 76] }];
      const x = p * 4, i = Math.floor(x) % 4, j = (i + 1) % 4, f = smooth(x - Math.floor(x)), A = K[i], B = K[j];
      const L = (u, v) => u + (v - u) * f, LA = (u, v) => [L(u[0], v[0]), L(u[1], v[1])];
      const sc = (this.b.th + this.b.sh) / 28, mvN = Math.abs(B.nl - A.nl) > 3, mvF = Math.abs(B.fl - A.fl) > 3, lift = 2.4 * Math.sin(Math.PI * f);
      const nlx = L(A.nl, B.nl) * sc, flx = L(A.fl, B.fl) * sc;
      return this.footPose({ hx: L(A.hx || -1, B.hx || -1), H: H0 - L(A.d, B.d), t: L(A.t, B.t), h: L(A.h || 0, B.h || 0), na: LA(A.na, B.na), fa: LA(A.fa, B.fa),
        nl: [nlx, mvN ? lift : 0, nlx < -12 * sc], fl: [flx, mvF ? lift : 0, flx < -12 * sc] });
    }
    reset(x) {
      this.x = x; this.h = 0; this.vx = 0; this.vy = 0; this.air = false;
      this.face = this.order === 0 ? 1 : -1; this.state = 'idle'; this.t = 0;
      this.move = null; this.mt = 0; this.hitDone = false; this.hitConfirmed = false;
      this.hp = this.hp === undefined ? this.hpMax : this.hp; this.st = this.stMax;
      this.hitstop = 0; this.blockAge = 99; this.counterWin = 0; this.combo = 0; this.feintWin = 0;
      this.buf = null; this.stun = 0; this.lastPose = 'stance'; this.from = null; this.fromT = 0;
      this.prevTip = null; this.moveSerial = (this.moveSerial || 0); this.autoKick = false; this.flash = 0;
      this.script = null; this.walkV = 0; this.walkPhase = 0; this.wantDash = 0; this.dirHist = []; this._zone = 0; this._tap = null;
      this.gait = 0; this.gp = 0; this.sq = 0; this.sqv = 0; this.bounced = false; this.wake = null; this.fastUp = false; this.fromRoll = false; this.hitLow = false; this.hitHeavy = false;
    }
    get fwd() { return this.face; }
    free() { return this.state === 'idle' || this.state === 'walk' || this.state === 'crouch' || this.state === 'block' || this.state === 'cblock' || (this.state === 'land' && this.t > 3); }
    phase() {
      if (this.state !== 'attack') return null;
      const m = this.move;
      return this.mt < m.aStart ? 's' : this.mt < m.aEnd ? 'a' : 'r';
    }
    tired() { return this.rules.stamina && this.st < 14; }
    speedMul() { return (this.def.spd || 1) * (this.tired() ? 0.8 : 1); }

    /* ---------- pose for sim + render key ---------- */
    gingaKey() { const n = Math.floor(((this.gp % 1) + 1) % 1 * GINGA_N) % GINGA_N; return '~gx' + n; }
    walkKey() { const p = ((this.gait % 1) + 1) % 1; return '~w' + ((this.walkDir || 1) < 0 ? 'b' : 'f') + (Math.round(p * GAIT_N) % GAIT_N); }
    // painted fighters: the two cached frames either side of the exact moment, and how far between them
    loopPair(kind) {
      if (kind === 'w') { const p = ((this.gait % 1) + 1) % 1, x = p * GAIT_N, n = Math.floor(x), d = (this.walkDir || 1) < 0 ? 'b' : 'f'; return ['~w' + d + (n % GAIT_N), '~w' + d + ((n + 1) % GAIT_N), x - n, n / GAIT_N]; }
      const x = ((this.gp % 1) + 1) % 1 * GINGA_N, n = Math.floor(x); return ['~gx' + (n % GINGA_N), '~gx' + ((n + 1) % GINGA_N), x - n, 0];
    }
    pose(classic) {
      let a = 'stance', b = 'stance', k = 0, steps = 4, loop = null;
      const st = this.state, t = this.t, xf = !classic && this.set && this.set.paint;
      const tw = (from, to, dur) => { a = from; b = to; k = Math.min(1, t / dur); };
      switch (st) {
        case 'idle': {
          if (this.def.ginga && !this.tired()) { a = b = this.gingaKey(); if (xf && !this.from) loop = this.loopPair('g'); }
          else if (this.tired()) { const c = (t % 36) / 18; a = 'tired'; b = 'tired2'; k = c < 1 ? c : 2 - c; }
          else { const c = (t % 80) / 40; a = 'stance'; b = 'stance2'; k = c < 1 ? c : 2 - c; }
          if (this.from) { const base = k < 0.5 ? a : b; a = this.from; b = base; k = Math.min(1, t / 6); k = smooth(k); if (t >= 6) this.from = null; }
          break;
        }
        case 'walk': { const wk = this.walkKey(); a = b = wk; if (this.from && t < 5) { a = this.from; k = t / 5; } else { this.from = null; if (xf) loop = this.loopPair('w'); } break; }
        case 'dash':
          if (this.dashDir < 0) { if (t < 3) tw(this.from || 'stance', 'dodge', 3); else if (t < 9) { a = b = 'dodge'; } else { a = 'dodge'; b = 'stance'; k = Math.min(1, (t - 9) / 5); } }
          else { if (t < 3) tw(this.from || 'stance', 'dash', 3); else if (t < 8) { a = b = 'dash'; } else { a = 'dash'; b = 'stance'; k = smooth(Math.min(1, (t - 8) / 5)); } }
          break;
        case 'crouch': tw(this.from || 'stance', 'crouch', 4); break;
        case 'cblock': tw('crouch', 'lblock', 3); break;
        case 'block': tw(this.from && this.from !== 'block' ? this.from : 'stance', 'block', 3); break;
        case 'blockstun': a = b = this.crouchBlock ? 'lblock' : 'block'; break;
        case 'prejump': tw(this.from || 'stance', 'crouch', 3); break;
        case 'air': if (this.vy > 1.2) { a = b = 'jmp1'; } else if (this.vy > -1.2) { tw('jmp1', 'jmp2', 6); } else { a = 'jmp2'; b = 'jmp3'; k = Math.min(1, (-this.vy - 1.2) / 2); } break;
        case 'land': tw('crouch', 'stance', this.landLag > 6 ? 9 : 6); k = smooth(k); break;
        case 'dodge': if (t < 4) tw(this.from || 'stance', 'dodge', 4); else if (t < 11) { a = b = 'dodge'; } else { a = 'dodge'; b = 'stance'; k = smooth(Math.min(1, (t - 11) / 6)); } break;
        case 'hit': {
          const hp = this.hitLow ? 'hitl' : this.hitHigh ? (this.hitHeavy ? 'hith2' : 'hith') : (this.hitHeavy ? 'hitm2' : 'hitm');
          const hold = this.stun * 0.5;
          if (t < hold) { a = b = hp; } else { a = hp; b = 'stance'; k = smooth(Math.min(1, (t - hold) / (this.stun - hold))); }
          break;
        }
        case 'stagger': a = b = 'stagger'; if (t > this.stun - 8) { b = 'stance'; k = smooth((t - (this.stun - 8)) / 8); } break;
        case 'fall':
          if (this.bounced) { a = 'fall2'; b = 'down'; k = Math.max(0, Math.min(1, 1 - this.h / 5)); }
          else if (this.vy > 0.6) { a = b = 'fall'; }
          else { a = 'fall'; b = 'fall2'; k = Math.min(1, (0.6 - this.vy) / 2.4); }
          break;
        case 'down': a = b = 'down'; break;
        case 'roll': if (t > ROLL_T - 4) { a = 'roll'; b = 'kneel'; k = (t - (ROLL_T - 4)) / 4; } else { a = b = 'roll'; } break;
        case 'getup': {
          const d1 = this.fromRoll ? 0 : this.fastUp ? 6 : 10, d2 = this.fastUp ? 8 : 10;
          if (t < d1) tw('down', 'kneel', d1); else { a = 'kneel'; b = 'stance'; k = smooth(Math.min(1, (t - d1) / d2)); }
          break;
        }
        case 'feint': tw('feint', 'stance', 8); break;
        case 'ready': a = b = 'ready'; break;
        case 'bow': if (t < 14) tw('ready', 'bow', 14); else if (t < 34) { a = b = 'bow'; } else { a = 'bow'; b = 'ready'; k = Math.min(1, (t - 34) / 14); } break;
        case 'toStance': tw('ready', 'stance', 10); k = smooth(k); break;
        case 'win': { const c = Math.floor(t / 20) % 2; tw('stance', 'win', 10); if (t > 10) { a = c ? 'win' : 'win2'; b = a; k = 0; } break; }
        case 'lose': tw(this.h > 0 ? 'fall' : 'stance', 'lose', 16); if (this.wasDown) { a = 'down'; b = 'lose'; k = Math.min(1, t / 30); } break;
        case 'attack': {
          const m = this.move; let acc = 0, prev = this.from || 'stance';
          a = b = m.keys[m.keys.length - 1][0];
          for (let i = 0; i < m.keys.length; i++) {
            const key = m.keys[i];
            if (this.mt < acc + key[1]) {
              a = prev; b = key[0]; let x = (this.mt - acc) / key[1];
              const nx = m.keys[i + 1];
              // anticipation: settle into the chamber, then snap into the strike; recovery eases home
              if (key[2] === 's') x = nx && nx[2] === 's' ? 1 - (1 - x) * (1 - x) : x * x;
              else if (key[2] === 'r') x = smooth(x);
              k = x; break;
            }
            acc += key[1]; prev = key[0];
          }
          if (m.air && this.mt >= m.aEnd) { a = b = 'jmp3'; k = 0; }
          break;
        }
      }
      if (a === b) k = 0;
      if (a !== b && (a.charCodeAt(0) === 126 || b.charCodeAt(0) === 126)) steps = 2; // footwork frames blend in two steps (keeps the sprite cache small)
      const pa = this.pz(a), pb = this.pz(b);
      let sim = k <= 0 ? pa : k >= 1 ? pb : S.blend(pa, pb, k);
      let rk, rp, rk2 = null, rp2 = null, rt = 0, sh2 = 0;
      this.gaitQ = null;
      if (classic) { const n = k < 0.5 ? a : b; rk = n; rp = n === a ? pa : pb; }
      else if (loop) { // walk / ginga cycle: cross-fade the neighbouring frames of the cycle
        rk = loop[0]; rp = this.pz(rk); rk2 = loop[1]; rp2 = this.pz(rk2); rt = loop[2]; this.gaitQ = loop[3];
        if (rt < 0.04) { rk2 = null; rt = 0; } else { sim = S.blend(rp, rp2, rt); if (loop[0][1] === 'w') sh2 = this.gaitG.S / GAIT_N; }
      } else if (xf) { // in-between frames are cached in quarters; the exact moment is a cross-fade of the two nearest
        const qs = k * steps, i0 = Math.min(steps, Math.floor(qs + 1e-6)), fr = qs - i0, key = q => q <= 0 ? a : q >= 1 ? b : a + '>' + b + '@' + q;
        const q0 = i0 / steps; rk = key(q0); rp = q0 <= 0 ? pa : q0 >= 1 ? pb : S.blend(pa, pb, q0);
        if (fr > 0.04 && i0 < steps) { const q1 = (i0 + 1) / steps; rk2 = key(q1); rp2 = q1 >= 1 ? pb : S.blend(pa, pb, q1); rt = fr; }
      }
      // a big jump between the two frames (a limb flying) would ghost: the cross-fade then only bridges the middle of the step
      if (rk2) { const d = this.poseGap(rk, rp, rk2, rp2), wdw = d > 6.5 ? 0.02 : Math.max(0.2, Math.min(1, 2.6 / Math.max(0.1, d))); rt = Math.max(0, Math.min(1, (rt - 0.5) / wdw + 0.5)); if (rt <= 0.01) { rk2 = null; rt = 0; } else if (rt >= 0.99) { rk = rk2; rp = rp2; rk2 = null; rt = 0; if (sh2) { this.gaitQ = (this.gaitQ || 0) + 1 / GAIT_N; sh2 = 0; } } }
      else { const q = Math.round(k * steps) / steps; rk = q <= 0 ? a : q >= 1 ? b : a + '>' + b + '@' + q; rp = q <= 0 ? pa : q >= 1 ? pb : S.blend(pa, pb, q); }
      this.curPoseName = k < 0.5 ? a : b;
      return { sim, rk, rp, rk2, rp2, rt, sh2 };
    }
    // how far apart two cached frames are: the largest move of a hand, a foot or the head (cached per pair)
    poseGap(ka, pa, kb, pb) {
      const key = ka + '|' + kb; let d = this.gap && this.gap.get(key);
      if (d !== undefined) return d;
      if (!this.gap || this.gap.size > 600) this.gap = new Map();
      const a = S.skeleton(pa, this.b), b = S.skeleton(pb, this.b), D = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
      d = Math.max(D(a.head, b.head), D(a.na.fi, b.na.fi), D(a.fa.fi, b.fa.fi), D(a.nl.toe, b.nl.toe), D(a.fl.toe, b.fl.toe));
      this.gap.set(key, d); return d;
    }
    /* render-only secondary motion: squash & stretch, hit shake, idle bounce, roll tumble */
    fx() {
      const sq = Math.max(-0.14, Math.min(0.2, this.sq || 0));
      let ox = 0, oy = 0, sy = 1 - sq, sx = 1 + sq * 0.6, rot = 0, py = 0;
      const st = this.state;
      if (this.hitstop > 0 && (st === 'hit' || st === 'blockstun' || st === 'fall' || st === 'stagger')) ox = ((this.hitstop & 1) ? 1 : -1) * Math.min(st === 'blockstun' ? 0.8 : 1.8, 0.5 + this.hitstop * 0.16);
      if (st === 'idle' && this.def.bounce && !this.tired() && !this.from) {
        const ph = ((this.life || 0) % 30) / 30, hop = Math.max(0, Math.sin(ph * Math.PI * 2));
        oy = -hop * this.def.bounce; if (hop < 0.25) { const c = (0.25 - hop) * 0.12; sy *= 1 - c; sx *= 1 + c * 0.6; }
      }
      if (st === 'roll') { rot = -this.face * Math.min(1, this.t / (ROLL_T - 3)) * Math.PI * 2; py = -10; }
      // the gait is drawn from a handful of frames; slide the drawing by the leftover so the planted foot stays nailed to the floor
      if (st === 'walk' && !this.from) { const ph = ((this.gait % 1) + 1) % 1, pq = this.gaitQ != null ? this.gaitQ : Math.round(ph * GAIT_N) / GAIT_N; ox += this.face * this.gaitG.S * (pq - ph); }
      return { ox, oy, sx, sy, rot, py };
    }
    skel(pose) {
      const s = S.skeleton(pose || this.pose(true).sim, this.b);
      const f = this.face, ox = this.x, oy = -this.h;
      const w = q => [ox + q[0] * f, oy + q[1]];
      return {
        head: w(s.head), hip: w(s.hip), sh: w(s.sh),
        nl: { kn: w(s.nl.kn), an: w(s.nl.an), toe: w(s.nl.toe) }, fl: { kn: w(s.fl.kn), an: w(s.fl.an), toe: w(s.fl.toe) },
        na: { el: w(s.na.el), fi: w(s.na.fi) }, fa: { el: w(s.fa.el), fi: w(s.fa.fi) }
      };
    }
    hurt(sk) {
      const b = this.b;
      return [cap(sk.head, sk.head, b.hr + 0.6), cap(sk.hip, sk.sh, b.wH / 2), cap(sk.hip, sk.nl.kn, b.wT / 2), cap(sk.hip, sk.fl.kn, b.wT / 2),
        cap(sk.nl.kn, sk.nl.an, b.wS / 2), cap(sk.fl.kn, sk.fl.an, b.wS / 2)];
    }
    strike(sk) {
      const m = this.move, L = sk[m.limb];
      if (m.limb === 'na' || m.limb === 'fa') {
        const s0 = [L.el[0] + (L.fi[0] - L.el[0]) * 0.55, L.el[1] + (L.fi[1] - L.el[1]) * 0.55];
        return cap(s0, L.fi, this.b.fist + 0.4);
      }
      const s0 = [L.kn[0] + (L.an[0] - L.kn[0]) * 0.45, L.kn[1] + (L.an[1] - L.kn[1]) * 0.45];
      return cap(s0, L.toe, 2.8);
    }

    /* ---------- control ---------- */
    startMove(id, m) {
      const mv = MOVES[id]; if (!mv) return false;
      if (mv.air && !this.air) return false;
      if (!mv.air && this.air) return false;
      this.from = this.curPoseName || 'stance';
      this.state = 'attack'; this.move = mv; this.mt = 0; this.t = 0; this.hitDone = false; this.hitConfirmed = false;
      this.prevTip = null; this.moveSerial++; this.whiffLag = 0;
      if (this.rules.stamina) this.st = Math.max(0, this.st - mv.st);
      this.stats.att++;
      if (m) m.emit('swing', { f: this, move: mv });
      return true;
    }
    resolveButton(btn, dirs) {
      const fwd = this.face > 0 ? dirs.r : dirs.l, back = this.face > 0 ? dirs.l : dirs.r;
      if (this.air) return btn === 'K' ? 'jk' : btn === 'P' ? 'ap' : null;
      if (btn === 'P') return dirs.d ? 'lp' : fwd ? 'gyk' : 'jab';
      if (btn === 'K') return dirs.d ? 'sw' : dirs.u ? 'jumpkick' : fwd ? 'rh' : back ? 'bk' : 'fk';
      return null;
    }
    advanceGait(v, m) {
      const g0 = this.gait; this.gait += v / this.gaitG.S;
      if (Math.abs(v) > 0.2 && Math.floor(this.gait * 2) !== Math.floor(g0 * 2)) m.emit('step', { f: this });
    }
    doAction(act, m, dirs) {
      if (act === 'dashF' || act === 'dashB') { this.dashDir = act === 'dashF' ? 1 : -1; this.state = 'dash'; this.t = 0; this.from = this.curPoseName || 'stance'; this.sq = 0.05; this.sqv = -0.02; m.emit('dash', { f: this, dir: this.dashDir }); return; }
      if (act === 'rise' || act === 'roll') return;
      if (act === 'dodge') { this.from = this.curPoseName || 'stance'; this.state = 'dodge'; this.t = 0; this.vx = -this.face * 3.35; this.walkV = 0; if (this.rules.stamina) this.st = Math.max(0, this.st - 6); m.emit('dodge', { f: this }); return; }
      if (act === 'jumpkick') { this.jump(m, dirs, true); return; }
      this.startMove(act, m);
    }
    jump(m, dirs, kick) {
      this.from = this.curPoseName || 'stance'; this.state = 'prejump'; this.t = 0; this.autoKick = !!kick; this.sqv += 0.03;
      const fwd = this.face > 0 ? dirs.r : dirs.l, back = this.face > 0 ? dirs.l : dirs.r;
      this.jdir = fwd ? 1 : back ? -1 : 0;
      if (this.rules.stamina) this.st = Math.max(0, this.st - 6);
    }

    step(inp, m, opp) {
      if (this.flash > 0) this.flash--;
      if (this.hitstop > 0) { this.hitstop--; return; }
      this.t++; this.life = (this.life || 0) + 1; if (this.blockAge < 99) this.blockAge++;
      this.sqv += -0.3 * this.sq - 0.34 * this.sqv; this.sq += this.sqv; if (Math.abs(this.sq) < 0.002 && Math.abs(this.sqv) < 0.002) this.sq = this.sqv = 0;
      if (this.state === 'idle') this.gp += 1 / GINGA_T;
      if (this.counterWin > 0) this.counterWin--;
      if (this.feintWin > 0) this.feintWin--;
      const spd = this.speedMul();
      const dirs = inp || { l: 0, r: 0, u: 0, d: 0 };
      const ax = inp && typeof inp.ax === 'number' ? inp.ax : ((dirs.r ? 1 : 0) - (dirs.l ? 1 : 0));
      const ay = inp && typeof inp.ay === 'number' ? inp.ay : ((dirs.d ? 1 : 0) - (dirs.u ? 1 : 0));
      const local = Math.max(-1, Math.min(1, ax * this.face)); // +1 = toward the opponent
      const crouchHold = ay > 0.68;
      // direction memory: a stick that arrives a few frames early or late still counts
      this.dirHist = this.dirHist || [];
      this.dirHist.push({ l: ax < -0.26 ? 1 : 0, r: ax > 0.26 ? 1 : 0, u: dirs.u || ay < -0.74 ? 1 : 0, d: dirs.d || ay > 0.46 ? 1 : 0 });
      if (this.dirHist.length > 10) this.dirHist.shift();
      const remembered = btn => {
        const hist = this.dirHist;
        for (let i = hist.length - 1; i >= 0; i--) {
          const d = hist[i], f = this.face > 0 ? d.r : d.l, b = this.face > 0 ? d.l : d.r;
          if (btn === 'P' && (d.d || f)) return d;
          if (btn === 'K' && (d.d || d.u || f || b)) return d;
        }
        return hist[hist.length - 1] || { l: 0, r: 0, u: 0, d: 0 };
      };
      // double-tap the rim (or a key) to dash. Only a real player — the AI must not dash off its own footwork.
      if (inp && typeof inp.ax === 'number') {
        let zone = this._zone || 0;
        if (!zone) { if (local > 0.78) zone = 1; else if (local < -0.78) zone = -1; }
        else if (zone > 0 && local < 0.4) zone = 0;
        else if (zone < 0 && local > -0.4) zone = 0;
        if (zone && zone !== this._zone) {
          if (this._tap && this._tap.d === zone && this.life - this._tap.at <= 18 && this.life - this._tap.at >= 3) this.wantDash = zone;
          this._tap = { d: zone, at: this.life };
        }
        this._zone = zone;
        if (this.wantDash && this._tap && this.life - this._tap.at > 14) this.wantDash = 0;
      } else this.wantDash = 0;
      // buffer presses. If the stick is still travelling, wait a few frames for the direction.
      if (inp && !this.script) {
        let b = null;
        if (inp.cmd) b = { cmd: inp.cmd };
        else if (inp.pD) b = { a: 'dodge' };
        else if (inp.pP) b = { btn: 'P' };
        else if (inp.pK) b = { btn: 'K' };
        if (b) {
          b.age = 0; b.dirs = remembered(b.btn || 'D');
          const mag = Math.hypot(ax, ay), digital = dirs.l || dirs.r || dirs.u || dirs.d;
          b.wait = (!b.cmd && !b.a && mag > 0.14 && mag < 0.52 && !digital) ? 5 : 0;
          this.buf = b;
        } else if (this.buf) {
          if (this.buf.wait > 0) {
            this.buf.dirs = remembered(this.buf.btn || 'D');
            const mag = Math.hypot(ax, ay);
            if (dirs.l || dirs.r || dirs.u || dirs.d || mag > 0.52 || mag < 0.12 || --this.buf.wait <= 0) this.buf.wait = 0;
          }
          if (++this.buf.age > 12) this.buf = null;
        }
      }
      const tryAct = () => {
        const bb = this.buf;
        if (!bb || bb.wait > 0) return false;
        const id = bb.a || bb.cmd || this.resolveButton(bb.btn, bb.dirs);
        if (!id || id === 'block') return false;
        this.buf = null; this.doAction(id, m, bb.dirs); return true;
      };
      this._cancel = tryAct;
      // stamina regen
      if (this.rules.stamina) {
        const rg = this.state === 'idle' ? 0.24 : this.state === 'walk' || this.state === 'dash' ? 0.12 : this.state === 'crouch' ? 0.3 : (this.state === 'down' || this.state === 'getup' || this.state === 'roll') ? 0.35 : this.state === 'block' ? 0.18 : 0;
        this.st = Math.min(this.stMax, this.st + rg * (this.def.rec || 1));
      }
      if (this.script) { this.runScript(m); PH.integrate(this); return; }

      const wsBase = (this.def.walk || 1) * (this.tired() ? 0.78 : 1);
      const slide = scale => {
        const curve = v => { const dz = 0.12; if (v < dz) return 0; const t = (v - dz) / (1 - dz); return t < 0.55 ? t * 0.55 : 0.30 + (t - 0.55) / 0.45 * 0.70; };
        let target = (curve(Math.max(0, local)) * 1.18 - curve(Math.max(0, -local)) * 0.98) * wsBase * (scale || 1);
        if (opp && target > 0) {
          const gap = Math.abs(opp.x - this.x) - (this.hw + opp.hw);
          if (gap < 11) target *= Math.max(0.18, gap / 11);
        }
        const cur = this.walkV || 0, rate = Math.abs(target) >= Math.abs(cur) ? 0.42 : 0.55;
        let nv = cur + Math.max(-rate, Math.min(rate, target - cur));
        if (Math.abs(nv) < 0.03 && Math.abs(target) < 0.03) nv = 0;
        this.walkV = nv; this.x += this.face * nv;
        const adv = 0.22 + Math.abs(nv) * 0.72;
        this.walkPhase = (this.walkPhase || 0) + adv;
        this.advanceGait(nv, m);
        this.walkDir = nv >= 0 ? 1 : -1;
        return nv;
      };

      switch (this.state) {
        case 'attack': {
          const mv = this.move;
          // feint: cancel during startup with block/dodge
          if (!mv.air && this.mt < mv.aStart - 1 && inp && (inp.pB || inp.pD) && this.mt > 1) {
            this.state = 'feint'; this.t = 0; this.from = this.curPoseName; this.stats.feints++; this.feintWin = 45; this.buf = null;
            if (this.rules.stamina) this.st = Math.max(0, this.st - 2);
            m.emit('feint', { f: this }); break;
          }
          // combo chain on hit confirm
          if (this.hitConfirmed && this.buf && !this.buf.wait && this.mt >= mv.aStart && this.mt < mv.aEnd + 12 && mv.chain) {
            const id = this.buf.cmd || this.resolveButton(this.buf.btn, this.buf.dirs);
            if (id && mv.chain.includes(id)) { this.buf = null; this.combo++; this.startMove(id, m); m.emit('chain', { f: this, n: this.combo + 1 }); break; }
          }
          const prevMt = this.mt;
          this.mt += spd;
          if (mv.adv && prevMt < mv.aStart) this.x += this.face * mv.adv / mv.aStart * Math.min(spd, mv.aStart - prevMt);
          if (!mv.air && !this.hitDone && prevMt < mv.aEnd && this.mt >= mv.aEnd) this.whiffLag = 7; // whiffed: extra recovery
          if (mv.air) {
            if (!this.air) { this.state = 'land'; this.t = 0; this.landLag = 8; m.emit('land', { f: this }); }
          } else if (this.mt >= mv.total + (this.whiffLag || 0)) {
            this.whiffLag = 0;
            this.state = mv.end === 'crouch' && crouchHold ? 'crouch' : 'idle'; this.t = 0; this.from = mv.end || 'stance'; this.move = null; this.combo = 0;
            if (this.state === 'crouch') this.from = 'crouch';
          }
          break;
        }
        case 'prejump':
          if (this.t >= 4) {
            this.state = 'air'; this.t = 0; this.air = true; this.vy = PH.JUMP_V; this.h = 0.1;
            this.vx = this.jdir * 1.85 * this.face; m.emit('jump', { f: this }); this.sq = -0.06; this.sqv = -0.05;
          }
          break;
        case 'air':
          if (this.autoKick && this.vy < 1.6) { this.autoKick = false; this.startMove('jk', m); break; }
          if (this.buf && !this.buf.wait && (this.buf.btn || this.buf.cmd)) {
            let id = this.buf.cmd || this.resolveButton(this.buf.btn, this.buf.dirs);
            if (id === 'rh' || id === 'fk' || id === 'bk' || id === 'sw') id = 'jk';
            if (id === 'jab' || id === 'gyk' || id === 'lp') id = 'ap';
            if (id === 'jk' || id === 'ap') { this.buf = null; this.startMove(id, m); }
          }
          break;
        case 'land': if (this.t >= (this.landLag || 5)) { this.state = 'idle'; this.t = 0; this.from = this.curPoseName || 'crouch'; this.landLag = 5; } break;
        case 'dash': {
          const burst = (this.t < 7 ? 3.15 : 1.4) * Math.min(1.12, wsBase);
          this.walkV = this.dashDir * burst; this.x += this.face * this.walkV;
          this.walkPhase = (this.walkPhase || 0) + 1.2; this.walkDir = this.dashDir;
          if (this.t > 3 && tryAct()) break;
          if (this.t > 3 && inp && (inp.B || inp.cmd === 'block')) { this.state = crouchHold ? 'cblock' : 'block'; this.t = 0; this.blockAge = 0; this.walkV *= 0.25; break; }
          if (this.t >= 12) { this.state = 'idle'; this.t = 0; this.from = this.curPoseName || 'stance'; this.walkV *= 0.3; if (this.dashDir > 0) this.sqv += 0.03; }
          break;
        }
        case 'dodge':
          if (this.t > 8 && this._cancel && this._cancel()) break;
          if (this.t >= 16) { this.state = 'idle'; this.t = 0; this.from = 'stance'; }
          break;
        case 'feint': if (this.t >= 7) { this.state = 'idle'; this.t = 0; this.from = 'feint'; } break;
        case 'hit': if (this.t >= this.stun) { this.state = 'idle'; this.t = 0; this.from = this.curPoseName || 'stance'; } break;
        case 'blockstun': if (this.t >= this.stun) { this.state = this.crouchBlock ? 'cblock' : 'block'; this.t = 3; } break;
        case 'stagger': if (this.t >= this.stun) { this.state = 'idle'; this.t = 0; this.from = 'stagger'; } break;
        case 'fall': if (!this.air && this.t > 4) { this.state = 'down'; this.t = 0; this.wake = null; m.emit('thud', { f: this, settle: this.bounced ? 1 : 0 }); this.sq = 0.06; this.sqv = 0.04; } break;
        case 'down': {
          // wake-up: tap any button to spring up sooner, hold back + button to roll away
          if (!this.stayDown && !this.wake && this.t >= 2 && inp && (inp.pP || inp.pK || inp.pB || inp.pD || inp.cmd === 'rise' || inp.cmd === 'roll')) {
            this.wake = inp.cmd === 'roll' || local < -0.3 ? 'roll' : 'rise'; this.buf = null;
          }
          const need = this.wake === 'roll' ? 7 : this.wake === 'rise' ? 14 : 34;
          if (this.t >= need && !this.stayDown) {
            if (this.wake === 'roll') { this.state = 'roll'; this.t = 0; m.emit('roll', { f: this }); }
            else { this.state = 'getup'; this.t = 0; this.fastUp = this.wake === 'rise'; this.fromRoll = false; }
            this.wake = null;
          }
          break;
        }
        case 'roll':
          this.x -= this.face * (this.t < ROLL_T - 4 ? 2.05 : 0.5);
          if (this.t >= ROLL_T) { this.state = 'getup'; this.t = 0; this.fromRoll = true; this.fastUp = true; this.buf = null; }
          break;
        case 'getup': {
          const dur = (this.fromRoll ? 0 : this.fastUp ? 6 : 10) + (this.fastUp ? 8 : 10);
          if (this.t >= dur) { this.state = 'idle'; this.t = 0; this.from = 'stance'; this.fastUp = this.fromRoll = false; }
          break;
        }
      }
      // free actions: walk speed follows the stick, block can creep, dash on a double tap
      if (this.free() && m.canAct) {
        let acted = tryAct();
        if (!acted && this.wantDash) {
          this.dashDir = this.wantDash > 0 ? 1 : -1; this.wantDash = 0;
          this.state = 'dash'; this.t = 0; this.from = this.curPoseName || 'stance'; this.sq = 0.05; this.sqv = -0.02;
          m.emit('dash', { f: this, dir: this.dashDir });
          acted = true;
        }
        if (!acted) {
          const wantBlock = inp && (inp.B || inp.cmd === 'block');
          const prev = this.state;
          if (wantBlock) {
            const ns = crouchHold ? 'cblock' : 'block';
            if (prev !== 'block' && prev !== 'cblock') { this.blockAge = 0; this.from = this.curPoseName || 'stance'; }
            if (prev !== ns) { this.state = ns; this.t = 0; }
            if (!crouchHold) slide(0.62); else this.walkV *= 0.4;
          } else if ((dirs.u || ay < -0.74) && !this.air) { this.walkV = 0; this.jump(m, dirs, false); }
          else if (crouchHold) {
            if (prev !== 'crouch') { this.from = this.curPoseName; this.state = 'crouch'; this.t = 0; }
            this.walkV *= 0.45;
          } else {
            const nv = slide(1);
            if (Math.abs(nv) > 0.08) { if (prev !== 'walk') { this.from = this.curPoseName || 'stance'; this.state = 'walk'; this.t = 0; } }
            else if (prev !== 'idle') {
              this.from = prev === 'crouch' ? 'crouch' : prev === 'block' ? 'block' : prev === 'cblock' ? 'lblock' : this.curPoseName;
              if (prev === 'land') this.from = 'crouch';
              this.state = 'idle'; this.t = 0;
            }
          }
        }
      } else if (this.state !== 'dash') this.walkV = (this.walkV || 0) * 0.4;
      if (this.air && (this.state === 'air' || (this.state === 'attack' && this.move && this.move.air))) {
        this.vx += local * 0.07;
        const cap = 2.15, along = this.vx * this.face;
        if (along > cap) this.vx = this.face * cap; else if (along < -cap) this.vx = -this.face * cap;
      }
      const vyIn = this.vy - PH.G;
      const ev = PH.integrate(this);
      if (ev === 'land' && this.state === 'air') { this.state = 'land'; this.t = 0; this.landLag = 5; m.emit('land', { f: this }); this.sq = 0.1; this.sqv = 0.03; }
      if (ev === 'land' && this.state === 'attack' && this.move.air) { this.state = 'land'; this.t = 0; this.landLag = this.hitConfirmed ? 6 : 11; m.emit('land', { f: this }); this.sq = 0.12; this.sqv = 0.03; }
      if (ev === 'land' && this.state === 'fall' && !this.bounced && vyIn < -2) { // the body bounces once off the floor
        this.bounced = true; this.air = true; this.h = 0.1; this.vy = Math.min(1.7, -vyIn * 0.34); this.vx *= 0.55;
        this.sq = 0.16; this.sqv = 0; m.emit('thud', { f: this });
      }
      if (this.face !== 0 && this.free() && opp) this.face = opp.x >= this.x ? 1 : -1;
    }
    runScript(m) {
      const s = this.script;
      if (s.type === 'walkto') {
        const d = s.x - this.x;
        if (Math.abs(d) < 1.2) { this.x = s.x; this.script = null; this.state = s.then || 'ready'; this.t = 0; }
        else { this.state = 'walk'; this.walkDir = Math.sign(d) === this.face ? 1 : -1; this.x += Math.sign(d) * 1.2; this.walkPhase = (this.walkPhase || 0) + 0.85; this.advanceGait(Math.sign(d) * this.face * 1.2, m); }
      } else if (s.type === 'hold') { if (s.state && this.state !== s.state) { this.state = s.state; this.t = 0; } }
    }

    /* ---------- receiving ---------- */
    takeHit(att, mv, m, info) {
      const r = this.rules;
      this.hitstop = info.hitstop; att.hitstop = info.hitstop;
      this.flash = 6;
      let dmg = mv.dmg * (att.def.pow || 1) * (info.counter ? 1.4 : 1) * (att.tired() ? 0.8 : 1) * (1 + Math.min(att.combo, 4) * -0.1);
      dmg = Math.max(2, Math.round(dmg * (r.dmgMul || 1) / (this.def.def || 1)));
      if (r.health) this.hp = Math.max(0, this.hp - dmg);
      this.stats.taken++;
      const ko = r.health && this.hp <= 0;
      const pushDir = att.face;
      const kd = ko || (mv.kd && (r.health ? true : mv.id === 'sw'));
      this.move = null; this.buf = null; this.combo = 0;
      this.hitLow = mv.h === 'low'; this.hitHeavy = !!info.heavy; this.bounced = false; this.wake = null;
      if (kd) {
        this.state = 'fall'; this.t = 0; this.air = true; this.vy = mv.id === 'sw' ? 1.6 : 2.4; this.h = Math.max(this.h, 1);
        this.vx = pushDir * (mv.id === 'sw' ? 0.6 : 1.6); this.stayDown = ko || m.rules.stopOnPoint;
        if (ko) this.stats.ko++;
      } else {
        this.state = 'hit'; this.t = 0; this.stun = mv.hs + (info.counter ? 6 : 0); this.hitHigh = mv.h === 'high';
        this.from = this.curPoseName; this.sq = info.heavy ? 0.07 : 0.035; this.sqv = 0;
        if (this.air) { this.state = 'fall'; this.vy = 1.5; this.vx = pushDir * 1.2; this.stayDown = m.rules.stopOnPoint; }
        else {
          this.vx = pushDir * mv.push * 0.32;
          if (this.atWall && Math.sign(this.atWall) === pushDir) att.vx = -pushDir * mv.push * 0.3;
        }
      }
      return { dmg, ko, kd };
    }
  }

  /* ---------------- hit resolution between two fighters ---------------- */
  function resolve(a, d, m) {
    if (a.state !== 'attack' || a.hitDone || a.hitstop > 0) return null;
    const mv = a.move;
    if (a.mt < mv.aStart || a.mt >= mv.aEnd + (mv.air ? 99 : 0)) { a.prevTip = null; return null; }
    if (mv.air && !a.air) return null;
    const ska = a.skel(a.pose(true).sim);
    const st = a.strike(ska);
    const tip = st.b;
    // defender invulnerability
    if (d.state === 'down' || d.state === 'getup' || d.state === 'roll' || (d.state === 'fall' && d.stayDown)) { a.prevTip = tip; return null; }
    const skd = d.skel(d.pose(true).sim);
    const hurt = d.hurt(skd);
    let hit = false;
    for (const c of hurt) {
      if (PH.segDist(st.a, st.b, c.a, c.b) < st.r + c.r) { hit = true; break; }
      if (a.prevTip && PH.segDist(a.prevTip, tip, c.a, c.b) < st.r + c.r) { hit = true; break; }
    }
    a.prevTip = tip;
    if (!hit) return null;
    const contact = [tip[0], tip[1]];
    // dodge invulnerability vs high/mid
    if (d.state === 'dodge' && d.t >= 2 && d.t <= 13 && mv.h !== 'low') {
      if (!a.dodgeNoted) { a.dodgeNoted = a.moveSerial; d.stats.dodges++; m.emit('dodged', { f: d, att: a }); }
      return null;
    }
    a.hitDone = true;
    // blocking
    const blocking = d.state === 'block' || d.state === 'cblock' || d.state === 'blockstun';
    const crouchB = d.state === 'cblock' || (d.state === 'blockstun' && d.crouchBlock);
    const covers = blocking && (mv.h === 'low' ? crouchB : true);
    if (covers) {
      const parry = d.blockAge <= 5 && d.state !== 'blockstun';
      a.hitstop = d.hitstop = parry ? 10 : 5;
      if (parry) {
        a.state = 'stagger'; a.t = 0; a.stun = 26; a.move = null; a.buf = null; a.air = a.h > 0; a.vx = -a.face * 1.4;
        if (a.air) { a.state = 'fall'; a.vy = 1; a.stayDown = false; }
        d.state = d.crouchBlock ? 'cblock' : 'block'; d.counterWin = 40; d.stats.parries++;
        m.emit('parry', { f: d, att: a, x: contact[0], y: contact[1] });
      } else {
        d.state = 'blockstun'; d.t = 0; d.stun = mv.bs; d.crouchBlock = crouchB; d.sq = 0.03; d.sqv = 0;
        d.vx = a.face * mv.push * 0.13;
        if (d.atWall && Math.sign(d.atWall) === a.face) a.vx = -a.face * mv.push * 0.25;
        if (d.rules.health) d.hp = Math.max(1, d.hp - Math.round(mv.dmg * 0.1));
        if (d.rules.stamina) { d.st = Math.max(0, d.st - mv.dmg * 0.9); if (d.st <= 0) { d.state = 'stagger'; d.stun = 34; d.t = 0; m.emit('guardbreak', { f: d }); } }
        d.stats.blocked++;
        m.emit('block', { f: d, att: a, move: mv, x: contact[0], y: contact[1] });
      }
      return null;
    }
    // clean hit
    const counter = (d.state === 'attack' && d.mt < d.move.aStart) || a.counterWin > 0 || d.state === 'stagger';
    const feintHit = a.feintWin > 0;
    const heavy = mv.pts >= 1 || counter;
    const res = d.takeHit(a, mv, m, { counter, heavy, hitstop: heavy ? 9 : 6 });
    a.hitConfirmed = true; a.stats.hits++;
    a.combo++; if (a.combo > a.stats.maxCombo) a.stats.maxCombo = a.combo;
    if (counter) a.stats.counters++;
    if (feintHit) { a.stats.feintHits++; a.feintWin = 0; }
    if (mv.id === 'sw') a.stats.sweeps++;
    a.counterWin = 0;
    const ev = { att: a, def: d, move: mv, counter, feint: feintHit, heavy, x: contact[0], y: contact[1], dmg: res.dmg, ko: res.ko, kd: res.kd, combo: a.combo, high: mv.h === 'high' };
    m.emit('hit', ev);
    return ev;
  }

  K.Combat = { MOVES, MOVE_LIST, Fighter, resolve };
})(window.K88 = window.K88 || {});
