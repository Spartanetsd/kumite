/* KUMITE '88 — fighters.js : original roster, looks, stats and fighting personalities */
'use strict';
(function (K) {
  // moves weights: jab gyk lp fk rh bk sw jk
  const W = (jab, gyk, lp, fk, rh, bk, sw, jk) => ({ jab, gyk, lp, fk, rh, bk, sw, jk });
  const ROSTER = [
    { id: 'kai', name: 'KAI MITSUDA', country: 'JP', arena: 'dojo', player: true,
      look: { build: 'normal', outfit: 'gi', hair: 'short', scar: 1, colors: { skin: '#e8b088', gi: '#f2f2ea', belt: '#f2f2ea', hair: '#1a1414' } },
      spd: 1, pow: 1, def: 1, vit: 1, sta: 1, walk: 1, bounce: 0.7,
      ai: { aggr: 0.55, patience: 0.5, counter: 0.5, defense: 0.5, feint: 0.2, combo: 0.5, jump: 0.15, chaos: 0.15, adapt: 1, range: 40, react: 0, moves: W(1, 1, 0.7, 1, 1, 0.6, 0.6, 0.4) } },
    { id: 'malone', name: 'RICK "BULL" MALONE', country: 'US', arena: 'hk',
      look: { build: 'tall', outfit: 'pants', hair: 'long', beard: 1, tape: 1, colors: { skin: '#e4a882', gi: '#e4a882', pants: '#3a5a9a', belt: '#5a3a1e', hair: '#5a3418' } },
      spd: 0.98, pow: 1.1, def: 0.95, vit: 1.08, sta: 0.95, walk: 1.08, bounce: 1,
      ai: { aggr: 0.92, patience: 0.12, counter: 0.15, defense: 0.25, feint: 0.05, combo: 0.6, jump: 0.2, chaos: 0.2, adapt: 0.6, range: 30, react: 2, moves: W(1.2, 1.4, 0.4, 1, 1, 0.5, 0.3, 0.6) } },
    { id: 'mori', name: 'TAKESHI MORI', country: 'JP', arena: 'garden',
      look: { build: 'normal', outfit: 'gi', hair: 'short', temples: '#9a9aa2', colors: { skin: '#e6ae84', gi: '#d42a1e', belt: '#1c1c1c', hair: '#141010' } },
      spd: 1, pow: 1, def: 1.05, vit: 1, sta: 1, walk: 0.98,
      ai: { aggr: 0.3, patience: 0.85, counter: 0.85, defense: 0.7, feint: 0.1, combo: 0.4, jump: 0.05, chaos: 0.08, adapt: 0.8, range: 46, react: -1, moves: W(1.1, 1.3, 0.6, 0.9, 0.8, 0.4, 0.5, 0.1) } },
    { id: 'sungho', name: 'KIM SUNG-HO', country: 'KR', arena: 'dawn',
      look: { build: 'light', outfit: 'gi', hair: 'spiky', colors: { skin: '#ecb890', gi: '#f6f6f6', pants: '#f6f6f6', belt: '#1c1c1c', hair: '#181418' } },
      spd: 1.13, pow: 0.9, def: 0.95, vit: 0.95, sta: 1.05, walk: 1.18, bounce: 1.6,
      ai: { aggr: 0.62, patience: 0.4, counter: 0.5, defense: 0.5, feint: 0.25, combo: 0.85, jump: 0.3, chaos: 0.2, adapt: 0.7, range: 38, react: -1, moves: W(1.2, 0.8, 0.8, 1.2, 1.4, 0.9, 0.5, 0.8) } },
    { id: 'oyama', name: 'DAICHI OYAMA', country: 'JP', arena: 'dojo',
      look: { build: 'heavy', outfit: 'gi', hair: 'knot', mustache: 1, heavyBelly: 1, colors: { skin: '#dca074', gi: '#2c2c36', belt: '#a01818', hair: '#141010' } },
      spd: 0.88, pow: 1.2, def: 1.06, vit: 1.18, sta: 1.1, walk: 0.82,
      ai: { aggr: 0.5, patience: 0.6, counter: 0.4, defense: 0.45, feint: 0.05, combo: 0.25, jump: 0.02, chaos: 0.1, adapt: 0.5, range: 40, react: 3, moves: W(0.5, 1, 0.4, 0.8, 1.2, 1.4, 1.2, 0.05) } },
    { id: 'lin', name: 'LIN WEI', country: 'CN', arena: 'temple',
      look: { build: 'light', outfit: 'tank', hair: 'pony', colors: { skin: '#eab68c', gi: '#1e1e26', pants: '#1e1e26', belt: '#c8202a', hair: '#100c0c' } },
      spd: 1.04, pow: 0.95, def: 1.18, vit: 1, sta: 1.15, walk: 1.02,
      ai: { aggr: 0.28, patience: 0.9, counter: 0.95, defense: 0.95, feint: 0.15, combo: 0.5, jump: 0.05, chaos: 0.05, adapt: 0.85, range: 44, react: -2, moves: W(1.3, 1, 1, 0.9, 0.6, 0.4, 0.7, 0.1) } },
    { id: 'tiago', name: 'TIAGO "JACARE" ROCHA', country: 'BR', arena: 'hk', ginga: 1,
      look: { build: 'light', outfit: 'pants', hair: 'locs', goatee: 1, colors: { skin: '#8a5634', gi: '#8a5634', pants: '#efe9dc', belt: '#2f9a4a', hair: '#140e0c' } },
      spd: 1.07, pow: 0.98, def: 0.94, vit: 0.98, sta: 1.12, walk: 1.14,
      ai: { aggr: 0.6, patience: 0.35, counter: 0.55, defense: 0.45, feint: 0.5, combo: 0.6, jump: 0.42, chaos: 0.6, adapt: 0.7, range: 40, react: 0, moves: W(0.5, 0.6, 0.5, 1, 1.2, 1.45, 1.45, 1.1) } },
    { id: 'krit', name: 'KRIT SOMCHAI', country: 'TH', arena: 'pit',
      look: { build: 'normal', outfit: 'shorts', hair: 'short', band: 1, wraps: 1, armbands: 1, colors: { skin: '#b97a4c', gi: '#b97a4c', pants: '#c41c24', belt: '#c41c24', hair: '#100c0c', accent: '#f0ece0' } },
      spd: 1.06, pow: 1.08, def: 0.98, vit: 1.02, sta: 1.08, walk: 1.08, bounce: 1.3,
      ai: { aggr: 0.7, patience: 0.3, counter: 0.4, defense: 0.4, feint: 0.45, combo: 0.6, jump: 0.3, chaos: 0.85, adapt: 0.5, range: 36, react: 0, moves: W(0.8, 0.9, 0.6, 1.3, 1.3, 1.1, 1, 1) } },
    { id: 'moreau', name: 'JEAN-PAUL MOREAU', country: 'FR', arena: 'final',
      look: { build: 'tall', outfit: 'gi', hair: 'flat', mustache: 1, colors: { skin: '#f0c4a0', gi: '#2a4cae', belt: '#1c1c1c', hair: '#c89a40' } },
      spd: 1.05, pow: 1.06, def: 1.06, vit: 1.08, sta: 1.1, walk: 1.04, bounce: 0.6,
      ai: { aggr: 0.55, patience: 0.65, counter: 0.75, defense: 0.75, feint: 0.4, combo: 0.7, jump: 0.15, chaos: 0.15, adapt: 1, range: 42, react: -2, moves: W(1, 1.1, 0.8, 1, 1.1, 0.8, 0.8, 0.4) } },
    { id: 'han', name: 'HAN TIESHAN', country: 'CN', arena: 'final', boss: true,
      look: { build: 'heavy', outfit: 'tank', hair: 'knot', beard: 1, colors: { skin: '#e0a878', gi: '#6a141c', pants: '#18181e', belt: '#d8b040', hair: '#0c0a0a' } },
      spd: 1.02, pow: 1.12, def: 1.06, vit: 1.16, sta: 1.2, walk: 0.96,
      ai: { aggr: 0.66, patience: 0.6, counter: 0.85, defense: 0.8, feint: 0.4, combo: 0.75, jump: 0.15, chaos: 0.2, adapt: 1.2, range: 40, react: -3, moves: W(0.9, 1.2, 0.8, 1, 1.2, 1.3, 1, 0.4) } }
  ];
  const BY_ID = {}; ROSTER.forEach(f => BY_ID[f.id] = f);
  const OPPONENTS = ['malone', 'mori', 'sungho', 'oyama', 'lin', 'tiago', 'krit', 'moreau', 'han'];
  const ALL = ROSTER.map(f => f.id);
  // strength order of a tournament card (weakest first, the iron mountain last)
  const RANK = { malone: 0, mori: 1, kai: 2, sungho: 3, oyama: 4, lin: 5, tiago: 5.5, krit: 6, moreau: 7, han: 8 };
  const byRank = (a, b) => (RANK[a] || 0) - (RANK[b] || 0);

  // A card of exactly eight different opponents, never the fighter you play.
  // Ten fighters minus you leaves nine: one of the early-round names sits this tournament out
  // (random when a dice is given, so every tournament draws a slightly different card).
  function ladder(playerId, rnd) {
    const ids = ALL.filter(id => id !== playerId).sort(byRank);
    while (ids.length > 8) {
      const pool = Math.min(4, ids.length - 1), i = rnd ? Math.floor(rnd() * pool) % pool : 0;
      ids.splice(i, 1);
    }
    return ids;
  }
  // the card exactly as versions up to 1.4 built it — keeps a tournament that is already under way unchanged
  function legacyLadder(playerId) {
    const OLD = ['malone', 'mori', 'sungho', 'oyama', 'lin', 'krit', 'moreau', 'han'];
    const ids = OLD.filter(id => id !== playerId);
    if (OLD.indexOf(playerId) >= 0) { ids.push('kai'); ids.sort(byRank); }
    return ids;
  }
  function validCard(card, playerId) {
    return Array.isArray(card) && card.length === 8 && card.every(id => BY_ID[id] && id !== playerId) && new Set(card).size === 8;
  }
  // Resolve a bout opponent. A same-id request is refused — no mirror clones, no "fights himself".
  function opponent(id, mine) {
    if (id && mine && id === mine) {
      const alt = ladder(mine).find(x => x !== mine);
      return BY_ID[alt] || BY_ID.kai;
    }
    return BY_ID[id];
  }

  // belt colours by rank index (white..black)
  const BELTS = ['#f2f2ea', '#f0d020', '#f08420', '#28a040', '#2856c8', '#7a4a22', '#141414'];

  function withBelt(def, rank) {
    if (!def.player) return def;
    const d = JSON.parse(JSON.stringify(def));
    d.look.colors.belt = BELTS[Math.max(0, Math.min(6, rank))];
    return d;
  }
  // P2 in a mirror match gets an alternate gi
  function altColors(def) {
    const d = JSON.parse(JSON.stringify(def));
    const c = d.look.colors;
    if (d.look.outfit === 'gi') { c.gi = c.gi === '#d42a1e' ? '#f2f2ea' : '#d42a1e'; if (c.pants) c.pants = c.gi; }
    else { c.pants = '#2a4cae'; c.gi = d.look.outfit === 'tank' ? '#2a4cae' : c.gi; }
    return d;
  }

  K.Fighters = { ROSTER, BY_ID, OPPONENTS, ALL, RANK, ladder, legacyLadder, validCard, opponent, BELTS, withBelt, altColors };
})(window.K88 = window.K88 || {});
