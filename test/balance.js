// node test/balance.js [matches] : bots play each other, prints length and win rates
const { Game } = require('../js/sim.js'); const D = process.argv[4] === undefined ? -1 : +process.argv[4]; // optional difficulty 0-2: left side stands in for the player
const PS = +process.argv[5] || 0; // which side the player stand-in is on
const N = +process.argv[2] || 24, S = +process.argv[3] || 0;
let q = S * 7919 + 1; const R = () => (q = (q * 16807) % 2147483647) / 2147483647; // seeded line-ups
const W = {}, len = []; let left = 0, tl = 0;
const t0 = Date.now(); for (let i = 0; i < N && Date.now() - t0 < 55000; i++) {
  const r = HERO_IDS.slice(); for (let k = r.length - 1; k > 0; k--) { const j = Math.floor(R() * (k + 1)); [r[k], r[j]] = [r[j], r[k]]; } const g = new Game({ teams: [r.slice(0, 3), r.slice(3, 6)], seed: S * 100003 + i * 977 + 5, ...(D >= 0 ? { player: { team: PS, slot: 0 }, diff: D } : {}) }); if (D >= 0) { g.player.bot = true; g.player.auto = true; g.levelBot(g.player); }
  let n = 0; while (!g.over && n++ < 30 * 60 * 30) { g.tick(); g.events.length = 0; for (const e of g.ents) if (!isFinite(e.x + e.z + e.hp)) throw Error('NaN ' + [r, i, e.x, e.z, e.hp, e.mhp, JSON.stringify(e.buffs), e.cmd && JSON.stringify([e.cmd.t, e.cmd.x, e.cmd.z])].join('|') +  + e.kind + e.type + (e.hero || '') + g.t); }
  if (!g.over) tl++; else { len.push(g.t / 60); if (!g.over.win) left++; }
  for (const h of g.heroes) { const w = W[h.hero] = W[h.hero] || { n: 0, w: 0, k: 0, d: 0, a: 0, lv: 0, cs: 0, it: 0, dm: 0 }; w.n++; w.w += g.over && g.over.win === h.team; w.k += h.k; w.d += h.d; w.a += h.a; w.lv += h.lvl; w.cs += h.cs; w.it += h.items.length; w.dm += h.dealt; }
}
len.sort((a, b) => a - b); console.log('matches', len.length + tl, 'of', N, 'unfinished', tl, 'left wins', left, 'len min/med/max', len[0]?.toFixed(1), len[len.length >> 1]?.toFixed(1), len.at(-1)?.toFixed(1));
for (const k in W) { const w = W[k], f = x => (x / w.n).toFixed(1); console.log(k.padEnd(7), 'win', (w.w / w.n * 100).toFixed(0) + '%', 'kda', f(w.k), f(w.d), f(w.a), 'lvl', f(w.lv), 'cs', f(w.cs), 'items', f(w.it), 'dmg', f(w.dm)); }
