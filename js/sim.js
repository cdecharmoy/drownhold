/* Drownhold rules engine. No rendering here, so it also runs in Node for balance tests. */
if (typeof require !== 'undefined' && typeof window === 'undefined') Object.assign(globalThis, require('./data.js'));
const DT = 1 / 30;
const SIGHT = { hero: 15, tower: 15, core: 18, creep: 11, summon: 10, ward: 13 }; // how far each thing sees for its side
const WARD = { life: 120, every: 50, max: 2, reach: 9, spot: 5, bounty: 40 }; // wards are free: up to two in hand, one more every 50 s
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);
const HALF = MAP.base - 5;
const DEMO = { hero: -6, dummy: 1, wave: 7 }; // where the demo stands things, along the north causeway
const DUMMY = { name: 'Training dummy', role: 'Target', scale: 1, hp: 3000, hpL: 0, ad: 0, adL: 0, armor: 15, armorL: 0, ms: 0, as: 1, regen: 0, ab: [] };
const TP = { wait: 3, cd: 75 }; // teleport to your own towers: channel seconds, then recharge
const xpNeed = l => 90 + l * 46;

class Game {
  constructor({ teams, player = null, others = [], diff = 1, seed = 1, demo = null }) {
    this.demo = demo; this.seed = seed >>> 0; this.t = 0; this.next = 1; this.ents = []; this.projs = []; this.zones = []; this.timers = []; this.walls = []; this.events = []; this.wards = [];
    this.diff = diff; this.over = null; this.wave = 0; this.waveT = 6; this.kills = [0, 0]; this.lamp = [0, 0]; this.first = false;
    this.goal = [{ lane: 0, t: 0 }, { lane: 1, t: 0 }];
    this.towers = [];
    for (const team of [0, 1]) {
      const d = team ? 1 : -1;
      for (const lane of [0, 1]) for (const tier of [0, 1, 2]) {
        const x = d * TOWER_X[tier], z = laneZ(lane, x) + (lane ? 3 : -3);
        this.towers.push(this.add({ kind: 'tower', team, lane, tier, x, z, r: 1.5, hp: TOWER_HP[tier], ad: TOWER_AD[tier], as: .85, range: 10.5, armor: 30 }));
      }
      const c = this.add({ kind: 'core', team, x: d * MAP.base, z: 0, r: 3, hp: 6200, ad: 150, as: 1, range: 11, armor: 30, tier: 3 });
      this.towers.push(c); (this.cores = this.cores || [])[team] = c;
    }
    this.heroes = [];
    teams.forEach((ids, team) => ids.forEach((id, i) => {
      const D = HEROES[id], h = this.add({ pk: Object.fromEntries(D.ab.flatMap((A, k) => A.p ? [[A.p, k]] : [])), kind: 'hero', hero: id, D, team, slot: i, x: 0, z: 0, r: .8 * D.scale, hp: 1, ad: 1, as: 1, range: D.range, armor: 0, ms: D.ms });
      Object.assign(h, { lvl: 1, xp: 0, gold: 450, items: [], abl: [0, 0, 0, 0], cd: [0, 0, 0, 0], pts: 1, k: 0, d: 0, a: 0, cs: 0, dealt: 0, hitBy: {}, bot: ![player, ...others].some(q => q && q.team === team && q.slot === i), thinkT: this.rnd() * .3, streak: 0, wards: 1, wardT: WARD.every, lane: i % 2, cmd: { t: 'stop' }, queue: [], inb: [], ls: 0, cdr: 0, atkN: 0 });
      this.heroes.push(h); this.stats(h); h.hp = h.mhp; this.home(h); if (!h.bot && player.team === team && player.slot === i) { this.player = this.captain = h; } // lead: whose side the bots treat as the player's; the same on both devices online
    }));
    this.camps = CAMPS.map(([x, z, type, n]) => ({ x, z, type, n, t: 28, alive: 0, up: [false, false], back: [28, 28], list: [] }));
    for (const h of this.heroes) this.setPlan(h, h.bot && this.rnd() < .4 ? this.rnd() < .5 ? 'dmg1' : 'tank1' : 'std');
    this.boss = null; this.bossT = 0;
    for (const h of this.heroes) if (h.bot) this.levelBot(h);
    if (demo) this.demoSetup();
  }
  rnd() { let t = this.seed += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  add(o) { const e = Object.assign({ id: this.next++, buffs: [], atkT: 0, wind: 0, face: o.team ? Math.PI : 0, shield: 0, shieldT: 0, dead: false, vis: [true, true] }, o); e.mhp = e.hp; e.px = e.x; e.pz = e.z; this.ents.push(e); return e; }
  home(h) { if (this.demo) { const at = h.dummy ? DEMO.dummy : DEMO.hero; h.x = h.px = at; h.z = h.pz = laneZ(0, at); return; } h.x = h.px = (h.team ? 1 : -1) * (MAP.fountain - 1); h.z = h.pz = (h.slot - 1) * 2.4; }
  fx(t, o) { this.events.push(Object.assign({ e: t }, o)); }
  after(t, f) { this.timers.push({ t, f }); }

  /* ---- tide ---- */
  tide() { // 1 = high water, 0 = drained
    const c = TIDE.high + TIDE.low, p = this.t % c, k = TIDE.turn;
    if (p < TIDE.high - k) return p < k && this.t > c ? p / k : 1;
    if (p < TIDE.high) return (TIDE.high - p) / k;
    return 0;
  }
  tideNext() { const p = this.t % (TIDE.high + TIDE.low); return p < TIDE.high ? { low: false, t: TIDE.high - p } : { low: true, t: TIDE.high + TIDE.low - p }; }
  inBasin(e) { return (e.x / MAP.basinX) ** 2 + (e.z / MAP.basinZ) ** 2 < 1; }

  /* ---- passives bought with skill points ---- */
  pas(h, k, v) { const i = h && h.pk ? h.pk[k] : undefined; return i === undefined || !h.abl[i] ? 0 : v[h.abl[i] - 1]; }
  passives(h) { // the ones that work by themselves
    const near = (e, r) => !e.dead && dist(e, h) < r;
    const mourn = this.pas(h, 'mourn', [.1, .15, .2]); if (mourn) { this.area(h.team, h.x, h.z, 6, e => this.buff(e, 'slow', mourn, .25)); if (this.heroes.some(e => e.team !== h.team && near(e, 6 + e.r))) this.buff(h, 'guard', this.pas(h, 'mourn', [.1, .15, .2]), .25); }
    const held = this.pas(h, 'held', [.1, .14, .18]); if (held) this.buff(h, 'splash', this.pas(h, 'held', [18, 30, 42]), .25); if (held) for (const e of this.heroes) if (e.team === h.team && near(e, 6)) this.buff(e, 'guard', held, .25);
  }

  /* ---- buffs and stats ---- */
  buff(e, k, v, t, src) {
    if (e.kind === 'tower' || e.kind === 'core') return;
    if (e.boss && (k === 'stun' || k === 'root')) t *= .3;
    const b = e.buffs.find(b => b.k === k); if (b) { b.v = Math.max(b.v, v); b.t = Math.max(b.t, t); } else e.buffs.push({ k, v, t });
    if (k === 'stun' || k === 'root') { e.recall = 0; e.tp = null; if (k === 'stun') e.wind = 0; }
  }
  has(e, k) { for (const b of e.buffs) if (b.k === k) return b.v; return 0; }
  drop(e, k) { e.buffs = e.buffs.filter(b => b.k !== k); }
  stats(h) {
    const D = h.D, n = h.lvl - 1, s = { hp: D.hp + D.hpL * n, ad: D.ad + D.adL * n, ap: (D.ap || 0) + (D.apL || 0) * n, armor: D.armor + D.armorL * n, as: 0, ms: D.ms, regen: D.regen + .5 * n, ls: 0, cdr: 0 };
    const sp = SPIKES.filter(l => h.lvl >= l).length; s.hp += sp * 60; s.ad += sp * 5; s.ap += sp * 11; s.armor += sp * 2;
    const base = s.ad; h.ad0 = s.ad; h.ar0 = s.armor; // the hero's own, before items and boosts
    for (const i of h.items) { const I = ITEMS[i]; for (const k in s) if (I[k]) s[k] += I[k]; }
    const f = h.mhp ? h.hp / h.mhp : 1; h.mhp = s.hp; h.hp = Math.min(s.hp, f * s.hp);
    h.ad = s.ad * (this.lamp[h.team] > 0 ? 1.12 : 1); h.bad = h.ad - base * .4; h.ap = s.ap * (this.lamp[h.team] > 0 ? 1.12 : 1); h.armor = s.armor;
    h.as = D.as * (1 + s.as + .025 * n + this.has(h, 'as') + this.has(h, 'as2')); h.ms0 = s.ms; h.regen = s.regen; h.ls = s.ls; h.cdr = Math.min(.4, s.cdr);
    if (D.mana) { h.mm = (D.mana[0] + D.mana[1] * n) * (1 + this.has(h, 'brim')); h.mana = Math.min(h.mm, h.mana === undefined ? h.mm : h.mana); }
  }
  speed(e) {
    let m = e.kind === 'hero' ? e.ms0 : e.ms; m *= 1 + this.has(e, 'haste'); m *= 1 - this.has(e, 'slow');
    if (this.inBasin(e) && !this.has(e, 'dry') && !e.boss) m *= 1 - .4 * this.tide();
    return m;
  }

  /* ---- damage ---- */
  dmg(src, e, amt, kind) {
    if (e.dead || this.over) return 0;
    const own = src && src.owner ? src.owner : src;
    if (e.kind === 'tower' || e.kind === 'core') {
      if (kind !== 'atk') return 0;
      if (this.locked(e)) return 0;
      if (!this.ents.some(c => c.kind === 'creep' && c.team !== e.team && !c.dead && dist(c, e) < 13)) amt *= .3;
      if (src.kind === 'creep' && src.type === 'ram') amt *= 2.6;
    }
    if (kind !== 'tie') { // damage passed along a rope has already been through all of this
    if (own && own.amp > 1 && kind !== 'atk') amt *= own.amp;
    if (own && e.kind === 'hero' && e.hp < e.mhp * .5) amt *= 1 + this.pas(own, 'last', [.1, .18, .26]);
    if (own && own === src && kind === 'atk' && dist(own, e) > 5) amt *= 1 + this.pas(own, 'sight', [.1, .18, .26]);
    if (own && own === src && kind === 'atk') { const still = this.pas(own, 'still', [.12, .2, .28]); if (still && !this.heroes.some(o => o.team !== own.team && !o.dead && dist(o, own) < 6)) amt *= 1 + still; }
    if (own && own.stance && e.kind !== 'tower' && e.kind !== 'core') amt *= STANCE[own.stance][0]; if (e.stance) amt *= STANCE[e.stance][1];
    amt *= 100 / (100 + e.armor + this.plating(e)); amt *= 1 + this.has(e, 'vuln');
    if (e.kind === 'creep' && src && src.kind === 'tower') amt *= 1.5;
    if (e.boss) amt *= .85;
    }
    const g = this.has(e, 'guard'); if (g) { if (e.pot) e.pot.held += amt * g; amt *= 1 - g; }
    const real = amt;
    if (e.ledger) e.ledger.sum += real;
    if (e.hero === 'pell' && e.abl[1] && (kind === 'atk' || kind === 'abl') && !e.dead) this.plate(e);
    if (e.shield > 0) { const a = Math.min(e.shield, amt); e.shield -= a; amt -= a; if (e.shield <= 0) { e.shield = 0; if (e.onShield) { const f = e.onShield; e.onShield = null; f(0); } } }
    e.hp -= amt; e.hurtT = this.t;
    if (own && own.kind === 'hero') {
      if (e.kind === 'hero') { own.dealt += real; e.hitBy[own.id] = this.t; own.fightT = e.fightT = this.t; this.drawAggro(own, e); }
      if (kind === 'atk' && own.D.passive && own.D.passive.hunger) own.mana = Math.min(own.mm, own.mana + 8);
      if (kind === 'atk' && own.ls && src === own) this.heal(own, own, real * own.ls, true);
      if (kind === 'abl' && e.kind === 'hero' && own.items.includes('lens') && !(e.scT > this.t)) { e.scT = this.t + 1.5; this.dmg(own, e, e.mhp * .04, 'dot'); }
    } else if (e.kind === 'hero') e.towerHit = src && src.kind === 'tower' ? this.t : e.towerHit;
    if (e.kind === 'hero') { e.recall = 0; if (kind !== 'dot' && kind !== 'tie') this.drop(e, 'invis'); }
    if (e.kind === 'neutral' && own) { e.aggro = own; if (e.camp) for (const o of this.ents) if (o.camp === e.camp && !o.aggro) o.aggro = own; }
    this.fx('hit', { x: e.x, z: e.z, id: e.id, v: real, k: kind, by: own ? own.id : 0, tk: e.kind });
    if (own && own.D && own.D.passive && own.D.passive.toll && e.kind === 'hero' && (kind === 'atk' || kind === 'abl')) { this.coin(own, e, 1); own.gold += 3; }
    if (e.kind === 'hero' && own && own.kind === 'hero' && kind === 'abl') {
      const ink = this.pas(own, 'margin', [20, 32, 44]); if (ink && !(e.inkT > this.t)) { e.inkT = this.t + 3.2; this.drink(own, this.pas(own, 'margin', [12, 18, 24])); for (let i = 1; i <= 3; i++) this.after(i, () => { if (!e.dead) this.dmg(own, e, ink + .07 * own.ap, 'dot'); }); }
      const lit = this.pas(own, 'lit', [.06, .1, .14]); if (lit) { this.buff(e, 'vuln', lit, 3); this.buff(e, 'reveal', 1, 3); }
      const thread = this.pas(own, 'thread', [25, 40, 55]); if (thread && !(own.threadT > this.t)) { own.threadT = this.t + 3; const f = this.heroes.filter(o => o !== own && o.team === own.team && !o.dead && o.hp < o.mhp && dist(o, own) < 10).sort((p, q) => p.hp / p.mhp - q.hp / q.mhp)[0]; for (const o of f ? [own, f] : [own]) this.heal(own, o, thread + .1 * own.ap); if (f) this.fx('rope', { a: own.id, b: f.id, x: own.x, z: own.z, t: .8 }); }
    }
    const suit = e.hp > 0 && e.hp < e.mhp * .4 && !(e.suitT > this.t) ? this.pas(e, 'suit', [180, 280, 380]) : 0; if (suit) { e.suitT = this.t + this.pas(e, 'suit', [40, 34, 28]); e.shield = Math.max(e.shield, suit + .06 * e.mhp); e.shieldT = 4; e.onShield = null; this.fx('ring', { x: e.x, z: e.z, r: 3, c: 0xbfe9e4 }); }
    if (own && own.kind === 'hero' && e.kind === 'hero' && (kind === 'atk' || kind === 'abl')) { const q = this.pas(own, 'count', [.2, .32, .44]); if (q) { this.buff(own, 'as2', q, 2.5); this.buff(own, 'haste', this.pas(own, 'count', [.08, .12, .16]), 2.5); } }
    if (e.dummy) e.hp = Math.max(1, e.hp); // a training dummy never falls
    if (e.hp <= 0 && !e.dead) this.kill(e, own);
    if (kind !== 'tie') { const k = this.has(e, 'tied'); if (k && e.knot) for (const o of e.knot) if (o !== e && !o.dead && o.knot === e.knot && this.has(o, 'tied') && dist(o, e) < 14) this.dmg(src, o, real * k, 'tie'); }
    return real;
  }
  heal(src, e, v, quiet) { if (e.dead || e.kind === 'tower' || e.kind === 'core') return; const b = e.hp; e.hp = Math.min(e.mhp, e.hp + v); if (e.hp - b > 3 && !quiet) this.fx('heal', { x: e.x, z: e.z, id: e.id, v: e.hp - b }); }
  locked(e) { // outer tower first, then inner, then the core
    if (e.kind === 'core') return !this.towers.some(t => t.team === e.team && t.tier === 2 && t.dead);
    return e.tier > 0 && this.towers.some(t => t.team === e.team && t.lane === e.lane && t.tier === e.tier - 1 && !t.dead);
  }
  drawAggro(att, vic) { for (const t of this.towers) if (!t.dead && t.team === vic.team && dist(t, att) < t.range + att.r) { if (t.target !== att) { t.target = att; t.ramp = 0; } } }
  give(h, g, show) { h.gold += g; if (show) this.fx('gold', { id: h.id, x: h.x, z: h.z, v: Math.round(g) }); }
  xpTo(h, x) { if (h.lvl >= 12) return; h.xp += x; while (h.lvl < 12 && h.xp >= xpNeed(h.lvl)) { h.xp -= xpNeed(h.lvl); h.lvl++; h.pts++; this.stats(h); this.drink(h, h.D.mana ? h.D.mana[1] : 0); h.hp = Math.min(h.mhp, h.hp + 60); this.fx('level', { id: h.id, x: h.x, z: h.z, v: h.lvl }); if (SPIKES.includes(h.lvl)) this.fx('spike', { id: h.id, x: h.x, z: h.z, v: h.lvl }); if (h.bot || h.auto) this.levelBot(h); } }
  drink(h, v) { if (h.D.mana && !h.dead) h.mana = Math.min(h.mm, h.mana + v); } // give mana back
  canLevel(h, i) { return h.pts > 0 && h.abl[i] < 3 && (i < 3 || h.lvl >= [5, 8, 11][h.abl[3]]); }
  level(h, i) { if (!this.canLevel(h, i)) return false; h.abl[i]++; h.pts--; return true; }
  levelBot(h) { let g = 9; while (h.pts > 0 && g--) { if (this.level(h, 3)) continue; const o = h.order, zero = o.find(i => !h.abl[i]); if (zero !== undefined && this.level(h, zero)) continue; if (!o.some(i => this.level(h, i))) break; } }
  kill(e, by) {
    e.dead = true; e.hp = 0; e.deadT = this.t; const foe = e.team === 2 ? (by ? by.team : -1) : 1 - e.team;
    this.fx('die', { id: e.id, x: e.x, z: e.z, k: e.kind, type: e.type, boss: e.boss, team: e.team, by: by ? by.id : 0 });
    const near = this.heroes.filter(h => h.team === foe && !h.dead && dist(h, e) < 16);
    for (const h of near) if (dist(h, e) < 9) { const v = this.pas(h, 'feast', e.kind === 'hero' ? [90, 140, 190] : [6, 10, 14]); if (v) { this.drink(h, v); this.heal(h, h, v, e.kind !== 'hero'); } }
    if (e.kind === 'creep' || e.kind === 'neutral') {
      const g = e.gold * (1 + this.t / 900);
      for (const h of near) this.xpTo(h, e.xp / Math.max(1, near.length) * (near.length > 1 ? 1.35 : 1));
      for (const h of near) if (h !== by) this.give(h, g * .4);
      if (by && by.kind === 'hero') { by.cs++; this.give(by, g, true); this.drink(by, 12); }
      if (e.boss) { this.bossT = this.t + 9999; this.lamp[foe] = 75; for (const h of this.heroes) if (h.team === foe) { this.give(h, 160, true); this.xpTo(h, 120); } this.fx('say', { k: 'boss', team: foe }); }
    } else if (e.kind === 'hero') {
      e.heat = 0; e.d++; e.respawn = 5 + e.lvl * 1.7 + this.t / 90; e.buffs = []; e.dash = null; e.shield = 0; e.plateT = 0; e.recall = 0; e.tp = null;
      const helpers = this.heroes.filter(h => h.team === foe && e.hitBy[h.id] > this.t - 10); let killer = by && by.kind === 'hero' ? by : helpers.sort((a, b) => e.hitBy[b.id] - e.hitBy[a.id])[0];
      this.kills[foe]++; const w = t => this.heroes.reduce((n, h) => n + (h.team === t ? this.worth(h) : 0), 1), lead = clamp(w(e.team) / w(foe), .75, 1.6); // the side that is behind earns more
      const bounty = (190 + e.lvl * 12 + Math.min(4, e.streak) * 45) * lead; e.streak = 0;
      for (const h of new Set([killer, ...helpers])) if (h && h.D.mana) this.drink(h, h.mm * .2);
      if (killer) { killer.k++; killer.streak++; this.give(killer, bounty + (this.first ? 0 : 100), true); this.xpTo(killer, (70 + e.lvl * 22) * clamp(1 + (e.lvl - killer.lvl) * .15, .6, 1.6)); if (killer.hero === 'vesper') killer.cd[0] = 0; if (!killer.dead) this.heal(killer, killer, killer.mhp * this.pas(killer, 'last', [.15, .22, .3])); }
      for (const h of helpers) if (h !== killer) { h.a++; this.give(h, bounty * .5, true); this.xpTo(h, 50 + e.lvl * 14); }
      this.fx('kill', { by: killer ? killer.id : 0, id: e.id, team: foe, first: !this.first, streak: killer ? killer.streak : 0 }); this.first = true; e.hitBy = {};
    } else if (e.kind === 'tower') { for (const h of this.heroes) if (h.team === foe) { this.give(h, 130, true); this.xpTo(h, 60); } this.fx('say', { k: 'tower', team: foe, lane: e.lane }); }
    else if (e.kind === 'core') { this.over = { win: foe, t: this.t }; this.fx('over', { win: foe, x: e.x, z: e.z }); }
  }

  /* ---- shapes ---- */
  foes(team, e) { return !e.dead && e.team !== team; }
  area(team, x, z, r, f) { for (const e of this.ents.slice()) if (this.foes(team, e) && hyp(e.x - x, e.z - z) < r + e.r) f(e); }
  cone(h, a, r, deg, f) { const c = Math.cos(deg / 2 * Math.PI / 180); this.area(h.team, h.x, h.z, r, e => { const dx = e.x - h.x, dz = e.z - h.z, d = hyp(dx, dz) || 1; if (d < 1.6 || (dx * a.dx + dz * a.dz) / d > c - .08) f(e); }); }
  proj(p) { p.gone = 0; p.seen = new Set(); p.team = p.src.team; p.px = p.x; p.pz = p.z; p.id = this.next++; this.projs.push(p); return p; }
  zone(z) { z.id = this.next++; z.next = 0; z.t0 = z.t; this.zones.push(z); return z; }
  dash(e, dx, dz, d, sp, o = {}) { e.dash = Object.assign({ dx, dz, left: d, sp, seen: new Set() }, o); e.wind = 0; e.recall = 0; e.face = Math.atan2(dz, dx); if (o.trail || o.hop) this.fx('dash', { id: e.id, hop: o.hop, t: d / sp }); }
  knock(e, dx, dz, d, t) { if (e.dead || e.kind === 'tower' || e.kind === 'core' || e.boss || e.kind === 'summon') return; e.dash = { dx, dz, left: d, sp: d / t, seen: new Set(), forced: 1 }; e.wind = 0; e.recall = 0; e.tp = null; }
  /* ---- Keystone Plating ---- */
  plating(e) { return e.plateT > this.t ? e.plates * [4, 6, 8][e.abl[1] - 1] : 0; } // armour on top of h.armor
  plate(h) { // one plate per hit taken; the fifth raises a shield, which soaks that same hit
    h.plates = Math.min(5, (h.plateT > this.t ? h.plates : 0) + 1); h.plateT = this.t + 5;
    if (h.plates < 5 || h.cd[1] > 0 || h.onShield) return;
    const L = h.abl[1] - 1; h.cd[1] = h.D.ab[1].cd[L] * (1 - h.cdr); h.shield = Math.max(h.shield || 0, [90, 140, 190][L] + .3 * h.ap); h.shieldT = 4;
    this.fx('ring', { x: h.x, z: h.z, r: 2.2, c: 0xffd070 });
  }

  salt(h, e, v) { if (e.dead || e.kind === 'tower' || e.kind === 'core') return; const n = (e.saltU > this.t ? e.saltN : 0) + 1; e.saltN = n % 3; e.saltU = this.t + 6; const crust = e.kind === 'hero' ? this.pas(h, 'crust', [40, 65, 90]) : 0; if (crust && !h.dead) { const c = crust + .1 * h.ap; if (h.shield < c * 3) h.shield = Math.min(c * 3, h.shield + c); h.shieldT = 4; h.onShield = null; } if (n === 3) { this.fx('boom', { x: e.x, z: e.z, r: 1.8, c: 0xffffff }); this.dmg(h, e, v, 'abl'); } }

  votives(h) { return this.zones.filter(z => z.kind === 'votive' && z.src === h && z.t > 0); }
  votive(h, x, z, L, t) { const l = this.votives(h); if (l.length > 2) l.sort((a, b) => a.t - b.t)[0].t = 0; this.fx('puff', { x, z, r: 1.4, c: 0xd8b0ff }); this.zone({ x, z, r: 2.6, t, team: h.team, src: h, kind: 'votive', tick: .5, foe: e => this.dmg(h, e, ([24, 38, 52][L] + .1 * h.ap) * .5, 'dot'), end: z => this.lastLight(h, z) }); }
  lastLight(h, z) { const v = this.pas(h, 'wake', [45, 70, 95]); if (!v) return; this.fx('boom', { x: z.x, z: z.z, r: 3.4, c: 0xb878ff }); if (!h.dead) this.heal(h, h, this.pas(h, 'wake', [15, 25, 35])); this.area(h.team, z.x, z.z, 3.4, e => { this.dmg(h, e, v + .3 * h.ap, 'abl'); this.buff(e, 'slow', .3, 1.5); }); }
  tie(g, v, t) { g = g.filter(e => !e.dead); if (g.length < 2) return; for (const e of g) { this.drop(e, 'tied'); this.buff(e, 'tied', v, t); e.knot = g; } for (let i = 1; i < g.length; i++) this.fx('rope', { a: g[i - 1].id, b: g[i].id, x: g[i].x, z: g[i].z, t }); if (g.length > 2) this.fx('rope', { a: g[g.length - 1].id, b: g[0].id, x: g[0].x, z: g[0].z, t }); }
  close(h, from, r, skip) { let b = null, bd = r; for (const e of this.ents) { if (e.dead || e.team === h.team || e === from || e.kind === 'tower' || e.kind === 'core' || skip && skip.has(e.id) || !e.vis[h.team]) continue; const d = dist(from, e) - e.r + (e.kind === 'hero' ? -2 : 0); if (d < bd) { bd = d; b = e; } } return b; } // nearest enemy, heroes first
  arc(h, from, e, v, n, fade) { const seen = new Set(); while (e && n-- > 0) { seen.add(e.id); this.fx('zap', { x0: from.x, z0: from.z, x: e.x, z: e.z }); this.dmg(h, e, v, 'abl'); v *= fade; from = e; e = this.close(h, from, 6, seen); } }
  coins(h, e) { return e.coinU > this.t && e.coinBy === h ? e.coinN : 0; }
  coin(h, e, n) { if (e.dead || e.kind !== 'hero') return; e.coinN = Math.min(8, this.coins(h, e) + n); e.coinBy = h; e.coinU = this.t + 8; }

  /* ---- Jewel Blade ---- */
  cyclone(h, e, L, seen) { // a thrown sword whirls round a hero, leaps to any other close by, and leaves them bleeding
    if (e.dead || seen.has(e.id)) return; seen.add(e.id); const t = [.5, 1, 1.5][L];
    this.zone({ x: e.x, z: e.z, r: 1.8, t, team: h.team, src: h, follow: e, kind: 'cyclone', tick: .25, foe: o => { if (o !== e) return; this.dmg(h, e, [38, 48, 58][L] + .25 * h.ad + .15 * h.ap, 'abl');
      for (const n of this.heroes) if (n.team !== h.team && !n.dead && !seen.has(n.id) && dist(n, e) < 5) { this.fx('zap', { x0: e.x, z0: e.z, x: n.x, z: n.z }); this.cyclone(h, n, L, seen); } } });
    this.after(t, () => { if (!e.dead) this.zone({ x: e.x, z: e.z, r: 1.2, t, team: h.team, src: h, follow: e, kind: 'bleed', tick: .25, foe: o => { if (o === e) this.dmg(h, e, [12, 18, 24][L] + .1 * h.ad, 'dot'); } }); });
  }
  trails() { // the path run after planting the sword, and the swords that burst out of it
    for (const h of this.heroes) { const T = h.trail; if (!T) continue; if (h.dead) { h.trail = null; continue; }
      T.t -= DT; const a = T.pts[T.pts.length - 1], d = hyp(h.x - a[0], h.z - a[1]);
      if (d >= .8 || (T.t <= 0 && d > .2)) { if (d < 8) this.fx('mark', { x: h.x, z: h.z, x0: a[0], z0: a[1], t: Math.max(0, T.t) + .5 }); T.pts.push([h.x, h.z]); }
      if (T.t <= 0) { h.trail = null; this.after(.5, () => this.erupt(h, T.pts, T.L)); } }
  }
  erupt(h, pts, L) {
    const segs = pts.length > 1 ? pts.slice(1).map((b, i) => [pts[i], b]).filter(([a, b]) => hyp(b[0] - a[0], b[1] - a[1]) < 8) : [[pts[0], [pts[0][0] + .01, pts[0][1]]]];
    this.fx('erupt', { pts }); const v = [3, 4, 5][L] * h.ad;
    for (const e of this.ents.slice()) if (this.foes(h.team, e) && e.kind !== 'tower' && e.kind !== 'core' && segs.some(([a, b]) => segD(e.x, e.z, a, b) < 1.3 + e.r)) this.dmg(h, e, v, 'abl');
  }

  /* ---- casting ---- */
  cost(h, i) { const c = h.D.mana && h.D.ab[i].mp; return c ? c[Math.max(0, h.abl[i] - 1)] : 0; }
  ready(h, i) { return !h.dead && h.abl[i] > 0 && h.D.ab[i].type !== 'passive' && !(this.cost(h, i) > h.mana) && h.cd[i] <= 0 && !h.dash && !this.has(h, 'stun') && !this.has(h, 'hush') && !this.over; }
  aim(h, i, x, z) { // turn a world point into a legal aim
    const A = h.D.ab[i]; let dx = x - h.x, dz = z - h.z, d = hyp(dx, dz); if (d < .01) { dx = Math.cos(h.face); dz = Math.sin(h.face); d = 1; }
    dx /= d; dz /= d; const m = A.type === 'point' ? Math.min(d, A.range) : d; return { dx, dz, x: h.x + dx * m, z: h.z + dz * m };
  }
  autoAim(h, i) { // best target for a tap
    const A = h.D.ab[i], R = A.range || A.r || 8, ok = e => this.foes(h.team, e) && e.vis[h.team] && dist(h, e) < R + e.r + (A.type === 'point' ? A.r * .5 : 0) && e.kind !== 'tower' && e.kind !== 'core';
    const c = this.ents.filter(ok); let best = null, bs = 1e9;
    for (const e of c) { const s = dist(h, e) + (e.kind === 'hero' ? -30 + e.hp / e.mhp * 6 : e.boss ? -10 : 0); if (s < bs) { bs = s; best = e; } }
    return best;
  }
  lead(h, e, i) { const a = h.D.ab[i].ai, t = a.speed ? dist(h, e) / a.speed : (a.delay || 0); const vx = (e.x - e.px) / DT, vz = (e.z - e.pz) / DT; return [e.x + vx * t * .85, e.z + vz * t * .85]; }
  cast(h, i, x, z, unit) {
    if (!this.ready(h, i)) return false; const A = h.D.ab[i], L = h.abl[i] - 1;
    if (x === undefined) { const e = unit || this.autoAim(h, i); if (e) [x, z] = this.lead(h, e, i); else { x = h.x + Math.cos(h.face) * (A.range || 1) * .7; z = h.z + Math.sin(h.face) * (A.range || 1) * .7; } unit = e; }
    const a = this.aim(h, i, x, z);
    if (A.type === 'unit') { const c = this.heroes.filter(e => this.foes(h.team, e) && e.vis[h.team] && dist(h, e) < A.range + 1).sort((p, q) => hyp(p.x - x, p.z - z) - hyp(q.x - x, q.z - z)); a.unit = unit && c.includes(unit) ? unit : c[0]; if (!a.unit) return false; }
    if (A.type !== 'self') h.face = Math.atan2(a.dz, a.dx);
    h.cd[i] = A.cd[L] * (1 - h.cdr); h.recall = 0; h.tp = null; h.wind = 0; if (i !== 2 || h.hero !== 'vesper') this.drop(h, 'invis');
    if (h.items.includes('baro')) this.buff(h, 'haste', .2, 1.5);
    if (h.D.mana) { h.amp = h.D.passive && h.D.passive.hunger ? 1 + .2 * h.mana / h.mm : 1; h.mana -= this.cost(h, i); }
    if (h.D.passive && h.D.passive.stoke) { h.amp = 1; if (h.heat >= 3) { h.heat = 0; h.amp = 1.3; this.fx('stoked', { id: h.id, x: h.x, z: h.z }); } else h.heat = (h.heat || 0) + 1; }
    const over = this.pas(h, 'over', [.1, .14, .18]); if (over) { this.buff(h, 'haste', over, 3); this.buff(h, 'splash', this.pas(h, 'over', [12, 22, 32]) + .25 * h.ap, 3); }
    this.fx('cast', { id: h.id, i, x: h.x, z: h.z }); this.tremor(h); A.cast(this, h, L, a); return true;
  }

  tremor(h) { // Torvald's passive: the ground answers every ability
    const v = this.pas(h, 'tremor', [30, 50, 70]); if (!v) return; const t = this.pas(h, 'tremor', [.4, .55, .7]);
    this.fx('boom', { x: h.x, z: h.z, r: 3, c: 0xb08a55 }); this.area(h.team, h.x, h.z, 3, e => { if (e.kind === 'tower' || e.kind === 'core') return; this.dmg(h, e, v + .15 * h.ap, 'abl'); this.buff(e, 'stun', 1, t); });
  }

  /* ---- shop ---- */
  price(h, id) { const I = ITEMS[id]; return I.cost - (I.from && h.items.includes(I.from) ? ITEMS[I.from].cost : 0); }
  sell(h, k) { const id = h.items[k]; if (!id || h.inb.some(o => o.up)) return; h.items.splice(k, 1); h.gold += Math.round(ITEMS[id].cost * .6); this.stats(h); }
  /* Orders: queue items ahead, each is paid for as soon as there is gold, then flown out to the hero */
  worth(h) { return h.gold + h.items.concat(h.inb.map(o => o.id)).reduce((n, i) => n + ITEMS[i].cost, 0); }
  buildFor(h) { const own = h.items.concat(h.inb.map(o => o.id)), out = []; let room = 6 - own.length; for (const id of PLANS[h.hero][h.plan].build) { let k = own.indexOf(id); if (k >= 0) { own.splice(k, 1); continue; } const f = ITEMS[id].from; k = f ? own.indexOf(f) : -1; if (k >= 0) own.splice(k, 1); else { if (room < 1) continue; room--; if (f) out.push(f); } out.push(id); } return out; }
  setPlan(h, k) { h.plan = k; h.order = PLANS[h.hero][k].order.slice(); h.queue = this.buildFor(h); if (!this.t) h.stance = k; } // free to change mid-match: owned items and spent points stay
  static preview(id, k) { // a hero's numbers at level 12 with a plan's full build
    const D = HEROES[id], h = { D, team: 0, lvl: 12, items: PLANS[id][k].build.slice(), buffs: [] }; Game.prototype.stats.call({ lamp: [0, 0], has: () => 0 }, h); return { hp: Math.round(h.mhp), armor: Math.round(h.armor), dps: Math.round(h.ad * h.as), ap: Math.round(h.ap) }; }
  order(h, id) { const f = ITEMS[id].from; if (id === 'boots' && (h.items.includes('boots') || h.queue.includes('boots') || h.inb.some(o => o.id === 'boots'))) return false; if (f) { const all = h.items.concat(h.inb.map(o => o.id), h.queue), have = all.filter(i => i === f).length, used = h.queue.filter(i => ITEMS[i].from === f).length; if (have <= used) h.queue.push(f); } h.queue.push(id); return true; }
  unorder(h, k) { h.queue.splice(k, 1); }
  full(h, id) { const f = ITEMS[id].from; return h.items.length + h.inb.length >= 6 && !(f && h.items.includes(f)); }
  orders(h) {
    for (const o of h.inb) if ((o.t -= DT) <= 0) { const f = ITEMS[o.id].from, k = o.up ? h.items.indexOf(f) : -1; if (k >= 0) h.items[k] = o.id; else h.items.push(o.id); this.stats(h); this.fx('buy', { id: h.id, item: o.id }); } if (h.inb.length) h.inb = h.inb.filter(o => o.t > 0);
    const id = h.queue[0]; if (!id) return; const f = ITEMS[id].from; if (f && h.inb.some(o => o.id === f) || h.inb.some(o => o.up) || this.full(h, id)) return; const p = this.price(h, id); if (h.gold < p) return;
    h.gold -= p; h.queue.shift(); const bx = (h.team ? 1 : -1) * MAP.fountain, t = h.dead || h.inBase ? 1 : clamp(hyp(h.x - bx, h.z) / 30, 1.5, 6); h.inb.push({ id, t, up: !!(f && h.items.includes(f)) }); this.fx('courier', { id: h.id, t, item: id });
  }

  /* ---- movement ---- */
  step(e, tx, tz, sp, stop = .1) {
    let dx = tx - e.x, dz = tz - e.z, d = hyp(dx, dz); if (d <= stop) return true; dx /= d; dz /= d;
    const obs = this.obst(e); // steer round circles ahead of us
    for (const o of obs) { const ox = o.x - e.x, oz = o.z - e.z, f = ox * dx + oz * dz, R = this.girth(o, e) + .15; if (f <= 0 || f > Math.min(d, R + 3)) continue; const s = ox * -dz + oz * dx; if (Math.abs(s) < R && hyp(tx - o.x, tz - o.z) > R - .3) { const g = s > 0 || (s === 0 && e.id & 1) ? -1 : 1, od = hyp(ox, oz) || 1, tx2 = -oz / od * -g, tz2 = ox / od * -g, sgn = tx2 * dx + tz2 * dz < -.2 ? -1 : 1, w = clamp((R + 3 - od) / 3, .25, 1); dx = dx * (1 - w) + tx2 * w * sgn; dz = dz * (1 - w) + tz2 * w * sgn; const q = hyp(dx, dz) || 1; dx /= q; dz /= q; break; } }
    const m = Math.min(sp * DT, d); e.x += dx * m; e.z += dz * m; e.moving = this.t; e.face = turn(e.face, Math.atan2(dz, dx), 14 * DT); return false;
  }
  slide(e, dx, dz, sp) { // the stick: go where it points, and glide along whatever is in the way
    const obs = this.obst(e), m = sp * DT, d = hyp(dx, dz) || 1; dx /= d; dz /= d;
    for (const a of [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.5, -1.5]) { const c = Math.cos(a), s = Math.sin(a), x = dx * c - dz * s, z = dx * s + dz * c;
      if (obs.every(o => { const R = this.girth(o, e), px = e.x + x * .5 - o.x, pz = e.z + z * .5 - o.z; return px * px + pz * pz >= R * R || px * x + pz * z > 0; })) { e.x += x * m; e.z += z * m; e.moving = this.t; e.face = turn(e.face, Math.atan2(z, x), 14 * DT); return; } }
  }
  girth(o, e) { return o.tree ? o.r * .5 + e.r * .7 : o.r + e.r; } // a trunk stops you, not the whole crown
  obst(e) { const l = near(e.x, e.z).slice(); for (const t of this.towers) if (!t.dead && t !== e && Math.abs(t.x - e.x) < 8) l.push(t); for (const w of this.walls) if (w.team !== e.team) l.push(w); return l; }
  walk(e, tx, tz, stop) { // go around forests instead of into them
    if (Nav.clear(e.x, e.z, tx, tz)) { e.path = null; return this.step(e, tx, tz, this.speed(e), stop); }
    if (!e.path || !e.path.length || hyp(e.pathX - tx, e.pathZ - tz) > 2.5 || this.t > e.pathT) { e.path = Nav.path(e.x, e.z, tx, tz, this.tide()); e.pathX = tx; e.pathZ = tz; e.pathT = this.t + 1.5; }
    const p = e.path; while (p.length > 1 && Nav.clear(e.x, e.z, p[1][0], p[1][1])) p.shift(); if (!p.length) return this.step(e, tx, tz, this.speed(e), stop); if (this.step(e, p[0][0], p[0][1], this.speed(e), .4)) { p.shift(); if (!p.length && hyp(e.x - tx, e.z - tz) < 3) return true; } return false;
  }
  settle(e) {
    for (const o of this.obst(e)) { const dx = e.x - o.x, dz = e.z - o.z, d = hyp(dx, dz) || .01, R = this.girth(o, e); if (d < R) { e.x = o.x + dx / d * R; e.z = o.z + dz / d * R; } }
const q = edge(e.x, e.z); if (q > .975) { e.x *= .975 / q; e.z *= .975 / q; }
  }

  /* ---- teleport to your own towers ---- */
  canTp(h) { return !h.dead && !this.over && !h.dash && !(h.tpAt > this.t) && !this.has(h, 'stun') && !this.has(h, 'root'); }
  teleport(h, id) { // no tower given: call it off
    if (id === undefined) { h.tp = null; return false; }
    const w = this.towers.find(t => t.id === id && t.team === h.team && !t.dead); if (!w || !this.canTp(h)) return false;
    h.tp = { id, t: TP.wait }; h.cmd = { t: 'stop' }; h.wind = 0; h.recall = 0; h.hold = false; this.fx('tp', { id: h.id, x: h.x, z: h.z, to: id, t: TP.wait }); return true;
  }
  channel(h) {
    const w = this.towers.find(t => t.id === h.tp.id && !t.dead); if (!w) { h.tp = null; return; }
    if ((h.tp.t -= DT) > 0) return; const d = h.team ? 1 : -1, [x, z] = Nav.free(w.x + d * (w.r + 2), w.z + (h.slot - 1) * 1.4);
    this.fx('puff', { x: h.x, z: h.z, r: 2.4, c: 0x9fe8ff }); h.x = h.px = x; h.z = h.pz = z; h.tp = null; h.tpAt = this.t + TP.cd; h.cmd = { t: 'stop' }; h.path = null; this.visT = 0; this.fx('tpin', { id: h.id, x, z });
  }
  botTp(h, hpf) { // skip the long walk: to the front tower of their causeway
    if (h.tpAt > this.t || hpf < .7 || this.t < 40) return false; const lane = h.goLane !== undefined ? h.goLane : h.lane, dir = h.team ? -1 : 1;
    const w = this.towers.filter(t => t.team === h.team && !t.dead && t.kind === 'tower' && t.lane === lane).sort((a, b) => b.x * dir - a.x * dir)[0];
    if (!w || dist(h, w) < 48 || w.x * dir - h.x * dir < 20 || this.heroes.some(e => e.team !== h.team && !e.dead && e.vis[h.team] && dist(e, h) < 16)) return false;
    return this.teleport(h, w.id);
  }

  /* ---- attacking ---- */
  inRange(e, t) { return dist(e, t) <= e.range + e.r * .5 + t.r; }
  canSee(e, t) { return e.team === 2 || t.vis[e.team]; }
  swing(e, t) { // start an attack; the hit lands after a short wind-up
    if (e.atkT > 0 || e.wind > 0) return; e.wind = e.kind === 'hero' ? Math.min(.2, .28 / e.as) : .25; e.windOn = t; e.atkT = 1 / e.as; e.face = Math.atan2(t.z - e.z, t.x - e.x); e.recall = 0; this.fx('swing', { id: e.id });
  }
  land(e) {
    const t = e.windOn; e.windOn = null; if (!t || t.dead) return; let v = e.ad;
    if (e.kind === 'tower' || e.kind === 'core') { if (t.kind === 'hero') { e.ramp = Math.min(4, (e.ramp || 0) + 1); v *= .8 + e.ramp * .3; } else e.ramp = 0; }
    if (e.kind === 'hero' && e.hero === 'jewel' && e.abl[2] && t.kind !== 'tower' && t.kind !== 'core' && (e.cut = (e.cut || 0) + 1) % 3 === 0) { v *= [2, 3, 4][e.abl[2] - 1]; this.fx('crit', { x: t.x, z: t.z, id: e.id }); }
    if (e.kind === 'hero') { this.drop(e, 'invis'); const am = this.has(e, 'ambush'); if (am) { v += am; this.drop(e, 'ambush'); this.fx('slash', { x: t.x, z: t.z }); } e.atkN++; if (e.items.includes('trowel') && e.atkN % 3 === 0) v += 45; }
    const jolt = e.charge >= 100 && t.kind !== 'tower' && t.kind !== 'core'; if (jolt) { e.charge = 0; const v = this.pas(e, 'wet', [20, 35, 50]); if (v) this.heal(e, e, v); }
    const boil = this.pas(e, 'boiler', [.05, .08, .11]); if (boil) { e.pn = e.pu > this.t ? Math.min(4, e.pn + 1) : 1; e.pu = this.t + 4; this.buff(e, 'as2', boil * e.pn, 4); this.heal(e, e, this.pas(e, 'boiler', [5, 8, 11]), true); }
    const rime = e.kind === 'hero' ? this.has(e, 'rime') : 0; if (rime) v += [14, 24, 34][rime - 1];
    const spl = this.has(e, 'splash'), hit = () => { this.dmg(e, t, v, 'atk'); if (rime) this.buff(t, 'slow', [.2, .28, .36][rime - 1], 1.5); const thirst = e.kind === 'hero' && e.hero === 'jewel' ? this.has(e, 'thirst') : 0; if (thirst && t.kind !== 'tower' && t.kind !== 'core') this.heal(e, e, e.mhp * [.02, .03, .04][thirst - 1] * (t.kind === 'hero' ? 1 : 1 / 3)); if (jolt) this.arc(e, e, t, 30 + e.lvl * 8 + .25 * e.bad + .2 * e.ap, 3, .8); if (e.kind === 'hero' && e.items.includes('anchor')) this.buff(t, 'slow', .22, 1.2); if (e.type === 'stumpjaw' && (e.atkN = (e.atkN || 0) + 1) % 4 === 0) { this.buff(t, 'stun', 1, .7); this.fx('boom', { x: t.x, z: t.z, r: 2.2, c: 0x9a7a4a }); } if (spl) { this.fx('boom', { x: t.x, z: t.z, r: 2.3, c: 0xff8a3a }); this.area(e.team, t.x, t.z, 2.5, o => this.dmg(e, o, spl, 'abl')); } };
    if (e.range > 3.5) this.projs.push({ id: this.next++, src: e, team: e.team, x: e.x, z: e.z, px: e.x, pz: e.z, homing: t, speed: e.kind === 'tower' || e.kind === 'core' ? 22 : 24, kind: rime ? 'needle' : e.kind === 'hero' ? 'shot-' + e.hero : 'shot-' + (e.type || e.kind), hit }); else hit();
  }
  nearest(e, r, f) { let b = null, bd = r; for (const o of this.ents) { if (o.dead || o.team === e.team || !this.canSee(e, o)) continue; const d = dist(e, o) - o.r; if (d < bd && (!f || f(o))) { bd = d; b = o; } } return b; }

  /* ---- main tick ---- */
  tick() {
    this.t += DT; const T = this.t;
    for (const e of this.ents) { e.px = e.x; e.pz = e.z; } for (const p of this.projs) { p.px = p.x; p.pz = p.z; }
    if (this.over) { this.runFx(); return; }
    if ((this.visT = (this.visT || 0) - DT) <= 0) { this.visT = .2; this.vision(); }
    for (const k of [0, 1]) if (this.lamp[k] > 0) this.lamp[k] -= DT;
    if (this.demo) this.demoTick(); else { this.waveT -= DT; if (this.waveT <= 0) { this.waveT = 26; this.spawnWave(); } this.neutrals(); }
    this.lamps(); for (const h of this.heroes) this.orders(h);
    this.flip = !this.flip; for (const e of this.flip ? this.ents.slice() : this.ents.slice().reverse()) { // alternate order so neither side acts first
      if (this.over) break;
      if (e.dead) { if (e.kind === 'hero') { e.respawn -= DT; if (e.respawn <= 0) this.revive(e); } continue; }
      for (const b of e.buffs) b.t -= DT; if (e.buffs.some(b => b.t <= 0)) e.buffs = e.buffs.filter(b => b.t > 0);
      if (e.shield > 0 && (e.shieldT -= DT) <= 0) { const l = e.shield, f = e.onShield; e.shield = 0; e.onShield = null; if (f) f(l); }
      if (e.atkT > 0) e.atkT -= DT;
      if (e.dash) { this.runDash(e); continue; }
      const stun = this.has(e, 'stun');
      if (stun) continue;
      if (e.dummy || this.demo && (e.kind === 'tower' || e.kind === 'core')) continue; // demo: the dummy and the towers never act
      if (e.wind > 0) { e.wind -= DT; if (e.wind <= 0) this.land(e); }
      if (e.kind === 'hero') this.hero(e); else if (e.kind === 'creep') this.creep(e); else if (e.kind === 'neutral') this.neutral(e); else this.turret(e);
      if (e.ms) this.settle(e);
    }
    this.separate(); this.runFx();
    if (this.ents.length > 40 || T % 5 < DT) this.ents = this.ents.filter(e => !e.dead || e.kind === 'hero' || e.kind === 'core' || e.kind === 'tower' || T - e.deadT < .1);
  }
  runFx() {
    this.trails(); for (const w of this.walls) w.t -= DT; this.walls = this.walls.filter(w => w.t > 0);
    const due = this.timers.filter(q => (q.t -= DT) <= 0); if (due.length) { this.timers = this.timers.filter(q => q.t > 0); for (const q of due) q.f(); }
    for (const p of this.projs) this.runProj(p); this.projs = this.projs.filter(p => !p.done);
    for (const z of this.zones) {
      z.t -= DT; if (z.follow) { z.x = z.follow.x; z.z = z.follow.z; if (z.follow.dead) z.t = 0; }
      if ((z.next -= DT) <= 0) { z.next += z.tick; for (const e of this.ents.slice()) { if (e.dead || e.kind === 'tower' || e.kind === 'core') continue; let ins; if (z.rect) { const [ux, uz, l, w] = z.rect, a = e.x - z.x, b = e.z - z.z; ins = Math.abs(a * ux + b * uz) < l && Math.abs(-a * uz + b * ux) < w; } else ins = hyp(e.x - z.x, e.z - z.z) < z.r + e.r * .5; if (!ins) continue; if (e.team === z.team) { if (z.ally && e.kind !== 'summon') z.ally(e); } else if (z.foe) z.foe(e); } }
    }
    const gone = this.zones.filter(z => z.t <= 0 && z.end); this.zones = this.zones.filter(z => z.t > 0); for (const z of gone) z.end(z);
  }
  runProj(p) {
    const st = p.speed * DT; if (p.src.kind !== 'tower' && p.src.kind !== 'core') for (const w of this.walls) if (w.shots && w.team !== p.team && hyp(w.x - p.x, w.z - p.z) < w.r + .25 + st / 2) { p.done = 1; this.fx('puff', { x: p.x, z: p.z, r: .7, c: 0x9fd4ff }); return; } // a dropped gate stops shots
    if (p.homing) { const t = p.homing; if (t.dead) { p.done = 1; return; } const dx = t.x - p.x, dz = t.z - p.z, d = hyp(dx, dz); if (d < st + t.r * .6) { p.done = 1; p.hit(); return; } p.x += dx / d * st; p.z += dz / d * st; p.dx = dx / d; p.dz = dz / d; return; }
    if (p.ret) { const dx = p.src.x - p.x, dz = p.src.z - p.z, d = hyp(dx, dz) || 1; if (d < st + .6) { p.done = 1; if (p.ally && !p.src.dead) p.ally(p.src); return; } p.dx = dx / d; p.dz = dz / d; }
    p.x += p.dx * st; p.z += p.dz * st; p.gone += st;
    for (const e of this.ents.slice()) { if (e.dead || p.seen.has(e.id) || e.kind === 'tower' || e.kind === 'core') continue; if (hyp(e.x - p.x, e.z - p.z) > p.r + e.r) continue; if (e.team === p.team) { if (p.ally && e.kind === 'hero' && e !== p.src) { p.seen.add(e.id); p.ally(e); } continue; } p.seen.add(e.id); p.hit(e, p); if (!p.pierce || (p.pierce === 'creeps' && e.kind === 'hero')) { p.done = 1; return; } }
    if (p.gone >= p.range && !p.ret) { if (p.back) { p.ret = 1; p.seen.clear(); } else p.done = 1; }
  }
  runDash(e) {
    const d = e.dash, m = Math.min(d.left, d.sp * DT); e.x += d.dx * m; e.z += d.dz * m; d.left -= m; if (d.hit) this.area(e.team, e.x, e.z, d.r, o => { if (!d.seen.has(o.id) && o.kind !== 'tower' && o.kind !== 'core') { d.seen.add(o.id); d.hit(o); } });
    if (!d.hop) this.settle(e); if (d.left <= .001) { if (d.hop) { const f = Nav.free(e.x, e.z); e.x = f[0]; e.z = f[1]; this.settle(e); } if (e.dash === d) e.dash = null; if (d.end) d.end(); }
  }
  separate() { const c = this.ents.filter(e => !e.dead && (e.kind === 'creep' || e.kind === 'neutral' || e.kind === 'hero')); for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const a = c[i], b = c[j], dx = b.x - a.x; if (dx > 2 || dx < -2) continue; const dz = b.z - a.z, R = (a.r + b.r) * .85, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue; if ((a.kind === 'hero') !== (b.kind === 'hero') && a.team === b.team) continue; const d = Math.sqrt(d2) || .01, p = (R - d) * .25, ux = d2 ? dx / d : 1, uz = d2 ? dz / d : 0; const wa = a.kind === 'hero' || a.boss ? .3 : 1, wb = b.kind === 'hero' || b.boss ? .3 : 1; a.x -= ux * p * wa; a.z -= uz * p * wa; b.x += ux * p * wb; b.z += uz * p * wb; } }
  reedOf(e) { for (let i = 0; i < REEDS.length; i++) if (hyp(e.x - REEDS[i][0], e.z - REEDS[i][1]) < REEDS[i][2]) return i; return -1; }
  /* ---- sight: each side sees only what its heroes, wrights, towers and wards can see ---- */
  watchers(team) { const l = this.ents.filter(e => e.team === team && !e.dead && SIGHT[e.kind]); for (const w of this.wards) if (w.team === team) l.push(w); return l; }
  spies(o, x, z) { // trees block the view, except from up on a tower or a ward
    const r = SIGHT[o.kind], d = hyp(o.x - x, o.z - z); return d < r && (d < 3.5 || o.kind === 'tower' || o.kind === 'core' || o.kind === 'ward' || !Nav.wood(o.x, o.z, x, z)); }
  vision() {
    const list = this.ents.filter(e => !e.dead); for (const e of list) e.reed = e.kind === 'hero' ? this.reedOf(e) : -1;
    for (const team of [0, 1]) {
      const eyes = this.watchers(team);
      for (const e of list) { if (e.kind === 'tower' || e.kind === 'core') continue; if (e.team === team || this.has(e, 'reveal')) { e.vis[team] = true; continue; } if (this.has(e, 'invis')) { e.vis[team] = false; continue; }
        e.vis[team] = eyes.some(o => e.reed < 0 ? this.spies(o, e.x, e.z) : ((o.kind === 'hero' || o.kind === 'ward') && o.reed === e.reed) || dist(o, e) < 2.6); }
      for (const w of this.wards) w.vis[team] = w.team === team || this.heroes.some(h => h.team === team && !h.dead && dist(h, w) < WARD.spot);
      for (const c of this.camps) if (eyes.some(o => this.spies(o, c.x, c.z))) { if (!c.alive && c.up[team]) c.back[team] = this.t + 60; c.up[team] = c.alive > 0; if (!c.alive && c.back[team] <= this.t) c.back[team] = this.t + 10; }
    }
  }
  campUp(c, team) { return c.up[team] || this.t > c.back[team]; } // what a side believes, from what it last saw
  ward(h, x, z) {
    if (h.dead || h.wards < 1 || this.over) return false; let dx = x - h.x, dz = z - h.z; const d = hyp(dx, dz), k = d > WARD.reach ? WARD.reach / d : 1; const [wx, wz] = Nav.free(h.x + dx * k, h.z + dz * k);
    const w = { id: this.next++, kind: 'ward', team: h.team, by: h, x: wx, z: wz, t: WARD.life, vis: [h.team === 0, h.team === 1] }; w.reed = this.reedOf(w); this.wards.push(w); h.wards--; h.recall = 0; this.visT = 0; this.fx('ward', { id: h.id, x: wx, z: wz }); return true;
  }
  lamps() { // recharge, burn down, and get kicked over by enemy heroes
    for (const h of this.heroes) if (h.wards < WARD.max && (h.wardT -= DT) <= 0) { h.wards++; h.wardT = WARD.every; }
    if (!this.wards.length) return; for (const w of this.wards) { w.t -= DT; const k = this.heroes.find(h => h.team !== w.team && !h.dead && dist(h, w) < 1.7); if (k) { w.t = 0; this.give(k, WARD.bounty, true); this.fx('unward', { id: k.id, x: w.x, z: w.z, by: w.by.id }); } } this.wards = this.wards.filter(w => w.t > 0);
  }
  spawnWave() {
    const w = this.wave++, g = 1 + w * .055 + Math.max(0, w - 16) * .07; this.fx('wave', { n: w });
    for (const team of [0, 1]) for (const lane of [0, 1]) { const d = team ? 1 : -1, ty = ['hauler', 'hauler', 'hauler', 'slinger', 'slinger']; if (w % 3 === 2) ty.push('ram'); if (w > 18) ty.push('ram', 'hauler');
      ty.forEach((type, i) => { const L = this.lamp[team] > 0 ? 1.25 : 1; this.add({ ...this.creepStats(type, g * L), kind: 'creep', type, team, lane, x: d * (HALF + i * .5), z: laneZ(lane, HALF) + (i % 3 - 1) * 1.1, lookT: i * .07 }); }); }
  }
  creep(e) {
    const dir = e.team ? -1 : 1;
    if (this.demo) { e.target = this.player.dead || this.reedy(e, this.player) ? null : this.player; if (!e.target) return; }
    else if ((e.lookT -= DT) <= 0) { e.lookT = .35; const t = e.target; if (!t || t.dead || dist(e, t) > 9.5 || t.kind !== 'creep' || !this.canSee(e, t)) e.target = this.nearest(e, 7.5, o => o.kind === 'creep' || o.kind === 'summon') || this.nearest(e, 7.5, o => (o.kind === 'tower' || o.kind === 'core') && !this.locked(o)) || this.nearest(e, 6, o => o.kind === 'hero' && !this.reedy(e, o)); }
    if (e.wind > 0) return; const t = e.target;
    if (t && !t.dead) { if (this.inRange(e, t)) { this.swing(e, t); return; } if (!this.has(e, 'root')) this.step(e, t.x, t.z, this.speed(e), 0); return; }
    if (this.has(e, 'root')) return;
    const nx = e.x + dir * 4; if (nx * dir > HALF) this.step(e, dir * MAP.base, 0, this.speed(e)); else this.step(e, nx, laneZ(e.lane, nx), this.speed(e));
  }
  reedy(e, o) { return !o.vis[e.team]; }
  neutrals() {
    const T = this.t; for (const c of this.camps) {
      if (c.alive) { c.alive = 0; for (const e of c.list) if (!e.dead) c.alive++; if (!c.alive) c.t = 60; continue; }
      if ((c.t -= DT) > 0) continue; const g = 1 + T / 480, W = WILD[c.type]; c.alive = c.n; c.list = [];
      for (let i = 0; i < c.n; i++) { const a = i / c.n * 6.283 + 1, q = c.n > 1 ? 1.3 : 0, x = c.x + Math.cos(a) * q, z = c.z + Math.sin(a) * q; c.list.push(this.add({ kind: 'neutral', type: c.type, team: 2, camp: c, x, z, hx: x, hz: z, r: W[7], hp: W[0] * g, ad: W[1] * g, as: W[2], range: W[3], gold: W[4], xp: W[5], armor: W[6], ms: W[8], face: Math.atan2(-c.z, -c.x) })); }
    }
    const low = this.tide() === 0; if (low && !this.wasLow) { this.fx('say', { k: 'low' }); const g = 1 + T / 420; this.boss = this.add({ kind: 'neutral', boss: 1, type: 'lampback', team: 2, x: 0, z: 0, hx: 0, hz: 0, r: 2.2, hp: 2300 * g, ad: 95 * g, as: .7, range: 3, gold: 60, xp: 160, armor: 25, ms: 4.5 }); }
    if (!low && this.wasLow) { this.fx('say', { k: 'high' }); if (this.boss && !this.boss.dead) { this.boss.dead = true; this.boss.deadT = T; this.fx('sink', { id: this.boss.id, x: this.boss.x, z: this.boss.z }); } this.boss = null; } this.wasLow = low;
  }
  neutral(e) {
    const t = e.aggro, leash = e.boss ? 11 : 9; if (t && (t.dead || !this.canSee(e, t) || hyp(e.x - e.hx, e.z - e.hz) > leash || hyp(t.x - e.hx, t.z - e.hz) > leash + 4)) { e.aggro = null; }
    if (e.aggro) { if (e.wind > 0) return; if (this.inRange(e, t)) this.swing(e, t); else if (!this.has(e, 'root')) this.step(e, t.x, t.z, this.speed(e), 0); }
    else { if (hyp(e.x - e.hx, e.z - e.hz) > .4) this.step(e, e.hx, e.hz, this.speed(e) * 1.4); e.hp = Math.min(e.mhp, e.hp + e.mhp * .12 * DT); }
  }
  turret(e) {
    if (e.kind === 'summon' && ((e.life -= DT) <= 0 || e.owner.dead && e.life < 8)) { e.dead = true; e.deadT = this.t; this.fx('puff', { x: e.x, z: e.z, r: 1.6, c: 0xe8dcc0 }); return; }
    if (e.kind === 'core' || e.kind === 'tower') { if (this.t - (e.hurtT || -99) > 12) e.hp = Math.min(e.mhp, e.hp + 6 * DT); }
    let t = e.target; if (!t || t.dead || !this.inRange(e, t) || (t.kind === 'hero' && !t.vis[e.team])) { e.ramp = 0; t = e.target = this.nearest(e, e.range, o => (o.kind === 'creep' || o.kind === 'summon') && this.inRange(e, o)) || this.nearest(e, e.range, o => o.kind === 'hero') || (e.kind === 'summon' ? this.nearest(e, e.range, o => o.kind !== 'neutral' && !((o.kind === 'tower' || o.kind === 'core') && this.locked(o))) : null); }
    if (t) this.swing(e, t);
  }
  revive(h) { h.dead = false; this.stats(h); h.hp = h.mhp; if (h.D.mana) h.mana = h.mm; h.cmd = { t: 'stop' }; h.target = null; h.atk = null; this.home(h); this.fx('revive', { id: h.id, x: h.x, z: h.z }); }

  /* ---- demo: try one hero against a dummy or random waves ---- */
  demoSetup() {
    const h = this.player; h.queue = []; h.gold = 30000; h.auto = true; this.home(h);
    if (this.demo === 'dummy') { // counts as an enemy hero, so every ability works on it
      const d = this.add({ pk: {}, kind: 'hero', dummy: true, hero: 'dummy', D: DUMMY, team: 1, slot: 0, x: 0, z: 0, r: 1, hp: 1, ad: 0, as: 1, range: 0, armor: 0, ms: 0 });
      Object.assign(d, { lvl: 1, xp: 0, gold: 0, items: [], abl: [0, 0, 0, 0], cd: [0, 0, 0, 0], pts: 0, k: 0, d: 0, a: 0, cs: 0, dealt: 0, hitBy: {}, bot: false, streak: 0, wards: 0, wardT: WARD.every, lane: 0, cmd: { t: 'stop' }, queue: [], inb: [], ls: 0, cdr: 0, atkN: 0 });
      this.stats(d); d.hp = d.mhp; this.home(d); this.heroes.push(d);
    }
    this.demoLevel(5);
  }
  demoLevel(n) { // any level from 1 to 12, points spent for you
    const h = this.player; Object.assign(h, { lvl: 1, xp: 0, pts: 1, abl: [0, 0, 0, 0], cd: [0, 0, 0, 0] });
    while (h.lvl < Math.min(12, n)) { h.lvl++; h.pts++; }
    this.levelBot(h); this.demoReset();
  }
  demoReset() { // full health and mana, nothing on cooldown
    const h = this.player; h.cd = [0, 0, 0, 0]; this.stats(h); if (!h.dead) { h.hp = h.mhp; if (h.D.mana) h.mana = h.mm; } h.wards = WARD.max;
  }
  demoTick() {
    const h = this.player; h.gold = 30000; if (h.dead) { h.respawn = Math.min(h.respawn, 3); for (const e of this.ents) if (e.kind === 'creep' && !e.dead) { e.dead = true; e.deadT = this.t; } } // no waiting for you where you come back
    if (this.demo === 'dummy') { const d = this.heroes[1]; if (this.t - (d.hurtT || -9) > 3 && !d.dash) { d.hp = d.mhp; d.buffs = []; this.home(d); } return; }
    if (this.ents.some(e => e.kind === 'creep' && !e.dead)) { this.waveT = 3; return; }
    if ((this.waveT -= DT) <= 0) this.demoWave();
  }
  demoWave() { // a random mix, tougher as you level
    const n = (a, b) => a + Math.floor(this.rnd() * (b - a + 1)), list = [...Array(n(2, 5)).fill('hauler'), ...Array(n(1, 3)).fill('slinger'), ...Array(n(0, 1)).fill('ram')], g = 1 + (this.player.lvl - 1) * .12;
    this.fx('wave', { n: this.wave++ });
    list.forEach((type, i) => { const x = DEMO.wave + i % 2; const c = this.creepStats(type, g); c.ad *= .6; this.add({ ...c, kind: 'creep', type, team: 1, lane: 0, x, z: laneZ(0, x) + (i % 3 - 1) * 1.4, lookT: 0 }); });
  }
  creepStats(type, g) { const B = { hauler: [380, 17, 1.8, 24, 38, 16], slinger: [240, 25, 7, 20, 34, 0], ram: [820, 38, 2.4, 52, 70, 30] }[type]; return { r: type === 'ram' ? .95 : .6, hp: B[0] * g, ad: B[1] * g, range: B[2], as: type === 'ram' ? .6 : .85, gold: B[3], xp: B[4], armor: B[5], ms: 4.4 }; }

  /* ---- heroes ---- */
  hero(h) {
    this.stats(h); for (let i = 0; i < 4; i++) if (h.cd[i] > 0) h.cd[i] -= DT;
    if (h.D.passive && h.D.passive.static) { if (h.lx !== undefined) h.charge = Math.min(100, (h.charge || 0) + Math.min(1, hyp(h.x - h.lx, h.z - h.lz)) * 3 * (1 + this.pas(h, 'wet', [.3, .6, .9]))); h.lx = h.x; h.lz = h.z; } // about five seconds of walking
    if (h.charge >= 100) { const run = this.pas(h, 'wet', [.08, .12, .16]); if (run) this.buff(h, 'haste', run, .25); }
    this.passives(h);
    h.gold += 2.1 * DT * (h.bot && this.captain && h.team !== this.captain.team ? [.65, .8, 1][this.diff] : 1); const fx = (h.team ? 1 : -1) * MAP.fountain; h.inBase = hyp(h.x - fx, h.z) < 7; if (h.inBase) h.stance = h.plan; // a change of strategy settles in at home
    h.hp = Math.min(h.mhp, h.hp + (h.regen * (this.t - (h.hurtT || -9) > 6 ? 2.2 : 1) + (h.inBase ? h.mhp * .16 : 0)) * DT);
    if (h.D.mana) h.mana = Math.min(h.mm, h.mana + (h.D.mana[2] + h.D.mana[3] * (h.lvl - 1) + (h.inBase ? h.mm * .2 : 0)) * DT);
    if (hyp(h.x + fx, h.z) < 7) { h.towerHit = this.t; this.dmg({ kind: 'core', team: 1 - h.team, id: 0 }, h, 500 * DT, 'dot'); if (h.dead) return; }
    if (h.bot) { if ((h.thinkT -= DT) <= 0) { h.thinkT = [.5, .34, .22][h.team === (this.captain ? this.captain.team : -1) ? 1 : this.diff] * (.8 + this.rnd() * .4); this.think(h); if (h.dead) return; if (h.dash) return; } }
    if (h.recall > 0) { h.recall -= DT; if (h.recall <= 0) { h.recall = 0; this.fx('puff', { x: h.x, z: h.z, r: 2.4, c: 0xffffff }); this.home(h); h.cmd = { t: 'stop' }; this.fx('revive', { id: h.id, x: h.x, z: h.z }); } return; }
    if (h.tp) { this.channel(h); return; }
    if (h.wind > 0) return; const c = h.cmd, root = this.has(h, 'root');
    if (c.t === 'dir') { // touch stick or keys, with optional held attack
      if (h.hold) { const t = this.pick(h); if (t && this.inRange(h, t) && h.atkT <= 0) { this.swing(h, t); return; } }
      if (!root) this.slide(h, c.dx, c.dz, this.speed(h) * (c.m || 1)); return;
    }
    if (h.hold && c.t === 'stop') { const t = this.pick(h, h.range + 6); if (t) { if (this.inRange(h, t)) this.swing(h, t); else if (!root) this.walk(h, t.x, t.z, .1); } return; }
    if (c.t === 'move') { if (root) return; if (this.walk(h, c.x, c.z, .25)) h.cmd = { t: 'stop' }; return; }
    if (c.t === 'attack') { const t = c.on; if (!t || t.dead || !t.vis[h.team]) { h.cmd = { t: 'stop' }; return; } if (this.inRange(h, t)) this.swing(h, t); else if (!root) this.walk(h, t.x, t.z, 0); return; }
    if (c.t === 'stop' && !h.bot && !this.has(h, 'invis')) { const t = this.pick(h); if (t && t.kind !== 'neutral' && this.inRange(h, t)) this.swing(h, t); }
  }
  pick(h, r) { // sensible default target
    r = r || h.range + 1.5; if (h.focus && !h.focus.dead && h.focus.vis[h.team] && dist(h, h.focus) < r + 3) return h.focus; let b = null, bs = 1e9; for (const e of this.ents) { if (e.dead || e.team === h.team || !e.vis[h.team]) continue; const d = dist(h, e) - e.r; if (d > r) continue; if ((e.kind === 'tower' || e.kind === 'core') && this.locked(e)) continue; const last = e.kind === 'creep' && e.hp < h.ad * 1.1 * 100 / (100 + e.armor); const s = d + (e.kind === 'hero' ? -12 : last ? -9 : e.kind === 'creep' ? e.hp / e.mhp * 2 : e.kind === 'neutral' ? (e.aggro ? 0 : 8) : 5); if (s < bs) { bs = s; b = e; } } return b;
  }

  /* ---- bots ---- */
  power(h) { return (h.hp + h.shield) / h.mhp * (1 + h.lvl * .13 + h.items.length * .1) + (h.abl[3] && h.cd[3] <= 0 ? .25 : 0); }
  underTower(h, x, z, pad = .8) { return this.towers.find(t => !t.dead && t.team !== h.team && hyp(t.x - x, t.z - z) < t.range + pad + h.r); }
  go(h, x, z) { h.cmd = { t: 'move', x, z }; }
  think(h) {
    const T = this.t, team = h.team, dir = team ? -1 : 1, hx = -dir * (MAP.fountain - 1), hpf = h.hp / h.mhp;
    if (h.recall > 0 || h.tp) return; const mf = h.D.mana ? h.mana / h.mm : 1; if (h.inBase && (hpf < .92 || mf < .8)) { this.go(h, hx, 0); return; }
    const foes = this.heroes.filter(e => e.team !== team && !e.dead && e.vis[team] && dist(e, h) < 14), pals = this.heroes.filter(e => e.team === team && !e.dead && dist(e, h) < 12);
    let fp = 0, pp = 0; for (const e of foes) fp += this.power(e); for (const e of pals) pp += this.power(e); const own = this.towers.some(t => !t.dead && t.team === team && dist(t, h) < 10); if (own) pp += .7; const adv = fp ? pp / fp : 9;
    const near = foes.slice().sort((a, b) => dist(a, h) - dist(b, h))[0], nd = near ? dist(near, h) : 99, tw = this.underTower(h, h.x, h.z), tank = tw && this.ents.filter(c => c.kind === 'creep' && c.team === team && !c.dead && dist(c, tw) < tw.range).length;
    // run for it
    if (hpf < .27 || (hpf < .45 && adv < .75 && nd < 12) || (h.fleeT > T && hpf < .6)) { if (hpf < .27) h.fleeT = T + 3; this.useKit(h, near, 'flee', adv); if (h.dash) return; if (nd > 13 && !tw && T - (h.hurtT || -9) > 2.2) { h.recall = 4; h.cmd = { t: 'stop' }; this.fx('recall', { id: h.id }); return; } this.go(h, hx, h.z * .8); return; }
    if (tw && (T - (h.towerHit || -9) < 1.2 || !tank) && !(near && near.hp / near.mhp < .2 && hpf > .5)) { this.go(h, h.x - dir * 8, h.z); this.useKit(h, near, 'poke', adv); return; }
    // fight
    let tgt = null, bs = 1e9; for (const e of foes) { const s = dist(e, h) * .9 + e.hp / e.mhp * 9; if (s < bs) { bs = s; tgt = e; } }
    if (h.trail && tgt) { const q = Math.atan2(h.z - tgt.z, h.x - tgt.x) + 1.5; this.go(h, tgt.x + Math.cos(q) * 1.4, tgt.z + Math.sin(q) * 1.4); return; }
    if (tgt) {
      const d = dist(tgt, h) || .01, dive = this.underTower(h, tgt.x, tgt.z, -h.range + 1), low = tgt.hp / tgt.mhp < .35; const brave = h.team === (this.captain ? this.captain.team : -1) ? .92 : [1.35, .92, .85][this.diff];
      if ((adv > brave || (low && adv > .6)) && (!dive || (low && hpf > .55)) && d < 13) { this.useKit(h, tgt, 'fight', adv); if (h.dash) return; const kite = h.range > 5 && d < h.range * .55 && h.atkT > .15; if (kite && !this.has(h, 'root')) this.go(h, h.x - (tgt.x - h.x) / d * 4, h.z - (tgt.z - h.z) / d * 4); else h.cmd = { t: 'attack', on: tgt }; return; }
      this.useKit(h, tgt, 'poke', adv); if (h.dash) return; if (this.inRange(h, tgt) && h.atkT <= 0 && !tw) { h.cmd = { t: 'attack', on: tgt }; return; } if (d < 8 && adv < .7) { this.go(h, h.x - dir * 6, h.z); return; }
    }
    if (mf < .12 && hpf < .7 && nd > 16 && !tw && T - (h.hurtT || -9) > 3 && T > 90) { h.recall = 4; h.cmd = { t: 'stop' }; this.fx('recall', { id: h.id }); return; } // dry and hurt: go home
    // the Lampback
    const G = this.goal[team]; if (T > G.t) this.plan(team); if (G.boss && this.boss && !this.boss.dead && hpf > .5) { const b = this.boss, help = this.heroes.filter(e => e.team === team && !e.dead && dist(e, b) < 13).length; if (dist(h, b) > h.range + 5) { this.go(h, b.x - dir * (h.range > 5 ? 6 : 4), b.z + (h.slot - 1) * 3); return; } if (help >= 2 || b.hp < b.mhp * .4 || h.lvl > 8) { this.useKit(h, b, 'farm', adv); h.cmd = { t: 'attack', on: b }; return; } }
    // lane work
    if (!foes.length && this.botTp(h, hpf)) return;
    if (!foes.length && !h.inBase) { // wards: break theirs, place ours
      const bad = this.wards.find(w => w.team !== team && w.vis[team] && dist(w, h) < 7); if (bad && !this.underTower(h, bad.x, bad.z)) { this.go(h, bad.x, bad.z); return; }
      if (h.wards > 0 && T > 25) { const s = LOOKOUTS.find(s => hyp(s[0] - h.x, s[1] - h.z) < WARD.reach + 3 && s[0] * dir > -39 && !this.wards.some(w => w.team === team && hyp(w.x - s[0], w.z - s[1]) < 9)); if (s) this.ward(h, s[0], s[1]); }
    }
    const lane = h.goLane !== undefined ? h.goLane : h.lane, mine = this.ents.filter(c => c.kind === 'creep' && c.team === team && !c.dead && c.lane === lane), fr = mine.reduce((m, c) => Math.max(m, c.x * dir), -99), tws = this.towers.filter(t => t.team === team && !t.dead && (t.kind === 'core' || t.lane === lane)), hold = Math.max(...tws.map(t => t.x * dir));
    const prey = this.ents.filter(c => !c.dead && c.kind === 'creep' && c.team !== team && c.vis[team] && dist(c, h) < h.range + 6 && !this.underTower(h, c.x, c.z, -h.range + .5));
    let last = null; for (const c of prey) if (c.hp < h.ad * 1.15 * 100 / (100 + c.armor) && (!last || dist(c, h) < dist(last, h))) last = c; if (last) { h.cmd = { t: 'attack', on: last }; return; }
    if (prey.length >= 3) this.useKit(h, prey.sort((a, b) => dist(a, h) - dist(b, h))[1], 'clear', adv); if (h.dash) return;
    const bld = this.towers.find(t => !t.dead && t.team !== team && !this.locked(t) && dist(t, h) < h.range + 9 && this.ents.filter(c => c.kind === 'creep' && c.team === team && !c.dead && dist(c, t) < t.range - 1).length >= 2);
    if (bld && !(bld.target === h) && adv > .8) { h.cmd = { t: 'attack', on: bld }; return; }
    if (prey.length) { h.cmd = { t: 'attack', on: prey.sort((a, b) => a.hp - b.hp)[0] }; return; }
    let gx = Math.max(fr > -90 ? fr - (h.range > 5 ? 3.5 : 1.2) : hold - 1, Math.min(hold - 1, fr > -90 ? 99 : hold)); if (fr < hold - 8) gx = hold - 1; let wx = gx * dir, wz = laneZ(lane, wx); if (this.underTower(h, wx, wz, .6) && mine.filter(c => c.x * dir > gx - 3).length < 3) { wx -= dir * 7; wz = laneZ(lane, wx); }
    if (!foes.length && hpf > .55 && h.lvl > 1 && T > (h.noWild || 0)) { // farm the forest between waves
      const roam = h.slot === 2 && fr < 90 && T < 420, R = roam ? 32 : 16; let c = null, cd = R; for (const k of this.camps) { if (!this.campUp(k, team) || k.x * dir > 8 || (k.type === 'stumpjaw' && h.lvl < 4) || (k.type === 'mosshorn' && h.lvl < 2)) continue; const d = hyp(k.x - h.x, k.z - h.z); if (d < cd) { cd = d; c = k; } }
      if (c && (fr < hold || roam || c.list.some(e => e.aggro === h))) { const e = c.list.filter(e => !e.dead && e.vis[team]).sort((a, b) => a.hp - b.hp)[0]; if (e && dist(e, h) < 9) { this.useKit(h, e, 'farm', adv); if (h.dash) return; h.cmd = { t: 'attack', on: e }; } else this.go(h, c.x, c.z); return; }
    }
    if (Math.abs(h.z - wz) > 28 && Math.abs(h.x) < HALF && Math.sign(h.z) !== Math.sign(wz) && h.x * dir > -39 && !h.inBase) { wx = -dir * 47; wz = 0; } // cross over behind our own line
    this.go(h, wx + (h.slot - 1) * .8, wz + (h.slot - 1) * 1.3);
  }
  plan(team) { // shared team decisions, a few seconds apart
    const G = this.goal[team], T = this.t, dir = team ? -1 : 1; G.t = T + 6 + this.rnd() * 3; const td = this.tideNext(), up = this.heroes.filter(h => h.team === team && !h.dead).length, foe = this.heroes.filter(h => h.team !== team && !h.dead).length;
    G.boss = td.low && td.t > 14 && T > 100 && up >= 2 && up >= foe && this.rnd() < .7;
    const press = [0, 1].map(l => this.ents.reduce((m, c) => c.kind === 'creep' && c.team !== team && c.lane === l && !c.dead && c.vis[team] ? Math.max(m, -c.x * dir) : m, -80)); const bots = this.heroes.filter(h => h.team === team && h.bot && h !== this.captain), hum = this.captain && this.captain.team === team ? this.captain : null;
    if (T > (G.pick || 0)) { G.pick = T + 38; const hp = l => { const t = this.towers.filter(t => t.team !== team && t.lane === l && !t.dead).sort((a, b) => a.tier - b.tier)[0]; return t ? t.hp / t.mhp + t.tier * -.6 : -1; }; G.push = hp(0) + this.rnd() * .5 < hp(1) + this.rnd() * .5 ? 0 : 1; }
    let danger = press[0] > press[1] ? 0 : 1; const hot = press[danger] > 44; if (hum && !hum.dead && !hum.inBase && Math.abs(hum.z) > 23) G.hl = hum.z > 0 ? 1 : 0; const hl = G.hl === undefined ? 0 : G.hl; // the causeway the player is working
    if (hum && hum.bot) hum.goLane = T > 330 ? G.push : 0; // only in balance tests
    bots.forEach((h, i) => { if (T > 330) h.goLane = hot && i === 0 ? danger : hum ? hl : G.push; // late on, friends go where you go
 else h.goLane = hum ? (i === 0 ? 1 - hl : danger) : (h.slot < 2 ? h.slot : danger); });
  }
  useKit(h, t, mode, adv) {
    if (h.wind > 0) return; const mf = h.D.mana ? h.mana / h.mm : 1, order = h.D.order || [3, 0, 1, 2], ally = this.captain && h.team === this.captain.team, skill = ally ? 1 : this.diff, hpf = h.hp / h.mhp, dir = h.team ? -1 : 1;
    for (const i of order) {
      if (!this.ready(h, i)) continue; const A = h.D.ab[i], a = A.ai, d = t ? dist(h, t) : 99, isH = t && t.kind === 'hero'; if (a.when && mode !== 'flee' && !a.when(this, h, t)) continue; if (skill === 0 && this.rnd() < .7) continue;
      if (mode === 'clear' && mf < .5 || mode === 'poke' && mf < .35 || mode === 'farm' && mf < .4) continue; // keep mana for heroes
      if (mode === 'flee') { if (a.k === 'escape' || a.k === 'dash') { if (d < 9) { this.cast(h, i, h.x - dir * 9, h.z * .9); return; } } else if (a.k === 'shield' && d < 8 || a.k === 'heal' && hpf < .7 || a.flee && d < 9) { this.cast(h, i, h.x, h.z); return; } else if (isH && (a.k === 'near' && d < a.r || a.k === 'aoe' && !a.ult && d < 7)) { this.cast(h, i, t.x, t.z); return; } continue; }
      if (a.k === 'heal') { if (this.heroes.some(e => e.team === h.team && !e.dead && dist(e, h) < a.r && e.hp / e.mhp < .68)) { this.cast(h, i, h.x, h.z); return; } continue; }
      if (!t) continue; if (mode === 'clear' && (!a.clear || h.abl[i] < 2)) continue; if (a.ult && (!isH || mode !== 'fight' || !(t.hp / t.mhp < .75 || adv > 1.3))) continue; if (mode === 'poke' && !['line', 'aoe'].includes(a.k)) continue; if (mode === 'farm' && (a.k === 'dash' || a.k === 'escape')) continue;
      const aimed = () => { let [x, z] = this.lead(h, t, i); const err = [2.4, 1.1, .4][skill]; x += (this.rnd() - .5) * err; z += (this.rnd() - .5) * err; return this.cast(h, i, x, z, t); };
      if (a.k === 'line' && d < a.range || a.k === 'aoe' && d < a.range || a.k === 'near' && d < a.r + t.r * .5) { if (aimed()) return; }
      else if (a.k === 'dash' && d < a.range + 1 && d > (h.range > 5 ? 99 : 1.5)) { if (!this.underTower(h, t.x, t.z, 0) && aimed()) return; }
      else if (a.k === 'shield' && d < 5 && hpf < .85 || a.k === 'steroid' && d < h.range + 3 && mode !== 'clear' || a.k === 'summon' && d < 9) { if (this.cast(h, i, h.x + (t.x - h.x) * .4, h.z + (t.z - h.z) * .4, null)) return; }
      else if (a.k === 'escape' && isH && mode === 'fight') { if (h.range > 5 && d < 4.5) { this.cast(h, i, h.x - (t.x - h.x), h.z - (t.z - h.z)); return; } if (a.also && d > h.range && d < 12) { this.cast(h, i, t.x, t.z); return; } }
      else if (a.k === 'exec' && d < a.range && t.hp / t.mhp < (a.at || .55)) { if (this.cast(h, i, t.x, t.z, t)) return; }
    }
  }
}
/* ---- the fixed map: collision lookup and path finding ---- */
const FIXED = [...ROCKS, ...HOUSES, ...TREES].map(r => ({ x: r[0], z: r[1], r: r[2], tree: r[3] !== undefined })).concat(RUINS.map(r => ({ x: r[0], z: r[1], r: r[2], wall: true })));
const near = (() => { const m = new Map(), key = (a, b) => a * 1000 + b, none = []; for (const o of FIXED) { const R = o.r + 4.5; for (let a = Math.floor((o.x - R) / 4); a <= Math.floor((o.x + R) / 4); a++) for (let b = Math.floor((o.z - R) / 4); b <= Math.floor((o.z + R) / 4); b++) { const k = key(a, b); if (!m.has(k)) m.set(k, []); m.get(k).push(o); } } return (x, z) => m.get(key(Math.floor(x / 4), Math.floor(z / 4))) || none; })();
const Nav = (() => { // one-metre grid, A* with straightening
  const X0 = -Math.ceil(MAP.hx), Z0 = -Math.ceil(MAP.hz), W = -X0 * 2 + 1, H = -Z0 * 2 + 1, no = new Uint8Array(W * H), wd = new Uint8Array(W * H), wet = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i + X0, z = j + Z0, l = near(x, z); no[j * W + i] = edge(x, z) > .965 || l.some(o => hyp(o.x - x, o.z - z) < o.r + .92) ? 1 : 0; wd[j * W + i] = l.some(o => (o.tree || o.wall) && hyp(o.x - x, o.z - z) < o.r + .2) ? 1 : 0; wet[j * W + i] = (x / MAP.basinX) ** 2 + (z / MAP.basinZ) ** 2 < 1 ? 1 : 0; }
  const at = (g, x, z) => { const i = Math.round(x) - X0, j = Math.round(z) - Z0; return i < 0 || j < 0 || i >= W || j >= H ? 1 : g[j * W + i]; };
  const line = (g, x, z, a, b, st) => { const d = hyp(a - x, b - z), n = Math.ceil(d / st); for (let i = 1; i <= n; i++) if (at(g, x + (a - x) * i / n, z + (b - z) * i / n)) return true; return false; };
  const free = (x, z) => { if (!at(no, x, z)) return [x, z]; for (let r = 1; r < 14; r++) { let b = null, bd = 99; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) { if (Math.max(Math.abs(a), Math.abs(c)) !== r || at(no, x + a, z + c)) continue; const d = hyp(a, c); if (d < bd) { bd = d; b = [Math.round(x + a), Math.round(z + c)]; } } if (b) return b; } return [x, z]; };
  const G = new Float32Array(W * H), from = new Int32Array(W * H), mark = new Uint32Array(W * H), shut = new Uint32Array(W * H); let run = 0;
  function path(x, z, tx, tz, tide) {
    const s = free(x, z), t = free(tx, tz), id = p => (Math.round(p[1]) - Z0) * W + Math.round(p[0]) - X0, S = id(s), E = id(t), ex = E % W, ey = (E / W) | 0, slow = 1 + tide * .7; run++; const hp = [], hk = [];
    const push = (n, k) => { let i = hp.length; hp.push(n); hk.push(k); while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hp[i] = hp[p]; hk[i] = hk[p]; i = p; } hp[i] = n; hk[i] = k; }, pop = () => { const r = hp[0], n = hp.pop(), k = hk.pop(), L = hp.length; if (L) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= L) break; if (c + 1 < L && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hp[i] = hp[c]; hk[i] = hk[c]; i = c; } hp[i] = n; hk[i] = k; } return r; };
    G[S] = 0; mark[S] = run; from[S] = -1; push(S, 0); let ok = false;
    while (hp.length) { const c = pop(); if (c === E) { ok = true; break; } if (shut[c] === run) continue; shut[c] = run; const cx = c % W, cy = (c / W) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const nx = cx + a, ny = cy + b; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const n = ny * W + nx; if (no[n] || shut[n] === run || (a && b && (no[cy * W + nx] || no[ny * W + cx]))) continue; const g = G[c] + (a && b ? 1.414 : 1) * (wet[n] ? slow : 1); if (mark[n] !== run || g < G[n]) { G[n] = g; mark[n] = run; from[n] = c; push(n, g + hyp(nx - ex, ny - ey)); } } }
    if (!ok) return []; const out = []; for (let c = E; c >= 0; c = from[c]) out.push([c % W + X0, ((c / W) | 0) + Z0]); out.reverse(); return out.filter((p, i) => i % 2 === 0 || i === out.length - 1).slice(1);
  }
  return { clear: (x, z, a, b) => !line(no, x, z, a, b, .7), wood: (x, z, a, b) => line(wd, x, z, a, b, .8), free, path, blocked: (x, z) => !!at(no, x, z) };
})();
function turn(a, b, m) { let d = (b - a + Math.PI * 3) % (Math.PI * 2) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + clamp(d, -m, m); }
if (typeof module !== 'undefined') module.exports = { Game, DT, Nav, WARD, SIGHT, TP };
