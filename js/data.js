/* Drownhold: heroes, items and map constants. Tune numbers here. */
const MAP = { hx: 92, hz: 56, base: 74, fountain: 84, basinX: 21, basinZ: 12, laneH: 43 };
const laneZ = (lane, x) => (lane ? 1 : -1) * MAP.laneH * (1 - Math.pow(Math.min(1, Math.abs(x) / MAP.base), 3.4));
// three towers on each causeway, outer to inner: distance from the middle, health, attack
const TOWER_X = [17, 38, 59], TOWER_HP = [2600, 3100, 3900], TOWER_AD = [100, 118, 140];
const TEAM_NAMES = ['The Sluice', 'The Drowned'];
// Tide: water sits high, then drains so the middle opens up.
const TIDE = { high: 70, low: 50, turn: 6 };

const mirror4 = (x, z, r) => [[x, z, r], [-x, z, r], [x, -z, r], [-x, -z, r]];
const ROCKS = [...mirror4(27, 8, 1.7), ...mirror4(11, 17, 1.5), ...mirror4(7, 53, 1.6), ...mirror4(65, 35, 2.2)];
const HOUSES = [...mirror4(79, 20, 2.1), ...mirror4(73, 27, 1.9)];
// tall reeds hide whoever stands in them
const REEDS = [[0, 20, 3.2], [0, -20, 3.2], [0, 51, 2.8], [0, -51, 2.8], ...mirror4(33, 25, 2.8), ...mirror4(45, 6, 2.6), ...mirror4(12, 36.5, 2.4), ...mirror4(31, 48.5, 2.4), ...mirror4(56, 34, 2.5)];
// neutral camps: x, z, who lives there
const CAMPS = [...mirror4(17.5, 28, 0).map(c => [c[0], c[1], 'crab', 3]), ...mirror4(29, 16, 0).map(c => [c[0], c[1], 'mosshorn', 2]), ...mirror4(54, 13, 0).map(c => [c[0], c[1], 'stumpjaw', 1]), ...mirror4(47, 45, 0).map(c => [c[0], c[1], 'crab', 3])];
const WILD = { // health, attack, attack speed, reach, gold, xp, armour, size, speed
  crab: [270, 17, .85, 1.6, 24, 32, 8, .7, 5.2], mosshorn: [500, 32, .75, 1.9, 46, 58, 18, .95, 5], stumpjaw: [1150, 66, .6, 2.6, 115, 135, 26, 1.4, 4.6],
};
// forest trails, one quarter of the map, mirrored
const quarter = [
  [[68, 0], [52, 0], [36, 0], [21, 0]], // the middle road
  [[44, 0], [43.5, 11], [39, 21], [37, 30], [36.5, 41]], // cross path up to the causeway
  [[0, 12], [0, 43]],
  [[0, 24], [12, 22], [24, 23], [39, 21], [50, 20], [61, 12], [66, 5]], // the long way through the woods
  [[0, 33], [10, 31], [22, 33], [30, 31.5], [37, 30]], // a hidden path alongside the causeway
  [[22, 33], [22.5, 43]], [[50, 20], [55, 27]], // where it breaks out
  [[0, 51], [13, 50], [27, 52], [40, 48], [47, 45], [50, 34]], // round the back of the causeway
  [[17.5, 28], [17, 22.5]], [[17.5, 28], [19, 32]], [[29, 16], [29, 22.5]], [[29, 16], [23, 9]], [[54, 13], [52, 19]], [[54, 13], [53, 0]],
];
const LOOKOUTS = [[0, 17], [0, -17], [0, 27], [0, -27], ...mirror4(22, 22, 0), ...mirror4(39, 17, 0), [26, 4], [-26, 4]]; // where bots like to leave a ward
const TRAILS = quarter.flatMap(p => [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => p.map(q => [q[0] * a, q[1] * b])));
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const edge = (x, z) => Math.pow(Math.pow(Math.abs(x / MAP.hx), 4) + Math.pow(Math.abs(z / MAP.hz), 4), .25);
// broken walls of the old city: they stop feet and eyes, so there is always a corner to wait behind
const RUINS = (() => {
  const runs = [[8, 27, 13.5, 27], [31.5, 18, 31.5, 21], [14, 39, 19, 37.5], [26, 37, 29.5, 38.5], [45, 25, 49, 28], [57, 4.5, 61, 7.5], [33, 6, 37, 9], [19, 47, 24, 47], [8, 8, 12, 11], [62, 19, 66, 16], [42, 33, 43, 37]], out = [];
  for (const [x1, z1, x2, z2] of runs) { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / 1.3));
    for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, z = z1 + (z2 - z1) * i / n;
      let lane = 99; for (let q = -6; q <= 6; q++) lane = Math.min(lane, Math.hypot(q, z - laneZ(1, x + q)));
      if (lane < 5.6 || TRAILS.some(p => p.some((a, k) => k && segD(x, z, p[k - 1], a) < 2.4)) || CAMPS.some(c => Math.hypot(x - c[0], z - c[1]) < 4.6) || REEDS.some(c => Math.hypot(x - c[0], z - c[1]) < c[2] + .8)) continue;
      for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) out.push([x * a, z * b, .85]);
    } } return out;
})();
const TREES = (() => { // forest fills whatever the roads, camps and yards leave free
  let sd = 4177; const rn = () => (sd = sd * 16807 % 2147483647) / 2147483647, out = [];
  for (let gx = 1.3; gx < 82; gx += 2.55) for (let gz = 1.3; gz < 55; gz += 2.45) {
    const x = gx + (rn() - .5) * .9 + (Math.round(gz / 2.45) % 2 ? 1.1 : 0), z = gz + (rn() - .5) * .8, r = 1.02 + rn() * .26, big = rn();
    if (edge(x, z) > .93 || (x / MAP.basinX) ** 2 + (z / MAP.basinZ) ** 2 < 1.55 || Math.hypot((x - 76) / 1.02, z / 1.1) < 15.5) continue;
    let lane = 99; for (let q = -6; q <= 6; q++) lane = Math.min(lane, Math.hypot(q, z - laneZ(1, x + q))); if (lane < 5.9) continue;
    if (TRAILS.some(p => p.some((a, i) => i && segD(x, z, p[i - 1], a) < 2.5 + r * .5)) || CAMPS.some(c => Math.hypot(x - c[0], z - c[1]) < 3.9 + r)) continue;
    if (REEDS.some(c => Math.hypot(x - c[0], z - c[1]) < c[2] + r) || ROCKS.concat(HOUSES, RUINS).some(c => Math.hypot(x - c[0], z - c[1]) < c[2] + r)) continue;
    for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) out.push([x * a, z * b, r, big]);
  } return out;
})();

/* To add a hero: add an entry here, a model in models.js and four icons in icons.js. Nothing else.
   Helpers used by abilities: s = game, h = caster, L = level index 0..2, a = {x,z,dx,dz} aim */
const HEROES = {
  tull: {
    tip: 'Stride past the enemy, turn, then Breach the Dam to carry them back toward your friends.',
    name: 'Thane Morvath', title: 'the Abyssal Warden', role: 'Frontline', hard: 1, mana: [240, 20, 4, .3],
    blurb: 'An ancient titan of the deep in a drowned pressure suit. Nothing remains inside but the guarding.',
    hp: 720, hpL: 109, ad: 64, adL: 5.4, as: .84, range: 2.4, ms: 5.9, armor: 26, armorL: 3.4, regen: 5, scale: 1.22,
    ab: [
      { n: 'Slurry Slam', d: L => `Slam a cone of wet silt for ${[80, 130, 180][L]} damage. The puddle slows by 35%.`, type: 'dir', range: 6.5, w: 70, shape: 'cone', mp: [50, 55, 60], cd: [8, 7, 6], ai: { k: 'near', r: 5.6, clear: 1 },
        cast(s, h, L, a) { s.cone(h, a, 6.5, 70, e => s.dmg(h, e, [80, 130, 180][L] + .5 * h.ap + .4 * h.ad, 'abl')); s.fx('cone', { x: h.x, z: h.z, dx: a.dx, dz: a.dz, r: 6.5, c: 0x7a6a4a });
          s.zone({ x: h.x + a.dx * 3.8, z: h.z + a.dz * 3.8, r: 3, t: 3, team: h.team, src: h, kind: 'mud', tick: .3, foe: e => s.buff(e, 'slow', .35, .5) }); } },
      { n: 'Sealed Suit', p: 'suit', d: L => `Falling under 40% health seals him behind a ${[180, 280, 380][L]} shield for 4s. It needs ${[40, 34, 28][L]}s to reset.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Undertow Stride', d: L => `Charge forward, dragging everyone hit with you for ${[60, 95, 130][L]} damage.`, type: 'dir', range: 9, w: 2.4, mp: [65, 70, 75], cd: [13, 11.5, 10], ai: { k: 'dash', range: 9 },
        cast(s, h, L, a) { s.dash(h, a.dx, a.dz, 9, 22, { r: 1.9, hit: e => { s.dmg(h, e, [60, 95, 130][L] + .4 * h.ap, 'abl'); s.knock(e, a.dx, a.dz, 4, .3); } }); } },
      { n: 'Breach the Dam', d: L => `Release a wall of water that carries enemies away for ${[180, 290, 400][L]} damage.`, type: 'dir', range: 26, w: 6.4, mp: [90, 105, 120], cd: [80, 65, 50], ai: { k: 'line', range: 17, speed: 17, ult: 1 },
        cast(s, h, L, a) { s.proj({ src: h, x: h.x, z: h.z, dx: a.dx, dz: a.dz, speed: 17, range: 26, r: 3.2, pierce: 1, kind: 'wave', hit: e => { s.dmg(h, e, [180, 290, 400][L] + .7 * h.ap, 'abl'); s.knock(e, a.dx, a.dz, 7, .45); s.buff(e, 'slow', .4, 2); } }); } },
    ] },
  ines: {
    tip: 'Stay at the far end of your reach, where Long Sight and Plumb Shot hit hardest. Keep Backsight for when someone jumps on you.',
    name: 'Vaelis Vance', title: 'the Star-Sight', role: 'Marksman', hard: 2, mana: [240, 20, 4, .3],
    blurb: 'Charted every star above Drownhold. Deadliest at the far end of her range.',
    hp: 500, hpL: 64, ad: 48, adL: 4, as: .77, range: 8.4, ms: 6.6, armor: 16, armorL: 2.4, regen: 3, scale: 1,
    ab: [
      { n: 'Plumb Shot', d: L => `A dead-straight shot for ${[70, 115, 160][L]} damage, up to 60% more at full distance.`, type: 'dir', range: 18, w: 1.4, mp: [50, 55, 60], cd: [7, 6, 5], ai: { k: 'line', range: 15, speed: 36 },
        cast(s, h, L, a) { s.proj({ src: h, x: h.x, z: h.z, dx: a.dx, dz: a.dz, speed: 36, range: 18, r: .8, kind: 'plumb', pierce: 'creeps', hit: (e, p) => s.dmg(h, e, ([70, 115, 160][L] + .75 * h.ad + .4 * h.ap) * (1 + .6 * p.gone / 18), 'abl') }); } },
      { n: 'Long Sight', p: 'sight', d: L => `Her attacks hit ${[10, 18, 26][L]}% harder against anything more than 5 paces away.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Backsight', d: L => `Vault in any direction and attack ${[40, 55, 70][L]}% faster for 3s.`, type: 'dir', range: 6, w: 1.2, mp: [65, 70, 75], cd: [13, 11, 9], ai: { k: 'escape' },
        cast(s, h, L, a) { s.dash(h, a.dx, a.dz, 6, 20, { hop: 1 }); s.buff(h, 'as', [.4, .55, .7][L], 3); } },
      { n: 'Triangulate', d: L => `Three stakes land, then everything between them takes ${[220, 360, 500][L]} damage.`, type: 'point', range: 16, r: 6.5, shape: 'tri', mp: [90, 105, 120], cd: [75, 62, 50], ai: { k: 'aoe', range: 15, delay: 1, ult: 1 },
        cast(s, h, L, a) { const ang = Math.atan2(a.dz, a.dx), pts = [0, 1, 2].map(i => [a.x + Math.cos(ang + i * 2.0944) * 6.5, a.z + Math.sin(ang + i * 2.0944) * 6.5]);
          s.fx('tri', { pts, t: 1 }); s.after(1, () => { s.fx('triHit', { pts, x: a.x, z: a.z });
            s.area(h.team, a.x, a.z, 6.5, e => { const c = (p, q) => (q[0] - p[0]) * (e.z - p[1]) - (q[1] - p[1]) * (e.x - p[0]); if (c(pts[0], pts[1]) > -4 && c(pts[1], pts[2]) > -4 && c(pts[2], pts[0]) > -4) s.dmg(h, e, [220, 360, 500][L] + .8 * h.ad + .6 * h.ap, 'abl'); }); }); } },
    ] },
  oda: {
    tip: 'Throw Heron Dart so it passes through friends on the way back. Root chasers with the edge of Cattail Ring.',
    name: 'Sylvara Mire', title: 'the Fen-Mother', role: 'Support', hard: 1, mana: [300, 25, 5, .35],
    blurb: 'Speaks with the old marsh spirits. Heals friends, tangles everyone else in the reeds.',
    hp: 510, hpL: 66, ad: 41, adL: 3, as: .76, range: 7.8, ms: 6.35, armor: 18, armorL: 2.6, regen: 5, scale: 1, ap: 10, apL: 5,
    ab: [
      { n: 'Heron Dart', d: L => `A heron flies out and back: ${[45, 75, 105][L]} damage to enemies each way, ${[40, 65, 90][L]} healing to friends.`, type: 'dir', range: 11, w: 2, mp: [50, 55, 60], cd: [7, 6.2, 5.4], ai: { k: 'line', range: 10, speed: 18, clear: 1 },
        cast(s, h, L, a) { s.proj({ src: h, x: h.x, z: h.z, dx: a.dx, dz: a.dz, speed: 18, range: 11, r: 1.1, pierce: 1, back: 1, kind: 'heron', hit: e => s.dmg(h, e, [45, 75, 105][L] + .35 * h.ap, 'abl'), ally: e => s.heal(h, e, [40, 65, 90][L] + .3 * h.ap) }); } },
      { n: 'Cattail Ring', d: L => `Reeds spring up in a ring. Crossing the edge roots for ${[1.2, 1.5, 1.8][L]}s.`, type: 'point', range: 9, r: 4, shape: 'ring', mp: [70, 75, 80], cd: [15, 13.5, 12], ai: { k: 'aoe', range: 9, delay: .4 },
        cast(s, h, L, a) { const seen = new Set(); s.after(.4, () => s.zone({ x: a.x, z: a.z, r: 4.6, t: 3, team: h.team, src: h, kind: 'cattail', tick: .05, foe: e => { const d = Math.hypot(e.x - a.x, e.z - a.z); if (d > 3.1 && !seen.has(e.id)) { seen.add(e.id); s.buff(e, 'root', 1, [1.2, 1.5, 1.8][L]); s.dmg(h, e, [60, 95, 130][L] + .4 * h.ap, 'abl'); } } })); s.fx('warn', { x: a.x, z: a.z, r: 4, t: .4, c: 0x7fa04a }); } },
      { n: 'Wet Season', d: L => `Rain for 5s. Friends inside heal ${[17, 27, 37][L]} a second and move faster.`, type: 'self', r: 6, mp: [70, 75, 80], cd: [16, 15, 14], ai: { k: 'heal', r: 6 },
        cast(s, h, L) { s.zone({ x: h.x, z: h.z, r: 6, t: 5, team: h.team, src: h, kind: 'rain', tick: .5, ally: e => { s.heal(h, e, ([17, 27, 37][L] + .12 * h.ap) * .5); s.buff(e, 'haste', .12, .6); } }); } },
      { n: 'Flock Rising', d: L => `A storm of birds follows you for 6s: ${[32, 50, 68][L]} damage a second to enemies, half as healing to friends.`, type: 'self', r: 7, mp: [90, 105, 120], cd: [90, 75, 60], ai: { k: 'near', r: 6, ult: 1 },
        cast(s, h, L) { s.zone({ x: h.x, z: h.z, r: 7, t: 6, team: h.team, src: h, follow: h, kind: 'flock', tick: .5, foe: e => { s.dmg(h, e, ([32, 50, 68][L] + .2 * h.ap) * .5, 'abl'); s.buff(e, 'slow', .2, .6); }, ally: e => s.heal(h, e, ([32, 50, 68][L] + .2 * h.ap) * .25) }); } },
    ] },
  bram: {
    tip: 'Lob slag at their feet, then use Bellows: the slag explodes. Try to land your fourth ability as Firebrick Rain.',
    name: 'Ignis Cindermaw', title: 'the Living Forge', role: 'Mage', hard: 2, mana: [300, 25, 5, .35],
    blurb: 'More furnace than man. Leaves slag on the ground, then blows it up with the bellows.',
    hp: 545, hpL: 74, ad: 49, adL: 3.6, as: .74, range: 7.4, ms: 6.3, armor: 17, armorL: 2.5, regen: 3, scale: 1.06, ap: 10, apL: 6,
    passive: { stoke: 1, n: 'Stoked', d: 'Every ability feeds the furnace. The fourth in a row burns white-hot for 30% more damage.' },
    ab: [
      { n: 'Slag Lob', d: L => `Lob molten slag for ${[70, 112, 154][L]} damage. It keeps burning on the ground for 5s.`, type: 'point', range: 11, r: 2.8, mp: [45, 50, 55], cd: [6, 5.4, 4.8], ai: { k: 'aoe', range: 11, delay: .55, clear: 1 },
        cast(s, h, L, a) { s.fx('lob', { x0: h.x, z0: h.z, x: a.x, z: a.z, t: .55, r: 2.8, hot: h.amp > 1 }); s.after(.55, () => { s.fx('boom', { x: a.x, z: a.z, r: 2.8, c: 0xff7a2e }); s.area(h.team, a.x, a.z, 2.8, e => s.dmg(h, e, [70, 112, 154][L] + .6 * h.ap, 'abl'));
            s.zone({ x: a.x, z: a.z, r: 2.8, t: 5, team: h.team, src: h, kind: 'slag', tick: .5, foe: e => s.dmg(h, e, ([15, 25, 35][L] + .08 * h.ap) * .5, 'dot') }); }); } },
      { n: 'Bellows', d: L => `Blast enemies back for ${[50, 80, 110][L]}. Slag nearby explodes for ${[70, 110, 150][L]}.`, type: 'dir', range: 7, w: 80, shape: 'cone', mp: [60, 65, 70], cd: [11, 10, 9], ai: { k: 'near', r: 6 },
        cast(s, h, L, a) { s.fx('cone', { x: h.x, z: h.z, dx: a.dx, dz: a.dz, r: 7, c: 0xf6e3c8, fire: 1 });
          for (const z of s.zones) if (z.kind === 'slag' && z.src === h && Math.hypot(z.x - h.x, z.z - h.z) < 12) { z.t = 0; s.fx('chain', { x0: h.x, z0: h.z, x: z.x, z: z.z }); s.fx('boom', { x: z.x, z: z.z, r: 4.2, c: 0xff5a1e }); s.area(h.team, z.x, z.z, 4.2, e => s.dmg(h, e, [70, 110, 150][L] + .5 * h.ap, 'abl')); }
          s.cone(h, a, 7, 80, e => { s.dmg(h, e, [50, 80, 110][L] + .4 * h.ap, 'abl'); s.knock(e, a.dx, a.dz, 4, .25); }); } },
      { n: 'Overpressure', p: 'over', d: L => `After every ability, for 3s he moves ${[10, 14, 18][L]}% faster and his attacks burst for ${[12, 22, 32][L]} splash damage.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Firebrick Rain', d: L => `Ten molten bricks hammer an area over 3s, ${[72, 112, 152][L]} damage each.`, type: 'point', range: 13, r: 6.5, mp: [90, 105, 120], cd: [80, 68, 55], ai: { k: 'aoe', range: 12, delay: .8, ult: 1 },
        cast(s, h, L, a) { s.fx('warn', { x: a.x, z: a.z, r: 6.5, t: 3.2, c: 0xd2502a }); for (let i = 0; i < 10; i++) { const q = i * 2.4, rr = i ? Math.sqrt(i / 10) * 5 : 0, x = a.x + Math.cos(q) * rr, z = a.z + Math.sin(q) * rr;
            s.after(.15 + i * .3, () => s.fx('brick', { x, z, t: .45, last: i === 9 })); s.after(.6 + i * .3, () => { s.fx('boom', { x, z, r: 2.6, c: 0xe0613a }); s.area(h.team, x, z, 2.8, e => s.dmg(h, e, [72, 112, 152][L] + .32 * h.ap, 'abl')); }); } } },
    ] },
  vesper: {
    tip: 'Open with Mistveil for the bonus hit, Skim through, then Sever once they are under half health.',
    name: 'Soren Mistblade', title: 'the Wake-Reaver', role: 'Assassin', hard: 3, mana: [240, 20, 4, .3],
    blurb: 'Half dissolved into river mist. In, out, and gone before anyone counts to three.',
    hp: 670, hpL: 94, ad: 64, adL: 6, as: .94, range: 2.3, ms: 7.1, armor: 22, armorL: 2.8, regen: 4, scale: .96,
    ab: [
      { n: 'Skim', d: L => `Slice through in a line for ${[65, 105, 145][L]} damage. Defeating a hero resets it.`, type: 'dir', range: 7.5, w: 2, mp: [55, 60, 65], cd: [9, 8, 7], ai: { k: 'dash', range: 7.5 },
        cast(s, h, L, a) { s.dash(h, a.dx, a.dz, 7.5, 32, { r: 1.6, trail: 1, hit: e => s.dmg(h, e, [65, 105, 145][L] + .7 * h.bad + .3 * h.ap, 'abl') }); } },
      { n: 'Last Breath', p: 'last', d: L => `Everything he does hits heroes under half health ${[10, 18, 26][L]}% harder. Taking a hero down heals ${[15, 22, 30][L]}% of his health.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Mistveil', d: L => `Vanish for ${[2.5, 3, 3.5][L]}s and move faster. Your next attack deals ${[50, 90, 130][L]} extra.`, type: 'self', r: 0, mp: [70, 75, 80], cd: [16, 14.5, 13], ai: { k: 'steroid', flee: 1 },
        cast(s, h, L) { s.fx('puff', { x: h.x, z: h.z, r: 2.5, c: 0xdfeeee }); s.buff(h, 'invis', 1, [2.5, 3, 3.5][L]); s.buff(h, 'haste', .28, [2.5, 3, 3.5][L]); s.buff(h, 'ambush', [50, 90, 130][L] + .4 * h.bad, 6); } },
      { n: 'Sever', d: L => `Leap onto a hero for ${[150, 240, 330][L]} plus ${[25, 30, 35][L]}% of the health they are missing.`, type: 'unit', range: 8.5, mp: [90, 105, 120], cd: [65, 54, 42], ai: { k: 'exec', range: 8.5, ult: 1 },
        cast(s, h, L, a) { const e = a.unit; const d = Math.hypot(e.x - h.x, e.z - h.z) || 1; s.dash(h, (e.x - h.x) / d, (e.z - h.z) / d, Math.max(.5, d - 1.4), 40, { trail: 1, end: () => { if (e.dead) return; s.fx('slash', { x: e.x, z: e.z }); s.dmg(h, e, [150, 240, 330][L] + .7 * h.bad + [.25, .3, .35][L] * (e.mhp - e.hp), 'abl'); } }); } },
    ] },
  pell: {
    tip: 'Take the hits first: five plates of stone make you very hard to shift. Drop the girder behind a fleeing enemy to cut them off.',
    name: 'Bramwell Ironarch', title: 'the Keystone', role: 'Builder', hard: 2, mana: [300, 25, 5, .35],
    blurb: 'Wears the wreck of his own bridge as armour, and means to hold the wall with what is left.',
    hp: 650, hpL: 94, ad: 57, adL: 4.8, as: .82, range: 6.8, ms: 6.2, armor: 22, armorL: 2.8, regen: 4, scale: 1.05, ap: 8, apL: 5,
    ab: [
      { n: 'Rivet Burst', d: L => `Fire a fan of five rivets, ${[44, 70, 96][L]} damage each. Extra hits on one target do half.`, type: 'dir', range: 9, w: 40, shape: 'cone', mp: [45, 50, 55], cd: [6.5, 5.8, 5], ai: { k: 'line', range: 7.5, speed: 26, clear: 1 },
        cast(s, h, L, a) { const seen = {}, b = Math.atan2(a.dz, a.dx); for (let i = -2; i <= 2; i++) { const q = b + i * .14; s.proj({ src: h, x: h.x, z: h.z, dx: Math.cos(q), dz: Math.sin(q), speed: 26, range: 9, r: .55, kind: 'rivet', hit: e => { const n = seen[e.id] = (seen[e.id] || 0) + 1; s.dmg(h, e, ([44, 70, 96][L] + .3 * h.ap + .2 * h.ad) * (n > 1 ? .5 : 1), 'abl'); } }); } } },
      { n: 'Keystone Plating', d: L => `Each hit he takes adds a plate of stone for 5s, up to 5, worth ${[4, 6, 8][L]} armour each. The fifth also gives a ${[90, 140, 190][L]} shield, at most every 10s.`, type: 'passive', cd: [10, 10, 10], ai: {} },
      { n: 'Quick Span', d: L => `Lay a deck in front of you. Friends on it move 35% faster, ignore the tide and gain a ${[90, 145, 200][L]} shield.`, type: 'dir', range: 14, w: 3.4, mp: [65, 70, 75], cd: [14, 13, 12], ai: { k: 'escape', also: 'chase' },
        cast(s, h, L, a) { const seen = new Set(); s.zone({ x: h.x + a.dx * 6.5, z: h.z + a.dz * 6.5, r: 8, rect: [a.dx, a.dz, 7.5, 1.9], t: 5, team: h.team, src: h, kind: 'span', tick: .15, ally: e => { s.buff(e, 'haste', .35, .4); s.buff(e, 'dry', 1, .4); if (!seen.has(e.id) && e.kind === 'hero') { seen.add(e.id); e.shield = Math.max(e.shield || 0, [90, 145, 200][L] + .3 * h.ap); e.shieldT = 4; e.onShield = null; } } }); } },
      { n: 'Girder Drop', d: L => `Drop a girder across the path: ${[180, 290, 400][L]} damage, a 1.4s stun, and a wall for 4s.`, type: 'point', range: 13, r: 7, shape: 'bar', mp: [90, 105, 120], cd: [80, 68, 55], ai: { k: 'aoe', range: 12, delay: .75, ult: 1 },
        cast(s, h, L, a) { const nx = -a.dz, nz = a.dx; s.fx('girder', { x: a.x, z: a.z, nx, nz, t: .75, life: 4 }); s.after(.75, () => { s.fx('shake', { x: a.x, z: a.z, v: .7 });
            s.area(h.team, a.x, a.z, 8, e => { const u = (e.x - a.x) * nx + (e.z - a.z) * nz, v = (e.x - a.x) * a.dx + (e.z - a.z) * a.dz; if (Math.abs(u) < 7 + e.r && Math.abs(v) < 1.6 + e.r) { s.dmg(h, e, [180, 290, 400][L] + .7 * h.ap, 'abl'); s.buff(e, 'stun', 1, 1.4); } });
            for (let i = -5; i <= 5; i++) s.walls.push({ x: a.x + nx * i * 1.3, z: a.z + nz * i * 1.3, r: .9, team: h.team, t: 4 }); }); } },
    ] },
  hob: {
    tip: 'Walk into the middle so Mourning Air drags at them, ring Storm Bell, then Hush whoever tries to answer.',
    name: 'Malakor Toll', title: 'the Dirge-Bearer', role: 'Controller', hard: 2, mana: [300, 25, 5, .35],
    blurb: 'Bent beneath a cracked bronze bell. When it tolls, people stop what they were doing.',
    hp: 715, hpL: 105, ad: 58, adL: 4, as: .77, range: 6.2, ms: 6.1, armor: 25, armorL: 3.3, regen: 5, scale: 1.1, ap: 8, apL: 5,
    ab: [
      { n: 'Double Toll', d: L => `Two rings of sound, a second apart. Each deals ${[68, 105, 142][L]} damage and slows by 25%.`, type: 'self', r: 5.5, mp: [50, 55, 60], cd: [8, 7.2, 6.4], ai: { k: 'near', r: 5, clear: 1 },
        cast(s, h, L) { for (const t of [0, 1]) s.after(t + .05, () => { if (h.dead) return; s.fx('ring', { x: h.x, z: h.z, r: 5.5, c: 0xf0c24a }); s.area(h.team, h.x, h.z, 5.5, e => { s.dmg(h, e, [68, 105, 142][L] + .4 * h.ap, 'abl'); s.buff(e, 'slow', .25, 1.5); }); }); } },
      { n: 'Hush', d: L => `Muffle an area. Heroes caught inside cannot use abilities for ${[1.6, 2, 2.4][L]}s.`, type: 'point', range: 10, r: 3.6, mp: [70, 75, 80], cd: [15, 14, 13], ai: { k: 'aoe', range: 10, delay: .45 },
        cast(s, h, L, a) { s.fx('warn', { x: a.x, z: a.z, r: 3.6, t: .45, c: 0x6a5a8c }); s.after(.45, () => { s.fx('ring', { x: a.x, z: a.z, r: 3.6, c: 0x6a5a8c }); s.area(h.team, a.x, a.z, 3.6, e => { s.dmg(h, e, [60, 95, 130][L] + .45 * h.ap, 'abl'); s.buff(e, 'hush', 1, [1.6, 2, 2.4][L]); }); }); } },
      { n: 'Mourning Air', p: 'mourn', d: L => `Enemies close to him move ${[10, 15, 20][L]}% slower. While an enemy hero is that close, he takes ${[10, 15, 20][L]}% less damage.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Storm Bell', d: L => `Three great tolls. Each drags enemies closer for ${[95, 145, 195][L]} damage, and the last one stuns for 1.2s.`, type: 'self', r: 7.5, mp: [90, 105, 120], cd: [85, 72, 58], ai: { k: 'near', r: 6.5, ult: 1 },
        cast(s, h, L) { for (const i of [0, 1, 2]) s.after(.25 + i * .75, () => { if (h.dead) return; s.fx('ring', { x: h.x, z: h.z, r: 7.5, c: 0xffe08a }); s.fx('shake', { x: h.x, z: h.z, v: .3 }); s.area(h.team, h.x, h.z, 7.5, e => { const dx = h.x - e.x, dz = h.z - e.z, d = Math.hypot(dx, dz) || 1; s.dmg(h, e, [95, 145, 195][L] + .35 * h.ap, 'abl'); if (i < 2) { if (d > 2.4) s.knock(e, dx / d, dz / d, Math.min(2.6, d - 2), .25); } else s.buff(e, 'stun', 1, 1.2); }); }); } },
    ] },
  sabla: {
    tip: 'Land three coats of salt quickly: spray, pillar, spray. White Desert adds coats on its own.',
    name: 'Vespera Brinecrown', title: 'the Salt-Queen', role: 'Battlemage', hard: 2, mana: [300, 25, 5, .35],
    blurb: 'Half woman, half living salt. Three coats and you crack.',
    hp: 760, hpL: 112, ad: 62, adL: 4.8, as: .86, range: 6.6, ms: 6.3, armor: 23, armorL: 3.1, regen: 4, scale: 1.02, ap: 10, apL: 5.5,
    ab: [
      { n: 'Brine Spray', d: L => `A cone of brine for ${[72, 112, 152][L]} damage that leaves a coat of salt. The third coat cracks for ${[60, 95, 130][L]} more.`, type: 'dir', range: 7, w: 60, shape: 'cone', mp: [40, 45, 50], cd: [4, 3.5, 3], ai: { k: 'near', r: 6.2, clear: 1 },
        cast(s, h, L, a) { s.fx('cone', { x: h.x, z: h.z, dx: a.dx, dz: a.dz, r: 7, c: 0xf4f6f2 }); s.cone(h, a, 7, 60, e => { s.dmg(h, e, [72, 112, 152][L] + .4 * h.ap, 'abl'); s.salt(h, e, [60, 95, 130][L] + .4 * h.ap); }); } },
      { n: 'Salt Pillar', d: L => `Raise a pillar that blocks enemies, then bursts after 2s for ${[95, 145, 195][L]} damage and a coat of salt.`, type: 'point', range: 9, r: 3.4, mp: [60, 65, 70], cd: [11, 10, 9], ai: { k: 'aoe', range: 7, delay: 0 },
        cast(s, h, L, a) { s.walls.push({ x: a.x, z: a.z, r: 1.3, team: h.team, t: 2 }); s.zone({ x: a.x, z: a.z, r: 3.4, t: 2, team: h.team, src: h, kind: 'pillar', tick: .3, foe: e => s.buff(e, 'slow', .3, .4) }); s.after(2, () => { s.fx('boom', { x: a.x, z: a.z, r: 3.4, c: 0xffffff }); s.area(h.team, a.x, a.z, 3.4, e => { s.dmg(h, e, [95, 145, 195][L] + .55 * h.ap, 'abl'); s.salt(h, e, 60 + 35 * L + .4 * h.ap); }); }); } },
      { n: 'Salt Crust', p: 'crust', d: L => `Every coat of salt she lays on a hero crusts her over with a ${[40, 65, 90][L]} shield for 4s, stacking up to three coats.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'White Desert', d: L => `Salt floods outward and follows you for 5s: ${[64, 100, 136][L]} damage a second, a heavy slow, and a coat of salt every 1.5s.`, type: 'self', r: 7, mp: [90, 105, 120], cd: [85, 72, 58], ai: { k: 'near', r: 5.6, ult: 1 },
        cast(s, h, L) { let n = 0; s.zone({ x: h.x, z: h.z, r: 7, t: 5, team: h.team, src: h, follow: h, kind: 'desert', tick: .5, foe: e => { s.dmg(h, e, ([64, 100, 136][L] + .22 * h.ap) * .5, 'abl'); s.buff(e, 'slow', .35, .6); if (!(e.saltT > s.t)) { e.saltT = s.t + 1.5; s.salt(h, e, [60, 95, 130][L] + .4 * h.ap); } } }); } },
    ] },
  gant: {
    tip: 'Hit with the very end of Drive Home for the stun. Leap in only after Full Pressure is running.',
    name: 'Kragor Hammerfist', title: 'the Dread-Engine', role: 'Bruiser', hard: 1, mana: [240, 20, 4, .3],
    blurb: 'The sea took his arms. The steam pistons that replaced them never stop swinging.',
    hp: 710, hpL: 102, ad: 64, adL: 5.3, as: .84, range: 2.5, ms: 6.1, armor: 24, armorL: 3.1, regen: 5, scale: 1.16,
    ab: [
      { n: 'Drive Home', d: L => `Ram a steam fist forward for ${[95, 150, 205][L]} damage. Anyone right at the end of the punch is stunned for 1s.`, type: 'dir', range: 5.5, w: 2.4, mp: [50, 55, 60], cd: [8, 7.2, 6.4], ai: { k: 'line', range: 5.2, speed: 60, clear: 1 },
        cast(s, h, L, a) { s.fx('punch', { x: h.x, z: h.z, dx: a.dx, dz: a.dz, r: 5.5 }); s.area(h.team, h.x + a.dx * 2.8, h.z + a.dz * 2.8, 3.6, e => { const u = (e.x - h.x) * a.dx + (e.z - h.z) * a.dz, v = Math.abs(-(e.x - h.x) * a.dz + (e.z - h.z) * a.dx); if (u < -.5 || u > 5.5 + e.r || v > 1.2 + e.r) return; s.dmg(h, e, [95, 150, 205][L] + .6 * h.bad, 'abl'); if (u > 3.6) s.buff(e, 'stun', 1, 1); }); } },
      { n: 'Boiler Pressure', p: 'boiler', d: L => `Each attack heals ${[5, 8, 11][L]} and builds pressure: ${[5, 8, 11][L]}% faster attacks, up to four times over.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Drop Hammer', d: L => `Leap to a spot and slam it for ${[60, 95, 130][L]} damage and a 40% slow.`, type: 'point', range: 8, r: 3.2, mp: [65, 70, 75], cd: [14, 12.5, 11], ai: { k: 'dash', range: 8 },
        cast(s, h, L, a) { const d = Math.max(.5, Math.hypot(a.x - h.x, a.z - h.z)); s.dash(h, a.dx, a.dz, d, d / .45, { hop: 1, end: () => { s.fx('boom', { x: h.x, z: h.z, r: 3.2, c: 0xe9dfc4 }); s.area(h.team, h.x, h.z, 3.2, e => { s.dmg(h, e, [60, 95, 130][L] + .5 * h.bad, 'abl'); s.buff(e, 'slow', .4, 1.5); }); } }); } },
      { n: 'Full Pressure', d: L => `For 8s gain a ${[250, 400, 550][L]} shield, attack ${[35, 50, 65][L]}% faster, and send a shockwave with every hit.`, type: 'self', r: 0, mp: [90, 105, 120], cd: [85, 72, 58], ai: { k: 'steroid', ult: 1 },
        cast(s, h, L) { h.shield = [250, 400, 550][L]; h.shieldT = 8; h.onShield = null; s.buff(h, 'as', [.35, .5, .65][L], 8); s.buff(h, 'splash', [25, 40, 55][L] + .1 * h.bad, 8); s.buff(h, 'haste', .15, 8); s.fx('ring', { x: h.x, z: h.z, r: 4, c: 0xffb057 }); } },
    ] },
  tamsin: {
    tip: 'Put a Tripwick on the path you expect them to take, then drop Sky Flare on whoever it roots.',
    name: 'Lyra Dawnflare', title: 'the Beacon', role: 'Artillery', hard: 3, mana: [300, 25, 5, .35],
    blurb: 'Carries a caged sun from the great lighthouse, and can point it at you.',
    hp: 570, hpL: 79, ad: 54, adL: 4.4, as: .82, range: 8.6, ms: 6.4, armor: 15, armorL: 2.3, regen: 3, scale: .92, ap: 10, apL: 6,
    ab: [
      { n: 'Sky Flare', d: L => `Fire a flare high and far. It lands after 0.8s for ${[90, 145, 200][L]} damage.`, type: 'point', range: 15, r: 2.5, mp: [45, 50, 55], cd: [6.5, 5.8, 5.1], ai: { k: 'aoe', range: 14, delay: .8, clear: 1 },
        cast(s, h, L, a) { s.fx('flare', { x0: h.x, z0: h.z, x: a.x, z: a.z, t: .8, r: 2.5 }); s.after(.8, () => { s.fx('boom', { x: a.x, z: a.z, r: 2.5, c: 0xffd84a }); s.area(h.team, a.x, a.z, 2.5, e => { s.dmg(h, e, [90, 145, 200][L] + .75 * h.ap, 'abl'); s.buff(e, 'reveal', 1, 2); }); }); } },
      { n: 'Tripwick', d: L => `Set a lantern for 25s. The first enemy to come close is rooted for ${[1, 1.3, 1.6][L]}s and burned for ${[70, 110, 150][L]}.`, type: 'point', range: 7, r: 2.4, mp: [65, 70, 75], cd: [13, 11.5, 10], ai: { k: 'summon', range: 7 },
        cast(s, h, L, a) { const z = s.zone({ x: a.x, z: a.z, r: 2, t: 25, team: h.team, src: h, kind: 'wick', tick: .1, foe: () => { if (z.done || z.t0 - z.t < .7) return; z.done = 1; z.t = 0; s.fx('boom', { x: a.x, z: a.z, r: 3, c: 0xffd84a }); s.area(h.team, a.x, a.z, 3, e => { s.dmg(h, e, [70, 110, 150][L] + .5 * h.ap, 'abl'); s.buff(e, 'root', 1, [1, 1.3, 1.6][L]); }); } }); } },
      { n: 'Caught in the Light', p: 'lit', d: L => `Heroes hit by her abilities are lit up for 3s: your side sees them, and they take ${[6, 10, 14][L]}% more damage.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Great Lens', d: L => `Focus a lighthouse on a distant spot. After 1.4s the beam lands for ${[230, 370, 510][L]} damage.`, type: 'point', range: 34, r: 4.6, mp: [90, 105, 120], cd: [80, 67, 54], ai: { k: 'aoe', range: 30, delay: 1.4, ult: 1 },
        cast(s, h, L, a) { s.fx('warn', { x: a.x, z: a.z, r: 4.6, t: 1.4, c: 0xffd84a }); s.after(1.4, () => { s.fx('beam', { x: a.x, z: a.z, r: 4.6 }); s.fx('shake', { x: a.x, z: a.z, v: .5 }); s.area(h.team, a.x, a.z, 4.6, e => { s.dmg(h, e, [230, 370, 510][L] + .85 * h.ap, 'abl'); s.buff(e, 'reveal', 1, 3); }); }); } },
    ] },
  edrik: { // mana: [at level 1, per level, a second, a second per level]; mp: cost by ability level
    tip: 'Keep his mana high, because it is also his damage. Trap someone in Rib Cage, then Draw Marrow and spend the next 30 seconds casting everything.',
    name: 'Vaelen Marrowrend', title: 'the Flesh-Sculptor', role: 'Mage', hard: 3, mana: [300, 25, 7, .5],
    blurb: 'Gaunt, patient and always hungry. Draws the marrow out of his enemies and burns it as mana.',
    hp: 615, hpL: 86, ad: 51, adL: 4, as: .76, range: 6.4, ms: 6.25, armor: 19, armorL: 2.6, regen: 3, scale: 1.08, ap: 10, apL: 6,
    passive: { hunger: 1, n: 'Hollow Hunger', d: 'Only for Vaelen: the more mana he holds, the harder his abilities hit, up to 20% more when full. Each attack that lands gives him back 8 mana.' },
    ab: [
      { n: 'Bone Auger', d: L => `Fire a spinning bone drill through everyone in a line for ${[76, 122, 168][L]} damage.`, type: 'dir', range: 11, w: 1.8, mp: [40, 45, 50], cd: [5, 4.5, 4], ai: { k: 'line', range: 9.5, speed: 24, clear: 1 },
        cast(s, h, L, a) { s.proj({ src: h, x: h.x, z: h.z, dx: a.dx, dz: a.dz, speed: 24, range: 11, r: .95, pierce: 1, kind: 'auger', hit: e => s.dmg(h, e, [76, 122, 168][L] + .55 * h.ap, 'abl') }); } },
      { n: 'Rib Cage', d: L => `Giant ribs close over a spot after half a second: ${[65, 105, 145][L]} damage, and anyone caught is held for ${[1.1, 1.35, 1.6][L]}s.`, type: 'point', range: 9, r: 2.8, mp: [70, 75, 80], cd: [13, 12, 11], ai: { k: 'aoe', range: 9, delay: .5 },
        cast(s, h, L, a) { s.fx('warn', { x: a.x, z: a.z, r: 2.8, t: .5, c: 0xe0405a }); s.after(.5, () => { s.zone({ x: a.x, z: a.z, r: 2.8, t: [1.1, 1.35, 1.6][L], team: h.team, src: h, kind: 'ribs', tick: 9 }); s.area(h.team, a.x, a.z, 2.8, e => { s.dmg(h, e, [65, 105, 145][L] + .45 * h.ap, 'abl'); s.buff(e, 'root', 1, [1.1, 1.35, 1.6][L]); }); }); } },
      { n: 'Marrow Feast', p: 'feast', d: L => `An enemy falling near him feeds him. A hero gives back ${[90, 140, 190][L]} health and mana, anything smaller ${[6, 10, 14][L]}.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Draw Marrow', d: L => `Pull the marrow out of an enemy hero: ${[210, 330, 450][L]} damage over a second, slowing them by 35%. It fills your mana and lets you hold 10% more than your maximum for 30s. Costs no mana.`, type: 'unit', range: 7.5, cd: [80, 68, 55], ai: { k: 'exec', range: 7.5, at: .75, ult: 1 },
        cast(s, h, L, a) { const e = a.unit; for (const i of [0, 1, 2]) s.after(.1 + i * .45, () => { if (h.dead || e.dead || Math.hypot(e.x - h.x, e.z - h.z) > 13) return; if (!i) { s.buff(h, 'brim', .1, 30); s.stats(h); h.mana = h.mm; s.fx('ring', { x: h.x, z: h.z, r: 3, c: 0xe0405a }); }
            s.fx('marrow', { x0: e.x, z0: e.z, x: h.x, z: h.z }); s.buff(e, 'slow', .35, .8); s.dmg(h, e, [70, 110, 150][L] + .28 * h.ap, 'abl'); }); } },
    ] },
  orla: {
    tip: 'Set Votives where the fight will be, then throw Tapers: every candle in reach throws one too. Keep setting new ones: a fourth puts out the oldest, and it bursts.',
    name: 'Seraphina Waxveil', title: 'the Pale Mourner', role: 'Mage', hard: 2, mana: [300, 25, 5, .35],
    blurb: 'Mourns every soul she burns, and burns them anyway. Her candles fight beside her.',
    order: [3, 1, 0, 2], hp: 650, hpL: 95, ad: 51, adL: 4, as: .76, range: 7.6, ms: 6.2, armor: 19, armorL: 2.6, regen: 3, scale: 1.05, ap: 10, apL: 6,
    ab: [
      { n: 'Taper', d: L => `Throw a burning taper for ${[82, 126, 170][L]} damage. Each Votive within reach of that spot throws one too, for 35% of the damage.`, type: 'point', range: 10.5, r: 2.3, mp: [45, 50, 55], cd: [5.5, 5, 4.5], ai: { k: 'aoe', range: 10.5, delay: .5, clear: 1 },
        cast(s, h, L, a) { const v = [82, 126, 170][L] + .55 * h.ap, one = (o, t, k) => { s.fx('taper', { x0: o.x, z0: o.z, x: a.x, z: a.z, t, r: 2.3 }); s.after(t, () => { s.fx('boom', { x: a.x, z: a.z, r: 2.3, c: 0xb878ff }); s.area(h.team, a.x, a.z, 2.3, e => s.dmg(h, e, v * k, 'abl')); }); };
          one(h, .5, 1); s.votives(h).filter(z => Math.hypot(z.x - a.x, z.z - a.z) < 12).forEach((z, i) => one(z, .62 + i * .12, .35)); } },
      { n: 'Votive', d: L => `Set down a tall candle for 14s, up to three at once. It scorches enemies beside it for ${[24, 38, 52][L]} damage a second.`, type: 'point', range: 8, r: 2.6, mp: [50, 55, 60], cd: [7.5, 6.5, 5.5], ai: { k: 'summon', range: 8 },
        cast(s, h, L, a) { s.votive(h, a.x, a.z, L, 14); } },
      { n: 'Last Light', p: 'wake', d: L => `When a Votive goes out it bursts for ${[45, 70, 95][L]} damage and slows by 30%. She heals ${[15, 25, 35][L]} for each one.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'The Long Vigil', d: L => `Seven great candles rise in a circle and burn everyone inside for ${[105, 165, 225][L]} damage a second over 3s, slowing them by 30%. Three stay behind as Votives.`, type: 'point', range: 12, r: 5.5, mp: [90, 105, 120], cd: [82, 70, 57], ai: { k: 'aoe', range: 11.5, delay: .7, ult: 1 },
        cast(s, h, L, a) { s.fx('warn', { x: a.x, z: a.z, r: 5.5, t: .7, c: 0xb878ff }); s.after(.7, () => { s.zone({ x: a.x, z: a.z, r: 5.5, t: 3, team: h.team, src: h, kind: 'vigil', tick: .5, foe: e => { s.dmg(h, e, ([105, 165, 225][L] + .38 * h.ap) * .5, 'abl'); s.buff(e, 'slow', .3, .6); } });
            s.after(3, () => { for (let i = 0; i < 3; i++) s.votive(h, a.x + Math.cos(i * 2.0944) * 3, a.z + Math.sin(i * 2.0944) * 3, L, 8); }); }); } },
    ] },
  nerys: {
    tip: 'Tie Off two or more enemies first, then have everyone hit whichever one is easiest to reach.',
    name: 'Mora Tideweaver', title: 'the Fate-Binder', role: 'Controller', hard: 2, mana: [300, 25, 5, .35],
    blurb: 'Ties fates together, so that hurting one enemy hurts them all.',
    order: [3, 1, 0, 2], hp: 620, hpL: 89, ad: 50, adL: 3.8, as: .75, range: 6.8, ms: 6.25, armor: 20, armorL: 2.8, regen: 4, scale: 1.02, ap: 10, apL: 5.5,
    ab: [
      { n: 'Cast Net', d: L => `Throw a weighted net: ${[72, 112, 152][L]} damage and a 30% slow for 1.5s.`, type: 'point', range: 10, r: 2.7, mp: [45, 50, 55], cd: [6.5, 5.9, 5.3], ai: { k: 'aoe', range: 10, delay: .45, clear: 1 },
        cast(s, h, L, a) { s.fx('net', { x0: h.x, z0: h.z, x: a.x, z: a.z, t: .45, r: 2.7 }); s.after(.45, () => { s.fx('ring', { x: a.x, z: a.z, r: 2.7, c: 0x35d8c4 }); s.area(h.team, a.x, a.z, 2.7, e => { s.dmg(h, e, [72, 112, 152][L] + .55 * h.ap, 'abl'); s.buff(e, 'slow', .3, 1.5); }); }); } },
      { n: 'Tie Off', d: L => `Rope up to three enemies together for 5s, dealing ${[45, 72, 99][L]}. While tied, each one also takes ${[28, 35, 42][L]}% of the damage done to the others.`, type: 'point', range: 9.5, r: 4, mp: [65, 70, 75], cd: [14, 13, 12], ai: { k: 'aoe', range: 9, delay: 0 },
        cast(s, h, L, a) { const l = []; s.area(h.team, a.x, a.z, 4, e => { if (e.kind !== 'tower' && e.kind !== 'core') l.push(e); }); l.sort((p, q) => (q.kind === 'hero') - (p.kind === 'hero') || Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z)); s.fx('ring', { x: a.x, z: a.z, r: 4, c: 0x35d8c4 }); const g = l.slice(0, 3); for (const e of g) s.dmg(h, e, [45, 72, 99][L] + .35 * h.ap, 'abl'); s.tie(g, [.28, .35, .42][L], 5); } },
      { n: 'Shared Thread', p: 'thread', d: L => `Hurting a hero with an ability heals her and her most wounded friend nearby for ${[25, 40, 55][L]}. Once every 3s.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'The Great Haul', d: L => `A huge net closes after 0.7s. Everyone in it is hauled to the middle for ${[170, 270, 370][L]} damage and tied together for 5s, sharing 40% of the damage they take.`, type: 'point', range: 12, r: 6.3, mp: [90, 105, 120], cd: [88, 74, 60], ai: { k: 'aoe', range: 11, delay: .7, ult: 1 },
        cast(s, h, L, a) { s.fx('net', { x0: h.x, z0: h.z, x: a.x, z: a.z, t: .7, r: 6.3 }); s.after(.7, () => { const g = []; s.fx('shake', { x: a.x, z: a.z, v: .4 }); s.fx('ring', { x: a.x, z: a.z, r: 6.3, c: 0x35d8c4 }); s.area(h.team, a.x, a.z, 6.3, e => { if (e.kind === 'tower' || e.kind === 'core') return; const dx = a.x - e.x, dz = a.z - e.z, d = Math.hypot(dx, dz) || 1; s.dmg(h, e, [170, 270, 370][L] + .6 * h.ap, 'abl'); if (d > 1.6) s.knock(e, dx / d, dz / d, d - 1.3, .35); s.buff(e, 'slow', .4, 1.5); g.push(e); }); s.tie(g.sort((p, q) => (q.kind === 'hero') - (p.kind === 'hero')).slice(0, 6), .4, 5); }); } },
    ] },
  jory: {
    tip: 'Keep moving to build charge, and let it go on a hero, not a creep. Slip arrives fully charged, so attack straight after it.',
    name: 'Kaelen Volt', title: 'the Storm-Hewer', role: 'Skirmisher', hard: 2, mana: [240, 20, 4, .3],
    blurb: 'Raised every eel in the tank on his back by hand. They are never calm.',
    hp: 640, hpL: 88, ad: 57, adL: 4.8, as: .86, range: 2.6, ms: 6.85, armor: 22, armorL: 2.9, regen: 4, scale: 1,
    passive: { static: 1, n: 'Live Wire', d: 'Moving builds charge. At full charge, the next attack leaps between up to three enemies for extra damage that grows with level.' },
    ab: [
      { n: 'Eel Whip', d: L => `Lash an eel through everyone in a line for ${[70, 112, 154][L]} damage. Each hero hit adds a quarter of a full charge.`, type: 'dir', range: 7, w: 2, mp: [50, 55, 60], cd: [7, 6.3, 5.6], ai: { k: 'line', range: 6.6, speed: 40, clear: 1 },
        cast(s, h, L, a) { s.proj({ src: h, x: h.x, z: h.z, dx: a.dx, dz: a.dz, speed: 40, range: 7, r: 1, pierce: 1, kind: 'eel', hit: e => { s.dmg(h, e, [70, 112, 154][L] + .65 * h.bad + .3 * h.ap, 'abl'); if (e.kind === 'hero') h.charge = Math.min(100, (h.charge || 0) + 25); } }); } },
      { n: 'Live Water', p: 'wet', d: L => `He builds charge ${[30, 60, 90][L]}% faster, runs ${[8, 12, 16][L]}% faster when fully charged, and heals ${[20, 35, 50][L]} when he lets it go.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Slip', d: L => `Slide through enemies for ${[55, 88, 121][L]} damage and arrive fully charged.`, type: 'dir', range: 7, w: 2, mp: [65, 70, 75], cd: [13, 11.5, 10], ai: { k: 'dash', range: 7 },
        cast(s, h, L, a) { s.dash(h, a.dx, a.dz, 7, 28, { r: 1.5, trail: 1, hit: e => s.dmg(h, e, [55, 88, 121][L] + .5 * h.bad + .3 * h.ap, 'abl'), end: () => { h.charge = 100; } }); } },
      { n: 'Break the Tank', d: L => `Let them all out for 5s. Twice a second a bolt strikes the nearest enemy for ${[52, 82, 112][L]} damage and leaps to one more. You run 15% faster.`, type: 'self', r: 6.5, mp: [90, 105, 120], cd: [82, 70, 57], ai: { k: 'near', r: 5, ult: 1 },
        cast(s, h, L) { s.fx('ring', { x: h.x, z: h.z, r: 6.5, c: 0xe6ff4a }); s.buff(h, 'haste', .15, 5); s.zone({ x: h.x, z: h.z, r: 6.5, t: 5, team: h.team, src: h, follow: h, kind: 'loose', tick: 9 }); for (let i = 0; i < 10; i++) s.after(.1 + i * .5, () => { if (h.dead) return; const n = s.close(h, h, 6.5); if (n) s.arc(h, h, n, [52, 82, 112][L] + .24 * h.bad + .15 * h.ap, 2, .7); }); } },
    ] },
  ebba: {
    tip: 'Stand in front. Drop Gate stops enemy shots as well as enemies, and High Water hits harder the more your friends are being hurt.',
    name: 'Helga Ironwall', title: 'the Bulwark', role: 'Guardian', hard: 1, mana: [240, 20, 4, .3],
    blurb: 'Carries a sluice gate on her arm. What it holds back comes out all at once.',
    hp: 745, hpL: 114, ad: 66, adL: 5.5, as: .83, range: 2.4, ms: 5.7, armor: 27, armorL: 3.5, regen: 5, scale: 1.15,
    ab: [
      { n: 'Held Water', p: 'held', d: L => `Helga and friends close to her take ${[10, 14, 18][L]}% less damage, and her attacks splash for ${[18, 30, 42][L]}.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Drop Gate', d: L => `Drop a gate across the way for ${[3, 3.5, 4][L]}s. Enemies and their shots cannot pass, but friends can. It lands for ${[50, 80, 110][L]} damage. Tower shots still get through.`, type: 'point', range: 6, r: 3.4, shape: 'bar', half: 3.4, mp: [70, 75, 80], cd: [16, 15, 14], ai: { k: 'summon', range: 6 },
        cast(s, h, L, a) { const nx = -a.dz, nz = a.dx, t = [3, 3.5, 4][L]; s.fx('gate', { x: a.x, z: a.z, nx, nz, life: t }); s.area(h.team, a.x, a.z, 4, e => { const u = (e.x - a.x) * nx + (e.z - a.z) * nz, v = (e.x - a.x) * a.dx + (e.z - a.z) * a.dz; if (Math.abs(u) < 3.4 + e.r && Math.abs(v) < 1.3 + e.r) s.dmg(h, e, [50, 80, 110][L] + .35 * h.ap, 'abl'); }); for (let i = -3; i <= 3; i++) s.walls.push({ x: a.x + nx * i * 1.05, z: a.z + nz * i * 1.05, r: .7, team: h.team, t, shots: 1 }); } },
      { n: 'Shoulder In', d: L => `Charge behind the gate, stunning enemies you hit for 0.7s and dealing ${[60, 95, 130][L]}. Where you stop, you and friends nearby get a ${[70, 115, 160][L]} shield.`, type: 'dir', range: 7.5, w: 2.6, mp: [65, 70, 75], cd: [14, 12.5, 11], ai: { k: 'dash', range: 7.5 },
        cast(s, h, L, a) { s.dash(h, a.dx, a.dz, 7.5, 21, { r: 1.7, hit: e => { s.dmg(h, e, [60, 95, 130][L] + .4 * h.ap, 'abl'); s.buff(e, 'stun', 1, .7); }, end: () => { s.fx('ring', { x: h.x, z: h.z, r: 4.5, c: 0x9fd4ff }); for (const e of s.heroes) if (e.team === h.team && !e.dead && Math.hypot(e.x - h.x, e.z - h.z) < 4.5) { e.shield = Math.max(e.shield, [70, 115, 160][L] + .3 * h.ap + .03 * h.mhp); e.shieldT = 3; e.onShield = null; } } }); } },
      { n: 'High Water', d: L => `For 4s, you and friends nearby take ${[35, 42, 50][L]}% less damage. Then the gate bursts for ${[130, 210, 290][L]} damage plus half of what it held back, up to ${[200, 320, 440][L]} more.`, type: 'self', r: 7, mp: [90, 105, 120], cd: [90, 76, 62], ai: { k: 'near', r: 6, ult: 1 },
        cast(s, h, L) { const pot = { held: 0 }; s.zone({ x: h.x, z: h.z, r: 7, t: 4, team: h.team, src: h, follow: h, kind: 'high', tick: .1, ally: e => { if (e.kind === 'hero') { s.buff(e, 'guard', [.35, .42, .5][L], .25); e.pot = pot; } } }); s.after(4, () => { if (h.dead) return; s.fx('boom', { x: h.x, z: h.z, r: 7, c: 0x5aa8e8 }); s.fx('shake', { x: h.x, z: h.z, v: .6 }); const v = [130, 210, 290][L] + .5 * h.ap + Math.min([200, 320, 440][L], pot.held * .5); s.area(h.team, h.x, h.z, 7, e => s.dmg(h, e, v, 'abl')); }); } },
    ] },
  magnus: {
    tip: 'Every hit slides a coin onto a hero. Build up coins with quick attacks, then make your Final Demand.',
    name: 'Aurelius Bloodtithe', title: 'the Iron Arbiter', role: 'Marksman', hard: 2, mana: [240, 20, 4, .3],
    blurb: 'Every crossing has a fare. Shoots coins, keeps count, and always collects.',
    hp: 520, hpL: 67, ad: 50, adL: 4.2, as: .82, range: 7.9, ms: 6.55, armor: 17, armorL: 2.4, regen: 3, scale: 1.02,
    passive: { toll: 1, n: 'Everybody Pays', d: 'Each hit on an enemy hero slides a coin onto them, up to 8, and pays Aurelius 3 gold. Coins fall off after 8s without a new one.' },
    ab: [
      { n: 'Loose Change', d: L => `Flick a heavy coin for ${[65, 104, 143][L]} damage. It bounces to two more enemies, doing 25% less each time.`, type: 'dir', range: 11, w: 1.3, mp: [45, 50, 55], cd: [6.5, 5.8, 5.1], ai: { k: 'line', range: 10, speed: 28, clear: 1 },
        cast(s, h, L, a) { const seen = new Set(), v = [65, 104, 143][L] + .65 * h.ad + .3 * h.ap; const flick = (x, z, dx, dz, n, range) => s.proj({ src: h, x, z, dx, dz, speed: 28, range, r: .75, kind: 'coin', pierce: 1, hit: (e, p) => { if (p.used || seen.has(e.id)) return; p.used = p.done = 1; seen.add(e.id); s.dmg(h, e, v * Math.pow(.75, n), 'abl'); if (n > 1) return; const o = s.close(h, e, 7, seen); if (o) { const d = Math.hypot(o.x - e.x, o.z - e.z) || 1; flick(e.x, e.z, (o.x - e.x) / d, (o.z - e.z) / d, n + 1, 9); } } }); flick(h.x, h.z, a.dx, a.dz, 0, 11); } },
      { n: 'Toll Gate', d: L => `Lay a toll line for 6s. Each enemy who crosses it takes ${[65, 104, 143][L]} damage, is slowed by 35% for 1.5s and, if a hero, gets two extra coins.`, type: 'point', range: 9, r: 4.5, shape: 'bar', half: 4.5, mp: [70, 75, 80], cd: [15, 14, 13], ai: { k: 'aoe', range: 8, delay: .2 },
        cast(s, h, L, a) { const seen = new Set(); s.zone({ x: a.x, z: a.z, r: 4.5, rect: [-a.dz, a.dx, 4.5, .9], t: 6, team: h.team, src: h, kind: 'toll', tick: .05, foe: e => { if (seen.has(e.id)) return; seen.add(e.id); s.dmg(h, e, [65, 104, 143][L] + .4 * h.ad + .3 * h.ap, 'abl'); s.buff(e, 'slow', .35, 1.5); s.coin(h, e, 2); } }); } },
      { n: 'Quick Count', p: 'count', d: L => `Each hit on a hero makes him attack ${[20, 32, 44][L]}% faster and move ${[8, 12, 16][L]}% faster for 2.5s.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Final Demand', d: L => `Call in one hero's debt after 0.6s: ${[150, 240, 330][L]} damage plus ${[22, 34, 46][L]} for each coin on them. If it defeats them you collect 100 extra gold.`, type: 'unit', range: 10, mp: [90, 105, 120], cd: [72, 60, 48], ai: { k: 'exec', range: 10, at: .6, ult: 1 },
        cast(s, h, L, a) { const e = a.unit; s.fx('demand', { id: e.id, x: e.x, z: e.z, t: .6 }); s.buff(e, 'reveal', 1, 1); s.after(.6, () => { if (e.dead) return; const n = s.coins(h, e); e.coinU = 0; s.fx('payday', { x: e.x, z: e.z, n }); s.dmg(h, e, [150, 240, 330][L] + .6 * h.bad + .4 * h.ap + n * [22, 34, 46][L], 'abl'); if (e.dead) s.give(h, 100, true); }); } },
    ] },
  jewel: {
    tip: 'Throw your sword into a crowd, then plant the other and run rings around them. The glowing path is where the swords come up.',
    name: 'Jewel Blade', title: 'the Twin Edge', role: 'Assassin', hard: 2, mana: [240, 20, 4, .3],
    blurb: 'Elf-born, trained in shadow, sworn to two swords. Cuts deep, drinks deep when the edge thirsts, and never runs in a straight line by accident.',
    hp: 600, hpL: 85, ad: 58, adL: 4.9, as: .9, range: 2.4, ms: 6.95, armor: 23, armorL: 3, regen: 5, scale: 1.05,
    ab: [
      { n: 'Blade Cyclone', d: L => `Throw a sword that whirls round an enemy hero for ${[.5, 1, 1.5][L]}s, leaping to other heroes close by. Then they bleed for ${[.5, 1, 1.5][L]}s.`, type: 'unit', range: 9, mp: [55, 65, 75], cd: [10, 9, 8], ai: { k: 'exec', range: 9, at: 1.01 },
        cast(s, h, L, a) { const seen = new Set(), e = a.unit; s.proj({ src: h, x: h.x, z: h.z, homing: e, speed: 30, kind: 'jblade', hit: () => s.cyclone(h, e, L, seen) }); } },
      { n: 'Thirsting Edge', d: L => `For 5s he attacks ${[30, 45, 60][L]}% faster, and every attack on a hero heals him for ${[2, 3, 4][L]}% of his health. A third as much from anything else.`, type: 'self', r: 3, mp: [40, 45, 50], cd: [14, 13, 12], ai: { k: 'steroid' },
        cast(s, h, L) { s.buff(h, 'thirst', L + 1, 5); s.buff(h, 'as2', [.3, .45, .6][L], 5); s.fx('ring', { x: h.x, z: h.z, r: 2.2, c: 0x3dffc0 }); } },
      { n: 'Third Cut', d: L => `Every third attack is a critical strike with ${[100, 200, 300][L]}% extra damage.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Earthbound Blade', d: L => `Stab a sword into the ground and run: your path is marked for ${[3, 3.5, 4][L]}s. Then swords burst from the whole path for ${[300, 400, 500][L]}% of your attack damage.`, type: 'self', r: 3, mp: [90, 105, 120], cd: [80, 68, 56], ai: { k: 'near', r: 6, ult: 1 },
        cast(s, h, L) { const t = [3, 3.5, 4][L]; h.trail = { t, L, pts: [[h.x, h.z]] }; s.buff(h, 'haste', .25, t); s.fx('stab', { id: h.id, x: h.x, z: h.z, t }); } },
    ] },
  eira: {
    tip: 'Keep enemy heroes at a distance and Still Air makes every arrow hit harder. When one rushes you, blow them back with Winter\'s Breath.',
    name: 'Eira Hollowfrost', title: 'the Winter Warden', role: 'Marksman', hard: 1, mana: [240, 20, 4, .3],
    blurb: 'Walked the frozen reservoir alone for nine winters. Her arrows carry the cold with them.',
    hp: 505, hpL: 66, ad: 50, adL: 4.1, as: .8, range: 8, ms: 6.65, armor: 16, armorL: 2.4, regen: 3, scale: 1,
    ab: [
      { n: 'Rimefletch', d: L => `For 5s her arrows are frozen: each deals ${[14, 24, 34][L]} extra damage and slows by ${[20, 28, 36][L]}%.`, type: 'self', r: 3, mp: [40, 45, 50], cd: [11, 10, 9], ai: { k: 'steroid' },
        cast(s, h, L) { s.buff(h, 'rime', L + 1, 5); s.fx('ring', { x: h.x, z: h.z, r: 2.2, c: 0x9fe6ff }); } },
      { n: "Winter's Breath", d: L => `A freezing gust for ${[55, 90, 125][L]} damage. It throws enemies back and heroes cannot use abilities for ${[1.4, 1.8, 2.2][L]}s.`, type: 'dir', range: 6.5, w: 3.6, mp: [65, 70, 75], cd: [15, 13.5, 12], ai: { k: 'near', r: 6 },
        cast(s, h, L, a) { s.fx('cone', { x: h.x, z: h.z, dx: a.dx, dz: a.dz, r: 6.5, c: 0xbfeeff }); s.cone(h, a, 6.5, 70, e => { s.dmg(h, e, [55, 90, 125][L] + .35 * h.bad + .4 * h.ap, 'abl'); s.buff(e, 'hush', 1, [1.4, 1.8, 2.2][L]); const dx = e.x - h.x, dz = e.z - h.z, d = Math.hypot(dx, dz) || 1; s.knock(e, dx / d, dz / d, 3.5, .25); }); } },
      { n: 'Still Air', p: 'still', d: L => `While no enemy hero is close to her, her attacks hit ${[12, 20, 28][L]}% harder.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Hail of Needles', d: L => `Loose four waves of ice arrows in a wide fan. Each wave deals ${[75, 115, 155][L]} damage and slows by 30%.`, type: 'dir', range: 12, w: 6, mp: [90, 105, 120], cd: [72, 61, 50], ai: { k: 'line', range: 10, speed: 30, ult: 1 },
        cast(s, h, L, a) { const base = Math.atan2(a.dz, a.dx); for (let w = 0; w < 4; w++) s.after(w * .3 + .05, () => { if (h.dead) return; const seen = new Set(), v = [75, 115, 155][L] + .3 * h.bad + .25 * h.ap;
          for (let i = -2; i <= 2; i++) { const q = base + i * .14 + (w % 2 ? .07 : 0); s.proj({ src: h, x: h.x, z: h.z, dx: Math.cos(q), dz: Math.sin(q), speed: 30, range: 12, r: .6, kind: 'needle', pierce: 1, hit: e => { if (seen.has(e.id)) return; seen.add(e.id); s.dmg(h, e, v, 'abl'); s.buff(e, 'slow', .3, 1.2); } }); } }); } },
    ] },
  torv: {
    tip: 'Every ability shakes the ground around you, so get close first. Raise a Faultline behind a hero to cut off the way home, then call Worldsplitter in the thick of it.',
    name: 'Torvald Faultborn', title: 'the Quarry King', role: 'Guardian', hard: 2, mana: [240, 20, 4, .3],
    blurb: 'The curse turned his quarry to water and him to stone. Where he stamps, the ground remembers it was a mountain.',
    hp: 725, hpL: 108, ad: 62, adL: 5.2, as: .8, range: 2.5, ms: 5.75, armor: 26, armorL: 3.4, regen: 5, scale: 1.2,
    ab: [
      { n: 'Faultline', d: L => `Split the ground in a straight line for ${[60, 100, 140][L]} damage and a ${[.8, 1, 1.2][L]}s stun. A ridge of rock stays for ${[3, 3.5, 4][L]}s that enemies cannot cross.`, type: 'dir', range: 10, w: 1.6, mp: [65, 70, 75], cd: [15, 14, 13], ai: { k: 'line', range: 8.5, speed: 60, clear: 1 },
        cast(s, h, L, a) { const t = [3, 3.5, 4][L]; s.fx('fault', { x: h.x, z: h.z, dx: a.dx, dz: a.dz, r: 10, life: t }); s.area(h.team, h.x + a.dx * 5, h.z + a.dz * 5, 6, e => { const u = (e.x - h.x) * a.dx + (e.z - h.z) * a.dz, v = Math.abs((e.z - h.z) * a.dx - (e.x - h.x) * a.dz); if (u < 0 || u > 10 + e.r || v > .8 + e.r) return; s.dmg(h, e, [60, 100, 140][L] + .4 * h.ap + .3 * h.bad, 'abl'); s.buff(e, 'stun', 1, [.8, 1, 1.2][L]); }); for (let u = 1.6; u <= 10; u += 1) s.walls.push({ x: h.x + a.dx * u, z: h.z + a.dz * u, r: .55, team: h.team, t }); } },
      { n: 'Boulder Drop', d: L => `Hurl yourself at a spot. Landing deals ${[55, 90, 125][L]} damage and slows by 40%.`, type: 'point', range: 7.5, r: 3, mp: [55, 60, 65], cd: [13, 11.5, 10], ai: { k: 'dash', range: 7.5 },
        cast(s, h, L, a) { const d = Math.max(.5, Math.hypot(a.x - h.x, a.z - h.z)); s.dash(h, a.dx, a.dz, d, d / .45, { hop: 1, end: () => { s.fx('boom', { x: h.x, z: h.z, r: 3, c: 0xc99a55 }); s.area(h.team, h.x, h.z, 3, e => { s.dmg(h, e, [55, 90, 125][L] + .4 * h.bad + .3 * h.ap, 'abl'); s.buff(e, 'slow', .4, 1.5); }); s.tremor(h); } }); } },
      { n: 'Restless Stone', p: 'tremor', d: L => `Each ability he uses shakes the ground around him: ${[30, 50, 70][L]} damage and a ${[.4, .55, .7][L]}s stun. Boulder Drop shakes again where it lands.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Worldsplitter', d: L => `Bring both fists down. Every enemy nearby takes ${[110, 170, 230][L]} damage, plus ${[25, 38, 50][L]} for each enemy caught.`, type: 'self', r: 7, mp: [90, 105, 120], cd: [80, 68, 56], ai: { k: 'near', r: 5.5, ult: 1 },
        cast(s, h, L) { const c = []; s.area(h.team, h.x, h.z, 7, e => { if (e.kind !== 'tower' && e.kind !== 'core') c.push(e); }); const v = [110, 170, 230][L] + .4 * h.ap + .4 * h.bad + [25, 38, 50][L] * Math.min(8, c.length); s.fx('split', { x: h.x, z: h.z, r: 7 }); s.fx('shake', { x: h.x, z: h.z, v: .9 }); for (const e of c) s.dmg(h, e, v, 'abl'); } },
    ] },
  morwen: {
    tip: 'Line enemies up for Run-on Line, strike out the caster who matters, and write Final Entry just before your friends pile in.',
    name: 'Morwen Blackledger', title: 'the Drowned Registrar', role: 'Mage', hard: 2, mana: [300, 30, 5, .4],
    blurb: 'Kept the register of the drowned until the dead began to answer. Now whatever she writes comes true.',
    hp: 610, hpL: 86, ad: 50, adL: 3.8, as: .76, range: 7.6, ms: 6.3, armor: 19, armorL: 2.6, regen: 3, scale: 1, ap: 10, apL: 6,
    ab: [
      { n: 'Run-on Line', d: L => `A long stroke of ink for ${[95, 150, 205][L]} damage that slows by 35%. Each enemy it passes through makes it hit the next one 25% harder.`, type: 'dir', range: 11, w: 1.6, mp: [55, 65, 75], cd: [8, 7, 6], ai: { k: 'line', range: 9.5, speed: 26 },
        cast(s, h, L, a) { let n = 0; s.proj({ src: h, x: h.x, z: h.z, dx: a.dx, dz: a.dz, speed: 26, range: 11, r: .8, kind: 'inkline', pierce: 1, hit: e => { s.dmg(h, e, ([95, 150, 205][L] + .55 * h.ap) * (1 + .25 * n++), 'abl'); s.buff(e, 'slow', .35, 1.5); s.fx('boom', { x: e.x, z: e.z, r: 1.2, c: 0x8a4ae0 }); } }); } },
      { n: 'Strike Through', d: L => `Cross out a hero: ${[90, 145, 200][L]} damage, and they cannot use abilities for ${[1.4, 1.9, 2.4][L]}s.`, type: 'unit', range: 8, mp: [70, 75, 80], cd: [14, 13, 12], ai: { k: 'exec', range: 8, at: 1.01 },
        cast(s, h, L, a) { const e = a.unit; s.fx('rope', { a: h.id, b: e.id, x: e.x, z: e.z, t: .4 }); s.fx('boom', { x: e.x, z: e.z, r: 1.6, c: 0x5a2aa8 }); s.buff(e, 'hush', 1, [1.4, 1.9, 2.4][L]); s.dmg(h, e, [90, 145, 200][L] + .4 * h.ap, 'abl'); } },
      { n: 'Marginalia', p: 'margin', d: L => `Her abilities stain heroes, burning them for ${[60, 96, 132][L]} more over 3s and giving her back ${[12, 18, 24][L]} mana.`, type: 'passive', cd: [0, 0, 0], ai: {} },
      { n: 'Final Entry', d: L => `Write a hero's name. For 5s the ledger counts the damage they take, then they suffer ${[200, 310, 420][L]} damage plus ${[25, 35, 45][L]}% of everything counted.`, type: 'unit', range: 9, mp: [100, 120, 140], cd: [75, 64, 53], ai: { k: 'exec', range: 9, at: .9, ult: 1 },
        cast(s, h, L, a) { const e = a.unit, l = e.ledger = { sum: 0 }; s.buff(e, 'reveal', 1, 5); for (let i = 0; i < 5; i++) s.after(i, () => { if (!e.dead && e.ledger === l) s.fx('demand', { id: e.id, x: e.x, z: e.z, t: .9 }); });
          s.after(5, () => { if (e.ledger !== l) return; e.ledger = null; if (e.dead) return; s.fx('boom', { x: e.x, z: e.z, r: 2.6, c: 0x8a4ae0 }); s.dmg(h, e, [200, 310, 420][L] + .6 * h.ap, 'abl'); if (!e.dead) s.dmg(h, e, l.sum * [.25, .35, .45][L], 'tie'); }); } },
    ] },
};
const HERO_IDS = ['bram', 'edrik', 'orla', 'morwen']; HERO_IDS.push(...Object.keys(HEROES).filter(h => !HERO_IDS.includes(h))); // mages first

/* Levels where every hero jumps in power (the ultimate also grows here) */
const SPIKES = [5, 8, 11];
/* from: owning that item takes its price off */
const ITEMS = {
  boots: { n: 'Mudlark Boots', cost: 300, ms: .9, d: 'Move faster.' },
  adze: { n: 'Whetted Adze', cost: 350, ad: 14, d: 'Hit harder.' },
  plumb: { n: 'Brass Plumb', cost: 350, ap: 24, d: 'Stronger abilities.' },
  coat: { n: 'Oilskin Coat', cost: 350, hp: 200, regen: 3, d: 'More health.' },
  hammer: { n: 'Pumpjack Hammer', cost: 1250, from: 'adze', ad: 50, d: 'Heavy attack damage.' },
  trowel: { n: 'Quickset Trowel', cost: 1150, from: 'adze', ad: 14, as: .38, d: 'Every third attack deals 45 extra.', p: 'third' },
  siphon: { n: 'Leech Siphon', cost: 1050, from: 'adze', ad: 26, ls: .15, d: 'Attacks heal you.' },
  level: { n: 'Lodestone Level', cost: 1150, from: 'plumb', ap: 62, cdr: .1, d: 'Power, and shorter cooldowns.' },
  lens: { n: 'Glasswright Lens', cost: 1300, from: 'plumb', ap: 60, d: 'Abilities scorch heroes for 4% of their health.', p: 'scorch' },
  baro: { n: 'Storm Barometer', cost: 1000, from: 'plumb', ap: 36, cdr: .15, ms: .3, d: 'Casting gives a burst of speed.', p: 'gust' },
  coffer: { n: 'Cofferdam Plate', cost: 1200, from: 'coat', hp: 420, armor: 26, d: 'Very hard to break.' },
  anchor: { n: "Bargeman's Anchor", cost: 1100, from: 'coat', hp: 320, armor: 14, ad: 12, d: 'Your attacks slow.', p: 'drag' },
};

/* Strategies: what to buy, in order, and which abilities to raise first (the ultimate is always taken when it unlocks).
   The player slides from all tank to all damage; each hero's mixed build sits in the middle. */
const PLAN_KINDS = ['tank', 'tank1', 'std', 'dmg1', 'dmg'], PLAN_NAMES = { tank: 'Full tank', tank1: 'Mostly tank', std: 'Default', dmg1: 'Mostly damage', dmg: 'Full damage' };
const STANCE = { tank: [1, .84], tank1: [1, .92], std: [1, 1], dmg1: [1.06, 1.05], dmg: [1.12, 1.1] }; // damage dealt, damage taken
const PLANS = (() => {
  const P = (items, order, good, bad) => ({ build: ['boots', ...items.split(' ')], order, good, bad });
  const HEROPLANS = {
    tull: { std: P('coffer anchor siphon hammer coffer', [0, 2, 1], 'Sturdy front-liner who still hits back.', 'Slow to take down towers and wrights.'), dmg: P('hammer siphon trowel hammer anchor', [0, 2, 1], 'Slams and punches that finish people off.', 'No longer a wall. If you charge in first, you may not walk out.'), tank: P('coffer coffer anchor coffer anchor', [1, 0, 2], 'Can hold a causeway alone while a friend or two does the hitting.', 'Barely scratches anyone. You need friends to do the damage.') },
    ines: { std: P('trowel siphon coffer hammer trowel', [0, 2, 1], 'Steady attacks, and some health later on.', 'Fragile until the plate arrives.'), dmg: P('trowel hammer trowel hammer siphon', [0, 2, 1], 'The fastest way to melt heroes and towers from range.', 'One good hit combo drops you. Stay behind someone.'), tank: P('coffer siphon coffer anchor trowel', [2, 1, 0], 'Survives being jumped, and slows people so friends can catch them.', 'Loses most of the damage your side counts on from you.') },
    oda: { std: P('level baro coffer lens level', [0, 2, 1], 'An even mix of healing and harm.', 'Neither side of it is the best on the field.'), dmg: P('level lens level lens baro', [0, 1, 2], 'Heron Dart becomes a real threat.', 'Easy to catch, and your rain heals less for longer.'), tank: P('coffer baro coffer anchor level', [2, 0, 1], 'Stays alive in the middle of the fight, so the healing keeps coming.', 'Almost no threat alone. Weaker heals than a full power build.') },
    bram: { std: P('level lens coffer level baro', [0, 1, 2], 'Strong slag, with cooldowns to match.', 'Not much health, so keep your distance.'), dmg: P('level level lens level lens', [0, 1, 2], 'The hardest burst in the game. Full bricks end fights.', 'Anyone who reaches you wins. Bellows is your only way out.'), tank: P('coffer lens coffer anchor level', [1, 0, 2], 'Can stand close and blast people off with Bellows.', 'Slag and bricks hit far softer. You will not burst anyone down.') },
    vesper: { std: P('siphon hammer coffer trowel hammer', [0, 1, 2], 'Quick kills and healing from attacks.', 'Thin until late. Pick fights you can leave.'), dmg: P('hammer trowel hammer trowel siphon', [0, 2, 1], 'Out of the mist, one hit can decide a fight.', 'If the first strike does not finish it, you are the one who dies.'), tank: P('coffer siphon anchor coffer hammer', [1, 0, 2], 'Stays in the fight long enough to reach a second kill.', 'Loses the sudden kills. Fleeing heroes will get away.') },
    pell: { std: P('level coffer lens baro level', [0, 1, 2], 'Solid rivets and plating, and enough health to use them.', 'No quick burst on a single hero.'), dmg: P('level lens level baro level', [0, 1, 2], 'Rivets clear lanes and hurt heroes.', 'Soft target until the plates stack up.'), tank: P('coffer anchor coffer baro level', [2, 1, 0], 'Decks and shields for the whole team, with the health to lead the way.', 'Very little damage.') },
    hob: { std: P('level coffer baro lens coffer', [0, 1, 2], 'Tolls, silence and the health to deliver them.', 'Must get close to matter.'), dmg: P('level lens level baro lens', [0, 1, 2], 'Both tolls hurt, and Storm Bell can win a fight outright.', 'You still have to stand close, now without the health for it.'), tank: P('coffer coffer anchor baro coffer', [1, 0, 2], 'Walks in, hushes everyone and does not fall over.', 'The bells hardly hurt. Someone else has to finish.') },
    sabla: { std: P('lens coffer level baro level', [0, 1, 2], 'Salt that stacks up, and health to stay in reach.', 'Short range. Slippery heroes can kite you.'), dmg: P('lens level level baro level', [0, 1, 2], 'Every third coat of salt cracks like a hammer.', 'Short range and little health is a risky mix.'), tank: P('coffer lens coffer anchor coffer', [2, 0, 1], 'Salt Crust on a big body: holds the White Desert to the end.', 'Slow to kill anything. Salt cracks for much less.') },
    gant: { std: P('siphon coffer hammer anchor trowel', [0, 2, 1], 'Tough brawler who heals as he punches.', 'Can be kept at range by careful heroes.'), dmg: P('siphon hammer trowel hammer hammer', [0, 2, 1], 'Wins almost any fist fight, and takes towers fast.', 'Melts under fire on the way in.'), tank: P('coffer anchor coffer siphon coffer', [1, 0, 2], 'Heals with every swing and will not go down.', 'Enemies can simply ignore you and hit your friends.') },
    tamsin: { std: P('level lens coffer baro level', [0, 1, 2], 'Long range flares with quick cooldowns.', 'Weak up close.'), dmg: P('level level lens level lens', [0, 1, 2], 'Flares and the Great Lens hit from beyond their sight.', 'The softest target on the map if anyone finds you.'), tank: P('coffer baro coffer level anchor', [1, 2, 0], 'Tripwicks for the team, and you survive an ambush.', 'Flares lose their sting, and that was your best tool.') },
    edrik: { std: P('level lens coffer level baro', [0, 1, 2], 'Drills hard while the marrow is full.', 'Runs dry in long fights.'), dmg: P('level lens level lens level', [0, 1, 2], 'A full tank of marrow makes every drill brutal.', 'No health to spare, and empty mana leaves you with nothing.'), tank: P('coffer lens coffer anchor coffer', [2, 1, 0], 'Cages people up close, and lives to draw marrow again.', 'Drills hit softly.') },
    orla: { std: P('level lens coffer level baro', [0, 1, 2], 'Candles and tapers together cover a lot of ground.', 'Needs a moment to set up. Weak when caught on the move.'), dmg: P('level level lens level lens', [0, 2, 1], 'Three candles and one good Snuff can empty a causeway.', 'Very little health. If they reach you before the candles are down, you lose.'), tank: P('coffer lens coffer baro level', [2, 1, 0], 'Stands among the candles and heals each time they go out.', 'Tapers barely sting. You hold ground, but you do not finish anyone.') },
    nerys: { std: P('level coffer baro lens coffer', [0, 1, 2], 'Nets to catch them and ropes to make the whole team hit harder.', 'Not much threat when nobody follows up.'), dmg: P('level lens level level baro', [0, 1, 2], 'A tied group takes your nets several times over.', 'Easy to kill, and one enemy alone makes the ropes useless.'), tank: P('coffer baro coffer anchor level', [2, 1, 0], 'Shared Thread and plenty of health keep two of you standing.', 'Your own damage nearly disappears. Friends must do the hitting.') },
    jory: { std: P('siphon coffer hammer trowel anchor', [0, 2, 1], 'In and out with a jolt each time, and enough health to try again.', 'Has to keep moving. Slows and roots ruin the rhythm.'), dmg: P('hammer siphon trowel hammer trowel', [0, 2, 1], 'Every charged hit tears through a group.', 'Thin for a close-up fighter. Pick your moment to go in.'), tank: P('coffer siphon coffer anchor coffer', [1, 0, 2], 'Can stay in the live water while the eels do the work.', 'The jolts are small. Strong single heroes will outlast you.') },
    ebba: { std: P('coffer anchor hammer coffer siphon', [0, 2, 1], 'Shoves, blocks and still hits hard enough to be noticed.', 'Slow to finish anyone who runs.'), dmg: P('hammer siphon hammer anchor trowel', [0, 2, 1], 'The gate becomes a weapon, and the charge starts kills.', 'You go in first without the health for it. High Water has to be ready.'), tank: P('coffer coffer anchor coffer anchor', [2, 1, 0], 'The safest place on the map is behind you.', 'Harmless on your own. If your friends are weak, so are you.') },
    magnus: { std: P('trowel siphon coffer hammer trowel', [0, 2, 1], 'Coins pile up quickly, and there is some health to hide behind.', 'Short on escapes. Quick Count is all you have.'), dmg: P('trowel hammer trowel hammer siphon', [0, 2, 1], 'Final Demand on a hero covered in coins is a death sentence.', 'Anyone who jumps on you will usually win.'), tank: P('coffer siphon coffer anchor trowel', [1, 2, 0], 'Holds a causeway with toll lines and survives an ambush.', 'Coins stack slowly, so the Demand is a small bill.') },
    jewel: { std: P('siphon hammer coffer trowel hammer', [0, 1, 2], 'Bursts of fast, healing cuts, with health to stay in the fight.', 'Has to reach people. Roots and slows hurt.'), dmg: P('hammer trowel hammer trowel siphon', [0, 2, 1], 'Third cuts and the sword path finish almost anyone.', 'Very thin. A missed ultimate leaves you exposed.'), tank: P('coffer siphon anchor coffer hammer', [1, 0, 2], 'Heals so much that he is hard to put down.', 'Loses the sudden kills.') },
    morwen: { std: P('level lens coffer level baro', [0, 1, 2], 'Long lines, a well timed silence and enough health to write it.', 'No way out if someone reaches you.'), dmg: P('level level lens level lens', [0, 1, 2], 'A lined up wave of heroes is rubbed out.', 'Very little health.'), tank: P('coffer lens coffer baro level', [1, 2, 0], 'Stands close enough to silence anyone who dives.', 'The ink stings far less.') },
    eira: { std: P('trowel siphon coffer hammer trowel', [0, 2, 1], 'Steady frozen arrows, with some health for later.', 'Fragile until the plate arrives.'), dmg: P('trowel hammer trowel hammer siphon', [0, 2, 1], 'Picks heroes apart from a long way off.', 'Once someone reaches you, you only have one gust.'), tank: P('coffer siphon coffer anchor trowel', [1, 0, 2], 'Lives through a jump and keeps everyone slowed.', 'The arrows sting far less.') },
    torv: { std: P('coffer anchor hammer coffer siphon', [0, 2, 1], 'Hard to kill, and the stuns do the work.', 'Slow to finish anyone who gets away.'), dmg: P('level lens coffer level baro', [0, 2, 1], 'Faultline and Worldsplitter hit like a rockfall.', 'Thinner, and you have to walk in first.'), tank: P('coffer coffer anchor coffer anchor', [2, 0, 1], 'Stands in the middle and shakes everyone, again and again.', 'Your own blows barely count.') },
  };
  const PURE = { ap: 'level lens level baro level', ad: 'hammer trowel siphon hammer trowel' };
  for (const id in HEROPLANS) {
    const H = HEROPLANS[id], power = H.dmg.build.some(i => i === 'level' || i === 'lens'), d = PURE[power ? 'ap' : 'ad'].split(' '), own = H.std.build.find(i => !['boots', 'coffer', 'anchor', 'coat'].includes(i));
    H.tank = P('coffer coffer coffer coffer coffer', H.tank.order, H.tank.good, H.tank.bad);
    H.tank1 = P(`coffer ${own} coffer anchor coffer`, H.std.order, 'Hard to kill, with one weapon so you still count.', 'Kills come slowly. Fight next to your friends.');
    H.dmg1 = P(`${d[0]} ${d[1]} coffer ${d[2]} ${d[3]}`, H.std.order, 'Hits hard, with one plate to survive a mistake.', 'Still goes down quickly if caught alone.');
    H.dmg = P(d.join(' '), H.dmg.order, H.dmg.good, H.dmg.bad);
  }
  return HEROPLANS;
})();
if (typeof module !== 'undefined') module.exports = { RUINS, TOWER_X, TOWER_HP, TOWER_AD, STANCE, PLANS, PLAN_KINDS, PLAN_NAMES, MAP, laneZ, TEAM_NAMES, TIDE, ROCKS, HOUSES, REEDS, CAMPS, WILD, LOOKOUTS, TRAILS, TREES, segD, edge, SPIKES, HEROES, HERO_IDS, ITEMS };
