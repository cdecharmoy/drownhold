// Two browser players over ?local=1. Needs playwright and three@0.128.0: node test/online.js
const { chromium } = require(process.argv[2] || 'playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = require('path').join(__dirname, '..'), three = fs.readFileSync(process.env.THREE_JS || require.resolve('three/build/three.min.js'));
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split(/[?#]/)[0].replace(/\/$/, '/index.html')); try { const b = fs.readFileSync(f); r.setHeader('content-type', { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }[path.extname(f)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } });
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 640, height: 360 } }), errs = [];
  await ctx.route(/cdnjs.*three/, r => r.fulfill({ body: three, contentType: 'text/javascript' })); await ctx.route(/fonts\./, r => r.abort()); await ctx.route(/jsdelivr.*three@/, r => r.fulfill({ body: fs.readFileSync(path.join(path.dirname(require.resolve('three/package.json')), r.request().url().split('@0.128.0/')[1])), contentType: 'text/javascript' }));
  const base = `http://localhost:${srv.address().port}/?local=1`;
  const open = async url => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForSelector('#load', { state: 'detached', timeout: 90000 }); return p; };
  const h = await open(base); await h.click('#friendBtn'); const url = await h.textContent('.card .tip');
  const g = await open(url); const look = p => p.evaluate(() => [document.getElementById('play').textContent, document.getElementById('note').textContent]);
  await h.waitForFunction(() => document.getElementById('note').textContent.startsWith('Step 2'));
  console.log('connected, host', JSON.stringify(await look(h))); console.log('connected, friend', JSON.stringify(await look(g)));
  await g.bringToFront(); await g.fill('#nm', 'Sam <b>'); await h.bringToFront(); await h.fill('#nm', 'Chris');
  await g.bringToFront(); await g.click('#roster button[data-h=bram]'); await g.click('#play'); // the friend locks a hero first
  await h.bringToFront(); await h.click('#roster button[data-h=bram]'); await g.bringToFront();
  await h.waitForFunction(() => document.getElementById('play').textContent.includes('taken')); console.log('host sees', JSON.stringify(await look(h)));
  await g.click('#play'); await g.click('#roster button[data-h=sabla]'); await h.bringToFront(); await h.click('#roster button[data-h=vesper]'); await h.click('#roster button[data-h=bram]'); await h.click('#play'); await g.bringToFront(); await g.click('#play');
  for (const p of [h, g]) await p.waitForSelector('[data-ready]', { timeout: 60000 });
  await h.click('[data-ready]'); await g.click('[data-ready]');
  await g.bringToFront(); await g.keyboard.down('ArrowRight'); await g.waitForTimeout(8000);
  console.log('allies', await g.evaluate(() => document.getElementById('allies').innerText.replace(/\n+/g, ' | ')), '| friend name', await g.evaluate(() => SF.game.friendName));
  await g.mouse.move(600, 150); await g.waitForTimeout(7000); await g.screenshot({ path: require('os').tmpdir() + '/drownhold-ally.png' });
  console.log('guest moving', await g.evaluate(() => JSON.stringify([document.getElementById('sheet').hidden, SF.game.player.cmd, SF.game.player.x, SF.game.t])));
  await g.keyboard.up('ArrowRight'); await h.bringToFront(); await h.waitForTimeout(3000);
  const state = p => p.evaluate(() => { const G = SF.game; return { t: +G.t.toFixed(1), started: G.started, me: G.heroes.indexOf(G.player), humans: G.heroes.filter(h => !h.bot).map(h => [h.hero, h.team, +h.x.toFixed(1), h.cmd.t]), say: document.getElementById('say').textContent }; });
  console.log('host', JSON.stringify(await state(h))); console.log('guest', JSON.stringify(await state(g)));
  await g.screenshot({ path: require('os').tmpdir() + '/drownhold-guest.png' });
  // finish the match, then rematch on the same link with a new hero for the friend
  const finish = p => p.evaluate(() => { const G = SF.game; const c = G.cores[1]; G.over = { win: 0, t: G.t }; G.events.push({ e: 'over', win: 0 }); });
  await g.bringToFront(); await finish(g); await g.waitForSelector('[data-a=next]', { timeout: 60000 }); await h.bringToFront(); await finish(h); await h.waitForSelector('[data-a=next]', { timeout: 60000 });
  await h.click('[data-a=next]'); console.log('rematch starts blank', JSON.stringify(await look(h)));
  await h.click('#roster button[data-h=bram]'); await h.click('#play'); // host is ready first and waits
  await g.bringToFront(); await g.click('[data-a=next]'); await g.click('#roster button[data-h=vesper]'); await g.click('#play');
  for (const p of [g, h]) { await p.bringToFront(); await p.waitForSelector('[data-ready]', { timeout: 60000 }); await p.click('[data-ready]'); }
  await g.bringToFront(); await g.waitForTimeout(4000); await h.bringToFront(); await h.waitForTimeout(4000);
  console.log('rematch host', JSON.stringify(await state(h))); console.log('rematch guest', JSON.stringify(await state(g)));
  const heroes = await h.evaluate(() => SF.game.heroes.map(x => x.hero)); console.log('all six different', new Set(heroes).size === 6, heroes.join());
  await g.close({ runBeforeUnload: true }); await h.waitForTimeout(30000); console.log('after friend leaves', JSON.stringify(await state(h)));
  console.log('errors', errs); await b.close(); srv.close();
});
