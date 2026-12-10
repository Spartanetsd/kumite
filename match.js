/* KUMITE '88 — match.js : bout rules (sport points / kumite health & stamina / free / bonus), flow, judges */
'use strict';
(function (K) {
  const C = K.Combat, PH = K.Physics;

  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

  const RULES = {
    sport: { health: false, stamina: false, stopOnPoint: true, timer: 30, toWin: 2 },
    kumite: { health: true, stamina: true, stopOnPoint: false, timer: 90, dmgMul: 0.8 },
    free: { health: false, stamina: false, stopOnPoint: false, timer: 0 },
    bonus: { health: false, stamina: false, stopOnPoint: false, timer: 0 }
  };

  class Match {
    constructor(o) {
      this.o = o; this.kind = o.rules;
      this.rules = Object.assign({}, RULES[o.rules], o.ruleOverride || {});
      this.rand = rng(o.seed || (Date.now() & 0xffffff));
      this.listeners = [];
      this.classic = !!o.classic;
      this.f = [];
      const mk = (pd, i) => {
        const f = new C.Fighter(pd.def, i, this.rules, this.classic, o.look);
        if (pd.hp !== undefined) f.hp = Math.max(1, Math.round(pd.hp * f.hpMax));
        return f;
      };
      this.f[0] = mk(o.p1, 0);
      if (o.rules !== 'bonus') this.f[1] = mk(o.p2, 1);
      this.ctrl = [null, null];
      this.points = [0, 0]; this.frame = 0; this.time = this.rules.timer; this.tick = 0;
      this.state = 'intro'; this.st = 0; this.canAct = false; this.slow = 0; this.slowAcc = 0;
      this.judge = { ref: 0, w: 0, r: 0, t: 0 }; this.banner = null; this.shake = 0; this.zoom = null;
      this.winner = -1; this.result = null; this.encho = false; this.pots = []; this.bonus = null;
      this.hitsLog = [];
      if (o.rules !== 'bonus') {
        this.f[0].x = -86; this.f[1].x = 86;
        this.f[0].state = 'walk'; this.f[1].state = 'walk';
        this.f[0].script = { type: 'walkto', x: -42, then: 'ready' }; this.f[1].script = { type: 'walkto', x: 42, then: 'ready' };
        if (o.skipIntro) this.skipIntro();
      } else { this.f[0].x = 0; this.f[0].face = 1; this.setupBonus(); }
    }
    on(fn) { this.listeners.push(fn); }
    emit(type, d) { const ev = Object.assign({ type }, d); for (const l of this.listeners) l(ev, this); }
    setCtrl(i, c) { this.ctrl[i] = c; }
    call(word, side) { this.emit('call', { word, side }); this.banner = { word, side, t: 0 }; }

    skipIntro() {
      if (this.state !== 'intro' && this.state !== 'bow') return;
      for (const f of this.f) if (f) { f.script = null; f.x = f.order === 0 ? -42 : 42; f.state = 'idle'; f.t = 0; }
      this.state = 'ready'; this.st = 30; this.call('hajime');
    }
    resetPositions() {
      for (const f of this.f) { const hp = f.hp, st = f.st; f.reset(f.order === 0 ? -42 : 42); f.hp = hp; f.st = this.rules.stamina ? Math.max(st, f.stMax * 0.6) : f.stMax; f.state = 'ready'; }
    }

    step(inputs) {
      this.frame++;
      if (this.banner) { this.banner.t++; if (this.banner.t > (this.banner.word === 'ko' ? 140 : 80)) this.banner = null; }
      if (this.shake > 0) this.shake--;
      if (this.judge.t > 0 && --this.judge.t === 0) { this.judge.ref = 0; this.judge.w = 0; this.judge.r = 0; }
      if (this.zoom) { this.zoom.t++; }
      if (this.slow > 0) { this.slow--; this.slowAcc += this.slowRate || 0.3; if (this.slowAcc < 1) return; this.slowAcc -= 1; }
      this.sf = (this.sf || 0) + 1; // simulated frames (replay clock)
      this.st++;
      const fs = this.f;
      switch (this.state) {
        case 'intro':
          if (fs.every(f => !f || !f.script)) { this.state = 'bow'; this.st = 0; for (const f of fs) if (f) { f.state = 'bow'; f.t = 0; } this.call('rei'); this.judge.ref = 3; this.judge.t = 50; }
          break;
        case 'bow':
          if (this.st >= 50) { for (const f of fs) if (f) { f.state = 'toStance'; f.t = 0; } }
          if (this.st >= 62) { this.state = 'ready'; this.st = 0; for (const f of fs) if (f) { f.state = 'idle'; f.t = 0; f.from = 'stance'; } this.call('hajime'); }
          break;
        case 'reset':
          if (this.st === 30) { this.resetPositions(); }
          if (this.st === 60) { for (const f of fs) { f.state = 'toStance'; f.t = 0; } }
          if (this.st >= 72) { this.state = 'ready'; this.st = 0; for (const f of fs) { f.state = 'idle'; f.t = 0; f.from = 'stance'; } this.call(this.encho ? 'encho' : 'hajime'); }
          break;
        case 'ready':
          if (this.st >= 24) { this.state = 'fight'; this.st = 0; }
          break;
        case 'fight':
          if (this.rules.timer) {
            if (++this.tick >= 60) { this.tick = 0; this.time--; if (this.time <= 0) { this.time = 0; this.timeUp(); } }
          }
          break;
        case 'point':
          if (this.st === 34) { this.call('yame'); }
          if (this.st === 60) {
            const pt = this.pending; this.points[pt.side] += pt.value;
            this.judge.ref = pt.side === 0 ? 1 : 2; if (pt.side === 0) this.judge.w = 1; else this.judge.r = 1; this.judge.t = 70;
            this.call(pt.value >= 1 ? 'ippon' : 'wasaari', pt.side);
            this.emit('point', pt);
          }
          if (this.st === 118) {
            const w = this.points[0] >= this.rules.toWin ? 0 : this.points[1] >= this.rules.toWin ? 1 : -1;
            if (w >= 0 || this.encho) this.finish(w >= 0 ? w : this.pending.side, 'points');
            else { this.state = 'reset'; this.st = 0; }
          }
          break;
        case 'over':
          if (this.st === 40) { const wf = fs[this.winner]; if (wf) { wf.state = 'win'; wf.t = 0; } const lf = fs[1 - this.winner]; if (lf && lf.state !== 'down' && lf.state !== 'fall') { lf.state = 'lose'; lf.t = 0; } else if (lf) { lf.wasDown = true; } }
          if (this.st === 46) { this.call('shobu', this.winner); this.judge.ref = this.winner === 0 ? 1 : 2; this.judge.t = 90; if (this.winner === 0) this.judge.w = 1; else this.judge.r = 1; }
          if (this.st === 150) { this.state = 'done'; this.emit('end', this.result); }
          break;
      }
      this.canAct = this.state === 'fight';
      if (this.kind === 'bonus') { this.stepBonus(inputs); return; }
      // fighters
      const inA = this.canAct ? this.input(0, inputs) : null, inB = this.canAct ? this.input(1, inputs) : null;
      fs[0].step(inA, this, fs[1]); fs[1].step(inB, this, fs[0]);
      PH.separate(fs[0], fs[1]);
      if (this.state === 'fight' || this.state === 'point' || this.state === 'over') {
        const h1 = C.resolve(fs[0], fs[1], this), h2 = C.resolve(fs[1], fs[0], this);
        if (this.state === 'fight') this.afterHits(h1, h2);
      }
      if (this.kind === 'free' && this.o.regen) for (const f of fs) { if (f.hp < f.hpMax) f.hp = Math.min(f.hpMax, f.hp + 0.5); }
    }
    input(i, inputs) {
      const c = this.ctrl[i];
      if (c) return c.input();
      return inputs ? inputs[i] : null;
    }
    afterHits(h1, h2) {
      const hits = [h1, h2].filter(Boolean);
      if (!hits.length) return;
      for (const h of hits) { this.shake = h.heavy ? 8 : 4; this.hitsLog.push(h.att.order); }
      if (this.rules.stopOnPoint) {
        let h = hits[0];
        if (hits.length === 2) { // simultaneous: higher technique scores, equal = aiuchi
          const v = x => (x.counter ? 1 : x.move.pts);
          if (v(h1) === v(h2)) { this.call('aiuchi'); this.state = 'reset'; this.st = 10; return; }
          h = v(h1) > v(h2) ? h1 : h2;
        }
        const value = (h.counter || h.move.pts >= 1) ? 1 : 0.5;
        this.pending = { side: h.att.order, value, move: h.move.id, counter: h.counter };
        const willWin = this.points[h.att.order] + value >= this.rules.toWin || this.encho;
        this.state = 'point'; this.st = 0;
        this.slow = willWin ? 70 : 24; this.slowRate = willWin ? 0.25 : 0.5;
        if (willWin) { this.zoom = { x: h.x, y: h.y, t: 0 }; this.emit('final', { x: h.x, y: h.y }); }
        return;
      }
      if (this.rules.health) {
        const ko = hits.find(h => h.ko);
        if (ko) {
          this.slow = 80; this.slowRate = 0.25; this.zoom = { x: ko.x, y: ko.y, t: 0 };
          this.emit('ko', { winner: ko.att.order, move: ko.move.id, x: ko.x, y: ko.y });
          this.finish(ko.att.order, 'ko');
        }
      }
    }
    timeUp() {
      this.emit('timeup', {});
      this.call('time');
      const fs = this.f;
      if (this.rules.stopOnPoint) {
        if (this.points[0] !== this.points[1]) return this.finish(this.points[0] > this.points[1] ? 0 : 1, 'time');
        if (!this.encho) { // judges decide by activity, or extension
          const a0 = this.activity(0), a1 = this.activity(1);
          if (Math.abs(a0 - a1) >= 3) return this.finish(a0 > a1 ? 0 : 1, 'hantei');
          this.encho = true; this.time = 15; this.state = 'reset'; this.st = 0; return;
        }
        const a0 = this.activity(0), a1 = this.activity(1);
        return this.finish(a0 >= a1 ? 0 : 1, 'hantei');
      }
      if (this.rules.health) {
        const r0 = fs[0].hp / fs[0].hpMax, r1 = fs[1].hp / fs[1].hpMax;
        if (Math.abs(r0 - r1) > 0.005) return this.finish(r0 > r1 ? 0 : 1, 'decision');
        return this.finish(this.activity(0) >= this.activity(1) ? 0 : 1, 'hantei');
      }
    }
    activity(i) { const s = this.f[i].stats; return s.att + s.blocked * 0.5 + s.hits * 3 + s.parries * 2; }
    finish(w, how) {
      if (this.state === 'over' || this.state === 'done') return;
      this.winner = w; this.state = 'over'; this.st = 0; this.canAct = false;
      const fs = this.f;
      this.result = { winner: w, how, points: this.points.slice(), time: this.time,
        hp: fs.map(f => f.hp / f.hpMax), stats: fs.map(f => Object.assign({}, f.stats)),
        perfect: fs[w].stats.taken === 0, fighters: fs.map(f => f.def.id) };
      if (how !== 'ko' && how !== 'points') this.call('hantei');
    }

    /* ---------- BONUS: flying pottery ---------- */
    // jars thrown in from both sides on gentle arcs: each crosses its lane (head / body / shins) an arm's length in front of the fighter
    setupBonus() {
      const n = 18, kinds = new Array(n).fill('tsubo'), R = this.rand;
      const put = (k, lo, hi) => { for (let g = 0; g < 60; g++) { const i = lo + Math.floor(R() * (hi - lo + 1)); if (kinds[i] === 'tsubo' && kinds[i - 1] !== 'kin' && kinds[i + 1] !== 'kin') { kinds[i] = k; return; } } };
      put('kin', 5, 8); put('kin', 12, 16);
      for (let i = 0; i < 3; i++) put('kame', 3, 17);
      for (let i = 0; i < 4; i++) put('tokkuri', 2, 17);
      this.bonus = { spawned: 0, total: n, broken: 0, missed: 0, smashed: 0, next: 60, streak: 0, best: 0, score: 0, kinds, res: new Array(n).fill(0), lastSide: 0, pair: false };
      this.state = 'ready'; this.st = 0; this.f[0].state = 'idle';
    }
    // which way to stand: where the stick points; with the stick at rest, toward the jar that arrives first
    bonusFace(f, inp) {
      let ax = 0;
      if (inp) { ax = typeof inp.ax === 'number' && inp.ax !== 0 ? inp.ax : (inp.r ? 1 : 0) - (inp.l ? 1 : 0); }
      if (Math.abs(ax) > 0.35) return ax > 0 ? 1 : -1;
      let best = null, bt = 1e9;
      for (const p of this.pots) {
        if (!p.alive) continue;
        const dx = f.x - p.x; if (dx * p.vx <= 0) continue; // already past, flying away
        const tt = Math.abs(dx) / Math.max(0.3, Math.abs(p.vx)); if (tt < bt) { bt = tt; best = p; }
      }
      return best ? (best.x >= f.x ? 1 : -1) : f.face;
    }
    potEnd(p, res, o) {
      const B = this.bonus, f = this.f[0]; p.alive = false; B.res[p.id] = res;
      const ev = { x: p.x, y: p.y, lane: p.lane, kind: p.kind, vx: p.vx, vy: p.vy, rot: p.rot, r: p.r, id: p.id };
      if (res === 1) {
        B.broken++; B.streak++; B.best = Math.max(B.best, B.streak); f.hitDone = true; f.hitConfirmed = true; // a clean break: no whiff lag, and the next strike may chain
        const pts = p.pts + 100 * Math.min(B.streak - 1, 5); B.score += pts;
        f.hitstop = p.kind === 'kame' || p.kind === 'kin' ? 6 : 4; this.shake = p.kind === 'kame' ? 5 : 3;
        const last = B.spawned >= B.total && !this.pots.some(q => q.alive);
        if (last) { this.slow = 56; this.slowRate = 0.28; this.zoom = { x: p.x, y: p.y, t: 0 }; }
        else if (p.kind === 'kin') { this.slow = 22; this.slowRate = 0.45; }
        this.emit('potBreak', Object.assign(ev, { pts, streak: B.streak, dir: o.dir || f.face, last }));
      } else {
        B.streak = 0;
        if (res === 2) { B.missed++; this.emit('potHit', Object.assign(ev, { dir: o.dir })); }
        else { B.smashed++; if (!o.quiet) this.emit(o.how === 'block' ? 'potBlock' : 'potSmash', ev); }
      }
    }
    stepBonus(inputs) {
      const f = this.f[0], B = this.bonus;
      const inp = this.canAct ? this.input(0, inputs) : null;
      if (f.free() && (this.state === 'fight' || this.state === 'ready')) f.face = this.bonusFace(f, inp);
      f.step(inp, this, null);
      if (f.x < -150) f.x = -150; if (f.x > 150) f.x = 150;
      if (this.state === 'finale') {
        if (this.st === 30 && B.broken === B.total) this.call('perfect');
        if (this.st >= 30 && f.state !== 'win' && f.free() && !f.air) { f.state = 'win'; f.t = 0; }
        if (this.st >= 150) { this.state = 'done'; this.result = { bonus: true, broken: B.broken, total: B.total, best: B.best, score: B.score }; setTimeout(() => this.emit('end', this.result), 0); }
        return;
      }
      if (this.state !== 'fight') return;
      if (B.spawned < B.total && --B.next <= 0) {
        const i = B.spawned, kind = B.kinds[i], K0 = POT[kind];
        const side = B.pair && B.lastSide ? -B.lastSide : (this.rand() < 0.5 ? -1 : 1); B.pair = false;
        const lane = Math.floor(this.rand() * 3), ly = lane === 0 ? -52 : lane === 1 ? -34 : -Math.max(10, K0.r * 1.05 + 3);
        // it crosses its lane height where a strike meets it; the low ones skim, flatter, so they do not hit the floor first
        const spd = (1.5 + i * 0.045) * K0.v, x0 = side * 228, T = Math.abs(x0 - (f.x + side * 30)) / spd, g = lane === 2 ? 0.0045 : 0.009, y0 = lane === 2 ? ly - 2 - this.rand() * 2 : ly - 6 + this.rand() * 4;
        this.pots.push({ id: i, kind, r: K0.r, pts: K0.pts, x: x0, y: y0, vx: -side * spd, vy: (ly - y0 - 0.5 * g * T * T) / T, g, lane, alive: true,
          rot: this.rand() * 6.28, spin: (this.rand() < 0.5 ? -1 : 1) * K0.spin * (0.8 + this.rand() * 0.4) });
        B.spawned++; B.lastSide = side;
        B.next = Math.max(38, 80 - B.spawned * 2.3) + Math.floor(this.rand() * 16);
        if (B.spawned >= 8 && B.spawned < B.total && this.rand() < 0.3) { B.pair = true; B.next = 40 + Math.floor(this.rand() * 9); } // the next one from the other side, close behind
        this.emit('potThrow', { side, kind, lane });
      }
      const sk = f.skel(f.pose(true).sim), hurt = f.hurt(sk);
      const st = f.state === 'attack' && f.mt >= f.move.aStart && f.mt < f.move.aEnd ? f.strike(sk) : null;
      const blocking = f.state === 'block' || f.state === 'cblock' || f.state === 'blockstun';
      for (const p of this.pots) {
        if (!p.alive) continue;
        p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.spin;
        if (st && PH.segDist(st.a, st.b, [p.x, p.y], [p.x, p.y]) < st.r + p.r * 0.85) { this.potEnd(p, 1, { dir: f.face }); continue; }
        if (hurt.some(c => PH.segDist(c.a, c.b, [p.x, p.y], [p.x, p.y]) < c.r + p.r * 0.7)) {
          if (blocking) this.potEnd(p, 3, { how: 'block' });
          else {
            const dir = p.vx > 0 ? 1 : -1; this.potEnd(p, 2, { dir });
            if (!f.air) { f.state = 'hit'; f.t = 0; f.stun = 18; f.hitHigh = p.lane === 0; f.hitLow = p.lane === 2; f.move = null; f.buf = null; f.from = f.curPoseName; f.flash = 6; f.sq = 0.05; f.sqv = 0; f.vx = dir * 0.9; }
          }
          continue;
        }
        if (p.y + p.r * 1.05 >= 0) { this.potEnd(p, 3, { how: 'floor' }); continue; } // missed: it smashes on the floor
        if (Math.abs(p.x) > 300) this.potEnd(p, 3, { quiet: true });
      }
      this.pots = this.pots.filter(p => p.alive);
      if (B.spawned >= B.total && !this.pots.length) { this.state = 'finale'; this.st = 0; this.canAct = false; }
    }
  }
  // the vessels: size (world units), score, speed and spin
  const POT = { tsubo: { r: 6.9, pts: 300, v: 1, spin: 0.07 }, tokkuri: { r: 5.5, pts: 300, v: 1.06, spin: 0.12 }, kame: { r: 8.6, pts: 500, v: 0.86, spin: 0.035 }, kin: { r: 6.2, pts: 1000, v: 1.12, spin: 0.09 } }; // r: as drawn (pottery.js)

  K.Match = Match; K.RULES = RULES; K.rng = rng; K.POT = POT;
})(window.K88 = window.K88 || {});
