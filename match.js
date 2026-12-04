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
    setupBonus() {
      this.bonus = { spawned: 0, total: 18, broken: 0, missed: 0, next: 50 };
      this.state = 'ready'; this.st = 0; this.f[0].state = 'idle';
    }
    stepBonus(inputs) {
      const f = this.f[0], B = this.bonus;
      f.step(this.canAct ? this.input(0, inputs) : null, this, null);
      f.face = 1;
      if (f.x < -150) f.x = -150; if (f.x > 150) f.x = 150;
      if (this.state !== 'fight') return;
      if (B.spawned < B.total && --B.next <= 0) {
        const side = this.rand() < 0.5 ? -1 : 1, lane = Math.floor(this.rand() * 3);
        const y = [-52, -34, -10][lane];
        this.pots.push({ x: side * 220, y, vx: -side * (1.5 + B.spawned * 0.045), lane, alive: true, rot: 0 });
        B.spawned++; B.next = Math.max(34, 78 - B.spawned * 2.4) + Math.floor(this.rand() * 18);
        this.emit('potThrow', {});
      }
      const sk = f.skel(f.pose(true).sim), hurt = f.hurt(sk);
      const st = f.state === 'attack' && f.mt >= f.move.aStart && f.mt < f.move.aEnd ? f.strike(sk) : null;
      for (const p of this.pots) {
        if (!p.alive) continue;
        p.x += p.vx; p.rot += 0.2;
        // face the nearest pot
        if (f.free()) f.face = p.x > f.x ? 1 : -1;
        if (st && PH.segDist(st.a, st.b, [p.x, p.y], [p.x, p.y]) < st.r + 5) { p.alive = false; B.broken++; f.hitstop = 4; this.emit('potBreak', { x: p.x, y: p.y, lane: p.lane }); continue; }
        const blocking = f.state === 'block' || f.state === 'cblock' || f.state === 'blockstun';
        if (hurt.some(c => PH.segDist(c.a, c.b, [p.x, p.y], [p.x, p.y]) < c.r + 4.5)) {
          p.alive = false;
          if (blocking) { this.emit('potBlock', { x: p.x, y: p.y }); }
          else { B.missed++; f.state = 'hit'; f.t = 0; f.stun = 18; f.hitHigh = p.lane === 0; this.emit('potHit', { x: p.x, y: p.y }); }
          continue;
        }
        if (Math.abs(p.x) > 240) { p.alive = false; }
      }
      // pots passing harmlessly (dodged/ducked) — face handling for multiple pots
      this.pots = this.pots.filter(p => p.alive);
      if (B.spawned >= B.total && !this.pots.length && this.state === 'fight') {
        this.state = 'done'; this.canAct = false;
        f.state = 'win'; f.t = 0;
        this.result = { bonus: true, broken: B.broken, total: B.total };
        setTimeout(() => this.emit('end', this.result), 0);
      }
    }
  }

  K.Match = Match; K.RULES = RULES; K.rng = rng;
})(window.K88 = window.K88 || {});
