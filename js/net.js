/* Online co-op: both devices run the same simulation and send each other only button presses (lockstep). */
const NET_DELAY = 6; // ticks between pressing a button and it taking effect

/* Every change a player can make to the game goes through here, so it happens identically on both devices. */
function applyInput(G, slot, k, v) {
  const h = G.heroes[slot]; if (!h) return; const ent = id => G.ents.find(e => e.id === id) || null;
  if (k === 'cmd') { if (h.dead) return; const c = { ...v[0] }; if (c.t === 'attack') { c.on = ent(c.on); if (!c.on) return; } if (c.t !== 'stop') { h.recall = 0; h.tp = null; } h.cmd = c; }
  else if (k === 'recall') { if (h.dead || G.over) return; if (h.recall > 0) h.recall = 0; else { h.cmd = { t: 'stop' }; h.wind = 0; h.tp = null; h.recall = 4; } }
  else if (k === 'hold') { h.hold = v[0]; if (v[0]) { h.recall = 0; h.tp = null; } }
  else if (k === 'focus') h.focus = v[0] === null ? null : ent(v[0]);
  else if (k === 'unfocus') { h.focus = null; if (h.cmd.t === 'attack' && h.cmd.on.kind === 'hero') h.cmd = { t: 'stop' }; }
  else if (k === 'rebuild') h.queue = G.buildFor(h);
  else if (k === 'clear') h.queue = [];
  else if (k === 'first') h.order = [v[0], ...h.order.filter(q => q !== v[0])];
  else if (k === 'auto') { h.auto = v[0]; if (h.auto && G.started !== false) G.levelBot(h); }
  else if (k === 'ready') { h.isReady = true; if (G.humans.every(i => G.heroes[i].isReady)) { G.started = true; for (const i of G.humans) if (G.heroes[i].auto) G.levelBot(G.heroes[i]); } }
  else if (['teleport', 'cast', 'level', 'ward', 'order', 'unorder', 'sell', 'setPlan'].includes(k)) G[k](h, ...v.map(x => x === null ? undefined : x));
}

/* Safari and Chrome round sin, cos and friends differently in the last digit, which would slowly pull the two games apart.
   Online matches swap in versions built only from + - * / and sqrt, which every browser rounds the same way. */
function steadyMath() {
  const PI = Math.PI, TAU = PI * 2, round = Math.round, sqrt = Math.sqrt, abs = Math.abs;
  const sin = x => { x -= TAU * round(x / TAU); if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x; const q = x * x; let t = x, s = x; for (let n = 2; n < 18; n += 2) { t *= -q / (n * (n + 1)); s += t; } return s; };
  const atan = z => { z = z / (1 + sqrt(1 + z * z)); z = z / (1 + sqrt(1 + z * z)); const q = z * z; let t = z, s = z; for (let n = 3; n < 30; n += 2) { t *= -q; s += t / n; } return 4 * s; };
  Math.sin = sin; Math.cos = x => sin(x + PI / 2);
  Math.atan2 = (y, x) => { if (!x && !y) return 0; if (abs(x) >= abs(y)) { const a = atan(y / x); return x > 0 ? a : a + (y >= 0 ? PI : -PI); } return (y > 0 ? PI / 2 : -PI / 2) - atan(x / y); };
  Math.hypot = (...a) => { let s = 0; for (const v of a) s += v * v; return sqrt(s); };
}

// cheap fingerprint of the game, to notice if the two devices drift apart
function gameHash(G) {
  let s = 0;
  for (const e of G.ents) s = (Math.imul(s, 31) + Math.round(e.x * 1000) + Math.imul(Math.round(e.z * 1000), 7) + Math.imul(Math.round(e.hp * 10), 13)) | 0;
  return s;
}

/* me/them: indexes into G.heroes. send(msg) must arrive reliably and in order. */
function Lockstep(G, me, them, send, CHECK = 60) {
  let n = 0, mine = [];
  const local = new Map(), remote = new Map(), sums = new Map(), theirs = new Map();
  for (let i = 0; i < NET_DELAY; i++) { local.set(i, []); remote.set(i, []); }
  G.humans = [me, them].sort((a, b) => a - b); G.started = false;
  const verify = at => { if (sums.has(at) && theirs.has(at)) { if (sums.get(at) !== theirs.get(at)) net.desync = true; sums.delete(at); theirs.delete(at); } };
  const net = {
    desync: false,
    get tick() { return n; },
    input(k, v) { const l = mine[mine.length - 1]; if (k === 'cmd' && l && l.k === 'cmd') l.v = v; else mine.push({ k, v }); },
    receive(m) { if (m.sum !== undefined) { theirs.set(m.at, m.sum); verify(m.at); } else if (m.in) remote.set(m.tick, m.in); },
    // call once per 1/30 s; returns false while waiting for the other device
    step() {
      if (!remote.has(n)) return false;
      local.set(n + NET_DELAY, mine); send({ tick: n + NET_DELAY, in: mine }); mine = [];
      for (const slot of G.humans) { const m = slot === me ? local : remote; for (const c of m.get(n)) applyInput(G, slot, c.k, JSON.parse(JSON.stringify(c.v))); m.delete(n); }
      if (G.started) G.tick(); n++;
      if (n % CHECK === 0) { const sum = gameHash(G); sums.set(n, sum); send({ at: n, sum }); verify(n); }
      return true;
    },
  };
  return net;
}

/* The connection: a direct WebRTC link, introduced by PeerJS's free server. ?local=1 links two tabs, for testing. */
const Link = (() => {
  const PEER_JS = 'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js', local = /[?&]local=1/.test(location.search);
  const load = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = PEER_JS; s.onload = ok; s.onerror = () => no(new Error('offline')); document.head.append(s); });
  const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  // on: { open(), data(msg), close(), error() }
  function tabs(code, host, on) {
    const ch = new BroadcastChannel('dh-' + code); let up = false;
    ch.onmessage = e => { const m = e.data; if (m.from === host) return; if (m.hi) { if (!up) { up = true; ch.postMessage({ from: host, hi: 1 }); on.open(); } } else if (m.bye) on.close(); else on.data(m.d); };
    if (!host) ch.postMessage({ from: host, hi: 1 });
    return { send: d => ch.postMessage({ from: host, d }), close: () => { ch.postMessage({ from: host, bye: 1 }); ch.close(); } };
  }
  async function peer(code, host, on) {
    await load(); const id = 'drownhold-' + code, p = host ? new Peer(id) : new Peer(); let conn = null, shut = false;
    const wire = c => { conn = c; c.on('open', () => on.open()); c.on('data', d => on.data(d)); c.on('close', () => { if (!shut) on.close(); }); c.on('error', () => { if (!shut) on.close(); }); };
    p.on('error', () => { if (!shut && !(conn && conn.open)) on.error(); });
    if (host) p.on('connection', c => { if (conn) c.close(); else wire(c); }); else p.on('open', () => wire(p.connect(id, { reliable: true, serialization: 'json' })));
    return { send: d => { if (conn && conn.open) conn.send(d); }, close: () => { shut = true; p.destroy(); } };
  }
  return { available: local || /\.github\.io$|^localhost$/.test(location.hostname), newCode, open: (code, host, on) => local ? Promise.resolve(tabs(code, host, on)) : peer(code, host, on) };
})();
