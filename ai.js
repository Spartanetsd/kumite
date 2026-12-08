/* KUMITE '88 — ai.js
   Opponent brain. Sees the opponent only through a delayed perception buffer (human-like reaction),
   acts through the same inputs as a player, models the player's habits and adapts, and makes mistakes. */
'use strict';
(function (K) {
  const MV = () => K.Combat.MOVES;
  // difficulty rows: student, fighter, master, sensei, legend
  const LV = [
    { react: 27, think: 14, block: 0.22, err: 0.36, adapt: 0.15, punish: 0.18, combo: 0.1, aggr: 0.7, noise: 10 },
    { react: 21, think: 11, block: 0.42, err: 0.22, adapt: 0.35, punish: 0.38, combo: 0.3, aggr: 0.85, noise: 7 },
    { react: 17, think: 9, block: 0.58, err: 0.13, adapt: 0.55, punish: 0.58, combo: 0.5, aggr: 1, noise: 5 },
    { react: 14, think: 7, block: 0.7, err: 0.07, adapt: 0.75, punish: 0.74, combo: 0.7, aggr: 1.08, noise: 3 },
    { react: 12, think: 5, block: 0.8, err: 0.035, adapt: 0.95, punish: 0.86, combo: 0.85, aggr: 1.15, noise: 2 }
  ];
  function level(l) {
    l = Math.max(0, Math.min(4, l)); const i = Math.floor(l), f = l - i, a = LV[i], b = LV[Math.min(4, i + 1)], o = {};
    for (const k in a) o[k] = a[k] + (b[k] - a[k]) * f; return o;
  }
  const HEIGHT = { jab: 'high', gyk: 'mid', lp: 'low', fk: 'mid', rh: 'high', bk: 'mid', sw: 'low', jk: 'high', ap: 'high' };

  /* empirical reach of each move for a pair of fighters (centre-to-centre distance) */
  function measureRanges(me, opp) {
    const C = K.Combat, PH = K.Physics, out = {};
    const save = { x: me.x, ox: opp.x, st: me.state, ost: opp.state, mv: me.move, mt: me.mt, f: me.face, of: opp.face, h: me.h, oh: opp.h, air: me.air };
    opp.state = 'idle'; opp.t = 0; opp.face = -1; me.face = 1; me.h = 0; opp.h = 0; me.x = 0;
    const os = opp.hurt(opp.skel(K.Sprites.POSES.stance));
    for (const id of C.MOVE_LIST) {
      const mv = C.MOVES[id]; let best = 0;
      me.state = 'attack'; me.move = mv; me.air = !!mv.air; me.h = mv.air ? 22 : 0;
      for (let mt = mv.aStart; mt < Math.min(mv.aEnd, mv.aStart + 6); mt += 1) {
        me.mt = mt;
        const st = me.strike(me.skel(me.pose(true).sim));
        for (let d = 70; d > 10; d -= 1) {
          opp.x = d; const hz = opp.hurt(opp.skel(K.Sprites.POSES.stance));
          if (hz.some(c => PH.segDist(st.a, st.b, c.a, c.b) < st.r + c.r)) { best = Math.max(best, d); break; }
        }
      }
      out[id] = best + (mv.adv || 0);
    }
    Object.assign(me, { x: save.x, state: save.st, move: save.mv, mt: save.mt, face: save.f, h: save.h, air: save.air });
    Object.assign(opp, { x: save.ox, state: save.ost, face: save.of, h: save.oh });
    void os;
    return out;
  }

  class AI {
    constructor(me, opp, pers, lvl, match) {
      this.me = me; this.opp = opp; this.p = pers; this.L = level(lvl); this.lvlNum = lvl; this.m = match;
      this.ring = []; this.frame = 0;
      this.plan = null; this.nextThink = 30; this.reacted = -1; this.punished = -1; this.seen = -1;
      this.out = {};
      this.model = { freq: {}, total: 0, last: null, bi: {}, blockRate: 0.3, dodgeRate: 0.1, jumpRate: 0, idleT: 0, aiAtt: 0, oppBlocks: 0, oppDodges: 0, announced: {} };
      this.ranges = measureRanges(me, opp);
      this.err = this.L.err * (1 + (pers.chaos || 0) * 0.3);
      this.pendingBlock = 0;
      match.on && match.on(ev => this.onEvent(ev));
    }
    rnd() { return this.m.rand(); }
    snapshot() {
      const o = this.opp, ph = o.phase();
      return { x: o.x, h: o.h, air: o.air, state: o.state, move: o.move ? o.move.id : null, ph, mt: o.mt, serial: o.moveSerial,
        crouch: o.state === 'crouch' || o.state === 'cblock' || (o.move && o.move.id === 'lp'),
        block: o.state === 'block' || o.state === 'cblock' || o.state === 'blockstun', down: o.state === 'down' || o.state === 'getup' || o.state === 'fall' || o.state === 'roll' };
    }
    perceive() { this.ring.push(this.snapshot()); if (this.ring.length > 64) this.ring.shift(); }
    seenNow() {
      const d = Math.round(this.L.react + (this.p.react || 0) + (this.rnd() * 4 - 2) + (this.me.tired() ? 4 : 0));
      return this.ring[Math.max(0, this.ring.length - 1 - d)];
    }
    onEvent(ev) {
      const M = this.model;
      if ((ev.type === 'block' || ev.type === 'parry') && ev.f === this.me) this.blockPunish = { frame: this.frame, move: ev.att.move ? ev.att.move.id : null, parry: ev.type === 'parry' };
      if (ev.type === 'hit' && ev.def === this.me) this.lastHurt = this.frame;
      if (ev.type === 'hit' || ev.type === 'block' || ev.type === 'parry' || ev.type === 'dodged') {
        if (ev.att === this.me || (ev.type === 'dodged' && ev.att === this.me)) {
          M.aiAtt++;
          if (ev.type === 'block' || ev.type === 'parry') M.oppBlocks++;
          if (ev.type === 'dodged') M.oppDodges++;
          M.blockRate = M.blockRate * 0.8 + (ev.type === 'block' || ev.type === 'parry' ? 0.2 : 0);
          M.dodgeRate = M.dodgeRate * 0.8 + (ev.type === 'dodged' ? 0.2 : 0);
        }
      }
    }
    learn(s) {
      // register opponent move starts seen through perception
      if (s.move && s.serial !== this.seen && s.ph === 's') {
        this.seen = s.serial; const M = this.model;
        for (const k in M.freq) M.freq[k] *= 0.9;
        M.freq[s.move] = (M.freq[s.move] || 0) + 1; M.total = M.total * 0.9 + 1;
        if (M.last) { const key = M.last + '>' + s.move; M.bi[key] = (M.bi[key] || 0) + 1; }
        M.last = s.move; M.idleT = 0;
      } else if (!s.move) this.model.idleT++;
      if (s.air) this.model.jumpRate = Math.min(1, this.model.jumpRate * 0.995 + 0.01); else this.model.jumpRate *= 0.999;
    }
    predicted() {
      const M = this.model; let best = null, bv = 0;
      for (const k in M.freq) if (M.freq[k] > bv) { bv = M.freq[k]; best = k; }
      const share = M.total > 0 ? bv / M.total : 0;
      if (M.last) { // bigram sharpening
        let nb = null, nv = 0, sum = 0;
        for (const k in M.bi) if (k.startsWith(M.last + '>')) { sum += M.bi[k]; if (M.bi[k] > nv) { nv = M.bi[k]; nb = k.split('>')[1]; } }
        if (sum >= 4 && nv / sum > 0.6 && nb) return { move: nb, share: Math.max(share, nv / sum) };
      }
      return { move: best, share: M.total >= 3.5 ? share : 0 };
    }

    input() {
      this.frame++; this.perceive();
      const me = this.me, o = {}, s = this.seenNow(), L = this.L, P = this.p;
      if (!s || !this.m.canAct) { this.plan = null; return o; }
      this.learn(s);
      const dist = Math.abs(s.x - me.x), toward = s.x > me.x ? 'r' : 'l', away = toward === 'r' ? 'l' : 'r';
      // wake-up: a better fighter does not lie there waiting for you
      if (me.state === 'down') {
        if (me.t === 3 && !me.stayDown) {
          const r = this.rnd(), lv = this.lvlNum || 0, wall = Math.abs(me.x) > 130 && Math.sign(me.x) === -me.face;
          if (r < 0.1 + lv * 0.07 && !wall && dist < 60) o.cmd = 'roll';
          else if (r < 0.25 + lv * 0.13) o.pP = 1;
        }
        this.plan = null; return o;
      }
      const R = this.ranges, mvs = MV();

      // scheduled late block (parry attempt)
      if (this.pendingBlock > 0) { this.pendingBlock--; if (this.pendingBlock === 0) this.plan = { type: 'block', until: this.frame + 20, low: this.pendingLow }; }

      // ---- 1. reactive defence to a seen attack ----
      if (s.move && (s.ph === 's' || s.ph === 'a') && s.serial !== this.reacted && me.free()) {
        this.reacted = s.serial;
        const mv = mvs[s.move], reach = (R[s.move] || 40) + 4;
        if (dist <= reach + 6) {
          let p = L.block * (0.7 + (P.defense || 0.5) * 0.6);
          if (this.rnd() < p) {
            const h = HEIGHT[s.move], left = mv.total - s.mt;
            const r = this.rnd();
            let def = 'block';
            if (h === 'low') def = s.move === 'sw' && r < 0.3 + (P.jump || 0) ? 'jump' : 'lblock';
            else if (h === 'high' && r < 0.25 + (P.counter || 0) * 0.3) def = 'duck';
            else if (r > 0.78 - (P.defense || 0) * 0.15) def = 'dodge';
            // counter-interrupt: faster move that lands first
            const remain = mv.s - s.mt - L.react * 0.2;
            if ((P.counter || 0) > 0.5 && this.rnd() < (P.counter - 0.4) * L.punish && remain > 7 && dist < R.jab - 2) def = 'interrupt';
            if (this.rnd() < this.err) def = ['block', 'lblock', 'duck', 'none'][Math.floor(this.rnd() * 4)];
            this.defend(def, left, s.move);
          }
        }
      }
      // ---- 1b. punish an attack we just blocked (felt instantly, like a human does) ----
      if (this.blockPunish && me.free() && this.frame - this.blockPunish.frame < 24) {
        const bp = this.blockPunish; this.blockPunish = null;
        if (this.rnd() < (bp.parry ? 0.95 : L.punish * 1.05)) {
          const mvs2 = MV(), opts = ['jab', 'lp', 'gyk', 'fk', 'sw'].filter(id => dist <= R[id] - 1).sort((a, b) => mvs2[a].s - mvs2[b].s);
          if (opts.length) { this.plan = null; return this.attack(opts[0], o); }
        }
      }
      // ---- 1c. poke an opponent who walks into range ----
      const closing = (s.state === 'walk' || s.state === 'dash') && this.ring.length > 4 && Math.abs(s.x - me.x) < Math.abs(this.ring[Math.max(0, this.ring.length - 1 - Math.round(L.react) - 4)].x - me.x);
      if (me.free() && closing && !this.plan_is('block') && dist < R.gyk - 2 && dist > 20 && this.rnd() < 0.08 * L.punish * (0.6 + (P.patience || 0.5))) return this.attack(dist < R.jab - 1 ? 'jab' : dist < R.fk - 1 ? 'fk' : 'gyk', o);
      // ---- 2. whiff punish ----
      if (me.free() && s.move && s.ph === 'r' && s.serial !== this.punished && !this.plan_is('block')) {
        this.punished = s.serial;
        const mv = mvs[s.move], left = (mv.total - s.mt) - L.react * 0.15;
        if (this.rnd() < L.punish * (0.6 + (P.patience || 0.5) * 0.6)) {
          const opts = ['jab', 'gyk', 'fk', 'rh', 'lp', 'sw'].filter(id => mvs[id].s < left + 2 && dist <= R[id] - 1);
          if (opts.length) { const id = this.pickWeighted(opts); return this.attack(id, o); }
          if (dist < 75 && left > 18) this.plan = { type: 'approach', until: this.frame + 10 };
        }
      }
      // ---- 3. adaptation: anticipate a habit ----
      const pr = this.predicted();
      // beat a slow habit with a faster move that reaches
      if (me.free() && !s.move && !s.down && pr.move && pr.share > 0.45 && mvs[pr.move] && mvs[pr.move].s >= 9 && dist <= (R[pr.move] || 40) + 4 && this.rnd() < L.adapt * (P.adapt || 1) * pr.share * 0.1) {
        const opts = ['jab', 'gyk', 'fk', 'lp'].filter(id => mvs[id].s < mvs[pr.move].s && dist <= R[id] - 1).sort((a, b) => mvs[a].s - mvs[b].s);
        if (opts.length) { if (!this.model.announced[pr.move]) { this.model.announced[pr.move] = 1; this.m.emit('adapt', { f: me, move: pr.move }); } return this.attack(opts[0], o); }
      }
      if (me.free() && !this.plan_is('block') && !s.down && (!s.move || s.ph === 'r') && pr.move && pr.share > 0.4 && dist <= (R[pr.move] || 40) + 10 && this.rnd() < L.adapt * (P.adapt || 1) * pr.share * 0.22) {
        const h = HEIGHT[pr.move];
        if (!this.model.announced[pr.move] && pr.share > 0.5) { this.model.announced[pr.move] = 1; this.m.emit('adapt', { f: me, move: pr.move }); }
        const r = this.rnd();
        if (h === 'low') { if (dist < 64 && r < 0.35) return this.act({ type: 'jk' }, o); this.plan = { type: 'block', low: 1, until: this.frame + 22 }; }
        else if (h === 'high' && r < 0.45) { this.plan = { type: 'duck', until: this.frame + 18, then: dist < R.lp ? 'lp' : dist < R.sw ? 'sw' : null }; }
        else if (r < 0.2) this.defend('dodge', 24, pr.move);
        else this.plan = { type: 'block', until: this.frame + 24 + Math.floor(this.rnd() * 14) };
      }

      // ---- 4. execute plan ----
      if (this.plan && this.frame < this.plan.until) return this.runPlan(o, s, dist, toward, away);
      if (this.plan && this.plan.then) { const t = this.plan.then; this.plan = null; if (me.free()) return this.attack(t, o); }
      this.plan = null;

      // ---- 5. think ----
      if (this.frame < this.nextThink || !me.free()) return o;
      this.nextThink = this.frame + Math.round(L.think * (0.7 + this.rnd() * 0.6));
      if (s.down) { this.plan = { type: dist < P.range + 10 ? 'retreat' : 'hold', until: this.frame + 16 }; return this.runPlan(o, s, dist, toward, away); }
      const nd = dist + (this.rnd() * 2 - 1) * L.noise;
      const aggr = Math.min(1.4, (P.aggr || 0.5) * L.aggr * (me.tired() ? 0.45 : 1) * (this.model.idleT > 150 ? 1.3 : 1));
      const cands = [];
      const push = (w, a) => { if (w > 0) cands.push([w, a]); };
      const blk = this.model.blockRate, dod = this.model.dodgeRate;
      for (const id of ['jab', 'gyk', 'lp', 'fk', 'rh', 'bk', 'sw']) {
        if (nd > R[id] - 1 || nd < (id === 'bk' || id === 'rh' ? 22 : 16)) continue;
        let w = (P.moves[id] || 0.5) * aggr;
        if (s.crouch && HEIGHT[id] === 'high') w *= 0.15;
        if (s.block) w *= (HEIGHT[id] === 'low' ? 2.2 : id === 'bk' ? 1.4 : 0.6);
        w *= 1 + (HEIGHT[id] === 'low' ? blk * 1.8 * L.adapt : 0);
        if (s.air) w *= (id === 'rh' || id === 'jab') ? 2.5 : 0.2;
        push(w, { type: 'attack', id });
      }
      if (nd > 44 && nd < 72 && !s.air) push((P.jump || 0) * aggr * 0.9, { type: 'jk' });
      if (nd < R.rh + 4) push(((P.feint || 0) + dod * L.adapt) * aggr * 0.9, { type: 'feint' });
      if (nd > P.range + 6) push(aggr * 1.4 + 0.3, { type: 'approach' });
      if (nd < P.range - 8) push((1 - aggr) * 1.2 + (me.tired() ? 1.5 : 0), { type: 'retreat' });
      push((P.patience || 0.5) * 0.9 + (me.tired() ? 1 : 0), { type: 'hold' });
      if ((P.chaos || 0) > 0.5) push(P.chaos * 0.5, { type: ['approach', 'retreat', 'jk', 'feint', 'hold'][Math.floor(this.rnd() * 5)] });
      if (nd < P.range + 4 && (P.defense || 0) > 0.6) push(0.4, { type: 'guard' });
      let sum = 0; for (const c of cands) sum += c[0];
      let r = this.rnd() * sum, pick = cands[cands.length - 1][1];
      for (const c of cands) { r -= c[0]; if (r <= 0) { pick = c[1]; break; } }
      if (this.rnd() < this.err * 0.5) pick = { type: 'attack', id: ['jab', 'fk', 'rh', 'sw', 'gyk'][Math.floor(this.rnd() * 5)] };
      return this.act(pick, o, s, dist, toward, away);
    }
    plan_is(t) { return this.plan && this.plan.type === t && this.frame < this.plan.until; }
    pickWeighted(ids) {
      let sum = 0; for (const id of ids) sum += (this.p.moves[id] || 0.5);
      let r = this.rnd() * sum; for (const id of ids) { r -= (this.p.moves[id] || 0.5); if (r <= 0) return id; }
      return ids[0];
    }
    defend(def, frames, move) {
      const f = this.frame, dur = Math.max(10, Math.min(40, frames + 4));
      switch (def) {
        case 'block': this.plan = { type: 'block', until: f + dur }; break;
        case 'lblock': this.plan = { type: 'block', low: 1, until: f + dur }; break;
        case 'duck': this.plan = { type: 'duck', until: f + dur, then: this.rnd() < this.L.punish ? 'lp' : null }; break;
        case 'dodge': this.plan = { type: 'dodge', until: f + 2 }; break;
        case 'jump': this.plan = { type: 'jump', until: f + 2, kick: this.rnd() < 0.6 }; break;
        case 'parry': { const mv = MV()[move]; this.pendingBlock = Math.max(1, Math.round((mv ? mv.s : 8) - 5 - this.L.react * 0.3)); this.pendingLow = HEIGHT[move] === 'low'; this.plan = { type: 'hold', until: f + this.pendingBlock }; break; }
        case 'interrupt': this.plan = { type: 'attackNow', id: 'jab', until: f + 2 }; break;
        default: this.plan = { type: 'hold', until: f + 8 };
      }
    }
    attack(id, o) {
      o.cmd = id;
      if (this.me.combo === 0 && this.rnd() < this.L.combo * (this.p.combo || 0.5)) this.comboNext = this.frame;
      return o;
    }
    act(pick, o, s, dist, toward, away) {
      const f = this.frame;
      switch (pick.type) {
        case 'attack': return this.attack(pick.id, o);
        case 'jk': o.cmd = 'jumpkick'; o[toward] = 1; return o;
        case 'feint': this.plan = { type: 'feint', until: f + 30, stage: 0, id: this.rnd() < 0.5 ? 'rh' : 'gyk' }; return o;
        case 'approach': this.plan = { type: 'approach', until: f + 8 + Math.floor(this.rnd() * 14) }; break;
        case 'retreat': this.plan = { type: 'retreat', until: f + 8 + Math.floor(this.rnd() * 12) }; break;
        case 'guard': this.plan = { type: 'block', until: f + 12 + Math.floor(this.rnd() * 14) }; break;
        default: this.plan = { type: 'hold', until: f + 6 + Math.floor(this.rnd() * 16) };
      }
      return o;
    }
    runPlan(o, s, dist, toward, away) {
      const p = this.plan, me = this.me;
      switch (p.type) {
        case 'approach':
          if (dist > this.p.range - 6) {
            o[toward] = 1;
            if (dist > this.p.range + 38 && me.free() && this.frame - (this.lastDash || -99) > 50 && this.rnd() < 0.05 * (0.4 + (this.p.aggr || 0.5)) * (0.5 + (this.lvlNum || 0) * 0.25)) { o.cmd = 'dashF'; this.lastDash = this.frame; }
          } else this.plan = null;
          break;
        case 'retreat':
          o[away] = 1;
          if (me.free() && dist < 44 && this.frame - (this.lastDash || -99) > 60 && this.rnd() < 0.035 * (me.tired() ? 2.5 : 1) * (0.4 + (this.lvlNum || 0) * 0.2)) { o.cmd = 'dashB'; this.lastDash = this.frame; }
          break;
        case 'block': o.B = 1; if (p.low) o.d = 1; break;
        case 'duck': o.d = 1; break;
        case 'dodge': o.cmd = 'dodge'; this.plan = null; break;
        case 'jump': if (p.kick) o.cmd = 'jumpkick'; else o.u = 1; o[toward] = 1; this.plan = null; break;
        case 'attackNow': o.cmd = p.id; this.plan = null; break;
        case 'feint':
          if (p.stage === 0 && me.free()) { o.cmd = p.id; p.stage = 1; p.t0 = this.frame; }
          else if (p.stage === 1 && me.state === 'attack' && this.frame - p.t0 >= 3) { o.pB = 1; o.B = 1; p.stage = 2; p.t1 = this.frame; }
          else if (p.stage === 2 && me.free() && this.frame - p.t1 > 6) {
            const id = dist < (this.ranges.sw - 1) && this.rnd() < 0.5 ? 'sw' : dist < this.ranges.gyk ? 'gyk' : dist < this.ranges.fk ? 'fk' : null;
            this.plan = null; if (id) o.cmd = id;
          }
          break;
        case 'hold': break;
      }
      // combo continuation (own hit confirm is immediate knowledge)
      if (me.state === 'attack' && me.hitConfirmed && this.comboNext && me.move && me.move.chain) {
        const opts = me.move.chain.filter(id => dist <= this.ranges[id] + 4);
        if (opts.length) { o.cmd = this.pickWeighted(opts); this.comboNext = this.rnd() < this.L.combo * (this.p.combo || 0.5) ? this.frame : 0; }
      }
      return o;
    }
  }

  /* training dummy behaviours */
  class Dummy {
    constructor(me, opp, mode, match) { this.me = me; this.opp = opp; this.mode = mode; this.m = match; this.t = 0; }
    input() {
      const o = {}, t = ++this.t, m = this.mode;
      if ((m === 'attack' || m.startsWith('lesson')) && Math.abs(this.opp.x - this.me.x) > 44 && this.me.free()) o[this.opp.x > this.me.x ? 'r' : 'l'] = 1;
      if (m === 'block') { o.B = 1; if (this.opp.move && this.opp.move.h === 'low') o.d = 1; }
      else if (m === 'crouch') o.d = 1;
      else if (m === 'jump') { if (t % 90 === 0) o.u = 1; }
      else if (m === 'attack') { if (t % 75 === 0) o.cmd = ['jab', 'fk', 'rh', 'sw', 'gyk'][Math.floor(this.m.rand() * 5)]; }
      else if (m === 'lesson-rh') { if (t % 100 === 0) o.cmd = 'rh'; }
      else if (m === 'lesson-any') { if (t % 90 === 0) o.cmd = ['jab', 'fk', 'rh', 'gyk'][Math.floor(this.m.rand() * 4)]; }
      return o;
    }
  }

  K.AI = { AI, Dummy, level, LEVELS: LV, measureRanges };
})(window.K88 = window.K88 || {});
