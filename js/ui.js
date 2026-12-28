/* Screens, controls and the game loop. */
{
  const $ = id => document.getElementById(id), body = document.body, KEYS = ['Q', 'W', 'E', 'R'];
  const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('spanfall-' + k)); return v === null ? d : v; } catch { return d; } }, set(k, v) { try { localStorage.setItem('spanfall-' + k, JSON.stringify(v)); } catch { } } };
  let hero = store.get('hero', 'bram'), diff = store.get('diff', 0), auto = store.get('auto', true), gfx = store.get('gfx', 'auto'), side = store.get('side', 0) ? 1 : 0, G = null, paused = false, acc = 0, last = 0, abSel = 0, box, sayQ = [], sayT = 0, heat = 0, seen = store.get('seen', {}), hintT = 0, endT = 0;
  if (!HEROES[hero]) hero = 'bram'; Sound.on = store.get('sound', true);

  /* ---- every change to the match goes through act(), so online both devices make it ---- */
  let net = null, link = null, want = 'stop', stall = 0, told = false, opened = false;
  addEventListener('pagehide', () => { if (link) link.close(); });
  const act = (k, ...v) => { if (net) net.input(k, v); else applyInput(G, G.heroes.indexOf(G.player), k, v); };
  const later = f => { if (!net) return f(); const c = card.firstChild; setTimeout(() => { if (G && !$('sheet').hidden && card.firstChild === c) f(); }, 300); }; // online, a press lands a moment later
  const walking = () => (net ? want : G.player.cmd.t) === 'dir';

  /* ---- pick screen ---- */
  function levels(f, L) { // "80 / 130 / 180", with the level you have in bold
    const re = /\d+(?:\.\d+)?/g, t = [0, 1, 2].map(f), n = t.map(x => x.match(re) || []); let k = -1; return t[0].replace(re, m => { k++; const v = n.map(q => q[k]); return v[0] === v[1] && v[1] === v[2] ? m : v.map((x, i) => i === L ? `<b class="now">${x}</b>` : x).join(' / '); }); }
  const HOW = { dir: 'Aim a direction', point: 'Aim a spot', self: 'Around you', unit: 'Pick a hero', passive: 'Always on' };
  function abilityText(id, i, L = -1) { const A = HEROES[id].ab[i]; return `<b>${A.n}</b> <small>${HOW[A.type]}${A.range && A.type !== 'self' ? `, range ${A.range}` : ''}${A.type === 'passive' ? '.' : `. Cooldown ${levels(l => '' + A.cd[l], L)}s.`}${A.mp ? ` Costs ${levels(l => '' + A.mp[l], L)} mana.` : ''}${i === 3 ? ` Ultimate, levels ${SPIKES.join(', ')}.` : ''}</small><br>${levels(A.d, L)}`; }
  function guideHtml(id, p) { const D = HEROES[id], S = STORY[id]; return `<div class="ghead"><img src="${View.faces[id]}" alt=""><div><h3>${D.name}</h3><p>${D.title}. ${D.role}. ${nature(id)}.</p></div></div>${D.passive ? `<div class="gab"><i class="pas">${UI.star}</i><p><b>${D.passive.n}</b> <small>Always on.</small><br>${D.passive.d}</p></div>` : ''}${D.ab.map((A, i) => `<div class="gab"><i class="${i === 3 ? 'ult' : ''}">${ICON[id][i]}</i><p>${abilityText(id, i, p ? p.abl[i] - 1 : -1)}</p></div>`).join('')}<div class="tip"><b>How to play:</b> ${D.tip}</div>${S ? `<div class="tale"><h3>How ${D.name.split(' ')[0]} came to be</h3>${S.tale.map(t => `<p>${t}</p>`).join('')}<p><b class="w0">Fights for the Sluice because:</b> ${S.weir}</p><p><b class="w1">Fights for the Drowned because:</b> ${S.kiln}</p></div>` : ''}`; }
  const nature = id => STORY[id].dark ? 'Dark by nature' : 'Light by nature';
  function storySheet() { const row = d => HERO_IDS.filter(h => !!STORY[h].dark === d).map(h => `<button data-h="${h}"><img src="${View.faces[h]}" alt=""><span><b>${HEROES[h].name}</b>${STORY[h].piece}</span></button>`).join(''); sheet(head('The Fall of the Grand Sluice') + `<div class="tale">${STORY.world.map(t => `<p>${t}</p>`).join('')}</div><div class="two">${SIDES.map((s, i) => `<div class="s${i}"><h3>${s.name}</h3><small>${s.kind}</small><p>${s.want}</p></div>`).join('')}</div><h3>Light by nature</h3><div class="cast">${row(false)}</div><h3>Dark by nature</h3><div class="cast">${row(true)}</div><p class="note">Tap a hero for their story. Any hero can fight for either side, and each has a reason to.</p><details><summary>What the water kept (spoilers)</summary><div class="tale">${STORY.truth.map(t => `<p>${t}</p>`).join('')}</div></details>`, false, d => { if (d.h) guideSheet(d.h, storySheet); }); }
  function guideSheet(id, back) { // every hero, or the six in this match
    const ids = G ? G.heroes.filter(h => !h.dummy).map(h => h.hero) : HERO_IDS; sheet(`<div class="head"><h2>Hero guide</h2>${back ? '<button class="link" data-back="1">Back to the story</button>' : ''}<button class="x" aria-label="Close">×</button></div><div class="tabs">${ids.map((h, i) => `<button data-h="${h}" class="${h === id ? 'on' : ''} ${G ? 't' + G.heroes[i].team : ''}" aria-label="${HEROES[h].name}"><img src="${View.faces[h]}" alt=""></button>`).join('')}</div>${G || link ? '' : `<button class="main try" data-demo="${id}">Try ${HEROES[id].name.split(' ')[0]}</button>`}${guideHtml(id, G && G.heroes.find(h => h.hero === id && h.team === G.player.team))}<p class="note">Bigger numbers come with each ability level. Every hero also jumps in health and damage at levels ${SPIKES.join(', ')}.</p>`, false, d => { if (d.demo) demoSheet(d.demo, () => guideSheet(d.demo, back)); else if (d.back) back(); else if (d.h) guideSheet(d.h, back); }); card.classList.add('guide'); card.scrollTop = 0;
  }
  function pick(id) { hero = id; store.set('hero', id); abSel = 0; const D = HEROES[id]; $('pName').textContent = D.name; $('pRole').textContent = `${D.title}. ${D.role}, ${['easy', 'medium', 'tricky'][D.hard - 1]} to play. ${nature(id)}`; $('pBlurb').textContent = D.blurb + (D.passive ? ` ${D.passive.n}: ${D.passive.d}` : ''); $('pAb').innerHTML = D.ab.map((A, i) => `<button data-i="${i}" aria-label="${A.n}">${ICON[id][i]}</button>`).join(''); for (const b of $('roster').children) b.classList.toggle('on', b.dataset.h === id); showAb(0); stageHero(id); why(); if (link) { if (ready && taken().has(id)) ready = false; tell(); } lobby(); }
  function stageHero(id) { if (!Models.waiting(id)) return View.showHero(id); View.hideHero(); Models.need(id).then(() => { if (hero === id) View.showHero(id); }); }
  const why = () => { $('why').textContent = STORY[hero][SIDES[side].id]; };
  function setSide(s) { side = s; store.set('side', s); body.classList.toggle('dark-side', s === 1); for (const b of $('sides').querySelectorAll('button')) { b.classList.toggle('on', +b.dataset.s === s); b.setAttribute('aria-pressed', +b.dataset.s === s); } View.setSide(s); why(); }
  function showAb(i) { $('pDesc').innerHTML = abilityText(hero, i); [...$('pAb').children].forEach((b, k) => b.classList.toggle('on', k === i)); }
  function setDiff(d) { diff = d; store.set('diff', d); for (const b of $('diff').children) b.classList.toggle('on', +b.dataset.d === d); }
  function stageBox() { const r = $($('menu').hidden ? 'stageArea' : 'menuStage').getBoundingClientRect(); box = { x: r.left, y: r.top, w: Math.max(60, r.width), h: Math.max(60, r.height) }; }
  function screen(name) { $('menu').hidden = name !== 'menu'; $('pick').hidden = name !== 'pick'; body.classList.toggle('at-pick', !!name); if (name === 'menu') $('featured').innerHTML = `<b>${HEROES[hero].name}</b>${HEROES[hero].title}`; if (name) stageBox(); }
  /* your team fills as you choose; the enemy stays hidden until the versus screen, unless a friend is on it */
  const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  function slots() {
    const slot = (id, tag, cls = '') => `<span class="${cls}">${id ? `<img src="${View.faces[id]}" alt="">` : '<i>?</i>'}<small>${esc(tag)}</small></span>`;
    const list = link ? others() : [], us = list.filter(p => p.side === side), them = list.filter(p => p.side !== side), friend = p => slot(p.pick, p.name || 'Friend');
    $('usSlots').innerHTML = slot(!link || chosen ? hero : null, 'You', 'me') + us.slice(0, 2).map(friend).join('') + slot(null, 'Bot').repeat(Math.max(0, 2 - us.length));
    $('foeSlots').innerHTML = them.slice(0, 3).map(friend).join('') + slot(null, 'Enemy').repeat(Math.max(0, 3 - them.length));
  }

  /* humans: [{ side, pick }]. Every hero in a match is different: the bots fill in from what is left, mixing close and ranged fighters. */
  function lineUp(humans) {
    const pool = HERO_IDS.filter(h => !humans.some(p => p.pick === h)).sort(() => Math.random() - .5), melee = h => HEROES[h].range < 4;
    const teams = [0, 1].map(t => {
      const list = humans.filter(p => p.side === t).map(p => p.pick);
      while (list.length < 3) { const i = pool.findIndex(h => !list.some(melee) ? melee(h) : list.every(melee) ? !melee(h) : true); list.push(pool.splice(Math.max(0, i), 1)[0]); }
      return list;
    });
    return { teams, diff, seed: Math.random() * 1e9 | 0 };
  }
  function begin() { hangUp(); Sound.start(); const m = lineUp([{ side, pick: hero }]); startMatch({ ...m, humans: [{ at: side * 3 }] }, side * 3); }

  /* m: the line-up, plus humans [{ at, name }] and captain (the host's hero, or null when friends face each other). at: your place in G.heroes */
  function startMatch(m, at) {
    const seat = i => ({ team: i / 3 | 0, slot: i % 3 }), rest = m.humans.filter(h => h.at !== at);
    G = new Game({ teams: m.teams, player: seat(at), others: rest.map(h => seat(h.at)), diff: m.diff, seed: m.seed });
    G.friends = new Map(rest.map(h => [G.heroes[h.at].id, h.name || G.heroes[h.at].D.name.split(' ')[0]]));
    if (link) { G.captain = m.captain === null ? null : G.heroes[m.captain]; net = Lockstep(G, at, m.humans.map(h => h.at), d => link.send(d), { delay: m.humans.length > 2 ? 8 : NET_DELAY, host: m.host }); }
    const p = G.player; hero = p.hero; want = 'stop'; stall = 0; told = false; opened = false;
    for (const h of G.heroes) Models.need(h.hero); // the planning minute covers the download
    Kit.start({ mode: link ? 'friends' : 'solo', people: m.humans.length, diff: m.diff, hero: p.hero });
    Turn.set(true);
    View.start(G); View.resize(); screen(null); $('hud').hidden = false; $('feed').innerHTML = ''; $('board').hidden = true; paused = false; acc = 0; endT = 0; sayQ = []; heat = 0; buildHud(); $('hint').hidden = true; hintT = 0; const old = store.get('plan-' + hero, null); if (net) act('auto', auto); else p.auto = auto; if (old && PLANS[hero][old.k]) { act('setPlan', old.k); if (Array.isArray(old.o) && [0, 1, 2].every(i => old.o.includes(i)) && old.o.length === 3) for (const a of [...old.o].reverse()) act('first', a); } planT = 0; closeSheet(); paused = true; versus(() => { planT = PLAN_TIME; planSheet(); if (net) setTimeout(() => { if (G && planT > 0) planSheet(); }, 350); });
  }

  /* ---- demo: one hero, a dummy or random waves, nothing saved ---- */
  let meter = null; // damage the dummy has taken in this burst
  function demoSheet(id, back) {
    sheet(head(`Try ${HEROES[id].name.split(' ')[0]}`) + `<p>Practise with no enemy team. Change level, reset cooldowns, and buy any item.</p><div class="list"><button class="main" data-a="dummy">Training dummy</button><button class="main" data-a="wave">Random creep waves</button><button data-a="back">Back</button></div>`, true, d => { if (d.a === 'back') back ? back() : closeSheet(); else startDemo(id, d.a); });
  }
  function startDemo(id, mode, lvl) {
    hangUp(); Sound.start(); closeSheet(); G = new Game({ teams: [[id], []], player: { team: 0, slot: 0 }, seed: Math.random() * 1e9 | 0, demo: mode }); if (lvl) G.demoLevel(lvl);
    hero = id; auto = store.get('auto', true); want = 'stop'; meter = null; Models.need(id).catch(() => { }); Turn.set(true);
    View.start(G); View.resize(); screen(null); $('hud').hidden = false; $('hud').classList.add('demo'); $('demo').hidden = false; $('dMode').textContent = mode === 'dummy' ? 'Waves' : 'Dummy'; $('feed').innerHTML = ''; $('board').hidden = true; $('hint').hidden = true; hintT = -1; paused = false; planT = 0; acc = 0; endT = 0; sayQ = []; heat = 0; buildHud();
  }
  function demoHud() {
    const p = G.player; set($('dLvl'), 'Level ' + p.lvl);
    if (G.demo === 'wave') { set($('demoInfo'), G.wave ? `Wave ${G.wave} · ${G.ents.filter(e => e.kind === 'creep' && !e.dead).length} left` : 'First wave coming'); return; }
    const d = G.heroes[1], lost = p.dealt; if (!meter || G.t - meter.last > 4 && lost > meter.seen) meter = { from: G.t, base: meter ? meter.seen : 0, seen: meter ? meter.seen : 0, last: G.t }; if (lost > meter.seen) { meter.seen = lost; meter.last = G.t; }
    const sum = meter.seen - meter.base; set($('demoInfo'), sum ? `Damage ${Math.round(sum)} · ${Math.round(sum / Math.max(1, meter.last - meter.from))} a second` : 'Hit the dummy to measure damage');
  }
  function demoMenu() {
    const p = G.player; sheet(head('Paused') + `<div class="list"><button class="main" data-a="go">Resume</button><button data-a="guide">Hero guide</button><button data-a="how">How to play</button><button data-a="sound"><span>Sound</span><b>${Sound.on ? 'On' : 'Off'}</b></button><button data-a="zoom"><span>Zoom</span><b>${zoomName()}</b></button><button data-a="quit">Leave demo</button></div>`, true, d => {
      if (d.a === 'go') closeSheet(); else if (d.a === 'guide') guideSheet(p.hero); else if (d.a === 'how') howSheet(demoMenu); else if (d.a === 'quit') toPick(); else { if (d.a === 'sound') { Sound.start(); Sound.on = !Sound.on; store.set('sound', Sound.on); } else stepZoom(); demoMenu(); } });
  }

  /* ---- versus: both teams, while their models arrive ---- */
  let vsNow = null;
  function endVs() { vsNow = null; $('vs').hidden = true; $('vs').innerHTML = ''; }
  function versus(then) {
    const me = G.player, el = $('vs'), token = vsNow = {}, at = performance.now();
    const team = t => G.heroes.filter(h => h.team === t).sort((a, b) => (b === me) - (a === me));
    const half = t => `<div class="team t${t}"><h2>${SIDES[t].name}</h2><div>${team(t).map(h => `<figure data-h="${h.hero}" class="${h === me ? 'me' : ''}"><img src="${View.faces[h.hero]}" alt=""><figcaption><b>${h.D.name}</b>${h === me ? 'You' : esc(G.friends.get(h.id) || h.D.role)}</figcaption></figure>`).join('')}</div></div>`;
    el.innerHTML = half(me.team) + '<strong>VS</strong>' + half(1 - me.team) + `<footer><em><i></i></em><p>${STORY[me.hero][SIDES[me.team].id]}</p><span>Raising the gates</span></footer>`; el.hidden = false;
    let n = 0, ready = false; const bar = el.querySelector('footer i'), total = G.heroes.length;
    const finish = () => { if (vsNow !== token) return; endVs(); then(); };
    const each = G.heroes.map(h => Models.need(h.hero).then(() => { if (vsNow !== token) return; bar.style.transform = `scaleX(${++n / total})`; try { const img = el.querySelector(`figure[data-h="${h.hero}"] img`); img.src = View.card(h.hero, h.team); img.classList.add('full'); } catch (e) { console.warn(e); } }));
    Promise.race([Promise.all(each), new Promise(r => setTimeout(r, 12000))]).then(() => { if (vsNow !== token) return; ready = true; el.querySelector('footer span').textContent = 'Tap to continue'; setTimeout(finish, Math.max(1200, 5000 - (performance.now() - at))); });
    el.onclick = () => { if (ready) finish(); };
  }
  /* ---- playing with friends: up to three a side ---- */
  /* One link lasts the whole session: after a match everyone returns to the pick screen, still connected. */
  const invite = () => new URLSearchParams(location.hash.slice(1)).get('join');
  /* Two steps: connect first, then everyone picks a side and a hero and taps Ready. The host starts the match.
     The host keeps the list of guests and sends it round; a guest only ever says what it has chosen itself. */
  let hosting = false, joined = false, ready = false, chosen = false, // chosen: you have tapped a hero for this match; nothing carries over from the last one
    crew = [], myId = 0, seated = false, playing = false, code = '';
  const guests = new Map(); // host: id -> { id, name, side, pick, ready, at (place in the running match) }
  const others = () => hosting ? [...guests.values()] : crew.filter(p => p.id !== myId);
  const taken = () => new Set(link ? others().filter(p => p.ready).map(p => p.pick) : []); // no hero twice in a match: whoever locks in first keeps it
  const whoIs = p => p.name || (p.id ? `Friend ${p.id}` : 'Your host');
  const mine = () => ({ name: store.get('name', ''), side, pick: chosen ? hero : null, ready });
  function share() {
    const all = [{ id: 0, ...mine() }, ...guests.values()].map(({ id, name, side, pick, ready }) => ({ id, name, side, pick, ready }));
    for (const id of guests.keys()) link.send({ lobby: all, you: id, playing: !!(net && G && !G.over) }, id);
  }
  const tell = () => { if (!link) return; if (hosting) share(); else if (seated) link.send({ hello: mine() }); };
  const everyoneReady = () => ready && guests.size > 0 && others().every(p => p.ready);
  function lobby() { // what the pick screen offers, alone or with friends
    $('demoBtn').hidden = !!(link || invite());
    const guest = link ? !hosting : !!invite(), t = taken(), clash = chosen && t.has(hero), name = id => HEROES[id].name.split(' ')[0], list = link ? others() : [], split = list.some(p => p.side !== side);
    const waiting = list.filter(p => !p.ready);
    $('play').textContent = !link ? guest ? 'Join your friend' : 'Lock in' : !joined ? 'Waiting for friends' : !chosen ? 'Choose a hero' : clash ? `${name(hero)} is taken` : !ready ? 'Ready' : !hosting ? 'Ready. Tap to change' : waiting.length ? `Waiting for ${waiting.length > 1 ? `${waiting.length} friends` : whoIs(waiting[0])}` : 'Start match';
    $('play').disabled = !!link && (!joined || !chosen || clash);
    for (const b of $('roster').children) b.classList.toggle('on', b.dataset.h === hero && (!link || chosen));
    $('diff').hidden = guest || split; $('sides').hidden = guest && !link; $('friendBtn').hidden = !Link.available || guest; $('inviteBtn').hidden = !(link && hosting && guests.size < 5); $('back').setAttribute('aria-label', link ? 'Stop playing together' : 'Back to the home screen'); $('back').textContent = link ? '×' : '‹';
    for (const b of $('roster').children) { const theirs = list.some(p => p.pick === b.dataset.h); b.classList.toggle('theirs', theirs); b.classList.toggle('taken', t.has(b.dataset.h)); b.title = theirs ? 'A friend’s choice' : ''; }
    slots(); $('note').hidden = !link && !guest; $('nm').hidden = !link && !guest;
    const names = l => l.map(whoIs).join(', '), done = list.filter(p => p.ready), them = !list.length ? '' : `${done.length ? `Ready: ${names(done)}.` : ''} ${waiting.length ? `Still choosing: ${names(waiting)}.` : ''}`;
    body.classList.toggle('lobby', !!link);
    $('note').textContent = !link || !joined ? `Step 1 of 2: ${guest ? 'connecting to your friend…' : 'waiting for your friends to join.'}` : playing && !hosting ? 'A match is on. You will join the next one.' : `Step 2 of 2: ${clash ? 'a friend has this hero, choose another.' : ready ? `you are in as ${name(hero)}.` : chosen ? 'tap Ready, or choose another hero.' : 'choose a side and a hero, then tap Ready.'} ${them}`;
  }
  const changed = () => { lobby(); tell(); };
  function chooseSide(s) {
    if (s === side) return;
    if (link && others().filter(p => p.side === s).length >= 3) { Sound.play('no'); return; }
    ready = false; setSide(s); if (link) changed();
  }
  function hangUp() { if (link) link.close(); link = null; net = null; guests.clear(); crew = []; joined = ready = chosen = seated = playing = false; lobby(); }
  function aloneNow(why) { // the connection is gone: bots take the other heroes and you play on
    if (G && net && !G.over) { for (const i of G.humans) { const h = G.heroes[i]; if (h !== G.player) { h.bot = true; h.thinkT = 0; h.hold = false; } } G.captain = G.player; if (!G.started) { G.started = true; if (G.player.auto) G.levelBot(G.player); } }
    if (G) { say(why); Kit.note(why); }
    hangUp();
  }
  function lose(id, why) { // host: a guest has gone; everyone swaps them for a bot on the same tick
    const p = guests.get(id); if (!p) return; guests.delete(id); joined = guests.size > 0;
    if (net && G && !G.over && p.at !== undefined) {
      const drop = { drop: p.at, tick: net.heard(p.at) }; net.receive(drop); for (const q of guests.values()) if (q.at !== undefined) link.send(drop, q.id);
      say(`${whoIs(p)} ${why}. A bot took over.`);
    }
    changed();
  }
  function start() { // host only, once everyone is ready
    const all = [{ id: 0, ...mine() }, ...guests.values()], m = lineUp(all), n = [0, 0];
    for (const p of all) p.at = p.side * 3 + n[p.side]++;
    for (const p of guests.values()) p.at = all.find(q => q.id === p.id).at;
    const split = all.some(p => p.side !== side), host = all[0].at;
    Object.assign(m, { humans: all.map(p => ({ at: p.at, name: p.name })), host, captain: split ? null : host, diff: split ? 1 : diff }); // friends facing each other get equal bots
    for (const p of guests.values()) { link.send({ match: m, at: p.at }, p.id); p.ready = false; p.pick = null; }
    ready = chosen = false; closeSheet(); startMatch(m, host); share();
  }
  function play() {
    if (link) {
      Sound.start(); if (!joined || !chosen || taken().has(hero)) return;
      if (hosting && everyoneReady()) return start();
      ready = !ready; changed();
    } else if (invite()) joinMatch(); else begin();
  }
  const notice = (title, text) => sheet(head(title) + `<p>${text}</p>`, true);
  function fromGuest(d, id) { // host
    const p = guests.get(id); if (!p) return;
    if (d.hello) {
      const h = d.hello, pickd = HEROES[h.pick] ? h.pick : null; let s = h.side === 1 ? 1 : 0;
      if ((side === s) + [...guests.values()].filter(q => q !== p && q.side === s).length >= 3) { s = 1 - s; link.send({ seat: s }, id); }
      Object.assign(p, { name: String(h.name || '').trim().slice(0, 12), side: s, pick: pickd, ready: !!(h.ready && pickd) });
      if (p.ready && (ready && hero === pickd || [...guests.values()].some(q => q !== p && q.ready && q.pick === pickd))) { p.ready = false; link.send({ unready: 1 }, id); }
      changed();
    } else if (net && p.at !== undefined) { // their presses: ours to use, and to pass on
      d.s = p.at; if (d.tick !== undefined) for (const q of guests.values()) if (q !== p && q.at !== undefined) link.send(d, q.id);
      net.receive(d);
    }
  }
  function fromHost(d) { // guest
    if (d.full) { hangUp(); notice('That game is full', 'Six players are the most a match can hold.'); }
    else if (d.seat !== undefined) { seated = true; ready = false; setSide(d.seat === 1 ? 1 : 0); changed(); }
    else if (d.unready) { ready = false; changed(); }
    else if (d.lobby) { crew = d.lobby.map(p => ({ id: p.id, name: String(p.name || '').slice(0, 12), side: p.side === 1 ? 1 : 0, pick: HEROES[p.pick] ? p.pick : null, ready: !!p.ready })); myId = d.you; playing = !!d.playing; if (ready && taken().has(hero)) ready = false; lobby(); }
    else if (d.match) { ready = chosen = false; side = d.at / 3 | 0; body.classList.toggle('dark-side', side === 1); View.setSide(side); closeSheet(); startMatch(d.match, d.at); }
    else if (net) net.receive(d);
  }
  function connect(to, host) {
    hangUp(); hosting = host;
    const on = {
      open(id) {
        joined = true;
        if (!host) { lobby(); return; }
        const s = (side === 0) + [...guests.values()].filter(q => q.side === 0).length, t = (side === 1) + [...guests.values()].filter(q => q.side === 1).length;
        const seat = (side ? t : s) < 3 ? side : 1 - side; // beside you while there is room
        guests.set(id, { id, name: '', side: seat, pick: null, ready: false }); link.send({ seat }, id); if (!G) closeSheet(); changed();
      },
      data(d, id) { if (host) fromGuest(d, id); else fromHost(d); },
      close(id) {
        if (host) { lose(id, 'left'); return; }
        if (G) aloneNow(G.over ? 'The host left' : 'The host left. Bots took over.'); else { hangUp(); notice('The host left', 'The connection closed. Close this to carry on.'); }
      },
      error() { hangUp(); notice('Could not connect', host ? 'The meeting server did not answer. Check your signal and try again.' : 'Your friend’s game was not found. Ask them to keep it open and send a new link. Some mobile and office networks also block direct connections, so try Wi-Fi.'); },
    };
    Link.open(to, host, on).then(l => { link = l; lobby(); }, () => on.error());
  }
  function linkSheet() {
    const url = `${location.origin}${location.pathname}${location.search}#join=${code}`;
    sheet(head('Play with friends') + `<p><b>Step 1 of 2.</b> Send this link to up to five friends and keep this page open. Everyone picks a side and a hero: on one side you play together against bots, on opposite sides you play against each other. Start the match when everyone is ready. The same link lasts for rematches.</p><div class="tip" style="word-break:break-all;user-select:text;-webkit-user-select:text">${url}</div><div class="list"><button class="main" data-a="send">Send the link</button></div>`, true, d => { if (d.a !== 'send') return; if (navigator.share) navigator.share({ title: 'Drownhold', url }).catch(() => { }); else navigator.clipboard.writeText(url).then(() => { card.querySelector('[data-a=send]').textContent = 'Copied'; }); });
  }
  function hostSheet() { Sound.start(); steadyMath(); code = Link.newCode(); connect(code, true); linkSheet(); }
  function joinMatch() { steadyMath(); connect(invite(), false); }
  function go() { // planning is over: spend the first ability point and open the gates
    planT = 0; closeSheet(); const p = G.player; if (net) { act('ready'); say('Waiting for the others to be ready'); } else { if (auto) G.levelBot(p); acc = 0; say(SIDES[side].start); } $('hint').textContent = `${HEROES[hero].name.split(' ')[0]} fights for the ${SIDES[side].short}. ${STORY[hero][SIDES[side].id]}`; $('hint').hidden = false; hintT = 6;
  }
  /* ---- strategy: a minute before the match, and from the menu at any time ---- */
  const PLAN_TIME = 60; let planT = 0;
  const stanceText = k => { const [a, b] = STANCE[k], pc = x => Math.round(Math.abs(x - 1) * 100) + '%'; return k === 'std' ? 'No bonus and no penalty.' : a > 1 ? `Deals ${pc(a)} more damage to units, takes ${pc(b)} more.` : `Takes ${pc(b)} less damage.`; };
  function planSheet() {
    const p = G.player, D = p.D, P = PLANS[p.hero], cur = P[p.plan], base = Game.preview(p.hero, 'std'), now = Game.preview(p.hero, p.plan), top = card.scrollTop, pre = planT > 0;
    const row = (n, k) => { const d = Math.round((now[k] / base[k] - 1) * 100); return `<div><span>${n}</span><b>${now[k]}</b>${p.plan !== 'std' && d ? `<em class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${Math.abs(d)}%</em>` : ''}</div>`; };
    const faces = t => G.heroes.filter(h => h.team === t && h !== p).map(h => `<img class="t${h.team}" src="${View.faces[h.hero]}" alt="${h.D.name}" title="${h.D.name}">`).join('');
    let art = View.faces[p.hero], full = ''; try { art = View.card(p.hero, p.team); full = 'full'; } catch (e) { console.warn(e); }
    const full6 = p.items.length + p.inb.length >= 6;
    sheet(`<div class="head"><h2>${pre ? 'Plan your match' : 'Strategy'}</h2><div class="vsline">${faces(p.team)}<b>VS</b>${faces(1 - p.team)}</div>${pre ? `<b class="planT">${Math.ceil(planT)}</b>` : '<button class="x" aria-label="Close">×</button>'}</div>
      <aside><figure class="${full}"><img src="${art}" alt=""><figcaption>${D.name}</figcaption></figure><p><b class="up">Strong:</b> ${cur.good}</p><p><b class="down">Exposed:</b> ${cur.bad}</p></aside>
      <div class="pbody">
      <div class="plans"><b id="planName">${PLAN_NAMES[p.plan]}</b><small>${p.plan === 'std' ? '' : stanceText(p.plan)}</small><input id="planSlide" type="range" min="0" max="${PLAN_KINDS.length - 1}" step="1" value="${PLAN_KINDS.indexOf(p.plan)}" aria-label="From tank to damage" aria-valuetext="${PLAN_NAMES[p.plan]}"><span><i>Tank</i><i>Default</i><i>Damage</i></span></div>
      <div class="nums" title="At level 12 with the full build">${row('Health', 'hp')}${row('Armour', 'armor')}${row('Damage a second', 'dps')}${row('Ability power', 'ap')}</div>
      <div><h3><span>Items, in buying order <small>tap to remove</small></span> <button data-plan="${p.plan}">Reset</button></h3><div class="queue">${p.queue.map((id, i) => `<button data-off="${i}" aria-label="Remove ${ITEMS[id].n}">${ITEM_ICON[id]}<span>${ITEMS[id].n}</span></button>`).join('')}<button class="add" data-shop="1">${full6 && !p.queue.length ? 'Bag full' : '+ Add'}</button></div></div>
      <div><h3>Raise first <button data-auto="1">Spend for me: ${auto ? 'On' : 'Off'}</button></h3><div class="ords">${p.order.map((a, i) => `<button data-first="${a}"><i>${ICON[p.hero][a]}</i><span>${i + 1}. ${D.ab[a].n}</span></button>`).join('')}</div></div>
      <div class="ready"><button class="main" data-ready="1">${pre ? 'Ready' : 'Back to the match'}</button></div></div>`, false, d => {
      if (d.ready) { if (pre) go(); else closeSheet(); return; } if (d.shop) { shopSheet(planSheet); card.scrollTop = 0; return; }
      if (d.off) act('unorder', +d.off); else if (d.first) act('first', +d.first); else if (d.auto) { auto = !auto; store.set('auto', auto); if (net || !pre) act('auto', auto); else p.auto = auto; }
      later(() => { if (d.first) store.set('plan-' + p.hero, { k: p.plan, o: p.order }); planSheet(); }); }); card.classList.add('plan'); card.scrollTop = top;
    const slide = $('planSlide'); slide.oninput = () => { $('planName').textContent = PLAN_NAMES[PLAN_KINDS[+slide.value]]; }; // the rest redraws on release
    slide.onchange = () => { act('setPlan', PLAN_KINDS[+slide.value]); later(() => { store.set('plan-' + p.hero, { k: p.plan, o: p.order }); planSheet(); }); };
  }
  function toPick(keep) { Kit.leave('menu'); if (keep !== true) hangUp(); $('hud').classList.remove('demo'); $('demo').hidden = true; net = null; planT = 0; G = null; endVs(); closeSheet(); $('board').hidden = true; $('hud').hidden = true; screen('pick'); Turn.set(false); View.resize(); lobby(); pick(hero); stageBox(); }

  /* ---- match hud ---- */
  let abEl = [];
  function buildHud() {
    const p = G.player; $('face').src = View.faces[p.hero]; $('abs').innerHTML = p.D.ab.map((A, i) => `<button id="a${i}" class="${i === 3 ? 'ult' : A.type === 'passive' ? 'passive' : ''}" aria-label="${A.n}">${ICON[p.hero][i]}<span class="sw"></span><span class="cd"></span><span class="key">${KEYS[i]}</span><span class="pips"><i></i><i></i><i></i></span><span class="up" data-up="${i}">+</span></button>`).join(''); abEl = [0, 1, 2, 3].map(i => { const b = $('a' + i); wireAbility(b, i); return { b, cd: b.querySelector('.cd'), sw: b.querySelector('.sw'), pips: [...b.querySelectorAll('.pips i')] }; }); itemsKey = null;
  }
  let itemsKey = null; const set = (el, v) => { if (el.textContent !== v) el.textContent = v; }, mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  /* damage and armour: the hero's own in cream, what items and boosts add in green */
  function statLine(i, own, all) { const el = $('stats').children[i], a = Math.round(own), b = Math.round(all) - a; set(el.children[1], '' + a); set(el.children[2], b > 0 ? '+' + b : ''); }
  function hud() {
    allyCards(); const p = G.player; set($('k0'), '' + G.kills[0]); set($('k1'), '' + G.kills[1]); set($('clock'), mmss(G.t)); set($('myK'), '' + p.k); set($('myD'), '' + p.d); set($('myA'), '' + p.a); boardFill(); set($('gold'), '' + Math.floor(p.gold)); set($('lvl'), '' + p.lvl); statLine(0, p.ad0, p.ad); statLine(1, p.ar0, p.armor + (G.plating ? G.plating(p) : 0));
    const td = G.tideNext(); $('tide').firstChild.style.transform = `scaleY(${G.tide()})`; set($('tide').lastChild, `${td.low ? 'Low' : 'High'} tide ${mmss(td.t)}`);
    $('hp').children[0].style.transform = `scaleX(${p.hp / p.mhp})`; $('hp').children[1].style.width = `${Math.min(100, p.shield / p.mhp * 100)}%`; set($('hp').children[2], `${Math.ceil(p.hp)} / ${Math.round(p.mhp)}`); $('mp').hidden = !p.D.mana; if (p.D.mana) { const b = !!G.has(p, 'brim'); $('mp').classList.toggle('brim', b); $('mp').firstChild.style.transform = `scaleX(${p.mana / p.mm})`; set($('mp').lastChild, `${Math.floor(p.mana)} / ${Math.round(p.mm)}`); } $('xp').style.strokeDasharray = `${p.lvl >= 12 ? 100 : p.xp / xpNeed(p.lvl) * 100} 100`;
    abEl.forEach((a, i) => { const L = p.abl[i], cd = Math.max(0, p.cd[i]), c = a.b.classList; c.toggle('no', !L); c.toggle('cool', L > 0 && (cd > 0 || !!G.has(p, 'hush'))); c.toggle('dry', L > 0 && G.cost(p, i) > p.mana); c.toggle('can', !auto && G.canLevel(p, i)); set(a.cd, cd > 0 ? cd > 1 ? '' + Math.ceil(cd) : cd.toFixed(1) : ''); a.sw.style.setProperty('--p', L && cd > 0 ? (1 - cd / (p.D.ab[i].cd[L - 1] * (1 - p.cdr))) * 100 + '%' : '100%'); a.pips.forEach((q, k) => q.classList.toggle('on', k < L)); });
    const k = p.items.join(); if (k !== itemsKey) { itemsKey = k; $('items').innerHTML = Array.from({ length: 6 }, (_, i) => `<i>${p.items[i] ? ITEM_ICON[p.items[i]] : ''}</i>`).join(''); }
    const q = $('quick'), fly = p.inb[0], id = fly ? fly.id : p.queue[0], key = id + (fly ? 1 : 0); if (q.dataset.k !== key) { q.dataset.k = key; q.innerHTML = id ? `${ITEM_ICON[id]}<span></span>` : '<span>Queue items</span>'; } if (id) { const c = G.price(p, id); set(q.lastChild, fly ? `Arriving ${Math.max(1, Math.ceil(fly.t))}s` : G.full(p, id) ? 'Bag full, sell one' : `${Math.min(c, Math.floor(p.gold))} / ${c}`); q.style.setProperty('--p', fly ? '100%' : Math.min(100, p.gold / c * 100) + '%'); } else q.style.setProperty('--p', '0%');
    $('rec').classList.toggle('on', p.recall > 0); $('dead').hidden = !p.dead || !!G.over; $('hud').classList.toggle('out', p.dead && !G.over); if (p.dead) set($('dead').lastChild, `Back in ${Math.max(0, Math.ceil(p.respawn))}`); $('atk').classList.toggle('on', !!p.hold); tpHud(p); set($('ward').children[1], '' + p.wards); $('ward').classList.toggle('no', p.wards < 1); $('ward').lastChild.style.transform = `scaleX(${p.wards >= WARD.max ? 0 : 1 - p.wardT / WARD.every})`; foeCard();
  }
  /* everyone's score, opened from the top bar. The match carries on behind it. Enemy items show only while that hero is in your sight. */
  let boardKey = null;
  function board(open = $('board').hidden) { $('board').hidden = !open || !G || !!G.over || !!G.demo; boardKey = null; if (!$('board').hidden) boardFill(); }
  function boardFill() {
    const el = $('board'); if (el.hidden) return; if (G.over) { el.hidden = true; return; }
    const p = G.player, list = [p.team, 1 - p.team].flatMap(t => G.heroes.filter(h => h.team === t).sort((a, b) => (b === p) - (a === p))), key = list.map(h => h.hero).join();
    if (key !== boardKey) { boardKey = key; el.innerHTML = '<button aria-label="Close">×</button><table><thead><tr><th></th><th>Level</th><th>Kills</th><th>Deaths</th><th>Assists</th><th>Last hits</th><th>Items</th></tr></thead>' + [0, 3].map(i => `<tbody class="t${list[i].team}"><tr><th colspan="7">${i ? 'Enemy team' : 'Your team'}</th></tr>${list.slice(i, i + 3).map(h => `<tr${h === p ? ' class="you"' : ''}><td><img src="${View.faces[h.hero]}" alt=""><span></span></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`).join('')}</tbody>`).join('') + '</table>'; }
    el.querySelectorAll('tbody tr + tr').forEach((tr, i) => { const h = list[i], c = tr.cells, seen = h.team === p.team || h.vis[p.team], items = seen ? h.items.join() : '?';
      set(c[0].lastChild, (h === p ? 'You' : !h.bot && G.friends?.get(h.id) || h.D.name.split(' ')[0]) + (h.dead ? ` · ${Math.max(0, Math.ceil(h.respawn))}s` : '')); [h.lvl, h.k, h.d, h.a, h.cs].forEach((v, k) => set(c[k + 1], '' + v)); tr.classList.toggle('dead', h.dead);
      if (c[6].dataset.k !== items) { c[6].dataset.k = items; c[6].innerHTML = seen ? h.items.map(id => `<i aria-label="${ITEMS[id].n}">${ITEM_ICON[id]}</i>`).join('') : '<small>Out of sight</small>'; } });
  }
  /* your two allies: face, name, health and mana. A friend comes first, in green. */
  let allyKey = null, allyEl = [];
  function allyCards() {
    const pal = h => !h.bot && !!G.friends?.has(h.id);
    const list = G.heroes.filter(h => h.team === G.player.team && h !== G.player).sort((a, b) => pal(b) - pal(a)), key = list.map(h => h.hero + (pal(h) ? '*' : '')).join();
    if (key !== allyKey) { allyKey = key; $('allies').innerHTML = list.map(h => `<div class="${pal(h) ? 'friend' : ''}"><img src="${View.faces[h.hero]}" alt=""><span><b></b><i class="h"><u></u></i><i class="m"><u></u></i></span></div>`).join(''); allyEl = [...$('allies').children]; }
    list.forEach((h, k) => { const el = allyEl[k], [b, hp, mp] = el.lastChild.children; set(b, (pal(h) ? G.friends.get(h.id) : h.D.name.split(' ')[0]) + (h.dead ? ` · ${Math.max(0, Math.ceil(h.respawn))}s` : '')); el.classList.toggle('dead', h.dead); hp.firstChild.style.width = `${h.dead ? 0 : h.hp / h.mhp * 100}%`; mp.hidden = !h.D.mana; if (h.D.mana) mp.firstChild.style.width = `${h.mana / h.mm * 100}%`; });
  }
  /* enemy card: what you can tell by looking. Only while that hero is in your sight; never gold, cooldowns or strategy. */
  let foeKey = null;
  function foeCard() {
    const p = G.player, on = p.cmd.t === 'attack' ? p.cmd.on : null, e = [p.focus, on].find(e => e && e.kind === 'hero' && e.team !== p.team), show = !!e && !e.dead && !!e.vis[p.team] && !G.over && !G.demo;
    $('foe').hidden = !show; $('hud').classList.toggle('foeOn', show); if (!show) return;
    $('fImg').getAttribute('src') !== View.faces[e.hero] && ($('fImg').src = View.faces[e.hero]); set($('fName'), `${e.D.name}, level ${e.lvl}`);
    $('fHp').firstChild.style.transform = `scaleX(${e.hp / e.mhp})`; set($('fHp').lastChild, `${Math.ceil(e.hp)} / ${Math.round(e.mhp)}`); $('fMp').hidden = !e.D.mana; $('fMp').firstChild.style.transform = `scaleX(${e.mana / e.mm})`; set($('fMp').lastChild, `${Math.floor(e.mana)} / ${Math.round(e.mm)} mana`);
    const k = e.id + ':' + e.items.join(); if (k !== foeKey) { foeKey = k; $('fItems').innerHTML = Array.from({ length: 6 }, (_, i) => `<i ${e.items[i] ? `data-n="${ITEMS[e.items[i]].n}" aria-label="${ITEMS[e.items[i]].n}"` : ''}>${e.items[i] ? ITEM_ICON[e.items[i]] : ''}</i>`).join(''); }
  }
  function say(t) { sayQ.push(t); if (sayQ.length > 2) sayQ.shift(); }
  function feed(html) { const d = document.createElement('div'); d.innerHTML = html; $('feed').prepend(d); while ($('feed').children.length > 3) $('feed').lastChild.remove(); setTimeout(() => d.remove(), 6000); }
  const nm = id => { const h = G.heroes.find(h => h.id === id); return h ? `<b class="t${h.team}">${h === G.player ? 'You' : h.D.name}</b>` : 'The guard'; };
  function events() {
    const p = G.player, near = v => v.x === undefined || hyp(v.x - p.x, v.z - p.z) < 20 && View.shown(v.x, v.z);
    for (const v of G.events) {
      View.event(v); switch (v.e) {
        case 'hit': if (v.id === p.id) { heat = Math.min(1, heat + .1); if (v.k !== 'dot') Sound.play('hurt'); } else if (v.by === p.id) { heat = Math.min(1, heat + .03); Sound.play(v.k === 'atk' && p.range > 3.5 ? 'shot' : 'hit'); } break;
        case 'cast': if (near(v)) Sound.play(v.i === 3 ? 'big' : 'cast'); break; case 'boom': case 'erupt': case 'triHit': case 'beam': if (near(v)) Sound.play('boom'); break; case 'ring': if (near(v)) Sound.play('bell'); break;
        case 'gold': if (v.id === p.id) Sound.play('gold'); break; case 'level': if (v.id === p.id) { Sound.play('level'); } break; case 'spike': if (v.id === p.id) { Sound.play('big'); say(v.v === 5 ? 'Power spike: ultimate unlocked' : 'Power spike: ultimate stronger'); } else { const h = G.heroes.find(h => h.id === v.id); if (h.team !== p.team && h.vis[p.team]) feed(`${nm(v.id)} reached level ${v.v}`); } break; case 'buy': if (v.id === p.id) { Sound.play('buy'); feed(`${ITEMS[v.item].n} delivered`); } break;
        case 'kill': { feed(`${nm(v.by)} took down ${nm(v.id)}`); if (v.by === p.id) { Sound.play('kill'); say(v.first ? 'First takedown' : v.streak > 2 ? `${v.streak} in a row` : 'Takedown'); } else if (v.id === p.id) { Sound.play('death'); act('hold', false); } break; }
        case 'say': { const mine = v.team === p.team; if (v.k === 'tower') { Sound.play('tower'); say(mine ? 'Enemy tower down' : 'We lost a tower'); } else if (v.k === 'low') { Sound.play('horn'); say('Low tide. The Lampback is ashore.'); } else if (v.k === 'high') { Sound.play('horn'); say('The tide is back in'); } else if (v.k === 'boss') say(mine ? 'The Lampback fell. Your side hits harder.' : `${SIDES[v.team].name} took the Lampback`); break; }
        case 'ward': if (v.id === p.id) Sound.play('buy'); break; case 'unward': if (v.id === p.id) { Sound.play('gold'); feed('You broke an enemy ward'); } else if (v.by === p.id) feed('Your ward was broken'); break;
        case 'over': Kit.end({ win: v.win === p.team ? 1 : 0, k: p.k, d: p.d, lvl: p.lvl }); endT = 2.6; Sound.play('tower'); setTimeout(() => Sound.play(v.win === p.team ? 'win' : 'lose'), 900); break;
      }
    } G.events.length = 0;
  }

  /* ---- first-match tips ---- */
  const TIPS = [
    ['move', () => G.t > 1.5, () => body.classList.contains('touch') ? 'Drag anywhere on the left to walk. Head up or down the causeway with your wrights.' : 'Right-click to walk or attack. Follow your wrights along a causeway.'],
    ['hit', () => G.ents.some(e => e.kind === 'creep' && e.team === 1 - G.player.team && !e.dead && dist(e, G.player) < 14), () => body.classList.contains('touch') ? 'Hold the big button to attack. Landing the final hit on a wright pays full gold.' : 'Right-click an enemy, or hold Space. Landing the final hit on a wright pays full gold.'],
    ['cast', () => G.heroes.some(e => e.team !== G.player.team && !e.dead && e.vis[G.player.team] && dist(e, G.player) < 13), () => body.classList.contains('touch') ? 'Tap an ability to aim automatically, or drag out from it to aim yourself.' : 'Q, W, E and R cast toward your pointer.'],
    ['foe', () => G.t > 20 && G.heroes.some(e => e.team !== G.player.team && !e.dead && e.vis[G.player.team] && dist(e, G.player) < 11), () => body.classList.contains('touch') ? 'Tap an enemy hero to see their level, health, mana and items.' : 'Right-click an enemy hero to see their level, health, mana and items.'],
    ['tower', () => G.towers.some(t => t.team !== G.player.team && !t.dead && dist(t, G.player) < 15), () => 'Let your wrights reach a tower first. It shoots them before it shoots you.'],
    ['ward', () => G.t > 26 && G.player.wards > 0 && Math.abs(G.player.x) < 44 && !G.player.inBase, () => `Grey ground is out of sight, and enemies there are hidden. ${body.classList.contains('touch') ? 'Tap the lantern to leave a ward, or drag it to pick the spot.' : 'Press F to leave a ward at the pointer.'}`],
    ['read', () => G.t > 50, () => body.classList.contains('touch') ? 'Hold a finger still on any ability to read what it does. The full hero guide is in the menu.' : 'Point at an ability to read it. Press G for the full guide.'],
    ['wild', () => G.player.lvl >= 2 && G.camps.some(c => c.alive && hyp(c.x - G.player.x, c.z - G.player.z) < 16), () => 'Wild creatures live in the forest clearings. Beat them for extra gold and experience. They return after a minute.'],
    ['hurt', () => G.player.hp < G.player.mhp * .4 && !G.player.dead, () => `Low on health? Walk clear and ${body.classList.contains('touch') ? 'tap the house' : 'press B'} to go home and heal.`],
  ]; const HINT_FOR = 7;
  function tips(dt) { if (hintT > 0) { if ((hintT -= dt) <= 0) { $('hint').hidden = true; hintT = -1.5; } return; } if (hintT < 0) { hintT = Math.min(0, hintT + dt); return; } const t = TIPS.find(t => !seen[t[0]] && t[1]()); if (t) { seen[t[0]] = 1; store.set('seen', seen); $('hint').textContent = t[2](); $('hint').hidden = false; hintT = HINT_FOR; } }

  /* ---- loop ---- */
  let idle = 0;
  function loop(now) {
    requestAnimationFrame(loop); const gap = (now - last) / 1000 || 0, dt = Math.min(.1, gap); last = now; if (G && planT <= 0 && !paused && !G.over) Kit.frame(gap); if (!G) { View.drawStage(dt, box); return; }
    if (planT > 0) { planT -= dt; if (planT <= 0) go(); else for (const e of card.querySelectorAll('.planT')) { set(e, '' + Math.ceil(planT)); e.classList.toggle('soon', planT < 10); } }
    if (net && !G.over) { // online the match never pauses
      acc = Math.min(.2, acc + dt * (G.over ? .5 : 1)); let ran = 0; while (acc >= DT && net.step()) { acc -= DT; ran++; } events(); if (G.started && !opened) { opened = true; say(SIDES[side].start); } stall = ran || acc < DT ? 0 : stall + dt; if (stall > 1.5 && !told) { told = true; say('Waiting for a friend'); } else if (!stall) told = false;
      if (hosting) { // the host drops whoever has gone quiet or fallen out of step
        const late = stall > 25 ? net.missing() : [];
        for (const p of [...guests.values()]) if (late.includes(p.at) || net.bad.has(p.at)) { net.bad.delete(p.at); link.kick(p.id); lose(p.id, late.includes(p.at) ? 'lost the connection' : 'fell out of step'); stall = 0; }
      } else if (stall > 32) aloneNow('Lost the connection. Bots took over.'); else if (net.desync) aloneNow('Your game fell out of step. Playing on alone.'); }
    if (!paused) { if (!net || G.over) { acc += dt * (G.over ? .5 : 1); while (acc >= DT) { G.tick(); acc -= DT; } events(); } keysMove(); aiming(); if (endT > 0 && (endT -= dt) <= 0) endSheet(); if (!G.demo) tips(dt); heat = Math.max(0, heat - dt * .12); }
    if (G.demo) demoHud();
    const still = paused && (!net || G.over); if (!still || View.stale || (idle += dt) >= .1) { idle = 0; View.frame(still ? 0 : dt, still ? 1 : Math.min(1, acc / DT)); } /* a frozen match is redrawn ten times a second, to spare the battery */ hud(); Sound.music(paused ? 0 : heat); if (sayT > 0) { if ((sayT -= dt) <= .4) $('say').classList.remove('on'); } else if (sayQ.length) { $('say').textContent = sayQ.shift(); $('say').classList.add('on'); sayT = 2.6; }
  }

  /* ---- commands ---- */
  const cmd = c => { const p = G && G.player; if (!p || p.dead) return; want = c.t; act('cmd', c.t === 'attack' ? { t: 'attack', on: c.on.id } : c); };
  function recall() { if (!G.player.dead && !G.over) { want = 'stop'; act('recall'); } }
  /* teleport: tap the button, then tap one of your towers */
  const tpBtn = $('tp'), tpMap = $('tpMap'), tpShut = () => { tpMap.hidden = true; };
  function tpHud(p) { const left = Math.ceil((p.tpAt || 0) - G.t); tpBtn.classList.toggle('no', left > 0); tpBtn.classList.toggle('on', !!p.tp); set(tpBtn.lastChild, p.tp ? '' + Math.ceil(p.tp.t) : left > 0 ? '' + left : ''); if (p.dead || G.over || p.tp) tpShut(); }
  function tpOpen() {
    const p = G && G.player; if (!p || paused || p.dead || G.over) return; if (p.tp) { act('teleport'); return; } if (!tpMap.hidden) { tpShut(); return; } if (!G.canTp(p)) { Sound.play('no'); return; }
    const box = tpMap.lastChild; box.innerHTML = '';
    for (const t of G.towers) { if (t.team !== p.team || t.dead) continue; const b = document.createElement('button'), along = (t.team ? t.x : -t.x) / MAP.base; // 1 at home, near 0 at the front
      b.style.left = (t.team ? 10 + along * 80 : 90 - along * 80) + '%'; b.style.top = (t.kind === 'core' ? 50 : t.lane ? 86 - along * 14 : 14 + along * 14) + '%';
      b.innerHTML = `${t.kind === 'core' ? 'Home' : ['Front', 'Mid', 'Back'][t.tier]}<small>${Math.ceil(t.hp / t.mhp * 100)}%</small>`;
      b.onclick = () => { tpShut(); want = 'stop'; act('teleport', t.id); }; box.appendChild(b); }
    tpMap.hidden = false;
  }
  tpBtn.addEventListener('pointerdown', e => { e.preventDefault(); mode(e.pointerType); tpOpen(); }); $('tpX').onclick = tpShut;
  function noMana(i) { const p = G.player; if (p.abl[i] && p.cd[i] <= 0 && G.cost(p, i) > p.mana && !$('feed').querySelector('.m')) { feed('<span>Not enough mana</span>'); $('feed').firstChild.className = 'm'; } }
  function cast(i, x, z) { const p = G.player; if (!net) { if (!G.cast(p, i, x, z)) { Sound.play('no'); noMana(i); } } else if (G.ready(p, i)) act('cast', i, x, z); else { Sound.play('no'); noMana(i); } }

  /* ---- touch: stick, aiming, attack ---- */
  let stick = null, aim = null; const over = $('over'), gl = $('gl');
  const mode = t => { const m = t === 'mouse' ? 'mouse' : 'touch'; if (!body.classList.contains(m)) { body.classList.remove('mouse', 'touch'); body.classList.add(m); } };
  /* zoom: a button that steps, a pinch, the mouse wheel, and a menu row. Remembered. */
  const ZOOMS = [[.6, 'Farthest'], [.72, 'Farther'], [.85, 'Far'], [1, 'Normal'], [1.3, 'Close'], [1.65, 'Closer'], [2, 'Closest']], zoomName = () => ZOOMS.reduce((a, b) => Math.abs(b[0] - View.zoom) < Math.abs(a[0] - View.zoom) ? b : a)[1];
  function setZoom(z, quiet) { View.zoom = z; store.set('zoom', View.zoom); if (!quiet) { const f = $('feed').querySelector('.z'); if (f) f.remove(); feed(`<span>Zoom: ${zoomName()}</span>`); $('feed').firstChild.className = 'z'; } }
  function stepZoom() { const n = ZOOMS.find(q => q[0] > View.zoom + .04); setZoom((n || ZOOMS[0])[0]); }
  let pinch = null; const fingers = new Map(), spread = () => { const [a, b] = [...fingers.values()]; return hyp(a.x - b.x, a.y - b.y) || 1; };
  function pinchStart(e) { // two fingers landing together zoom; a finger already walking keeps walking
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp }); if (fingers.size !== 2 || pinch) return !!pinch; const [a, b] = [...fingers.values()]; if (b.t - a.t > 260) return false;
    pinch = { d: spread(), z: View.zoom }; if (stick) { stick = null; $('stick').hidden = true; if (walking()) cmd({ t: 'stop' }); } return true; }
  addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY; if (pinch && fingers.size === 2) View.zoom = pinch.z * spread() / pinch.d; });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (fingers.delete(e.pointerId) && pinch && !fingers.size) { pinch = null; setZoom(View.zoom); } });
  gl.addEventListener('wheel', e => { e.preventDefault(); if (G && !paused) setZoom(View.zoom * Math.exp(-e.deltaY * .0012), true); }, { passive: false });
  let holdT = 0; function showTip(i) { const p = G.player; $('tip').innerHTML = abilityText(p.hero, i, p.abl[i] - 1) + (p.abl[i] ? '' : `<br><small>${i === 3 ? 'Unlocks at level 5.' : 'Not learned yet.'}</small>`); $('tip').hidden = false; }
  function wireAbility(b, i) {
    b.addEventListener('pointerdown', e => { e.preventDefault(); mode(e.pointerType); if (paused || !G) return; if (e.target.dataset.up !== undefined) { act('level', i); return; } if (G.player.D.ab[i].type === 'passive') return; if (!G.ready(G.player, i)) { Sound.play('no'); noMana(i); return; } try { b.setPointerCapture(e.pointerId); } catch { } aim = { i, id: e.pointerId, x0: Turn.pt(e).x, y0: Turn.pt(e).y, dx: 0, dy: 0, far: false }; });
    b.addEventListener('pointerdown', e => { if (e.target.dataset.up !== undefined || !G || paused) return; clearTimeout(holdT); holdT = setTimeout(() => { if (aim && aim.i === i) { if (aim.far) return; aim.read = true; } showTip(i); }, 380); }); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && G && !paused) showTip(i); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, e => { if (t === 'pointerleave' && e.pointerType !== 'mouse') return; clearTimeout(holdT); $('tip').hidden = true; });
    b.addEventListener('pointermove', e => { if (!aim || aim.id !== e.pointerId) return; aim.dx = Turn.pt(e).x - aim.x0; aim.dy = Turn.pt(e).y - aim.y0; if (hyp(aim.dx, aim.dy) > 16 && !aim.far) { aim.far = true; aim.read = false; clearTimeout(holdT); $('tip').hidden = true; } if (aim.far) { $('cancel').hidden = false; const c = $('cancel').getBoundingClientRect(); aim.off = e.clientX > c.left - 14 && e.clientX < c.right + 14 && e.clientY < c.bottom + 14 && e.clientY > c.top - 14; $('cancel').classList.toggle('on', aim.off); } });
    const done = e => { if (!aim || aim.id !== e.pointerId) return; const a = aim; aim = null; View.aim(null); $('cancel').hidden = true; if (e.type === 'pointercancel' || a.off || a.read || !G || paused) return; if (a.far && G.player.D.ab[i].type !== 'self') { const t = aimPoint(a); cast(i, t.x, t.z); } else cast(i); }; b.addEventListener('pointerup', done); b.addEventListener('pointercancel', done);
  }
  function aimPoint(a) { const p = G.player, A = p.D.ab[a.i], k = (A.range || 1) / Math.min(84, 40 + (A.range || 0) * 3); let x = a.dx * k, z = a.dy * k * 1.15; const d = hyp(x, z), m = A.range || 1; if (d > m) { x *= m / d; z *= m / d; } return { x: p.x + x, z: p.z + z }; }
  /* wards: tap to place one at your feet, or drag to choose the spot */
  let wa = null; const wardBtn = $('ward'), wardAt = () => { const p = G.player, k = WARD.reach / 60; let x = wa.dx * k, z = wa.dy * k * 1.15; const d = hyp(x, z); if (d > WARD.reach) { x *= WARD.reach / d; z *= WARD.reach / d; } return { x: p.x + x, z: p.z + z }; };
  function placeWard(x, z) { if (G.player.wards < 1) Sound.play('no'); else act('ward', x, z); }
  wardBtn.addEventListener('pointerdown', e => { e.preventDefault(); mode(e.pointerType); if (!G || paused || G.player.dead) return; if (G.player.wards < 1) { Sound.play('no'); return; } try { wardBtn.setPointerCapture(e.pointerId); } catch { } wa = { id: e.pointerId, x0: Turn.pt(e).x, y0: Turn.pt(e).y, dx: 0, dy: 0, far: false }; });
  wardBtn.addEventListener('pointermove', e => { if (!wa || wa.id !== e.pointerId) return; wa.dx = Turn.pt(e).x - wa.x0; wa.dy = Turn.pt(e).y - wa.y0; if (hyp(wa.dx, wa.dy) > 14) wa.far = true; if (wa.far) { $('cancel').hidden = false; const c = $('cancel').getBoundingClientRect(); wa.off = e.clientX > c.left - 14 && e.clientX < c.right + 14 && e.clientY < c.bottom + 14 && e.clientY > c.top - 14; $('cancel').classList.toggle('on', wa.off); } });
  for (const t of ['pointerup', 'pointercancel']) wardBtn.addEventListener(t, e => { if (!wa || wa.id !== e.pointerId) return; const a = wa, w = a.far ? wardAt() : G && G.player; wa = null; View.wardAim(null); $('cancel').hidden = true; if (t === 'pointerup' && !a.off && G && !paused && !G.player.dead) placeWard(w.x, w.z); });
  let hoverKey = -1; const mouse = { x: 0, y: 0, down: false };
  function aiming() { const p = G.player; if (wa && wa.far && !p.dead) View.wardAim(p, wardAt()); else if (aim && !p.dead) { const t = aim.far ? aimPoint(aim) : null; View.aim(p, aim.i, t ? G.aim(p, aim.i, t.x, t.z) : G.aim(p, aim.i, p.x + Math.cos(p.face) * 4, p.z + Math.sin(p.face) * 4)); } else if (hoverKey >= 0 && !p.dead) { const w = View.groundAt(mouse.x, mouse.y); View.aim(p, hoverKey, G.aim(p, hoverKey, w.x, w.z)); } else View.aim(null); if (mouse.down) { const w = View.groundAt(mouse.x, mouse.y); if (p.cmd.t !== 'attack') cmd({ t: 'move', x: w.x, z: w.z }); } }

  gl.addEventListener('pointerdown', e => {
    e.preventDefault(); mode(e.pointerType); Sound.start(); if (!G || paused) return;
    if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; const u = View.pickUnit(e.clientX, e.clientY, G.player.team); if (u) cmd({ t: 'attack', on: u }); else { const w = View.groundAt(e.clientX, e.clientY); cmd({ t: 'move', x: w.x, z: w.z }); mouse.down = true; } return; }
    if (pinchStart(e)) return;
    const P = Turn.pt(e), u = P.x > Turn.w() * .3 && View.pickUnit(P.x, P.y, G.player.team); if (u && !stick) { act('focus', G.player.focus === u ? null : u.id); if (P.x > Turn.w() * .5) return; }
    if (!stick && P.x < Turn.w() * .55) { stick = { id: e.pointerId, x: P.x, y: P.y }; const s = $('stick'); s.style.left = stick.x + 'px'; s.style.top = stick.y + 'px'; s.firstChild.style.transform = ''; s.hidden = false; try { gl.setPointerCapture(e.pointerId); } catch { } }
  });
  gl.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; } if (!stick || stick.id !== e.pointerId) return; const P = Turn.pt(e); let dx = P.x - stick.x, dy = P.y - stick.y; const d = hyp(dx, dy); if (d > 48) { dx *= 48 / d; dy *= 48 / d; } $('stick').firstChild.style.transform = `translate(${dx}px,${dy}px)`; if (d > 9) cmd({ t: 'dir', dx: dx / Math.min(d, 48), dz: dy / Math.min(d, 48) }); else if (G) cmd({ t: 'stop' }); });
  const lift = e => { if (e.pointerType === 'mouse') mouse.down = false; if (stick && stick.id === e.pointerId) { stick = null; $('stick').hidden = true; if (G && walking()) cmd({ t: 'stop' }); } }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  $('fX').onclick = () => act('unfocus');
  $('fItems').onclick = e => { const i = e.target.closest('[data-n]'); if (i) feed(`<span>${i.dataset.n}</span>`); };
  const atk = $('atk'); atk.addEventListener('pointerdown', e => { e.preventDefault(); mode(e.pointerType); if (G) act('hold', true); try { atk.setPointerCapture(e.pointerId); } catch { } }); for (const t of ['pointerup', 'pointercancel']) atk.addEventListener(t, () => { if (G) act('hold', false); });
  const mini = $('mini'), peek = e => { const r = mini.getBoundingClientRect(), fx = Turn.on ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width, fy = Turn.on ? (r.right - e.clientX) / r.width : (e.clientY - r.top) / r.height; View.peek = View.miniToWorld(fx, fy); }; let pk = false; mini.addEventListener('pointerdown', e => { e.preventDefault(); if (!G || G.over) return; pk = true; try { mini.setPointerCapture(e.pointerId); } catch { } peek(e); }); mini.addEventListener('pointermove', e => { if (pk) peek(e); }); for (const t of ['pointerup', 'pointercancel']) mini.addEventListener(t, () => { if (pk) { pk = false; if (!G || !G.over) View.peek = null; } });

  /* ---- keyboard ---- */
  const held = new Set(), ARROW = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }; let arrows = false;
  function keysMove() { let x = 0, z = 0; for (const k of held) if (ARROW[k]) { x += ARROW[k][0]; z += ARROW[k][1]; } if (x || z) { const d = hyp(x, z); cmd({ t: 'dir', dx: x / d, dz: z / d }); arrows = true; } else if (arrows) { arrows = false; if (walking()) cmd({ t: 'stop' }); } }
  addEventListener('keydown', e => {
    if (e.target.tagName === 'TEXTAREA') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (!G || vsNow) return; if (k === 'tab' && $('sheet').hidden) { e.preventDefault(); board(); return; } if (k === 'escape') { e.preventDefault(); if (!$('board').hidden) board(false); else if (!$('sheet').hidden) { if (!G.over) closeSheet(); } else menuSheet(); return; } if (k === 'p') { $('sheet').hidden ? shopSheet() : !G.over && closeSheet(); return; } if (paused) return;
    if (k === ' ' || ARROW[k]) e.preventDefault(); if (e.repeat) return; held.add(k); const i = 'qwer'.indexOf(k); if (i >= 0) { mode('mouse'); if (!auto && e.shiftKey) { act('level', i); return; } hoverKey = i; } else if (k === ' ') act('hold', true); else if (k === 'f') { const w = View.groundAt(mouse.x, mouse.y); placeWard(w.x, w.z); } else if (k === 'b') recall(); else if (k === 't') tpOpen(); else if (k === 's') cmd({ t: 'stop' }); else if (k === 'g') guideSheet(G.player.hero);
  });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); held.delete(k); if (!G) return; const i = 'qwer'.indexOf(k); if (i >= 0 && hoverKey === i) { hoverKey = -1; if (!paused) { const w = View.groundAt(mouse.x, mouse.y); cast(i, w.x, w.z); } } if (k === ' ') act('hold', false); });
  addEventListener('blur', () => { held.clear(); mouse.down = false; hoverKey = -1; });
  addEventListener('contextmenu', e => e.preventDefault()); for (const t of ['gesturestart', 'dblclick']) addEventListener(t, e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest('.lib,#pDesc,.card')) e.preventDefault(); }, { passive: false });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { Sound.pause(); if (G && !G.over && !vsNow && $('sheet').hidden) menuSheet(); } else Sound.resume(); });

  /* ---- sheets ---- */
  const card = document.querySelector('.card'); let sheetClick = null;
  function sheet(html, slim, on) { paused = true; $('board').hidden = true; if (G && G.player.hold) act('hold', false); aim = wa = null; View.wardAim(null); hoverKey = -1; tpShut(); $('cancel').hidden = true; clearTimeout(holdT); $('tip').hidden = true; card.className = 'card' + (slim ? ' slim' : ''); card.innerHTML = html; sheetClick = on; $('sheet').hidden = false; }
  function closeSheet() { if (planT > 0 && G) { planSheet(); return; } $('sheet').hidden = true; paused = false; held.clear(); }
  card.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('x')) closeSheet(); else if (sheetClick) sheetClick(b.dataset); }); $('sheet').addEventListener('pointerdown', e => { if (e.target === $('sheet') && !(G && G.over)) { e.preventDefault(); closeSheet(); } });
  const head = t => `<div class="head"><h2>${t}</h2><button class="x" aria-label="Close">×</button></div>`;
  const STAT = { ad: 'attack', ap: 'ability power', hp: 'health', armor: 'armour', as: '% attack speed', ms: 'speed', cdr: '% shorter cooldowns', ls: '% lifesteal', regen: 'health regen' };
  function shopSheet(back) {
    if (typeof back !== 'function') back = null; const p = G.player, top = card.scrollTop; sheet((back ? `<div class="head"><h2>Shop</h2>${planT > 0 ? `<b class="planT">${Math.ceil(planT)}</b>` : ''}<button class="main" data-done="1">Done</button></div>` : head(`Shop: ${Math.floor(p.gold)} gold`)) + `<div class="qbox"><div class="qh"><b>Your queue</b><span>Bought in this order and flown to you as soon as you can afford each one.</span></div><div class="queue">${p.inb.map(o => `<span class="fly">${ITEM_ICON[o.id]}On its way</span>`).join('')}${p.queue.map((id, i) => `<button data-off="${i}" aria-label="Remove ${ITEMS[id].n}">${ITEM_ICON[id]}${ITEMS[id].n}<em>×</em></button>`).join('') || (p.inb.length ? '' : '<span>Empty. Tap items below to add them.</span>')}</div><div class="qb"><button data-rec="1">Use my strategy</button><button data-clear="1">Clear queue</button></div></div>
      <div class="shop">${Object.entries(ITEMS).map(([id, t]) => { const st = Object.keys(STAT).filter(k => t[k]).map(k => STAT[k][0] === '%' ? `+${Math.round(t[k] * 100)}${STAT[k]}` : `+${t[k]} ${STAT[k]}`).join(', '), n = p.queue.filter(q => q === id).length; return `<button data-buy="${id}" class="${n ? 'rec' : ''}">${ITEM_ICON[id]}<b>${t.n}</b><span class="c">${t.cost} gold${t.from ? `, builds from ${ITEMS[t.from].n}` : ''}${n ? `. In queue${n > 1 ? ` ×${n}` : ''}` : ''}</span><span>${st}. ${t.d}</span></button>`; }).join('')}</div><div class="own">${p.items.length ? '<span>Tap to sell:</span>' : ''}${p.items.map((id, i) => `<button data-sell="${i}">${ITEM_ICON[id]}${ITEMS[id].n}, ${Math.round(ITEMS[id].cost * .6)}</button>`).join('')}</div>`, false, d => { if (d.done) { back(); return; } if (d.buy) { if (p.queue.length >= 12 || !G.order({ ...p, queue: [...p.queue] }, d.buy)) { Sound.play('no'); return; } act('order', d.buy); Sound.play('gold'); } else if (d.off) act('unorder', +d.off); else if (d.rec) act('rebuild'); else if (d.clear) act('clear'); else if (d.sell) act('sell', +d.sell); later(() => shopSheet(back)); }); if (back) card.classList.add('plan'); card.scrollTop = top;
    const slide = $('planSlide'); slide.oninput = () => { $('planName').textContent = PLAN_NAMES[PLAN_KINDS[+slide.value]]; }; // the rest redraws on release
    slide.onchange = () => { act('setPlan', PLAN_KINDS[+slide.value]); later(() => { store.set('plan-' + p.hero, { k: p.plan, o: p.order }); planSheet(); }); };
  }
  function menuSheet() {
    const p = G.player; sheet(head(net ? 'Menu' : 'Paused') + `<div class="list"><button class="main" data-a="go">Resume</button><button data-a="plan"><span>Strategy</span><b>${PLAN_NAMES[p.plan]}</b></button><button data-a="guide">Hero guide</button><button data-a="story">The story</button><button data-a="how">How to play</button><button data-a="sound"><span>Sound</span><b>${Sound.on ? 'On' : 'Off'}</b></button><button data-a="auto"><span>Learn abilities automatically</span><b>${auto ? 'On' : 'Off'}</b></button><button data-a="zoom"><span>Zoom</span><b>${zoomName()}</b></button><button data-a="gfx"><span>Graphics</span><b>${{ auto: 'Automatic', high: 'High', low: 'Low' }[gfx]}</b></button><button data-a="quit">Leave match</button></div>`, true, d => {
      if (d.a === 'go') closeSheet(); else if (d.a === 'plan') { planSheet(); card.scrollTop = 0; } else if (d.a === 'guide') guideSheet(p.hero); else if (d.a === 'story') storySheet(); else if (d.a === 'how') howSheet(menuSheet); else if (d.a === 'quit') toPick(); else { if (d.a === 'sound') { Sound.start(); Sound.on = !Sound.on; store.set('sound', Sound.on); } if (d.a === 'auto') { auto = !auto; act('auto', auto); store.set('auto', auto); } if (d.a === 'zoom') stepZoom(); if (d.a === 'gfx') { gfx = { auto: 'high', high: 'low', low: 'auto' }[gfx]; store.set('gfx', gfx); View.setQuality(gfx); } const t = card.scrollTop; menuSheet(); card.scrollTop = t; } });
  }
  function howSheet(back) {
    sheet(`<h2>How to play</h2><div class="how"><div><b>Sides.</b> The Sluice defends the sea-wall from the west. The Drowned attack from the east. Any hero can fight for either, and both sides are equally strong.</div><div><b>Goal.</b> Break the enemy core. On either causeway, take its three towers from the front back, and the core opens up.</div><div><b>Teleport.</b> The blue arrow button (T) takes you to any of your standing towers. It takes 3 seconds; moving or a stun stops it. Then it recharges for 75 seconds.</div><div><b>Ambush.</b> Reeds hide you, and trees and broken walls block sight. Side paths run behind and beside both causeways.</div><div><b>Wrights.</b> Both sides send a wave every 26 seconds. Fight beside yours. The final hit on an enemy pays full gold, and standing near pays part of it.</div><div><b>Forest.</b> The woods between the causeways hide 12 clearings of wild creatures, marked with yellow triangles on the map. They pay well and come back a minute after you clear them. Trees block sight, so you can ambush from them.</div><div><b>Items.</b> Queue what you want in the shop. Each item is bought when you have the gold and flown to you, wherever you are. Your strategy fills the queue for you.</div><div><b>Strategy.</b> You get a minute before each match to choose Default, Damage or Tank, and to adjust the items and ability order. You can change it later from the menu.</div><div><b>Levels.</b> Levels 5, 8 and 11 are power spikes: your ultimate unlocks or grows, and your health and damage jump. Pick fights just after yours.</div><div><b>Tide.</b> The middle is slow to wade at high tide. When it drains, it is the shortcut, and the Lampback comes ashore. Beat it and your side hits harder for 75 seconds.</div><div><b>Sight.</b> You see what your heroes, wrights, towers and wards can see. Ground out of sight turns grey, and enemies there are hidden on the map too.</div><div><b>Enemy heroes.</b> Tap one to see their level, health, mana and items. You only get this while your side can see them, and never their gold, cooldowns or strategy.</div><div><b>Mana.</b> Every ability costs mana. It flows back on its own, fast at home. Last hits, takedowns and levelling up return some too.</div><div><b>Wards.</b> A ward is a free lantern that sees over trees for two minutes. You hold up to two and get another every 50 seconds. Walk into an enemy ward to break it for gold.</div><div><b>Reeds.</b> Heroes standing in tall reeds are hidden until someone walks in.</div><div><b>Touch.</b> Drag on the left to walk. Hold the big button to attack. Tap an ability to aim automatically, drag from it to aim, or hold still on it to read what it does. Tap an enemy to focus it. Hold the map to look around. Tap the magnifier, or pinch, to zoom.</div><div><b>Mouse and keys.</b> Click to walk or attack, Q W E R to cast at the pointer, Space to attack, B to go home, F to place a ward, P for the shop, G for the hero guide, arrow keys also walk. The wheel zooms.</div></div><div class="list"><button class="main" data-a="ok">Got it</button></div>`, false, () => back ? back() : closeSheet());
  }
  function endSheet() {
    const p = G.player, win = G.over.win === p.team, rec = store.get('rec', { w: 0, l: 0 }); rec[win ? 'w' : 'l']++; store.set('rec', rec);
    const Z = SIDES[p.team]; sheet(`<h2>${win ? Z.win : Z.lose}</h2><p class="epi">${Z.epi[win ? 0 : 1]}</p><p>${win ? 'You won for' : 'You lost for'} the ${Z.short} in ${mmss(G.over.t)}. Your record is ${rec.w} won, ${rec.l} lost.</p>${Kit.on() ? rateHtml : ''}<table><thead><tr><th>Hero</th><th>Level</th><th>K / D / A</th><th>Last hits</th><th>Damage</th></tr></thead><tbody>${G.heroes.map(h => `<tr class="t${h.team}${h === p ? ' you' : ''}"><td><img src="${View.faces[h.hero]}" alt="">${h === p ? 'You' : esc(G.friends?.get(h.id) || h.D.name)}</td><td>${h.lvl}</td><td>${h.k} / ${h.d} / ${h.a}</td><td>${h.cs}</td><td>${Math.round(h.dealt / 100) / 10}k</td></tr>`).join('')}</tbody></table><div class="list">${link ? '<button class="main" data-a="next">Next match: choose heroes</button><button data-a="pick">Stop playing together</button>' : '<button class="main" data-a="again">Play again</button><button data-a="pick">Change hero or side</button>'}</div>`, false, d => { if (d.fun) rate(d.fun); else if (d.say) sayIt(); else { sayIt(); closeSheet(); if (d.a === 'again') begin(); else toPick(d.a === 'next'); } });
    fun = 0;
  }
  /* ---- playtest question after each match; both parts are optional ---- */
  let fun = 0;
  const rateHtml = `<div class="rate"><b>Did you enjoy that match?</b><div>${['No', 'A bit', 'Loved it'].map((t, i) => `<button data-fun="${i + 1}" aria-pressed="false">${t}</button>`).join('')}</div><textarea id="fbText" rows="2" maxlength="500" placeholder="Anything confusing, broken or annoying?" aria-label="Your feedback"></textarea><button data-say="1">Send</button><small>Playtest: your answer and anonymous play counts are sent to the maker. Don’t include personal details.</small></div>`;
  function rate(v) { fun = +v; for (const b of card.querySelectorAll('[data-fun]')) { b.classList.toggle('on', b.dataset.fun === v); b.setAttribute('aria-pressed', b.dataset.fun === v); } }
  function sayIt() { // on Send, and again on leaving the sheet, so a tapped answer is never lost
    const box = card.querySelector('.rate'); if (!box || box.dataset.sent) return;
    const text = $('fbText').value.trim(); if (!fun && !text) return;
    box.dataset.sent = 1; Kit.rate(fun, text); box.innerHTML = '<b>Thank you. Got it.</b>';
  }

  /* ---- boot ---- */
  /* Preview a .glb from this device: stays on this device, gone when the page closes */
  const picker = document.createElement('input'); picker.type = 'file'; let tried = null;
  function trySheet() { sheet(head('Try a hero model') + `<p>See a .glb file as ${HEROES[hero].name}, here and in a match. It stays on this device and is gone when you close the page.</p>${tried ? `<div class="tip">${tried}</div>` : ''}<div class="list"><button class="main" data-a="file">Choose a .glb file</button>${Models.has(hero) ? '<button data-a="turn">Turn it to face forward</button><button data-a="off">Back to the built-in hero</button>' : ''}</div>`, true, d => { if (d.a === 'file') { picker.value = ''; picker.click(); } else if (d.a === 'turn') { turned = (turned + 90) % 360; tryIt(); } else if (d.a === 'off') { Models.drop(hero); tried = null; refit(); trySheet(); } }); }
  let buf = null, turned = 0;
  function refit() { View.face(hero); for (const b of $('roster').children) if (b.dataset.h === hero) b.firstChild.src = View.faces[hero]; stageBox(); View.showHero(hero); }
  async function tryIt() { try { const r = await Models.load(hero, buf, { turn: turned }); tried = `<b>It works.</b> ${r.mb.toFixed(1)} MB, ${r.tris.toLocaleString('en')} triangles. ${r.clips.length ? `Animations found: ${r.clips.join(', ')}.` : 'No animations, so the whole figure will bob and lean.'}${r.mb > 5 || r.tris > 30000 ? ' That is heavy for a phone. Ask your tool for a smaller version.' : ''} Close this to look at it.`; refit(); } catch (e) { tried = `<b>That file did not load.</b> ${esc(e.message || e)}.`; } trySheet(); }
  picker.addEventListener('change', async () => { const f = picker.files[0]; if (!f) return; tried = 'Reading the file…'; trySheet(); buf = await f.arrayBuffer(); turned = 0; tryIt(); });

  const LOAD_TIPS = ['Landing the final hit on a wright pays full gold.', 'When the tide drains, the middle is the shortcut.', 'A ward sees over the trees for two minutes.', 'Your ultimate unlocks at level 5 and grows at 8 and 11.', 'Trees and broken walls block sight. Wait behind them.', 'The blue arrow teleports you to one of your own towers.'];
  let tipN = Math.random() * LOAD_TIPS.length | 0; const nextTip = () => { $('loadTip').textContent = LOAD_TIPS[tipN++ % LOAD_TIPS.length]; }; nextTip(); const tipT = setInterval(nextTip, 3500);
  async function boot() {
    await Models.need(hero); try { View.init(gl, over, mini); } catch (err) { console.error(err); $('load').lastChild.textContent = 'This browser could not start 3D graphics.'; return; }
    if (matchMedia('(pointer:fine)').matches && !matchMedia('(pointer:coarse)').matches) mode('mouse'); View.setQuality(gfx);
    View.zoom = store.get('zoom', 1); $('menuBtn').innerHTML = UI.menu; $('zoomBtn').innerHTML = UI.zoom; $('shopBtn').firstChild.innerHTML = UI.bag; atk.innerHTML = UI.hit; $('rec').innerHTML = UI.home; wardBtn.firstChild.innerHTML = UI.ward; $('roster').innerHTML = HERO_IDS.map(id => `<button data-h="${id}" aria-label="${HEROES[id].name}"><img src="${View.faces[id]}" alt=""></button>`).join('');
    $('top').addEventListener('pointerdown', e => { e.preventDefault(); board(); }); $('top').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); board(); } });
    $('board').addEventListener('click', e => { if (e.target.closest('button')) board(false); });
    $('roster').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { if (link) chosen = true; pick(b.dataset.h); } }); $('pAb').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showAb(+b.dataset.i); }); $('diff').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setDiff(+b.dataset.d); });
    $('nm').value = store.get('name', ''); $('nm').oninput = () => { store.set('name', $('nm').value.trim()); tell(); }; $('play').onclick = play; $('friendBtn').onclick = () => { screen('pick'); hostSheet(); }; $('goPick').onclick = () => { Sound.start(); screen('pick'); }; $('back').onclick = () => { if (link) hangUp(); screen('menu'); }; $('heroesBtn').onclick = () => guideSheet(hero); lobby(); $('storyBtn').onclick = storySheet; $('sides').onclick = e => { const b = e.target.closest('button'); if (b) chooseSide(innerWidth < 700 || innerHeight < 480 ? 1 - side : +b.dataset.s); }; $('inviteBtn').onclick = linkSheet; $('tryBtn').onclick = trySheet; $('howBtn').onclick = () => howSheet(); $('zoomBtn').onclick = stepZoom; $('menuBtn').onclick = () => G.demo ? demoMenu() : menuSheet(); $('demoBtn').onclick = () => demoSheet(hero); $('dReset').onclick = () => { G.demoReset(); meter = null; }; $('dUp').onclick = () => G.demoLevel(G.player.lvl + 1); $('dDown').onclick = () => G.demoLevel(Math.max(1, G.player.lvl - 1)); $('dExit').onclick = () => toPick(); $('dMode').onclick = () => startDemo(G.player.hero, G.demo === 'dummy' ? 'wave' : 'dummy', G.player.lvl); $('shopBtn').onclick = shopSheet; $('quick').onclick = shopSheet; $('guideBtn').onclick = () => guideSheet(hero); $('rec').onclick = recall; addEventListener('resize', () => { View.resize(); stageBox(); }); if (document.fonts) document.fonts.ready.then(stageBox);
    setSide(side); pick(hero); setDiff(diff); screen(invite() ? 'pick' : 'menu'); clearInterval(tipT); $('load').remove(); Kit.open(); if (Kit.on()) document.querySelector('#menu .tag').insertAdjacentHTML('beforeend', '<small>Playtest: sends anonymous play data</small>'); requestAnimationFrame(loop); if (invite() && Link.available) joinMatch(); // open the link and you are straight in the friend's lobby
  }
  window.SF = { get game() { return G; }, View, begin, startDemo, step(n) { while (n-- && G) { G.tick(); events(); } } }; // handy in the console
  requestAnimationFrame(() => setTimeout(boot, 30));
}
