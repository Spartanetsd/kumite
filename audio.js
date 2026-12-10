/* KUMITE '88 — audio.js : everything synthesised with Web Audio (original music, SFX, ambience, judge voice) */
'use strict';
(function (K) {
  const A = { ok: false, vMusic: 0.6, vSfx: 0.8, voice: true, cur: null };
  let ctx, master, mus, sfx, amb, delay, fb, noiseBuf, jaVoice = null, anyVoice = null;

  let schedOn = false;
  function unlock() {
    try {
      if (ctx && ctx.state === 'closed') ctx = null; // iOS may close a context after a long lock
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
        mus = ctx.createGain(); sfx = ctx.createGain(); amb = ctx.createGain();
        mus.connect(comp); sfx.connect(comp); amb.connect(sfx);
        delay = ctx.createDelay(1.5); delay.delayTime.value = 0.34; fb = ctx.createGain(); fb.gain.value = 0.28;
        const dl = ctx.createGain(); dl.gain.value = 0.22; delay.connect(fb); fb.connect(delay); delay.connect(dl); dl.connect(mus);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        setVol(); A.ok = true;
        if (!schedOn) { schedOn = true; setInterval(schedule, 25); }
        if (window.speechSynthesis) { const pick = () => { const v = speechSynthesis.getVoices(); jaVoice = v.find(x => /^ja/i.test(x.lang)) || null; anyVoice = v[0] || null; }; pick(); speechSynthesis.onvoiceschanged = pick; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { } }
      }
      if (ctx.state !== 'running') { const pr = ctx.resume(); if (pr && pr.catch) pr.catch(() => { }); }
    } catch (e) { A.ok = false; }
  }
  function setVol() { if (!ctx) return; mus.gain.value = A.vMusic * 0.55; sfx.gain.value = A.vSfx; amb.gain.value = 0.5; }
  function now() { return ctx ? ctx.currentTime : 0; }

  /* ---------- building blocks ---------- */
  function env(g, t, a, peak, d, sus, r, len) {
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(peak * sus, t + a, d / 3);
    g.gain.setTargetAtTime(0.0001, t + Math.max(a, len), r / 3);
  }
  function osc(type, f, t, stop, dest) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(stop); return o; }
  function noise(t, stop, dest) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.connect(dest); s.start(t, Math.random() * 0.9); s.stop(stop); return s; }
  function filt(type, f, q, dest) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; b.connect(dest); return b; }
  function gain(v, dest) { const g = ctx.createGain(); g.gain.value = v; g.connect(dest); return g; }
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  /* ---------- instruments ---------- */
  const INST = {
    lead(t, f, d, v, dest) { const g = gain(0, dest); env(g, t, 0.006, 0.16 * v, 0.12, 0.6, 0.09, d); const o = osc('square', f, t, t + d + 0.4, g); o.frequency.setValueAtTime(f, t + 0.12); o.frequency.linearRampToValueAtTime(f * 1.006, t + d * 0.6 + 0.1); g.connect(delay); },
    brass(t, f, d, v, dest) { const g = gain(0, dest); env(g, t, 0.03, 0.13 * v, 0.2, 0.7, 0.12, d); const lp = filt('lowpass', 900, 2, g); lp.frequency.setValueAtTime(600, t); lp.frequency.linearRampToValueAtTime(2600, t + 0.08); lp.frequency.setTargetAtTime(1400, t + 0.1, 0.2); osc('sawtooth', f, t, t + d + 0.5, lp); osc('sawtooth', f * 1.005, t, t + d + 0.5, lp); g.connect(delay); },
    bass(t, f, d, v, dest) { const g = gain(0, dest); env(g, t, 0.004, 0.3 * v, 0.1, 0.5, 0.05, d * 0.9); const lp = filt('lowpass', 520, 3, g); lp.frequency.setValueAtTime(1400, t); lp.frequency.setTargetAtTime(420, t, 0.06); osc('sawtooth', f, t, t + d + 0.3, lp); osc('square', f / 2, t, t + d + 0.3, gain(0.4, lp)); },
    arp(t, f, d, v, dest) { const g = gain(0, dest); env(g, t, 0.003, 0.06 * v, 0.06, 0.2, 0.04, Math.min(d, 0.1)); osc('square', f, t, t + 0.3, g); },
    pad(t, f, d, v, dest) { const g = gain(0, dest); env(g, t, 0.35, 0.05 * v, 0.5, 0.8, 0.8, d); const lp = filt('lowpass', 1300, 0.7, g); osc('sawtooth', f, t, t + d + 1.5, lp); osc('sawtooth', f * 1.008, t, t + d + 1.5, lp); g.connect(delay); },
    koto(t, f, d, v, dest) { const g = gain(0, dest); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.6); const o = osc('triangle', f * 1.02, t, t + 1.7, g); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); const o2 = osc('square', f * 2, t, t + 0.5, gain(0.12, g)); void o2; g.connect(delay); },
    ep(t, f, d, v, dest) { const g = gain(0, dest); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12 * v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.6, d + 0.5)); osc('sine', f, t, t + d + 0.8, g); osc('sine', f * 2, t, t + 0.4, gain(0.25, g)); g.connect(delay); },
    flute(t, f, d, v, dest) { const g = gain(0, dest); env(g, t, 0.08, 0.1 * v, 0.2, 0.8, 0.25, d); const o = osc('sine', f, t, t + d + 0.8, g); const l = ctx.createOscillator(); l.frequency.value = 5; const lg = gain(f * 0.008, o.frequency); l.connect(lg); l.start(t + 0.15); l.stop(t + d + 0.8); const n = noise(t, t + d + 0.3, filt('bandpass', f * 2, 2, gain(0.04 * v, g))); void n; g.connect(delay); }
  };
  const DRUM = {
    k(t, v, dest) { const g = gain(0, dest); g.gain.setValueAtTime(0.9 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32); const o = osc('sine', 150, t, t + 0.35, g); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); },
    s(t, v, dest) { const g = gain(0, dest); g.gain.setValueAtTime(0.5 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); noise(t, t + 0.22, filt('bandpass', 1900, 0.8, g)); const g2 = gain(0, dest); g2.gain.setValueAtTime(0.3 * v, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.1); osc('triangle', 190, t, t + 0.12, g2); g.connect(delay); },
    h(t, v, dest) { const g = gain(0, dest); g.gain.setValueAtTime(0.16 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); noise(t, t + 0.06, filt('highpass', 7000, 0.7, g)); },
    o(t, v, dest) { const g = gain(0, dest); g.gain.setValueAtTime(0.14 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); noise(t, t + 0.32, filt('highpass', 6000, 0.7, g)); },
    t(t, v, dest) { const g = gain(0, dest); g.gain.setValueAtTime(0.8 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); const o = osc('sine', 110, t, t + 0.55, g); o.frequency.exponentialRampToValueAtTime(58, t + 0.3); noise(t, t + 0.06, filt('lowpass', 700, 1, gain(0.4 * v, g))); },
    c(t, v, dest) { const g = gain(0, dest); g.gain.setValueAtTime(0.22 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.4); noise(t, t + 1.5, filt('highpass', 4200, 0.5, g)); }
  };

  /* ---------- tracker: original compositions ---------- */
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function n2m(s) { const m = /^([A-G])(b|#)?(-?\d)$/.exec(s); if (!m) return null; return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0); }
  // "A4:4 G4:2 .:2" -> events
  function seq(str, inst, off, v) {
    const ev = []; let t = off || 0;
    for (const tok of str.trim().split(/\s+/)) { const [n, d] = tok.split(':'); const len = +(d || 1); if (n !== '.') ev.push({ t, m: n2m(n), d: len, i: inst, v: v || 1 }); t += len; }
    return { ev, len: t };
  }
  function bassLine(roots, pat, inst) { // roots per bar, pat: 16 chars ("R.rR..." R root, r octave up, '.' rest)
    const ev = []; roots.forEach((r, b) => { const m = n2m(r); for (let i = 0; i < 16; i++) { const c = pat[i]; if (c === 'R') ev.push({ t: b * 16 + i, m, d: 1, i: inst || 'bass', v: 1 }); else if (c === 'r') ev.push({ t: b * 16 + i, m: m + 12, d: 1, i: inst || 'bass', v: 0.85 }); else if (c === 'f') ev.push({ t: b * 16 + i, m: m + 7, d: 1, i: inst || 'bass', v: 0.8 }); } }); return ev;
  }
  const CH = { m: [0, 3, 7], M: [0, 4, 7] };
  function arps(chords, inst, oct, pat, v) { // chords like 'Dm','Bb','C'
    const ev = []; chords.forEach((c, b) => { const mm = /^([A-G](?:b|#)?)(m?)$/.exec(c), root = n2m(mm[1] + (oct || 4)), tri = CH[mm[2] ? 'm' : 'M']; const notes = [root + tri[0], root + tri[1], root + tri[2], root + 12]; for (let i = 0; i < 16; i++) { const k = (pat || '0123210312302103')[i]; if (k !== '.') ev.push({ t: b * 16 + i, m: notes[+k], d: 1, i: inst || 'arp', v: v || 1 }); } }); return ev;
  }
  function pads(chords, oct) { const ev = []; chords.forEach((c, b) => { const mm = /^([A-G](?:b|#)?)(m?)$/.exec(c), root = n2m(mm[1] + (oct || 3)), tri = CH[mm[2] ? 'm' : 'M']; for (const x of tri) ev.push({ t: b * 16, m: root + x, d: 16, i: 'pad', v: 1 }); }); return ev; }
  function drums(pats, bars) { const ev = []; for (let b = 0; b < bars; b++) { const p = pats[b % pats.length]; for (const ln of p.split('|')) { const k = ln[0]; for (let i = 0; i < 16; i++) { const c = ln[2 + i]; if (c && c !== '.') ev.push({ t: b * 16 + i, dr: k, v: c === 'X' ? 1 : 0.7 }); } } } return ev; }
  function rep(ev, len, n) { const out = []; for (let k = 0; k < n; k++) for (const e of ev) out.push(Object.assign({}, e, { t: e.t + k * len })); return out; }

  const BEAT = 'k:X...X..XX...X..|s:....X.......X...|h:.x.x.x.x.x.x.x.x';
  const BEAT2 = 'k:X..X..X.X..X..X.|s:....X.......X..X|h:xxxxxxxxxxxxxxxx';
  const TAIKO = 't:X..x..X.X.x...x.|k:X.......X.......|h:........x.......';
  const SOFT = 'h:..x...x...x...x.';
  const TRACKS = {};
  function build() {
    // FIGHT — D minor / in-scale, 132 bpm
    {
      const ch = ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Bb', 'Gm', 'A'];
      const lead = seq('A4:4 G4:2 A4:2 Bb4:4 A4:4  G4:2 F4:2 D4:4 .:4 C4:2 D4:2  D5:4 C5:2 Bb4:2 A4:4 G4:2 A4:2  Bb4:6 A4:2 G4:4 .:4  A4:2 A4:2 C5:2 D5:2 Eb5:4 D5:4  C5:2 Bb4:2 A4:4 G4:4 F4:2 G4:2  A4:4 D5:4 C5:4 Bb4:4  A4:12 .:4', 'lead');
      const ev = [].concat(rep(lead.ev, 128, 1), bassLine(['D2', 'D2', 'Bb1', 'C2', 'D2', 'Bb1', 'G1', 'A1'], 'R.rR.Rr.R.rR.Rr.'), arps(ch, 'arp', 4), drums([BEAT, BEAT, BEAT, BEAT2], 8));
      const intro = [].concat(bassLine(['D2', 'D2', 'Bb1', 'A1'], 'R.rR.Rr.R.rR.Rr.'), drums([BEAT, BEAT, BEAT, BEAT2], 4), pads(['Dm', 'Dm', 'Bb', 'A']));
      TRACKS.fight = { bpm: 132, parts: [{ ev: intro, len: 64 }, { ev, len: 128 }, { ev: [].concat(ev.filter(e => e.i !== 'lead'), rep(seq('D5:8 C5:4 A4:4  Bb4:8 A4:4 G4:4  A4:8 F4:4 G4:4  A4:16', 'brass').ev, 64, 2)), len: 128 }], loopFrom: 1 };
    }
    // FIGHT2 — garden / temple, A in-scale, taiko, 118 bpm
    {
      const ch = ['Am', 'Bb', 'Dm', 'Am', 'F', 'Bb', 'Dm', 'E'];
      const lead = seq('E5:2 F5:2 E5:2 D5:2 Bb4:4 A4:4  D5:4 E5:4 F5:2 E5:2 D5:4  Bb4:2 A4:2 F4:4 E4:4 F4:4  A4:12 .:4  A5:4 F5:2 E5:2 D5:4 E5:4  F5:2 E5:2 D5:2 Bb4:2 A4:8  D5:2 E5:2 F5:4 E5:2 D5:2 Bb4:4  A4:8 E4:8', 'koto');
      const ev = [].concat(lead.ev, rep(seq('A4:16 .:16 D5:16 .:16 A4:16 .:16 F4:16 E4:16', 'flute', 0, 0.8).ev, 128, 1).map(e => Object.assign(e, { t: e.t })), bassLine(['A1', 'Bb1', 'D2', 'A1', 'F1', 'Bb1', 'D2', 'E2'], 'R..R..R.R.....r.'), pads(ch), drums([TAIKO], 8));
      TRACKS.fight2 = { bpm: 118, parts: [{ ev, len: 128 }], loopFrom: 0 };
    }
    // NIGHT — Hong Kong synthwave, 108 bpm
    {
      const ch = ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E'];
      const lead = seq('E5:8 D5:4 C5:4  C5:8 A4:8  G4:8 E5:4 D5:4  D5:16  E5:4 G5:4 A5:8  F5:8 E5:4 D5:4  D5:4 E5:4 F5:4 A5:4  G#5:16', 'brass');
      const ev = [].concat(lead.ev, bassLine(['A1', 'F1', 'C2', 'G1', 'A1', 'F1', 'D2', 'E1'], 'R.R.R.R.R.R.R.R.'), arps(ch, 'arp', 4, '0123012301230123', 0.8), pads(ch), drums(['k:X.......X.......|s:....X.......X...|h:..x...x...x...x.'], 8));
      TRACKS.night = { bpm: 108, parts: [{ ev, len: 128 }], loopFrom: 0 };
    }
    // KUMITE — underground, E phrygian, 128 bpm
    {
      const lead = seq('E4:2 F4:2 E4:4 .:4 G4:2 F4:2  E4:2 F4:2 A4:4 G4:4 F4:4  B4:2 A4:2 G4:4 F4:4 E4:4  E4:12 .:4', 'brass');
      const ev = [].concat(rep(lead.ev, 64, 2), bassLine(['E1', 'E1', 'F1', 'E1', 'E1', 'E1', 'G1', 'F1'], 'RRrRRRrRRRrRRfrR'), drums([BEAT2, BEAT2, BEAT2, 'k:X.X.X.X.X.X.X.X.|s:....X.......XXXX|c:X...............'], 8));
      TRACKS.kumite = { bpm: 128, parts: [{ ev, len: 128 }], loopFrom: 0 };
    }
    // FINAL — E minor epic, 140 bpm
    {
      const ch = ['Em', 'C', 'D', 'Bm', 'Em', 'C', 'Am', 'B'];
      const lead = seq('B4:4 A4:2 B4:2 C5:4 B4:4  A4:2 G4:2 E4:4 .:4 D4:2 E4:2  E5:4 D5:2 C5:2 B4:4 A4:2 B4:2  C5:6 B4:2 A4:4 .:4  B4:2 B4:2 D5:2 E5:2 F#5:4 E5:4  D5:2 C5:2 B4:4 A4:4 G4:2 A4:2  B4:4 E5:4 D5:4 C5:4  B4:12 .:4', 'brass');
      const ev = [].concat(lead.ev, bassLine(['E2', 'C2', 'D2', 'B1', 'E2', 'C2', 'A1', 'B1'], 'R.rR.Rr.R.rR.Rr.'), arps(ch, 'arp', 4), pads(ch), drums([BEAT, BEAT2, BEAT, 'k:X.X.X.X.X.X.X.X.|s:....X...X.X.XXXX|c:X...............'], 8));
      TRACKS.final = { bpm: 140, parts: [{ ev, len: 128 }], loopFrom: 0 };
    }
    // DAWN — gentle, D in-scale, 92 bpm
    {
      const lead = seq('D5:4 Eb5:4 D5:4 A4:4  G4:8 A4:8  Bb4:4 A4:4 G4:4 Eb4:4  D4:16  A4:4 Bb4:4 D5:8  Eb5:4 D5:4 Bb4:8  A4:4 G4:4 A4:4 Bb4:4  A4:16', 'koto');
      const ev = [].concat(lead.ev, pads(['Dm', 'Gm', 'Eb', 'Dm', 'Dm', 'Eb', 'Gm', 'Dm']), bassLine(['D2', 'G1', 'Eb2', 'D2', 'D2', 'Eb2', 'G1', 'D2'], 'R.......R.......'), drums([SOFT], 8));
      TRACKS.dawn = { bpm: 92, parts: [{ ev, len: 128 }], loopFrom: 0 };
    }
    // MENU — calm synth, 100 bpm
    {
      const ch = ['Dm', 'Bb', 'F', 'C'];
      const ev = [].concat(arps(ch, 'ep', 4, '0.2.1.3.0.2.1.2.'), pads(ch), bassLine(['D2', 'Bb1', 'F2', 'C2'], 'R.....R...R.....'), drums(['h:..x...x...x...x.|k:X.........X.....'], 4),
        seq('.:16 .:16 A5:2 G5:2 F5:4 E5:8 .:16', 'lead', 0, 0.6).ev);
      TRACKS.menu = { bpm: 100, parts: [{ ev, len: 64 }], loopFrom: 0 };
    }
    // TITLE — taiko + brass theme, 96 bpm
    {
      const intro = [].concat(drums(['t:X.....X.....X...|c:X...............', 't:X.X...X.....XXXX'], 2), pads(['Dm', 'Dm']));
      const th = seq('D4:4 A4:4 G4:2 A4:2 Bb4:4  A4:8 F4:4 G4:4  A4:4 D5:4 C5:2 Bb4:2 A4:4  A4:16', 'brass');
      const ev = [].concat(th.ev, pads(['Dm', 'F', 'Bb', 'A']), bassLine(['D2', 'F1', 'Bb1', 'A1'], 'R.r.R.r.R.r.R.r.'), drums([TAIKO, TAIKO, TAIKO, 't:X.X.X.X.XXXXXXXX'], 4));
      TRACKS.title = { bpm: 96, parts: [{ ev: intro, len: 32 }, { ev, len: 64 }], loopFrom: 1 };
    }
    // BONUS — upbeat, 150 bpm
    {
      const lead = seq('D5:2 F5:2 A5:2 F5:2 G5:2 F5:2 D5:4  C5:2 D5:2 F5:2 D5:2 C5:4 A4:4  D5:2 F5:2 A5:2 C6:2 A5:2 G5:2 F5:4  E5:4 F5:4 E5:8', 'lead');
      const ev = [].concat(lead.ev, bassLine(['D2', 'C2', 'Bb1', 'A1'], 'RrRrRrRrRrRrRrRr'), drums([BEAT2], 4));
      TRACKS.bonus = { bpm: 150, parts: [{ ev, len: 64 }], loopFrom: 0 };
    }
    // ENDING — triumphant, 104 bpm
    {
      const ch = ['D', 'Bb', 'C', 'D', 'G', 'D', 'C', 'D'];
      const lead = seq('A4:4 D5:4 F#5:4 E5:4  D5:8 C5:8  E5:4 G5:4 F#5:4 E5:4  F#5:16  G5:4 F#5:4 E5:4 D5:4  A5:8 F#5:8  G5:4 E5:4 C5:4 E5:4  D5:16', 'brass');
      const ev = [].concat(lead.ev, pads(ch), bassLine(['D2', 'Bb1', 'C2', 'D2', 'G1', 'D2', 'C2', 'D2'], 'R...r...R...r...'), arps(ch, 'ep', 4, '0.1.2.3.2.1.0.1.'), drums([BEAT], 8));
      TRACKS.ending = { bpm: 104, parts: [{ ev, len: 128 }], loopFrom: 0 };
    }
    // jingles (no loop)
    TRACKS.victory = { bpm: 140, once: 1, parts: [{ ev: [].concat(seq('D5:1 F5:1 A5:1 D6:1 .:2 A5:2 D6:8', 'lead').ev, seq('D4:16', 'pad').ev, seq('F4:16', 'pad').ev, seq('A4:16', 'pad').ev, drums(['k:X.....X.X.......|c:......X.........'], 1)), len: 24 }] };
    TRACKS.defeat = { bpm: 80, once: 1, parts: [{ ev: [].concat(seq('A4:3 G4:3 F4:3 E4:3 D4:12', 'brass').ev, seq('D3:24', 'pad').ev), len: 28 }] };
    TRACKS.promote = { bpm: 120, once: 1, parts: [{ ev: [].concat(seq('G4:2 C5:2 E5:2 G5:4 E5:2 G5:8', 'brass').ev, drums(['c:X...............'], 1)), len: 24 }] };
  }

  /* ---------- scheduler ---------- */
  let song = null;
  function play(name, force) {
    if (!A.ok) { A.cur = name; return; }
    if (!force && A.cur === name && song && !song.done) return;
    stop(); A.cur = name;
    if (!name) return;
    if (name === 'calm') { song = { zen: true, next: now() + 0.5 }; startDrone(); return; }
    const tr = TRACKS[name]; if (!tr) return;
    const bus = gain(1, mus);
    song = { tr, part: 0, idx: 0, t0: now() + 0.08, bus, step: 60 / tr.bpm / 4, done: false };
  }
  function stop() {
    if (song && song.bus) { const b = song.bus; try { b.gain.setTargetAtTime(0.0001, now(), 0.08); setTimeout(() => b.disconnect(), 600); } catch (e) { } }
    stopDrone(); song = null;
  }
  let drone = null;
  function startDrone() { stopDrone(); const g = gain(0, mus); g.gain.setTargetAtTime(0.05, now(), 2); const lp = filt('lowpass', 500, 0.7, g); drone = { g, o: [osc('sawtooth', 73.4, now(), now() + 3600, lp), osc('sawtooth', 110.2, now(), now() + 3600, lp), osc('sine', 146.8, now(), now() + 3600, g)] }; }
  function stopDrone() { if (drone) { const d = drone; d.g.gain.setTargetAtTime(0.0001, now(), 0.3); setTimeout(() => { try { d.o.forEach(o => o.stop()); d.g.disconnect(); } catch (e) { } }, 1500); drone = null; } }

  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    const horizon = now() + 0.14;
    if (song && song.zen) {
      if (song.next < horizon) { const sc = [62, 63, 67, 69, 70, 74, 75, 79]; INST.koto(song.next, mtof(sc[Math.floor(Math.random() * sc.length)]), 1, 0.6, mus); if (Math.random() < 0.3) INST.flute(song.next + 0.6, mtof(sc[Math.floor(Math.random() * 5) + 2]), 2.2, 0.5, mus); song.next += 1.6 + Math.random() * 2.6; }
    } else if (song && !song.done) {
      let guard = 0;
      while (guard++ < 200) {
        const part = song.tr.parts[song.part];
        if (!part._sorted) { part.ev.sort((a, b) => a.t - b.t); part._sorted = true; }
        if (song.idx >= part.ev.length) {
          const endT = song.t0 + part.len * song.step;
          if (endT > horizon) break;
          song.t0 = endT; song.idx = 0;
          if (song.part + 1 < song.tr.parts.length) song.part++;
          else if (song.tr.once) { song.done = true; break; }
          else song.part = song.tr.loopFrom || 0;
          continue;
        }
        const e = part.ev[song.idx], t = song.t0 + e.t * song.step;
        if (t > horizon) break;
        song.idx++;
        if (t < now() - 0.05) continue;
        if (e.dr) DRUM[e.dr] && DRUM[e.dr](t, e.v, song.bus);
        else if (e.m !== null && INST[e.i]) INST[e.i](t, mtof(e.m), e.d * song.step, e.v, song.bus);
      }
    }
    ambTick();
  }

  /* ---------- sound effects ---------- */
  function whoosh(t, f0, f1, len, v) { const g = gain(0, sfx); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35 * v, t + len * 0.35); g.gain.exponentialRampToValueAtTime(0.001, t + len); const bp = filt('bandpass', f0, 1.4, g); bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + len); noise(t, t + len + 0.02, bp); }
  function thump(t, f, len, v) { const g = gain(0, sfx); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); const o = osc('sine', f, t, t + len + 0.02, g); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + len); }
  function burstN(t, f, q, len, v, type) { const g = gain(0, sfx); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); noise(t, t + len + 0.02, filt(type || 'bandpass', f, q, g)); }
  function tone(t, type, f, len, v, f2) { const g = gain(0, sfx); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); const o = osc(type, f, t, t + len + 0.02, g); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len); }
  function shout(t, base, len, v) { // stylised kiai / referee shout (formant-filtered buzz)
    const g = gain(0, sfx); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.setTargetAtTime(0.0001, t + len * 0.7, len * 0.15);
    const f1 = filt('bandpass', 750, 6, g), f2 = filt('bandpass', 1250, 7, gain(0.7, g)), f3 = filt('bandpass', 2600, 8, gain(0.3, g));
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base * 1.25, t); o.frequency.exponentialRampToValueAtTime(base, t + 0.08); o.frequency.exponentialRampToValueAtTime(base * 0.8, t + len);
    o.connect(f1); o.connect(f2); o.connect(f3); o.start(t); o.stop(t + len + 0.2);
    noise(t, t + 0.05, filt('highpass', 3000, 1, gain(v * 0.3, g)));
  }
  const SFX = {
    swingS(t) { whoosh(t, 900, 2600, 0.12, 0.5); }, swingM(t) { whoosh(t, 700, 2000, 0.18, 0.6); }, swingL(t) { whoosh(t, 500, 1600, 0.28, 0.75); },
    sweep(t) { whoosh(t, 300, 1100, 0.3, 0.7); burstN(t + 0.05, 500, 1, 0.2, 0.15, 'lowpass'); },
    hit(t) { thump(t, 140, 0.16, 0.8); burstN(t, 1500, 1.2, 0.08, 0.5); tone(t, 'square', 220, 0.04, 0.12, 110); },
    hitH(t) { thump(t, 120, 0.3, 1); burstN(t, 900, 0.9, 0.14, 0.7); burstN(t, 3200, 1, 0.06, 0.4); tone(t, 'sawtooth', 160, 0.08, 0.2, 60); },
    hitHead(t) { thump(t, 180, 0.14, 0.7); burstN(t, 3000, 1.5, 0.07, 0.6); tone(t, 'square', 900, 0.03, 0.15, 300); },
    block(t) { tone(t, 'square', 520, 0.05, 0.25, 300); burstN(t, 2200, 2, 0.05, 0.4); },
    parry(t) { [1250, 1870, 2690].forEach((f, i) => tone(t, 'sine', f, 0.5 - i * 0.1, 0.18)); burstN(t, 2600, 2, 0.06, 0.4); },
    step(t) { burstN(t, 260, 0.8, 0.06, 0.12, 'lowpass'); },
    land(t) { thump(t, 90, 0.12, 0.4); burstN(t, 300, 0.8, 0.1, 0.2, 'lowpass'); },
    thud(t) { thump(t, 80, 0.35, 0.9); burstN(t, 380, 0.7, 0.3, 0.45, 'lowpass'); },
    jump(t) { whoosh(t, 400, 1200, 0.16, 0.35); },
    dodge(t) { whoosh(t, 1400, 600, 0.16, 0.35); },
    feint(t) { tone(t, 'triangle', 300, 0.05, 0.12, 420); },
    gong(t) { [1, 1.48, 2.03, 2.74, 3.6, 4.4].forEach((r, i) => { const g = gain(0, sfx); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22 / (i + 1), t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 4.5 - i * 0.5); osc('sine', 98 * r, t, t + 4.6, g); }); burstN(t, 600, 0.7, 0.3, 0.4, 'lowpass'); },
    coin(t) { tone(t, 'square', 988, 0.08, 0.2); tone(t + 0.08, 'square', 1319, 0.35, 0.2); },
    power(t) { thump(t, 70, 0.25, 0.8); const g = gain(0, sfx); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + 0.6); g.gain.setTargetAtTime(0.0001, t + 1.8, 0.4); osc('sine', 7800, t, t + 3, g); const d = gain(0, sfx); d.gain.setValueAtTime(0.0001, t + 0.1); d.gain.linearRampToValueAtTime(0.45, t + 0.3); d.gain.exponentialRampToValueAtTime(0.001, t + 1.4); const o = osc('sine', 52, t + 0.1, t + 1.5, d); o.frequency.linearRampToValueAtTime(48, t + 1.4); burstN(t + 0.02, 5000, 0.5, 0.25, 0.15, 'highpass'); },
    menu(t) { tone(t, 'square', 660, 0.05, 0.12); }, select(t) { tone(t, 'square', 660, 0.06, 0.14); tone(t + 0.06, 'square', 990, 0.1, 0.14); }, back(t) { tone(t, 'square', 520, 0.06, 0.12); tone(t + 0.06, 'square', 390, 0.1, 0.12); },
    tick(t) { tone(t, 'square', 1200, 0.04, 0.1); },
    chime(t) { [1568, 2093, 2637].forEach((f, i) => tone(t + i * 0.07, 'sine', f, 0.6, 0.15)); },
    cheer(t) { const g = gain(0, sfx); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.15); g.gain.setTargetAtTime(0.0001, t + 0.8, 0.35); noise(t, t + 2.4, filt('bandpass', 1100, 0.6, g)); noise(t, t + 2.4, filt('bandpass', 2600, 1.2, gain(0.4, g))); },
    ooh(t) { const g = gain(0, sfx); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.28, t + 0.12); g.gain.setTargetAtTime(0.0001, t + 0.5, 0.25); const bp = filt('bandpass', 420, 4, g); bp.frequency.linearRampToValueAtTime(700, t + 0.6); noise(t, t + 1.4, bp); },
    kiai(t, p) { shout(t, 210 * (p || 1), 0.24, 0.32); },
    judge(t) { shout(t, 150, 0.4, 0.4); },
    potThrow(t) { whoosh(t, 400, 900, 0.4, 0.3); },
    // fired clay: a dry crack, ringing shards, the pieces landing a moment later
    potBreak(t) { burstN(t, 3400, 0.7, 0.18, 0.62, 'highpass'); burstN(t, 900, 0.9, 0.12, 0.34); thump(t, 170, 0.1, 0.38); for (let i = 0; i < 6; i++) tone(t + Math.random() * 0.05, 'sine', 2300 + Math.random() * 2600, 0.05 + Math.random() * 0.08, 0.07); for (let i = 0; i < 4; i++) tone(t + 0.2 + Math.random() * 0.35, 'sine', 2600 + Math.random() * 2400, 0.04, 0.035); },
    potBreakBig(t) { burstN(t, 2400, 0.6, 0.26, 0.7, 'highpass'); burstN(t, 520, 0.8, 0.22, 0.5); thump(t, 110, 0.2, 0.6); for (let i = 0; i < 8; i++) tone(t + Math.random() * 0.07, 'sine', 1700 + Math.random() * 2400, 0.06 + Math.random() * 0.1, 0.07); for (let i = 0; i < 6; i++) tone(t + 0.22 + Math.random() * 0.45, 'sine', 2200 + Math.random() * 2600, 0.04, 0.04); },
    potFloor(t) { thump(t, 95, 0.18, 0.5); burstN(t, 2800, 0.7, 0.2, 0.5, 'highpass'); burstN(t, 400, 0.8, 0.16, 0.3, 'lowpass'); for (let i = 0; i < 6; i++) tone(t + 0.04 + Math.random() * 0.3, 'sine', 2400 + Math.random() * 2400, 0.04, 0.045); },
    clink(t, p) { tone(t, 'sine', 3300 * (p || 1), 0.05, 0.05); tone(t, 'sine', 5100 * (p || 1), 0.03, 0.025); },
    coins(t) { for (let i = 0; i < 9; i++) { const f = 2900 + Math.random() * 1500; tone(t + i * 0.045 + Math.random() * 0.03, 'sine', f, 0.18, 0.05); tone(t + i * 0.045, 'sine', f * 1.51, 0.12, 0.025); } },
    coinHit(t, p) { const f = 3600 * (p || 1); tone(t, 'sine', f, 0.22, 0.05); tone(t, 'sine', f * 1.34, 0.15, 0.03); },
    splash(t) { const g = gain(0, sfx); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.32, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.38); const bp = filt('bandpass', 1800, 1.2, g); bp.frequency.setValueAtTime(1800, t); bp.frequency.exponentialRampToValueAtTime(520, t + 0.35); noise(t, t + 0.4, bp); },
    bell(t) { [1, 2.4, 3.9, 5.2].forEach((r, i) => tone(t, 'sine', 196 * r, 3.5 - i * 0.6, 0.12 / (i + 1))); },
    ko(t) { thump(t, 60, 0.8, 1); burstN(t, 200, 0.6, 0.8, 0.6, 'lowpass'); },
    thunder(t) { burstN(t, 2600, 0.5, 0.14, 0.22, 'highpass'); const g = gain(0, sfx); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.6, t + 0.1); g.gain.setTargetAtTime(0.0001, t + 0.7, 0.9); noise(t, t + 4.6, filt('lowpass', 150, 0.8, g)); thump(t + 0.04, 46, 1.8, 0.55); for (let i = 1; i < 4; i++) burstN(t + i * 0.5 + Math.random() * 0.25, 80 + Math.random() * 70, 0.7, 1, 0.32 / i, 'lowpass'); },
    rewind(t) { whoosh(t, 3400, 380, 0.42, 0.55); tone(t, 'sawtooth', 1800, 0.38, 0.04, 140); burstN(t + 0.3, 900, 0.8, 0.16, 0.18); },
    heart(t) { thump(t, 58, 0.2, 0.75); thump(t + 0.24, 52, 0.26, 0.6); },
    slowHit(t) { thump(t, 52, 1.3, 1); burstN(t, 260, 0.6, 1.1, 0.7, 'lowpass'); tone(t, 'sawtooth', 90, 0.7, 0.22, 28); burstN(t + 0.02, 1400, 0.8, 0.5, 0.18); }
  };
  function sfxPlay(name, p) { if (!A.ok || !ctx || ctx.state !== 'running') return; const f = SFX[name]; if (f) try { f(now() + 0.005, p); } catch (e) { } }
  // the same sounds, placed left or right (the jars come from both sides; a phone held sideways is stereo)
  function sfxPan(name, pan, p) {
    if (!A.ok || !ctx || ctx.state !== 'running') return; const f = SFX[name]; if (!f) return;
    if (!pan || !ctx.createStereoPanner) return sfxPlay(name, p);
    const keep = sfx; try { const n = ctx.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, pan)); n.connect(keep); sfx = n; f(now() + 0.005, p); } catch (e) { } finally { sfx = keep; }
  }

  /* ---------- judge voice ---------- */
  const SPEAK = { hajime: 'はじめ', yame: 'やめ', ippon: 'いっぽん', wasaari: 'わざあり', shobu: 'しょうぶあり', rei: 'れい', hantei: 'はんてい', aiuchi: 'あいうち', encho: 'えんちょうせん' };
  function speak(word) {
    if (!A.voice || !A.ok) return;
    const txt = SPEAK[word]; if (!txt) return;
    if (window.speechSynthesis && jaVoice) {
      try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.voice = jaVoice; u.lang = jaVoice.lang; u.rate = 1.05; u.pitch = 0.7; u.volume = Math.min(1, A.vSfx + 0.1); speechSynthesis.speak(u); return; } catch (e) { }
    }
    sfxPlay('judge');
  }

  /* ---------- ambience ---------- */
  let ambNodes = [], ambType = null, ambNext = 0;
  function setAmbience(type) {
    if (ambType === type) return; ambType = type;
    for (const n of ambNodes) { try { n.g.gain.setTargetAtTime(0.0001, now(), 0.4); const x = n; setTimeout(() => { try { x.s.stop(); x.g.disconnect(); } catch (e) { } }, 1500); } catch (e) { } }
    ambNodes = [];
    if (!A.ok || !type) return;
    const layer = (ftype, f, q, v, lfo) => { const g = gain(0, amb); g.gain.setTargetAtTime(v, now(), 0.8); const s = noise(now(), now() + 7200, filt(ftype, f, q, g)); if (lfo) { const l = ctx.createOscillator(); l.frequency.value = lfo; const lg = gain(v * 0.6, g.gain); l.connect(lg); l.start(); l.stop(now() + 7200); } ambNodes.push({ g, s }); };
    if (type === 'rain') { layer('highpass', 2500, 0.5, 0.12); layer('lowpass', 180, 0.7, 0.12, 0.05); }
    if (type === 'crowd') { layer('bandpass', 700, 0.8, 0.09, 0.13); layer('bandpass', 1600, 1.2, 0.04, 0.21); }
    if (type === 'garden' || type === 'temple' || type === 'birds' || type === 'mokuso') layer('lowpass', 400, 0.6, 0.05, 0.07);
    if (type === 'garden' || type === 'mokuso') layer('bandpass', 3200, 2, 0.015, 0.4);
    if (type === 'dojo') layer('bandpass', 500, 0.6, 0.025, 0.1);
    ambNext = now() + 1;
  }
  function ambTick() {
    if (!ambType || !ctx) return; const t = now(); if (t < ambNext) return;
    ambNext = t + 1.5 + Math.random() * 4;
    const T = ambType;
    if (T === 'garden' || T === 'birds' || T === 'mokuso' || (T === 'temple' && Math.random() < 0.3)) { const n = 2 + Math.floor(Math.random() * 4), f = 2600 + Math.random() * 1800; for (let i = 0; i < n; i++) tone(t + i * 0.09, 'sine', f * (1 + Math.random() * 0.2), 0.06, 0.04, f * 1.3); }
    if (T === 'temple' && Math.random() < 0.12) SFX.bell(t);
    if (T === 'mokuso' && Math.random() < 0.4) [2093, 2637, 3136, 3520].forEach((f, i) => { if (Math.random() < 0.6) tone(t + i * 0.12 + Math.random() * 0.1, 'sine', f, 1.6, 0.025); });
    if (T === 'dojo' && Math.random() < 0.2) burstN(t, 180, 4, 0.2, 0.05, 'bandpass');
    if (T === 'rain' && Math.random() < 0.08) { burstN(t, 90, 0.6, 2.5, 0.18, 'lowpass'); }
    if (T === 'rain' && Math.random() < 0.15) tone(t, 'sawtooth', 220 + Math.random() * 60, 0.5, 0.012);
  }

  function suspend() { try { if (ctx && ctx.state === 'running') ctx.suspend(); if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { } }
  function resume() { try { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') { const pr = ctx.resume(); if (pr && pr.catch) pr.catch(() => { }); } } catch (e) { } }

  build();
  Object.assign(A, { unlock, setVol, play, stop, sfx: sfxPlay, sfxPan, speak, setAmbience, suspend, resume, TRACKS, state: () => (ctx ? ctx.state : 'none') });
  K.Audio = A;
})(window.K88 = window.K88 || {});
