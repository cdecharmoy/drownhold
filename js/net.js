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

/* me and humans: indexes into G.heroes. The host passes every guest's presses on to the others, and it alone says when someone has dropped.
   send(msg) must arrive reliably and in order. */
function Lockstep(G, me, humans, send, { delay = NET_DELAY, host = me, check = 60 } = {}) {
  let n = 0, mine = [];
  const inputs = new Map(), upTo = new Map(), sums = new Map(), theirs = new Map(), gone = new Map();
  for (const s of humans) { const m = new Map(); for (let i = 0; i < delay; i++) m.set(i, []); inputs.set(s, m); upTo.set(s, delay); }
  G.humans = [...humans].sort((a, b) => a - b); G.started = false;
  const verify = (s, at) => { const k = s + ':' + at; if (sums.has(at) && theirs.has(k)) { if (sums.get(at) !== theirs.get(k)) { if (me === host) net.bad.add(s); else net.desync = true; } theirs.delete(k); } };
  function leave() { // a bot takes over from anyone who dropped, on the same tick on every device
    for (const s of G.humans.slice()) if (gone.has(s) && gone.get(s) <= n) {
      const h = G.heroes[s]; h.bot = true; h.thinkT = 0; h.hold = false; G.levelBot(h); G.humans.splice(G.humans.indexOf(s), 1);
      if (!G.started && G.humans.every(i => G.heroes[i].isReady)) { G.started = true; for (const i of G.humans) if (G.heroes[i].auto) G.levelBot(G.heroes[i]); }
    }
  }
  const net = {
    desync: false, bad: new Set(), // bad: guests whose game no longer matches the host's
    get tick() { return n; },
    input(k, v) { const l = mine[mine.length - 1]; if (k === 'cmd' && l && l.k === 'cmd') l.v = v; else mine.push({ k, v }); },
    receive(m) {
      if (m.drop !== undefined) gone.set(m.drop, m.tick);
      else if (m.sum !== undefined) { if (me === host || m.s === host) { theirs.set(m.s + ':' + m.at, m.sum); verify(m.s, m.at); } }
      else if (m.in && inputs.has(m.s)) { inputs.get(m.s).set(m.tick, m.in); upTo.set(m.s, m.tick + 1); }
    },
    // host only: the first tick a player has sent nothing for, and who we are waiting on
    heard: s => upTo.get(s),
    missing: () => G.humans.filter(s => s !== me && !inputs.get(s).has(n)),
    // call once per 1/30 s; returns false while waiting for another device
    step() {
      leave();
      if (G.humans.some(s => s !== me && !inputs.get(s).has(n))) return false;
      inputs.get(me).set(n + delay, mine); send({ s: me, tick: n + delay, in: mine }); mine = [];
      for (const s of G.humans) { const m = inputs.get(s); for (const c of m.get(n)) applyInput(G, s, c.k, JSON.parse(JSON.stringify(c.v))); m.delete(n); }
      if (G.started) G.tick(); n++;
      if (n % check === 0) { const sum = gameHash(G); sums.set(n, sum); sums.delete(n - check * 8); send({ s: me, at: n, sum }); for (const s of G.humans) if (s !== me) verify(s, n); }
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
  /* One host, up to five guests, each wired to the host only.
     on: { open(id), data(msg, id), close(id), error() }. The host is id 0; send(msg) from the host goes to every guest, send(msg, id) to one. */
  const GUESTS = 5;
  function tabs(code, host, on) {
    const ch = new BroadcastChannel('dh-' + code), me = host ? 'host' : newCode(), ids = new Map(); let n = 0, up = false;
    const who = id => [...ids].find(([, v]) => v === id)?.[0], post = m => ch.postMessage({ from: me, ...m });
    ch.onmessage = e => {
      const m = e.data; if (m.to && m.to !== me) return; if (!host && m.from !== 'host') return;
      if (host) {
        if (m.hi) { if (ids.has(m.from)) return; if (ids.size >= GUESTS) { post({ to: m.from, d: { full: 1 } }); return; } ids.set(m.from, ++n); post({ to: m.from, hi: 1 }); on.open(n); }
        else if (ids.has(m.from)) { const id = ids.get(m.from); if (m.bye) { ids.delete(m.from); on.close(id); } else on.data(m.d, id); }
      } else if (m.hi) { if (!up) { up = true; on.open(0); } } else if (m.bye) on.close(0); else on.data(m.d, 0);
    };
    if (!host) post({ hi: 1 });
    return {
      send: (d, id) => { if (!host) post({ to: 'host', d }); else for (const [k, v] of ids) if (id === undefined || v === id) post({ to: k, d }); },
      kick: id => { const k = who(id); if (k) { post({ to: k, bye: 1 }); ids.delete(k); } },
      close: () => { post({ bye: 1 }); ch.close(); },
    };
  }
  async function peer(code, host, on) {
    await load(); const id = 'drownhold-' + code, p = host ? new Peer(id) : new Peer(), conns = new Map(); let n = 0, shut = false;
    const wire = (c, who) => { conns.set(who, c); const gone = () => { if (!shut && conns.get(who) === c) { conns.delete(who); on.close(who); } }; c.on('open', () => on.open(who)); c.on('data', d => on.data(d, who)); c.on('close', gone); c.on('error', gone); };
    p.on('error', () => { if (!shut && ![...conns.values()].some(c => c.open)) on.error(); });
    if (host) p.on('connection', c => { if (conns.size >= GUESTS) c.on('open', () => { c.send({ full: 1 }); setTimeout(() => c.close(), 500); }); else wire(c, ++n); }); else p.on('open', () => wire(p.connect(id, { reliable: true, serialization: 'json' }), 0));
    return {
      send: (d, to) => { for (const [who, c] of conns) if (c.open && (to === undefined || who === to)) c.send(d); },
      kick: who => { const c = conns.get(who); if (c) { conns.delete(who); c.close(); } },
      close: () => { shut = true; p.destroy(); },
    };
  }
  return { available: local || /\.github\.io$|^localhost$/.test(location.hostname), newCode, open: (code, host, on) => local ? Promise.resolve(tabs(code, host, on)) : peer(code, host, on) };
})();
