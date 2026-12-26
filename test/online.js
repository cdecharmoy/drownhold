// Several browser players over ?local=1. Needs playwright and three@0.128.0: node test/online.js
const { chromium } = require(process.argv[2] || 'playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const root = path.join(__dirname, '..'), three = fs.readFileSync(process.env.THREE_JS || require.resolve('three/build/three.min.js'));
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split(/[?#]/)[0].replace(/\/$/, '/index.html')); try { const b = fs.readFileSync(f); r.setHeader('content-type', { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }[path.extname(f)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } });
const fail = [], check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) fail.push(what); };
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] }), ctx = await b.newContext({ viewport: { width: 844, height: 390 } }), errs = [];
  await ctx.route(/cdnjs.*three/, r => r.fulfill({ body: three, contentType: 'text/javascript' })); await ctx.route(/fonts\./, r => r.abort()); await ctx.route(/jsdelivr.*three@/, r => r.fulfill({ body: fs.readFileSync(path.join(path.dirname(require.resolve('three/package.json')), r.request().url().split('@0.128.0/')[1])), contentType: 'text/javascript' }));
  const base = `http://localhost:${srv.address().port}/?local=1`;
  const open = async url => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForSelector('#load', { state: 'detached', timeout: 120000 }); return p; };
  const tap = (p, sel) => p.evaluate(s => document.querySelector(s).click(), sel), text = (p, id) => p.evaluate(i => document.getElementById(i).textContent, id);
  const until = (p, f, a) => p.waitForFunction(f, a, { timeout: 120000, polling: 100 });
  const label = (p, t) => until(p, t => document.getElementById('play').textContent.startsWith(t), t);
  const still = p => p.evaluate(() => { SF.View.real = SF.View.real || SF.View.frame; SF.View.frame = () => {}; }); // six software-drawn pages would crawl

  const host = await open(base); await tap(host, '#friendBtn'); const url = await host.textContent('.card .tip');
  const guests = []; for (let i = 0; i < 5; i++) { guests.push(await open(url)); await still(guests[i]); }
  const [sam, ada, bo, cy, di] = guests, all = [host, ...guests];
  for (const [i, p] of all.entries()) await p.evaluate(n => { const get = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return k === 'spanfall-name' ? JSON.stringify(n) : get.call(this, k); }; /* one browser, so names would otherwise be shared */ const e = document.getElementById('nm'); e.value = n; e.oninput(); }, ['Chris', 'Sam <b>', 'Ada', 'Bo', 'Cy', 'Di'][i]);
  await until(host, () => document.getElementById('note').textContent.includes('Di'));
  const sides = () => Promise.all(all.map(p => p.evaluate(() => document.body.classList.contains('dark-side') ? 1 : 0)));
  console.log('seats', JSON.stringify(await sides()));
  check((await sides()).filter(s => s === 0).length === 3, 'a full side overflows to the other');
  const late = await open(url); await until(late, () => document.querySelector('.card h2')?.textContent === 'That game is full'); check(true, 'a seventh player is turned away'); await late.close();
  const locked = await sides(); await tap(sam, `#sides button[data-s="${1 - locked[1]}"]`); await sam.waitForTimeout(300); check((await sides())[1] === locked[1], 'cannot join a full side');

  const heroes = ['bram', 'sabla', 'vesper', 'ebba', 'jewel', 'torv'];
  await tap(sam, '#roster button[data-h=bram]'); await tap(sam, '#play'); // a friend locks bram first
  await until(host, () => document.getElementById('note').textContent.includes('Ready:'));
  await tap(host, '#roster button[data-h=bram]'); check((await text(host, 'play')).includes('taken'), 'the host cannot take a locked hero');
  await tap(sam, '#play'); await tap(sam, '#roster button[data-h=sabla]'); await tap(sam, '#play');
  await tap(host, '#roster button[data-h=bram]'); await tap(host, '#play'); await label(host, 'Waiting for 4');
  for (const [i, p] of [ada, bo, cy, di].entries()) { await tap(p, `#roster button[data-h=${heroes[i + 2]}]`); await tap(p, '#play'); }
  await label(host, 'Start match'); await host.screenshot({ path: os.tmpdir() + '/drownhold-lobby.png' });
  await still(host); await tap(host, '#play');

  const begin = async ps => { for (const p of ps) await p.waitForSelector('[data-ready]', { timeout: 120000 }); for (const p of ps) await tap(p, '[data-ready]'); };
  const state = p => p.evaluate(() => { const G = SF.game; return { t: G.t, me: G.heroes.indexOf(G.player), humans: G.heroes.filter(h => !h.bot).length, captain: G.captain ? G.heroes.indexOf(G.captain) : null, heroes: G.heroes.map(h => h.hero), say: document.getElementById('say').textContent }; });
  const run = (ps, t) => Promise.all(ps.map(p => until(p, t => SF.game && SF.game.t >= t, t)));
  const record = p => p.evaluate(() => { window.sums = {}; const G = SF.game, tick = G.tick.bind(G); let n = 0; G.tick = () => { tick(); if (++n % 30 === 0) window.sums[n] = gameHash(G); }; });
  const agree = async (ps, what) => { const s = await Promise.all(ps.map(p => p.evaluate(() => window.sums))); const ticks = Object.keys(s[0]).filter(k => s.every(x => k in x)); check(ticks.length > 3 && ticks.every(k => s.every(x => x[k] === s[0][k])), `${what}: same game on ${ps.length} devices (${ticks.length} checks)`); };
  for (const p of all) await until(p, () => !!SF.game);
  for (const p of all) await record(p);
  await begin(all);
  for (const [i, p] of all.entries()) await p.evaluate(i => dispatchEvent(new KeyboardEvent('keydown', { key: i % 2 ? 'ArrowRight' : 'ArrowLeft' })), i);
  await run(all, 8); await agree(all, 'three against three');
  await host.evaluate(() => { SF.View.frame = SF.View.real; }); await host.waitForTimeout(2500); await host.screenshot({ path: os.tmpdir() + '/drownhold-versus.png' }); await still(host);
  const s = await Promise.all(all.map(state)); check(new Set(s.map(x => x.me)).size === 6 && s.every(x => x.humans === 6 && x.captain === null), 'six people, six heroes, even bots');
  check(new Set(s[0].heroes).size === 6, 'no hero twice: ' + s[0].heroes.join());

  await di.close({ runBeforeUnload: true }); await cy.close({ runBeforeUnload: true });
  const rest = [host, sam, ada, bo], from = (await state(host)).t; await run(rest, from + 6); await agree(rest, 'after two leave');
  const after = await Promise.all(rest.map(state)); check(after.every(x => x.humans === 4), 'bots took the two empty places');

  const finish = async ps => { await Promise.all(ps.map(p => p.evaluate(() => { const G = SF.game; G.over = { win: 0, t: G.t }; G.events.push({ e: 'over', win: 0 }); }))); for (const p of ps) await p.waitForSelector('[data-a=next]', { timeout: 120000 }); };
  await finish(rest); for (const p of rest) await tap(p, '[data-a=next]');
  // rematch: everyone on one side plays together
  const home = await host.evaluate(() => document.body.classList.contains('dark-side') ? 1 : 0);
  await bo.close({ runBeforeUnload: true });
  for (const p of [sam, ada]) if (await p.evaluate(h => (document.body.classList.contains('dark-side') ? 1 : 0) !== h, home)) await tap(p, `#sides button:not(.on)`); // on a small screen one button flips sides
  for (const [i, p] of [sam, ada, host].entries()) { await tap(p, `#roster button[data-h=${heroes[i]}]`); await tap(p, '#play'); await p.waitForTimeout(300); }
  await label(host, 'Start match'); await tap(host, '#play');
  const team = [host, sam, ada]; for (const p of team) await until(p, () => !!SF.game && !SF.game.over);
  for (const p of team) await record(p);
  await begin(team); await run(team, 6); await agree(team, 'rematch, together');
  const t = await Promise.all(team.map(state)); console.log(JSON.stringify(t.map(x => [x.me, x.humans, x.captain])));
  check(t.every(x => x.humans === 3 && x.captain !== null && x.captain === t[0].me), 'bots follow the host again');
  const allies = await sam.evaluate(() => document.getElementById('allies').innerText.replace(/\n+/g, ' | ') + ' // ' + [...SF.game.friends.values()].join()); console.log('friends seen', allies); await sam.screenshot({ path: os.tmpdir() + '/drownhold-friends.png' });
  await host.close({ runBeforeUnload: true }); await until(sam, () => SF.game.heroes.filter(h => !h.bot).length === 1); const was = (await state(sam)).t; await run([sam], was + 3); check(true, 'when the host leaves, play goes on alone');
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log(fail.length ? `${fail.length} failed` : 'all passed'); await b.close(); srv.close(); process.exit(fail.length ? 1 : 0);
});
