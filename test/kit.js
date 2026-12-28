// The playtest kit: what gets sent, and that nothing is sent until a form is set. node test/kit.js (needs playwright and three@0.128.0)
const { chromium } = require(process.argv[2] || 'playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const root = path.join(__dirname, '..'), three = fs.readFileSync(process.env.THREE_JS || require.resolve('three/build/three.min.js'));
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split(/[?#]/)[0].replace(/\/$/, '/index.html')); try { const b = fs.readFileSync(f); r.setHeader('content-type', { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }[path.extname(f)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } });
const fail = [], check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) fail.push(what); };
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const run = async (filled, size) => {
    const ctx = await b.newContext({ viewport: size, hasTouch: true }), sent = [], errs = [];
    await ctx.route(/cdnjs.*three/, r => r.fulfill({ body: three, contentType: 'text/javascript' })); await ctx.route(/fonts\./, r => r.abort());
    await ctx.route(/example\.test/, r => { sent.push(JSON.parse(new URLSearchParams(r.request().postData()).get('entry.1'))); r.fulfill({ body: '' }); });
    if (filled) await ctx.route(/js\/kit\.js/, r => r.fulfill({ contentType: 'text/javascript', body: 'window.KIT_TEST = 1;' + fs.readFileSync(path.join(root, 'js/kit.js'), 'utf8').replace("url: '', field: ''", "url: 'https://example.test/f', field: 'entry.1'") }));
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(`http://localhost:${srv.address().port}/?g=friends`); await p.waitForSelector('#load', { state: 'detached', timeout: 120000 });
    const finish = async () => { await p.evaluate(() => { SF.begin(); }); await p.waitForSelector('[data-ready]', { timeout: 120000 }); await p.click('[data-ready]'); await p.evaluate(() => { const G = SF.game; G.over = { win: 0, t: G.t }; G.events.push({ e: 'over', win: 0 }); }); await p.waitForSelector('[data-a=again]', { timeout: 120000 }); };
    await finish();
    return { ctx, p, sent, errs, finish };
  };
  const off = await run(false, { width: 844, height: 390 });
  check(!off.sent.length && !(await off.p.$('.rate')), 'no form set: nothing sent and no question');
  await off.ctx.close();

  const { p, sent, errs, finish } = await run(true, { width: 844, height: 390 });
  await p.screenshot({ path: os.tmpdir() + '/drownhold-kit.png' });
  await p.click('[data-fun="3"]'); await p.click('#fbText'); await p.keyboard.type('the shop was confusing'); await p.click('[data-say]'); await p.waitForTimeout(500);
  check((await p.textContent('.rate')).includes('Thank you'), 'thanks shown');
  await finish(); await p.click('[data-fun="1"]'); await p.click('[data-a=pick]'); await p.waitForTimeout(500);
  const of = e => sent.filter(r => r.e === e);
  check(of('open').length === 1 && of('start').length === 2 && of('end').length === 2, 'open, start and end counted: ' + sent.map(r => r.e).join());
  check(of('say')[0]?.text === 'the shop was confusing' && of('say')[0]?.fun === 3, 'typed feedback arrives, spaces included');
  check(of('say')[1]?.fun === 1, 'a tapped answer is kept when you leave without Send');
  check(sent.every(r => r.g === 'friends' && r.id === sent[0].id && r.day === 0), 'same anonymous player, tagged with the group');
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  console.log(fail.length ? `${fail.length} failed` : 'all passed'); await b.close(); srv.close(); process.exit(fail.length ? 1 : 0);
});
