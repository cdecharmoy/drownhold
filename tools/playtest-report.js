// Summarise the playtest. In the Google Form's linked sheet: File > Download > CSV, then
//   node tools/playtest-report.js responses.csv [group]
const fs = require('fs');
const text = fs.readFileSync(process.argv[2], 'utf8'), group = process.argv[3];
const rows = [];
for (const m of text.matchAll(/"(\{(?:""|[^"])*\})"/g)) { try { rows.push(JSON.parse(m[1].replace(/""/g, '"'))); } catch { } }
const all = rows.filter(r => !group || r.g === group), of = e => all.filter(r => r.e === e);
const players = new Set(of('open').map(r => r.id)), who = e => new Set(of(e).filter(r => players.has(r.id)).map(r => r.id));
const pc = (a, b) => b ? `${a} of ${b} (${Math.round(a / b * 100)}%)` : 'no data yet';
const firstDay = new Map(of('open').filter(r => r.day === 0).map(r => [r.id, Date.parse(r.at + 'Z')]));
const old = [...firstDay].filter(([, t]) => Date.now() - t > 2 * 864e5).map(([id]) => id), next = new Set(of('open').filter(r => r.day === 1).map(r => r.id));
const ends = of('end'), rated = of('say').filter(r => r.fun);
const mid = a => a.length ? a.sort((x, y) => x - y)[a.length >> 1] : 0;
console.log(`Players: ${players.size}
Started a match: ${pc(who('start').size, players.size)}
Finished a match: ${pc(who('end').size, players.size)}
Came back the next day: ${pc(old.filter(id => next.has(id)).length, old.length)}  (players who started more than 2 days ago)
Matches: ${of('start').length} started, ${ends.length} finished, ${of('leave').length} left early
Typical match: ${(mid(ends.map(r => r.secs)) / 60).toFixed(1)} min; typical early exit after ${(mid(of('leave').map(r => r.secs)) / 60).toFixed(1)} min
Typical frame rate: ${mid(all.filter(r => r.fps).map(r => r.fps)) || '?'} a second; matches with a stall: ${all.filter(r => r.stalls).length}
Enjoyed it: ${['no', 'a bit', 'loved it'].map((t, i) => `${t} ${rated.filter(r => r.fun === i + 1).length}`).join(', ')}`);
for (const [title, list] of [['Comments', of('say').filter(r => r.text).map(r => r.text)], ['Errors', of('error').map(r => `${r.msg} (${r.line})`)], ['Connection trouble', of('note').map(r => r.msg)]])
  if (list.length) console.log(`\n${title}:\n` + list.map(t => '- ' + t.replace(/\s+/g, ' ')).join('\n'));
